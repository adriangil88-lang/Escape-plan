# Auditoría con oráculos independientes (Escape Plan)

Cinco oráculos + desempates sintéticos, todos independientes del motor (constantes transcritas a mano del reglamento 2022, del Upgrade Pack y de la lista "Descriptions of tiles and cards"; solo leen el estado público). Ejecutar todo: `tools/run_oracles.sh [partidas] [semilla]` (RAND=1 = acciones aleatorias).

| Oráculo | Reglas cubiertas |
|---|---|
| test/audit.js | invariantes de estado; visitas a Negocios/Casas Seguras/Bandas/Taquillas; orden de turno; patrullas por día; paso Evitar; escape y coste; Sandra/Costa (cartas, visitas); contactos; puntuación final |
| test/oracle2.js | preparación; ingresos; pago de $1k tras la 1.ª huida; descanso; cubos de notoriedad (casos especiales); ajuste de notoriedad (y heridas por exceso/esposas); +1 por otros jugadores (Sandra/Costa cuentan); Hospital, Clínica, Iglesia, Salidas; puntuación y ganador |
| test/oracle3.js | viaje (coste de PM por tipo de terreno, simetría del grafo, Ferry/agua, Metro con +1 PM una vez, Helipuerto 1 PM a 1–2 tiles, bidones +1 PM, PM iniciales); umbrales de notoriedad (líneas cruzadas, policías de los jugadores con menos notoriedad, 1/2/1 activos + disco); Fase Ciudad (≥2 vecinas, coincidencia de terreno, policías viajan con la tile, 2 policías al revelar); policías nunca en el Hospital ni repetidos; desempates |
| test/oracle4.js | Equipo (tipo de policía evitado, gratis); Primeros Auxilios; Fixers (Primeros auxilios, Disfraz, ID Card, Safe, Energy Drink, Teléfono, Helicóptero, Motocicleta); Activos (precio por espacio $5k…, Extra, Curar, Evitar tile, Mover policía F/C/S); Contactos (Informer, Medic, Fixer, Snitch, Medevac, Stunt, Fighter/Boxer/Ninja, Spy 2) |
| test/oracle5.js | Upgrade Pack: poderes (Bones, Kitty, Mr. V, Claws, Scar, Shadow, Ruby, Vinnie, Da Silva) y habilidades de misión |
| test/oracle_tie.js | desempate: puntos → dinero → menor notoriedad → menos heridas → victoria compartida; sin huidos no hay ganador |

## Resultado
- ~1.000 partidas con la IA y ~600 con acciones aleatorias (1–5 jugadores, con/sin poderes y misiones): 0 violaciones reales, 0 excepciones. Tests unitarios 21/21.
- Mutaciones: 25 reglas rotas a propósito (coste del Hospital, ingresos, descanso, Iglesia, penalización y umbrales de notoriedad, cubos al perder, pago de $1k, salida abierta, ajuste de azules, máximo del tablero, dinero inicial, Metro, Helipuerto, bidones, PM iniciales, disco/activos de umbral, desempate por dinero, Vest, Curar, ID Card, Kitty, Claws, Scar): todas detectadas (`tools/mutaciones.sh`, `tools/mutaciones2.sh`).
- Falsos positivos del oráculo (corregidos y documentados): heridas por esposas (red−1, esposas+1); Fixers de 1 uso no se giran al descansar; Sandra/Costa cuentan como jugador para ganar notoriedad; misión B2.2 ignora 1 ganancia/día; Sandra cuenta como policía de cualquier tipo y Costa ($3k) es evitable con Stunt.
- Bugs reales del motor encontrados: ninguno.

## Sin verificar por oráculo (límite honesto)
- Geometría de las losetas (bordes y adyacencias) y las líneas de umbral dependen de los datos del mod/imagen: el oráculo comprueba su coherencia, no la transcripción de cada imagen.
- Uso de los Gang Members con Motocicleta/Fixer en todos sus efectos y Sewer/Jet Ski/Chopper en detalle; efectos de cada habilidad de misión salvo la 3.ª y Ruby/Vinnie.
- La colocación de la loseta cuando no existe colocación legal (el reglamento no lo prevé; el motor relaja condiciones: ocurre en ~1 de 80 partidas).
- Texto y orden exacto de los popups (UI), que no es regla de juego.
