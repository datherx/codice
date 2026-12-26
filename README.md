# DatherX Códice

**Práctica interactiva offline para DatherX Academia.** Un mismo motor de ejercicios con módulos por disciplina; el primero es **Códice · Informática**, conectado a las fichas de Informática de Academia.

**Estado (25-12-2026):** en **planeación**. El MVP está definido en [`docs/PLAN.md`](docs/PLAN.md); todavía no hay código, repositorio remoto ni publicación.

## Principios

- **100 % offline y estático:** sin backend, sin cuentas, sin nube, sin anuncios, sin telemetría ni cookies. El progreso vive en `localStorage` y se exporta/importa como JSON.
- **Sin dependencias de red en tiempo de ejecución:** HTML/CSS/JS propios, fuentes locales OFL y runtime de ejecución vendorizado con su licencia.
- **Privacidad por diseño:** el código de la persona corre aislado en un iframe sin acceso al DOM padre, a `localStorage` ni a la red; las pruebas son de autoestudio, no un examen antifraude.
- **Accesible y en español de México:** teclado, contraste AA, foco visible, áreas táctiles de al menos 44 px y diseño adaptable a 320 px.
- **Mismo ecosistema visual:** ónix `#0B0B0C`, oro `#C9A227`, hueso `#F2F0EB`, Space Grotesk e Inter locales (SIL OFL 1.1).
- **Software libre:** GPL-3.0-or-later.

## Qué contiene este plan

- [`docs/PLAN.md`](docs/PLAN.md): objetivo, alcance del MVP de Códice · Informática, arquitectura, hitos, gates, riesgos y criterios de aceptación.
- La nota de bóveda vive en `~/Obsidian/Referencias/DatherX Códice.md`.

## Próximo paso

Ejecutar la **Fase 0**: prueba técnica del runtime de Python offline en navegador (comparar candidatos, medir tamaño/RAM/rendimiento, verificar licencia) y decidir antes de escribir ejercicios. Nada se publica sin autorización del usuario.
