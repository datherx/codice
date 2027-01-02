# DatherX Códice

**Práctica interactiva para DatherX Academia.** Un mismo motor de ejercicios con módulos por disciplina; el primero es **Códice · Informática · Nivel 1**, conectado a las seis fichas de Informática Nivel 1 de Academia.

**Estado (01-01-2027):** **F2 cerrada — publicada en GitHub Pages, con 404 propia.** App en vivo: <https://datherx.github.io/codice/> · repositorio público: <https://github.com/datherx/codice>. 16 ejercicios (`inf-n1-001` … `inf-n1-016`: 12 de código Python y 4 de concepto), ejecución aislada con Brython 3.15.1, guardado local con exportar/importar, página `404.html` propia (se presenta como laboratorio de DatherX Academia), CI en GitHub Actions y pruebas en verde.

## Principios

- **Estática, sin backend ni peticiones de red durante el uso:** sin cuentas, sin nube, sin anuncios, sin telemetría ni cookies. La web publicada necesita internet para abrirse; con una copia local servida por HTTP (`./serve.sh`) se usa sin conexión. El progreso vive en `localStorage` (clave `datherx_codice_v1`) y se exporta/importa como JSON validado.
- **Sin dependencias de red en tiempo de ejecución:** HTML/CSS/JS propios, fuentes locales OFL y Brython vendorizado con su licencia. La CSP de `index.html` bloquea toda conexión (`connect-src 'none'`).
- **Privacidad por diseño:** el código de la persona corre aislado en un `iframe` con `sandbox="allow-scripts"` (sin mismo origen), dentro de un Web Worker, con CSP sin red y límite de 5 s; sin acceso al DOM padre, a `localStorage` ni a la red. Las pruebas son de autoestudio, no un examen antifraude.
- **Accesible y en español de México:** teclado, contraste AA medido, foco visible, áreas táctiles de al menos 44 px, `aria-live` y diseño adaptable a 320 px.
- **Mismo ecosistema visual:** ónix `#0B0B0C`, oro `#C9A227`, hueso `#F2F0EB`, Space Grotesk e Inter locales (SIL OFL 1.1).
- **Software libre:** GPL-3.0-or-later.

## Probar la app

App publicada: <https://datherx.github.io/codice/> (se sirve por HTTPS desde GitHub Pages; necesita internet para cargarse y no requiere instalar nada).

## Usar sin conexión

El sandbox necesita HTTP local: abrir `index.html` con `file://` no carga el runtime dentro del `iframe`. Para usar Códice sin internet:

1. Descarga o clona este repositorio una vez (por ejemplo, el ZIP de `main` en GitHub).
2. Desde la carpeta descargada ejecuta `./serve.sh 8000` (solo necesita Python 3, sin conexión).
3. Abre `http://127.0.0.1:8000/` en el navegador. No hay peticiones a internet durante el uso.

La integración dentro de DatherX OS 0.5 sigue pendiente (F5).

Recorrido rápido: portada con los 16 ejercicios agrupados por ficha → elige uno → **Probar** (o `Ctrl+Enter` en el editor) → pistas de una en una → exportar/importar respaldo en «Tu avance».

## Pruebas

Desde la raíz del repo:

```sh
node --test pruebas/node/*.test.js                  # 32 pruebas: esquema, almacenamiento, banco, ejercicios y estática
python3 pruebas/navegador/ejecutar.py               # 17/17 en Firefox real vía Marionette + servidor HTTP local
python3 pruebas/navegador/contraste.py              # contraste WCAG AA real (760 textos, mínimo 6.47:1, 0 fallos)
tidy -qe index.html runner.html 404.html            # 0 errores
GECKODRIVER=/tmp/opencode/codice-f0/geckodriver python3 pruebas/fase-0/verifica.py   # regresión de F0
```

La suite de navegador solo requiere `firefox`, `node` y `python3` (biblioteca estándar); no usa geckodriver. Opciones: `--lista`, `--solo <texto>`, `--capturas <carpeta>`. En cada push a `main`, `.github/workflows/ci.yml` corre las pruebas estáticas, la suite de navegador con Firefox oficial y el contraste WCAG AA. Detalle de alcance, resultados y mantenimiento en [`docs/PRUEBAS.md`](docs/PRUEBAS.md).

## Estructura

```text
codice/
├── index.html                 shell de la app (CSP estricta, sin inline)
├── runner.html                iframe aislado de ejecución (Brython + Web Worker)
├── 404.html                   página propia de error (sin scripts, identidad de Códice)
├── .nojekyll                  evita el procesamiento Jekyll en GitHub Pages
├── .github/workflows/ci.yml   CI: pruebas estáticas, navegador y contraste
├── serve.sh                   servidor HTTP local
├── css/codice.css             estilos ónix/oro/hueso, responsive, movimiento reducido
├── js/                        nucleo, banco, almacenamiento, runtime, interfaz, app
├── contenido/informatica/     nivel-1.js con los 16 ejercicios
├── vendor/brython/            Brython 3.15.1 + LICENCE.txt (BSD-3-Clause)
├── assets/                    isotipo propio, fuentes OFL y sus licencias
├── pruebas/                   node, navegador (Firefox/Marionette), soluciones y fase-0
├── prototipo/fase-0/          prototipo congelado de la Fase 0
└── docs/                      PLAN, FASE-0, ARQUITECTURA, PRUEBAS, LICENCIAS
```

## Documentación

- [`docs/PLAN.md`](docs/PLAN.md): objetivo, alcance del MVP, fases, gates, riesgos y criterios de aceptación.
- [`docs/FASE-0.md`](docs/FASE-0.md): ADR del runtime (Brython frente a Pyodide), mediciones y decisión.
- [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md): módulos, esquema `datherx_codice_v1`, runtime aislado, rutas, UI y seguridad.
- [`docs/PRUEBAS.md`](docs/PRUEBAS.md): comandos, alcance de cada suite, resultados de cierre y mantenimiento.
- [`docs/LICENCIAS.md`](docs/LICENCIAS.md): GPL-3.0-or-later, Brython BSD-3-Clause, fuentes OFL y alternativas evaluadas.
- La nota de bóveda vive en `~/Obsidian/Referencias/DatherX Códice.md`.

## Próximo paso

F3 (más ejercicios y simuladores de Informática), F4 (segundo módulo) y F5 (integración opcional en OS 0.5). Cualquier publicación o ampliación relevante requiere autorización del usuario y pasa por el CI.
