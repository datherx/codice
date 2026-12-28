'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { cargarBase } = require('./apoyo/cargar.js');

const C = cargarBase();
const A = C.almacenamiento;
const banco = C.banco.crear();
const OPCIONES = {
  ids: banco.ids(),
  pistasDe: (id) => {
    const ej = banco.obtener(id);
    return ej ? ej.pistas.length : 0;
  }
};

function crearStorage(inicial = {}, fallos = {}) {
  const datos = new Map(Object.entries(inicial));
  return {
    datos,
    getItem(k) {
      if (fallos.leer) throw new Error('fallo de lectura');
      return datos.has(k) ? datos.get(k) : null;
    },
    setItem(k, v) {
      if (fallos.escribir) throw new Error('cuota llena');
      datos.set(k, String(v));
    },
    removeItem(k) {
      if (fallos.borrar) throw new Error('fallo al borrar');
      datos.delete(k);
    }
  };
}

function estadoConEntradas() {
  const e = A.crearEstado();
  e.preferencias.reducirMovimiento = true;
  e.ejercicios['inf-n1-001'] = { estado: 'resuelto', respuesta: '1', pistas: 0 };
  e.ejercicios['inf-n1-005'] = { estado: 'en_progreso', respuesta: 'print(100)\n', pistas: 1 };
  return e;
}

test('constantes y estado inicial', () => {
  assert.equal(A.CLAVE, 'datherx_codice_v1');
  assert.equal(A.ESQUEMA, 'datherx_codice_v1');
  assert.equal(A.VERSION, 1);
  assert.equal(A.MAX_BYTES, 102400);
  const e = A.crearEstado();
  assert.deepEqual(e, {
    esquema: 'datherx_codice_v1',
    version: 1,
    preferencias: { reducirMovimiento: false },
    ejercicios: {}
  });
});

test('guardar y cargar conservan el avance con la clave única', () => {
  const storage = crearStorage();
  const almacen = A.crearAlmacen({ ...OPCIONES, storage });
  const vacio = almacen.cargar();
  assert.deepEqual(vacio, A.crearEstado());
  assert.equal(almacen.enMemoria(), false);

  const estado = estadoConEntradas();
  const g = almacen.guardar(estado);
  assert.deepEqual(g, { ok: true, enMemoria: false });
  assert.deepEqual([...storage.datos.keys()], ['datherx_codice_v1']);

  const almacen2 = A.crearAlmacen({ ...OPCIONES, storage });
  assert.deepEqual(almacen2.cargar(), estado);
  assert.equal(almacen2.aviso, '');
});

test('exportar produce JSON legible y reimportable', () => {
  const estado = estadoConEntradas();
  const texto = A.exportar(estado);
  assert.ok(texto.endsWith('\n'));
  assert.ok(texto.includes('\n  "esquema": "datherx_codice_v1"'));
  const r = A.importarTexto(texto, OPCIONES);
  assert.equal(r.ok, true, r.errores.join('\n'));
  assert.deepEqual(r.estado, estado);
});

test('importarTexto rechaza texto vacío, JSON roto, tamaño excesivo y tipos incorrectos', () => {
  const casos = [
    ['', 'vacío'],
    ['   \n ', 'vacío'],
    ['{no es json', 'JSON válido'],
    ['[]', 'objeto'],
    ['null', 'objeto'],
    ['"texto"', 'objeto']
  ];
  casos.forEach(([texto, frag]) => {
    const r = A.importarTexto(texto, OPCIONES);
    assert.equal(r.ok, false);
    assert.ok(r.errores.some((e) => e.toLowerCase().includes(frag.toLowerCase())), texto + ' -> ' + r.errores);
    assert.deepEqual(r.estado, A.crearEstado());
  });
  const grande = ' '.repeat(1) + JSON.stringify(A.crearEstado()) + ' '.repeat(A.MAX_BYTES + 10);
  assert.equal(A.importarTexto(grande, OPCIONES).ok, false);
  const rGrande = A.importarTexto('x'.repeat(A.MAX_BYTES + 1), OPCIONES);
  assert.equal(rGrande.ok, false);
  assert.ok(rGrande.errores.some((e) => e.includes('tamaño máximo')));
});

test('la validación es estricta con campos faltantes, extra y tipos', () => {
  const base = estadoConEntradas();

  function rechaza(mutador, fragmento) {
    const copia = JSON.parse(JSON.stringify(base));
    mutador(copia);
    const r = A.validar(copia, OPCIONES);
    assert.equal(r.ok, false, 'debía rechazar: ' + fragmento);
    assert.ok(r.errores.some((e) => e.toLowerCase().includes(fragmento.toLowerCase())),
      'se esperaba «' + fragmento + '» en: ' + r.errores.join(' | '));
    assert.equal(typeof r.estado, 'object');
  }

  rechaza((e) => { delete e.version; }, 'faltan');
  rechaza((e) => { delete e.esquema; }, 'esquema');
  rechaza((e) => { e.extra = 1; }, 'no permitidos');
  rechaza((e) => { e.esquema = 'otro'; }, 'esquema');
  rechaza((e) => { e.version = 2; }, 'versión');
  rechaza((e) => { e.preferencias = []; }, 'preferencias');
  rechaza((e) => { delete e.preferencias.reducirMovimiento; }, 'incompleto');
  rechaza((e) => { e.preferencias.reducirMovimiento = 'si'; }, 'booleano');
  rechaza((e) => { e.preferencias.extra = true; }, 'no permitidos');
  rechaza((e) => { e.ejercicios = []; }, 'ejercicios');
  rechaza((e) => { e.ejercicios['inf-n1-999'] = { estado: 'resuelto', respuesta: 'x', pistas: 0 }; }, 'desconocido');
  rechaza((e) => { e.ejercicios['inf-n1-001'] = 'texto'; }, 'objeto');
  rechaza((e) => { delete e.ejercicios['inf-n1-001'].estado; }, 'faltan');
  rechaza((e) => { e.ejercicios['inf-n1-001'].extra = true; }, 'no permitidos');
  rechaza((e) => { e.ejercicios['inf-n1-001'].estado = 'hecho'; }, 'en_progreso');
  rechaza((e) => { e.ejercicios['inf-n1-001'].respuesta = 1; }, 'texto');
  rechaza((e) => { e.ejercicios['inf-n1-001'].respuesta = 'x'.repeat(A.MAX_RESPUESTA + 1); }, 'máximo');
  rechaza((e) => { e.ejercicios['inf-n1-001'].pistas = -1; }, 'entero');
  rechaza((e) => { e.ejercicios['inf-n1-001'].pistas = 1.5; }, 'entero');
  rechaza((e) => { e.ejercicios['inf-n1-001'].pistas = 99; }, 'entero');
  rechaza((e) => {
    e.ejercicios['inf-n1-002'] = { estado: 'en_progreso', respuesta: '', pistas: 0 };
    e.ejercicios['inf-n1-002'].pistas = 3;
  }, 'entero');
  rechaza((e) => {
    for (let i = 0; i < A.MAX_ENTRADAS + 1; i++) {
      e.ejercicios['inf-n1-' + String(i).padStart(3, '0')] = { estado: 'en_progreso', respuesta: '', pistas: 0 };
    }
  }, 'demasiadas');
});

test('validar acepta un estado correcto y conserva solo lo permitido', () => {
  const base = estadoConEntradas();
  const r = A.validar(JSON.parse(JSON.stringify(base)), OPCIONES);
  assert.equal(r.ok, true, r.errores.join('\n'));
  assert.deepEqual(r.estado, base);

  const borde = A.crearEstado();
  borde.ejercicios['inf-n1-001'] = { estado: 'resuelto', respuesta: 'x'.repeat(A.MAX_RESPUESTA), pistas: 2 };
  assert.equal(A.validar(borde, OPCIONES).ok, true);
  assert.equal(A.validar(borde, { ...OPCIONES, pistasDe: () => 1 }).ok, false);
});

test('importar válido reemplaza y persiste; inválido no toca el avance', () => {
  const storage = crearStorage();
  const almacen = A.crearAlmacen({ ...OPCIONES, storage });
  const inicial = estadoConEntradas();
  almacen.guardar(inicial);

  const malo = almacen.importar('{roto');
  assert.equal(malo.ok, false);
  assert.deepEqual(almacen.cargar(), inicial);
  assert.deepEqual(JSON.parse(storage.getItem('datherx_codice_v1')), inicial);

  const nuevo = A.crearEstado();
  nuevo.ejercicios['inf-n1-016'] = { estado: 'resuelto', respuesta: 'def ...', pistas: 1 };
  const r = almacen.importar(JSON.stringify(nuevo));
  assert.equal(r.ok, true);
  assert.equal(r.guardado, true);
  assert.deepEqual(r.estado, nuevo);
  assert.deepEqual(almacen.cargar(), nuevo);
  assert.deepEqual(JSON.parse(storage.getItem('datherx_codice_v1')), nuevo);
});

test('sin localStorage o con fallos funciona en memoria y avisa', () => {
  const sinStorage = A.crearAlmacen({ ...OPCIONES, storage: null });
  assert.equal(sinStorage.enMemoria(), true);
  assert.deepEqual(sinStorage.cargar(), A.crearEstado());
  const g = sinStorage.guardar(estadoConEntradas());
  assert.equal(g.ok, false);
  assert.equal(g.enMemoria, true);
  assert.equal(sinStorage.enMemoria(), true);
  assert.equal(sinStorage.cargar().ejercicios['inf-n1-001'].estado, 'resuelto');
  assert.ok(sinStorage.aviso.length > 0);

  const lectorRoto = crearStorage({}, { leer: true });
  const almacenL = A.crearAlmacen({ ...OPCIONES, storage: lectorRoto });
  assert.deepEqual(almacenL.cargar(), A.crearEstado());
  assert.equal(almacenL.enMemoria(), true);
  assert.ok(almacenL.aviso.includes('No se pudo leer'));

  const escritorRoto = crearStorage({}, { escribir: true });
  const almacenE = A.crearAlmacen({ ...OPCIONES, storage: escritorRoto });
  assert.deepEqual(almacenE.cargar(), A.crearEstado());
  const g2 = almacenE.guardar(estadoConEntradas());
  assert.equal(g2.ok, false);
  assert.equal(almacenE.enMemoria(), true);
  assert.ok(almacenE.aviso.includes('No se pudo guardar'));
  assert.equal(almacenE.cargar().ejercicios['inf-n1-001'].respuesta, '1');

  const r = almacenE.importar(JSON.stringify(A.crearEstado()));
  assert.equal(r.ok, true);
  assert.equal(r.guardado, false);
});

test('un avance guardado dañado se descarta con aviso y se puede sobrescribir', () => {
  const storage = crearStorage({ datherx_codice_v1: '{roto' });
  const almacen = A.crearAlmacen({ ...OPCIONES, storage });
  const estado = almacen.cargar();
  assert.deepEqual(estado, A.crearEstado());
  assert.ok(almacen.aviso.includes('dañado'));
  assert.equal(almacen.enMemoria(), false, 'el almacenamiento sigue disponible');

  almacen.guardar(estadoConEntradas());
  assert.equal(almacen.aviso, '');
  const almacen2 = A.crearAlmacen({ ...OPCIONES, storage });
  assert.equal(almacen2.cargar().ejercicios['inf-n1-001'].estado, 'resuelto');

  const storage2 = crearStorage({ datherx_codice_v1: JSON.stringify({ esquema: 'otro' }) });
  const almacen3 = A.crearAlmacen({ ...OPCIONES, storage: storage2 });
  almacen3.cargar();
  assert.ok(almacen3.aviso.includes('dañado'));
});

test('borrar limpia la clave, el aviso y el estado en memoria', () => {
  const storage = crearStorage({ datherx_codice_v1: '{roto' });
  const almacen = A.crearAlmacen({ ...OPCIONES, storage });
  almacen.cargar();
  assert.ok(almacen.aviso.length > 0);
  const limpio = almacen.borrar();
  assert.deepEqual(limpio, A.crearEstado());
  assert.equal(almacen.aviso, '');
  assert.equal(storage.datos.has('datherx_codice_v1'), false);
  assert.deepEqual(almacen.cargar(), A.crearEstado());

  const fallaBorrar = crearStorage({ datherx_codice_v1: JSON.stringify(estadoConEntradas()) }, { borrar: true });
  const almacenF = A.crearAlmacen({ ...OPCIONES, storage: fallaBorrar });
  almacenF.cargar();
  almacenF.borrar();
  assert.equal(almacenF.enMemoria(), true);
});
