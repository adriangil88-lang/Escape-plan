#!/bin/bash
# genera dist/index.html autocontenido. Uso: ./build.sh [dir_texturas]
set -e; cd "$(dirname "$0")"; TEX=${1:-tex}
npx esbuild src/main.js --bundle --minify --format=iife --outfile=dist/app.js --loader:.json=json --log-level=error
python3 build_html.py "$TEX"
