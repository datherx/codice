#!/usr/bin/env python3
"""Suite de pruebas reales de DatherX Códice en Firefox headless vía Marionette.

Uso:
    python3 pruebas/navegador/ejecutar.py
    python3 pruebas/navegador/ejecutar.py --solo soluciones
    python3 pruebas/navegador/ejecutar.py --capturas /tmp/opencode/codice-f1/capturas

No modifica la app: levanta un servidor HTTP local en 127.0.0.1, sirve el
repositorio e instrumenta index.html con un script externo local de captura de
errores (permitido por la CSP `script-src 'self'`). Sin red externa.
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
import time
import traceback
import urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(Path(__file__).resolve().parent))

from marioneta import Cliente, ErrorMarioneta  # noqa: E402
from servidor import Servidor404, ServidorPruebas  # noqa: E402

PRUEBAS = []


def prueba(nombre):
    def deco(fn):
        PRUEBAS.append((nombre, fn))
        return fn
    return deco


def cargar_soluciones() -> dict:
    codigo = (
        "const fs = require('node:fs'), vm = require('node:vm');"
        "vm.runInThisContext(fs.readFileSync(process.argv[1], 'utf8'));"
        "process.stdout.write(JSON.stringify(globalThis.SOLUCIONES_CODICE));"
    )
    salida = subprocess.check_output(
        ["node", "-e", codigo, str(RAIZ / "pruebas" / "soluciones" / "soluciones.js")],
        text=True,
    )
    return json.loads(salida)


class Contexto:
    def __init__(self, cliente: Cliente, url: str, servidor: ServidorPruebas, capturas: Path | None):
        self.c = cliente
        self.url = url.rstrip("/")
        self.servidor = servidor
        self.descargas = cliente.descargas
        self.capturas = capturas
        self.iniciado = False
        self.soluciones = cargar_soluciones()

    # --- utilidades básicas -------------------------------------------------

    def js(self, script, *args):
        return self.c.js(script, *args)

    def js_async(self, script, *args):
        return self.c.js_async(script, *args)

    def sleep(self, segundos):
        time.sleep(segundos)

    def check(self, cond, mensaje="condición fallida"):
        if not cond:
            raise AssertionError(mensaje)

    def igual(self, real, esperado, mensaje=""):
        if real != esperado:
            raise AssertionError(f"{mensaje + ': ' if mensaje else ''}esperado {esperado!r}, obtenido {real!r}")

    def wait_js(self, expresion, timeout=10.0, mensaje=None):
        limite = time.monotonic() + timeout
        ultimo = None
        while time.monotonic() < limite:
            try:
                if self.js("return !!(" + expresion + ")"):
                    return True
            except Exception as exc:  # la página puede estar navegando
                ultimo = exc
            time.sleep(0.05)
        raise AssertionError(mensaje or f"tiempo agotado esperando: {expresion} ({ultimo})")

    def revisar_errores(self):
        errs = self.js("return (window.__erroresPrueba || []).slice()") or []
        if errs:
            raise AssertionError("errores de consola/página: " + " | ".join(str(e) for e in errs[:5]))

    def captura(self, nombre: str):
        if not self.capturas:
            return None
        # La animación de entrada dura 0.25 s: esperar a que termine para que la
        # captura salga a plena opacidad.
        self.sleep(0.45)
        ruta = self.capturas / nombre
        self.c.captura(ruta)
        return ruta

    # --- navegación ---------------------------------------------------------

    def _url(self, hash_=""):
        return f"{self.url}/?prueba={time.monotonic_ns()}{hash_}"

    def recargar(self, hash_=""):
        self.c.navegar(self._url(hash_))
        self.wait_js(
            "document.readyState === 'complete' && window.Codice && "
            "(document.getElementById('vista-inicio') || document.getElementById('vista-ejercicio') || "
            "document.getElementById('vista-no-encontrada') || document.getElementById('vista-error'))",
            timeout=12,
        )
        self.sleep(0.06)

    def fresh(self, limpiar=True):
        if not self.iniciado:
            self.recargar()
            self.iniciado = True
        if limpiar:
            self.js("try { localStorage.clear(); } catch (e) {} return true;")
        self.recargar()

    def abrir_inicio(self):
        self.js("location.hash = '#/'")
        self.wait_js("!!document.getElementById('vista-inicio')", timeout=5)
        self.sleep(0.05)

    def abrir_ejercicio(self, id_ejercicio: str):
        self.js("location.hash = arguments[0]", "#/ejercicio/" + id_ejercicio)
        esperado = json.dumps(id_ejercicio)
        self.wait_js(
            "(function(){var v = document.getElementById('vista-ejercicio');"
            f"return !!(v && v.getAttribute('data-id') === {esperado});}})()",
            timeout=6,
            mensaje=f"no se abrió el ejercicio {id_ejercicio}",
        )
        self.sleep(0.06)

    def click(self, selector: str):
        sel = json.dumps(selector)
        ok = self.js(f"var e = document.querySelector({sel}); if (!e) return false; e.click(); return true;")
        self.check(ok, f"no existe el elemento {selector}")
        self.sleep(0.04)

    # --- estado local y UI --------------------------------------------------

    def estado_local(self):
        return self.js("""
          try {
            var t = localStorage.getItem('datherx_codice_v1');
            return t ? JSON.parse(t) : null;
          } catch (e) { return null; }
        """)

    def entrada_local(self, id_ejercicio: str):
        e = self.estado_local()
        if not e or not isinstance(e.get("ejercicios"), dict):
            return None
        return e["ejercicios"].get(id_ejercicio)

    def anuncio(self):
        return self.js("return document.getElementById('anuncios').textContent")

    def responder(self, valor):
        tipo = self.js(
            "var v = document.getElementById('vista-ejercicio'); return v ? v.getAttribute('data-tipo') : '';"
        )
        if tipo == "codigo":
            ok = self.js(
                "var e = document.getElementById('editor-codigo'); if (!e) return false;"
                "e.value = String(arguments[0]); e.dispatchEvent(new Event('input', {bubbles: true}));"
                "return e.value.length;",
                valor,
            )
            self.check(ok is not False and ok is not None, "no se pudo escribir el editor")
        elif tipo == "opcion_multiple":
            ok = self.js("""
              var r = document.getElementById('opcion-' + String(arguments[0]));
              if (!r) return false;
              r.click();
              if (!r.checked) { r.checked = true; r.dispatchEvent(new Event('change', {bubbles: true})); }
              return r.checked;
            """, str(valor))
            self.check(ok is True, f"no se pudo marcar la opción {valor}")
        elif tipo == "respuesta_corta":
            ok = self.js(
                "var e = document.getElementById('respuesta-corta'); if (!e) return false;"
                "e.value = String(arguments[0]); e.dispatchEvent(new Event('input', {bubbles: true}));"
                "return e.value;",
                valor,
            )
            self.check(ok is not False and ok is not None, "no se pudo escribir la respuesta corta")
        else:
            raise AssertionError("tipo de ejercicio desconocido: " + str(tipo))
        self.sleep(0.03)

    def resultado(self):
        return self.js("""
          var r = document.getElementById('resultado');
          if (!r) return null;
          var pruebas = Array.prototype.map.call(r.querySelectorAll('.prueba'), function (li) {
            return {
              ok: li.classList.contains('prueba-ok'),
              marca: (li.querySelector('.prueba-marca') || {}).textContent || '',
              nombre: (li.querySelector('.prueba-nombre') || {}).textContent || '',
              mensaje: (li.querySelector('.prueba-mensaje') || {}).textContent || ''
            };
          });
          var salida = r.querySelector('.salida-programa');
          var detalle = r.querySelector('.resultado-detalle-error');
          var titulo = r.querySelector('.resultado-titulo');
          var conteo = r.querySelector('.resultado-conteo');
          var tiempo = r.querySelector('.resultado-tiempo');
          var ayudas = Array.prototype.map.call(r.querySelectorAll('.ayuda'), function (a) { return a.textContent; });
          return {
            estado: r.dataset.estado || '',
            clase: r.className,
            titulo: titulo ? titulo.textContent : '',
            detalle: detalle ? detalle.textContent : '',
            pruebas: pruebas,
            conteo: conteo ? conteo.textContent : '',
            salida: salida ? salida.textContent : '',
            tiempo: tiempo ? tiempo.textContent : '',
            ayudas: ayudas,
            ariaBusy: r.getAttribute('aria-busy')
          };
        """)

    def esperar_resultado(self, timeout=25.0):
        self.wait_js("""
          (function () {
            var r = document.getElementById('resultado');
            var b = document.getElementById('btn-probar');
            if (!r || !b) return false;
            if (b.disabled) return false;
            if (r.classList.contains('resultado-ejecutando')) return false;
            var e = r.dataset.estado;
            return e === 'ok' || e === 'error' || e === 'timeout' || e === 'aviso';
          })()
        """, timeout=timeout, mensaje="tiempo agotado esperando resultado de Probar")
        self.sleep(0.03)
        return self.resultado()

    def probar(self, timeout=25.0):
        self.click("#btn-probar")
        return self.esperar_resultado(timeout=timeout)

    def chip(self):
        return self.js("""
          var c = document.getElementById('estado-ejercicio');
          return c ? {texto: c.textContent, clase: c.className} : null;
        """)

    def progreso(self):
        return self.js("""
          var b = document.getElementById('progreso-barra');
          return {
            valor: b ? b.value : null,
            max: b ? b.max : null,
            texto: (document.getElementById('progreso-texto') || {}).textContent || '',
            detalle: (document.getElementById('progreso-detalle') || {}).textContent || ''
          };
        """)

    def tarjetas(self):
        return self.js("""
          return Array.prototype.map.call(document.querySelectorAll('.tarjeta-ejercicio'), function (a) {
            return {
              id: a.getAttribute('data-id'),
              clase: a.className,
              chip: (a.querySelector('.chip') || {}).textContent || '',
              pistas: (a.querySelector('.tarjeta-pistas') || {}).textContent || '',
              href: a.getAttribute('href')
            };
          });
        """)

    # --- diálogo, archivos, descargas --------------------------------------

    def esperar_dialogo(self):
        self.wait_js("(function(){var d = document.getElementById('dialogo-confirmar'); return !!(d && d.open);})()", timeout=4)
        self.sleep(0.04)

    def esperar_sin_dialogo(self):
        self.wait_js("!document.getElementById('dialogo-confirmar')", timeout=4)
        self.sleep(0.08)

    def aceptar_dialogo(self):
        self.esperar_dialogo()
        self.click("#dialogo-confirmar-aceptar")
        self.esperar_sin_dialogo()

    def cancelar_dialogo(self):
        self.esperar_dialogo()
        self.click("#dialogo-confirmar-cancelar")
        self.esperar_sin_dialogo()

    def mensaje_datos(self):
        return self.js("""
          var m = document.getElementById('mensaje-datos');
          return m ? {texto: m.textContent, clase: m.className} : null;
        """)

    def subir_archivo(self, texto: str, nombre="respaldo.json", timeout=5.0):
        self.js("var m = document.getElementById('mensaje-datos'); if (m) { m.textContent = ''; m.className = 'mensaje'; } return true;")
        self.js("""
          var input = document.getElementById('archivo-importar');
          var dt = new DataTransfer();
          dt.items.add(new File([arguments[0]], arguments[1], {type: 'application/json'}));
          input.files = dt.files;
          input.dispatchEvent(new Event('change', {bubbles: true}));
          return input.files.length;
        """, texto, nombre)
        limite = time.monotonic() + timeout
        while time.monotonic() < limite:
            m = self.mensaje_datos()
            if m and m["texto"].strip():
                return m
            time.sleep(0.05)
        raise AssertionError("no apareció mensaje tras importar archivo")

    def esperar_descarga(self, timeout=6.0):
        limite = time.monotonic() + timeout
        while time.monotonic() < limite:
            archivos = [p for p in self.descargas.glob("codice-respaldo-*.json") if p.is_file()]
            if archivos:
                p = sorted(archivos, key=lambda x: x.stat().st_mtime)[-1]
                if p.stat().st_size > 0:
                    return p
            time.sleep(0.1)
        raise AssertionError("no se descargó el respaldo JSON")

    # --- accesibilidad / desbordes ----------------------------------------

    def medir_objetivos(self, ambito="documento"):
        return self.js(r"""
          var ambito = arguments[0];
          var raiz = ambito === 'documento' ? document : document.querySelector(ambito);
          if (!raiz) return [{id: 'ambito-inexistente:' + ambito, w: 0, h: 0}];
          var els = raiz.querySelectorAll('a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"])');
          var malos = [];
          var total = 0;
          for (var i = 0; i < els.length; i++) {
            var e = els[i];
            if (e.closest('[hidden]')) continue;
            if (e.disabled) continue;
            if (e.getAttribute('aria-hidden') === 'true' || e.tabIndex === -1) continue;
            var cs = getComputedStyle(e);
            if (cs.display === 'none' || cs.visibility === 'hidden') continue;
            var r = e.getBoundingClientRect();
            if (e.tagName === 'INPUT' && (e.type === 'radio' || e.type === 'checkbox') && r.width <= 24) {
              var lab = e.closest('label') || (e.id ? document.querySelector('label[for="' + e.id + '"]') : null);
              if (!lab) continue;
              var cs2 = getComputedStyle(lab);
              if (cs2.display === 'none' || cs2.visibility === 'hidden') continue;
              r = lab.getBoundingClientRect();
            }
            if (r.width === 0 || r.height === 0) continue;
            total++;
            if (r.width < 44 || r.height < 44) {
              malos.push({
                id: e.id || e.className || e.tagName,
                w: Math.round(r.width * 10) / 10,
                h: Math.round(r.height * 10) / 10
              });
            }
          }
          return {total: total, malos: malos};
        """, ambito)

    def comprobar_objetivos(self, ambito, etiqueta):
        r = self.medir_objetivos(ambito)
        if isinstance(r, list):
            raise AssertionError(f"{etiqueta}: medición inválida {r}")
        self.check(r["total"] > 0, f"sin controles medidos en {etiqueta}")
        self.check(not r["malos"], f"objetivos menores a 44 px en {etiqueta}: {r['malos'][:8]}")

    def desbordes(self):
        return self.js(r"""
          var de = document.documentElement;
          var malos = [];
          var els = document.querySelectorAll('body *');
          for (var i = 0; i < els.length; i++) {
            var e = els[i];
            if (e.closest('[hidden], .sr-only, .marco-aislado, .salto, .enlace-descarga')) continue;
            var cs = getComputedStyle(e);
            if (cs.display === 'none' || cs.visibility === 'hidden' || cs.position === 'fixed') continue;
            var r = e.getBoundingClientRect();
            if (r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1)) {
              malos.push({
                tag: e.tagName,
                id: e.id,
                clase: String(e.className || '').slice(0, 40),
                left: Math.round(r.left),
                right: Math.round(r.right)
              });
              if (malos.length >= 8) break;
            }
          }
          return {
            iw: window.innerWidth,
            cw: de.clientWidth,
            sw: de.scrollWidth,
            bodySw: document.body.scrollWidth,
            malos: malos
          };
        """)

    def comprobar_sin_desborde(self, etiqueta):
        r = self.desbordes()
        self.check(r["malos"] == [], f"elementos fuera del ancho en {etiqueta}: {r['malos']}")
        self.check(r["sw"] <= r["cw"] + 1, f"desborde horizontal en {etiqueta}: scrollWidth={r['sw']} clientWidth={r['cw']}")


# ---------------------------------------------------------------------------
# Pruebas
# ---------------------------------------------------------------------------

@prueba("arranque: portada, 16 ejercicios, fuentes locales, CSP y 0 peticiones externas")
def prueba_arranque(ctx):
    ctx.c.ventana(1440, 960)
    ctx.servidor.limpiar_registro()
    ctx.fresh()
    info = ctx.js(r"""
      var meta = document.querySelector('meta[http-equiv="Content-Security-Policy"]');
      var scripts = Array.prototype.map.call(document.scripts, function (s) { return s.src; });
      var hojas = Array.prototype.map.call(document.styleSheets, function (h) { return h.href || ''; });
      var enlaces = Array.prototype.map.call(document.querySelectorAll('a[href^="http"]'), function (a) { return a.href; });
      var recursos = performance.getEntriesByType('resource').map(function (e) { return e.name; });
      var almacen = Codice.banco.crear();
      var b = document.getElementById('progreso-barra');
      return {
        title: document.title,
        lang: document.documentElement.lang,
        vista: document.body.getAttribute('data-vista'),
        cards: document.querySelectorAll('.tarjeta-ejercicio').length,
        grupos: document.querySelectorAll('.grupo').length,
        h1: document.querySelectorAll('h1').length,
        h1texto: (document.querySelector('h1') || {}).textContent || '',
        barraTag: b ? b.tagName : '',
        barraValor: b ? b.value : null,
        barraMax: b ? b.max : null,
        progreso: (document.getElementById('progreso-texto') || {}).textContent || '',
        detalle: (document.getElementById('progreso-detalle') || {}).textContent || '',
        scripts: scripts, hojas: hojas, enlacesExternos: enlaces, recursos: recursos,
        cookie: document.cookie, storageKeys: Object.keys(localStorage),
        iframes: document.querySelectorAll('iframe').length,
        csp: meta ? meta.content : '',
        modulosFaltan: ['banco', 'almacenamiento', 'runtime', 'interfaz'].filter(function (n) { return !Codice[n]; }),
        banco: {ok: almacen.ok, total: almacen.total(), id: almacen.modulo.id},
        descripcion: (document.querySelector('meta[name="description"]') || {}).content || '',
        viewport: (document.querySelector('meta[name="viewport"]') || {}).content || '',
        marcaAlt: (document.querySelector('.marca-isotipo') || {}).getAttribute ? document.querySelector('.marca-isotipo').getAttribute('alt') : 'ausente'
      };
    """)
    fuentes = ctx.js_async(r"""
      var cb = arguments[arguments.length - 1];
      document.fonts.ready.then(function () {
        cb({
          status: document.fonts.status,
          size: document.fonts.size,
          sg: document.fonts.check('700 16px "Space Grotesk"'),
          inter: document.fonts.check('400 16px Inter')
        });
      });
    """)
    ctx.igual(info["lang"], "es")
    ctx.igual(info["vista"], "inicio")
    ctx.igual(info["title"], "Códice · Informática · Nivel 1 · Fundamentos — DatherX Códice")
    ctx.igual(info["cards"], 16)
    ctx.igual(info["grupos"], 6)
    ctx.igual(info["h1"], 1)
    ctx.check("Practica Informática" in info["h1texto"], info["h1texto"])
    ctx.igual(info["barraTag"], "PROGRESS")
    ctx.igual(info["barraValor"], 0)
    ctx.igual(info["barraMax"], 16)
    ctx.igual(info["progreso"], "0 / 16")
    ctx.check("0 de 16 resueltos" in info["detalle"], info["detalle"])
    ctx.check("en progreso" in info["detalle"] and "sin empezar" in info["detalle"], info["detalle"])
    ctx.check("datherx_codice_v1" in info["descripcion"] or "Códice" in info["descripcion"])
    ctx.check("width=device-width" in info["viewport"], info["viewport"])
    ctx.igual(info["modulosFaltan"], [])
    ctx.igual(info["banco"], {"ok": True, "total": 16, "id": "informatica-n1"})
    for fragmento in ["default-src 'self'", "script-src 'self'", "connect-src 'none'", "frame-src 'self'", "base-uri 'none'"]:
        ctx.check(fragmento in info["csp"], f"CSP sin «{fragmento}»: {info['csp']}")
    ctx.check(all(s.startswith(ctx.url + "/") for s in info["scripts"]), f"script externo: {info['scripts']}")
    ctx.check(sum(1 for s in info["scripts"] if s.endswith("/__prueba__/captura.js")) == 1, "falta captura externa")
    ctx.check(all(h.startswith(ctx.url + "/") for h in info["hojas"] if h), f"hoja externa: {info['hojas']}")
    permitidos = {"https://datherx.github.io/datherx/academia/", "https://datherx.github.io/"}
    ctx.check(len(info["enlacesExternos"]) == 3, f"enlaces externos: {info['enlacesExternos']}")
    for u in info["enlacesExternos"]:
        ctx.check(u in permitidos, f"enlace externo no permitido: {u}")
    ctx.check(all(r.startswith(ctx.url + "/") for r in info["recursos"]), f"recurso externo: {info['recursos']}")
    ctx.igual(info["cookie"], "")
    ctx.igual(info["storageKeys"], [])
    ctx.igual(info["iframes"], 0)
    ctx.check(info["marcaAlt"] == "", "el isotipo decorativo debe llevar alt vacío")
    ctx.igual(fuentes["status"], "loaded")
    ctx.check(fuentes["size"] >= 5, f"fuentes declaradas: {fuentes}")
    ctx.check(fuentes["sg"] is True and fuentes["inter"] is True, f"fuentes locales no disponibles: {fuentes}")
    rutas = ctx.servidor.rutas()
    for esperada in [
        "/", "/css/codice.css", "/js/nucleo.js", "/js/app.js", "/contenido/informatica/nivel-1.js",
        "/assets/isotipo.svg", "/assets/fuentes/SpaceGrotesk-Bold.woff2", "/assets/fuentes/Inter-Regular.woff2",
        "/__prueba__/captura.js",
    ]:
        ctx.check(esperada in rutas, f"falta petición local esperada: {esperada}")
    ctx.check(all(r.startswith("/") and "http" not in r for r in rutas), f"ruta no local: {rutas}")
    ctx.comprobar_objetivos("#vista-inicio", "portada")
    ctx.captura("01-portada-1440.png")


@prueba("concepto: opción múltiple, respuesta corta, normalización y persistencia")
def prueba_concepto(ctx):
    ctx.c.ventana(1280, 900)
    ctx.fresh()

    # Sin selección no se guarda ni se evalúa.
    ctx.abrir_ejercicio("inf-n1-003")
    r = ctx.probar()
    ctx.igual(r["estado"], "aviso")
    ctx.check("Selecciona una opción" in r["titulo"], r["titulo"])
    ctx.igual(ctx.entrada_local("inf-n1-003"), None, "no debía guardar sin selección")

    # 001: fallar y luego acertar.
    ctx.abrir_ejercicio("inf-n1-001")
    ctx.responder("0")
    r = ctx.probar()
    ctx.igual(r["estado"], "error")
    ctx.igual(r["titulo"], "Respuesta incorrecta.")
    ctx.igual(len(r["pruebas"]), 1)
    ctx.check(r["pruebas"][0]["ok"] is False and r["pruebas"][0]["marca"] == "Falla")
    ctx.igual(ctx.chip(), {"texto": "En progreso", "clase": "chip chip-en_progreso"})
    ctx.igual(ctx.entrada_local("inf-n1-001"), {"estado": "en_progreso", "respuesta": "0", "pistas": 0})

    ctx.responder("1")
    r = ctx.probar()
    ctx.igual(r["estado"], "ok")
    ctx.igual(r["titulo"], "¡Correcto!")
    ctx.check(r["pruebas"][0]["ok"] is True and r["pruebas"][0]["marca"] == "Pasa")
    ctx.igual(ctx.chip(), {"texto": "Resuelto", "clase": "chip chip-resuelto"})
    ctx.igual(ctx.entrada_local("inf-n1-001"), {"estado": "resuelto", "respuesta": "1", "pistas": 0})
    ctx.check("Correcto" in ctx.anuncio() or "Resuelto" in ctx.anuncio(), ctx.anuncio())
    ctx.check(ctx.js("var b = document.getElementById('btn-siguiente'); return !b.hidden && b.getAttribute('href') === '#/ejercicio/inf-n1-002';"), "botón siguiente")

    # 002: respuesta corta con coma de millares y espacios.
    ctx.abrir_ejercicio("inf-n1-002")
    ctx.responder("2000")
    r = ctx.probar()
    ctx.igual(r["estado"], "error")
    ctx.check("no coincide" in r["pruebas"][0]["mensaje"], r["pruebas"][0]["mensaje"])
    ctx.responder(" 2,048 ")
    r = ctx.probar()
    ctx.igual(r["estado"], "ok")
    ctx.igual(r["titulo"], "¡Correcto!")
    ent = ctx.entrada_local("inf-n1-002")
    ctx.check(ent["estado"] == "resuelto" and ent["respuesta"].strip() == "2,048" and ent["pistas"] == 0, str(ent))
    ctx.igual(ctx.chip(), {"texto": "Resuelto", "clase": "chip chip-resuelto"})

    # Persistencia tras recargar.
    ctx.recargar()
    ctx.igual(ctx.progreso()["texto"], "2 / 16")
    ctx.igual(ctx.progreso()["detalle"], "2 de 16 resueltos · 0 en progreso · 0 con pistas · 14 sin empezar")
    ctx.igual(ctx.progreso()["valor"], 2)
    tarjetas = {t["id"]: t for t in ctx.tarjetas()}
    ctx.check("estado-resuelto" in tarjetas["inf-n1-001"]["clase"] and tarjetas["inf-n1-001"]["chip"] == "Resuelto")
    ctx.check("estado-resuelto" in tarjetas["inf-n1-002"]["clase"] and tarjetas["inf-n1-002"]["chip"] == "Resuelto")
    ctx.check("estado-sin_empezar" in tarjetas["inf-n1-003"]["clase"] and tarjetas["inf-n1-003"]["chip"] == "Sin empezar")
    ctx.igual(len(ctx.estado_local()["ejercicios"]), 2)

    # Al volver: resultado previo visible; reiniciar y probar variante «2048 bytes».
    ctx.abrir_ejercicio("inf-n1-002")
    ctx.igual(ctx.js("return document.getElementById('respuesta-corta').value"), " 2,048 ")
    prev = ctx.resultado()
    ctx.igual(prev["estado"], "previo")
    ctx.check("Ejercicio resuelto" in prev["titulo"], prev["titulo"])
    ctx.check(ctx.js("return !document.getElementById('btn-siguiente').hidden"), "siguiente visible al volver")
    ctx.click("#btn-reiniciar")
    ctx.aceptar_dialogo()
    ctx.wait_js("!!document.getElementById('vista-ejercicio') && document.getElementById('respuesta-corta').value === ''")
    ctx.igual(ctx.chip(), {"texto": "Sin empezar", "clase": "chip chip-sin_empezar"})
    ctx.igual(ctx.entrada_local("inf-n1-002"), None)
    ctx.responder("2048 BYTES")
    r = ctx.probar()
    ctx.igual(r["estado"], "ok")
    ctx.igual(ctx.entrada_local("inf-n1-002")["estado"], "resuelto")
    ctx.igual(ctx.chip()["texto"], "Resuelto")


@prueba("pistas, reinicio con diálogo (Escape, cancelar, aceptar) y estado con pistas")
def prueba_pistas_reinicio(ctx):
    ctx.c.ventana(1280, 900)
    ctx.fresh()
    ctx.abrir_ejercicio("inf-n1-005")
    n = ctx.js("return Codice.banco.crear().obtener('inf-n1-005').pistas.length")
    ctx.check(n >= 2, f"el ejercicio debe tener 2+ pistas, tiene {n}")
    ctx.igual(ctx.js("return document.getElementById('btn-pista').textContent"), f"Ver pista 1 de {n}")
    ctx.igual(ctx.js("return document.querySelectorAll('#pistas-lista li').length"), 0)

    for i in range(1, n + 1):
        ctx.click("#btn-pista")
        ctx.wait_js(f"document.querySelectorAll('#pistas-lista li').length === {i}")
        ctx.igual(ctx.entrada_local("inf-n1-005")["pistas"], i)
        ctx.igual(ctx.chip()["texto"], "Con pistas usadas")
        ctx.check(f"Pista {i} de {n}" in ctx.anuncio(), ctx.anuncio())
    ctx.igual(ctx.js("return document.getElementById('btn-pista').disabled"), True)
    ctx.igual(ctx.js("return document.getElementById('btn-pista').textContent"), "Ya viste todas las pistas")

    ctx.responder("print(100)")
    ctx.igual(ctx.entrada_local("inf-n1-005")["pistas"], n, "escribir no debe borrar las pistas")
    ctx.igual(ctx.entrada_local("inf-n1-005")["respuesta"], "print(100)")

    # Reiniciar → Escape nativo del <dialog>.
    ctx.click("#btn-reiniciar")
    ctx.esperar_dialogo()
    ctx.igual(ctx.js("return document.getElementById('dialogo-titulo').textContent"), "Reiniciar ejercicio")
    ctx.check("Se borrará tu respuesta" in ctx.js("return document.getElementById('dialogo-mensaje').textContent"))
    ctx.igual(ctx.js("return document.activeElement.id"), "dialogo-confirmar-cancelar")
    ctx.comprobar_objetivos("#dialogo-confirmar", "diálogo de confirmación")
    ctx.c.teclas("#dialogo-confirmar-cancelar", "\ue00c")
    ctx.esperar_sin_dialogo()
    ctx.igual(ctx.entrada_local("inf-n1-005")["pistas"], n, "Escape no debe borrar")
    ctx.igual(ctx.js("return document.getElementById('editor-codigo').value"), "print(100)")
    ctx.igual(ctx.js("return document.querySelectorAll('#pistas-lista li').length"), n)

    # Reiniciar → Cancelar.
    ctx.click("#btn-reiniciar")
    ctx.cancelar_dialogo()
    ctx.check(ctx.entrada_local("inf-n1-005") is not None, "Cancelar no debe borrar")

    # Reiniciar → Aceptar.
    ctx.click("#btn-reiniciar")
    ctx.aceptar_dialogo()
    ctx.wait_js("document.getElementById('editor-codigo') && document.querySelectorAll('#pistas-lista li').length === 0")
    ctx.igual(ctx.chip(), {"texto": "Sin empezar", "clase": "chip chip-sin_empezar"})
    ctx.igual(ctx.entrada_local("inf-n1-005"), None)
    inicio = ctx.js("return Codice.banco.crear().obtener('inf-n1-005').inicio")
    ctx.igual(ctx.js("return document.getElementById('editor-codigo').value"), inicio)
    ctx.igual(ctx.js("return document.getElementById('btn-pista').textContent"), f"Ver pista 1 de {n}")
    ctx.igual(ctx.js("return document.getElementById('btn-pista').disabled"), False)
    ctx.check("Ejercicio reiniciado" in ctx.anuncio(), ctx.anuncio())

    # Resolver con una pista usada → «Resuelto con pistas» también en portada.
    ctx.click("#btn-pista")
    ctx.wait_js("document.querySelectorAll('#pistas-lista li').length === 1")
    sol = ctx.soluciones["inf-n1-005"]["correcta"]
    ctx.responder(sol)
    r = ctx.probar()
    ctx.igual(r["estado"], "ok")
    ctx.igual(ctx.chip(), {"texto": "Resuelto con pistas", "clase": "chip chip-resuelto"})
    ctx.abrir_inicio()
    ctx.igual(ctx.progreso()["texto"], "1 / 16")
    ctx.check("1 de 16 resueltos" in ctx.progreso()["detalle"] and "0 en progreso" in ctx.progreso()["detalle"], ctx.progreso()["detalle"])
    t = {x["id"]: x for x in ctx.tarjetas()}["inf-n1-005"]
    ctx.check("estado-resuelto" in t["clase"] and t["chip"] == "Resuelto con pistas", str(t))
    ctx.check("1 pista usada" in t["pistas"], str(t))


@prueba("código: correcto, pruebas fallidas, NameError, sintaxis, salida y persistencia")
def prueba_codigo(ctx):
    ctx.c.ventana(1280, 900)
    ctx.fresh()
    ctx.abrir_ejercicio("inf-n1-005")
    ctx.igual(ctx.js("return document.getElementById('editor-codigo').getAttribute('wrap')"), "off")
    ctx.igual(ctx.js("return document.getElementById('editor-codigo').getAttribute('maxlength')"), "20000")
    ctx.igual(ctx.js("return document.getElementById('editor-codigo').getAttribute('aria-keyshortcuts')"), "Control+Enter")
    ctx.igual(ctx.js("return document.getElementById('numeros-linea').textContent"), "1\n2\n3\n4\n5")
    ctx.check("5 líneas" in ctx.js("return document.getElementById('conteo-editor').textContent"))

    sol = ctx.soluciones["inf-n1-005"]
    ctx.responder(sol["incorrecta"])
    r = ctx.probar()
    ctx.igual(r["estado"], "error")
    ctx.igual(r["titulo"], "Aún no pasa: revisa las pruebas.")
    ctx.igual(len(r["pruebas"]), 2)
    ctx.check(all(not p["ok"] for p in r["pruebas"]), str(r["pruebas"]))
    ctx.check(all("Falla" == p["marca"] for p in r["pruebas"]))
    ctx.igual(r["conteo"], "0 de 2 pruebas pasan.")
    ctx.igual(ctx.chip()["texto"], "En progreso")
    ctx.igual(ctx.entrada_local("inf-n1-005")["estado"], "en_progreso")

    ctx.responder(sol["correcta"])
    r = ctx.probar()
    ctx.igual(r["estado"], "ok")
    ctx.igual(r["titulo"], "¡Bien! Las pruebas pasan.")
    ctx.igual(len(r["pruebas"]), 2)
    ctx.check(all(p["ok"] and p["marca"] == "Pasa" for p in r["pruebas"]), str(r["pruebas"]))
    ctx.igual(r["conteo"], "2 de 2 pruebas pasan.")
    ctx.check(r["salida"].strip() == "100", repr(r["salida"]))
    ctx.check(re.search(r"Tiempo: \d+ ms", r["tiempo"]) is not None, r["tiempo"])
    ctx.check("(motor " in r["tiempo"], r["tiempo"])
    ctx.igual(r["ariaBusy"], None)
    ctx.igual(ctx.chip(), {"texto": "Resuelto", "clase": "chip chip-resuelto"})
    ctx.igual(ctx.entrada_local("inf-n1-005"), {"estado": "resuelto", "respuesta": sol["correcta"], "pistas": 0})
    ctx.check("Resuelto" in ctx.anuncio(), ctx.anuncio())

    # Volver a entrar: editor y resultado previo se recuperan.
    ctx.abrir_inicio()
    ctx.check("estado-resuelto" in {x["id"]: x for x in ctx.tarjetas()}["inf-n1-005"]["clase"])
    ctx.abrir_ejercicio("inf-n1-005")
    ctx.igual(ctx.js("return document.getElementById('editor-codigo').value"), sol["correcta"])
    ctx.igual(ctx.resultado()["estado"], "previo")
    ctx.check(ctx.js("return !document.getElementById('btn-siguiente').hidden"), "siguiente visible")

    # 006: el código inicial falla con NameError antes de las pruebas.
    ctx.abrir_ejercicio("inf-n1-006")
    r = ctx.probar()
    ctx.igual(r["estado"], "error")
    ctx.igual(r["titulo"], "Tu código falló antes de las pruebas.")
    ctx.check("NameError" in r["detalle"], r["detalle"])
    ctx.igual(r["pruebas"], [])
    ctx.igual(ctx.entrada_local("inf-n1-006")["estado"], "en_progreso")
    ctx.responder(ctx.soluciones["inf-n1-006"]["correcta"])
    r = ctx.probar()
    ctx.igual(r["estado"], "ok")
    ctx.check("Hola, mundo!" in r["salida"], repr(r["salida"]))
    ctx.igual(ctx.chip()["texto"], "Resuelto")

    # 007: f-string con salida visible.
    ctx.abrir_ejercicio("inf-n1-007")
    ctx.responder(ctx.soluciones["inf-n1-007"]["correcta"])
    r = ctx.probar()
    ctx.igual(r["estado"], "ok")
    ctx.check("Resultado: 12" in r["salida"], repr(r["salida"]))

    # Error de sintaxis en 005: mensaje legible con línea.
    ctx.abrir_ejercicio("inf-n1-005")
    ctx.responder("def roto(:\n    pass")
    r = ctx.probar()
    ctx.igual(r["estado"], "error")
    ctx.igual(r["titulo"], "Tu código tiene un error de sintaxis.")
    ctx.check("SyntaxError" in r["detalle"] and "línea 1" in r["detalle"], r["detalle"])
    ctx.igual(r["pruebas"], [])
    ctx.igual(ctx.chip()["texto"], "En progreso")
    ent = ctx.entrada_local("inf-n1-005")
    ctx.check(ent["estado"] == "en_progreso" and ent["respuesta"] == "def roto(:\n    pass", str(ent))


@prueba("bucle infinito: la página sigue viva, se corta a los 5 s, se retira el iframe y se recupera")
def prueba_timeout(ctx):
    ctx.c.ventana(1280, 900)
    ctx.fresh()
    ctx.abrir_ejercicio("inf-n1-009")
    ctx.responder("while True:\n    pass")
    t0 = time.monotonic()
    ctx.click("#btn-probar")
    ctx.sleep(0.35)
    ctx.igual(ctx.js("return 1 + 1"), 2, "la página padre debe responder durante la ejecución")
    en_curso = ctx.js("""
      return {
        disabled: document.getElementById('btn-probar').disabled,
        texto: document.getElementById('btn-probar').textContent,
        clase: document.getElementById('resultado').className,
        marco: !!document.getElementById('marco-ejecucion')
      };
    """)
    ctx.check(en_curso["disabled"] is True and en_curso["texto"] == "Ejecutando…", str(en_curso))
    ctx.check("resultado-ejecutando" in en_curso["clase"], str(en_curso))
    ctx.check(en_curso["marco"] is True, "el iframe debe existir durante la ejecución")
    sandbox = ctx.js("return document.getElementById('marco-ejecucion').getAttribute('sandbox')")
    ctx.igual(sandbox, "allow-scripts")

    r = ctx.esperar_resultado(timeout=12)
    elapsed = time.monotonic() - t0
    ctx.check(4.5 <= elapsed <= 7.5, f"el corte debe rondar 5 s, tardó {elapsed:.2f} s")
    ctx.igual(r["estado"], "timeout")
    ctx.igual(r["titulo"], "Tiempo de espera agotado")
    ctx.check("Tiempo de espera agotado (5 s)" in r["detalle"] and "se detuvo" in r["detalle"], r["detalle"])
    ctx.igual(r["pruebas"], [])
    ctx.igual(ctx.js("return !!document.getElementById('marco-ejecucion')"), False, "el iframe debe retirarse tras el timeout")
    ctx.igual(ctx.entrada_local("inf-n1-009")["estado"], "en_progreso")
    ctx.check("Tiempo de espera agotado" in ctx.anuncio(), ctx.anuncio())

    # Recuperación: ejecutar de nuevo con la solución correcta.
    ctx.responder(ctx.soluciones["inf-n1-009"]["correcta"])
    r = ctx.probar()
    ctx.igual(r["estado"], "ok")
    ctx.igual(ctx.chip()["texto"], "Resuelto")
    marco = ctx.js("""
      var m = document.getElementById('marco-ejecucion');
      return m ? {sandbox: m.getAttribute('sandbox'), src: m.getAttribute('src')} : null;
    """)
    ctx.check(marco and marco["sandbox"] == "allow-scripts" and marco["src"].endswith("runner.html"), str(marco))


@prueba("salida del programa truncada a 4000 caracteres con aviso visible")
def prueba_salida_truncada(ctx):
    ctx.c.ventana(1280, 900)
    ctx.fresh()
    ctx.abrir_ejercicio("inf-n1-005")
    codigo = ctx.soluciones["inf-n1-005"]["correcta"] + "\nprint('a' * 5000)"
    ctx.responder(codigo)
    r = ctx.probar()
    ctx.igual(r["estado"], "ok")
    ctx.igual(len(r["salida"]), 4000, "la salida debe quedar truncada a 4000")
    ctx.check(r["salida"].startswith("100\n"), repr(r["salida"][:10]))
    ctx.check(any("La salida se truncó a 4000 caracteres." in a for a in r["ayudas"]), str(r["ayudas"]))
    ctx.igual(ctx.js("return document.querySelector('.salida-programa').textContent.length"), 4000)
    ctx.check("Salida del programa" in ctx.js("return document.querySelector('.bloque-etiqueta').textContent"))


@prueba("soluciones de referencia: las 16 correctas pasan y la portada queda en 16/16")
def prueba_soluciones(ctx):
    ctx.c.ventana(1280, 900)
    ctx.fresh()
    ids = ctx.js("return Codice.banco.crear().ids()")
    ctx.igual(len(ids), 16)
    for id_ejercicio in ids:
        ctx.abrir_ejercicio(id_ejercicio)
        tipo = ctx.js("return document.getElementById('vista-ejercicio').getAttribute('data-tipo')")
        sol = ctx.soluciones[id_ejercicio]["correcta"]
        ctx.responder(sol)
        r = ctx.probar(timeout=25)
        ctx.igual(r["estado"], "ok", f"{id_ejercicio} correcta no pasó: {r}")
        ctx.check(all(p["ok"] for p in r["pruebas"]), f"{id_ejercicio}: pruebas no todas ok: {r['pruebas']}")
        if tipo == "codigo":
            ctx.check(len(r["pruebas"]) >= 2, f"{id_ejercicio}: se esperaban 2+ pruebas")
            ctx.check("Tiempo:" in r["tiempo"], f"{id_ejercicio}: falta tiempo: {r['tiempo']}")
        else:
            ctx.igual(len(r["pruebas"]), 1)
        ctx.igual(ctx.chip()["texto"], "Resuelto", f"{id_ejercicio}: chip")
        ent = ctx.entrada_local(id_ejercicio)
        ctx.check(ent and ent["estado"] == "resuelto" and ent["pistas"] == 0, f"{id_ejercicio}: {ent}")
        if id_ejercicio == "inf-n1-016":
            btn = ctx.js("""
              var b = document.getElementById('btn-siguiente');
              return {hidden: b.hidden, texto: b.textContent, href: b.getAttribute('href')};
            """)
            ctx.check(btn["hidden"] is False and btn["texto"] == "Volver al inicio" and btn["href"] == "#/", str(btn))

    ctx.abrir_inicio()
    ctx.igual(ctx.progreso()["valor"], 16)
    ctx.igual(ctx.progreso()["texto"], "16 / 16")
    ctx.igual(ctx.progreso()["detalle"], "16 de 16 resueltos · 0 en progreso · 0 con pistas · 0 sin empezar")
    tarjetas = ctx.tarjetas()
    ctx.igual(len(tarjetas), 16)
    ctx.check(all(t["chip"] == "Resuelto" and "estado-resuelto" in t["clase"] for t in tarjetas), "todas las tarjetas resueltas")
    ctx.recargar()
    ctx.igual(ctx.progreso()["texto"], "16 / 16", "16/16 debe persistir tras recargar")


@prueba("respuestas incorrectas: las 16 fallan con mensaje y quedan en progreso")
def prueba_incorrectas(ctx):
    ctx.c.ventana(1280, 900)
    ctx.fresh()
    ids = ctx.js("return Codice.banco.crear().ids()")
    for id_ejercicio in ids:
        ctx.abrir_ejercicio(id_ejercicio)
        tipo = ctx.js("return document.getElementById('vista-ejercicio').getAttribute('data-tipo')")
        sol = ctx.soluciones[id_ejercicio]["incorrecta"]
        ctx.responder(sol)
        r = ctx.probar(timeout=25)
        ctx.igual(r["estado"], "error", f"{id_ejercicio} incorrecta no falló: {r}")
        if tipo == "codigo":
            ctx.check(len(r["pruebas"]) >= 2, f"{id_ejercicio}: pruebas esperadas")
            ctx.check(any(not p["ok"] for p in r["pruebas"]), f"{id_ejercicio}: ninguna prueba falló")
        else:
            ctx.check(len(r["pruebas"]) == 1 and r["pruebas"][0]["ok"] is False, f"{id_ejercicio}: {r['pruebas']}")
            ctx.check(r["titulo"] == "Respuesta incorrecta.", f"{id_ejercicio}: {r['titulo']}")
        ctx.igual(ctx.chip()["texto"], "En progreso", f"{id_ejercicio}: chip")
        ent = ctx.entrada_local(id_ejercicio)
        ctx.check(ent and ent["estado"] == "en_progreso" and ent["pistas"] == 0, f"{id_ejercicio}: {ent}")
    ctx.abrir_inicio()
    ctx.igual(ctx.progreso()["valor"], 0)
    ctx.igual(ctx.progreso()["texto"], "0 / 16")
    ctx.igual(ctx.progreso()["detalle"], "0 de 16 resueltos · 16 en progreso · 0 con pistas · 0 sin empezar")
    ctx.check(all("estado-en_progreso" in t["clase"] for t in ctx.tarjetas()), "tarjetas en progreso")


@prueba("exportar, borrar todo con confirmación, importar válido y rechazar 3 inválidos")
def prueba_datos(ctx):
    ctx.c.ventana(1280, 900)
    ctx.fresh()
    ctx.abrir_ejercicio("inf-n1-001")
    ctx.click("#btn-pista")
    ctx.wait_js("document.querySelectorAll('#pistas-lista li').length === 1")
    ctx.responder("1")
    ctx.igual(ctx.probar()["estado"], "ok")
    ctx.igual(ctx.chip()["texto"], "Resuelto con pistas")
    ctx.abrir_inicio()
    ctx.igual(ctx.progreso()["texto"], "1 / 16")

    estado_antes = ctx.estado_local()
    ctx.click("#btn-exportar")
    archivo = ctx.esperar_descarga()
    ctx.check(re.fullmatch(r"codice-respaldo-\d{4}-\d{2}-\d{2}\.json", archivo.name) is not None, archivo.name)
    texto = archivo.read_text(encoding="utf-8")
    ctx.check(texto.endswith("\n") and '\n  "esquema": "datherx_codice_v1"' in texto, "formato JSON legible")
    ctx.igual(json.loads(texto), estado_antes)

    # Borrar todo: cancelar conserva; aceptar limpia.
    ctx.click("#btn-borrar-todo")
    ctx.cancelar_dialogo()
    ctx.igual(ctx.estado_local(), estado_antes, "cancelar no debe borrar")
    ctx.click("#btn-borrar-todo")
    ctx.aceptar_dialogo()
    ctx.wait_js("document.getElementById('vista-inicio') && document.getElementById('progreso-texto').textContent === '0 / 16'")
    ctx.igual(ctx.js("return localStorage.getItem('datherx_codice_v1')"), None, "borrar todo elimina la clave")
    m = ctx.mensaje_datos()
    ctx.check("Avance borrado" in m["texto"] and "exito" in m["clase"], str(m))

    # Importar respaldo válido.
    m = ctx.subir_archivo(texto, "codice-respaldo.json")
    ctx.check("exito" in m["clase"] and "Respaldo importado: 1 ejercicio guardado" in m["texto"], str(m))
    ctx.igual(ctx.progreso()["texto"], "1 / 16")
    t = {x["id"]: x for x in ctx.tarjetas()}["inf-n1-001"]
    ctx.check("estado-resuelto" in t["clase"] and t["chip"] == "Resuelto con pistas" and "1 pista usada" in t["pistas"], str(t))
    ctx.igual(ctx.estado_local(), estado_antes)
    ctx.check("Respaldo importado" in ctx.anuncio(), ctx.anuncio())

    # JSON roto.
    m = ctx.subir_archivo("{no es json", "roto.json")
    ctx.check("error" in m["clase"] and "No se pudo importar" in m["texto"] and "JSON válido" in m["texto"], str(m))
    ctx.igual(ctx.estado_local(), estado_antes, "JSON roto no debe tocar el avance")
    ctx.igual(ctx.progreso()["texto"], "1 / 16")

    # Esquema inválido.
    invalido = json.dumps({"esquema": "otro", "version": 1, "preferencias": {"reducirMovimiento": False}, "ejercicios": {}})
    m = ctx.subir_archivo(invalido, "esquema.json")
    ctx.check("error" in m["clase"] and "esquema" in m["texto"].lower(), str(m))
    ctx.igual(ctx.estado_local(), estado_antes, "esquema inválido no debe tocar el avance")

    # Más de 100 KB.
    grande = "{" + (" " * 102500)
    m = ctx.subir_archivo(grande, "grande.json")
    ctx.check("error" in m["clase"] and "tamaño máximo" in m["texto"] and "100 KB" in m["texto"], str(m))
    ctx.igual(ctx.estado_local(), estado_antes, "archivo grande no debe tocar el avance")
    ctx.igual(ctx.progreso()["texto"], "1 / 16")


@prueba("almacenamiento corrupto: aviso al cargar, se sobrescribe al guardar y persiste")
def prueba_corrupto(ctx):
    ctx.c.ventana(1280, 900)
    ctx.fresh()
    ctx.igual(ctx.js("return document.getElementById('aviso-almacenamiento').hidden"), True)
    ctx.js("localStorage.setItem('datherx_codice_v1', '{roto'); return true;")
    ctx.recargar()
    aviso = ctx.js("""
      var a = document.getElementById('aviso-almacenamiento');
      return {hidden: a.hidden, texto: a.textContent, role: a.getAttribute('role')};
    """)
    ctx.check(aviso["hidden"] is False, "el aviso debe mostrarse")
    ctx.check("dañado" in aviso["texto"] and "JSON válido" in aviso["texto"], aviso["texto"])
    ctx.igual(aviso["role"], "status")
    ctx.igual(ctx.progreso()["texto"], "0 / 16")

    # Guardar sobrescribe y esconde el aviso.
    ctx.abrir_ejercicio("inf-n1-001")
    ctx.responder("1")
    ctx.igual(ctx.probar()["estado"], "ok")
    aviso2 = ctx.js("var a = document.getElementById('aviso-almacenamiento'); return {hidden: a.hidden, texto: a.textContent};")
    ctx.check(aviso2["hidden"] is True and aviso2["texto"] == "", str(aviso2))
    ctx.igual(ctx.entrada_local("inf-n1-001")["estado"], "resuelto")
    ctx.recargar()
    ctx.igual(ctx.js("return document.getElementById('aviso-almacenamiento').hidden"), True)
    ctx.igual(ctx.progreso()["texto"], "1 / 16")

    # JSON válido pero con esquema incorrecto también avisa.
    ctx.js("localStorage.setItem('datherx_codice_v1', '{\"esquema\":\"otro\"}'); return true;")
    ctx.recargar()
    ctx.check(ctx.js("return !document.getElementById('aviso-almacenamiento').hidden && document.getElementById('aviso-almacenamiento').textContent.indexOf('dañado') >= 0"))


@prueba("privacidad y aislamiento: enlaces, cookies, recursos locales e iframe sandbox")
def prueba_privacidad(ctx):
    ctx.c.ventana(1280, 900)
    ctx.servidor.limpiar_registro()
    ctx.fresh()
    ctx.abrir_inicio()
    info = ctx.js(r"""
      var enlaces = Array.prototype.map.call(document.querySelectorAll('a[href]'), function (a) {
        return {href: a.getAttribute('href'), target: a.getAttribute('target'), rel: a.getAttribute('rel')};
      });
      return {
        enlaces: enlaces,
        targetBlank: document.querySelectorAll('a[target="_blank"]').length,
        formularios: document.querySelectorAll('form').length,
        cookies: document.cookie,
        storageKeys: Object.keys(localStorage),
        recursos: performance.getEntriesByType('resource').map(function (e) { return e.name; })
      };
    """)
    externos = [e for e in info["enlaces"] if e["href"].startswith("http")]
    ctx.check(len(externos) >= 3, str(externos))
    for e in externos:
        ctx.check(e["href"].startswith("https://datherx.github.io/"), f"enlace externo no permitido: {e}")
        ctx.check(e["target"] is None, f"no debe abrir pestaña nueva: {e}")
    ctx.igual(info["targetBlank"], 0)
    ctx.igual(info["formularios"], 0)
    ctx.igual(info["cookies"], "")
    ctx.igual(info["storageKeys"], [])
    ctx.check(all(r.startswith(ctx.url + "/") for r in info["recursos"]), f"recursos externos: {info['recursos']}")

    # Ejecutar la solución de 005 para crear el iframe aislado.
    ctx.abrir_ejercicio("inf-n1-005")
    ctx.responder(ctx.soluciones["inf-n1-005"]["correcta"])
    ctx.igual(ctx.probar()["estado"], "ok")
    marco = ctx.js(r"""
      var m = document.getElementById('marco-ejecucion');
      if (!m) return {existe: false};
      var docAcceso, winAcceso;
      try { docAcceso = m.contentDocument ? 'documento' : 'null'; } catch (e) { docAcceso = 'error:' + e.name; }
      try { winAcceso = m.contentWindow.document ? 'documento' : 'null'; } catch (e) { winAcceso = 'error:' + e.name; }
      return {
        existe: true,
        sandbox: m.getAttribute('sandbox'),
        src: m.getAttribute('src') || m.src,
        docAcceso: docAcceso,
        winAcceso: winAcceso,
        ariaHidden: m.getAttribute('aria-hidden'),
        tabindex: m.getAttribute('tabindex')
      };
    """)
    ctx.check(marco["existe"] is True, "debe existir el iframe de ejecución")
    ctx.igual(marco["sandbox"], "allow-scripts")
    ctx.check(marco["src"].endswith("runner.html"), marco["src"])
    ctx.check(marco["docAcceso"] != "documento" and marco["winAcceso"] != "documento", f"el padre no debe acceder al DOM aislado: {marco}")
    ctx.igual(marco["ariaHidden"], "true")
    ctx.igual(marco["tabindex"], "-1")

    # El iframe aislado no añade cookies ni claves de almacenamiento.
    ctx.igual(ctx.js("return document.cookie"), "")
    ctx.igual(ctx.js("return Object.keys(localStorage)"), ["datherx_codice_v1"])
    ctx.check(ctx.js("var base = arguments[0]; return performance.getEntriesByType('resource').every(function (e) { return e.name.indexOf(base) === 0; })", ctx.url + "/"), "recursos externos")

    rutas = ctx.servidor.rutas()
    for esperada in ["/runner.html", "/vendor/brython/brython.min.js", "/vendor/brython/brython_stdlib.js"]:
        ctx.check(esperada in rutas, f"falta petición del aislamiento: {esperada}")
    raras = [r for r in rutas if not r.startswith("/") or "http" in r or r.startswith("//")]
    ctx.igual(raras, [])
    ctx.igual([r for r in rutas if r.startswith("/__prueba__/")], ["/__prueba__/captura.js"])


@prueba("accesibilidad: saltar contenido, etiquetas, aria-live, teclado real y objetivos ≥44 px")
def prueba_accesibilidad(ctx):
    ctx.c.ventana(1280, 900)
    ctx.fresh()

    estructura = ctx.js(r"""
      var problemas = [];
      var tierras = ['header', 'main', 'footer', 'nav'].filter(function (t) { return !document.querySelector(t); });
      if (tierras.length) problemas.push('faltan tierras: ' + tierras.join(','));
      if (document.querySelectorAll('h1').length !== 1) problemas.push('debe haber un solo h1');
      document.querySelectorAll('button').forEach(function (b) {
        if (b.getAttribute('type') !== 'button') problemas.push('button sin type=button: ' + (b.id || b.textContent));
      });
      document.querySelectorAll('input, textarea, select').forEach(function (i) {
        if (i.closest('[hidden]')) return;
        var etiquetado = (i.id && document.querySelector('label[for="' + i.id + '"]')) || i.closest('label') || i.getAttribute('aria-label');
        if (!etiquetado) problemas.push('control sin etiqueta: ' + (i.id || i.name || i.tagName));
      });
      document.querySelectorAll('img').forEach(function (img) {
        if (!img.hasAttribute('alt')) problemas.push('img sin alt');
      });
      var ids = {};
      document.querySelectorAll('[id]').forEach(function (e) {
        if (ids[e.id]) problemas.push('id duplicado: ' + e.id);
        ids[e.id] = true;
      });
      return {
        problemas: problemas,
        lang: document.documentElement.lang,
        mainTabindex: document.getElementById('contenido').getAttribute('tabindex'),
        live: {role: document.getElementById('resultado') ? document.getElementById('resultado').getAttribute('role') : '', anuncios: document.getElementById('anuncios').getAttribute('aria-live')}
      };
    """)
    ctx.igual(estructura["problemas"], [])
    ctx.igual(estructura["lang"], "es")
    ctx.igual(estructura["mainTabindex"], "-1")
    ctx.igual(estructura["live"]["anuncios"], "polite")
    ctx.comprobar_objetivos("#vista-inicio", "inicio")

    # Enlace de salto: visible al enfocar y mueve el foco al contenido.
    salto = ctx.js("""
      var a = document.querySelector('.salto');
      a.focus();
      var r = a.getBoundingClientRect();
      return {left: r.left, top: r.top, w: r.width, h: r.height, activo: document.activeElement === a};
    """)
    ctx.check(salto["activo"] is True and salto["left"] >= 0 and salto["top"] >= 0, f"salto no visible al enfocar: {salto}")
    ctx.check(salto["w"] >= 44 and salto["h"] >= 44, f"salto pequeño: {salto}")
    ctx.click(".salto")
    ctx.igual(ctx.js("return document.activeElement.id"), "contenido")
    ctx.igual(ctx.js("return location.hash"), "")

    # 001: etiqueta de opción marca el radio, anuncio aria-live y objetivos.
    ctx.abrir_ejercicio("inf-n1-001")
    ctx.comprobar_objetivos("#vista-ejercicio", "ejercicio de opción múltiple")
    ctx.check(ctx.js("document.querySelector('label[for=\"opcion-1\"]').click(); return document.getElementById('opcion-1').checked;"), "label debe marcar el radio")
    r = ctx.probar()
    ctx.igual(r["estado"], "ok")
    ctx.check("Correcto" in ctx.anuncio(), f"anuncio: {ctx.anuncio()!r}")
    ctx.comprobar_objetivos("#vista-ejercicio", "ejercicio resuelto con siguiente visible")

    # 002: teclado real (Enter) en respuesta corta.
    ctx.abrir_ejercicio("inf-n1-002")
    ctx.comprobar_objetivos("#vista-ejercicio", "ejercicio de respuesta corta")
    ctx.c.teclas("#respuesta-corta", "2048\ue007")
    r = ctx.esperar_resultado(timeout=6)
    ctx.igual(r["estado"], "ok")
    ctx.igual(ctx.js("return document.getElementById('respuesta-corta').value"), "2048")
    ctx.igual(ctx.entrada_local("inf-n1-002")["estado"], "resuelto")

    # 003: elegir con teclado/etiqueta guarda avance.
    ctx.abrir_ejercicio("inf-n1-003")
    ctx.check(ctx.js("document.querySelector('label[for=\"opcion-0\"]').click(); return document.getElementById('opcion-0').checked;"))
    ctx.igual(ctx.entrada_local("inf-n1-003")["estado"], "en_progreso")
    ctx.igual(ctx.entrada_local("inf-n1-003")["respuesta"], "0")

    # 008: Ctrl+Enter real en el editor ejecuta las pruebas.
    ctx.abrir_ejercicio("inf-n1-008")
    ctx.comprobar_objetivos("#vista-ejercicio", "ejercicio de código")
    ctx.responder(ctx.soluciones["inf-n1-008"]["correcta"])
    ctx.c.teclas("#editor-codigo", "\ue009\ue007")
    r = ctx.esperar_resultado(timeout=20)
    ctx.igual(r["estado"], "ok")
    ctx.igual(ctx.entrada_local("inf-n1-008")["estado"], "resuelto")
    ctx.check("Resuelto" in ctx.anuncio(), ctx.anuncio())


@prueba("movimiento reducido: preferencia local, CSS sin animación y persistencia")
def prueba_movimiento(ctx):
    ctx.c.ventana(1280, 900)
    ctx.fresh()
    inicial = ctx.js("""
      return {
        attr: document.documentElement.getAttribute('data-reducir-movimiento'),
        cardDur: getComputedStyle(document.querySelector('.tarjeta-ejercicio')).transitionDuration,
        vistaAnim: getComputedStyle(document.querySelector('.vista')).animationName,
        checked: document.getElementById('preferencia-movimiento').checked
      };
    """)
    ctx.igual(inicial["attr"], "no")
    ctx.check(inicial["vistaAnim"] == "aparecer", str(inicial))
    ctx.check(inicial["cardDur"] != "0s", str(inicial))
    ctx.igual(inicial["checked"], False)
    ctx.click("#preferencia-movimiento")
    ctx.wait_js("document.documentElement.getAttribute('data-reducir-movimiento') === 'si'")
    reducido = ctx.js("""
      return {
        attr: document.documentElement.getAttribute('data-reducir-movimiento'),
        cardDur: getComputedStyle(document.querySelector('.tarjeta-ejercicio')).transitionDuration,
        vistaAnim: getComputedStyle(document.querySelector('.vista')).animationName,
        checked: document.getElementById('preferencia-movimiento').checked,
        pref: JSON.parse(localStorage.getItem('datherx_codice_v1')).preferencias.reducirMovimiento
      };
    """)
    ctx.igual(reducido["attr"], "si")
    ctx.igual(reducido["pref"], True)
    ctx.igual(reducido["checked"], True)
    ctx.check(reducido["vistaAnim"] == "none", f"animación debe desactivarse: {reducido}")
    ctx.check(all(x.strip() == "0s" for x in reducido["cardDur"].split(",")), f"transición debe desactivarse: {reducido}")
    ctx.check("Animaciones reducidas" in ctx.anuncio(), ctx.anuncio())

    ctx.recargar()
    persistido = ctx.js("""
      return {
        attr: document.documentElement.getAttribute('data-reducir-movimiento'),
        checked: document.getElementById('preferencia-movimiento').checked
      };
    """)
    ctx.igual(persistido, {"attr": "si", "checked": True})
    ctx.click("#preferencia-movimiento")
    ctx.wait_js("document.documentElement.getAttribute('data-reducir-movimiento') === 'no'")
    ctx.igual(ctx.js("return document.getElementById('preferencia-movimiento').checked"), False)
    ctx.check("Animaciones normales" in ctx.anuncio(), ctx.anuncio())


@prueba("rutas: ejercicio inexistente, ruta rara, enlace directo y vuelta al inicio")
def prueba_rutas(ctx):
    ctx.c.ventana(1280, 900)
    ctx.fresh()
    ctx.js("location.hash = '#/ejercicio/no-existe'")
    ctx.wait_js("!!document.getElementById('vista-no-encontrada')")
    ctx.igual(ctx.js("return document.title"), "Ejercicio no encontrado — DatherX Códice")
    ctx.igual(ctx.js("return document.querySelector('#vista-no-encontrada h1').textContent"), "Ejercicio no encontrado")
    ctx.igual(ctx.js("return document.body.getAttribute('data-vista')"), "no-encontrada")
    ctx.click("#vista-no-encontrada a")
    ctx.wait_js("!!document.getElementById('vista-inicio')")
    ctx.igual(ctx.js("return document.title"), "Códice · Informática · Nivel 1 · Fundamentos — DatherX Códice")

    ctx.js("location.hash = '#/ruta-que-no-existe'")
    ctx.wait_js("!!document.getElementById('vista-no-encontrada')")
    ctx.igual(ctx.js("return document.title"), "Página no encontrada — DatherX Códice")

    # Enlace directo con recarga completa.
    ctx.c.navegar(ctx._url("#/ejercicio/inf-n1-008"))
    ctx.wait_js("(function(){var v = document.getElementById('vista-ejercicio'); return !!(v && v.getAttribute('data-id') === 'inf-n1-008');})()", timeout=10)
    ctx.igual(ctx.js("return document.title"), "¿Es par? · inf-n1-008 — DatherX Códice")
    ctx.igual(ctx.js("return document.querySelector('#vista-ejercicio h1').textContent"), "¿Es par?")
    inicio = ctx.js("return Codice.banco.crear().obtener('inf-n1-008').inicio")
    ctx.igual(ctx.js("return document.getElementById('editor-codigo').value"), inicio)
    ctx.click("#nav-inicio")
    ctx.wait_js("!!document.getElementById('vista-inicio')")
    ctx.igual(ctx.js("return document.title"), "Códice · Informática · Nivel 1 · Fundamentos — DatherX Códice")


@prueba("responsive: 1440 y 500 sin desbordes, 320 px en marco real sin desbordes")
def prueba_responsive(ctx):
    ctx.capturas.mkdir(parents=True, exist_ok=True) if ctx.capturas else None
    ctx.c.ventana(1440, 1000)
    ctx.fresh()
    ctx.comprobar_sin_desborde("portada 1440")
    ctx.captura("02-portada-1440.png")
    ctx.abrir_ejercicio("inf-n1-005")
    ctx.comprobar_sin_desborde("ejercicio 1440")
    cols = ctx.js("return getComputedStyle(document.querySelector('.ejercicio-principal')).gridTemplateColumns")
    ctx.check(len(cols.split()) >= 2, f"a 1440 debe haber dos columnas: {cols}")
    ctx.captura("03-ejercicio-1440.png")

    ctx.c.ventana(500, 900)
    ctx.abrir_inicio()
    ctx.sleep(0.1)
    ctx.comprobar_sin_desborde("portada 500")
    ctx.captura("04-portada-500.png")
    ctx.abrir_ejercicio("inf-n1-005")
    ctx.comprobar_sin_desborde("ejercicio 500")
    cols500 = ctx.js("return getComputedStyle(document.querySelector('.ejercicio-principal')).gridTemplateColumns")
    ctx.check(len(cols500.split()) == 1, f"a 500 debe haber una columna: {cols500}")
    ctx.captura("05-ejercicio-500.png")

    # 320 px reales dentro de un iframe same-origin (Firefox headless no baja de 500 px de ventana).
    ctx.c.ventana(500, 1050)
    ctx.c.navegar(f"{ctx.url}/pruebas/navegador/marco-320.html?prueba={time.monotonic_ns()}")
    ctx.wait_js("""
      (function () {
        var f = document.getElementById('marco-320');
        if (!f || !f.contentDocument) return false;
        var d = f.contentDocument;
        return d.readyState === 'complete' && !!d.getElementById('vista-inicio');
      })()
    """, timeout=12)
    ctx.sleep(0.1)

    def medir_frame(etiqueta):
        r = ctx.js(r"""
          var f = document.getElementById('marco-320');
          var d = f.contentDocument, w = f.contentWindow;
          var malos = [];
          var els = d.querySelectorAll('body *');
          for (var i = 0; i < els.length; i++) {
            var e = els[i];
            if (e.closest('[hidden], .sr-only, .marco-aislado, .salto, .enlace-descarga')) continue;
            var cs = w.getComputedStyle(e);
            if (cs.display === 'none' || cs.visibility === 'hidden' || cs.position === 'fixed') continue;
            var b = e.getBoundingClientRect();
            if (b.width > 0 && (b.right > w.innerWidth + 1 || b.left < -1)) {
              malos.push({tag: e.tagName, id: e.id, clase: String(e.className || '').slice(0, 40), left: Math.round(b.left), right: Math.round(b.right)});
              if (malos.length >= 8) break;
            }
          }
          return {
            iw: w.innerWidth, cw: d.documentElement.clientWidth,
            sw: d.documentElement.scrollWidth, bodySw: d.body.scrollWidth,
            malos: malos, errores: (w.__erroresPrueba || []).slice()
          };
        """)
        ctx.check(r["iw"] == 320, f"{etiqueta}: ancho interior del marco {r['iw']} (se esperaba 320)")
        ctx.check(r["malos"] == [], f"{etiqueta}: elementos fuera del marco: {r['malos']}")
        ctx.check(r["sw"] <= r["cw"] + 1, f"{etiqueta}: scrollWidth={r['sw']} clientWidth={r['cw']}")
        ctx.igual(r["errores"], [], f"{etiqueta}: errores JS en el marco")

    medir_frame("marco 320 portada")
    ctx.captura("06-marco-320-portada.png")
    for id_ejercicio in ["inf-n1-001", "inf-n1-002", "inf-n1-005", "inf-n1-015"]:
        ctx.js("document.getElementById('marco-320').contentWindow.location.hash = arguments[0]", "#/ejercicio/" + id_ejercicio)
        ctx.wait_js("""
          (function () {
            var f = document.getElementById('marco-320');
            var d = f.contentDocument;
            var v = d.querySelector('#vista-ejercicio');
            return !!(v && v.getAttribute('data-id') === arguments[0]);
          })()
        """.replace("arguments[0]", json.dumps(id_ejercicio)), timeout=5)
        ctx.sleep(0.08)
        medir_frame("marco 320 " + id_ejercicio)
        if id_ejercicio == "inf-n1-005":
            ctx.captura("07-marco-320-ejercicio.png")

    # Comprobar que el código también ejecuta a 320 px y el resultado no desborda.
    ctx.js("""
      var f = document.getElementById('marco-320');
      var w = f.contentWindow;
      var d = f.contentDocument;
      var e = d.getElementById('editor-codigo');
      e.value = arguments[0];
      e.dispatchEvent(new w.Event('input', {bubbles: true}));
      d.getElementById('btn-probar').click();
      return true;
    """, ctx.soluciones["inf-n1-015"]["correcta"])
    ctx.wait_js("""
      (function () {
        var f = document.getElementById('marco-320');
        var d = f.contentDocument;
        var r = d.getElementById('resultado');
        var b = d.getElementById('btn-probar');
        return !!(r && b && !b.disabled && r.dataset.estado === 'ok' &&
          !r.classList.contains('resultado-ejecutando'));
      })()
    """, timeout=25, mensaje="la ejecución dentro del marco de 320 px no terminó en ok")
    ctx.sleep(0.08)
    medir_frame("marco 320 015 resuelto")
    ctx.check(ctx.js("""
      return (function () {
        var d = document.getElementById('marco-320').contentDocument;
        var r = d.getElementById('resultado');
        return r.dataset.estado === 'ok' && r.textContent.indexOf('pruebas pasan') >= 0;
      })();
    """), "el resultado de 015 en el marco debe mostrar pruebas aprobadas")
    ctx.captura("08-marco-320-resultado.png")


@prueba("recuperación de datos: estado corrupto en memoria y aviso de error de entorno")
def prueba_entorno_aislado(ctx):
    ctx.c.ventana(1280, 900)
    ctx.fresh()
    # Comprobar que el iframe no puede leer el DOM padre ni localStorage desde Python:
    # el código corre en un Worker sin DOM; un import de browser.window falla de forma controlada.
    ctx.abrir_ejercicio("inf-n1-008")
    ctx.responder("from browser import window\nwindow.document.title = 'hackeado'")
    r = ctx.probar()
    ctx.igual(r["estado"], "error")
    ctx.igual(r["titulo"], "Tu código falló antes de las pruebas.")
    ctx.check("ImportError" in r["detalle"] or "Error" in r["detalle"], r["detalle"])
    ctx.check(ctx.js("return document.title") != "hackeado", "el título no debe cambiar")
    ctx.check(ctx.js("return !window.__hackeado"), "sin efectos en el padre")
    ctx.igual(ctx.js("return document.cookie"), "")


@prueba("404 propia: HTTP 404, sin scripts, recursos locales, enlaces y móvil")
def prueba_404(ctx):
    servidor = Servidor404(RAIZ)
    base = servidor.iniciar() + "/codice/"
    try:
        ctx.c.ventana(1280, 806)
        ctx.c.navegar(base + "no-existe-x")
        ctx.wait_js("document.readyState === 'complete' && document.title === 'Página no encontrada — DatherX Códice'")
        info = ctx.js("""
          return {
            titulo: document.title,
            lang: document.documentElement.lang,
            h1: document.querySelectorAll('h1').length,
            textoH1: (document.querySelector('h1') || {}).textContent || '',
            main: !!document.querySelector('main#contenido'),
            robots: (document.querySelector('meta[name="robots"]') || {}).content || '',
            icono: (document.querySelector('.error-404-icono') || {}).naturalWidth || 0,
            imgsOk: Array.from(document.images).length > 0 && Array.from(document.images).every(i => i.complete && i.naturalWidth > 0),
            scripts: document.scripts.length,
            desborde: getComputedStyle(document.body).overflowY,
            fondo: getComputedStyle(document.body).backgroundImage,
            fuente: getComputedStyle(document.querySelector('h1')).fontFamily,
            enlaces: Array.from(document.querySelectorAll('.error-404-ecosistema a')).map(a => a.getAttribute('href')),
            portada: !!document.querySelector('a.btn[href="/codice/"]'),
            laboratorios: !!document.querySelector('a.btn[href="https://datherx.github.io/datherx/academia/laboratorios.html"]'),
            scrollW: document.documentElement.scrollWidth,
            innerW: window.innerWidth,
            externas: performance.getEntriesByType('resource').map(e => e.name).filter(u => !u.startsWith(location.origin))
          };
        """)
        ctx.igual(info["titulo"], "Página no encontrada — DatherX Códice")
        ctx.igual(info["lang"], "es-MX")
        ctx.igual(info["h1"], 1)
        ctx.check("no existe" in info["textoH1"].lower(), f"h1 inesperado: {info['textoH1']}")
        ctx.check(info["main"], "falta main#contenido")
        ctx.check("noindex" in info["robots"], f"robots inesperado: {info['robots']}")
        ctx.check(info["icono"] > 0 and info["imgsOk"], "el isotipo de la 404 no cargó")
        ctx.igual(info["scripts"], 0, "la 404 no debe cargar scripts")
        ctx.igual(info["desborde"], "auto", "la página 404 debe poder desplazarse")
        ctx.check("radial-gradient" in info["fondo"], "la hoja codice.css no se aplicó a la 404")
        ctx.check("Space Grotesk" in info["fuente"], f"fuente inesperada en la 404: {info['fuente']}")
        ctx.check(info["portada"] and info["laboratorios"], "faltan los botones a Códice o a Laboratorios de Academia")
        ctx.igual(sorted(info["enlaces"]), sorted([
            "https://datherx.github.io/",
            "https://datherx.github.io/datherx/",
            "https://datherx.github.io/datherx/academia/",
            "https://datherx.github.io/monarca/",
        ]))
        ctx.igual(info["externas"], [], "recursos externos en la 404")
        ctx.check(info["scrollW"] <= info["innerW"] + 1, "desborde horizontal en la 404 de escritorio")
        registro = servidor.rutas()
        ctx.check(
            any(p.startswith("/codice/no-existe-x") and c == 404 for _, p, c in registro),
            "la ruta inexistente debe responder HTTP 404",
        )
        fallos = [r for r in registro if r[2] >= 400 and "no-existe" not in r[1]]
        ctx.igual(fallos, [], "recursos con error en la 404")
        ctx.check(
            any(p.startswith("/codice/css/codice.css") and c == 200 for _, p, c in registro),
            "la hoja de estilos local no se solicitó",
        )
        ctx.check(
            any(p.startswith("/codice/assets/isotipo.svg") and c == 200 for _, p, c in registro),
            "el isotipo local no se solicitó",
        )
        ctx.captura("09-404-1440.png")

        # 404.html directo: GitHub Pages lo sirve con HTTP 200.
        with urllib.request.urlopen(base + "404.html", timeout=5) as r:
            ctx.igual(r.status, 200, "404.html directo debe responder HTTP 200")
            ctx.check("Página no encontrada — DatherX Códice" in r.read().decode("utf-8"), "contenido 404 directo inesperado")

        # Ruta anidada con consulta y ancla: las rutas absolutas /codice/ siguen resolviendo.
        servidor.limpiar_registro()
        ctx.c.navegar(base + "no/existe/mas?origen=1#detalle")
        ctx.wait_js("document.readyState === 'complete' && document.title === 'Página no encontrada — DatherX Códice'")
        anidada = ctx.js("""
          return {
            ruta: location.pathname,
            query: location.search,
            hash: location.hash,
            icono: (document.querySelector('.error-404-icono') || {}).naturalWidth || 0,
            fondo: getComputedStyle(document.body).backgroundImage,
            fuente: getComputedStyle(document.querySelector('h1')).fontFamily,
            externas: performance.getEntriesByType('resource').map(e => e.name).filter(u => !u.startsWith(location.origin)),
            scrollW: document.documentElement.scrollWidth,
            innerW: window.innerWidth
          };
        """)
        ctx.igual(anidada["ruta"], "/codice/no/existe/mas")
        ctx.igual(anidada["query"], "?origen=1")
        ctx.igual(anidada["hash"], "#detalle")
        ctx.check(anidada["icono"] > 0, "el isotipo no carga en una ruta anidada")
        ctx.check(
            "radial-gradient" in anidada["fondo"] and "Space Grotesk" in anidada["fuente"],
            "CSS o tipografías no cargan en una ruta anidada",
        )
        ctx.igual(anidada["externas"], [], "recursos externos en ruta anidada")
        ctx.check(anidada["scrollW"] <= anidada["innerW"] + 1, "desborde horizontal en ruta anidada")
        ctx.check(
            any(p.startswith("/codice/no/existe/mas") and c == 404 for _, p, c in servidor.rutas()),
            "la ruta anidada debe responder HTTP 404",
        )
        fallos = [r for r in servidor.rutas() if r[2] >= 400 and "/no/existe/mas" not in r[1]]
        ctx.igual(fallos, [], "recursos con error en ruta anidada")

        # Móvil 500 px y 320 px en marco: sin desborde y objetivos táctiles ≥44 px.
        ctx.c.ventana(500, 930)
        ctx.c.navegar(base + "no-existe-x")
        ctx.wait_js("document.readyState === 'complete'")
        ctx.check(
            ctx.js("return document.documentElement.scrollWidth <= window.innerWidth + 1"),
            "desborde horizontal en la 404 a 500 px",
        )
        ctx.captura("10-404-500.png")
        minimos = ctx.js("""
          const malos = [];
          document.querySelectorAll('a[href], button').forEach(function (el) {
            const r = el.getBoundingClientRect();
            if (r.width > 0 && r.height > 0 && (r.width < 44 || r.height < 44)) {
              malos.push((el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30));
            }
          });
          return malos;
        """)
        ctx.igual(minimos, [], "objetivos táctiles menores de 44 px en la 404")
        marco = ctx.js_async("""
          const done = arguments[arguments.length - 1];
          const previo = document.getElementById('__marco_404');
          if (previo) previo.remove();
          const f = document.createElement('iframe');
          f.id = '__marco_404';
          f.style.cssText = 'width:320px;height:800px;border:0;position:absolute;left:-9999px;top:0';
          f.src = arguments[0];
          f.onload = function () {
            try {
              const d = f.contentDocument;
              const w = Math.max(d.documentElement.scrollWidth, d.body ? d.body.scrollWidth : 0);
              done({ w: w, c: f.clientWidth, ok: w <= f.clientWidth + 1 });
            } catch (e) { done({ error: String(e) }); }
          };
          document.body.appendChild(f);
        """, base + "no-existe-x")
        ctx.check(not marco.get("error") and marco.get("ok"), f"desborde horizontal en la 404 a 320 px: {marco}")
    finally:
        servidor.cerrar()
        ctx.c.ventana(1280, 806)


# ---------------------------------------------------------------------------
# Ejecutor
# ---------------------------------------------------------------------------

def main():
    parser = argparse.ArgumentParser(description="Pruebas de navegador de DatherX Códice")
    parser.add_argument("--solo", default="", help="filtra pruebas cuyo nombre contiene el texto")
    parser.add_argument("--capturas", default="", help="carpeta para guardar capturas PNG")
    parser.add_argument("--lista", action="store_true", help="lista las pruebas y sale")
    args = parser.parse_args()

    seleccion = [(n, f) for n, f in PRUEBAS if args.solo.lower() in n.lower()]
    if args.lista:
        for i, (nombre, _) in enumerate(PRUEBAS, 1):
            print(f"{i:2d}. {nombre}")
        return 0

    capturas = Path(args.capturas) if args.capturas else None
    if capturas:
        capturas.mkdir(parents=True, exist_ok=True)

    servidor = ServidorPruebas(RAIZ)
    url = servidor.iniciar()
    cliente = None
    fallos = []
    inicio = time.monotonic()
    try:
        cliente = Cliente()
        ctx = Contexto(cliente, url, servidor, capturas)
        total = len(seleccion)
        for i, (nombre, fn) in enumerate(seleccion, 1):
            t0 = time.monotonic()
            print(f"[{i:2d}/{total}] {nombre} ... ", end="", flush=True)
            try:
                cliente.ventana(1280, 900)
                fn(ctx)
                ctx.revisar_errores()
                print(f"OK ({time.monotonic() - t0:.1f} s)")
            except Exception as exc:
                print(f"FALLO ({time.monotonic() - t0:.1f} s)")
                detalle = f"{type(exc).__name__}: {exc}"
                print("      " + detalle)
                if not isinstance(exc, AssertionError):
                    print("      " + "\n      ".join(traceback.format_exc().splitlines()[-4:]))
                fallos.append((nombre, detalle))
                try:
                    ctx.revisar_errores()
                except Exception:
                    pass
        print()
        print(f"Resultado: {total - len(fallos)}/{total} pruebas OK · {len(fallos)} fallos · {time.monotonic() - inicio:.1f} s")
        for nombre, detalle in fallos:
            print(f"  - {nombre}: {detalle}")
        return 1 if fallos else 0
    finally:
        if cliente:
            try:
                cliente.cerrar()
            finally:
                cliente.limpiar()
        servidor.cerrar()


if __name__ == "__main__":
    sys.exit(main())
