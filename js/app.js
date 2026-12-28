/*
 * DatherX Códice — arranque, rutas, almacén y diálogos.
 * Licencia: GPL-3.0-or-later.
 */
(function (global) {
  'use strict';

  var C = global.Codice;
  var doc = global.document;

  var appEl = doc.getElementById('app');
  var anunciosEl = doc.getElementById('anuncios');
  var avisoEl = doc.getElementById('aviso-almacenamiento');

  var banco = C.banco.crear();

  function anunciar(texto) {
    if (!anunciosEl) return;
    anunciosEl.textContent = '';
    anunciosEl.textContent = String(texto || '');
  }

  if (!banco.ok) {
    appEl.appendChild(C.interfaz.crearErrorContenido(banco.errores));
    anunciar('No se pudo cargar el contenido.');
    return;
  }

  var opcionesAlmacen = {
    ids: banco.ids(),
    pistasDe: function (id) {
      var ej = banco.obtener(id);
      return ej ? ej.pistas.length : 0;
    }
  };

  var almacen = C.almacenamiento.crearAlmacen(opcionesAlmacen);
  var estado = almacen.cargar();

  function aplicarPreferencias() {
    var reducir = !!(estado && estado.preferencias && estado.preferencias.reducirMovimiento);
    doc.documentElement.setAttribute('data-reducir-movimiento', reducir ? 'si' : 'no');
  }

  function aplicarAvisoAlmacen() {
    if (!avisoEl) return;
    var texto = almacen.aviso || '';
    if (!texto && almacen.enMemoria()) {
      texto = 'El avance no se puede guardar en este navegador; vivirá solo en esta pestaña hasta que exportes un respaldo.';
    }
    if (texto) {
      avisoEl.textContent = texto;
      avisoEl.hidden = false;
    } else {
      avisoEl.textContent = '';
      avisoEl.hidden = true;
    }
  }

  function guardarEstado() {
    var r = almacen.guardar(estado);
    aplicarAvisoAlmacen();
    return r;
  }

  function obtenerEntrada(id) {
    return C.tiene(estado.ejercicios, id) ? estado.ejercicios[id] : null;
  }

  function normalizarEntrada(ejercicio, entrada) {
    var pistas = parseInt(entrada.pistas, 10);
    if (!isFinite(pistas) || pistas < 0) pistas = 0;
    if (pistas > ejercicio.pistas.length) pistas = ejercicio.pistas.length;
    var respuesta = entrada.respuesta == null ? '' : String(entrada.respuesta);
    if (respuesta.length > C.almacenamiento.MAX_RESPUESTA) {
      respuesta = respuesta.slice(0, C.almacenamiento.MAX_RESPUESTA);
    }
    return {
      estado: entrada.estado === 'resuelto' ? 'resuelto' : 'en_progreso',
      respuesta: respuesta,
      pistas: pistas
    };
  }

  function guardarEntrada(id, entrada) {
    var ejercicio = banco.obtener(id);
    if (!ejercicio) return;
    estado.ejercicios[id] = normalizarEntrada(ejercicio, entrada);
    guardarEstado();
  }

  function borrarEntrada(id) {
    if (C.tiene(estado.ejercicios, id)) {
      delete estado.ejercicios[id];
      guardarEstado();
    }
  }

  function borrarTodo() {
    estado = almacen.borrar();
    aplicarPreferencias();
    aplicarAvisoAlmacen();
    anunciar('Avance borrado.');
  }

  function cambiarPreferencia(valor) {
    estado.preferencias.reducirMovimiento = !!valor;
    aplicarPreferencias();
    guardarEstado();
    anunciar(valor ? 'Animaciones reducidas.' : 'Animaciones normales.');
  }

  function importarTexto(texto) {
    var r = almacen.importar(texto);
    if (r.ok) {
      estado = r.estado;
      aplicarPreferencias();
      aplicarAvisoAlmacen();
    }
    return r;
  }

  function dosDigitos(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function fechaHoy() {
    var d = new Date();
    return d.getFullYear() + '-' + dosDigitos(d.getMonth() + 1) + '-' + dosDigitos(d.getDate());
  }

  function exportar() {
    var texto = almacen.exportar(estado);
    var blob = new Blob([texto], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var enlace = doc.createElement('a');
    enlace.href = url;
    enlace.download = 'codice-respaldo-' + fechaHoy() + '.json';
    enlace.className = 'enlace-descarga';
    enlace.setAttribute('aria-hidden', 'true');
    enlace.tabIndex = -1;
    doc.body.appendChild(enlace);
    enlace.click();
    doc.body.removeChild(enlace);
    global.setTimeout(function () {
      try { URL.revokeObjectURL(url); } catch (e) { /* sin acción */ }
    }, 2000);
    anunciar('Respaldo exportado.');
    return texto;
  }

  function confirmar(titulo, mensaje, etiquetaAceptar) {
    return new Promise(function (resolve) {
      var dialogo = doc.createElement('dialog');
      dialogo.id = 'dialogo-confirmar';
      dialogo.className = 'dialogo';
      dialogo.setAttribute('aria-labelledby', 'dialogo-titulo');
      dialogo.setAttribute('aria-describedby', 'dialogo-mensaje');

      var h2 = doc.createElement('h2');
      h2.id = 'dialogo-titulo';
      h2.textContent = titulo;

      var p = doc.createElement('p');
      p.id = 'dialogo-mensaje';
      p.textContent = mensaje;

      var acciones = doc.createElement('div');
      acciones.className = 'dialogo-acciones';

      var cancelar = doc.createElement('button');
      cancelar.type = 'button';
      cancelar.id = 'dialogo-confirmar-cancelar';
      cancelar.className = 'btn btn-secundario';
      cancelar.textContent = 'Cancelar';

      var aceptar = doc.createElement('button');
      aceptar.type = 'button';
      aceptar.id = 'dialogo-confirmar-aceptar';
      aceptar.className = 'btn btn-peligro';
      aceptar.textContent = etiquetaAceptar || 'Confirmar';

      var respuesta = false;
      var finalizado = false;

      function finalizar() {
        if (finalizado) return;
        finalizado = true;
        if (dialogo.parentNode) dialogo.parentNode.removeChild(dialogo);
        resolve(respuesta);
      }

      function cerrar(valor) {
        respuesta = valor;
        if (dialogo.open) {
          dialogo.close();
        } else {
          finalizar();
        }
      }

      cancelar.addEventListener('click', function () { cerrar(false); });
      aceptar.addEventListener('click', function () { cerrar(true); });
      dialogo.addEventListener('cancel', function () { respuesta = false; });
      dialogo.addEventListener('close', finalizar);

      acciones.appendChild(cancelar);
      acciones.appendChild(aceptar);
      dialogo.appendChild(h2);
      dialogo.appendChild(p);
      dialogo.appendChild(acciones);
      doc.body.appendChild(dialogo);
      dialogo.showModal();
      try { cancelar.focus(); } catch (e) { /* sin acción */ }
    });
  }

  var runtime = null;

  function obtenerRuntime() {
    if (!runtime) {
      runtime = C.runtime.crear({
        document: doc,
        urlRunner: 'runner.html',
        contenedor: doc.body
      });
    }
    return runtime;
  }

  function ejecutar(solicitud) {
    return obtenerRuntime().ejecutar(solicitud);
  }

  var ctx = {
    banco: banco,
    get estado() { return estado; },
    obtenerEntrada: obtenerEntrada,
    guardarEntrada: guardarEntrada,
    borrarEntrada: borrarEntrada,
    borrarTodo: borrarTodo,
    cambiarPreferencia: cambiarPreferencia,
    importarTexto: importarTexto,
    exportar: exportar,
    confirmar: confirmar,
    ejecutar: ejecutar,
    anunciar: anunciar,
    recargarVista: function () { render(); }
  };

  function rutaActual() {
    var h = global.location.hash || '';
    if (h === '' || h === '#' || h === '#/') return { vista: 'inicio' };
    var m = /^#\/ejercicio\/([a-z0-9-]+)$/.exec(h);
    if (m) return { vista: 'ejercicio', id: m[1] };
    return { vista: 'no-encontrada' };
  }

  function render() {
    var ruta = rutaActual();
    var nodo;
    var vistaBody = ruta.vista;
    var tituloPagina = banco.modulo.titulo + ' · ' + banco.modulo.subtitulo + ' — DatherX Códice';

    if (ruta.vista === 'inicio') {
      nodo = C.interfaz.crearInicio(ctx);
    } else if (ruta.vista === 'ejercicio') {
      var ej = banco.obtener(ruta.id);
      if (ej) {
        nodo = C.interfaz.crearEjercicio(ctx, ej);
        tituloPagina = ej.titulo + ' · ' + ej.id + ' — DatherX Códice';
      } else {
        nodo = C.interfaz.crearNoEncontrado();
        tituloPagina = 'Ejercicio no encontrado — DatherX Códice';
        vistaBody = 'no-encontrada';
      }
    } else {
      nodo = C.interfaz.crearNoEncontrado();
      tituloPagina = 'Página no encontrada — DatherX Códice';
    }

    while (appEl.firstChild) appEl.removeChild(appEl.firstChild);
    appEl.appendChild(nodo);
    doc.title = tituloPagina;
    doc.body.setAttribute('data-vista', vistaBody);
    aplicarPreferencias();
    aplicarAvisoAlmacen();
  }

  global.addEventListener('hashchange', function () {
    render();
    try { global.scrollTo(0, 0); } catch (e) { /* sin acción */ }
  });

  global.addEventListener('pagehide', function () {
    if (runtime) {
      runtime.destruir();
      runtime = null;
    }
  });

  var salto = doc.querySelector('.salto');
  if (salto) {
    salto.addEventListener('click', function (ev) {
      ev.preventDefault();
      var main = doc.getElementById('contenido');
      if (main) {
        main.focus();
        try { main.scrollIntoView({ block: 'start' }); } catch (e) { /* sin acción */ }
      }
    });
  }

  aplicarPreferencias();
  render();
  aplicarAvisoAlmacen();
})(typeof globalThis !== 'undefined' ? globalThis : this);
