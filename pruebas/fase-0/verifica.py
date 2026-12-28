#!/usr/bin/env python3
"""Verificación de la Fase 0 de DatherX Códice (Firefox real + geckodriver).

Comprueba el prototipo aislado de `prototipo/fase-0/`:
- el ejercicio de ejemplo pasa dentro de un iframe con sandbox y Web Worker;
- las pruebas de error de sintaxis y ejecución se reportan;
- el código no accede al DOM padre, localStorage, cookies ni red (iframe y worker);
- un servidor externo de sonda recibe 0 peticiones;
- un bucle infinito se corta por tiempo sin congelar la página padre.

Uso:
    GECKODRIVER=/ruta/a/geckodriver python3 pruebas/fase-0/verifica.py

Solo usa la biblioteca estándar de Python. No descarga nada.
"""
from __future__ import annotations

import json
import mimetypes
import os
import shutil
import socket
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]


class ErrorWebDriver(Exception):
    pass


class ServidorLocal(SimpleHTTPRequestHandler):
    peticiones: list[tuple[str, str, int]] = []

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(RAIZ), **kwargs)

    def send_response(self, code, message=None):
        super().send_response(code, message)
        ServidorLocal.peticiones.append((self.command, self.path, code))

    def log_message(self, *args):
        pass


class ServidorExterno(SimpleHTTPRequestHandler):
    peticiones: list[str] = []

    def do_GET(self):
        ServidorExterno.peticiones.append(self.path)
        self.send_response(200)
        self.send_header("Content-Type", "text/plain")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(b"ok")

    def log_message(self, *args):
        pass


def iniciar(servidor):
    hilo = threading.Thread(target=servidor.serve_forever, daemon=True)
    hilo.start()
    return servidor.server_address[1]


class Gecko:
    def __init__(self, ruta: str):
        with socket.socket() as s:
            s.bind(("127.0.0.1", 0))
            self.puerto = s.getsockname()[1]
        env = dict(os.environ, MOZ_REMOTE_ALLOW_SYSTEM_ACCESS="1")
        self.proc = subprocess.Popen(
            [ruta, "--port", str(self.puerto), "--log", "warn"],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.STDOUT,
            env=env,
        )
        self.base = f"http://127.0.0.1:{self.puerto}"
        for _ in range(80):
            try:
                urllib.request.urlopen(self.base + "/status", timeout=1)
                return
            except Exception:
                time.sleep(0.2)
        raise ErrorWebDriver("geckodriver no respondió")

    def peticion(self, method, path, body=None, timeout=50):
        data = None if body is None else json.dumps(body).encode()
        req = urllib.request.Request(
            self.base + path,
            data=data,
            method=method,
            headers={"Content-Type": "application/json"},
        )
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return json.loads(resp.read() or b"{}").get("value")
        except urllib.error.HTTPError as e:
            raise ErrorWebDriver(e.read().decode("utf-8", "replace")[:300])

    def cerrar(self):
        try:
            self.proc.terminate()
            self.proc.wait(4)
        except Exception:
            try:
                self.proc.kill()
            except Exception:
                pass


def esperar_resultado(r, limite_s: float = 20):
    fin = time.time() + limite_s
    res = None
    while time.time() < fin:
        res = r(
            "POST",
            "/execute/sync",
            {
                "script": "return {listo: !!window.__resultado, res: window.__resultado || null};",
                "args": [],
            },
            timeout=5,
        )
        if res and res.get("listo"):
            return res["res"]
        time.sleep(0.2)
    return None


def main() -> int:
    ruta_geo = os.environ.get("GECKODRIVER") or shutil.which("geckodriver")
    if not ruta_geo:
        print("BLOQUEADO: falta geckodriver (define GECKODRIVER o ponlo en PATH)")
        return 2
    if not shutil.which("firefox"):
        print("BLOQUEADO: falta firefox")
        return 2
    mimetypes.add_type("text/javascript", ".mjs")

    local = ThreadingHTTPServer(("127.0.0.1", 0), ServidorLocal)
    externo = ThreadingHTTPServer(("127.0.0.1", 0), ServidorExterno)
    puerto_local = iniciar(local)
    puerto_externo = iniciar(externo)
    g = Gecko(ruta_geo)
    session = None
    fallos: list[str] = []
    try:
        caps = {
            "capabilities": {
                "alwaysMatch": {
                    "browserName": "firefox",
                    "moz:firefoxOptions": {
                        "args": ["-headless"],
                        "prefs": {"browser.aboutwelcome.enabled": False},
                    },
                }
            }
        }
        session = g.peticion("POST", "/session", caps, timeout=90)["sessionId"]

        def r(method, path, body=None, timeout=50):
            return g.peticion(method, f"/session/{session}{path}", body, timeout=timeout)

        base = (
            f"http://127.0.0.1:{puerto_local}/prototipo/fase-0/index.html"
            f"?externa=http://127.0.0.1:{puerto_externo}/robo"
        )

        # 1) Ejercicio normal en iframe aislado + worker
        r("POST", "/url", {"url": base})
        datos = esperar_resultado(r, 20) or {}
        d = datos.get("datos") or {}
        if d.get("ok") is not True:
            fallos.append(f"el ejercicio no pasó: {d.get('ok')} {d.get('error')}")
        if len(d.get("pruebas") or []) != 2 or not all(p.get("ok") for p in d.get("pruebas") or []):
            fallos.append(f"pruebas del ejercicio inesperadas: {d.get('pruebas')}")
        if "SyntaxError" not in str(d.get("sintaxis")):
            fallos.append(f"sin error de sintaxis legible: {d.get('sintaxis')}")
        if "ZeroDivisionError" not in str(d.get("runtime")):
            fallos.append(f"sin error de ejecución legible: {d.get('runtime')}")
        sonda = datos.get("sonda") or {}
        for clave in ("parent_dom", "localStorage"):
            if not str(sonda.get(clave, "")).startswith("bloqueado"):
                fallos.append(f"aislamiento iframe {clave}: {sonda.get(clave)}")
        for clave in ("red", "red_nocors"):
            if not str(sonda.get(clave, "")).startswith("bloqueado"):
                fallos.append(f"aislamiento iframe {clave}: {sonda.get(clave)}")
        sw = datos.get("sonda_worker") or {}
        for clave in ("red", "red_nocors"):
            if not str(sw.get(clave, "")).startswith("bloqueado"):
                fallos.append(f"aislamiento worker {clave}: {sw.get(clave)}")
        for clave in ("document", "localStorage", "cookieStore"):
            if sw.get(clave) != "undefined":
                fallos.append(f"worker expone {clave}: {sw.get(clave)}")

        # 2) Bucle infinito: el padre debe seguir vivo y cortar por tiempo
        r("POST", "/url", {"url": base + "&modo=infinito&timeout=2500"})
        datos_inf = esperar_resultado(r, 12)
        if not datos_inf or not datos_inf.get("timeout"):
            fallos.append(f"el bucle infinito no se cortó por tiempo: {datos_inf}")
        else:
            if not datos_inf.get("padre_quitó_marco"):
                fallos.append("el padre no retiró el marco aislado tras el tiempo límite")
            ms = datos_inf.get("desde_padre_ms") or 0
            if not (2000 <= ms <= 6000):
                fallos.append(f"tiempo de corte fuera de rango: {ms} ms")
        try:
            ping = r(
                "POST",
                "/execute/sync",
                {"script": "return {vivo: true, ahora: Math.round(performance.now())};", "args": []},
                timeout=4,
            )
        except Exception as e:
            ping = None
            fallos.append(f"el padre no respondió después del bucle infinito: {e}")
        if not ping or not ping.get("vivo"):
            fallos.append(f"ping al padre tras el corte falló: {ping}")

        if ServidorExterno.peticiones:
            fallos.append(f"el servidor externo recibió peticiones: {ServidorExterno.peticiones}")
        ajenas = [
            p for p in ServidorLocal.peticiones
            if p[2] >= 400 and p[1] != "/favicon.ico"
        ]
        if ajenas:
            fallos.append(f"peticiones locales con error: {ajenas}")

        if not fallos:
            print("OK: ejercicio de ejemplo resuelto en iframe aislado con worker Brython")
            print(f"OK: sonda iframe: {json.dumps(sonda, ensure_ascii=False)}")
            print(f"OK: sonda worker: {json.dumps(sw, ensure_ascii=False)}")
            print(f"OK: bucle infinito cortado por tiempo a los {datos_inf.get('desde_padre_ms')} ms; padre sigue respondiendo")
            print(f"OK: 0 peticiones al servidor externo; {len(ServidorLocal.peticiones)} peticiones locales")
            print(f"OK: sintaxis: {d.get('sintaxis')}")
            print(f"OK: ejecución: {d.get('runtime')}")
            print(f"OK: tiempos: {datos.get('ms')} ms en marco, {datos.get('desde_padre_ms')} ms desde el padre")
        else:
            for f in fallos:
                print("FALLO:", f)
        return 0 if not fallos else 1
    finally:
        if session:
            try:
                g.peticion("DELETE", f"/session/{session}", timeout=10)
            except Exception:
                pass
        g.cerrar()
        local.shutdown()
        externo.shutdown()


if __name__ == "__main__":
    sys.exit(main())
