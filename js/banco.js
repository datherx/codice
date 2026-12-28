/*
 * DatherX Códice — banco de módulos y ejercicios.
 * Licencia: GPL-3.0-or-later.
 *
 * Valida el contenido estático (sin fetch) y ofrece consultas para la
 * interfaz: ejercicios, fichas agrupadas, siguiente ejercicio y validación.
 */
(function (global) {
  'use strict';

  var C = global.Codice = global.Codice || {};
  var B = C.banco = {};

  B.MAX_PISTAS = 5;
  B.MAX_PRUEBAS = 12;
  B.MAX_SALIDA_PRUEBA = 5000;

  var CAMPOS_MODULO = ['id', 'disciplina', 'titulo', 'subtitulo', 'descripcion', 'nivel', 'fichas', 'ejercicios'];
  var CAMPOS_COMUNES = ['id', 'disciplina', 'nivel', 'ficha', 'titulo', 'tipo', 'enunciado', 'pistas'];
  var CAMPOS_CODIGO = CAMPOS_COMUNES.concat(['runtime', 'inicio', 'pruebas']);
  var CAMPOS_OPCION = CAMPOS_COMUNES.concat(['opciones', 'correcta']);
  var CAMPOS_CORTA = CAMPOS_COMUNES.concat(['respuestas_aceptadas']);
  var RE_ID = /^[a-z][a-z0-9]*-n[1-9]\d*-\d{3}$/;
  var RE_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

  function listarDesconocidos(obj, permitidos) {
    var extra = [];
    Object.keys(obj).forEach(function (k) {
      if (permitidos.indexOf(k) < 0) extra.push(k);
    });
    return extra;
  }

  function validarPistas(pistas, errores, ctx) {
    if (!Array.isArray(pistas) || pistas.length < 1 || pistas.length > B.MAX_PISTAS) {
      errores.push(ctx + ': «pistas» debe ser una lista de 1 a ' + B.MAX_PISTAS + ' textos.');
      return;
    }
    pistas.forEach(function (p, i) {
      if (!C.esTextoNoVacio(p) || p.length > 400) {
        errores.push(ctx + ': la pista ' + (i + 1) + ' debe ser texto no vacío de hasta 400 caracteres.');
      }
    });
  }

  B.validarEjercicio = function (ej, modulo, ids, errores, ctx) {
    ctx = ctx || 'ejercicio';
    if (!C.esObjetoSimple(ej)) {
      errores.push(ctx + ': debe ser un objeto.');
      return;
    }
    if (!C.esTextoNoVacio(ej.id) || !RE_ID.test(ej.id)) {
      errores.push(ctx + ': «id» debe tener la forma inf-n1-001.');
    } else {
      ctx = ej.id;
      if (ids[ej.id]) errores.push(ctx + ': id duplicado.');
      ids[ej.id] = true;
    }
    if (ej.disciplina !== modulo.disciplina) {
      errores.push(ctx + ': «disciplina» debe ser ' + modulo.disciplina + '.');
    }
    if (ej.nivel !== modulo.nivel) {
      errores.push(ctx + ': «nivel» debe ser ' + modulo.nivel + '.');
    }
    if (!C.esTextoNoVacio(ej.ficha) || !modulo.fichas.some(function (f) { return f.id === ej.ficha; })) {
      errores.push(ctx + ': «ficha» debe existir en las fichas del módulo.');
    }
    if (!C.esTextoNoVacio(ej.titulo) || ej.titulo.length > 120) {
      errores.push(ctx + ': «titulo» es obligatorio (máx. 120 caracteres).');
    }
    if (!C.esTextoNoVacio(ej.enunciado) || ej.enunciado.length > 3000) {
      errores.push(ctx + ': «enunciado» es obligatorio (máx. 3000 caracteres).');
    }
    validarPistas(ej.pistas, errores, ctx);

    var permitidos;
    if (ej.tipo === 'codigo') {
      permitidos = CAMPOS_CODIGO;
      if (ej.runtime !== 'python') errores.push(ctx + ': «runtime» debe ser python.');
      if (typeof ej.inicio !== 'string' || ej.inicio.length > C.MAX_CODIGO) {
        errores.push(ctx + ': «inicio» debe ser texto de hasta ' + C.MAX_CODIGO + ' caracteres.');
      }
      if (!Array.isArray(ej.pruebas) || ej.pruebas.length < 1 || ej.pruebas.length > B.MAX_PRUEBAS) {
        errores.push(ctx + ': «pruebas» debe tener entre 1 y ' + B.MAX_PRUEBAS + ' pruebas.');
      } else {
        ej.pruebas.forEach(function (p, i) {
          if (!C.esObjetoSimple(p)) {
            errores.push(ctx + ': la prueba ' + (i + 1) + ' debe ser un objeto.');
            return;
          }
          var extra = listarDesconocidos(p, ['nombre', 'codigo']);
          if (extra.length) errores.push(ctx + ': la prueba ' + (i + 1) + ' tiene campos no permitidos: ' + extra.join(', ') + '.');
          if (!C.esTextoNoVacio(p.nombre) || p.nombre.length > 120) {
            errores.push(ctx + ': la prueba ' + (i + 1) + ' necesita un «nombre» válido.');
          }
          if (!C.esTextoNoVacio(p.codigo) || p.codigo.length > B.MAX_SALIDA_PRUEBA) {
            errores.push(ctx + ': la prueba ' + (i + 1) + ' necesita «codigo» no vacío.');
          }
        });
      }
    } else if (ej.tipo === 'opcion_multiple') {
      permitidos = CAMPOS_OPCION;
      if (!Array.isArray(ej.opciones) || ej.opciones.length < 2 || ej.opciones.length > 6) {
        errores.push(ctx + ': «opciones» debe tener entre 2 y 6 textos.');
      } else {
        var vistas = {};
        ej.opciones.forEach(function (op, i) {
          if (!C.esTextoNoVacio(op) || op.length > 200) {
            errores.push(ctx + ': la opción ' + (i + 1) + ' debe ser texto no vacío.');
          } else if (vistas[op]) {
            errores.push(ctx + ': opción repetida «' + op + '».');
          } else {
            vistas[op] = true;
          }
        });
        if (!C.esEntero(ej.correcta) || ej.correcta < 0 || ej.correcta >= ej.opciones.length) {
          errores.push(ctx + ': «correcta» debe ser un índice válido de «opciones».');
        }
      }
    } else if (ej.tipo === 'respuesta_corta') {
      permitidos = CAMPOS_CORTA;
      if (!Array.isArray(ej.respuestas_aceptadas) || ej.respuestas_aceptadas.length < 1 || ej.respuestas_aceptadas.length > 20) {
        errores.push(ctx + ': «respuestas_aceptadas» debe tener entre 1 y 20 respuestas.');
      } else {
        var norm = {};
        ej.respuestas_aceptadas.forEach(function (r, i) {
          if (!C.esTextoNoVacio(r) || r.length > 200) {
            errores.push(ctx + ': la respuesta aceptada ' + (i + 1) + ' debe ser texto no vacío.');
            return;
          }
          var n = C.normalizarRespuestaCorta(r);
          if (!n) errores.push(ctx + ': la respuesta aceptada ' + (i + 1) + ' queda vacía al normalizar.');
          else if (norm[n]) errores.push(ctx + ': respuesta aceptada repetida tras normalizar: «' + r + '».');
          else norm[n] = true;
        });
      }
    } else {
      errores.push(ctx + ': «tipo» debe ser codigo, opcion_multiple o respuesta_corta.');
      return;
    }

    var extra = listarDesconocidos(ej, permitidos);
    if (extra.length) errores.push(ctx + ': campos no permitidos: ' + extra.join(', ') + '.');
  };

  B.validarModulo = function (modulo) {
    var errores = [];
    if (!C.esObjetoSimple(modulo)) {
      return { ok: false, errores: ['El módulo debe ser un objeto.'], modulo: null };
    }
    var extra = listarDesconocidos(modulo, CAMPOS_MODULO);
    if (extra.length) errores.push('módulo: campos no permitidos: ' + extra.join(', ') + '.');
    if (!C.esTextoNoVacio(modulo.id) || !RE_SLUG.test(modulo.id)) errores.push('módulo: «id» inválido.');
    if (!C.esTextoNoVacio(modulo.disciplina) || !RE_SLUG.test(modulo.disciplina)) errores.push('módulo: «disciplina» inválida.');
    ['titulo', 'subtitulo', 'descripcion'].forEach(function (k) {
      if (!C.esTextoNoVacio(modulo[k]) || modulo[k].length > 1000) errores.push('módulo: «' + k + '» es obligatorio.');
    });
    if (!C.esEntero(modulo.nivel) || modulo.nivel < 1) errores.push('módulo: «nivel» debe ser un entero positivo.');

    if (!Array.isArray(modulo.fichas) || modulo.fichas.length < 1) {
      errores.push('módulo: «fichas» debe ser una lista no vacía.');
    } else {
      var fichasVistas = {};
      modulo.fichas.forEach(function (f, i) {
        if (!C.esObjetoSimple(f)) {
          errores.push('módulo: la ficha ' + (i + 1) + ' debe ser un objeto.');
          return;
        }
        var ex = listarDesconocidos(f, ['id', 'titulo']);
        if (ex.length) errores.push('módulo: ficha ' + (i + 1) + ' con campos no permitidos.');
        if (!C.esTextoNoVacio(f.id) || !RE_SLUG.test(f.id)) errores.push('módulo: ficha ' + (i + 1) + ' con id inválido.');
        else if (fichasVistas[f.id]) errores.push('módulo: ficha duplicada ' + f.id + '.');
        else fichasVistas[f.id] = true;
        if (!C.esTextoNoVacio(f.titulo) || f.titulo.length > 120) errores.push('módulo: ficha ' + (i + 1) + ' sin título.');
      });
    }

    if (!Array.isArray(modulo.ejercicios) || modulo.ejercicios.length < 1) {
      errores.push('módulo: «ejercicios» debe ser una lista no vacía.');
    } else if (Array.isArray(modulo.fichas)) {
      var ids = Object.create(null);
      modulo.ejercicios.forEach(function (ej, i) {
        B.validarEjercicio(ej, modulo, ids, errores, 'ejercicio ' + (i + 1));
      });
    }
    return { ok: errores.length === 0, errores: errores, modulo: modulo };
  };

  /**
   * Construye el banco a partir de los módulos registrados.
   * Nunca lanza por contenido inválido: devuelve ok=false y errores.
   */
  B.construir = function (modulos) {
    var errores = [];
    var listaModulos = Array.isArray(modulos) ? modulos : [];
    if (listaModulos.length === 0) errores.push('No hay módulos de contenido registrados.');
    var idsGlobal = Object.create(null);
    var ejercicios = [];
    listaModulos.forEach(function (mod, i) {
      var r = B.validarModulo(mod);
      if (!r.ok) {
        r.errores.forEach(function (e) { errores.push('módulo ' + (i + 1) + ': ' + e); });
      }
      if (C.esObjetoSimple(mod) && Array.isArray(mod.ejercicios)) {
        mod.ejercicios.forEach(function (ej) {
          if (C.esObjetoSimple(ej) && typeof ej.id === 'string') {
            if (idsGlobal[ej.id]) errores.push('id duplicado entre módulos: ' + ej.id);
            else idsGlobal[ej.id] = true;
          }
        });
      }
    });
    if (errores.length) {
      return { ok: false, errores: errores, modulos: listaModulos, modulo: listaModulos[0] || null, ejercicios: [], porId: Object.create(null) };
    }
    listaModulos.forEach(function (mod) {
      mod.ejercicios.forEach(function (ej) { ejercicios.push(ej); });
    });
    var porId = Object.create(null);
    ejercicios.forEach(function (ej) { porId[ej.id] = ej; });
    var modulo = listaModulos[0];

    var banco = {
      ok: true,
      errores: [],
      modulos: listaModulos,
      modulo: modulo,
      ejercicios: ejercicios,
      porId: porId,
      total: function () { return ejercicios.length; },
      ids: function () { return ejercicios.map(function (e) { return e.id; }); },
      listar: function () { return ejercicios.slice(); },
      obtener: function (id) { return porId[id] || null; },
      siguiente: function (id) {
        for (var i = 0; i < ejercicios.length; i++) {
          if (ejercicios[i].id === id) return ejercicios[i + 1] || null;
        }
        return null;
      },
      posicion: function (id) {
        for (var i = 0; i < ejercicios.length; i++) {
          if (ejercicios[i].id === id) return i + 1;
        }
        return 0;
      },
      tituloFicha: function (fichaId) {
        var f = modulo.fichas.filter(function (x) { return x.id === fichaId; })[0];
        return f ? f.titulo : fichaId;
      },
      grupos: function () {
        return modulo.fichas.map(function (f) {
          return {
            ficha: f,
            ejercicios: ejercicios.filter(function (ej) { return ej.ficha === f.id; })
          };
        }).filter(function (g) { return g.ejercicios.length > 0; });
      },
      resumen: function (estado) {
        var cuenta = { total: ejercicios.length, resueltos: 0, en_progreso: 0, con_pistas: 0, sin_empezar: 0 };
        var guardados = (estado && estado.ejercicios) || {};
        ejercicios.forEach(function (ej) {
          var vis = C.estadoVisual(C.tiene(guardados, ej.id) ? guardados[ej.id] : null);
          if (vis.clave === 'resuelto') cuenta.resueltos++;
          else if (vis.clave === 'sin_empezar') cuenta.sin_empezar++;
          else if (vis.clave === 'con_pistas') cuenta.con_pistas++;
          else cuenta.en_progreso++;
        });
        return cuenta;
      }
    };
    return banco;
  };

  /** Azúcar para la app: construir desde lo registrado por el contenido. */
  B.crear = function (modulos) {
    return B.construir(modulos || C.modulosRegistrados);
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
