#!/usr/bin/env python3
"""Revisión real de contraste WCAG AA en Firefox para DatherX Códice.

Uso:
    python3 pruebas/navegador/contraste.py

Levanta el servidor local de pruebas, recorre las vistas principales (inicio,
ejercicios de concepto y código, estados de resultado, pistas, diálogo, mensaje
de error, móvil y movimiento reducido) y mide el color de cada texto visible
contra su fondo efectivo (incluye degradados). Sale con código 1 si algún texto
no alcanza AA (4.5:1 normal, 3:1 título grande).
"""

from __future__ import annotations

import sys
import time
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(Path(__file__).resolve().parent))

from ejecutar import cargar_soluciones  # noqa: E402
from marioneta import Cliente  # noqa: E402
from servidor import Servidor404, ServidorPruebas  # noqa: E402

MEDIR_JS = r"""
function parseColor(s) {
  var m = /rgba?\(([^)]+)\)/.exec(s || '');
  if (!m) return null;
  var p = m[1].split(',').map(function (x) { return parseFloat(x); });
  return {r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1};
}
function mezcla(fg, bg) {
  var a = fg.a;
  return {r: fg.r * a + bg.r * (1 - a), g: fg.g * a + bg.g * (1 - a), b: fg.b * a + bg.b * (1 - a), a: 1};
}
function fondosCandidatos(el) {
  var cadena = [];
  var n = el;
  while (n && n.nodeType === 1) {
    var cs = getComputedStyle(n);
    var cols = [];
    if (cs.backgroundImage && cs.backgroundImage !== 'none') {
      cols = (cs.backgroundImage.match(/rgba?\([^)]+\)/g) || []).map(parseColor).filter(function (c) { return c && c.a > 0; });
    }
    cadena.push({bg: parseColor(cs.backgroundColor), cols: cols});
    n = n.parentElement;
  }
  // De la raíz hacia el elemento: el fondo propio opaco tapa lo de abajo y
  // los degradados se componen sobre lo acumulado. Solo se conservan los
  // extremos de luminancia (peor caso para texto claro u oscuro).
  var cands = [{r: 11, g: 11, b: 12, a: 1}];
  for (var i = cadena.length - 1; i >= 0; i--) {
    var capa = cadena[i];
    if (capa.bg && capa.bg.a > 0) {
      cands = cands.map(function (c) { return mezcla(capa.bg, c); });
    }
    if (capa.cols.length) {
      var nuevos = [];
      cands.forEach(function (c) {
        capa.cols.forEach(function (col) { nuevos.push(mezcla(col, c)); });
      });
      nuevos.sort(function (a, b) { return lum(a) - lum(b); });
      cands = [nuevos[0], nuevos[nuevos.length - 1]];
    }
  }
  return cands;
}
function lum(c) {
  function f(v) { v = v / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
  return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
}
function ratio(a, b) {
  var l1 = lum(a), l2 = lum(b);
  if (l1 < l2) { var t = l1; l1 = l2; l2 = t; }
  return (l1 + 0.05) / (l2 + 0.05);
}
return (function () {
  var malos = [], revisados = 0, minimo = 99, minimoTxt = '';
  var todos = document.querySelectorAll('body *');
  for (var i = 0; i < todos.length; i++) {
    var el = todos[i];
    if (el.closest('[hidden], .sr-only, .marco-aislado, .salto, script, style, noscript')) continue;
    if (el.disabled) continue;
    var tieneTexto = false;
    for (var j = 0; j < el.childNodes.length; j++) {
      var ch = el.childNodes[j];
      if (ch.nodeType === 3 && ch.textContent.trim()) { tieneTexto = true; break; }
    }
    if (!tieneTexto) continue;
    var cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    var r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    var fg = parseColor(cs.color);
    if (!fg) continue;
    var op = 1, n = el;
    while (n && n.nodeType === 1) { op *= parseFloat(getComputedStyle(n).opacity); n = n.parentElement; }
    var fondos = fondosCandidatos(el);
    var peor = 99, peorFondo = null;
    for (var k = 0; k < fondos.length; k++) {
      var fondo = fondos[k];
      var color = op < 1 ? mezcla({r: fg.r, g: fg.g, b: fg.b, a: fg.a * op}, fondo) : fg;
      var c = ratio(color, fondo);
      if (c < peor) { peor = c; peorFondo = fondo; }
    }
    var size = parseFloat(cs.fontSize);
    var bold = parseInt(cs.fontWeight, 10) >= 700;
    var req = (size >= 24 || (size >= 18.66 && bold)) ? 3 : 4.5;
    revisados++;
    var txt = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 45);
    if (peor < minimo) { minimo = peor; minimoTxt = el.tagName + ' «' + txt + '»'; }
    if (peor + 0.01 < req) {
      malos.push({
        tag: el.tagName, clase: String(el.className || '').slice(0, 50), texto: txt,
        ratio: Math.round(peor * 100) / 100, req: req, size: size, col: cs.color,
        fondo: 'rgb(' + Math.round(peorFondo.r) + ',' + Math.round(peorFondo.g) + ',' + Math.round(peorFondo.b) + ')'
      });
    }
  }
  return {revisados: revisados, minimo: Math.round(minimo * 100) / 100, minimoTxt: minimoTxt, malos: malos};
})();
"""


def probar(c: Cliente):
    c.js("document.getElementById('btn-probar').click(); return true;")
    time.sleep(0.15)
    for _ in range(150):
        st = c.js("var b=document.getElementById('btn-probar'); var r=document.getElementById('resultado');"
                  " return {dis:b.disabled, est:r.dataset.estado||''};")
        if not st["dis"] and st["est"] in ("ok", "error", "timeout", "aviso"):
            break
        time.sleep(0.1)
    time.sleep(0.35)


def escribir_editor(c: Cliente, codigo: str):
    c.js("var e=document.getElementById('editor-codigo'); e.value=arguments[0];"
         " e.dispatchEvent(new Event('input',{bubbles:true})); return true;", codigo)


class Revision:
    def __init__(self, cliente: Cliente):
        self.c = cliente
        self.total = 0
        self.malos = 0
        self.minimo = 99.0

    def medir(self, etiqueta: str):
        r = self.c.js(MEDIR_JS)
        self.total += r["revisados"]
        self.minimo = min(self.minimo, r["minimo"])
        self.malos += len(r["malos"])
        print(f"— {etiqueta}: {r['revisados']} textos · mínimo {r['minimo']} ({r['minimoTxt']}) · fallos {len(r['malos'])}")
        for m in r["malos"][:12]:
            print("    ", m)
        return r["malos"]


def main() -> int:
    soluciones = cargar_soluciones()
    servidor = ServidorPruebas(RAIZ)
    url = servidor.iniciar()
    servidor404 = Servidor404(RAIZ)
    url404 = servidor404.iniciar() + "/codice/"
    c = Cliente()
    rev = Revision(c)
    try:
        c.ventana(1440, 980)
        c.navegar(f"{url}/?x=contraste")
        time.sleep(1.0)
        rev.medir("portada 1440")
        c.js("location.hash='#/ejercicio/inf-n1-001'; return true;")
        time.sleep(0.6)
        rev.medir("opción múltiple 001")
        c.js("document.getElementById('opcion-' + arguments[0]).click(); return true;", soluciones["inf-n1-001"]["incorrecta"])
        time.sleep(0.1)
        probar(c)
        rev.medir("001 incorrecta")
        c.js("document.getElementById('opcion-' + arguments[0]).click(); return true;", soluciones["inf-n1-001"]["correcta"])
        time.sleep(0.1)
        probar(c)
        rev.medir("001 correcta")
        c.js("location.hash='#/ejercicio/inf-n1-005'; return true;")
        time.sleep(0.6)
        rev.medir("código 005 inicial")
        c.js("document.getElementById('btn-pista').click(); return true;")
        time.sleep(0.2)
        rev.medir("005 con pista")
        escribir_editor(c, "def roto(:\n    pass")
        probar(c)
        rev.medir("005 error de sintaxis")
        escribir_editor(c, soluciones["inf-n1-005"]["incorrecta"])
        probar(c)
        rev.medir("005 pruebas fallidas")
        escribir_editor(c, soluciones["inf-n1-005"]["correcta"])
        probar(c)
        rev.medir("005 correcto")
        c.js("document.getElementById('btn-reiniciar').click(); return true;")
        time.sleep(0.3)
        rev.medir("diálogo de reinicio")
        c.js("document.getElementById('dialogo-confirmar-cancelar').click(); return true;")
        time.sleep(0.2)
        c.js("location.hash='#/ejercicio/inf-n1-002'; return true;")
        time.sleep(0.6)
        rev.medir("respuesta corta 002")
        c.js("location.hash='#/'; return true;")
        time.sleep(0.5)
        c.js("var m=document.getElementById('mensaje-datos'); if(m){m.textContent='No se pudo importar: el archivo no es JSON válido.';"
             "m.className='mensaje mensaje-error';} return true;")
        time.sleep(0.2)
        rev.medir("inicio con mensaje de error")
        c.ventana(500, 900)
        time.sleep(0.3)
        rev.medir("portada 500")
        c.ventana(1280, 900)
        c.js("document.documentElement.setAttribute('data-reducir-movimiento','si'); location.hash='#/ejercicio/inf-n1-008'; return true;")
        time.sleep(0.5)
        rev.medir("008 movimiento reducido")
        c.ventana(1440, 980)
        c.navegar(url404 + "no-existe-x")
        time.sleep(0.9)
        rev.medir("404 propia 1440")
        c.ventana(500, 900)
        time.sleep(0.3)
        rev.medir("404 propia 500")
    finally:
        try:
            c.cerrar()
        finally:
            c.limpiar()
        servidor.cerrar()
        servidor404.cerrar()
    print()
    print(f"Resultado: {rev.total} textos medidos · mínimo {rev.minimo:.2f}:1 · {rev.malos} fallos AA")
    return 1 if rev.malos else 0


if __name__ == "__main__":
    sys.exit(main())
