# Índice de reglas (auditoría nº67)

1019 frases únicas: cubierta 545, no normativa 474, hueco 0. Ancla propia 513, amplia 12, prueba entera 20, revisadas a mano 74.

## Límites
1. ANCLAJE HEURÍSTICO: la relación frase↔aserción de las frases no revisadas a mano se decide por vocabulario (glosario concepto EN → etiqueta ES, ponderado por rareza). "cubierta" significa «existe una aserción que habla de los mismos conceptos», NO «la aserción comprueba exactamente esa frase».
2. REVISIÓN HUMANA: sólo las frases del archivo data/rules_index_manual.json (campo manual:true) tienen la relación revisada; el resto no. Una persona debería revisar al menos las de ancla amplia o de prueba entera.
3. PRUEBAS ESTILO V: las pruebas que sólo llaman a V(...) al encontrar una violación no registran aserciones superadas; sus anclas se comprueban de forma estática (literal presente en el archivo) y por su resultado global.
4. EJECUCIÓN CORTA: cada prueba se ejecuta aquí con pocas partidas (6) sólo para verificar que existe, corre y pasa; la batería completa (tools/run_oracles.sh) usa 40+ partidas por semilla.
5. EXTRACCIÓN: frases troceadas por columnas con PyMuPDF; un cambio de maquetación del PDF cambia huellas aunque el texto sea el mismo (daría falso aviso de «reglamento cambiado», nunca un falso OK).
6. NO NORMATIVO: la clasificación automática (títulos, créditos, ejemplos, frases sin verbo de regla) puede esconder una regla como no normativa; sólo las manuales están revisadas.
7. FIXERS DEL UPGRADE PACK: 3 Fixers sin texto en ningún PDF ni en el mod: NO están implementados ni verificados (el usuario debe aportar el texto o una foto).
8. PARTIDAS REALES: el usuario no ha aportado registros de partidas reales (mesa o TTS): no se ha reproducido ni comparado ninguna. No se inventa.
9. PRUEBA VISUAL: ver tools/audit_visual.js; no mide dispositivo real, gestos táctiles ni rendimiento 3D en móvil.

## Dudas
- **D1 Disco de Acción Extra descartado**: vuelve a la reserva general (E.returnDisc); el libro sólo dice cómo se descartan en Noche/Alba y no a dónde van. Prueba `oracle52`. Pregunta: ¿Qué página del libro dice dónde va un disco de Acción Extra descartado: a la reserva general o fuera de la partida?
- **D2 Colocación de losetas sin ninguna posición legal**: se relaja primero la coincidencia de terreno y después el 2.º vecino (nunca se salta el turno). Prueba `oracle33`. Pregunta: Si no existe ninguna colocación que cumpla vecinos + terreno, ¿qué restricción se relaja primero según los autores?
- **D3 Médico / Primeros Auxilios / activo «curar» sin heridas rojas**: se ofrecen igualmente y no tienen efecto (regla literal «You may heal 1 Wound»); Clínica/Hospital/Iglesia sí exigen herida. Prueba `oracle79`. Pregunta: ¿Puede un jugador gastar el Médico o los Primeros Auxilios sin tener heridas rojas (gasta el uso sin efecto)?
- **D4 Teniente Costa en una Tienda con 5 pilas de taquilla**: descarta una pila entera al azar cuando no tiene hueco libre (sustituye exactamente una pila). Prueba `oracle16`. Pregunta: Cuando Costa visita una Tienda sin espacio libre, ¿cuál de sus pilas se sustituye: la más antigua, la de menor valor o una al azar?
- **D5 Primer jugador («quien robó un banco más recientemente»)**: se sortea con la semilla de la partida (no es verificable en digital). Prueba `oracle12`. Pregunta: ¿Se prefiere un sorteo o que el humano elija quién empieza en la versión digital?
- **D6 Teniente Costa y los efectos que evitan «todos los policías de una loseta»**: Costa es policía pero corrupto: el Coche rápido/Luchador/Boxeador/Ninja/activo «evitar» NO lo quitan (se le paga $3k o 2 heridas); sólo Stunt («1 policía de cualquier tipo») puede evitarlo. Prueba `oracle84`. Pregunta: «Avoid all Police Officers on one tile»: ¿incluye a Costa (que es un Police Officer) o hay que pagarle siempre?
- **D7 Escapar sin dinero suficiente (pág. 21)**: Se puede elegir salir sin dinero: tras el paso de Evitar el jugador es arrestado y queda fuera de la partida; no se le cobra nada y no puntúa. La IA nunca lo elige.. Prueba `oracle87`. Pregunta: «If you do not have enough money to escape the city, you are arrested»: ¿se puede intentar salir sin el dinero (y ser arrestado), o la opción no existe y el jugador simplemente no escapa?
