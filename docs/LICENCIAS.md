# Licencias — DatherX Códice

> **Actualizado:** 2026-12-27 (Fase 0, F1 y publicación F2 en `https://datherx.github.io/codice/`).

## Proyecto

DatherX Códice se publica bajo **GNU General Public License v3.0 o posterior**
(`GPL-3.0-or-later`). El texto completo está en [`../LICENSE`](../LICENSE).

## Runtime elegido: Brython 3.15.1

- **Proyecto:** Brython — https://brython.info/ · https://github.com/brython-dev/brython
- **Versión vendorizada:** 3.15.1, tomada del paquete npm `brython@3.15.1`.
- **Licencia:** **BSD 3-Clause** («New BSD License»). Texto completo en
  [`../vendor/brython/LICENCE.txt`](../vendor/brython/LICENCE.txt) (copia idéntica
  a la del prototipo de Fase 0).
- **Archivos incluidos:** `vendor/brython/brython.min.js` y
  `vendor/brython/brython_stdlib.js` (sin modificar), más su `LICENCE.txt`. El
  prototipo de Fase 0 conserva su propia copia en `prototipo/fase-0/vendor/`.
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

## Contenido y activos del MVP (F1) — incluidos

- **Tipografías:** Space Grotesk (Light, Regular, Medium, Bold) e Inter (Regular,
  SemiBold), **SIL Open Font License 1.1** (`OFL-1.1`), en `assets/fuentes/`
  junto a sus textos de licencia `OFL-SpaceGrotesk.txt` y `OFL-Inter.txt`.
- **Isotipo DatherX:** `assets/isotipo.svg`, SVG propio del ecosistema
  (GPL-3.0-or-later).
- **Código propio** (HTML, CSS, JS de `js/`, ejercicios de `contenido/`, pruebas
  de `pruebas/` y scripts): GPL-3.0-or-later.
- **Runtime:** Brython 3.15.1 en `vendor/brython/` (BSD-3-Clause, ver arriba).
- **Sin otras dependencias de terceros** en tiempo de ejecución ni en las
  pruebas (solo `firefox`, `node`, `python3` estándar y `tidy`/geckodriver para
  las comprobaciones opcionales).
