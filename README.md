# DatherX Códice

**Práctica interactiva offline para DatherX Academia.** Un mismo motor de ejercicios con módulos por disciplina; el primero es **Códice · Informática · Nivel 1**, conectado a las seis fichas de Informática Nivel 1 de Academia.

**Estado (27-12-2026):** **F1 cerrada — MVP local.** 16 ejercicios (`inf-n1-001` … `inf-n1-016`: 12 de código Python y 4 de concepto), ejecución aislada con Brython 3.15.1, guardado local con exportar/importar y pruebas en verde. **Sin repositorio remoto ni publicación** (F2 requiere autorización expresa del usuario).

## Principios

- **100 % offline y estático:** sin backend, sin cuentas, sin nube, sin anuncios, sin telemetría ni cookies. El progreso vive en `localStorage` (clave `datherx_codice_v1`) y se exporta/importa como JSON validado.
- **Sin dependencias de red en tiempo de ejecución:** HTML/CSS/JS propios, fuentes locales OFL y Brython vendorizado con su licencia. La CSP de `index.html` bloquea toda conexión (`connect-src 'none'`).
- **Privacidad por diseño:** el código de la persona corre aislado en un `iframe` con `sandbox="allow-scripts"` (sin mismo origen), dentro de un Web Worker, con CSP sin red y límite de 5 s; sin acceso al DOM padre, a `localStorage` ni a la red. Las pruebas son de autoestudio, no un examen antifraude.
- **Accesible y en español de México:** teclado, contraste AA medido, foco visible, áreas táctiles de al menos 44 px, `aria-live` y diseño adaptable a 320 px.
- **Mismo ecosistema visual:** ónix `#0B0B0C`, oro `#C9A227`, hueso `#F2F0EB`, Space Grotesk e Inter locales (SIL OFL 1.1).
- **Software libre:** GPL-3.0-or-later.

## Probar la app

El sandbox necesita HTTP local (abrir con `file://` no carga el runtime dentro del `iframe`):

```sh
./serve.sh 8000
# abrir http://127.0.0.1:8000/
```

Recorrido rápido: portada con los 16 ejercicios agrupados por ficha → elige uno → **Probar** (o `Ctrl+Enter` en el editor) → pistas de una en una → exportar/importar respaldo en «Tu avance».

## Pruebas

Desde la raíz del repo:

```sh
node --test pruebas/node/*.test.js                  # 31 pruebas: esquema, almacenamiento, banco, ejercicios y estática
python3 pruebas/navegador/ejecutar.py               # 16/16 en Firefox real vía Marionette + servidor HTTP local
python3 pruebas/navegador/contraste.py              # contraste WCAG AA real (720 textos, mínimo 6.47:1, 0 fallos)
tidy -qe index.html                                 # 0 errores
GECKODRIVER=/tmp/opencode/codice-f0/geckodriver python3 pruebas/fase-0/verifica.py   # regresión de F0
```

La suite de navegador solo requiere `firefox`, `node` y `python3` (biblioteca estándar); no usa geckodriver. Opciones: `--lista`, `--solo <texto>`, `--capturas <carpeta>`. Detalle de alcance, resultados y mantenimiento en [`docs/PRUEBAS.md`](docs/PRUEBAS.md).

## Estructura

```text
codice/
├── index.html                 shell de la app (CSP estricta, sin inline)
├── runner.html                iframe aislado de ejecución (Brython + Web Worker)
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

**F2 (publicación)** solo con autorización expresa del usuario: confirmar el repo independiente `datherx/codice`, publicar en GitHub Pages y verificar en vivo por SHA-256. Después, F3 (más ejercicios y simuladores), F4 (segundo módulo) y F5 (integración opcional en OS 0.5). Nada se publica sin autorización.
