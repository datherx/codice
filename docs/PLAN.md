# Plan del MVP — DatherX Códice · Informática

> **Fecha:** 2026-12-25 · **Estado:** Fase 0 cerrada; F1 cerrada y **F2 cerrada — publicada en GitHub Pages** (2026-12-27) en <https://datherx.github.io/codice/>, con **404 propia** (2027-01-01) · repo público `datherx/codice`.
> **Nombre cerrado:** DatherX Códice. El primer módulo se llama **Códice · Informática**; los siguientes serán módulos de otras disciplinas sobre el mismo motor.
> **Runtime decidido (F0):** Brython 3.15.1 (BSD-3-Clause) en Web Worker dentro de iframe aislado; ver [`FASE-0.md`](FASE-0.md) y [`LICENCIAS.md`](LICENCIAS.md).

## 1. Resumen

DatherX Códice es una aplicación web **estática y sin backend** de práctica interactiva. Cada ejercicio está ligado a una ficha de DatherX Academia, se resuelve en el navegador, se corrige con pruebas automáticas y guarda avance local. El MVP se concentra en **Informática, Nivel 1** (16 ejercicios), sobre un núcleo genérico que después admite módulos de Matemáticas, Física, Química u otras disciplinas. La página publicada necesita internet para abrirse; durante el uso no hace peticiones de red externas y puede ejecutarse sin conexión con una copia local servida por `./serve.sh`.

La promesa es concreta: **pasar de leer una ficha a practicarla con retroalimentación inmediata**, sin cuentas, sin servidor propio y sin peticiones de red durante el uso.

## 2. Objetivos y no objetivos

### Objetivos del MVP

1. Tener un motor de ejercicios que cargue contenido local, muestre enunciado, valide respuestas y explique fallos.
2. Ofrecer 16 ejercicios de Informática Nivel 1: 12 de código Python y 4 de concepto (opción múltiple o respuesta corta), cada uno con enlace a su ficha de Academia.
3. Guardar avance, código y pistas usadas en `localStorage`, con exportar/importar JSON validado.
4. Aislar la ejecución de código del usuario (iframe sin mismo origen, sin red, con tiempo límite).
5. Cumplir accesibilidad básica (teclado, contraste AA, foco visible, `aria-live`, 320 px) y privacidad (0 peticiones externas, 0 cookies, 0 analítica).
6. Dejar el motor listo para un segundo módulo de otra disciplina sin reescribir la interfaz.

### No objetivos del MVP

- Cuentas, perfiles en línea, rankings, rachas, monedas o notificaciones.
- Panel docente, grupos, calificaciones oficiales o certificados.
- IA, corrección con modelos externos ni servicios en la nube.
- Ejecución de C, SQL, Git o terminal real (se posponen a fases posteriores; se pueden simular más adelante).
- App de escritorio o integración dentro de DatherX OS 0.5 (se evalúa cuando el MVP esté publicado y estable).
- Anti-copia: las pruebas y soluciones viven en archivos estáticos y pueden leerse. Es práctica de autoestudio, no examen.

## 3. Alcance del MVP: Códice · Informática

### 3.1 Contenido

16 ejercicios sobre seis fichas del Nivel 1 de Academia (`informatica-mapa`):

| Ficha de Academia | Tipo de ejercicios | Cantidad | Ejemplos |
|---|---|---:|---|
| `representacion-de-datos` | opción múltiple / respuesta corta | 2 | binario a decimal, unidades de bytes |
| `algoritmos-y-pseudocodigo` | opción múltiple / respuesta corta | 2 | ordenar pasos, salida de un pseudocódigo |
| `primer-programa-python` | código Python | 3 | variables, `print`, leer un error sencillo |
| `control-de-flujo` | código Python | 3 | condicionales, ciclos, caso límite |
| `funciones-y-modularidad` | código Python | 3 | parámetros, retorno, descomposición |
| `colecciones-basicas` | código Python | 3 | listas, diccionarios, recorridos |

Quedan fuera del MVP `terminal-y-archivos` y `control-de-versiones`: requieren simulador de shell/Git o revisión guiada de un proyecto, y se dejan para la Fase 3. Cada ejercicio se numera `inf-n1-001`…`inf-n1-016`.

### 3.2 Experiencia

- **Inicio:** módulo, nivel, lista de ejercicios agrupados por ficha con estado (sin empezar / en progreso / resuelto / con pistas usadas) y barra de avance.
- **Ejercicio:** enunciado, ejemplos, editor de código o campo de respuesta, botón **Probar**, salida de pruebas (pasa/falla con mensaje legible), pistas reveladas de una en una, enlace a la ficha de Academia y botón **Siguiente**.
- **Guardado:** autoguardado del código/borrador; progreso persistente; exportar e importar JSON; borrar avance con confirmación.
- **Ajustes mínimos:** movimiento reducido (respeta el sistema), reiniciar ejercicio y restablecer todo.
- **Sin servidor:** todo el contenido se carga como JS estático para evitar `fetch` en el núcleo; si el runtime elegido exige servidor local, se provee `serve.sh` y se documenta.

### 3.3 Tipos de ejercicio del MVP

| Tipo | Datos mínimos | Validación |
|---|---|---|
| `codigo` | `runtime`, `inicio`, `pruebas[]`, `pistas[]` | ejecuta pruebas en iframe aislado |
| `opcion_multiple` | `opciones[]`, `correcta`, `pistas[]` | compara índice |
| `respuesta_corta` | `respuestas_aceptadas[]` normalizadas | compara texto/número normalizado |

Campos comunes: `id`, `disciplina`, `nivel`, `ficha`, `titulo`, `enunciado`, `pistas`, `mejor_solucion_ref` (solo en fixtures de prueba, no se muestra).

### 3.4 Formato ilustrativo

```json
{
  "id": "inf-n1-009",
  "disciplina": "informatica",
  "nivel": 1,
  "ficha": "funciones-y-modularidad",
  "titulo": "Saludo reutilizable",
  "tipo": "codigo",
  "runtime": "python",
  "enunciado": "Escribe una función saludar(nombre) que devuelva 'Hola, <nombre>!'.",
  "inicio": "def saludar(nombre):\n    pass\n",
  "pistas": [
    "La función debe devolver una cadena, no imprimirla.",
    "Puedes unir dos textos con +."
  ],
  "pruebas": [
    { "nombre": "caso básico", "codigo": "assert saludar('Ana') == 'Hola, Ana!'" },
    { "nombre": "cadena vacía", "codigo": "assert saludar('') == 'Hola, !'" }
  ]
}
```

## 4. Arquitectura propuesta

### 4.1 Estructura de archivos

```text
codice/
├── index.html
├── serve.sh
├── css/
│   └── codice.css
├── js/
│   ├── nucleo.js          utilidades, estado, validaciones
│   ├── almacenamiento.js  localStorage, exportar/importar, esquema v1
│   ├── banco.js           carga de módulos y ejercicios
│   ├── runtime.js         sandbox iframe, timeouts, mensajes
│   ├── interfaz.js        vistas, editor, pistas, pruebas
│   └── app.js             arranque y ruteo por hash
├── contenido/
│   └── informatica/
│       └── nivel-1.js     ejercicios (JS estático, sin fetch)
├── vendor/
│   └── <runtime>/         runtime offline + LICENCIA del runtime
├── assets/
│   ├── isotipo.svg
│   └── fuentes/           Space Grotesk, Inter + OFL
├── pruebas/
│   ├── node/              pruebas unitarias (Node test runner)
│   ├── navegador/         Firefox + Marionette
│   └── soluciones/        soluciones de referencia para validar ejercicios
├── docs/
│   ├── PLAN.md
│   ├── ARQUITECTURA.md
│   ├── LICENCIAS.md
│   └── PRUEBAS.md
├── LICENSE                GPL-3.0-or-later
└── README.md
```

Sin framework, sin bundler y sin paso de compilación, como MONARCA. Módulos clásicos o ES modules según lo que funcione en `file://` y en el servidor local.

### 4.2 Núcleo y módulos por disciplina

El núcleo no conoce Informática: solo registra **módulos** y **tipos de ejercicio**. Un módulo declara:

- `id`, `titulo` (p. ej. `Códice · Informática`), `descripcion`, `ruta` de carpeta;
- niveles y lista de ejercicios;
- validadores o runtimes que usa (`python`, `opcion_multiple`, `respuesta_corta`…).

Para añadir Matemáticas o Física después solo se crea `contenido/<disciplina>/…js` y, si hace falta un tipo nuevo (fórmula, unidades, emparejar), se implementa su validador en el núcleo. La interfaz, el guardado, la exportación y las pruebas comunes se reutilizan sin cambios.

### 4.3 Runtime de código y sandbox

Ejecución de código del usuario:

- **Iframe aislado** con `sandbox="allow-scripts"` y `srcdoc` (o archivo local del vendor), sin `allow-same-origin`; comunicación solo por `postMessage` con protocolo versionado. El código del usuario corre en un **Web Worker** dentro del iframe (Brython por `importScripts`) para que un bucle infinito no congele la página padre.
- **Sin red:** CSP restrictiva (`default-src 'none'; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; connect-src 'self' blob:; worker-src 'self' blob:; style-src 'unsafe-inline';`) y comprobación de que no salen peticiones; sin acceso a `localStorage`, cookies, DOM padre ni ventanas nuevas.
- **Límite de tiempo** por ejecución (5 s por defecto): el padre envía `detener`, el iframe llama a `worker.terminate()` y se retira el marco si hace falta; verificado con bucle infinito en F0.
- **Salida controlada:** stdout/stderr capturados, truncados y mostrados como texto; nunca `innerHTML` con contenido del usuario.
- **Pruebas:** cada prueba se ejecuta con nombre propio y se reporta pasa/falla + mensaje; los errores de sintaxis se muestran con línea si el runtime lo permite.

**Fase 0 obligatoria (spike de runtime Python):** comparar al menos dos caminos offline —por ejemplo Pyodide (CPython en WASM) frente a una alternativa más ligera como Brython— en Firefox real, servido localmente y probando `file://`:

| Criterio | Por qué importa |
|---|---|
| Funciona sin internet | principio del proyecto |
| Peso total y tiempo de arranque | GitHub Pages y equipos de 2 GB |
| Funciona con `file://` o exige `serve.sh` | comodidad y OS 0.5 |
| Soporte de Python 3 suficiente para Nivel 1 | `print`, variables, condicionales, ciclos, funciones, listas, diccionarios |
| Licencia compatible y documentable | software libre y créditos |
| Aislamiento y tiempo límite | seguridad y estabilidad |

**Gate de salida:** runtime elegido, licencia documentada y prueba de un ejercicio de ejemplo corriendo aislado. Si ninguno cumple, se replantea el MVP (p. ej. ejercicios de traza y respuesta corta sin ejecución) antes de seguir.

### 4.4 Almacenamiento local

- Clave única `datherx_codice_v1` con versión de esquema.
- Contenido: por ejercicio, código actual y estado; pistas reveladas; preferencias ligeras.
- Exportar/importar JSON con validación estricta: rechaza corrupto, versión desconocida, campos faltantes, tipos incorrectos, exceso de tamaño y datos no esperados.
- Si `localStorage` no está disponible o está lleno, funciona en memoria y avisa; nunca rompe la app.
- Sin datos personales; nada sale del navegador.

## 5. Integración con el ecosistema DatherX

- **Academia (MVP):** cada ejercicio enlaza a su ficha publicada en `https://datherx.github.io/datherx/academia/<slug>.html`. En una fase posterior, un cambio separado en `genera-academy.py` puede añadir un enlace «Practicar en Códice» a las fichas con ejercicios, leyendo un manifiesto estático; el MVP no modifica Academia.
- **Portal:** cuando esté publicado, se valora una tarjeta/enlace a Códice como cuarto producto; requiere cambio y publicación aparte.
- **DatherX OS 0.5:** meta futura; el visor WebKitGTK podría abrir Códice desde copia local. El MVP no depende de OS; si se integra, se prueba en WebKitGTK y con 2 GB de RAM.
- **MONARCA y FreeLLMAPI:** sin relación técnica.

## 6. Fases y gates

| Fase | Qué se hace | Gate de salida |
|---|---|---|
| **F0 · Spike de runtime** | Probar candidatos Python offline en Firefox; medir peso, arranque, `file://`, licencia, aislamiento | **Hecha (2026-12-27):** ADR en [`docs/FASE-0.md`](FASE-0.md), licencia en [`docs/LICENCIAS.md`](LICENCIAS.md), Brython 3.15.1 en Worker + prototipo aislado probado en `prototipo/fase-0/` y `pruebas/fase-0/verifica.py` |
| **F1 · MVP local** | Shell estático, motor, banco de 16 ejercicios, editor, pistas, pruebas, guardado/exportación, accesibilidad | **Hecha (2026-12-27):** criterios de la sección 7 en verde; suite Node 31/31, navegador 16/16, contraste 0 fallos AA, capturas revisadas y 0 peticiones externas; ver [`ARQUITECTURA.md`](ARQUITECTURA.md) y [`PRUEBAS.md`](PRUEBAS.md) |
| **F2 · Publicación** | Repo `datherx/codice`, GitHub Pages `https://datherx.github.io/codice/`, README y docs; verificación en vivo por SHA-256 | **Hecha (2026-12-27), con autorización expresa:** repo público `datherx/codice`, Pages legacy desde la raíz de `main` con `.nojekyll`, workflow `pruebas` en verde y hashes en vivo idénticos al repo local. **404 propia (2027-01-01):** `404.html` con identidad Códice, `noindex`, sin scripts, probada en local y publicada |
| **F3 · Ampliación Informática** | Más ejercicios del Nivel 1, Nivel 2, simuladores de terminal/Git, soluciones descargables; enlace desde fichas de Academia | Revisión por persona competente y prueba con estudiantes antes de declarar cobertura |
| **F4 · Segundo módulo** | Módulo de Matemáticas o Física sobre el mismo núcleo; validar tipos nuevos | La interfaz y el guardado no se reescriben; pruebas de regresión pasan |
| **F5 · OS 0.5** | Copia offline en la imagen y prueba en visor WebKitGTK | Gate de escritorio e imagen; no antes de F2/F3 |

## 7. Criterios de aceptación del MVP (F1)

- [x] **Contenido:** 16 ejercicios válidos contra esquema; cada uno ligado a una ficha existente del Nivel 1; 12 de código y 4 de concepto.
- [x] **Corrección:** las soluciones de referencia de `pruebas/soluciones/` pasan 100 %; al menos una solución incorrecta por ejercicio falla con mensaje claro.
- [x] **Aislamiento:** el código del usuario no puede leer el DOM padre, `localStorage`, cookies ni hacer red; bucle infinito se corta por tiempo.
- [x] **Privacidad:** 0 peticiones externas en la carga y uso normal (comprobado en Firefox); sin cookies, sin analítica, sin `eval` fuera del iframe.
- [x] **Guardado:** sobrevive recarga; exportar/importar funciona; se rechazan 8+ casos inválidos (corrupto, versión, tamaño, campos, tipos); borrar avance pide confirmación.
- [x] **Accesibilidad:** navegación completa con teclado, foco visible, contraste AA medido, `aria-live` en resultados, 320 px sin desborde horizontal, respeta movimiento reducido.
- [x] **Pruebas:** suite Node (esquema, almacenamiento, banco, banco de ejercicios) y suite de navegador en Firefox real (cargar, resolver, fallar, pistas, guardar, exportar/importar, teclado, móvil, offline) en verde, sin errores de consola.
- [x] **Rendimiento:** carga y ejecución aceptables en el equipo y en QEMU con 2 GB si se apunta a OS 0.5; medir tiempo de arranque del runtime. *(Medido en el host: ejecución típica 0.4–0.9 s, timeout a los ~5 s; QEMU con 2 GB y WebKitGTK quedan para F5, como marca el plan.)*
- [x] **Documentación:** README, `docs/ARQUITECTURA.md`, `docs/PRUEBAS.md`, `docs/LICENCIAS.md` (runtime, fuentes OFL, GPL-3.0-or-later) y créditos.
- [x] **Sin publicación** hasta autorización expresa.

## 8. Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| Runtime Python pesado o incompatible con `file://` | Spike F0 con dos candidatos; medir peso/arranque; documentar que necesita `serve.sh` si aplica; fallback sin ejecución |
| Ejercicios con errores o mal calibrados | Soluciones de referencia + pruebas; revisión por persona competente y prueba con estudiantes (como Academia) |
| Pruebas estáticas no sirven como examen | Asumirlo: autoestudio y transparencia; nada de calificaciones oficiales |
| Alcance se dispara a varias disciplinas | Congelar MVP en Informática Nivel 1; F4 solo tras F2/F3 |
| Bajo rendimiento en Sempron 145 / 2 GB | JS ligero, sin framework; medir en QEMU/WebKitGTK antes de integrar a OS |
| Licencias de runtime o fuentes | Verificar y documentar antes de vendorizar; incluir textos de licencia |
| Duplicar o competir con Academia | Códice practica lo que Academia explica; enlaces cruzados y una sola fuente de fichas |

## 9. Decisiones abiertas

1. Runtime de Python: **resuelto en F0 (2026-12-27)** — Brython 3.15.1 (BSD-3-Clause) en Web Worker dentro de iframe aislado; ver `docs/FASE-0.md`.
2. **Resuelto en F2 (2026-12-27):** el usuario autorizó publicar con repo público `datherx/codice` y Pages legacy en `https://datherx.github.io/codice/`.
3. Nombre del segundo módulo y disciplina (F4).
4. **Resuelto en F2 (2026-12-27):** repo git independiente en `~/Proyectos/datherx/codice` con remoto `origin` → `datherx/codice` (como `monarca`), rama `main` publicada.
5. **Resuelto en F1 (2026-12-27):** editor `textarea` con números de línea, `wrap="off"`, `maxlength=20000` y atajos propios (`Ctrl+Enter` para probar), sin CodeMirror ni dependencias.

## 10. Registro

- **2026-12-25:** se crea el plan inicial en `~/Proyectos/datherx/codice/` y la nota de bóveda `~/Obsidian/Referencias/DatherX Códice.md`. Sin código, sin repo remoto y sin publicación.
- **2026-12-27:** **Fase 0 cerrada.** Se compararon Brython 3.15.1 y Pyodide 314.0.8 en Firefox 162 real (peso, arranque, HTTP con/sin CORS, `file://`, sandbox, CSP, errores y licencias). Se elige Brython 3.15.1 vendorizado (BSD-3-Clause) dentro de un Web Worker en iframe con `sandbox="allow-scripts"`; un bucle infinito se corta por tiempo sin congelar al padre (probado a los 2.8 s con límite de 2.5 s). Prototipo en `prototipo/fase-0/`, prueba `pruebas/fase-0/verifica.py` en verde, `serve.sh`, `docs/FASE-0.md`, `docs/LICENCIAS.md` y `LICENSE` GPL-3.0-or-later. `file://` dentro del sandbox queda descartado como camino principal (requiere inline de 6.1 MB); se usa HTTP local y se documenta. Sin push, sin repo remoto y sin publicación; Academia, OS 0.5 y staging de ISO intactos.
- **2026-12-27:** **F2 cerrada (publicación).** Con autorización expresa del usuario se creó el repo público `datherx/codice`, se añadió `.nojekyll` y el workflow `.github/workflows/ci.yml` (pruebas Node/HTML/Python, suite de navegador con Firefox oficial y contraste WCAG AA). GitHub Pages legacy sirve la raíz de `main` en `https://datherx.github.io/codice/`. Se verificó en vivo: HTTP 200 y SHA-256 idénticos al local (18/18 archivos comparados), workflow `pruebas` en verde (run `52215450641`: estáticas + Firefox oficial + contraste AA), Pages `built` (run `52215455127`) y prueba de carga/ejecución de la app publicada en Firefox real (`inf-n1-006` con Brython OK, 0 peticiones externas). Detalle en [`PRUEBAS.md`](PRUEBAS.md).
- **2026-12-27:** **F1 cerrada (MVP local).** Se implementó el shell estático (`index.html`, `runner.html`, `css/codice.css`), los módulos `nucleo`, `banco`, `almacenamiento`, `runtime`, `interfaz` y `app`, los 16 ejercicios de Informática Nivel 1 (`contenido/informatica/nivel-1.js`), Brython vendorizado en `vendor/brython/`, fuentes OFL e isotipo. Se corrigió el puente `postMessage` del runtime (listener en `window` en vez de `document`) y `data-vista` de la vista «Ejercicio no encontrado». Pruebas: Node **31/31**, navegador Firefox **16/16** (42.5 s, 0 errores de consola, 0 peticiones externas, 320 px real en marco), contraste AA real **720 textos / mínimo 6.47:1 / 0 fallos**, `tidy -qe index.html` sin errores y `node --check` OK. Documentación: `README.md`, `docs/ARQUITECTURA.md`, `docs/PRUEBAS.md`, `docs/LICENCIAS.md` actualizada. Sin commit remoto, sin push, sin publicación; Academia, OS 0.5, `os/`, `distro/` y staging de ISO intactos.
- **2027-01-01:** **Aclaración de uso sin conexión.** Se corrigieron las afirmaciones de «práctica offline» para distinguir la web publicada (necesita internet para abrirse y no funciona con `file://`) del uso sin conexión real: descargar el repositorio y ejecutar `./serve.sh` (HTTP local con Python 3). Se actualizaron `index.html`, el pie de la app, `README.md`, `docs/PLAN.md` y la imagen OG; sin cambios de funcionamiento ni de ejercicios.
- **2027-01-01:** **404 propia.** Se añadió `404.html` (identidad de Códice como laboratorio de DatherX Academia, `lang="es-MX"`, `noindex`, sin canonical ni scripts, CSP propia con `script-src 'none'`, recursos `/codice/…`, enlaces a Códice, Laboratorios de Academia y el ecosistema) y el bloque `.pagina-error`/`.error-404*` al final de `css/codice.css`. Pruebas: Node **32/32** (test estático nuevo de la 404), navegador Firefox **17/17** con `Servidor404` que imita GitHub Pages (HTTP 404 en rutas inexistentes, 200 directo, ruta anidada con query/ancla, 0 scripts, 0 recursos externos, 320 px en marco y ≥44 px), contraste AA real **760 textos / mínimo 6.47:1 / 0 fallos** (404: 20 textos, mínimo 6.7:1) y `tidy -qe index.html runner.html 404.html` sin errores. CI actualizado (`tidy` incluye `404.html`), docs y README al día. Sin añadir ejercicios nuevos; Academia, os/, distro/ y staging de ISO intactos.
