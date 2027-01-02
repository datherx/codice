# Pruebas — DatherX Códice (F1, F2 y 404 propia)

> **Actualizado:** 2027-01-01. Resultados de las corridas de cierre de F1 y F2
> (2026-12-27) y de la 404 propia (2027-01-01) con Firefox 162.0.2,
> Node v26.15.1 y Python 3.14.10 en el host Arch.

Las pruebas no necesitan internet: el servidor de pruebas escucha solo en
`127.0.0.1` con un puerto libre. Desde F2, `.github/workflows/ci.yml` repite en
GitHub Actions las pruebas estáticas (Node, sintaxis y `tidy`), la suite de
navegador con Firefox oficial y el contraste WCAG AA en cada push a `main`, pull
request y ejecución manual.

## 1. Comandos

Desde `~/Proyectos/datherx/codice`:

```sh
# Suite Node (esquema, almacenamiento, banco, ejercicios y estática)
node --test pruebas/node/*.test.js

# Suite de navegador: Firefox real + servidor HTTP local (sin geckodriver)
python3 pruebas/navegador/ejecutar.py

# Opciones útiles de la suite de navegador
python3 pruebas/navegador/ejecutar.py --lista
python3 pruebas/navegador/ejecutar.py --solo soluciones
python3 pruebas/navegador/ejecutar.py --capturas /tmp/opencode/codice-f1/capturas

# Contraste WCAG AA real (incluye degradados y fondos compuestos)
python3 pruebas/navegador/contraste.py

# Sintaxis y HTML
for f in js/*.js contenido/informatica/nivel-1.js pruebas/soluciones/soluciones.js; do node --check "$f"; done
tidy -qe index.html runner.html 404.html

# Regresión de la Fase 0 (requiere geckodriver)
GECKODRIVER=/tmp/opencode/codice-f0/geckodriver python3 pruebas/fase-0/verifica.py
```

Requisitos: `firefox` en `PATH`, `node`, `python3` (solo biblioteca estándar) y,
para `tidy`/F0, `tidy` y `geckodriver`. La suite de navegador habla Marionette
directamente (`pruebas/navegador/marioneta.py`), así que no necesita geckodriver.

## 2. Suite Node — `pruebas/node/*.test.js`

Runner: `node:test` con `node:assert/strict`. `apoyo/cargar.js` carga en un
contexto `vm` los módulos clásicos (`nucleo`, `banco`, `almacenamiento`,
`contenido/informatica/nivel-1.js`).

| Archivo | Qué comprueba |
|---|---|
| `esquema.test.js` | Constantes y estado inicial; el módulo `informatica-n1` valida; 16 ids correlativos sin duplicados; distribución 12 código / 4 concepto sobre 6 fichas; pistas, fuentes y pruebas consistentes; variantes de respuesta corta y límites; `validarModulo` rechaza módulos rotos sin lanzar; `pruebas/soluciones/soluciones.js` cubre los 16 ejercicios y cada incorrecta de verdad falla. |
| `almacenamiento.test.js` | Guardar/cargar con la clave `datherx_codice_v1`; exportar JSON legible y reimportable; rechazo de vacío, JSON roto, tamaño > 100 KB y tipos incorrectos; validación estricta (campos faltantes, extra, esquema/versión, ejercicios desconocidos, pistas fuera de rango); importar válido reemplaza y persiste, inválido no toca el avance; modo en memoria sin `localStorage` o con fallos; avance dañado se descarta con aviso y se puede sobrescribir; borrar limpia clave, aviso y memoria. |
| `banco.test.js` | `obtener`, `posicion`, `siguiente`; grupos en orden de ficha; título y enlace a Academia; `resumen` por estado; `estadoVisual` y normalización de respuestas cortas; utilidades de `nucleo`. |
| `estatica.test.js` | `index.html`: CSP exacta sin red, sin `<style>`, `style=`, scripts inline, manejadores `on*`, `javascript:`, `http://` ni `target="_blank"`; recursos locales existentes; enlaces externos solo a `https://datherx.github.io/…`. `404.html`: página propia con `lang="es-MX"`, `noindex`, sin canonical, CSP con `script-src 'none'`, sin scripts, estilos ni manejadores inline, un solo `h1`, `main#contenido`, recursos `/codice/…` existentes, enlaces solo al ecosistema y estilos `.pagina-error`/`.error-404*` en el CSS. JS propio: prohibidos `eval`, `new Function`, `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `fetch`, `XMLHttpRequest`, `WebSocket`, `sendBeacon`, `EventSource`, `document.cookie`, `indexedDB`, `sessionStorage`, `.style.*`, `allow-same-origin` y `http://`; `localStorage` solo en `almacenamiento.js`. Sintaxis válida de todos los JS y del script de `runner.html`. CSP de `runner.html` sin red; Brython en Worker, protocolo, `worker.terminate()`, `LIMITE_PYTHON`, `LIMITE_SALIDA`, truncado y `importScripts`. `runtime.js`: sandbox solo scripts, cola, `detener`, tiempo límite y destrucción. CSS: 5 fuentes locales, sin `@import` ni URLs externas, movimiento reducido, paleta, `:focus-visible`, áreas ≥ 44 px, `.marco-aislado`, `[hidden]`. Licencias: SHA-256 de Brython, `LICENCE.txt` BSD-3-Clause de Pierre Quentel, OFL de Inter y Space Grotesk, GPL-3.0 en `LICENSE`, `docs/LICENCIAS.md` con las fuentes y `docs/ARQUITECTURA.md`/`docs/PRUEBAS.md` presentes y coherentes. |

Resultado de cierre: **32 pruebas, 32 OK, 0 fallos** (~0.1 s).

## 3. Suite de navegador — `pruebas/navegador/ejecutar.py`

Cómo funciona:

- `servidor.py` (`ServidorPruebas`) sirve el repositorio por HTTP en `127.0.0.1`
  con puerto libre, `Cache-Control: no-store` en todo, 404 para
  `/favicon.ico`, y **registra cada ruta pedida**. A `/index.html` (y `/`) le
  inyecta antes de `</head>` un único `<script src="/__prueba__/captura.js">`
  (script externo local, permitido por la CSP real de la app; el `index.html` del
  repo no se modifica). `captura-errores.js` guarda en
  `window.__erroresPrueba` los `error`, `unhandledrejection` y `console.error`;
  cada prueba debe terminar con la lista vacía.
- `Servidor404` (en el mismo `servidor.py`) sirve el repo bajo `/codice/` e
  imita GitHub Pages: las rutas inexistentes responden HTTP 404 con el contenido
  de `404.html`, `/codice/404.html` directo responde 200 y registra cada petición
  y su código.
- `marioneta.py` (`Cliente`) lanza un Firefox headless propio con perfil temporal,
  se conecta a Marionette por TCP y expone `navegar`, `js`, `js_async`, `teclas`,
  `captura`, `ventana` y `descargas`.
- `ejecutar.py` define `Contexto` (navegación por hash, `fresh()`, `responder()`,
  `probar()`/`esperar_resultado()`, lectura de estado local, píldoras, progreso,
  tarjetas, diálogo, importación con `DataTransfer` + `File` + `change`,
  descarga del respaldo, medición de objetivos ≥ 44 px y de desbordes) y 17 casos.
- Las soluciones correctas e incorrectas se cargan de
  [`../pruebas/soluciones/soluciones.js`](../pruebas/soluciones/soluciones.js)
  ejecutándolo con Node y pasándolas a la página como argumentos de
  `WebDriver:ExecuteScript`.
- `marco-320.html` carga `/index.html` en un iframe de 320 px reales, porque
  Firefox headless no permite ventanas menores de 500 px; se usa para comprobar
  desbordes a 320 px.

Casos (17/17 OK en ~43 s):

1. **Arranque:** portada con 16 tarjetas y 6 grupos, un solo `h1`, `<progress>`
   nativo en 0/16 y detalle de conteos, CSP estricta, scripts/hojas locales,
   fuentes locales cargadas (`Space Grotesk` 700 e `Inter` 400), 0 cookies, 0
   claves de `localStorage`, 0 iframes, enlaces externos solo del ecosistema,
   isotipo decorativo con `alt=""`, objetivos ≥ 44 px.
2. **Concepto:** 001/002/003; sin selección avisa y no guarda; fallo y acierto;
   normalización de ` 2,048 ` y `2048 BYTES`; persistencia tras recargar; chip y
   tarjetas; resultado previo al volver; reinicio con diálogo y borrado de la
   entrada.
3. **Pistas y reinicio:** pistas de una en una (estado «Con pistas usadas»), no se
   borran al escribir; el diálogo de reinicio se cancela con Escape o Cancelar sin
   tocar nada; Aceptar restaura texto inicial, pistas y estado; resolver con una
   pista deja «Resuelto con pistas» también en la portada.
4. **Código:** editor con `wrap="off"`, `maxlength=20000`, números de línea,
   `Control+Enter`; prueba fallida, prueba correcta con salida y tiempo; al volver
   se recuperan editor, resultado previo y botón Siguiente; 006 falla con
   `NameError` antes de las pruebas; 007 usa f-string; error de sintaxis con
   `SyntaxError` y línea.
5. **Bucle infinito:** durante la ejecución el padre responde, el botón muestra
   «Ejecutando…» y el iframe `sandbox="allow-scripts"` existe; a los ~5 s se
   reporta `timeout` con mensaje, se retira el iframe y luego una solución válida
   se ejecuta y resuelve con normalidad.
6. **Salida truncada:** `print(total)` + `print('a' * 5000)` deja exactamente 4000
   caracteres visibles, aviso «La salida se truncó a 4000 caracteres.» y etiqueta
   «Salida del programa».
7. **16 soluciones correctas:** todas `ok` (pruebas de código todas en verde con
   2+ pruebas y tiempo; concepto con 1 prueba); chip «Resuelto»; 016 muestra
   «Volver al inicio»; portada en 16/16 con el detalle correcto; persiste tras
   recargar.
8. **16 respuestas incorrectas:** todas `error` con mensaje legible; las de código
   con al menos una prueba fallida; las de concepto con «Respuesta incorrecta.»;
   todas quedan en progreso y la portada en 0/16 con 16 en progreso.
9. **Datos:** exportar descarga `codice-respaldo-YYYY-MM-DD.json` con JSON legible
   e igual al estado; borrar todo pide confirmación (Cancelar conserva, Aceptar
   limpia clave y anuncia); importar el respaldo restaura avance y pista;
   se rechazan JSON roto, esquema inválido y archivo > 100 KB sin tocar el avance.
10. **Almacenamiento corrupto:** `{roto` en `localStorage` muestra el aviso
    «dañado» (`role="status"`, portada en 0/16); al guardar se sobrescribe y el
    aviso desaparece; persiste tras recargar; esquema incorrecto también avisa.
11. **Privacidad y aislamiento:** 0 cookies, 0 formularios, 0 `target="_blank"`,
    recursos solo del mismo origen; tras ejecutar 005 existe
    `iframe#marco-ejecucion` con `sandbox="allow-scripts"`, `aria-hidden="true"`,
    `tabindex="-1"`, y el padre **no** puede leer su `contentDocument`; el servidor
    registró `/runner.html`, `/vendor/brython/brython.min.js`,
    `/vendor/brython/brython_stdlib.js` y ninguna ruta externa.
12. **Accesibilidad:** tierras `header`/`nav`/`main`/`footer`, un `h1`, botones
    `type="button"`, controles etiquetados, `img` con `alt`, ids únicos; enlace
    «Saltar al contenido» visible al enfocar, ≥ 44 px, enfoca `#contenido` y no
    cambia el hash; etiqueta de opción marca el radio; Enter en respuesta corta
    resuelve; `Ctrl+Enter` real en el editor resuelve 008; anuncios en
    `aria-live`; objetivos ≥ 44 px en inicio, concepto, código y resultado.
13. **Movimiento reducido:** por defecto `data-reducir-movimiento="no"`, animación
    `.vista` activa; al activar la preferencia pasa a `si`, animación `none`,
    transiciones `0s`, se guarda en `preferencias.reducirMovimiento`, se anuncia
    y persiste al recargar; al desactivar vuelve a `no`.
14. **Rutas:** ejercicio inexistente («Ejercicio no encontrado», `data-vista` =
    `no-encontrada`), ruta rara («Página no encontrada»), enlace directo con carga
    completa a `#/ejercicio/inf-n1-008` y regreso con «Inicio».
15. **Responsive:** 1440 px (dos columnas, sin desbordes), 500 px (una columna,
    sin desbordes) y 320 px dentro del marco real en portada, 001, 002, 005 y 015,
    incluida una ejecución completa de 015 en el marco; 0 errores JS en el marco.
16. **Código aislado del worker** (prueba «recuperación de datos: estado corrupto
    en memoria y aviso de error de entorno»): `from browser import window` en el
    código del usuario falla de forma controlada (`error` antes de las pruebas),
    no cambia el título padre ni deja efectos, sin cookies.
17. **404 propia** (`404.html`): una ruta inexistente responde HTTP 404 con la
    página propia (`lang="es-MX"`, título «Página no encontrada — DatherX Códice»,
    un `h1`, `main#contenido`, `noindex`, 0 scripts), isotipo y hoja
    `/codice/css/codice.css` cargados (HTTP 200), fuentes locales Space Grotesk,
    botones a `/codice/` y a Laboratorios de Academia, enlaces solo al
    ecosistema, 0 recursos externos y sin desborde horizontal; `404.html` directo
    responde 200; ruta anidada con query y ancla conserva la URL y resuelve las
    rutas absolutas `/codice/…`; a 500 px y en marco real de 320 px no hay
    desborde y todos los objetivos táctiles miden ≥ 44 px.

Resultado de cierre: **17/17 pruebas OK, 0 fallos** en 42.4 s. Las capturas
revisadas (1440, 500 y 320) se guardan en `/tmp/opencode/codice-f1/capturas/` y
las de la 404 propia (`09-404-1440.png`, `10-404-500.png`) en
`/tmp/opencode/codice-404/capturas/` (temporales, fuera del repo).

## 4. Contraste WCAG AA real — `pruebas/navegador/contraste.py`

Recorre 16 vistas/estados (portada 1440 y 500, opción múltiple correcta e
incorrecta, código inicial/con pista/error de sintaxis/pruebas fallidas/correcto,
diálogo, respuesta corta, mensaje de error, movimiento reducido y la 404 propia a
1440 y 500) y calcula el contraste de cada texto visible contra su fondo
efectivo, componiendo capas, opacidad y degradados (se evalúan los extremos de
luminancia). Umbrales AA: 4.5:1 normal y 3:1 título grande.

Resultado de cierre: **760 textos medidos, mínimo 6.47:1, 0 fallos AA** (el
mínimo corresponde a textos secundarios sobre panel; los botones y chips dorados
con texto ónix superan 7:1; en la 404 propia el mínimo es 6.7:1).

## 5. Evidencia de cierre de F1 (2026-12-27)

| Comprobación | Resultado |
|---|---|
| `node --test pruebas/node/*.test.js` | 31/31 OK |
| `python3 pruebas/navegador/ejecutar.py` | 16/16 OK · 42.5 s |
| `python3 pruebas/navegador/contraste.py` | 720 textos · mínimo 6.47:1 · 0 fallos |
| `tidy -qe index.html` | 0 errores y 0 avisos |
| `node --check` (JS de app, contenido, soluciones) | OK |
| `GECKODRIVER=… python3 pruebas/fase-0/verifica.py` | OK (regresión F0) |
| Capturas 1440 / 500 / 320 | revisadas, sin desbordes ni recortes |

## 6. Evidencia de publicación F2 (2026-12-27)

| Comprobación | Resultado |
|---|---|
| Repo público | `https://github.com/datherx/codice`, rama `main`, commit inicial de F2 `07c5aa1` |
| GitHub Pages | legacy desde `main` en `/`, `.nojekyll`, HTTPS forzado, estado `built` (run `52215455127`) |
| URL publicada | `https://datherx.github.io/codice/` · HTTP/2 200 · `content-type: text/html; charset=utf-8` |
| Workflow `pruebas` (run `52215450641`) | `estaticas` OK (Node 31/31, sintaxis JS/Python, `tidy -qe`) y `navegador` OK (Firefox oficial, 16/16 y contraste AA) |
| Hashes en vivo | 18/18 archivos comparados (shell, CSS, JS, contenido, Brython, fuentes, isotipo, docs) con HTTP 200 y SHA-256 idénticos al local |
| App publicada (Firefox 162 real vía Marionette) | título correcto, 16 ejercicios, `inf-n1-001` resuelto `ok`, `inf-n1-006` ejecutado con Brython `ok` (2/2 pruebas), avance guardado en `localStorage`, 0 peticiones externas, sin cookies |

## 7. Mantenimiento

- **Añadir o cambiar ejercicios:** edita
  `contenido/informatica/nivel-1.js`, agrega su entrada `{ correcta, incorrecta }`
  en `pruebas/soluciones/soluciones.js` y actualiza los conteos fijos de
  `pruebas/node/esquema.test.js`, `banco.test.js` y (si cambia el total) las
  expectativas de `ejecutar.py`. Vuelve a correr ambas suites y el contraste si
  tocaste estilos.
- **Cambiar CSP, HTML o JS:** `estatica.test.js` falla a propósito ante scripts
  inline, `style=`, `innerHTML`, red, `localStorage` fuera de `almacenamiento.js`,
  `allow-same-origin`, etc.
- **CI:** `.github/workflows/ci.yml` ejecuta en GitHub Actions lo mismo que la
  sección 1: job `estaticas` (suite Node, `node --check`, `py_compile`, `tidy -qe`
  sobre `index.html`, `runner.html` y `404.html`) y job `navegador` (Firefox
  oficial descargado de Mozilla, suite Marionette y contraste). Si se añade una
  prueba nueva, ambos caminos deben seguir pasando; no requiere secretos ni
  permisos de escritura.
- **Pendiente fuera de F1:** prueba en WebKitGTK/OS 0.5 (F5), segundo módulo (F4),
  más ejercicios y simuladores (F3) y revisión por persona competente/estudiantes.

## 8. Evidencia de la 404 propia (2027-01-01)

| Comprobación | Resultado |
|---|---|
| `node --test pruebas/node/*.test.js` | 32/32 OK |
| `python3 pruebas/navegador/ejecutar.py` | 17/17 OK · 42.4 s |
| `python3 pruebas/navegador/contraste.py` | 760 textos · mínimo 6.47:1 · 0 fallos (404: 20 textos, mínimo 6.7:1) |
| `tidy -qe index.html runner.html 404.html` | 0 errores |
| 404 local (Firefox real, `Servidor404`) | ruta inexistente HTTP 404 con la página propia; `404.html` directo 200; ruta anidada con query/ancla conserva URL; 0 scripts; 0 recursos externos; 320 px en marco sin desbordes; objetivos ≥ 44 px |
| Capturas revisadas | `/tmp/opencode/codice-404/capturas/09-404-1440.png` y `10-404-500.png` (temporales) |
| GitHub Pages | `404.html` en la raíz del repo; Pages de proyecto lo sirve con HTTP 404 en rutas inexistentes bajo `/codice/` (mismo patrón verificado en MONARCA y Academia) |
