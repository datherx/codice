/*
 * DatherX Códice · Informática · Nivel 1
 * 16 ejercicios: 12 de código Python y 4 de concepto, ligados a seis fichas
 * del Nivel 1 de DatherX Academia.
 * Licencia: GPL-3.0-or-later.
 */
(function () {
  'use strict';

  Codice.registrarModulo({
    id: 'informatica-n1',
    disciplina: 'informatica',
    titulo: 'Códice · Informática',
    subtitulo: 'Nivel 1 · Fundamentos',
    descripcion: 'Dieciséis ejercicios breves para pasar de leer las fichas de Informática a practicarlas: representación de datos, algoritmos, primeros programas en Python, control de flujo, funciones y colecciones.',
    nivel: 1,
    fichas: [
      { id: 'representacion-de-datos', titulo: 'Representación de datos' },
      { id: 'algoritmos-y-pseudocodigo', titulo: 'Algoritmos y pseudocódigo' },
      { id: 'primer-programa-python', titulo: 'Primer programa en Python' },
      { id: 'control-de-flujo', titulo: 'Control de flujo' },
      { id: 'funciones-y-modularidad', titulo: 'Funciones y modularidad' },
      { id: 'colecciones-basicas', titulo: 'Colecciones básicas' }
    ],
    ejercicios: [
      {
        id: 'inf-n1-001',
        disciplina: 'informatica',
        nivel: 1,
        ficha: 'representacion-de-datos',
        titulo: 'Binario a decimal',
        tipo: 'opcion_multiple',
        enunciado: '¿Qué número decimal representa el número binario 1011?',
        opciones: ['9', '11', '13', '1011'],
        correcta: 1,
        pistas: [
          'Cada posición vale el doble que la anterior, de derecha a izquierda: 1, 2, 4 y 8.',
          'Suma las posiciones que tienen un 1: 8 + 2 + 1.'
        ]
      },
      {
        id: 'inf-n1-002',
        disciplina: 'informatica',
        nivel: 1,
        ficha: 'representacion-de-datos',
        titulo: 'Bytes en 2 KiB',
        tipo: 'respuesta_corta',
        enunciado: '¿Cuántos bytes hay en 2 KiB? Escribe solo el número (puedes usar coma de millares).',
        respuestas_aceptadas: ['2048', '2048 bytes', '2048 b'],
        pistas: [
          '1 KiB equivale a 1024 bytes, no a 1000 bytes.',
          'Multiplica 2 × 1024.'
        ]
      },
      {
        id: 'inf-n1-003',
        disciplina: 'informatica',
        nivel: 1,
        ficha: 'algoritmos-y-pseudocodigo',
        titulo: 'Salida de un pseudocódigo',
        tipo: 'opcion_multiple',
        enunciado: '¿Qué número se muestra al ejecutar este pseudocódigo?\n\ninicio\n  a ← 3\n  b ← 4\n  si a < b entonces\n    resultado ← a * 2\n  si no\n    resultado ← b * 2\n  fin si\n  mostrar resultado\nfin',
        opciones: ['6', '7', '8', '12'],
        correcta: 0,
        pistas: [
          'a vale 3 y b vale 4; la condición a < b es verdadera.',
          'Se ejecuta la rama «si»: resultado = a × 2 = 6.'
        ]
      },
      {
        id: 'inf-n1-004',
        disciplina: 'informatica',
        nivel: 1,
        ficha: 'algoritmos-y-pseudocodigo',
        titulo: 'Valor final de un ciclo',
        tipo: 'respuesta_corta',
        enunciado: '¿Qué valor se muestra al terminar este pseudocódigo? Escribe solo el número.\n\nx ← 0\npara i de 1 a 4 hacer\n  x ← x + i\nfin para\nmostrar x',
        respuestas_aceptadas: ['10'],
        pistas: [
          'El ciclo suma i cuando i vale 1, 2, 3 y 4.',
          '1 + 2 + 3 + 4 = 10.'
        ]
      },
      {
        id: 'inf-n1-005',
        disciplina: 'informatica',
        nivel: 1,
        ficha: 'primer-programa-python',
        titulo: 'Precio por cantidad',
        tipo: 'codigo',
        runtime: 'python',
        enunciado: 'Guarda 25 en la variable precio y 4 en la variable cantidad. Calcula en total el producto de ambas e imprime el resultado.',
        inicio: 'precio = 0\ncantidad = 0\ntotal = 0\nprint(total)\n',
        pistas: [
          'Usa el operador * para multiplicar: precio * cantidad.',
          'Asigna precio = 25, cantidad = 4 y total = precio * cantidad; conserva print(total).'
        ],
        pruebas: [
          { nombre: 'total vale 100', codigo: 'assert total == 100' },
          { nombre: 'se imprime el total', codigo: "assert '100' in salida" }
        ]
      },
      {
        id: 'inf-n1-006',
        disciplina: 'informatica',
        nivel: 1,
        ficha: 'primer-programa-python',
        titulo: 'Corrige el NameError',
        tipo: 'codigo',
        runtime: 'python',
        enunciado: 'Este programa intenta imprimir mensaje, pero falla con NameError porque usa la variable antes de crearla. Corrige el orden para que imprima Hola, mundo! una sola vez.',
        inicio: 'print(mensaje)\nmensaje = "Hola, mundo!"\n',
        pistas: [
          'En Python una variable debe tener valor antes de usarse.',
          'Mueve la asignación mensaje = "Hola, mundo!" antes del print.'
        ],
        pruebas: [
          { nombre: 'imprime el saludo', codigo: "assert salida.strip() == 'Hola, mundo!'" },
          { nombre: 'imprime una sola línea', codigo: "assert len([l for l in salida.splitlines() if l.strip()]) == 1" }
        ]
      },
      {
        id: 'inf-n1-007',
        disciplina: 'informatica',
        nivel: 1,
        ficha: 'primer-programa-python',
        titulo: 'Mensaje con f-string',
        tipo: 'codigo',
        runtime: 'python',
        enunciado: 'La variable resultado ya vale 12. Construye en mensaje el texto Resultado: 12 usando una f-string e imprime mensaje.',
        inicio: 'resultado = 12\nmensaje = ""\nprint(mensaje)\n',
        pistas: [
          'Una f-string lleva una f antes de las comillas: f"..."; las variables van entre llaves {}.',
          'mensaje = f"Resultado: {resultado}"'
        ],
        pruebas: [
          { nombre: 'mensaje es correcto', codigo: "assert mensaje == 'Resultado: 12'" },
          { nombre: 'se imprime el mensaje', codigo: "assert salida.strip() == 'Resultado: 12'" }
        ]
      },
      {
        id: 'inf-n1-008',
        disciplina: 'informatica',
        nivel: 1,
        ficha: 'control-de-flujo',
        titulo: '¿Es par?',
        tipo: 'codigo',
        runtime: 'python',
        enunciado: 'Escribe la función es_par(n) que devuelva True si n es divisible entre 2 y False en caso contrario.',
        inicio: 'def es_par(n):\n    pass\n',
        pistas: [
          'El operador % obtiene el residuo de una división.',
          'n % 2 == 0 es verdadero cuando n es par; devuélvelo con return.'
        ],
        pruebas: [
          { nombre: '4 es par', codigo: 'assert es_par(4) is True' },
          { nombre: '7 no es par', codigo: 'assert es_par(7) is False' },
          { nombre: '0 es par', codigo: 'assert es_par(0) is True' }
        ]
      },
      {
        id: 'inf-n1-009',
        disciplina: 'informatica',
        nivel: 1,
        ficha: 'control-de-flujo',
        titulo: 'Suma de 1 a n',
        tipo: 'codigo',
        runtime: 'python',
        enunciado: 'Escribe suma_hasta(n) que devuelva la suma de todos los enteros desde 1 hasta n. Si n es 0, debe devolver 0.',
        inicio: 'def suma_hasta(n):\n    pass\n',
        pistas: [
          'Inicializa un acumulador en 0 y recórrelo con un ciclo for y range(1, n + 1).',
          'range(1, n + 1) incluye a n; si n es 0, el rango queda vacío y la suma es 0.'
        ],
        pruebas: [
          { nombre: 'n = 5', codigo: 'assert suma_hasta(5) == 15' },
          { nombre: 'n = 0', codigo: 'assert suma_hasta(0) == 0' },
          { nombre: 'n = 1', codigo: 'assert suma_hasta(1) == 1' }
        ]
      },
      {
        id: 'inf-n1-010',
        disciplina: 'informatica',
        nivel: 1,
        ficha: 'control-de-flujo',
        titulo: 'Clasificar temperatura',
        tipo: 'codigo',
        runtime: 'python',
        enunciado: "Escribe clasificar(t) que devuelva 'frío' si t < 10, 'templado' si 10 <= t < 25 y 'caliente' si t >= 25. Cuidado con los límites.",
        inicio: 'def clasificar(t):\n    pass\n',
        pistas: [
          'Usa if / elif / else en orden: primero t < 10, luego t < 25.',
          'Si llegaste al segundo caso ya sabes que t >= 10, así que puedes escribir elif t < 25.'
        ],
        pruebas: [
          { nombre: '9 es frío', codigo: "assert clasificar(9) == 'frío'" },
          { nombre: '10 es templado', codigo: "assert clasificar(10) == 'templado'" },
          { nombre: '24 es templado', codigo: "assert clasificar(24) == 'templado'" },
          { nombre: '25 es caliente', codigo: "assert clasificar(25) == 'caliente'" }
        ]
      },
      {
        id: 'inf-n1-011',
        disciplina: 'informatica',
        nivel: 1,
        ficha: 'funciones-y-modularidad',
        titulo: 'Saludo reutilizable',
        tipo: 'codigo',
        runtime: 'python',
        enunciado: "Escribe la función saludar(nombre) que devuelva el texto Hola, <nombre>! (sin imprimirlo).",
        inicio: 'def saludar(nombre):\n    pass\n',
        pistas: [
          'La función debe devolver una cadena, no imprimirla: usa return.',
          'Puedes unir dos textos con + o usar una f-string: f"Hola, {nombre}!"'
        ],
        pruebas: [
          { nombre: 'caso básico', codigo: "assert saludar('Ana') == 'Hola, Ana!'" },
          { nombre: 'cadena vacía', codigo: "assert saludar('') == 'Hola, !'" }
        ]
      },
      {
        id: 'inf-n1-012',
        disciplina: 'informatica',
        nivel: 1,
        ficha: 'funciones-y-modularidad',
        titulo: 'IVA y total',
        tipo: 'codigo',
        runtime: 'python',
        enunciado: 'Escribe dos funciones: iva(precio) debe devolver el 16 % de precio, y total_con_iva(precio) debe devolver precio más su IVA. Usa iva dentro de total_con_iva.',
        inicio: 'def iva(precio):\n    pass\n\n\ndef total_con_iva(precio):\n    pass\n',
        pistas: [
          'El 16 % de un precio es precio * 0.16.',
          'total_con_iva puede devolver precio + iva(precio): así reutilizas la primera función.'
        ],
        pruebas: [
          { nombre: 'iva(100) = 16', codigo: 'assert iva(100) == 16' },
          { nombre: 'total_con_iva(100) = 116', codigo: 'assert total_con_iva(100) == 116' },
          { nombre: 'total_con_iva(50) = 58', codigo: 'assert total_con_iva(50) == 58' },
          { nombre: 'total_con_iva(0) = 0', codigo: 'assert total_con_iva(0) == 0' }
        ]
      },
      {
        id: 'inf-n1-013',
        disciplina: 'informatica',
        nivel: 1,
        ficha: 'funciones-y-modularidad',
        titulo: 'Doble y cuádruple (return, no print)',
        tipo: 'codigo',
        runtime: 'python',
        enunciado: 'Escribe doble(n) que devuelva el doble de n y cuadruple(n) que use doble para devolver el cuádruple. Ninguna de las dos debe imprimir nada.',
        inicio: 'def doble(n):\n    pass\n\n\ndef cuadruple(n):\n    pass\n',
        pistas: [
          'return n * 2 devuelve el resultado sin imprimirlo.',
          'cuadruple(n) puede devolver doble(doble(n)).'
        ],
        pruebas: [
          { nombre: 'doble(5) = 10', codigo: 'assert doble(5) == 10' },
          { nombre: 'cuadruple(5) = 20', codigo: 'assert cuadruple(5) == 20' },
          { nombre: 'no imprime nada', codigo: "assert salida.strip() == ''" }
        ]
      },
      {
        id: 'inf-n1-014',
        disciplina: 'informatica',
        nivel: 1,
        ficha: 'colecciones-basicas',
        titulo: 'Sumar una lista',
        tipo: 'codigo',
        runtime: 'python',
        enunciado: 'Escribe sumar_lista(numeros) que reciba una lista de números y devuelva su suma. Una lista vacía debe devolver 0.',
        inicio: 'def sumar_lista(numeros):\n    pass\n',
        pistas: [
          'Recorre la lista con for numero in numeros: y acumula en una variable que empiece en 0.',
          'Devuelve el acumulador con return; una lista vacía deja el acumulador en 0.'
        ],
        pruebas: [
          { nombre: '[1, 2, 3]', codigo: 'assert sumar_lista([1, 2, 3]) == 6' },
          { nombre: 'lista vacía', codigo: 'assert sumar_lista([]) == 0' },
          { nombre: 'un elemento', codigo: 'assert sumar_lista([5]) == 5' }
        ]
      },
      {
        id: 'inf-n1-015',
        disciplina: 'informatica',
        nivel: 1,
        ficha: 'colecciones-basicas',
        titulo: 'Contar palabras',
        tipo: 'codigo',
        runtime: 'python',
        enunciado: "Escribe contar_palabras(texto) que devuelva un diccionario con cuántas veces aparece cada palabra de texto. Separa por espacios con texto.split(). Con texto vacío devuelve {}.",
        inicio: 'def contar_palabras(texto):\n    pass\n',
        pistas: [
          'Crea un diccionario vacío y recorre texto.split().',
          'Para cada palabra p, usa conteo[p] = conteo.get(p, 0) + 1.'
        ],
        pruebas: [
          {
            nombre: '"hola mundo hola"',
            codigo: "assert contar_palabras('hola mundo hola') == {'hola': 2, 'mundo': 1}"
          },
          { nombre: 'texto vacío', codigo: "assert contar_palabras('') == {}" },
          {
            nombre: 'una sola palabra',
            codigo: "assert contar_palabras('códice') == {'códice': 1}"
          }
        ]
      },
      {
        id: 'inf-n1-016',
        disciplina: 'informatica',
        nivel: 1,
        ficha: 'colecciones-basicas',
        titulo: 'Mayores que un límite',
        tipo: 'codigo',
        runtime: 'python',
        enunciado: 'Escribe mayores_que(numeros, limite) que devuelva una lista nueva con los números de numeros estrictamente mayores que limite, conservando el orden. No modifiques la lista original.',
        inicio: 'def mayores_que(numeros, limite):\n    pass\n',
        pistas: [
          'Crea una lista vacía para el resultado y agrega con append solo si numero > limite.',
          'Una comprensión de listas también sirve: [n for n in numeros if n > limite].'
        ],
        pruebas: [
          {
            nombre: 'filtra y conserva orden',
            codigo: 'assert mayores_que([1, 5, 3, 8], 4) == [5, 8]'
          },
          { nombre: 'lista vacía', codigo: 'assert mayores_que([], 3) == []' },
          { nombre: 'ninguno cumple', codigo: 'assert mayores_que([1, 2], 5) == []' },
          {
            nombre: 'excluye el límite exacto',
            codigo: 'assert mayores_que([4, 5, 4], 4) == [5]'
          },
          {
            nombre: 'no modifica la original',
            codigo: 'original = [1, 5, 3]; r = mayores_que(original, 2); assert original == [1, 5, 3]'
          }
        ]
      }
    ]
  });
})();
