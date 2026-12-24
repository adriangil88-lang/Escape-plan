#!/bin/bash
# Ejecuta todos los oráculos independientes + tests unitarios (desde la raíz del proyecto)
cd "$(dirname "$0")/.."
node test/rules_unit.js | tail -1
node test/oracle_tie.js | tail -1
echo "== oracle27 (ejemplos resueltos del reglamento)"; node test/oracle27.js | tail -3
echo "== oracle29 (Upgrade Pack oficial)"; node test/oracle29.js | tail -3
echo "== oracle32 (condiciones límite de la mutación)"; node test/oracle32.js | tail -4
echo "== oracle33 (helicóptero, alcantarilla, colocación, desbloqueos, misiones, Claws…)"; node test/oracle33.js | tail -4
echo "== oracle34 (tienda, ingresos, misiones, umbrales, escape, Scar…)"; node test/oracle34.js | tail -4
echo "== oracle35 (notoriedad, Claws, Bones, banda, agua, contactos…)"; node test/oracle35.js | tail -4
echo "== oracle36 (desempates con 2 empatados)"; node test/oracle36.js | tail -4
echo "== oracle37 (estructura del día, B1, Acción Extra)"; node test/oracle37.js | tail -4
echo "== oracle38 (activos Extra/Documentación, bidón, Bones)"; node test/oracle38.js | tail -4
echo "== oracle39 (quién decide por Sandra/Costa)"; node test/oracle39.js | tail -4
echo "== oracle40 (efectos exactos de contactos/Fixers/activos, Claws, misiones, Costa)"; node test/oracle40.js | tail -4
echo "== oracle41 (contactos finales con Esposas, bono de grupos, llaves, reinicio diario)"; node test/oracle41.js | tail -4
echo "== oracle42 (Costa SH, losetas finales, detenidos, K1.2, Mr.V, Kitty, contactos, equipo)"; node test/oracle42.js | tail -4
echo "== oracle43 (movimiento en Viaje: paso, metro, helipuerto, bidón, cancelar)"; node test/oracle43.js 12 3 | tail -4
echo "== oracle44 (Evitar policías)"; node test/oracle44.js 12 3 | tail -2
echo "== oracle45 (Hospital/Iglesia/Clínica)"; node test/oracle45.js 20 3 | tail -2
echo "== oracle46 (Tienda)"; node test/oracle46.js 14 3 | tail -2
echo "== oracle47 (Negocios/Casas Seguras/bonus)"; node test/oracle47.js 12 3 | tail -2
echo "== oracle48 (Heridas y Esposas)"; node test/oracle48.js 12 3 | tail -2
echo "== oracle49 (Descansar)"; node test/oracle49.js 10 3 | tail -2
echo "== oracle50 (Tomar Contacto)"; node test/oracle50.js 10 3 | tail -2
echo "== oracle51 (Límites e interpretaciones declaradas)"; node test/oracle51.js | tail -12
echo "== oracle52 (5 partes del día)"; node test/oracle52.js 15 3 | tail -2
echo "== oracle53 (Estructura del día, fases 1-6)"; node test/oracle53.js 15 3 | tail -2
echo "== oracle54 (Fase Ciudad)"; node test/oracle54.js 15 3 | tail -2
echo "== oracle55 (Marcador de tiempo)"; node test/oracle55.js 12 3 | tail -2
echo "== oracle56 (Información pública visible: HUD)"; node test/oracle56.js 8 3 | tail -2
echo "== oracle57 (Ficha personal visible)"; node test/oracle57.js 5 3 | tail -2
echo "== oracle58 (Tablero público visible)"; node test/oracle58.js 5 3 | tail -2
echo "== oracle59 (Visita a Bandas)"; node test/oracle59.js 8 3 | tail -2
echo "== oracle60 (Usar miembro de banda)"; node test/oracle60.js 10 1 | tail -2
echo "== oracle61 (Fichas de bots visibles)"; node test/oracle61.js 6 3 | tail -2
echo "== oracle62 (Casos de mutantes: noMove, anuncio de pago, llaves, nodos pisados)"; node test/oracle62.js 6 3 | tail -2
echo "== oracle63 (Curar, aviso Casa Segura)"; node test/oracle63.js 6 | tail -2
echo "== oracle64 (Enlaces de Ubicaciones entre losetas)"; node test/oracle64.js 20 3 | tail -2
echo "== oracle65 (Mision B1.2: orden de turno)"; node test/oracle65.js | tail -2
echo "== oracle66 (Avisos: umbral y Casa Segura)"; node test/oracle66.js | tail -2
echo "== oracle67 (Ferry)"; node test/oracle67.js 100 3 | tail -2
echo "== oracle68 (Costa y Negocios cerrados)"; node test/oracle68.js 10 3 | tail -2
echo "== oracle69 (noMove tras Medevac)"; node test/oracle69.js 8 3 | tail -2
echo "== oracle70 (Aviso de misión cumplida)"; node test/oracle70.js | tail -2
echo "== render del mod (162 archivos)"; [ -f ui/dist/index.html ] && python3 tools/render_audit.py ui/dist/index.html | tail -1
echo "== oracle71 (Distancias entre losetas)"; node test/oracle71.js | tail -2
echo "== oracle72 (Colocación de losetas: adyacencia y completitud)"; node test/oracle72.js 6 3 | tail -2
echo "== oracle73 (Lady T., Gas Can, nombres)"; node test/oracle73.js | tail -2
echo "== oracle74 (flags iniciales, activos en EVITAR, Metro+bidones, agua, policía)"; node test/oracle74.js | tail -2
echo "== oracle75 (inicio de turno, disco, anuncios de visita y de evitar)"; node test/oracle75.js | tail -2
echo "== oracle76 (Negocio/Casa Segura únicos, panel de bandas, salir del Metro)"; node test/oracle76.js | tail -2
echo "== oracle77 (colocar objeto, Ubicación inexistente, policías sin loseta)"; node test/oracle77.js | tail -2
echo "== oracle78 (Gas Can, endTurn, anuncios último Negocio/Casa Segura, acción ilegal, orden)"; node test/oracle78.js | tail -2
echo "== oracle79 (K2, habilidad K2-2, Alcantarilla, curar 1, Metro 0 PM)"; node test/oracle79.js | tail -2
echo "== oracle80 (Disfraz, misión sin usar, gasolina, Alcantarilla sin aislar)"; node test/oracle80.js | tail -2
echo "== oracle81 (desbloquear Activo, Chopper, Fixer Motocicleta)"; node test/oracle81.js | tail -2
echo "== oracle82 (no repetir nodos salvo Metro, escapedPart, anuncio de Patrulla)"; node test/oracle82.js | tail -2
echo "== oracle83 (autómatas Sandra/Costa y jugadores humanos/IA)"; node test/oracle83.js | tail -2
echo "== oracle84 (modelo independiente del paso EVITAR: opciones y resultados exactos)"; node test/oracle84.js 400 ${2:-1} | head -3
echo "== oracle85 (comprobaciones dirigidas por frase: cubos de notoriedad, preparación, Casas Seguras, llaves, coste de escape)"; node test/oracle85.js | head -2
echo "== audit_indice_reglas (índice frase a frase, huellas, pruebas citadas, autoprueba, dudas)"; node test/audit_indice_reglas.js | grep -E "ÍNDICE|ancla|autoprueba|VIOLACIONES"
echo "== rules_coverage (cobertura frase a frase del reglamento; falla si algún concepto no lo vigila ninguna prueba)"; node tools/rules_coverage.js | sed -n 3,12p
echo "== oracle31 (juego forzado + calidad IA)"; node test/oracle31.js 130 ${2:-1} 40 | grep -E "^partidas|CALIDAD|VIOLACIONES"
echo "== texto de las decisiones (UI real)"; [ -f ui/dist/index.html ] && python3 tools/text_audit.py ui/dist/index.html 40 | tail -2
node test/oracle_data.js | tail -1
for o in audit oracle2 oracle3 oracle4 oracle5 oracle6 oracle7 oracle8 oracle9 oracle10 oracle11 oracle12 oracle13 oracle14 oracle15 oracle16 oracle17 oracle18 oracle19 oracle20 oracle21 oracle22 oracle23 oracle24 oracle25 oracle26 oracle28 oracle30; do echo "== $o"; node test/$o.js ${1:-100} ${2:-1} 2>&1 | sed -n '/VIOLACIONES/,/COBERTURA/p' | grep -v COBERTURA | head -20; done
echo "== oracle6 (misiones/habilidades pre-reveladas)"; PREREVEAL=1 node test/oracle6.js ${1:-100} ${2:-1} 2>&1 | sed -n "/VIOLACIONES/,/COBERTURA/p" | grep -v COBERTURA | head -20
echo "== prueba visual (manual, lenta): python3 tools/audit_visual.py ui/dist/index.html 60"
echo "== pwa =="; python3 tools/audit_pwa.py ui/dist 2>&1 | tail -3
echo "== oracle86 (modelo independiente de Sandra y Costa: turno, notoriedad, Contactos, fichas, tiendas, salidas, umbrales)"; node test/oracle86.js | head -2
echo "== oracle87 (policías, losetas, desbloqueo, escapar, fin de partida)"; node test/oracle87.js | head -2
echo "== oracle88 (frases con ancla débil: salidas, noche, ferry, metro, bonus, llave maestra, K2…)"; node test/oracle88.js | head -2
echo "== oracle89 (léxico-numérico: cifras del reglamento vs anclas + cifras dirigidas)"; node test/oracle89.js | grep -v "^  \[" | head -6
echo "== oracle90 (cobertura de código inversa: líneas del motor que ninguna prueba ejecuta; ~3 min)"; node test/oracle90.js | grep -v "^  src" | head -8
