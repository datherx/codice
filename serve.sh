#!/bin/sh
# Sirve DatherX Códice por HTTP local. Es necesario para el iframe aislado:
# abrir index.html con file:// no carga los scripts del runtime dentro del sandbox.
set -eu
cd "$(dirname "$0")"
PUERTO="${1:-8000}"
exec python3 -m http.server "$PUERTO" --bind 127.0.0.1
