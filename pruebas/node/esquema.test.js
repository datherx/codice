'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { cargarBase, leer, cargar } = require('./apoyo/cargar.js');

const C = cargarBase();
const banco = C.banco.crear();

function clonarModulo() {
  return JSON.parse(JSON.stringify(C.modulosRegistrados[0]));
}

test('el módulo registrado pasa la validación del banco', () => {
  assert.equal(banco.ok, true, banco.errores.join('\n'));
  assert.equal(C.modulosRegistrados.length, 1);
  assert.equal(banco.modulo.id, 'informatica-n1');
  assert.equal(banco.modulo.disciplina, 'informatica');
  assert.equal(banco.modulo.nivel, 1);
  assert.equal(banco.modulo.fichas.length, 6);
  assert.equal(banco.total(), 16);
});

test('hay 16 ejercicios con ids correlativos y sin duplicados', () => {
  const ids = banco.ids();
  assert.deepEqual(ids, Array.from({ length: 16 }, (_, i) => 'inf-n1-' + String(i + 1).padStart(3, '0')));
  assert.equal(new Set(ids).size, 16);
  const titulos = banco.ejercicios.map((e) => e.titulo);
  assert.equal(new Set(titulos).size, 16, 'los títulos no deben repetirse');
});

test('la distribución es 12 de código y 4 de concepto sobre 6 fichas', () => {
  const porTipo = {};
  banco.ejercicios.forEach((e) => { porTipo[e.tipo] = (porTipo[e.tipo] || 0) + 1; });
  assert.deepEqual(porTipo, { opcion_multiple: 2, respuesta_corta: 2, codigo: 12 });

  const porFicha = {};
  banco.ejercicios.forEach((e) => { porFicha[e.ficha] = (porFicha[e.ficha] || 0) + 1; });
  assert.deepEqual(porFicha, {
    'representacion-de-datos': 2,
    'algoritmos-y-pseudocodigo': 2,
    'primer-programa-python': 3,
    'control-de-flujo': 3,
    'funciones-y-modularidad': 3,
    'colecciones-basicas': 3
  });
});

test('cada ejercicio trae pistas, fuentes legibles y pruebas consistentes', () => {
  banco.ejercicios.forEach((ej) => {
    assert.ok(Array.isArray(ej.pistas) && ej.pistas.length >= 2 && ej.pistas.length <= 3,
      ej.id + ': se esperaban 2 o 3 pistas');
    ej.pistas.forEach((p) => assert.ok(typeof p === 'string' && p.trim().length > 10));
    assert.ok(ej.enunciado.length > 20);
    assert.equal(ej.disciplina, 'informatica');
    assert.equal(ej.nivel, 1);
    assert.ok(banco.modulo.fichas.some((f) => f.id === ej.ficha));

    if (ej.tipo === 'codigo') {
      assert.equal(ej.runtime, 'python');
      assert.ok(typeof ej.inicio === 'string' && ej.inicio.length > 0);
      assert.ok(ej.pruebas.length >= 2 && ej.pruebas.length <= 5, ej.id + ': número de pruebas');
      ej.pruebas.forEach((p) => {
        assert.ok(p.nombre.trim().length > 0);
        assert.ok(p.codigo.includes('assert'), ej.id + ': la prueba debe usar assert');
      });
    } else if (ej.tipo === 'opcion_multiple') {
      assert.ok(ej.opciones.length >= 2 && ej.opciones.length <= 6);
      assert.ok(C.esEntero(ej.correcta) && ej.correcta >= 0 && ej.correcta < ej.opciones.length);
      assert.equal(new Set(ej.opciones).size, ej.opciones.length);
    } else {
      assert.ok(ej.respuestas_aceptadas.length >= 1);
      ej.respuestas_aceptadas.forEach((r) => assert.ok(r.trim().length > 0));
    }
  });
});

test('las respuestas cortas aceptan variantes razonables y los límites son correctos', () => {
  const e2 = banco.obtener('inf-n1-002');
  const norm = C.normalizarRespuestaCorta;
  assert.ok(e2.respuestas_aceptadas.some((r) => norm(r) === norm('2048')));
  assert.ok(e2.respuestas_aceptadas.some((r) => norm(r) === norm('2,048')));
  assert.ok(!e2.respuestas_aceptadas.some((r) => norm(r) === norm('2000')));
  const e4 = banco.obtener('inf-n1-004');
  assert.deepEqual(e4.respuestas_aceptadas.map(norm), ['10']);

  const e10 = banco.obtener('inf-n1-010');
  const codigos = e10.pruebas.map((p) => p.codigo).join('\n');
  ['clasificar(9)', 'clasificar(10)', 'clasificar(24)', 'clasificar(25)'].forEach((caso) => {
    assert.ok(codigos.includes(caso), 'faltan límites: ' + caso);
  });
});

test('validarModulo detecta errores de esquema sin lanzar', () => {
  const invalidos = [];

  let m = clonarModulo();
  m.ejercicios[1].id = m.ejercicios[0].id;
  invalidos.push([m, 'duplicado']);

  m = clonarModulo();
  m.ejercicios[0].correcta = 9;
  invalidos.push([m, 'índice válido']);

  m = clonarModulo();
  m.ejercicios[4].pistas = [];
  invalidos.push([m, 'pistas']);

  m = clonarModulo();
  m.ejercicios[4].campo_raro = true;
  invalidos.push([m, 'no permitidos']);

  m = clonarModulo();
  m.ejercicios[0].opciones[1] = m.ejercicios[0].opciones[0];
  invalidos.push([m, 'repetida']);

  m = clonarModulo();
  m.ejercicios[0].ficha = 'ficha-que-no-existe';
  invalidos.push([m, 'ficha']);

  m = clonarModulo();
  m.ejercicios[1].respuestas_aceptadas.push('2,048');
  invalidos.push([m, 'repetida tras normalizar']);

  m = clonarModulo();
  m.ejercicios[5].pruebas[0].extra = 'x';
  invalidos.push([m, 'no permitidos']);

  m = clonarModulo();
  m.ejercicios[5].runtime = 'javascript';
  invalidos.push([m, 'runtime']);

  m = clonarModulo();
  m.fichas.push({ id: 'representacion-de-datos', titulo: 'Otra vez' });
  invalidos.push([m, 'duplicada']);

  m = clonarModulo();
  m.sobrante = 1;
  invalidos.push([m, 'no permitidos']);

  invalidos.forEach(([modulo, fragmento]) => {
    const r = C.banco.validarModulo(modulo);
    assert.equal(r.ok, false, 'debía fallar: ' + fragmento);
    assert.ok(r.errores.some((e) => e.toLowerCase().includes(fragmento.toLowerCase())),
      'mensaje esperado «' + fragmento + '», obtenido: ' + r.errores.join(' | '));
  });

  assert.equal(C.banco.construir([]).ok, false);
  const r = C.banco.construir([clonarModulo(), clonarModulo()]);
  assert.equal(r.ok, false);
  assert.ok(r.errores.some((e) => e.includes('duplicado')));
});

test('las soluciones de referencia cubren los 16 ejercicios y son coherentes', () => {
  cargar('pruebas/soluciones/soluciones.js');
  const sol = globalThis.SOLUCIONES_CODICE;
  assert.ok(sol && typeof sol === 'object');
  assert.deepEqual(Object.keys(sol).sort(), banco.ids().slice().sort());
  banco.ejercicios.forEach((ej) => {
    const s = sol[ej.id];
    assert.ok(s && typeof s.correcta === 'string' && typeof s.incorrecta === 'string', ej.id);
    assert.notEqual(s.correcta, s.incorrecta, ej.id + ': correcta e incorrecta no pueden ser iguales');
    if (ej.tipo === 'opcion_multiple') {
      const correcta = parseInt(s.correcta, 10);
      const incorrecta = parseInt(s.incorrecta, 10);
      assert.equal(correcta, ej.correcta, ej.id);
      assert.ok(Number.isInteger(incorrecta) && incorrecta >= 0 && incorrecta < ej.opciones.length);
      assert.notEqual(incorrecta, correcta);
    } else if (ej.tipo === 'respuesta_corta') {
      const norm = C.normalizarRespuestaCorta;
      assert.ok(ej.respuestas_aceptadas.some((r) => norm(r) === norm(s.correcta)), ej.id + ': correcta no aceptada');
      assert.ok(!ej.respuestas_aceptadas.some((r) => norm(r) === norm(s.incorrecta)), ej.id + ': incorrecta aceptada');
    } else {
      assert.ok(s.correcta.includes('\n') || s.correcta.length > 15, ej.id);
      assert.notEqual(s.correcta.trim(), ej.inicio.trim(), ej.id);
    }
  });
  assert.ok(leer('pruebas/soluciones/soluciones.js').includes('SOLUCIONES_CODICE'));
});
