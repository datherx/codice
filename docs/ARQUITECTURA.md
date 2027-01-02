# Arquitectura — DatherX Códice (MVP F1)

> **Actualizado:** 2027-01-01 (404 propia sumada a F2). En vivo en <https://datherx.github.io/codice/> · repo <https://github.com/datherx/codice>.
> Complementa [`PLAN.md`](PLAN.md), [`FASE-0.md`](FASE-0.md) y [`PRUEBAS.md`](PRUEBAS.md).

## 1. Panorama

DatherX Códice es una aplicación **estática** (HTML, CSS y JavaScript sin framework,
sin bundler y sin compilación) para practicar ejercicios ligados a fichas de DatherX
Academia. El primer módulo es **Códice · Informática · Nivel 1**, con 16 ejercicios
`inf-n1-001` … `inf-n1-016` sobre seis fichas de Academia.

- **Sin servidor propio:** el contenido se carga como JS estático; no hay `fetch`,
  `XMLHttpRequest` ni backend. El único HTTP necesario es el archivo local que sirve
  la carpeta (p. ej. `./serve.sh`) porque el sandbox de ejecución no funciona en
  `file://` (ver [`FASE-0.md`](FASE-0.md)). La web publicada en GitHub Pages requiere
  internet para abrirse; para uso sin conexión se descarga el repositorio y se sirve
  con `./serve.sh`.
- **Sin cuentas, cookies, analítica ni red:** la CSP de `index.html` es
  `connect-src 'none'` y las pruebas de navegador comprueban 0 peticiones externas.
- **Progreso local:** una sola clave de `localStorage`, `datherx_codice_v1`, con
  exportación e importación JSON validadas.
- **Ejecución aislada:** el código Python del usuario corre en `runner.html` dentro
  de un `iframe` con `sandbox="allow-scripts"` (sin `allow-same-origin`), en un Web
  Worker con Brython 3.15.1 vendorizado, con CSP sin red y límite de 5 s.

## 2. Estructura de archivos

```text
codice/
├── index.html                     shell de la app (CSP estricta, sin inline)
├── runner.html                    marco aislado de ejecución (Brython + Worker)
├── 404.html                       página propia de error (GitHub Pages la sirve con HTTP 404)
├── serve.sh                       servidor HTTP local para probar
├── css/
│   └── codice.css                 estilos ónix/oro/hueso, responsive, reduced-motion
├── js/
│   ├── nucleo.js                  constantes, validaciones, normalización, estados
│   ├── banco.js                   valida módulos y expone el banco de ejercicios
│   ├── almacenamiento.js          esquema v1, validación, exportar/importar, almacén
│   ├── runtime.js                 puente con el iframe aislado, cola y timeout
│   ├── interfaz.js                vistas: inicio, ejercicio, resultado, pistas, 404
│   └── app.js                     arranque, router hash, diálogo, respaldo, preferencias
├── contenido/
│   └── informatica/nivel-1.js     16 ejercicios (registro de módulo, JS estático)
├── vendor/brython/                brython.min.js, brython_stdlib.js, LICENCE.txt
├── assets/
│   ├── isotipo.svg
│   └── fuentes/                   Space Grotesk, Inter + OFL-*.txt
├── pruebas/
│   ├── node/                      esquema, almacenamiento, banco, banco de ejercicios, estática
│   ├── navegador/                 Firefox real vía Marionette + servidor HTTP local
│   ├── soluciones/soluciones.js   respuesta correcta e incorrecta por ejercicio
│   └── fase-0/verifica.py         prueba del prototipo F0 (se conserva)
├── prototipo/fase-0/              prototipo congelado de F0
├── docs/                          PLAN, FASE-0, ARQUITECTURA, PRUEBAS, LICENCIAS
├── LICENSE                        GPL-3.0-or-later
└── README.md
```

Todo el JS propio es **clásico en IIFE** (`(function (global) { 'use strict'; … })`)
y cuelga sus APIs de `globalThis.Codice`. No hay módulos ES ni imports, de modo que
funciona igual servido por HTTP local que dentro de otros documentos; los scripts se
cargan en `index.html` en este orden: `nucleo`, `banco`, `almacenamiento`, `runtime`,
`contenido/informatica/nivel-1`, `interfaz`, `app`.

## 3. Núcleo, banco y contenido

### 3.1 `js/nucleo.js` — `Codice`

Constantes y utilidades sin DOM:

- `VERSION = '1.0.0'`, `PROTOCOLO = 1`.
- `CLAVE_ALMACEN = ESQUEMA = 'datherx_codice_v1'`.
- `TIEMPO_LIMITE_MS = 5000`, `MAX_CODIGO = 20000`, `MAX_SALIDA = 4000`.
- `TIPOS`, `ESTADOS` y `estadoVisual(entrada)`: `sin_empezar`, `en_progreso`,
  `con_pistas`, `resuelto`; al resolver con pistas la etiqueta es «Resuelto con pistas».
- `normalizarRespuestaCorta(texto)`: minúsculas, sin acentos (NFD), espacios
  colapsados y sin comas de millares entre dígitos (`2,048` → `2048`).
- `formatearMs`, `enlaceFicha(ficha)` (URL de la ficha en
  `https://datherx.github.io/datherx/academia/<slug>.html`).
- `registrarModulo(modulo)`: los archivos de `contenido/` se registran al cargarse.

### 3.2 `js/banco.js` — `Codice.banco`

`Codice.banco.crear()` (o `crear(modulos)`) toma los módulos registrados, los valida y
devuelve un banco con:

- `ok`, `errores`, `modulo`, `ejercicios` (en orden), `total()`, `ids()`,
  `obtener(id)`, `posicion(id)`, `siguiente(id)`, `grupos()` (agrupados por ficha en
  el orden declarado), `tituloFicha(id)`, `resumen(estado)` y `estadoVisual`.
- La validación rechaza ids duplicados o fuera de patrón, tipos desconocidos,
  opciones/correctas inconsistentes, ejercicios de código sin pruebas o pistas,
  respuestas cortas vacías, fichas inexistentes y enlaces externos no permitidos.

### 3.3 `contenido/informatica/nivel-1.js`

Registra un módulo `informatica-n1` con 6 fichas y 16 ejercicios. Distribución:

| Ficha | Ejercicios | Tipo |
|---|---|---|
| `representacion-de-datos` | `inf-n1-001`, `inf-n1-002` | opción múltiple, respuesta corta |
| `algoritmos-y-pseudocodigo` | `inf-n1-003`, `inf-n1-004` | opción múltiple, respuesta corta |
| `primer-programa-python` | `inf-n1-005` … `inf-n1-007` | código Python |
| `control-de-flujo` | `inf-n1-008` … `inf-n1-010` | código Python |
| `funciones-y-modularidad` | `inf-n1-011` … `inf-n1-013` | código Python |
| `colecciones-basicas` | `inf-n1-014` … `inf-n1-016` | código Python |

Cada ejercicio declara `id`, `disciplina`, `nivel`, `ficha`, `titulo`, `tipo`,
`enunciado`, `pistas` (2 o 3) y, según el tipo: `opciones`/`correcta`,
`respuestas_aceptadas` o `runtime: 'python'`/`inicio`/`pruebas[]`. Para añadir otro
módulo basta crear `contenido/<disciplina>/<nivel>.js` y registrarlo (o incluir el
script en `index.html`); la interfaz, el almacén y el runtime no cambian.

## 4. Almacenamiento local (`js/almacenamiento.js`)

### 4.1 Esquema `datherx_codice_v1`

```json
{
  "esquema": "datherx_codice_v1",
  "version": 1,
  "preferencias": { "reducirMovimiento": false },
  "ejercicios": {
    "inf-n1-005": { "estado": "resuelto", "respuesta": "precio = 25\n…", "pistas": 0 }
  }
}
```

- Clave única: `datherx_codice_v1`. `localStorage` solo se toca en este módulo
  (`global.localStorage` con `try/catch`); el resto de la app usa el almacén.
- Validación estricta (`validar` / `importarTexto`): exige las cuatro claves raíz y
  ninguna extra; `esquema` y `version` exactos; `preferencias.reducirMovimiento`
  booleano; `ejercicios` con ids conocidos del banco, `estado` en
  `en_progreso | resuelto`, `respuesta` texto ≤ 20 000 caracteres y `pistas` entero
  entre 0 y el total del ejercicio. Tamaño máximo del archivo: **100 KB**
  (`MAX_BYTES = 102400`). Hasta 200 entradas.
- `exportar(estado)` produce JSON con sangría de 2 espacios y salto final. La app lo
  descarga como `codice-respaldo-YYYY-MM-DD.json` con un Blob local.
- `crearAlmacen({ storage, ids, pistasDe, clave })`: si `localStorage` falla, está
  lleno o no existe, el avance vive **en memoria** durante la pestaña y se muestra el
  aviso correspondiente (`#aviso-almacenamiento`, `role="status"`). Un avance dañado
  se descarta con aviso («El avance guardado estaba dañado…») y el siguiente guardado
  sobrescribe la clave.
- `importar` valida antes de reemplazar: un respaldo inválido nunca toca el avance.
- «Borrar todo» pide confirmación con un `<dialog>` nativo y elimina la clave.

## 5. Ejecución aislada (`js/runtime.js` + `runner.html`)

```text
app.js (padre, CSP script-src 'self')
  └─ iframe#marco-ejecucion  sandbox="allow-scripts"  src="runner.html"
       └─ runner.html (CSP sin red)  →  Web Worker (Blob)  →  Brython 3.15.1
```

- **Padre:** `runtime.crear({ document, ventana, urlRunner: 'runner.html', contenedor })`
  crea el `iframe#marco-ejecucion` **de forma perezosa** la primera vez que se pulsa
  Probar. El iframe mide 1×1 px, está fuera de pantalla (`.marco-aislado`),
  `aria-hidden="true"` y `tabindex="-1"`. Se le asigna `sandbox="allow-scripts"`
  (sin `allow-same-origin`), por lo que el padre no puede leer su DOM y viceversa.
- **CSP de `runner.html`:** `default-src 'none'; script-src 'self' 'unsafe-inline'
  'unsafe-eval' blob:; connect-src 'self' blob:; worker-src 'self' blob:;
  style-src 'unsafe-inline';`. Sin conexiones externas.
- **Protocolo versionado 1** por `postMessage` (`*`, porque el origen del sandbox es
  opaco). Mensajes: `listo` (runner al padre al cargar), `ejecutar` (código, pruebas
  e `id`), `resultado` (datos + `ms_worker`), `detener` (padre al runner) y
  `detenido`. El padre solo acepta mensajes cuya `source` es el `contentWindow` del
  marco.
- **Brython en Worker:** el runner incrusta el harness Python en
  `<script type="text/plain" id="harness-python">` y sustituye `__DATOS__` por el
  JSON recibido. Crea un Worker desde un Blob que hace `importScripts` de
  `vendor/brython/brython.min.js` y `brython_stdlib.js`; cada ejecución recrea el
  Worker (`terminarWorker()` + `crearWorker()`) para partir de un entorno limpio.
- **Captura de resultados:** el harness ejecuta el código con
  `compile(codigo, "<codigo>", "exec")` y `exec` capturando `sys.stdout`. Si hay
  error de sintaxis devuelve `tipo_error: "sintaxis"` con
  `SyntaxError: … (línea N)`; un error de ejecución devuelve `tipo_error:
  "ejecucion"` y `Nombre: mensaje` (p. ej. `NameError: name 'mensaje' is not
  defined`). Si la ejecución inicial pasa, corre cada prueba en el mismo espacio de
  nombres con `salida` ya definida (texto de stdout), captura el resultado por prueba
  (`ok`, `mensaje`, `salida` opcional) y exige que todas pasen. La salida se trunca a
  **4000 caracteres** (`LIMITE_SALIDA`) y se marca `truncada: true`; la interfaz
  añade el aviso «La salida se truncó a 4000 caracteres.».
- **Tiempo límite:** 5 s por ejecución (`C.TIEMPO_LIMITE_MS`). Al vencer, el padre
  envía `detener`, el runner llama a `worker.terminate()` y responde `detenido`; si
  no llega en 300 ms (`ESPERA_DETENCION_MS`), el padre destruye el iframe de todos
  modos. El resultado es `timeout: true` con el mensaje «Tiempo de espera agotado (5
  s): se detuvo la ejecución…». La página padre sigue respondiendo durante el bucle.
  Si el iframe no envía `listo` en 8 s (`ESPERA_ARRANQUE_MS`), se informa que no se
  pudo iniciar el entorno (p. ej. si se abrió con `file://`).
- **Cola:** las ejecuciones se serializan; `destruir()` cancela lo pendiente y retira
  el iframe (también se llama en `pagehide`).
- **Por qué HTTP local:** con `file://` el iframe tiene origen `null` y la CSP
  `script-src 'self'` no carga los scripts del runner; por eso se usa `./serve.sh`
  (ver `docs/FASE-0.md`).

## 6. Interfaz y flujo (`js/interfaz.js`, `js/app.js`)

### 6.1 Rutas

| Hash | Vista | Título |
|---|---|---|
| `#/` o vacío | Inicio: avance, 6 grupos, 16 tarjetas | `Códice · Informática · Nivel 1 · Fundamentos — DatherX Códice` |
| `#/ejercicio/<id>` | Ejercicio existente | `<título> · <id> — DatherX Códice` |
| `#/ejercicio/<id>` inexistente | «Ejercicio no encontrado» | `Ejercicio no encontrado — DatherX Códice` |
| cualquier otro hash | «Página no encontrada» | `Página no encontrada — DatherX Códice` |

`body[data-vista]` refleja `inicio`, `ejercicio` o `no-encontrada`. El router
escucha `hashchange`, no usa History API y funciona con enlaces directos y recarga.

### 6.2 Inicio

- Cabecera propia (`h1` único), chips de conteo (12 de código, 4 de concepto, 6
  fichas), panel «Tu avance» con `<progress id="progreso-barra" max="16">`, texto
  `0 / 16`, detalle «N de 16 resueltos · N en progreso · N con pistas · N sin
  empezar», preferencia de movimiento reducido, exportar/importar/borrar todo y el
  contenedor `#mensaje-datos`.
- Tarjetas `.tarjeta-ejercicio` con `data-id`, enlace al hash del ejercicio, título,
  tipo, chip de estado y, si hay pistas usadas, «N pista(s) usada(s)». Clases
  `estado-sin_empezar`, `estado-en_progreso`, `estado-con_pistas`, `estado-resuelto`.

### 6.3 Ejercicio

- `#vista-ejercicio[data-id][data-tipo]`; encabezado con migas «Volver al inicio»,
  posición «Ejercicio N de 16», título, tipo y chip de estado.
- Columna principal: enunciado, respuesta (editor de código con números de línea,
  `textarea#editor-codigo` `wrap="off"` `maxlength="20000"`, opciones de radio
  `#opcion-N` con `<label for>`, o `#respuesta-corta`) y botones **Probar**
  (`#btn-probar`), **Reiniciar ejercicio** (`#btn-reiniciar`). `#btn-siguiente`
  permanece oculto hasta resolver y en el último ejercicio dice «Volver al inicio».
- Columna lateral: pistas reveladas de una en una (`#btn-pista`, `#pistas-lista`),
  texto de ayuda y tarjeta «Ficha relacionada» con el enlace externo a Academia
  (`target` no se usa; se abre en la misma pestaña solo si se elige).
- **Autoguardado:** cada `input`/`change` guarda borrador (`estado: 'en_progreso'`),
  respuesta y pistas; revelar una pista guarda `pistas` y marca «Con pistas usadas».
- **Resultado (`#resultado`, `role="region"`, `aria-live="polite"`):** estados
  `previo` (al volver a un ejercicio con avance), `ejecutando`, `ok`, `error`,
  `timeout` y `aviso`. Muestra título, conteo «X de N pruebas pasan.», lista de
  pruebas con marca Pasa/Falla y mensaje, salida del programa, tiempo total y del
  motor, y avisos (p. ej. truncado). Los mensajes se construyen con `textContent` y
  nodos del DOM; nunca `innerHTML`.
- **Atajos:** `Ctrl+Enter` en el editor ejecuta las pruebas; `Enter` en respuesta
  corta también. La respuesta corta se normaliza antes de comparar.
- **Reiniciar:** abre el `<dialog>` nativo con «Cancelar» / «Reiniciar»; Escape o
  Cancelar no borran nada; Aceptar borra la entrada, restaura el texto inicial, las
  pistas y el resultado, y devuelve el foco.

### 6.4 App (`js/app.js`)

- Crea el banco (`Codice.banco.crear()`), el almacén con `ids`, `pistasDe` y
  `almacenamiento.crearAlmacen`, y el runtime perezoso.
- Si el banco no valida, muestra una vista de error de contenido en lugar de la app.
- Exporta con `Blob` + `<a download>` (`#enlace-descarga`), importa leyendo el archivo
  con `FileReader` tras comprobar tamaño (≤ 100 KB) y extensión/lectura, y confirma
  con el diálogo nativo.
- Aplica `preferencias.reducirMovimiento` a `html[data-reducir-movimiento="si"]` y
  escucha `prefers-reduced-motion` como valor inicial.
- Anuncia cambios en `#anuncios` (`aria-live="polite"`, `aria-atomic="true"`): pista
  revelada, resultado, reinicio, importación/borrado, preferencia.
- El enlace «Saltar al contenido» enfoca `main#contenido` (`tabindex="-1"`).

## 7. Seguridad, privacidad y accesibilidad

- **CSP de `index.html`:** `default-src 'self'; img-src 'self'; font-src 'self';
  style-src 'self'; script-src 'self'; connect-src 'none'; frame-src 'self';
  object-src 'none'; base-uri 'none'; form-action 'none';`. No hay `<style>`,
  `style=`, scripts inline, manejadores `on*`, `javascript:`, `target="_blank"` ni
  URLs `http://` en el HTML.
- **JS propio:** sin `eval`, `new Function`, `innerHTML`, `outerHTML`,
  `insertAdjacentHTML`, `document.write`, `fetch`, `XMLHttpRequest`, `WebSocket`,
  `sendBeacon`, `EventSource`, `document.cookie`, `indexedDB`, `sessionStorage` ni
  `.style.*`; `localStorage` solo en `js/almacenamiento.js`. Lo verifican las pruebas
  estáticas en Node.
- **Enlaces externos:** solo los tres del ecosistema, sin `target="_blank"`:
  Academia y Portal en `index.html`, más la ficha por ejercicio
  (`https://datherx.github.io/datherx/academia/<slug>.html`).
- **Accesibilidad:** un solo `h1` por vista, tierras `header`/`nav`/`main`/`footer`,
  foco visible (`:focus-visible`), áreas táctiles ≥ 44 px, etiquetas explícitas en
  todos los controles, `aria-keyshortcuts="Control+Enter"`, regiones `aria-live`,
  diálogo nativo con foco atrapado por el navegador, contraste AA real medido
  (mínimo 6.47:1 en las vistas probadas; ver [`PRUEBAS.md`](PRUEBAS.md)).
- **Movimiento reducido:** se respeta `@media (prefers-reduced-motion: reduce)` y la
  preferencia local `html[data-reducir-movimiento="si"]`; desactiva la animación de
  entrada (`.vista`) y las transiciones.
- **Responsive:** rejilla de dos columnas en escritorio que pasa a una columna en
  menos de 900 px; cabecera adaptable; probado a 1440, 500 y 320 px sin desbordes.
- **Estética:** ónix `#0B0B0C`, oro `#C9A227`, oro claro `#E6C455`, hueso `#F2F0EB`;
  Space Grotesk para títulos y controles, Inter para texto; fuentes locales TTF con
  `@font-face`, `font-display: swap` y `preload` de Medium/Regular.

## 8. Límites conocidos de F1

- Solo existe el módulo **Informática Nivel 1** (16 ejercicios); los niveles 2–4 y
  los simuladores de terminal/Git quedan para F3.
- El editor es un `textarea` con números de línea y atajos propios, sin resaltado de
  sintaxis ni autocompletado.
- El runtime Python es Brython (no CPython): cubre lo necesario para el Nivel 1;
  `input()` no se usa (el enunciado lo advierte) porque la ejecución está aislada y
  sin teclado.
- Requiere servirse por HTTP (en producción GitHub Pages; en local `./serve.sh`) para ejecutar código; `file://` no funciona con el sandbox.
- Las pruebas y soluciones viven en archivos estáticos: es autoestudio, no examen.
- Publicado en GitHub Pages y sin backend propio; el progreso no se sincroniza entre dispositivos.

## 9. Publicación y CI (F2)

- **Repositorio:** público `datherx/codice` en GitHub, rama `main`, identidad `DevShadowMstr`. Carpeta local `~/Proyectos/datherx/codice` con remoto `origin`.
- **GitHub Pages:** modo legacy desde la raíz de `main` (`/`), HTTPS forzado, sin paso de build. `.nojekyll` evita que Jekyll procese el sitio y hace que los archivos se sirvan tal cual están en el repo. URL: `https://datherx.github.io/codice/`.
- **Rutas relativas:** todos los recursos de `index.html` y `runner.html` son relativos (`js/`, `css/`, `vendor/`, `assets/`), así que la app funciona igual en la raíz de un dominio (`/codice/`) que en local. Las rutas internas de la app usan hash (`#/`, `#/ejercicio/<id>`), por lo que no dependen del `base` del servidor.
- **404 propia:** `404.html` en la raíz del repo la sirve GitHub Pages con HTTP 404 en cualquier ruta inexistente bajo `/codice/` (y con HTTP 200 directo). Usa `lang="es-MX"`, `noindex`, sin canonical ni scripts, CSP con `script-src 'none'` y `connect-src 'none'`, una única hoja `/codice/css/codice.css` con el bloque `.pagina-error`/`.error-404*`, isotipo y fuentes locales con rutas absolutas `/codice/…` (para que resuelvan también en rutas anidadas), y enlaces solo a `/codice/`, Laboratorios de Academia y el ecosistema. Se presenta como «Laboratorio de DatherX Academia»; la hoja de estilos de Códice concentra los estilos de la 404 al final.
- **CI:** `.github/workflows/ci.yml` corre en `push` a `main`, `pull_request` y `workflow_dispatch`. Job `estaticas`: suite Node completa, `node --check`, `py_compile` y `tidy -qe` sobre `index.html`, `runner.html` y `404.html`. Job `navegador`: descarga Firefox oficial (tarball de Mozilla), ejecuta la suite Marionette completa y el contraste WCAG AA real. Sin secretos ni permisos de escritura.
- **Verificación de publicación:** comparación por SHA-256 entre los archivos versionados localmente y los servidos por Pages, además de carga real de la URL publicada con 0 errores de consola y 0 peticiones externas.
