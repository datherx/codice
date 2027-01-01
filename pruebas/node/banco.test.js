'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { cargarBase } = require('./apoyo/cargar.js');

const C = cargarBase();
const banco = C.banco.crear();

test('consultas básicas del banco: obtener, posición y siguiente', () => {
  assert.equal(banco.ok, true, banco.errores.join('\n'));
  assert.equal(banco.obtener('inf-n1-001').titulo, 'Binario a decimal');
  assert.equal(banco.obtener('inf-n1-016').titulo, 'Mayores que un límite');
  assert.equal(banco.obtener('no-existe'), null);
  assert.equal(banco.posicion('inf-n1-001'), 1);
  assert.equal(banco.posicion('inf-n1-008'), 8);
  assert.equal(banco.posicion('inf-n1-016'), 16);
  assert.equal(banco.posicion('no-existe'), 0);
  assert.equal(banco.siguiente('inf-n1-001').id, 'inf-n1-002');
  assert.equal(banco.siguiente('inf-n1-015').id, 'inf-n1-016');
  assert.equal(banco.siguiente('inf-n1-016'), null);
  assert.equal(banco.siguiente('no-existe'), null);
  assert.equal(banco.listar().length, 16);
  assert.notEqual(banco.listar(), banco.ejercicios, 'listar devuelve una copia');
});

test('los grupos siguen el orden de las fichas del módulo', () => {
  const grupos = banco.grupos();
  assert.deepEqual(grupos.map((g) => g.ficha.id), banco.modulo.fichas.map((f) => f.id));
  assert.deepEqual(grupos.map((g) => g.ejercicios.length), [2, 2, 3, 3, 3, 3]);
  assert.deepEqual(grupos[0].ejercicios.map((e) => e.id), ['inf-n1-001', 'inf-n1-002']);
  assert.deepEqual(grupos[5].ejercicios.map((e) => e.id), ['inf-n1-014', 'inf-n1-015', 'inf-n1-016']);
  grupos.forEach((g) => {
    g.ejercicios.forEach((e) => assert.equal(e.ficha, g.ficha.id));
  });
});

test('tituloFicha y enlace a Academia', () => {
  assert.equal(banco.tituloFicha('primer-programa-python'), 'Primer programa en Python');
  assert.equal(banco.tituloFicha('colecciones-basicas'), 'Colecciones básicas');
  assert.equal(banco.tituloFicha('no-existe'), 'no-existe');
  banco.modulo.fichas.forEach((f) => {
    const url = C.enlaceFicha(f.id);
    assert.equal(url, 'https://datherx.github.io/datherx/academia/' + f.id + '.html');
  });
});

test('resumen cuenta resueltos, en progreso, con pistas y sin empezar', () => {
  assert.deepEqual(banco.resumen(null), {
    total: 16, resueltos: 0, en_progreso: 0, con_pistas: 0, sin_empezar: 16
  });
  const estado = C.almacenamiento.crearEstado();
  estado.ejercicios['inf-n1-001'] = { estado: 'resuelto', respuesta: '1', pistas: 0 };
  estado.ejercicios['inf-n1-004'] = { estado: 'resuelto', respuesta: '10', pistas: 1 };
  estado.ejercicios['inf-n1-005'] = { estado: 'resuelto', respuesta: 'x', pistas: 2 };
  estado.ejercicios['inf-n1-002'] = { estado: 'en_progreso', respuesta: '20', pistas: 0 };
  estado.ejercicios['inf-n1-003'] = { estado: 'en_progreso', respuesta: '1', pistas: 2 };
  estado.ejercicios['inf-n1-999'] = { estado: 'resuelto', respuesta: 'x', pistas: 0 };
  const r = banco.resumen(estado);
  assert.deepEqual(r, { total: 16, resueltos: 3, en_progreso: 1, con_pistas: 1, sin_empezar: 11 });
});

test('estadoVisual y normalización de respuestas cortas', () => {
  assert.deepEqual(C.estadoVisual(null), { clave: 'sin_empezar', etiqueta: 'Sin empezar' });
  assert.deepEqual(C.estadoVisual({ estado: 'en_progreso', respuesta: '', pistas: 0 }),
    { clave: 'en_progreso', etiqueta: 'En progreso' });
  assert.deepEqual(C.estadoVisual({ estado: 'en_progreso', respuesta: '', pistas: 1 }),
    { clave: 'con_pistas', etiqueta: 'Con pistas usadas' });
  assert.deepEqual(C.estadoVisual({ estado: 'resuelto', respuesta: '1', pistas: 0 }),
    { clave: 'resuelto', etiqueta: 'Resuelto' });
  assert.deepEqual(C.estadoVisual({ estado: 'resuelto', respuesta: '1', pistas: 2 }),
    { clave: 'resuelto', etiqueta: 'Resuelto con pistas' });

  const n = C.normalizarRespuestaCorta;
  assert.equal(n('  2,048 '), '2048');
  assert.equal(n('2,048 BYTES'), '2048 bytes');
  assert.equal(n('1,000,000'), '1000000');
  assert.equal(n('Códice'), 'codice');
  assert.equal(n('  Hola,   Mundo! '), 'hola, mundo!');
  assert.equal(n('2048\tbytes'), '2048 bytes');
  assert.equal(n(null), '');
  assert.notEqual(n('2.048'), '2048');
  assert.equal(n('2048 B'), C.normalizarRespuestaCorta('2048 b'));
});

test('utilidades del núcleo', () => {
  assert.equal(C.banco.validarModulo(banco.modulo).ok, true);
  assert.equal(C.esEntero(3), true);
  assert.equal(C.esEntero(3.1), false);
  assert.equal(C.esEntero('3'), false);
  assert.equal(C.esObjetoSimple({}), true);
  assert.equal(C.esObjetoSimple([]), false);
  assert.equal(C.esObjetoSimple(null), false);
  assert.equal(C.esTextoNoVacio('  '), false);
  assert.equal(C.esTextoNoVacio('ok'), true);
  assert.equal(C.tiene({ a: 1 }, 'a'), true);
  assert.equal(C.tiene({ a: 1 }, 'toString'), false);
  assert.equal(C.formatearMs(123.4), '123 ms');
  assert.equal(C.TIEMPO_LIMITE_MS, 5000);
  assert.equal(C.MAX_SALIDA, 4000);
});
