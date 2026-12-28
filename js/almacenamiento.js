/*
 * DatherX Códice — almacenamiento local, exportación e importación.
 * Licencia: GPL-3.0-or-later.
 *
 * Clave única `datherx_codice_v1`. Sin red, sin cookies, sin datos personales.
 * Si localStorage no está disponible o está lleno, el avance vive en memoria
 * durante la pestaña y se avisa en la interfaz.
 */
(function (global) {
  'use strict';

  var C = global.Codice = global.Codice || {};
  var A = C.almacenamiento = {};

  A.VERSION = 1;
  A.ESQUEMA = C.ESQUEMA;
  A.CLAVE = C.CLAVE_ALMACEN || 'datherx_codice_v1';
  A.MAX_BYTES = 100 * 1024;
  A.MAX_RESPUESTA = 20000;
  A.MAX_ENTRADAS = 200;

  var CLAVES_RAIZ = ['esquema', 'version', 'preferencias', 'ejercicios'];

  function desconocidos(obj, permitidas) {
    return Object.keys(obj).filter(function (k) { return permitidas.indexOf(k) < 0; });
  }

  function faltantes(obj, requeridas) {
    return requeridas.filter(function (k) { return !C.tiene(obj, k); });
  }

  function opcionesNormalizadas(opciones) {
    var op = opciones || {};
    var ids = Array.isArray(op.ids) ? op.ids.slice() : [];
    var mapa = Object.create(null);
    ids.forEach(function (id) { mapa[id] = true; });
    return {
      ids: ids.slice(),
      mapa: mapa,
      pistasDe: typeof op.pistasDe === 'function' ? op.pistasDe : function () { return 0; }
    };
  }

  A.crearEstado = function () {
    return {
      esquema: A.ESQUEMA,
      version: A.VERSION,
      preferencias: { reducirMovimiento: false },
      ejercicios: {}
    };
  };

  /**
   * Valida un objeto de estado importado. Devuelve { ok, estado, errores }.
   * Rechaza campos faltantes, desconocidos, tipos incorrectos y datos no
   * esperados; nunca lanza excepciones.
   */
  A.validar = function (datos, opciones) {
    var errores = [];
    var limpio = A.crearEstado();
    var op = opcionesNormalizadas(opciones);

    if (!C.esObjetoSimple(datos)) {
      return { ok: false, estado: limpio, errores: ['Los datos deben ser un objeto JSON.'] };
    }

    var faltan = faltantes(datos, CLAVES_RAIZ);
    if (faltan.length) errores.push('Faltan campos obligatorios: ' + faltan.join(', ') + '.');
    var sobran = desconocidos(datos, CLAVES_RAIZ);
    if (sobran.length) errores.push('Campos no permitidos: ' + sobran.join(', ') + '.');

    if (datos.esquema !== A.ESQUEMA) {
      errores.push('El campo «esquema» debe ser «' + A.ESQUEMA + '».');
    }
    if (datos.version !== A.VERSION) {
      errores.push('La versión de los datos debe ser ' + A.VERSION + '.');
    }

    if (!C.esObjetoSimple(datos.preferencias)) {
      errores.push('«preferencias» debe ser un objeto.');
    } else {
      var prefFaltan = faltantes(datos.preferencias, ['reducirMovimiento']);
      if (prefFaltan.length) errores.push('«preferencias» incompleto: faltan ' + prefFaltan.join(', ') + '.');
      var prefSobran = desconocidos(datos.preferencias, ['reducirMovimiento']);
      if (prefSobran.length) errores.push('«preferencias» tiene campos no permitidos: ' + prefSobran.join(', ') + '.');
      if (C.tiene(datos.preferencias, 'reducirMovimiento')) {
        if (typeof datos.preferencias.reducirMovimiento === 'boolean') {
          limpio.preferencias.reducirMovimiento = datos.preferencias.reducirMovimiento;
        } else {
          errores.push('«preferencias.reducirMovimiento» debe ser booleano.');
        }
      }
    }

    if (!C.esObjetoSimple(datos.ejercicios)) {
      errores.push('«ejercicios» debe ser un objeto.');
    } else {
      var claves = Object.keys(datos.ejercicios);
      if (claves.length > A.MAX_ENTRADAS) {
        errores.push('«ejercicios» tiene demasiadas entradas.');
      }
      claves.forEach(function (id) {
        var entrada = datos.ejercicios[id];
        if (!op.mapa[id]) {
          errores.push('Ejercicio desconocido: «' + id + '».');
          return;
        }
        if (!C.esObjetoSimple(entrada)) {
          errores.push('La entrada de ' + id + ' debe ser un objeto.');
          return;
        }
        var req = ['estado', 'respuesta', 'pistas'];
        var f = faltantes(entrada, req);
        if (f.length) errores.push(id + ': faltan campos ' + f.join(', ') + '.');
        var s = desconocidos(entrada, req);
        if (s.length) errores.push(id + ': campos no permitidos ' + s.join(', ') + '.');
        var estadoOk = entrada.estado === 'en_progreso' || entrada.estado === 'resuelto';
        if (!estadoOk) errores.push(id + ': «estado» debe ser en_progreso o resuelto.');
        if (typeof entrada.respuesta !== 'string') {
          errores.push(id + ': «respuesta» debe ser texto.');
        } else if (entrada.respuesta.length > A.MAX_RESPUESTA) {
          errores.push(id + ': la respuesta supera el máximo permitido.');
        }
        var maxPistas = op.pistasDe(id);
        if (!C.esEntero(entrada.pistas) || entrada.pistas < 0 || entrada.pistas > maxPistas) {
          errores.push(id + ': «pistas» debe ser un entero entre 0 y ' + maxPistas + '.');
        }
        if (estadoOk && typeof entrada.respuesta === 'string' && entrada.respuesta.length <= A.MAX_RESPUESTA &&
            C.esEntero(entrada.pistas) && entrada.pistas >= 0 && entrada.pistas <= maxPistas) {
          limpio.ejercicios[id] = {
            estado: entrada.estado,
            respuesta: entrada.respuesta,
            pistas: entrada.pistas
          };
        }
      });
    }

    return { ok: errores.length === 0, estado: limpio, errores: errores };
  };

  A.exportar = function (estado) {
    return JSON.stringify(estado, null, 2) + '\n';
  };

  /** Parsea y valida texto JSON de un respaldo. */
  A.importarTexto = function (texto, opciones) {
    if (typeof texto !== 'string') {
      return { ok: false, estado: A.crearEstado(), errores: ['El respaldo debe ser texto JSON.'] };
    }
    var bytes = texto.length;
    if (typeof global.TextEncoder === 'function') {
      try { bytes = new global.TextEncoder().encode(texto).length; } catch (e) { bytes = texto.length; }
    }
    if (bytes > A.MAX_BYTES) {
      return {
        ok: false,
        estado: A.crearEstado(),
        errores: ['El archivo supera el tamaño máximo de ' + Math.round(A.MAX_BYTES / 1024) + ' KB.']
      };
    }
    if (!texto.trim()) {
      return { ok: false, estado: A.crearEstado(), errores: ['El archivo está vacío.'] };
    }
    var datos;
    try {
      datos = JSON.parse(texto);
    } catch (e) {
      return { ok: false, estado: A.crearEstado(), errores: ['El archivo no es JSON válido.'] };
    }
    return A.validar(datos, opciones);
  };

  /**
   * Almacén de la app. `opciones`: { storage, ids, pistasDe, clave }.
   * Si no se pasa `storage`, usa localStorage con acceso protegido.
   */
  A.crearAlmacen = function (opciones) {
    var op = opciones || {};
    var opVal = opcionesNormalizadas(op);
    var clave = typeof op.clave === 'string' && op.clave ? op.clave : A.CLAVE;
    var storage = op.storage;
    if (storage === undefined) {
      try {
        storage = global.localStorage || null;
      } catch (e) {
        storage = null;
      }
    }
    var memoria = null;
    var soloMemoria = !storage;
    var aviso = '';
    var disponible = !!storage;

    function marcarMemoria() {
      soloMemoria = true;
      disponible = false;
    }

    var almacen = {
      clave: clave,
      get aviso() { return aviso; },
      enMemoria: function () { return soloMemoria || !disponible; },
      cargar: function () {
        if (memoria !== null) return memoria;
        aviso = '';
        if (!disponible) {
          memoria = A.crearEstado();
          return memoria;
        }
        var crudo = null;
        try {
          crudo = storage.getItem(clave);
        } catch (e) {
          marcarMemoria();
          memoria = A.crearEstado();
          aviso = 'No se pudo leer el almacenamiento local; el avance vivirá solo en esta pestaña.';
          return memoria;
        }
        if (crudo === null || crudo === undefined) {
          memoria = A.crearEstado();
          return memoria;
        }
        var r = A.importarTexto(String(crudo), opVal);
        if (!r.ok) {
          aviso = 'El avance guardado estaba dañado y se inició uno nuevo: ' + r.errores[0];
          memoria = A.crearEstado();
          return memoria;
        }
        memoria = r.estado;
        return memoria;
      },
      guardar: function (estado) {
        memoria = estado;
        if (!disponible) {
          marcarMemoria();
          aviso = 'No se pudo guardar en el navegador; el avance vivirá solo en esta pestaña hasta que exportes un respaldo.';
          return { ok: false, enMemoria: true, error: 'El almacenamiento local no está disponible.' };
        }
        try {
          storage.setItem(clave, JSON.stringify(estado));
          soloMemoria = false;
          aviso = '';
          return { ok: true, enMemoria: false };
        } catch (e) {
          marcarMemoria();
          aviso = 'No se pudo guardar en el navegador; el avance vivirá solo en esta pestaña hasta que exportes un respaldo.';
          return { ok: false, enMemoria: true, error: 'No se pudo guardar en el navegador.' };
        }
      },
      borrar: function () {
        memoria = A.crearEstado();
        aviso = '';
        if (disponible) {
          try {
            storage.removeItem(clave);
          } catch (e) {
            marcarMemoria();
          }
        }
        return memoria;
      },
      exportar: function (estado) {
        return A.exportar(estado);
      },
      importar: function (texto) {
        var r = A.importarTexto(texto, opVal);
        if (!r.ok) return r;
        memoria = r.estado;
        var g = almacen.guardar(r.estado);
        return { ok: true, estado: r.estado, errores: [], guardado: g.ok };
      }
    };
    return almacen;
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
