/*
 * Soluciones de referencia y respuestas incorrectas para las pruebas de
 * navegador de DatherX Códice · Informática · Nivel 1.
 * No forma parte de la aplicación: solo la usan las pruebas.
 *
 * - opcion_multiple: índice de opción como texto.
 * - respuesta_corta: texto que se escribe en el campo.
 * - codigo: programa Python completo.
 */
(function (global) {
  'use strict';

  global.SOLUCIONES_CODICE = {
    'inf-n1-001': {
      correcta: '1',
      incorrecta: '0'
    },
    'inf-n1-002': {
      correcta: '2,048',
      incorrecta: '2000'
    },
    'inf-n1-003': {
      correcta: '0',
      incorrecta: '2'
    },
    'inf-n1-004': {
      correcta: '10',
      incorrecta: '9'
    },
    'inf-n1-005': {
      correcta: [
        'precio = 25',
        'cantidad = 4',
        'total = precio * cantidad',
        'print(total)'
      ].join('\n'),
      incorrecta: [
        'precio = 25',
        'cantidad = 3',
        'total = precio * cantidad',
        'print(total)'
      ].join('\n')
    },
    'inf-n1-006': {
      correcta: 'mensaje = "Hola, mundo!"\nprint(mensaje)',
      incorrecta: 'print("Hola")'
    },
    'inf-n1-007': {
      correcta: 'resultado = 12\nmensaje = f"Resultado: {resultado}"\nprint(mensaje)',
      incorrecta: 'resultado = 12\nmensaje = "Resultado:"\nprint(mensaje)'
    },
    'inf-n1-008': {
      correcta: 'def es_par(n):\n    return n % 2 == 0',
      incorrecta: 'def es_par(n):\n    return False'
    },
    'inf-n1-009': {
      correcta: [
        'def suma_hasta(n):',
        '    total = 0',
        '    for i in range(1, n + 1):',
        '        total += i',
        '    return total'
      ].join('\n'),
      incorrecta: [
        'def suma_hasta(n):',
        '    total = 0',
        '    for i in range(1, n):',
        '        total += i',
        '    return total'
      ].join('\n')
    },
    'inf-n1-010': {
      correcta: [
        'def clasificar(t):',
        "    if t < 10:",
        "        return 'frío'",
        '    elif t < 25:',
        "        return 'templado'",
        "    return 'caliente'"
      ].join('\n'),
      incorrecta: [
        'def clasificar(t):',
        "    if t < 10:",
        "        return 'frío'",
        '    elif t <= 25:',
        "        return 'templado'",
        "    return 'caliente'"
      ].join('\n')
    },
    'inf-n1-011': {
      correcta: 'def saludar(nombre):\n    return f"Hola, {nombre}!"',
      incorrecta: 'def saludar(nombre):\n    print(f"Hola, {nombre}!")'
    },
    'inf-n1-012': {
      correcta: [
        'def iva(precio):',
        '    return precio * 0.16',
        '',
        '',
        'def total_con_iva(precio):',
        '    return precio + iva(precio)'
      ].join('\n'),
      incorrecta: [
        'def iva(precio):',
        '    return precio * 0.10',
        '',
        '',
        'def total_con_iva(precio):',
        '    return precio + iva(precio)'
      ].join('\n')
    },
    'inf-n1-013': {
      correcta: [
        'def doble(n):',
        '    return n * 2',
        '',
        '',
        'def cuadruple(n):',
        '    return doble(doble(n))'
      ].join('\n'),
      incorrecta: [
        'def doble(n):',
        '    print(n * 2)',
        '',
        '',
        'def cuadruple(n):',
        '    return doble(doble(n))'
      ].join('\n')
    },
    'inf-n1-014': {
      correcta: [
        'def sumar_lista(numeros):',
        '    total = 0',
        '    for numero in numeros:',
        '        total += numero',
        '    return total'
      ].join('\n'),
      incorrecta: 'def sumar_lista(numeros):\n    return len(numeros)'
    },
    'inf-n1-015': {
      correcta: [
        'def contar_palabras(texto):',
        '    conteo = {}',
        '    for palabra in texto.split():',
        '        conteo[palabra] = conteo.get(palabra, 0) + 1',
        '    return conteo'
      ].join('\n'),
      incorrecta: [
        'def contar_palabras(texto):',
        '    conteo = {}',
        '    for palabra in texto.split():',
        '        conteo[palabra] = 1',
        '    return conteo'
      ].join('\n')
    },
    'inf-n1-016': {
      correcta: 'def mayores_que(numeros, limite):\n    return [n for n in numeros if n > limite]',
      incorrecta: 'def mayores_que(numeros, limite):\n    return [n for n in numeros if n >= limite]'
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
