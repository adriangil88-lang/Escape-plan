# Auditoría con oráculos independientes (Escape Plan)

Cinco oráculos + desempates sintéticos, todos independientes del motor (constantes transcritas a mano del reglamento 2022, del Upgrade Pack y de la lista "Descriptions of tiles and cards"; solo leen el estado público). Ejecutar todo: `tools/run_oracles.sh [partidas] [semilla]` (RAND=1 = acciones aleatorias).

| Oráculo | Reglas cubiertas |
|---|---|
| test/audit.js | invariantes de estado; visitas a Negocios/Casas Seguras/Bandas/Taquillas; orden de turno; patrullas por día; paso Evitar; escape y coste; Sandra/Costa (cartas, visitas); contactos; puntuación final |
| test/oracle2.js | preparación; ingresos; pago de $1k tras la 1.ª huida; descanso; cubos de notoriedad (casos especiales); ajuste de notoriedad (y heridas por exceso/esposas); +1 por otros jugadores (Sandra/Costa cuentan); Hospital, Clínica, Iglesia, Salidas; puntuación y ganador |
| test/oracle3.js | viaje (coste de PM por tipo de terreno, simetría del grafo, Ferry/agua, Metro con +1 PM una vez, Helipuerto 1 PM a 1–2 tiles, bidones +1 PM, PM iniciales); umbrales de notoriedad (líneas cruzadas, policías de los jugadores con menos notoriedad, 1/2/1 activos + disco); Fase Ciudad (≥2 vecinas, coincidencia de terreno, policías viajan con la tile, 2 policías al revelar); policías nunca en el Hospital ni repetidos; desempates |
| test/oracle4.js | Equipo (tipo de policía evitado, gratis); Primeros Auxilios; Fixers (Primeros auxilios, Disfraz, ID Card, Safe, Energy Drink, Teléfono, Helicóptero, Motocicleta); Activos (precio por espacio $5k…, Extra, Curar, Evitar tile, Mover policía F/C/S); Contactos (Informer, Medic, Fixer, Snitch, Medevac, Stunt, Fighter/Boxer/Ninja, Spy 2) |
| test/oracle5.js | Upgrade Pack: poderes (Bones, Kitty, Mr. V, Claws, Scar, Shadow, Ruby, Vinnie, Da Silva) y habilidades de misión |
| test/oracle6.js | Motocicleta, Banda (3 habilidades, marcador de control, 1 PM del helipuerto), Chopper, Helicóptero, Sewer (2 tiles en línea recta, 1 PM solo si cambia el terreno), Jet Ski; las 18 habilidades de misión (B1.1 B1.2 B1.3 B2.1 B2.2 B2.3 R1.1 R1.2 R1.3 R2.1 R2.2 R2.3 K1.1 K1.2 K1.3 K2.1 K2.2 K2.3) y los 12 objetivos de misión (cuándo se revela la carta). Modo PREREVEAL=1 reparte misiones ya reveladas con las 3 habilidades rotadas para cubrirlas todas |
| test/oracle_tie.js | desempate: puntos → dinero → menor notoriedad → menos heridas → victoria compartida; sin huidos no hay ganador |

## Resultado
- ~2.500 partidas con la IA y ~1.500 con acciones aleatorias (1–5 jugadores, con/sin poderes y misiones): 0 violaciones tras corregir 2 bugs reales (abajo). Tests unitarios 21/21.
- **Bugs reales del motor encontrados y corregidos (2):**
  1. **Spy 2** se quedaba boca arriba tras usarse (se giraba antes de resolver su efecto, y su propio "girar todo" lo volvía a levantar). El reglamento dice que los Contactos se giran tras resolver el efecto. Ahora acaba boca abajo (salvo K1.2, que paga $2k para no girarlo).
  2. **Misión R2.2** ("una vez al día, usa un Helipuerto como si tuvieras un helicóptero") no gastaba PM; el Helicóptero del reglamento gasta 1 PM. Ahora gasta 1 PM (decisión por ambigüedad según la filosofía del diseño: es "como si tuvieras" el Helicóptero).
- Mutaciones: 38 reglas rotas a propósito (25 anteriores + R2.2, Sewer, Chopper, K1.1, K1.2, R1.2, B2.1, Helicóptero, Helipuerto, K2.1, B1.1, B1.2): todas detectadas.
- Falsos positivos del oráculo (corregidos y documentados): heridas por esposas; Fixers de 1 uso no se giran al descansar; Sandra/Costa cuentan como jugador al ganar notoriedad; B2.2 ignora 1 ganancia/día; Sandra cuenta como policía de cualquier tipo y Costa ($3k) es evitable con Stunt; el Almacén (General Store) da ingresos al pagarse; K1.2 mantiene el Contacto sin girar; los iconos de Helipuerto vienen de la loseta, no de la ubicación.

## Sin verificar por oráculo (límite honesto)
- Geometría de las losetas (bordes y adyacencias), líneas de umbral y precios de los Contactos dependen de los datos del mod/imagen: el oráculo comprueba su coherencia, no la transcripción de cada imagen.
- Las 3 habilidades de Banda (perder notoriedad / Helipuerto con 1 PM / evitar todos los policías de una tile) están tomadas de la imagen del tablero; no hay texto que las contraste.
- La colocación de la loseta cuando no existe colocación legal (el reglamento no lo prevé; el motor relaja condiciones: ~1 de 80 partidas).
- Texto y orden exacto de los popups (UI), que no es regla de juego.
