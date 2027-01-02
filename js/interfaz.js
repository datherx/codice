/*
 * DatherX Códice — interfaz: inicio, ejercicio, editor, pistas y resultados.
 * Licencia: GPL-3.0-or-later.
 *
 * Construye todo con createElement/textContent: nunca inserta contenido del
 * usuario como HTML.
 */
(function (global) {
  'use strict';

  var C = global.Codice = global.Codice || {};
  var I = C.interfaz = {};

  function crear(etiqueta, opciones, hijos) {
    var e = document.createElement(etiqueta);
    opciones = opciones || {};
    Object.keys(opciones).forEach(function (k) {
      var v = opciones[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'texto') e.textContent = String(v);
      else if (k === 'clase') e.className = String(v);
      else if (k === 'htmlFor') e.htmlFor = String(v);
      else if (k === 'datos') {
        Object.keys(v).forEach(function (d) { e.dataset[d] = String(v[d]); });
      } else if (k === 'on') {
        Object.keys(v).forEach(function (ev) { e.addEventListener(ev, v[ev]); });
      } else if (k === 'hidden' || k === 'disabled' || k === 'checked' || k === 'selected' || k === 'readOnly') {
        e[k] = !!v;
      } else if (k === 'value') {
        e.value = String(v);
      } else {
        e.setAttribute(k, v === true ? '' : String(v));
      }
    });
    if (hijos !== undefined && hijos !== null) {
      (Array.isArray(hijos) ? hijos : [hijos]).forEach(function (h) {
        if (h === null || h === undefined || h === false) return;
        e.appendChild(typeof h === 'object' ? h : document.createTextNode(String(h)));
      });
    }
    return e;
  }

  function limpiar(nodo) {
    while (nodo.firstChild) nodo.removeChild(nodo.firstChild);
  }

  function plural(n, singular, pluralTxt) {
    return n === 1 ? singular : pluralTxt;
  }

  function etiquetaTipo(tipo) {
    return C.TIPOS[tipo] || tipo;
  }

  // -------------------------------------------------------------------------
  // Inicio
  // -------------------------------------------------------------------------

  I.crearInicio = function (ctx) {
    var banco = ctx.banco;
    var estado = ctx.estado;
    var resumen = banco.resumen(estado);
    var total = resumen.total;
    var grupos = banco.grupos();
    var nCodigo = banco.ejercicios.filter(function (e) { return e.tipo === 'codigo'; }).length;
    var nConcepto = total - nCodigo;

    var seccion = crear('section', { id: 'vista-inicio', clase: 'vista', 'aria-labelledby': 'titulo-inicio' });

    // Hero
    var hero = crear('div', { clase: 'hero' }, [
      crear('p', { clase: 'kicker', texto: 'CÓDICE · INFORMÁTICA · NIVEL 1' }),
      crear('h1', { id: 'titulo-inicio', texto: 'Practica Informática, un ejercicio a la vez.' }),
      crear('p', { clase: 'entrada', texto: banco.modulo.descripcion }),
      crear('ul', { clase: 'hero-meta', 'aria-label': 'Contenido del módulo' }, [
        crear('li', { texto: nCodigo + ' ' + plural(nCodigo, 'ejercicio', 'ejercicios') + ' de código Python' }),
        crear('li', { texto: nConcepto + ' ' + plural(nConcepto, 'ejercicio', 'ejercicios') + ' de concepto' }),
        crear('li', { texto: grupos.length + ' ' + plural(grupos.length, 'ficha', 'fichas') + ' de Academia' })
      ])
    ]);
    seccion.appendChild(hero);

    // Progreso
    var barra = crear('progress', {
      id: 'progreso-barra',
      clase: 'barra-progreso',
      max: String(total),
      value: String(resumen.resueltos),
      'aria-label': 'Ejercicios resueltos de ' + total
    });

    var detalle = resumen.resueltos + ' de ' + total + ' resueltos · ' +
      resumen.en_progreso + ' en progreso · ' + resumen.con_pistas + ' con pistas · ' +
      resumen.sin_empezar + ' sin empezar';

    var panelProgreso = crear('section', { clase: 'panel panel-progreso', 'aria-labelledby': 'titulo-progreso' }, [
      crear('div', { clase: 'progreso-cabecera' }, [
        crear('div', {}, [
          crear('h2', { id: 'titulo-progreso', texto: 'Tu avance' }),
          crear('p', { id: 'progreso-detalle', clase: 'nota', texto: detalle })
        ]),
        crear('p', { clase: 'progreso-numero' }, [
          crear('strong', { id: 'progreso-texto', texto: resumen.resueltos + ' / ' + total }),
          crear('span', { texto: ' resueltos' })
        ])
      ]),
      barra,
      crear('p', { clase: 'nota', texto: 'Todo se guarda solo en este navegador (localStorage). Sin cuentas, sin peticiones de red y sin cookies.' })
    ]);
    seccion.appendChild(panelProgreso);

    // Ejercicios agrupados por ficha
    var gruposNodo = crear('div', { id: 'lista-ejercicios', clase: 'grupos' });
    grupos.forEach(function (grupo) {
      var tarjetas = crear('div', { clase: 'rejilla-ejercicios' });
      grupo.ejercicios.forEach(function (ej) {
        var entrada = C.tiene(estado.ejercicios, ej.id) ? estado.ejercicios[ej.id] : null;
        var vis = C.estadoVisual(entrada);
        var contenido = [
          crear('span', { clase: 'tarjeta-fila' }, [
            crear('span', { clase: 'tarjeta-id', texto: ej.id }),
            crear('span', { clase: 'chip chip-' + vis.clave, texto: vis.etiqueta })
          ]),
          crear('span', { clase: 'tarjeta-titulo', texto: ej.titulo }),
          crear('span', { clase: 'tarjeta-pie' }, [
            crear('span', { clase: 'tarjeta-tipo', texto: etiquetaTipo(ej.tipo) }),
            entrada && entrada.pistas > 0
              ? crear('span', { clase: 'tarjeta-pistas', texto: entrada.pistas + ' ' + plural(entrada.pistas, 'pista usada', 'pistas usadas') })
              : null
          ])
        ];
        var tarjeta = crear('a', {
          clase: 'tarjeta-ejercicio estado-' + vis.clave,
          href: '#/ejercicio/' + ej.id,
          'data-id': ej.id,
          'aria-label': ej.titulo + ' (' + ej.id + '), ' + vis.etiqueta
        }, contenido);
        tarjetas.appendChild(tarjeta);
      });
      var grupoNodo = crear('section', { clase: 'grupo', 'aria-labelledby': 'grupo-' + grupo.ficha.id }, [
        crear('div', { clase: 'grupo-cabecera' }, [
          crear('h3', { id: 'grupo-' + grupo.ficha.id, texto: grupo.ficha.titulo }),
          crear('span', { clase: 'grupo-cuenta', texto: grupo.ejercicios.length + ' ' + plural(grupo.ejercicios.length, 'ejercicio', 'ejercicios') })
        ]),
        tarjetas
      ]);
      gruposNodo.appendChild(grupoNodo);
    });

    seccion.appendChild(crear('section', { clase: 'seccion-ejercicios', 'aria-labelledby': 'titulo-ejercicios' }, [
      crear('div', { clase: 'seccion-cabecera' }, [
        crear('h2', { id: 'titulo-ejercicios', texto: 'Ejercicios por ficha' }),
        crear('p', { clase: 'nota', texto: 'Elige uno para practicar. Puedes repetirlo las veces que quieras.' })
      ]),
      gruposNodo
    ]));

    // Datos y respaldo
    var mensajeDatos = crear('p', { id: 'mensaje-datos', clase: 'mensaje', role: 'status', 'aria-live': 'polite' });
    var inputArchivo = crear('input', {
      id: 'archivo-importar',
      type: 'file',
      accept: 'application/json,.json',
      hidden: true,
      'aria-label': 'Elegir archivo de respaldo JSON para importar'
    });
    inputArchivo.addEventListener('change', function () {
      var archivo = inputArchivo.files && inputArchivo.files[0];
      if (!archivo) return;
      if (archivo.size > C.almacenamiento.MAX_BYTES) {
        mensajeDatos.textContent = 'No se pudo importar: el archivo supera el tamaño máximo de ' + Math.round(C.almacenamiento.MAX_BYTES / 1024) + ' KB.';
        mensajeDatos.className = 'mensaje error';
        inputArchivo.value = '';
        return;
      }
      var lector = new FileReader();
      lector.onload = function () {
        var r = ctx.importarTexto(String(lector.result || ''));
        inputArchivo.value = '';
        if (!r.ok) {
          mensajeDatos.textContent = 'No se pudo importar: ' + (r.errores[0] || 'archivo inválido.');
          mensajeDatos.className = 'mensaje error';
          ctx.anunciar('No se pudo importar el respaldo.');
          return;
        }
        var guardados = Object.keys(r.estado.ejercicios).length;
        ctx.recargarVista();
        var nuevo = document.getElementById('mensaje-datos');
        if (nuevo) {
          nuevo.textContent = 'Respaldo importado: ' + guardados + ' ' + plural(guardados, 'ejercicio guardado', 'ejercicios guardados') + '.';
          nuevo.className = 'mensaje exito';
        }
        ctx.anunciar('Respaldo importado.');
      };
      lector.onerror = function () {
        mensajeDatos.textContent = 'No se pudo leer el archivo.';
        mensajeDatos.className = 'mensaje error';
        inputArchivo.value = '';
      };
      lector.readAsText(archivo);
    });
    var botonImportar = crear('button', {
      id: 'btn-importar',
      clase: 'btn btn-secundario',
      type: 'button',
      texto: 'Importar respaldo',
      on: { click: function () { inputArchivo.click(); } }
    });

    var checkMovimiento = crear('input', { id: 'preferencia-movimiento', type: 'checkbox', checked: !!estado.preferencias.reducirMovimiento });
    checkMovimiento.addEventListener('change', function () {
      ctx.cambiarPreferencia(checkMovimiento.checked);
    });

    var panelDatos = crear('section', { clase: 'panel panel-datos', 'aria-labelledby': 'titulo-datos' }, [
      crear('h2', { id: 'titulo-datos', texto: 'Datos y respaldo' }),
      crear('p', { clase: 'nota', texto: 'Tu avance, tu código y las pistas vistas viven solo en este navegador. Exporta un respaldo JSON para llevarlo a otro equipo o guardarlo; importar reemplaza el avance actual.' }),
      crear('div', { clase: 'acciones-datos' }, [
        crear('button', { id: 'btn-exportar', clase: 'btn btn-primario', type: 'button', texto: 'Exportar respaldo', on: { click: function () { ctx.exportar(); } } }),
        inputArchivo,
        botonImportar,
        crear('button', { id: 'btn-borrar-todo', clase: 'btn btn-peligro', type: 'button', texto: 'Borrar todo el avance', on: {
          click: function () {
            ctx.confirmar(
              'Borrar todo el avance',
              'Se borrarán tu código, tus respuestas, las pistas vistas y tus preferencias guardadas en este navegador. No se puede deshacer.',
              'Borrar todo'
            ).then(function (si) {
              if (!si) return;
              ctx.borrarTodo();
              ctx.recargarVista();
              var nuevo = document.getElementById('mensaje-datos');
              if (nuevo) {
                nuevo.textContent = 'Avance borrado. Todo listo para empezar de nuevo.';
                nuevo.className = 'mensaje exito';
              }
              ctx.anunciar('Avance borrado.');
            });
          }
        } })
      ]),
      mensajeDatos,
      crear('label', { clase: 'preferencia', htmlFor: 'preferencia-movimiento' }, [
        checkMovimiento,
        crear('span', { texto: 'Reducir animaciones (además se respeta la preferencia del sistema)' })
      ])
    ]);
    seccion.appendChild(panelDatos);

    return seccion;
  };

  // -------------------------------------------------------------------------
  // Resultados
  // -------------------------------------------------------------------------

  function renderResultado(contenedor, resultado, ejercicio) {
    limpiar(contenedor);
    contenedor.className = 'resultado ' + (resultado.ok ? 'resultado-ok' : (resultado.timeout ? 'resultado-timeout' : 'resultado-error'));
    contenedor.dataset.estado = resultado.ok ? 'ok' : (resultado.timeout ? 'timeout' : 'error');
    contenedor.removeAttribute('aria-busy');

    var resumen;
    if (resultado.timeout) {
      resumen = 'Tiempo de espera agotado';
    } else if (resultado.ok) {
      resumen = ejercicio.tipo === 'codigo' ? '¡Bien! Las pruebas pasan.' : '¡Correcto!';
    } else if (resultado.error) {
      if (resultado.tipo_error === 'sintaxis') resumen = 'Tu código tiene un error de sintaxis.';
      else if (resultado.tipo_error === 'ejecucion') resumen = 'Tu código falló antes de las pruebas.';
      else resumen = 'No se pudo ejecutar el código.';
    } else {
      resumen = ejercicio.tipo === 'codigo' ? 'Aún no pasa: revisa las pruebas.' : 'Respuesta incorrecta.';
    }
    contenedor.appendChild(crear('p', { clase: 'resultado-titulo', texto: resumen }));

    if (resultado.error) {
      contenedor.appendChild(crear('p', { clase: 'resultado-detalle-error', texto: resultado.error }));
    }

    var pruebas = Array.isArray(resultado.pruebas) ? resultado.pruebas : [];
    if (pruebas.length) {
      var lista = crear('ul', { clase: 'lista-pruebas', 'aria-label': 'Resultado de las pruebas' });
      pruebas.forEach(function (p) {
        var li = crear('li', { clase: p.ok ? 'prueba prueba-ok' : 'prueba prueba-falla' });
        li.appendChild(crear('span', { clase: 'prueba-marca', texto: p.ok ? 'Pasa' : 'Falla' }));
        li.appendChild(crear('span', { clase: 'prueba-nombre', texto: p.nombre }));
        if (!p.ok && p.mensaje) {
          li.appendChild(crear('span', { clase: 'prueba-mensaje', texto: p.mensaje }));
        }
        lista.appendChild(li);
      });
      contenedor.appendChild(lista);
      var pasan = pruebas.filter(function (p) { return p.ok; }).length;
      contenedor.appendChild(crear('p', { clase: 'resultado-conteo', texto: pasan + ' de ' + pruebas.length + ' ' + plural(pruebas.length, 'prueba pasa', 'pruebas pasan') + '.' }));
    }

    if (resultado.salida) {
      var bloque = crear('div', { clase: 'bloque-salida' }, [
        crear('p', { clase: 'bloque-etiqueta', texto: 'Salida del programa' }),
        crear('pre', { clase: 'salida-programa', texto: resultado.salida })
      ]);
      if (resultado.truncada) {
        bloque.appendChild(crear('p', { clase: 'ayuda', texto: 'La salida se truncó a 4000 caracteres.' }));
      }
      contenedor.appendChild(bloque);
    }

    if (resultado.ms_padre && ejercicio.tipo === 'codigo' && !resultado.timeout) {
      var detalleTiempo = 'Tiempo: ' + C.formatearMs(resultado.ms_padre);
      if (C.esEntero(resultado.ms_worker)) detalleTiempo += ' (motor ' + C.formatearMs(resultado.ms_worker) + ')';
      contenedor.appendChild(crear('p', { clase: 'resultado-tiempo', texto: detalleTiempo }));
    }
  }

  function renderMensajeSimple(contenedor, texto) {
    limpiar(contenedor);
    contenedor.className = 'resultado resultado-error';
    contenedor.dataset.estado = 'aviso';
    contenedor.appendChild(crear('p', { clase: 'resultado-titulo', texto: texto }));
  }

  // -------------------------------------------------------------------------
  // Ejercicio
  // -------------------------------------------------------------------------

  I.crearEjercicio = function (ctx, ejercicio) {
    var id = ejercicio.id;
    var banco = ctx.banco;
    var posicion = banco.posicion(id);
    var total = banco.total();
    var siguiente = banco.siguiente(id);
    var entradaInicial = ctx.obtenerEntrada(id);
    var esCodigo = ejercicio.tipo === 'codigo';
    var valorInicial = esCodigo ? ejercicio.inicio : '';
    var respuestaActual = entradaInicial ? entradaInicial.respuesta : valorInicial;
    var pistasMostradas = entradaInicial ? entradaInicial.pistas : 0;
    var probando = false;

    var seccion = crear('section', {
      id: 'vista-ejercicio',
      clase: 'vista ejercicio-vista',
      'data-id': id,
      'data-tipo': ejercicio.tipo
    });

    var migas = crear('nav', { clase: 'migas', 'aria-label': 'Ruta de navegación' }, [
      crear('a', { href: '#/', id: 'enlace-inicio', texto: '← Volver al inicio' }),
      crear('span', { 'aria-hidden': 'true', texto: ' / ' }),
      crear('span', { texto: 'Ejercicio ' + posicion + ' de ' + total })
    ]);
    seccion.appendChild(migas);

    var chipEstado = crear('span', { id: 'estado-ejercicio', clase: 'chip' });
    function actualizarChip() {
      var vis = C.estadoVisual(ctx.obtenerEntrada(id));
      chipEstado.textContent = vis.etiqueta;
      chipEstado.className = 'chip chip-' + vis.clave;
    }

    seccion.appendChild(crear('header', { clase: 'ejercicio-cabecera' }, [
      crear('p', { clase: 'kicker', texto: 'Ejercicio ' + String(posicion).padStart(2, '0') + ' / ' + total + ' · ' + id }),
      crear('h1', { id: 'ejercicio-titulo', texto: ejercicio.titulo }),
      crear('p', { clase: 'ejercicio-meta' }, [
        crear('span', { clase: 'chip chip-tipo', texto: etiquetaTipo(ejercicio.tipo) }),
        chipEstado
      ])
    ]));

    var principal = crear('div', { clase: 'ejercicio-principal' });
    var columnaPrincipal = crear('div', { clase: 'columna-principal' });

    columnaPrincipal.appendChild(crear('section', { clase: 'panel enunciado-panel', 'aria-labelledby': 'titulo-enunciado' }, [
      crear('h2', { id: 'titulo-enunciado', texto: 'Enunciado' }),
      crear('p', { id: 'ejercicio-enunciado', clase: 'enunciado', texto: ejercicio.enunciado })
    ]));

    var controles = crear('div', { clase: 'controles-respuesta' });
    var editor = null;
    var numerosLinea = null;
    var opciones = [];
    var entradaCorta = null;
    var botonProbar = crear('button', { id: 'btn-probar', clase: 'btn btn-primario', type: 'button', texto: 'Probar' });
    var resultado = crear('div', { id: 'resultado', clase: 'resultado', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });

    function guardarCambio(estadoNuevo, respuestaNueva, pistasNuevas) {
      var prev = ctx.obtenerEntrada(id);
      var entrada = {
        estado: estadoNuevo !== undefined ? estadoNuevo : (prev ? prev.estado : 'en_progreso'),
        respuesta: respuestaNueva !== undefined ? respuestaNueva : (prev ? prev.respuesta : valorInicial),
        pistas: pistasNuevas !== undefined ? pistasNuevas : (prev ? prev.pistas : 0)
      };
      ctx.guardarEntrada(id, entrada);
      actualizarChip();
    }

    if (esCodigo) {
      numerosLinea = crear('pre', { id: 'numeros-linea', clase: 'numeros-linea', 'aria-hidden': 'true' });
      editor = crear('textarea', {
        id: 'editor-codigo',
        clase: 'editor',
        spellcheck: 'false',
        autocapitalize: 'off',
        autocomplete: 'off',
        autocorrect: 'off',
        wrap: 'off',
        rows: '12',
        maxlength: String(C.MAX_CODIGO),
        'aria-describedby': 'ayuda-editor',
        'aria-keyshortcuts': 'Control+Enter'
      });
      editor.value = respuestaActual;
      var conteo = crear('span', { id: 'conteo-editor', clase: 'conteo-editor' });
      function actualizarLineas() {
        var lineas = editor.value.split('\n');
        var numeros = [];
        for (var i = 1; i <= lineas.length; i++) numeros.push(i);
        numerosLinea.textContent = numeros.join('\n');
        conteo.textContent = '· ' + lineas.length + ' ' + plural(lineas.length, 'línea', 'líneas') + ' · ' + editor.value.length + ' caracteres';
      }
      editor.addEventListener('input', function () {
        actualizarLineas();
        var prev = ctx.obtenerEntrada(id);
        respuestaActual = editor.value;
        if (prev && prev.estado === 'resuelto' && prev.respuesta === respuestaActual) return;
        guardarCambio('en_progreso', respuestaActual);
      });
      editor.addEventListener('scroll', function () {
        numerosLinea.scrollTop = editor.scrollTop;
      });
      editor.addEventListener('keydown', function (ev) {
        if ((ev.ctrlKey || ev.metaKey) && ev.key === 'Enter') {
          ev.preventDefault();
          if (!probando) botonProbar.click();
        }
      });
      controles.appendChild(crear('label', { htmlFor: 'editor-codigo', clase: 'etiqueta-campo', texto: 'Tu código Python' }));
      controles.appendChild(crear('div', { clase: 'editor-marco' }, [numerosLinea, editor]));
      controles.appendChild(crear('p', { id: 'ayuda-editor', clase: 'ayuda' }, [
        'Ctrl + Enter para probar. No uses input(): la ejecución es aislada y sin teclado. ',
        conteo
      ]));
      actualizarLineas();
    } else if (ejercicio.tipo === 'opcion_multiple') {
      var fieldset = crear('fieldset', { id: 'opciones', clase: 'opciones' }, [
        crear('legend', { clase: 'etiqueta-campo', texto: 'Elige una opción' })
      ]);
      ejercicio.opciones.forEach(function (opcion, i) {
        var radio = crear('input', {
          type: 'radio',
          name: 'opcion',
          id: 'opcion-' + i,
          value: String(i),
          checked: String(respuestaActual) === String(i)
        });
        radio.addEventListener('change', function () {
          if (!radio.checked) return;
          respuestaActual = String(i);
          var prev = ctx.obtenerEntrada(id);
          if (prev && prev.estado === 'resuelto' && prev.respuesta === respuestaActual) return;
          guardarCambio('en_progreso', respuestaActual);
          botonProbar.disabled = false;
        });
        opciones.push(radio);
        fieldset.appendChild(crear('label', { clase: 'opcion', htmlFor: 'opcion-' + i }, [
          radio,
          crear('span', { texto: opcion })
        ]));
      });
      controles.appendChild(fieldset);
    } else {
      entradaCorta = crear('input', {
        id: 'respuesta-corta',
        clase: 'entrada-texto',
        type: 'text',
        autocomplete: 'off',
        spellcheck: 'false',
        maxlength: '200'
      });
      entradaCorta.value = respuestaActual;
      entradaCorta.addEventListener('input', function () {
        respuestaActual = entradaCorta.value;
        var prev = ctx.obtenerEntrada(id);
        if (prev && prev.estado === 'resuelto' && prev.respuesta === respuestaActual) return;
        guardarCambio('en_progreso', respuestaActual);
      });
      entradaCorta.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          if (!probando) botonProbar.click();
        }
      });
      controles.appendChild(crear('label', { htmlFor: 'respuesta-corta', clase: 'etiqueta-campo', texto: 'Escribe tu respuesta' }));
      controles.appendChild(entradaCorta);
    }

    var botonReiniciar = crear('button', { id: 'btn-reiniciar', clase: 'btn btn-secundario', type: 'button', texto: 'Reiniciar ejercicio' });
    var botonSiguiente = crear('a', {
      id: 'btn-siguiente',
      clase: 'btn btn-secundario btn-siguiente',
      href: siguiente ? '#/ejercicio/' + siguiente.id : '#/',
      hidden: true,
      texto: siguiente ? 'Siguiente ejercicio →' : 'Volver al inicio'
    });

    // Mostrar siguiente si ya estaba resuelto al cargar.
    function mostrarSiResuelto() {
      var e = ctx.obtenerEntrada(id);
      botonSiguiente.hidden = !(e && e.estado === 'resuelto');
    }

    var acciones = crear('div', { clase: 'acciones-respuesta' }, [botonProbar, botonReiniciar, botonSiguiente]);
    controles.appendChild(acciones);
    controles.appendChild(resultado);

    columnaPrincipal.appendChild(crear('section', { clase: 'panel respuesta-panel', 'aria-labelledby': 'titulo-respuesta' }, [
      crear('h2', { id: 'titulo-respuesta', texto: 'Tu respuesta' }),
      controles
    ]));

    // Pistas
    var listaPistas = crear('ol', { id: 'pistas-lista', clase: 'lista-pistas' });
    var botonPista = crear('button', { id: 'btn-pista', clase: 'btn btn-secundario', type: 'button' });

    function pintarPistas() {
      limpiar(listaPistas);
      for (var i = 0; i < pistasMostradas && i < ejercicio.pistas.length; i++) {
        listaPistas.appendChild(crear('li', { texto: ejercicio.pistas[i] }));
      }
      if (pistasMostradas >= ejercicio.pistas.length) {
        botonPista.textContent = 'Ya viste todas las pistas';
        botonPista.disabled = true;
      } else {
        botonPista.textContent = 'Ver pista ' + (pistasMostradas + 1) + ' de ' + ejercicio.pistas.length;
        botonPista.disabled = false;
      }
    }

    botonPista.addEventListener('click', function () {
      if (pistasMostradas >= ejercicio.pistas.length) return;
      pistasMostradas++;
      var prev = ctx.obtenerEntrada(id);
      var respuesta = prev ? prev.respuesta : valorInicial;
      if (esCodigo && editor) respuesta = editor.value;
      if (!esCodigo && ejercicio.tipo === 'opcion_multiple') respuesta = prev ? prev.respuesta : '';
      if (!esCodigo && ejercicio.tipo === 'respuesta_corta' && entradaCorta) respuesta = entradaCorta.value;
      guardarCambio(prev ? prev.estado : 'en_progreso', respuesta, pistasMostradas);
      pintarPistas();
      ctx.anunciar('Pista ' + pistasMostradas + ' de ' + ejercicio.pistas.length + ' visible.');
    });

    var lateral = crear('aside', { clase: 'ejercicio-lateral' }, [
      crear('section', { clase: 'panel panel-pistas', 'aria-labelledby': 'titulo-pistas' }, [
        crear('h2', { id: 'titulo-pistas', texto: 'Pistas' }),
        crear('p', { clase: 'ayuda', texto: 'Las pistas quedan marcadas en tu avance cuando las consultas.' }),
        listaPistas,
        botonPista
      ]),
      crear('section', { clase: 'panel panel-ficha', 'aria-labelledby': 'titulo-ficha' }, [
        crear('h2', { id: 'titulo-ficha', texto: 'Ficha relacionada' }),
        crear('p', { clase: 'nota', texto: 'Lo que practica este ejercicio se explica en DatherX Academia:' }),
        crear('a', {
          id: 'ficha-enlace',
          clase: 'enlace-ficha',
          href: C.enlaceFicha(ejercicio.ficha),
          texto: banco.tituloFicha(ejercicio.ficha) + ' ↗'
        }),
        crear('p', { clase: 'nota', texto: 'El enlace externo solo se abre si lo eliges; Códice no consulta Academia.' })
      ])
    ]);

    principal.appendChild(columnaPrincipal);
    principal.appendChild(lateral);
    seccion.appendChild(principal);

    // Estado inicial del resultado y pistas
    pintarPistas();
    actualizarChip();
    mostrarSiResuelto();
    if (entradaInicial && entradaInicial.estado === 'resuelto') {
      resultado.className = 'resultado resultado-previo';
      resultado.dataset.estado = 'previo';
      resultado.appendChild(crear('p', { clase: 'resultado-titulo', texto: 'Ejercicio resuelto. Puedes editar tu respuesta y probar de nuevo o continuar.' }));
    }

    // Probar
    async function alProbar() {
      if (probando) return;
      var resultadoFinal;
      if (ejercicio.tipo === 'codigo') {
        var codigo = editor.value;
        if (codigo.length > C.MAX_CODIGO) {
          renderMensajeSimple(resultado, 'Tu código supera el máximo de ' + C.MAX_CODIGO + ' caracteres. Recórtalo para probar.');
          ctx.anunciar('El código es demasiado largo.');
          return;
        }
        probando = true;
        botonProbar.disabled = true;
        botonProbar.textContent = 'Ejecutando…';
        resultado.setAttribute('aria-busy', 'true');
        limpiar(resultado);
        resultado.className = 'resultado resultado-ejecutando';
        resultado.appendChild(crear('p', { clase: 'resultado-titulo', texto: 'Ejecutando en el entorno aislado…' }));
        ctx.anunciar('Ejecutando pruebas.');
        try {
          resultadoFinal = await ctx.ejecutar({ codigo: codigo, pruebas: ejercicio.pruebas });
        } catch (err) {
          resultadoFinal = {
            ok: false,
            timeout: false,
            error: 'Error inesperado al ejecutar: ' + String(err && err.message ? err.message : err),
            tipo_error: 'entorno',
            pruebas: [],
            salida: ''
          };
        }
        probando = false;
        botonProbar.disabled = false;
        botonProbar.textContent = 'Probar';
        respuestaActual = codigo;
        renderResultado(resultado, resultadoFinal, ejercicio);
        guardarCambio(resultadoFinal.ok ? 'resuelto' : 'en_progreso', codigo);
        mostrarSiResuelto();
        if (resultadoFinal.ok) {
          ctx.anunciar('¡Resuelto! Las pruebas pasan.');
        } else if (resultadoFinal.timeout) {
          ctx.anunciar('Tiempo de espera agotado: se detuvo la ejecución.');
        } else {
          ctx.anunciar('Aún no pasa. Revisa el resultado de las pruebas.');
        }
        return;
      }

      if (ejercicio.tipo === 'opcion_multiple') {
        var elegida = null;
        opciones.forEach(function (radio) { if (radio.checked) elegida = radio; });
        if (!elegida) {
          renderMensajeSimple(resultado, 'Selecciona una opción antes de probar.');
          ctx.anunciar('Selecciona una opción antes de probar.');
          return;
        }
        var indice = parseInt(elegida.value, 10);
        var correcta = indice === ejercicio.correcta;
        resultadoFinal = {
          ok: correcta,
          error: null,
          timeout: false,
          salida: '',
          pruebas: [{
            nombre: 'Opción seleccionada: ' + ejercicio.opciones[indice],
            ok: correcta,
            mensaje: correcta ? 'es la respuesta correcta' : 'no es la opción correcta; vuelve a intentarlo'
          }]
        };
        respuestaActual = String(indice);
        renderResultado(resultado, resultadoFinal, ejercicio);
        guardarCambio(correcta ? 'resuelto' : 'en_progreso', respuestaActual);
        mostrarSiResuelto();
        ctx.anunciar(correcta ? '¡Correcto!' : 'Respuesta incorrecta. Vuelve a intentarlo.');
        return;
      }

      // respuesta_corta
      var texto = entradaCorta.value.trim();
      if (!texto) {
        renderMensajeSimple(resultado, 'Escribe una respuesta antes de probar.');
        ctx.anunciar('Escribe una respuesta antes de probar.');
        entradaCorta.focus();
        return;
      }
      var norm = C.normalizarRespuestaCorta(texto);
      var acierto = ejercicio.respuestas_aceptadas.some(function (r) {
        return C.normalizarRespuestaCorta(r) === norm;
      });
      resultadoFinal = {
        ok: acierto,
        error: null,
        timeout: false,
        salida: '',
        pruebas: [{
          nombre: 'Respuesta: ' + texto,
          ok: acierto,
          mensaje: acierto ? 'coincide con una respuesta aceptada' : 'no coincide con la respuesta esperada'
        }]
      };
      respuestaActual = entradaCorta.value;
      renderResultado(resultado, resultadoFinal, ejercicio);
      guardarCambio(acierto ? 'resuelto' : 'en_progreso', respuestaActual);
      mostrarSiResuelto();
      ctx.anunciar(acierto ? '¡Correcto!' : 'Respuesta incorrecta. Vuelve a intentarlo.');
    }

    botonProbar.addEventListener('click', alProbar);

    botonReiniciar.addEventListener('click', function () {
      ctx.confirmar(
        'Reiniciar ejercicio',
        'Se borrará tu respuesta actual y las pistas vistas en este ejercicio.',
        'Reiniciar'
      ).then(function (si) {
        if (!si) return;
        ctx.borrarEntrada(id);
        ctx.recargarVista();
        ctx.anunciar('Ejercicio reiniciado.');
      });
    });

    return seccion;
  };

  I.crearNoEncontrado = function () {
    return crear('section', { id: 'vista-no-encontrada', clase: 'vista' }, [
      crear('p', { clase: 'kicker', texto: 'CÓDICE' }),
      crear('h1', { texto: 'Ejercicio no encontrado' }),
      crear('p', { texto: 'El enlace no corresponde a ningún ejercicio del módulo actual.' }),
      crear('p', {}, [crear('a', { href: '#/', clase: 'btn btn-primario', texto: 'Volver al inicio' })])
    ]);
  };

  I.crearErrorContenido = function (errores) {
    var lista = crear('ul', { clase: 'lista-errores' });
    (errores || []).forEach(function (e) { lista.appendChild(crear('li', { texto: e })); });
    return crear('section', { id: 'vista-error', clase: 'vista' }, [
      crear('h1', { texto: 'No se pudo cargar el contenido' }),
      crear('p', { texto: 'El banco de ejercicios tiene errores de validación:' }),
      lista
    ]);
  };

  I.renderResultado = renderResultado;
})(typeof globalThis !== 'undefined' ? globalThis : this);
