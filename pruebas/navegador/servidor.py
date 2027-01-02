"""Servidor HTTP local de pruebas para DatherX Códice.

Sirve el repositorio en 127.0.0.1 con un puerto libre, instrumenta index.html
con un script externo local de captura de errores (permitido por la CSP de la
app porque es del mismo origen) y registra cada ruta pedida. Sin red externa.
"""

from __future__ import annotations

import threading
import urllib.parse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class ServidorPruebas:
    def __init__(self, raiz: Path):
        self.raiz = raiz
        self.registro: list[str] = []
        self.candado = threading.Lock()
        self.captura_js = (raiz / "pruebas" / "navegador" / "captura-errores.js").read_text(encoding="utf-8")
        html = (raiz / "index.html").read_text(encoding="utf-8")
        inyectar = '<script src="/__prueba__/captura.js"></script>\n'
        if "<head>" not in html:
            raise RuntimeError("index.html no contiene <head>")
        self.html = html.replace("</head>", inyectar + "</head>", 1)
        self._httpd = None
        self._hilo = None

    def iniciar(self) -> str:
        servidor = self

        class Manejador(SimpleHTTPRequestHandler):
            def __init__(self, *args, **kwargs):
                super().__init__(*args, directory=str(servidor.raiz), **kwargs)

            def log_message(self, format, *args):  # noqa: A002
                pass

            def end_headers(self):
                # Sin caché: cada prueba debe pedir de verdad sus recursos y el
                # registro de rutas refleja todas las peticiones locales.
                self.send_header("Cache-Control", "no-store")
                super().end_headers()

            def do_GET(self):
                ruta = urllib.parse.urlsplit(self.path).path
                with servidor.candado:
                    servidor.registro.append(ruta)
                if ruta in ("/", "/index.html"):
                    datos = servidor.html.encode("utf-8")
                    self.send_response(200)
                    self.send_header("Content-Type", "text/html; charset=utf-8")
                    self.send_header("Content-Length", str(len(datos)))
                    self.end_headers()
                    self.wfile.write(datos)
                    return
                if ruta == "/__prueba__/captura.js":
                    datos = servidor.captura_js.encode("utf-8")
                    self.send_response(200)
                    self.send_header("Content-Type", "text/javascript; charset=utf-8")
                    self.send_header("Content-Length", str(len(datos)))
                    self.end_headers()
                    self.wfile.write(datos)
                    return
                if ruta == "/favicon.ico":
                    self.send_response(404)
                    self.end_headers()
                    return
                super().do_GET()

        self._httpd = ThreadingHTTPServer(("127.0.0.1", 0), Manejador)
        self._httpd.daemon_threads = True
        puerto = self._httpd.server_address[1]
        self._hilo = threading.Thread(target=self._httpd.serve_forever, daemon=True)
        self._hilo.start()
        return f"http://127.0.0.1:{puerto}"

    def rutas(self) -> list[str]:
        with self.candado:
            return list(self.registro)

    def limpiar_registro(self) -> None:
        with self.candado:
            self.registro.clear()

    def cerrar(self) -> None:
        if self._httpd:
            self._httpd.shutdown()
            self._httpd.server_close()
            self._httpd = None


class Servidor404:
    """Sirve el repositorio bajo /codice/ e imita la 404 de GitHub Pages.

    Las rutas inexistentes responden HTTP 404 con el contenido de 404.html
    (igual que GitHub Pages en un sitio de proyecto); /codice/404.html directo
    responde HTTP 200. Registra (método, ruta, código) de cada petición.
    """

    def __init__(self, raiz: Path):
        self.raiz = raiz
        self.registro: list[tuple[str, str, int]] = []
        self.candado = threading.Lock()
        self._httpd = None
        self._hilo = None

    def iniciar(self) -> str:
        servidor = self

        class Manejador(SimpleHTTPRequestHandler):
            def __init__(self, *args, **kwargs):
                super().__init__(*args, directory=str(servidor.raiz), **kwargs)

            def log_message(self, format, *args):  # noqa: A002
                pass

            def translate_path(self, path):
                limpio = urllib.parse.urlsplit(path).path
                if limpio == "/codice" or limpio.startswith("/codice/"):
                    resto = limpio[len("/codice"):] or "/"
                else:
                    resto = limpio
                return super().translate_path(resto)

            def send_response(self, code, message=None):
                super().send_response(code, message)
                with servidor.candado:
                    servidor.registro.append((self.command, self.path, code))

            def end_headers(self):
                self.send_header("Cache-Control", "no-store")
                super().end_headers()

            def send_head(self):
                ruta = self.translate_path(self.path)
                if not Path(ruta).exists():
                    return self._servir_404()
                return super().send_head()

            def _servir_404(self):
                cuerpo = (servidor.raiz / "404.html").read_bytes()
                self.send_response(404, "File not found")
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(cuerpo)))
                self.end_headers()
                if self.command != "HEAD":
                    self.wfile.write(cuerpo)
                return None

        self._httpd = ThreadingHTTPServer(("127.0.0.1", 0), Manejador)
        self._httpd.daemon_threads = True
        puerto = self._httpd.server_address[1]
        self._hilo = threading.Thread(target=self._httpd.serve_forever, daemon=True)
        self._hilo.start()
        return f"http://127.0.0.1:{puerto}"

    def rutas(self) -> list[tuple[str, str, int]]:
        with self.candado:
            return list(self.registro)

    def limpiar_registro(self) -> None:
        with self.candado:
            self.registro.clear()

    def cerrar(self) -> None:
        if self._httpd:
            self._httpd.shutdown()
            self._httpd.server_close()
            self._httpd = None
