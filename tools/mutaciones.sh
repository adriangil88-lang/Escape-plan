#!/bin/bash
# uso: mut.sh "nombre" fichero 'sed-expr'
cd /home/claude; rm -rf mut/w; mkdir mut/w
cp -r escape_plan/src escape_plan/data escape_plan/test mut/w/ 2>/dev/null
sed -i "$3" mut/w/$2
if cmp -s mut/w/$2 escape_plan/$2; then echo "[$1] MUTACIÓN NO APLICADA"; exit; fi
cd mut/w; out=$(RAND=1 node test/oracle2.js 80 1 2>&1 | sed -n '/VIOLACIONES/,/COBERTURA/p' | grep -c '"n"')
echo "[$1] reglas violadas detectadas: $out"
