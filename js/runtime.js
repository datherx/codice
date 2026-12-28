/*
 * DatherX Códice — puente con el iframe aislado de ejecución.
 * Licencia: GPL-3.0-or-later.
 *
 * Crea un iframe con sandbox="allow-scripts" que carga runner.html (CSP sin
 * red). El iframe ejecuta Brython dentro de un Web Worker y responde por
 * postMessage. El padre pone el tiempo límite: al vencer manda «detener»,
 * destruye el iframe y reporta tiempo agotado sin congelarse.
 */
(function (global) {
  'use strict';

  var C = global.Codice = global.Codice || {};
  var R = C.runtime = {};

  R.PROTOCOLO = C.PROTOCOLO || 1;
  R.LIMITE_MS = C.TIEMPO_LIMITE_MS || 5000;
  R.ESPERA_DETENCION_MS = 300;
  R.ESPERA_ARRANQUE_MS = 8000;

  function ahora() {
    return global.performance ? performance.now() : Date.now();
  }

  function resultadoError(mensaje, tipo) {
    return {
      ok: false,
      timeout: false,
      error: mensaje,
      tipo_error: tipo || 'entorno',
      pruebas: [],
      salida: ''
    };
  }

  R.crear = function (opciones) {
    var op = opciones || {};
    var doc = op.document || global.document;
    var ventana = op.ventana || global;
    var urlRunner = op.urlRunner || 'runner.html';
    var limiteMs = C.esEntero(op.limiteMs) && op.limiteMs >= 500 ? op.limiteMs : R.LIMITE_MS;
    var contenedor = op.contenedor || (doc && doc.body);
    var marco = null;
    var listo = false;
    var secuencia = 0;
    var tareaActual = null;
    var cola = [];
    var tEjecucion = null;
    var tArranque = null;
    var tDetencion = null;
    var destruido = false;

    function limpiarTimers() {
      if (tEjecucion) { clearTimeout(tEjecucion); tEjecucion = null; }
      if (tArranque) { clearTimeout(tArranque); tArranque = null; }
      if (tDetencion) { clearTimeout(tDetencion); tDetencion = null; }
    }

    function entregar(tarea, resultado) {
      if (!tarea || tarea.resuelta) return;
      tarea.resuelta = true;
      tarea.resolver(resultado);
    }

    function quitarMarco() {
      limpiarTimers();
      if (marco) {
        try { marco.remove(); } catch (e) { /* sin acción */ }
        marco = null;
      }
      listo = false;
    }

    function fallarActual(mensaje) {
      if (!tareaActual || tareaActual.resuelta) return;
      var tarea = tareaActual;
      tareaActual = null;
      quitarMarco();
      entregar(tarea, resultadoError(mensaje));
      siguiente();
    }

    function alMensaje(ev) {
      if (!marco || ev.source !== marco.contentWindow) return;
      var msg = ev.data;
      if (!msg || msg.protocolo !== R.PROTOCOLO) return;

      if (msg.tipo === 'listo') {
        listo = true;
        if (tArranque) { clearTimeout(tArranque); tArranque = null; }
        if (tareaActual && !tareaActual.enviada) enviarActual();
        return;
      }

      if (msg.tipo === 'resultado') {
        if (!tareaActual || !tareaActual.enviada || tareaActual.timeout || tareaActual.resuelta) return;
        if (msg.id !== tareaActual.id) return;
        var tarea = tareaActual;
        var datos = msg.datos && typeof msg.datos === 'object' ? msg.datos : resultadoError('Respuesta inválida del entorno aislado.');
        tareaActual = null;
        if (tEjecucion) { clearTimeout(tEjecucion); tEjecucion = null; }
        datos.timeout = false;
        datos.ms_padre = Math.round(ahora() - tarea.t0);
        if (C.esEntero(msg.ms_worker)) datos.ms_worker = msg.ms_worker;
        entregar(tarea, datos);
        siguiente();
        return;
      }

      if (msg.tipo === 'detenido') {
        if (tareaActual && tareaActual.timeout) finalizarTimeout();
      }
    }

    function finalizarTimeout() {
      if (!tareaActual || !tareaActual.timeout || tareaActual.resuelta) return;
      var tarea = tareaActual;
      tareaActual = null;
      quitarMarco();
      var ms = Math.round(ahora() - tarea.t0);
      var segundos = String(limiteMs / 1000).replace('.', ',');
      entregar(tarea, {
        ok: false,
        timeout: true,
        error: 'Tiempo de espera agotado (' + segundos + ' s): se detuvo la ejecución. Revisa si tienes un ciclo que nunca termina.',
        tipo_error: 'timeo',
        pruebas: [],
        salida: '',
        ms_padre: ms
      });
      siguiente();
    }

    function alVencer() {
      if (!tareaActual || tareaActual.resuelta || tareaActual.timeout) return;
      tareaActual.timeout = true;
      if (tEjecucion) { clearTimeout(tEjecucion); tEjecucion = null; }
      try {
        if (marco && marco.contentWindow) {
          marco.contentWindow.postMessage({ tipo: 'detener', protocolo: R.PROTOCOLO }, '*');
        }
      } catch (e) { /* sin acción */ }
      tDetencion = setTimeout(finalizarTimeout, R.ESPERA_DETENCION_MS);
    }

    function crearMarco() {
      if (marco) return;
      if (!doc || !doc.createElement) throw new Error('No hay documento para crear el marco aislado.');
      marco = doc.createElement('iframe');
      marco.id = 'marco-ejecucion';
      marco.setAttribute('sandbox', 'allow-scripts');
      marco.setAttribute('title', 'Entorno aislado de ejecución de código');
      marco.setAttribute('aria-hidden', 'true');
      marco.setAttribute('tabindex', '-1');
      marco.className = 'marco-aislado';
      marco.src = urlRunner;
      contenedor.appendChild(marco);
      listo = false;
      tArranque = setTimeout(function () {
        tArranque = null;
        if (!listo) {
          fallarActual('No se pudo iniciar el entorno aislado. Abre Códice por HTTP local con ./serve.sh.');
        }
      }, R.ESPERA_ARRANQUE_MS);
    }

    function enviarActual() {
      if (!tareaActual || !marco || !listo) return;
      var tarea = tareaActual;
      tarea.enviada = true;
      tarea.id = ++secuencia;
      tarea.t0 = ahora();
      try {
        marco.contentWindow.postMessage({
          tipo: 'ejecutar',
          protocolo: R.PROTOCOLO,
          id: tarea.id,
          codigo: tarea.codigo,
          pruebas: tarea.pruebas
        }, '*');
      } catch (e) {
        tarea.enviada = false;
        fallarActual('No se pudo enviar el código al entorno aislado.');
        return;
      }
      tEjecucion = setTimeout(alVencer, limiteMs);
    }

    function siguiente() {
      if (destruido || tareaActual) return;
      if (cola.length === 0) return;
      tareaActual = cola.shift();
      if (!marco) {
        crearMarco();
      } else if (listo) {
        enviarActual();
      }
    }

    if (ventana && ventana.addEventListener) ventana.addEventListener('message', alMensaje);

    var api = {
      limiteMs: limiteMs,
      ejecutar: function (solicitud) {
        var s = solicitud || {};
        var codigo = typeof s.codigo === 'string' ? s.codigo : '';
        var pruebas = Array.isArray(s.pruebas) ? s.pruebas.map(function (p) {
          return {
            nombre: String(p && p.nombre ? p.nombre : 'prueba'),
            codigo: String(p && p.codigo ? p.codigo : '')
          };
        }) : [];
        return new Promise(function (resolve) {
          if (destruido) {
            resolve(resultadoError('El entorno de ejecución ya fue cerrado.'));
            return;
          }
          if (codigo.length > 40000) {
            resolve(resultadoError('El código supera el máximo permitido.'));
            return;
          }
          cola.push({
            codigo: codigo,
            pruebas: pruebas,
            resolver: resolve,
            resuelta: false,
            enviada: false,
            timeout: false,
            t0: ahora(),
            id: null
          });
          siguiente();
        });
      },
      destruir: function () {
        destruido = true;
        cola.forEach(function (t) { entregar(t, resultadoError('Ejecución cancelada.')); });
        cola = [];
        var tarea = tareaActual;
        tareaActual = null;
        if (tarea) entregar(tarea, resultadoError('Ejecución cancelada.'));
        quitarMarco();
        if (ventana && ventana.removeEventListener) ventana.removeEventListener('message', alMensaje);
      },
      estado: function () {
        return {
          marco: !!marco,
          listo: listo,
          pendientes: cola.length + (tareaActual && !tareaActual.resuelta ? 1 : 0)
        };
      }
    };
    return api;
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
