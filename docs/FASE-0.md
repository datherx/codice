# Fase 0 — Spike de runtime Python offline (ADR)

> **Fecha:** 2026-12-27 · **Estado:** cerrada · **Gate F0:** cumplido.
> **Decisión:** **Brython 3.15.1** (BSD-3-Clause) vendorizado y ejecutado en un
> **Web Worker** dentro de un `iframe` con `sandbox="allow-scripts"` y CSP sin
> conexiones externas. Publicado después en F2: <https://datherx.github.io/codice/>.

## 1. Contexto y criterio

El gate de Fase 0 del [`PLAN.md`](PLAN.md) pide comparar al menos dos caminos
de Python offline (Brython frente a Pyodide), elegir runtime, documentar su
licencia y dejar un ejercicio de ejemplo corriendo aislado. Criterios:

1. funciona sin internet;
2. peso total y tiempo de arranque (GitHub Pages y equipos de 2 GB);
3. funciona con `file://` o exige `serve.sh`;
4. soporte de Python 3 suficiente para el Nivel 1;
5. licencia compatible y documentable;
6. aislamiento y tiempo límite (sin congelar la interfaz).

## 2. Candidatos y mediciones

Medido en el host (Arch Linux, Firefox 162 headless con geckodriver 0.37.1),
sirviendo en `127.0.0.1` y abriendo también con `file://`. Los pesos gzip son
`gzip -9` de los archivos que se sirven; tiempo de arranque = desde que carga la
página hasta que el código de prueba terminó (mediana aproximada de 2–4
corridas, varía con la caché y la carga del equipo).

| Criterio | **Brython 3.15.1** | **Pyodide 314.0.8** |
|---|---|---|
| Motor | Intérprete Python→JS (Brython) | CPython 3.14.2 compilado a WASM |
| Versión de Python que reporta | 3.15.0 (`sys.version`) | 3.14.2 |
| Licencia | BSD-3-Clause | MPL-2.0 |
| Archivos nucleares | `brython.min.js` 1,025,107 B + `brython_stdlib.js` 5,093,141 B = **6,118,248 B** (5.83 MiB) | `pyodide.mjs` 17,758 + `pyodide.asm.mjs` 1,250,259 + `pyodide.asm.wasm` 9,597,892 + `python_stdlib.zip` 2,545,550 + `pyodide-lock.json` 119,077 = **13,530,536 B** (12.90 MiB) |
| Peso gzip total | **1,346,081 B** (1.28 MiB) | **6,325,325 B** (6.03 MiB) |
| Arranque directo por HTTP | 434–577 ms | 1,555–1,620 ms |
| Arranque directo por `file://` | 381–577 ms | 1,606–1,700 ms |
| Sandbox HTTP con CORS | Sí; ~375–490 ms en iframe; ~497 ms con Worker | Sí; ~1,639–1,668 ms en iframe |
| Sandbox HTTP sin CORS | Sí (scripts clásicos) | **No**: falla el `import()` ESM de `pyodide.mjs` |
| Sandbox con `file://` | **No** con scripts externos (origen opaco); inlineando todo el runtime en el HTML (6.1 MB) sí ejecuta (~445–466 ms) | **No**: falla el `import()` de `file://` |
| Salida capturable (`stdout`) | Sí (redirigiendo `sys.stdout`) | Sí (`setStdout`) |
| Errores de sintaxis/ejecución | Legibles; incluye línea | Legibles; incluye línea |
| Red y aislamiento | Bloqueada por CSP en iframe y Worker; 0 peticiones externas | Bloqueada por CSP en iframe |
| Límite de tiempo | **Resuelto con Web Worker**: el padre corta a los 2.8 s (prueba con 2.5 s + margen) y sigue respondiendo | Necesitaría Worker + interrupción; no se implementó en el spike |
| Python Nivel 1 | Pasa `print`, variables, `if`, `for`, `range`, listas, diccionarios, comprensiones, funciones, `lambda`, f-strings y `assert` | Igual (CPython completo) |

**Skulpt 1.2.0** (MIT) se consideró como tercer candidato más ligero, pero no
se llevó a la matriz final: Brython y Pyodide ya cubrían el requisito de dos
caminos y Skulpt no ofrecía una ventaja clara de aislamiento/tiempo límite.

## 3. Hallazgo clave: bucle infinito y Web Worker

La primera prueba con Brython directamente en el hilo principal del `iframe`
demostró que un `while True: pass` **congela también a la página padre** en
Firefox: el `setTimeout` del padre no dispara y WebDriver deja de responder.
El `sandbox="allow-scripts"` aísla el acceso al DOM y a las cookies, pero no la
CPU del hilo.

Solución adoptada en el prototipo:

- El `iframe` aislado crea un **Web Worker** desde un `Blob` (la CSP permite
  `worker-src 'self' blob:`).
- El Worker importa `brython.min.js` y `brython_stdlib.js` con `importScripts`
  y ejecuta el código del ejercicio; su `stdout` se captura en Python.
- El resultado vuelve por `postMessage` (Worker → iframe → padre).
- El padre pone un tiempo límite (5 s por defecto): al vencer envía
  `{tipo: 'detener'}` al iframe y retira el marco 300 ms después; el iframe
  termina el Worker con `worker.terminate()`. El padre nunca se congela.

Evidencia: con un bucle infinito y `timeout=2500`, el padre cortó a los
**2801 ms**, retiró el iframe y respondió a un `ping` inmediatamente después.

## 4. Decisión

Se elige **Brython 3.15.1** con las siguientes reglas de arquitectura:

- runtime vendorizado sin modificar en `vendor/brython/` con su `LICENCE.txt`
  (BSD-3-Clause, ver [`LICENCIAS.md`](LICENCIAS.md));
- ejecución del código del usuario en **Web Worker dentro de iframe con
  `sandbox="allow-scripts"`** y CSP:
  `default-src 'none'; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; connect-src 'self' blob:; worker-src 'self' blob:; style-src 'unsafe-inline';`
- comunicación exclusivamente por `postMessage`; el padre no inyecta HTML del
  usuario (solo `textContent`);
- el MVP se sirve por **HTTP local** con `serve.sh` (Python `http.server`); abrir
  con `file://` no permite cargar scripts relativos dentro del iframe sandbox.
  Se comprobó que inlineando el runtime en un HTML de 6.1 MB el `file://`
  sandbox funciona para ejecución normal (~445–466 ms), pero no se adopta como
  camino principal; queda como referencia para la integración futura con OS 0.5
  (F5), donde el visor WebKitGTK podría abrir una copia local o un servidor
  local.
- GitHub Pages es viable para F2: `curl -I` sobre `https://datherx.github.io/`
  devuelve `HTTP/2 200` y `access-control-allow-origin: *`.

**Por qué no Pyodide:** el Nivel 1 no necesita CPython completo; Pyodide pesa
4.7× más comprimido, tarda ~3× más en arrancar, exige CORS/HTTP y también
requiere Worker para el tiempo límite. Si en fases posteriores hiciera falta
CPython real (por ejemplo paquetes científicos), el protocolo `postMessage` del
runner permitiría cambiar el motor sin tocar el núcleo. La licencia MPL-2.0
tendría que documentarse entonces.

## 5. Prototipo y evidencia

- Prototipo: [`../prototipo/fase-0/`](../prototipo/fase-0/) (`index.html`,
  `runner.html`, `vendor/brython/` con Brython 3.15.1 y `LICENCE.txt`).
- Prueba automática: [`../pruebas/fase-0/verifica.py`](../pruebas/fase-0/verifica.py).
  Se ejecutó con:

  ```sh
  GECKODRIVER=/tmp/opencode/codice-f0/geckodriver python3 pruebas/fase-0/verifica.py
  ```

  Resultado (2026-12-27): **OK**, con estas salidas:
  - ejercicio de ejemplo `inf-n1-009` resuelto en iframe aislado con Worker;
  - sonda iframe: `parent_dom`, `localStorage` y `cookie` bloqueados con
    `SecurityError`; `fetch` (CORS y `no-cors`) bloqueado;
  - sonda worker: `document`, `localStorage` y `cookieStore` inexistentes
    (`undefined`); `fetch` bloqueado; 0 peticiones al servidor externo;
  - bucle infinito cortado a los 2801 ms; el padre siguió respondiendo;
  - `SyntaxError: '(' was never closed (línea 1)` y
    `ZeroDivisionError: division by zero` reportados;
  - tiempos: ~497 ms en marco / ~514 ms desde el padre en esa corrida.
- Licencia del runtime: BSD-3-Clause, texto en
  [`prototipo/fase-0/vendor/brython/LICENCE.txt`](../prototipo/fase-0/vendor/brython/LICENCE.txt)
  y resumen en [`LICENCIAS.md`](LICENCIAS.md).

## 6. Consecuencias y pendientes

- **F1** arranca con este runtime: shell estático, motor de ejercicios, banco
  de 16 ejercicios de Informática Nivel 1, editor, pistas, pruebas,
  guardado/exportación y accesibilidad. El runner del MVP debe aceptar el
  código y las pruebas desde el padre por `postMessage`, truncar `stdout` y
  aplicar el mismo patrón Worker + timeout.
- `serve.sh` será la forma documentada de abrir la app (HTTP local en
  `127.0.0.1`); `file://` no es compatible con el sandbox sin inline.
- No se modifica Academia ni se toca `os/`, `distro/` o staging de ISO.
- **F2 cerrada (2026-12-27):** con autorización expresa del usuario se publicó
  la app en `https://datherx.github.io/codice/` desde el repo público
  `datherx/codice` (Pages legacy desde la raíz de `main` con `.nojekyll`). El
  runtime Brython en Worker + iframe aislado se mantiene sin cambios.
