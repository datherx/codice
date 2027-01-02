'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const vm = require('node:vm');
const { ruta, leer } = require('./apoyo/cargar.js');

const APP_JS = [
  'js/nucleo.js',
  'js/banco.js',
  'js/almacenamiento.js',
  'js/runtime.js',
  'contenido/informatica/nivel-1.js',
  'js/interfaz.js',
  'js/app.js'
];
const HASHES_BRYTHON = {
  'vendor/brython/brython.min.js': '73b0829c3c05e2282258d73adff7fe9e4687540889a5e110ecc740bc4014c12a',
  'vendor/brython/brython_stdlib.js': 'b0c80e3d4f6c4fb15985ae3f0be7edb25ccc0f14a4922366920674800128743f',
  'vendor/brython/LICENCE.txt': 'e3f7e1ea7ac06a4ddb92e476bba7a37e467d3c5937082279fcaf4fe6b73d00c8'
};
const CSP_INDEX = "default-src 'self'; img-src 'self'; font-src 'self'; style-src 'self'; script-src 'self'; connect-src 'none'; frame-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none';";

test('index.html: CSP estricta, sin estilos ni scripts inline y recursos locales', () => {
  const html = leer('index.html');
  assert.ok(html.startsWith('<!DOCTYPE html>'));
  assert.ok(html.includes('<html lang="es">'));
  assert.ok(html.includes(`<meta http-equiv="Content-Security-Policy" content="${CSP_INDEX}">`),
    'la CSP debe coincidir con la política sin red');
  assert.ok(!/<style[\s>]/i.test(html), 'no debe haber <style> inline');
  assert.ok(!/\sstyle\s*=/i.test(html), 'no debe haber atributos style inline');
  assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>/i.test(html), 'todos los scripts deben ser externos locales');
  [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi)].forEach((m) => {
    assert.equal(m[2].trim(), '', 'los scripts externos no llevan cuerpo inline');
  });
  assert.ok(!/\son[a-z]+\s*=/i.test(html), 'sin manejadores inline');
  assert.ok(!html.includes('javascript:'));
  assert.ok(!html.includes('http://'));
  assert.ok(!html.includes('target="_blank"'));

  const scripts = [...html.matchAll(/<script src="([^"]+)"(?: defer)?><\/script>/g)].map((m) => m[1]);
  assert.deepEqual(scripts, APP_JS);
  assert.equal((html.match(/<script src="[^"]+" defer><\/script>/g) || []).length, APP_JS.length,
    'todos los scripts deben cargarse con defer');
  scripts.forEach((s) => assert.ok(fs.existsSync(ruta(s)), s));
  assert.ok(html.includes('<link rel="stylesheet" href="css/codice.css">'));
  assert.ok(html.includes('src="assets/isotipo.svg"'));
  assert.ok(html.includes('id="app"') && html.includes('id="anuncios"'));
  assert.ok(html.includes('id="aviso-almacenamiento"'));
  assert.ok(/aria-live="polite"/.test(html));
  assert.ok(html.includes('GPL-3.0-or-later'));

  const enlaces = [...html.matchAll(/href="(https?:\/\/[^"]+)"/g)].map((m) => m[1]);
  assert.ok(enlaces.length >= 3);
  enlaces.forEach((u) => {
    assert.ok(u.startsWith('https://datherx.github.io/'), 'enlace externo no permitido: ' + u);
  });
  assert.ok(enlaces.includes('https://datherx.github.io/datherx/academia/'));
  assert.ok(enlaces.includes('https://datherx.github.io/'));

  const urls = [...html.matchAll(/(?:src|href)="([^"#][^"]*)"/g)].map((m) => m[1]);
  urls.filter((u) => !/^https?:/.test(u)).forEach((u) => {
    assert.ok(fs.existsSync(ruta(u)), 'recurso local inexistente: ' + u);
  });
});

test('404.html: página propia sin scripts, CSP sin red y recursos locales', () => {
  const html = leer('404.html');
  assert.ok(html.startsWith('<!DOCTYPE html>'));
  assert.ok(html.includes('<html lang="es-MX" class="pagina-error">'));
  assert.ok(html.includes('<title>Página no encontrada — DatherX Códice</title>'));
  assert.ok(html.includes('<meta name="robots" content="noindex">'));
  assert.ok(!/rel="canonical"/.test(html), 'la 404 no debe declarar canonical');
  assert.ok(html.includes(
    '<meta http-equiv="Content-Security-Policy" content="default-src \'self\'; img-src \'self\'; ' +
    'font-src \'self\'; style-src \'self\'; script-src \'none\'; connect-src \'none\'; ' +
    'object-src \'none\'; base-uri \'none\'; form-action \'none\';">'
  ), 'la 404 debe declarar su CSP sin scripts ni red');
  assert.ok(!/<script/i.test(html), 'la 404 no debe cargar scripts');
  assert.ok(!/<style[\s>]/i.test(html), 'no debe haber <style> inline');
  assert.ok(!/\sstyle\s*=/i.test(html), 'no debe haber atributos style inline');
  assert.ok(!/\son[a-z]+\s*=/i.test(html), 'sin manejadores inline');
  assert.ok(!html.includes('javascript:'));
  assert.ok(!html.includes('http://'));
  assert.ok(!html.includes('target="_blank"'));
  assert.ok(html.includes('id="contenido"') && html.includes('aria-labelledby="error-titulo"'));
  assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, 'la 404 debe tener un solo h1');
  assert.ok(html.includes('Laboratorio de DatherX Academia'));
  assert.ok(html.includes('href="/codice/"'));
  assert.ok(html.includes('href="https://datherx.github.io/datherx/academia/laboratorios.html"'));
  assert.ok(html.includes('href="https://datherx.github.io/datherx/academia/"'));
  assert.ok(html.includes('href="https://datherx.github.io/datherx/"'));
  assert.ok(html.includes('href="https://datherx.github.io/"'));
  assert.ok(html.includes('href="https://datherx.github.io/monarca/"'));

  const locales = [...html.matchAll(/(?:src|href)="(\/codice\/[^"#]*)"/g)].map((m) => m[1]);
  assert.ok(locales.includes('/codice/assets/isotipo.svg'));
  assert.ok(locales.includes('/codice/css/codice.css'));
  locales.forEach((u) => {
    assert.ok(fs.existsSync(ruta(u.slice('/codice/'.length))), 'recurso local inexistente en 404: ' + u);
  });
  const externos = [...html.matchAll(/href="(https:\/\/[^"]+)"/g)].map((m) => m[1]);
  externos.forEach((u) => {
    assert.ok(u.startsWith('https://datherx.github.io/'), 'enlace externo no permitido: ' + u);
  });
  const css = leer('css/codice.css');
  assert.ok(css.includes('html.pagina-error') && css.includes('.error-404-codigo'));
  assert.ok(css.includes('body.pagina-error'));
});

test('JS de la app: sin red, sin HTML dinámico y sin APIs prohibidas', () => {
  const prohibidos = [
    /\beval\s*\(/,
    /new\s+Function\s*\(/,
    /\.innerHTML\b/,
    /\.outerHTML\b/,
    /insertAdjacentHTML/,
    /document\.write\s*\(/,
    /\bfetch\s*\(/,
    /XMLHttpRequest/,
    /WebSocket/,
    /sendBeacon/,
    /EventSource/,
    /document\.cookie/,
    /indexedDB/,
    /sessionStorage/,
    /\.style\.[a-zA-Z]/,
    /setAttribute\(\s*['"]style['"]/,
    /allow-same-origin/,
    /http:\/\//
  ];
  const archivos = APP_JS.concat(['runner.html', 'pruebas/soluciones/soluciones.js']);
  archivos.forEach((rel) => {
    const texto = leer(rel);
    prohibidos.forEach((re) => {
      assert.ok(!re.test(texto), rel + ' contiene patrón prohibido: ' + re);
    });
    if (rel !== 'js/almacenamiento.js') {
      assert.ok(!/localStorage\./.test(texto), rel + ' no debe tocar localStorage directamente');
      assert.ok(!/window\.localStorage/.test(texto), rel + ' no debe tocar window.localStorage');
    }
    const urls = texto.match(/https?:\/\/[^\s'"<>)]+/g) || [];
    urls.forEach((u) => assert.ok(u.startsWith('https://datherx.github.io/'), rel + ': URL externa no permitida ' + u));
  });
  const nucleo = leer('js/nucleo.js');
  assert.ok(nucleo.includes("'https://datherx.github.io/datherx/academia/'"));
  assert.ok(leer('js/almacenamiento.js').includes('global.localStorage'));
});

test('todos los JS de la app y el script del runner son sintácticamente válidos', () => {
  APP_JS.concat(['pruebas/soluciones/soluciones.js']).forEach((rel) => {
    assert.doesNotThrow(() => new vm.Script(leer(rel), { filename: rel }), 'error de sintaxis en ' + rel);
  });
  const runner = leer('runner.html');
  const scripts = [...runner.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.equal(scripts.length, 1, 'runner.html debe tener un solo script JS');
  assert.doesNotThrow(() => new vm.Script(scripts[0], { filename: 'runner.html' }));
});

test('runner.html: CSP sin red, Brython en worker y protocolo versionado', () => {
  const runner = leer('runner.html');
  const csp = /<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(runner);
  assert.ok(csp, 'runner sin CSP');
  const politica = csp[1];
  assert.ok(politica.startsWith("default-src 'none'"));
  assert.ok(politica.includes("script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:"));
  assert.ok(politica.includes("connect-src 'self' blob:"));
  assert.ok(politica.includes("worker-src 'self' blob:"));
  assert.ok(politica.includes("style-src 'unsafe-inline'"));
  assert.ok(!politica.includes('https:') && !politica.includes('http:') && !politica.includes(' *'));
  assert.ok(runner.includes('id="harness-python"'));
  assert.ok(runner.includes('from browser import self as bworker'));
  assert.ok(runner.includes('json.loads(__DATOS__)'));
  assert.ok(runner.includes('bworker.send(json.dumps(resultado))'));
  assert.ok(runner.includes('__BRYTHON__.runPythonSource'));
  assert.ok(runner.includes('worker.terminate()'));
  assert.ok(runner.includes('LIMITE_PYTHON = 5000'));
  assert.ok(runner.includes("tipo: 'detenido'"));
  assert.ok(runner.includes("tipo: 'listo'"));
  assert.ok(runner.includes('LIMITE_SALIDA = 4000'));
  assert.ok(runner.includes('truncada'));
  assert.ok(runner.includes("importScripts(msg.base + \"brython.min.js\", msg.base + \"brython_stdlib.js\")"));
  assert.ok(!/<script[^>]*\bsrc=/.test(runner), 'los scripts del runner son inline propios');
});

test('runtime.js: iframe sandbox solo scripts, tiempo límite y destrucción', () => {
  const r = leer('js/runtime.js');
  assert.ok(r.includes("marco.setAttribute('sandbox', 'allow-scripts')"));
  assert.ok(r.includes("marco.src = urlRunner"));
  assert.ok(r.includes("tipo: 'ejecutar'"));
  assert.ok(r.includes("tipo: 'detener'"));
  assert.ok(r.includes('Tiempo de espera agotado'));
  assert.ok(r.includes('R.ESPERA_DETENCION_MS'));
  assert.ok(r.includes('C.TIEMPO_LIMITE_MS'));
  const principal = leer('js/app.js');
  assert.ok(principal.includes("urlRunner: 'runner.html'"));
  assert.ok(!principal.includes('allow-same-origin'));
});

test('CSS: fuentes locales, sin @import ni URLs externas y movimiento reducido', () => {
  const css = leer('css/codice.css');
  assert.ok(!css.includes('@import'));
  assert.ok(!/https?:\/\//.test(css));
  const urls = [...css.matchAll(/url\((['"]?)([^'")]+)\1\)/g)].map((m) => m[2]);
  assert.ok(urls.length >= 5, 'debe declarar las fuentes locales');
  urls.forEach((u) => {
    assert.ok(!u.startsWith('/') && !u.startsWith('http'), 'URL no local en CSS: ' + u);
    assert.ok(u.endsWith('.woff2'), 'fuente no optimizada: ' + u);
    assert.ok(fs.existsSync(ruta('css/' + u)), 'archivo no encontrado: css/' + u);
  });
  ['SpaceGrotesk-Regular.woff2', 'SpaceGrotesk-Medium.woff2', 'SpaceGrotesk-Bold.woff2',
    'Inter-Regular.woff2', 'Inter-SemiBold.woff2'].forEach((f) => {
    assert.ok(css.includes(f), 'falta @font-face para ' + f);
  });
  assert.ok(css.includes('@media (prefers-reduced-motion: reduce)'));
  assert.ok(css.includes('html[data-reducir-movimiento="si"]'));
  assert.ok(css.includes('--onix: #0B0B0C') && css.includes('--oro: #C9A227') && css.includes('--hueso: #F2F0EB'));
  assert.ok(css.includes(':focus-visible'));
  assert.ok(css.includes('min-height: 44px') || css.includes('min-height: 46px'));
  assert.ok(css.includes('.marco-aislado'));
  assert.ok(css.includes('[hidden]'));
});

test('dependencias vendorizadas y licencias', () => {
  Object.entries(HASHES_BRYTHON).forEach(([rel, hash]) => {
    const buf = fs.readFileSync(ruta(rel));
    const actual = crypto.createHash('sha256').update(buf).digest('hex');
    assert.equal(actual, hash, rel + ' cambió respecto a Fase 0');
  });
  assert.ok(fs.statSync(ruta('vendor/brython/brython.min.js')).size > 1000000);
  assert.ok(fs.statSync(ruta('vendor/brython/brython_stdlib.js')).size > 5000000);
  const licenciaBrython = leer('vendor/brython/LICENCE.txt');
  assert.ok(licenciaBrython.includes('Pierre Quentel') &&
    licenciaBrython.includes('Redistribution and use in source and binary forms'),
    'LICENCE.txt de Brython debe ser el texto BSD-3-Clause original');
  ['assets/fuentes/OFL-Inter.txt', 'assets/fuentes/OFL-SpaceGrotesk.txt'].forEach((rel) => {
    const t = leer(rel);
    assert.ok(/SIL OPEN FONT LICENSE/i.test(t), rel);
  });
  const lic = leer('LICENSE');
  assert.ok(lic.includes('GNU GENERAL PUBLIC LICENSE') && lic.includes('Version 3'));
  assert.ok(leer('docs/LICENCIAS.md').includes('Space Grotesk') && leer('docs/LICENCIAS.md').includes('Inter'));
});

test('documentación F1 presente y coherente con lo implementado', () => {
  const arq = leer('docs/ARQUITECTURA.md');
  const pruebas = leer('docs/PRUEBAS.md');
  assert.ok(arq.includes('datherx_codice_v1'));
  assert.ok(arq.includes('runner.html'));
  assert.ok(arq.includes('sandbox="allow-scripts"') || arq.includes("sandbox='allow-scripts'") || arq.includes('sandbox'));
  assert.ok(arq.includes('inf-n1-001') && arq.includes('inf-n1-016'));
  assert.ok(pruebas.includes('node --test'));
  assert.ok(pruebas.includes('pruebas/navegador/ejecutar.py'));
  assert.ok(pruebas.includes('pruebas/soluciones/soluciones.js'));
  assert.ok(pruebas.includes('404.html') && pruebas.includes('404 propia'));
  assert.ok(arq.includes('404.html'));
});
