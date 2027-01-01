/*
 * DatherX Códice — núcleo compartido.
 * Licencia: GPL-3.0-or-later.
 *
 * Utilidades sin dependencias del DOM: constantes, validaciones de tipos,
 * normalización de respuestas cortas, registro de módulos y estados.
 */
(function (global) {
  'use strict';

  var C = global.Codice = global.Codice || {};

  C.VERSION = '1.0.0';
  C.PROTOCOLO = 1;
  C.CLAVE_ALMACEN = 'datherx_codice_v1';
  C.ESQUEMA = 'datherx_codice_v1';
  C.TIEMPO_LIMITE_MS = 5000;
  C.MAX_CODIGO = 20000;
  C.MAX_SALIDA = 4000;

  C.TIPOS = {
    codigo: 'Código Python',
    opcion_multiple: 'Opción múltiple',
    respuesta_corta: 'Respuesta corta'
  };

  C.ESTADOS = {
    sin_empezar: 'Sin empezar',
    en_progreso: 'En progreso',
    con_pistas: 'Con pistas usadas',
    resuelto: 'Resuelto'
  };

  /** Módulos registrados por los archivos de contenido (JS estático, sin fetch). */
  C.modulosRegistrados = [];
  C.registrarModulo = function (modulo) {
    C.modulosRegistrados.push(modulo);
  };

  C.esObjetoSimple = function (valor) {
    return valor !== null && typeof valor === 'object' && !Array.isArray(valor);
  };

  C.tiene = function (obj, clave) {
    return Object.prototype.hasOwnProperty.call(obj, clave);
  };

  C.esTextoNoVacio = function (valor) {
    return typeof valor === 'string' && valor.trim().length > 0;
  };

  C.esEntero = function (valor) {
    return typeof valor === 'number' && isFinite(valor) && Math.floor(valor) === valor;
  };

  /**
   * Normaliza una respuesta corta: minúsculas, sin acentos, espacios
   * colapsados y sin comas de millares entre dígitos (2,048 -> 2048).
   */
  C.normalizarRespuestaCorta = function (texto) {
    var s = String(texto == null ? '' : texto).trim().toLowerCase();
    if (s.normalize) s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    s = s.replace(/(\d),(?=\d)/g, '$1');
    s = s.replace(/\s+/g, ' ');
    return s;
  };

  /** Estado visible de un ejercicio a partir de su entrada guardada. */
  C.estadoVisual = function (entrada) {
    if (!entrada) return { clave: 'sin_empezar', etiqueta: C.ESTADOS.sin_empezar };
    if (entrada.estado === 'resuelto') {
      return {
        clave: 'resuelto',
        etiqueta: entrada.pistas > 0 ? 'Resuelto con pistas' : C.ESTADOS.resuelto
      };
    }
    if (entrada.pistas > 0) return { clave: 'con_pistas', etiqueta: C.ESTADOS.con_pistas };
    return { clave: 'en_progreso', etiqueta: C.ESTADOS.en_progreso };
  };

  C.formatearMs = function (ms) {
    var n = Math.round(Number(ms) || 0);
    return n + ' ms';
  };

  C.enlaceFicha = function (ficha) {
    return 'https://datherx.github.io/datherx/academia/' + encodeURIComponent(ficha) + '.html';
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
