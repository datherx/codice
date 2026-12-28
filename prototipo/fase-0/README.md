# Prototipo de la Fase 0 — DatherX Códice

Prueba técnica del runtime de Python offline elegido en el ADR
[`docs/FASE-0.md`](../../docs/FASE-0.md). **No es el MVP**; solo demuestra que
Brython ejecuta un ejercicio de ejemplo dentro de un `iframe` aislado con un
Web Worker que se puede cortar por tiempo.

## Cómo probarlo a mano

Desde la raíz del repositorio:

```sh
./serve.sh 8000
```

Abre `http://127.0.0.1:8000/prototipo/fase-0/`. El marco aislado ejecuta la
solución de referencia de `inf-n1-009` («Saludo reutilizable») y la página
muestra el resultado, las pruebas y las sondas de aislamiento.

Para ver el corte por tiempo, abre
`http://127.0.0.1:8000/prototipo/fase-0/?modo=infinito&timeout=2500`: el
código entra en un bucle infinito dentro del Worker, el padre espera 2.5 s,
manda detener, retira el marco y sigue respondiendo.

> El modo aislado necesita servirse por HTTP local: un `iframe` con
> `sandbox="allow-scripts"` tiene origen opaco y Firefox no le permite cargar
> los scripts relativos del runtime desde `file://`. La página sin aislamiento
> sí funcionaba directamente desde `file://` en el spike, pero no se usa.

## Verificación automática en Firefox

Requiere Firefox y `geckodriver` (no se descargan solos):

```sh
GECKODRIVER=/ruta/a/geckodriver python3 pruebas/fase-0/verifica.py
```

El script levanta un servidor local y otro externo de sonda, comprueba que el
ejercicio pasa, que las pruebas de ejemplo reportan error de sintaxis y de
ejecución, que el código no accede al DOM padre, `localStorage`, cookies ni
red (ni desde el iframe ni desde el Worker), que el servidor externo recibe
**0 peticiones** y que un bucle infinito se corta sin congelar el padre.

## Archivos

- `index.html`: página padre; recibe el resultado por `postMessage` y aplica el
  tiempo límite (5 s por defecto, ajustable con `?timeout=ms`).
- `runner.html`: marco aislado con CSP y un Web Worker que carga Brython y
  ejecuta el ejercicio; captura `stdout`, pruebas y errores.
- `vendor/brython/`: `brython.min.js`, `brython_stdlib.js` y `LICENCE.txt`
  (BSD-3-Clause), versión 3.15.1 del paquete npm.
