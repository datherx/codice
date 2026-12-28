'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const raiz = path.resolve(__dirname, '../../..');

function ruta(rel) {
  return path.join(raiz, rel);
}

function leer(rel) {
  return fs.readFileSync(ruta(rel), 'utf8');
}

function cargar(rel) {
  const p = ruta(rel);
  vm.runInThisContext(leer(rel), { filename: p });
  return globalThis;
}

function cargarBase() {
  ['js/nucleo.js', 'js/banco.js', 'js/almacenamiento.js', 'contenido/informatica/nivel-1.js']
    .forEach(cargar);
  return globalThis.Codice;
}

module.exports = { raiz, ruta, leer, cargar, cargarBase };
