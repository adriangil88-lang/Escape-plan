#!/bin/bash
# uso: mut2.sh nombre oraculo fichero sed
cd /home/claude; rm -rf mut/w; mkdir -p mut/w; cp -r escape_plan/src escape_plan/data escape_plan/test mut/w/
sed -i "$4" mut/w/$3
if cmp -s mut/w/$3 escape_plan/$3; then echo "[$1] NO APLICADA"; exit; fi
cd mut/w; out=$(PREREVEAL=1 RAND=1 node test/$2.js 150 1 2>&1 | sed -n '/VIOLACIONES/,/COBERTURA/p' | grep -c '"n"')
echo "[$1] detectadas: $out"
