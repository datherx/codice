# DatherX Códice

**Práctica interactiva offline para DatherX Academia.** Un mismo motor de ejercicios con módulos por disciplina; el primero es **Códice · Informática**, conectado a las fichas de Informática de Academia.

**Estado (27-12-2026):** **Fase 0 cerrada.** Runtime elegido: **Brython 3.15.1** (BSD-3-Clause) en un Web Worker dentro de un `iframe` aislado. Hay un prototipo local mínimo en [`prototipo/fase-0/`](prototipo/fase-0/) con prueba automática en Firefox. El MVP (Fase 1) todavía no existe; **sin repositorio remoto ni publicación**.

## Principios

- **100 % offline y estático:** sin backend, sin cuentas, sin nube, sin anuncios, sin telemetría ni cookies. El progreso vive en `localStorage` y se exporta/importa como JSON.
- **Sin dependencias de red en tiempo de ejecución:** HTML/CSS/JS propios, fuentes locales OFL y runtime de ejecución vendorizado con su licencia.
- **Privacidad por diseño:** el código de la persona corre aislado en un iframe sin acceso al DOM padre, a `localStorage` ni a la red; las pruebas son de autoestudio, no un examen antifraude.
- **Accesible y en español de México:** teclado, contraste AA, foco visible, áreas táctiles de al menos 44 px y diseño adaptable a 320 px.
- **Mismo ecosistema visual:** ónix `#0B0B0C`, oro `#C9A227`, hueso `#F2F0EB`, Space Grotesk e Inter locales (SIL OFL 1.1).
- **Software libre:** GPL-3.0-or-later.

## Documentación

- [`docs/PLAN.md`](docs/PLAN.md): objetivo, alcance del MVP de Códice · Informática, arquitectura, hitos, gates, riesgos y criterios de aceptación.
- [`docs/FASE-0.md`](docs/FASE-0.md): ADR del runtime (Brython frente a Pyodide), mediciones del spike y decisión.
- [`docs/LICENCIAS.md`](docs/LICENCIAS.md): GPL-3.0-or-later, Brython BSD-3-Clause y alternativas evaluadas.
- [`prototipo/fase-0/`](prototipo/fase-0/): ejercicio de ejemplo aislado con Brython + Worker; explicación en su README.
- La nota de bóveda vive en `~/Obsidian/Referencias/DatherX Códice.md`.

## Probar el prototipo de Fase 0

El sandbox necesita HTTP local (abrir con `file://` no carga el runtime aislado):

```sh
./serve.sh 8000
# abrir http://127.0.0.1:8000/prototipo/fase-0/
```

Prueba automática en Firefox real (requiere `geckodriver`):

```sh
GECKODRIVER=/ruta/a/geckodriver python3 pruebas/fase-0/verifica.py
```

## Próximo paso

Ejecutar la **Fase 1**: shell estático, motor de ejercicios, banco de 16 ejercicios de Informática Nivel 1, editor, pistas, pruebas, guardado/exportación y accesibilidad. Nada se publica sin autorización expresa del usuario.
