# Licencias — DatherX Códice

> **Actualizado:** 2026-12-27 (cierre de Fase 0).

## Proyecto

DatherX Códice se publica bajo **GNU General Public License v3.0 o posterior**
(`GPL-3.0-or-later`). El texto completo está en [`../LICENSE`](../LICENSE).

## Runtime elegido: Brython 3.15.1

- **Proyecto:** Brython — https://brython.info/ · https://github.com/brython-dev/brython
- **Versión vendorizada:** 3.15.1, tomada del paquete npm `brython@3.15.1`.
- **Licencia:** **BSD 3-Clause** («New BSD License»). Texto completo en
  [`../prototipo/fase-0/vendor/brython/LICENCE.txt`](../prototipo/fase-0/vendor/brython/LICENCE.txt).
- **Archivos incluidos:** `brython.min.js` y `brython_stdlib.js` (sin
  modificar), más el texto de licencia.
- **Atribución:** Copyright (c) 2012-2026, Pierre Quentel y colaboradores de
  Brython. Se conserva el aviso de copyright y la licencia en la carpeta de
  vendor. BSD-3-Clause es compatible con GPL-3.0-or-later.

### Por qué se eligió

La comparación de la Fase 0 (Brython frente a Pyodide) está en
[`FASE-0.md`](FASE-0.md). Brython pesa ~1.28 MiB comprimido frente a ~6.03 MiB
de Pyodide, arranca en menos de medio segundo en el equipo de prueba, funciona
sin CORS y entra en un Web Worker dentro de un `iframe` aislado, lo que permite
cortar bucles infinitos sin congelar la página. Su implementación de Python 3
cubre lo necesario para el Nivel 1 de Códice · Informática.

## Alternativa evaluada: Pyodide 314.0.8

- **Proyecto:** Pyodide — https://pyodide.org/
- **Licencia:** **Mozilla Public License 2.0** (`MPL-2.0`), según el paquete
  npm `pyodide@314.0.8`.
- **No se vendoriza** en el repositorio: solo se midió en el spike temporal de
  la Fase 0. Si en el futuro se usara para ejercicios avanzados, habría que
  incluir su texto de licencia y revisar la combinación con GPL-3.0-or-later.

## Tercer candidato considerado

- **Skulpt 1.2.0** (`skulpt@1.2.0`, licencia **MIT**): se consideró como
  alternativa más ligera, pero no se llevó a la matriz final porque Brython y
  Pyodide ya cubrían el requisito de comparar dos caminos y Skulpt no ofrecía
  una ventaja clara para el aislamiento y el límite de tiempo del plan.

## Contenido previsto para el MVP (F1)

Cuando exista el shell del MVP:

- **Tipografías:** Space Grotesk e Inter, **SIL Open Font License 1.1** (`OFL-1.1`),
  con sus archivos `OFL-*.txt` junto a las fuentes locales.
- **Isotipo DatherX:** SVG propio del ecosistema (GPL-3.0-or-later).
- **Código propio** (HTML, CSS, JS, ejercicios y scripts): GPL-3.0-or-later.
- Sin otras dependencias de terceros en tiempo de ejecución.
