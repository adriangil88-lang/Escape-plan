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
| test/oracle7.js | Sandra y Teniente Costa (tablas transcritas de las imágenes de sus mazos): signo de notoriedad por carta, +1 por otros jugadores, Contactos (Sandra descarta 2; Costa toma 1 solo en Negocios), cubos, cierre de Negocios, Fixer/llave de Casas Seguras, Taquillas por tienda (A marrón, B negro, C verde, D una de cada), losetas de Salida, bonos de grupo, salidas abiertas, adyacencia de Costa, carta retirada del juego |
| test/oracle_tie.js | desempate: puntos → dinero → menor notoriedad → menos heridas → victoria compartida; sin huidos no hay ganador |

## Resultado
- ~2.500 partidas con la IA y ~1.500 con acciones aleatorias (1–5 jugadores, con/sin poderes y misiones): 0 violaciones tras corregir 2 bugs reales (abajo). Tests unitarios 21/21.
- **Bugs reales del motor encontrados y corregidos (2):**
  1. **Spy 2** se quedaba boca arriba tras usarse (se giraba antes de resolver su efecto, y su propio "girar todo" lo volvía a levantar). El reglamento dice que los Contactos se giran tras resolver el efecto. Ahora acaba boca abajo (salvo K1.2, que paga $2k para no girarlo).
  2. **Misión R2.2** ("una vez al día, usa un Helipuerto como si tuvieras un helicóptero") no gastaba PM; el Helicóptero del reglamento gasta 1 PM. Ahora gasta 1 PM (decisión por ambigüedad según la filosofía del diseño: es "como si tuvieras" el Helicóptero).
- Mutaciones: 38 reglas rotas a propósito (25 anteriores + R2.2, Sewer, Chopper, K1.1, K1.2, R1.2, B2.1, Helicóptero, Helipuerto, K2.1, B1.1, B1.2): todas detectadas.
- Falsos positivos del oráculo (corregidos y documentados): heridas por esposas; Fixers de 1 uso no se giran al descansar; Sandra/Costa cuentan como jugador al ganar notoriedad; B2.2 ignora 1 ganancia/día; Sandra cuenta como policía de cualquier tipo y Costa ($3k) es evitable con Stunt; el Almacén (General Store) da ingresos al pagarse; K1.2 mantiene el Contacto sin girar; los iconos de Helipuerto vienen de la loseta, no de la ubicación.

## Sin verificar por oráculo (límite honesto)
- (Verificado contra imágenes) Geometría de losetas: 14 losetas comparadas con las imágenes del mod (regiones, lugares, helipuertos «H», ferris «F»); data/tiles.json coincide con una segmentación independiente (tile_analysis.json) en el 99,4 % de las muestras de borde (las 57 diferencias son de resolución en la frontera).
- (Verificado contra imágenes) Líneas de umbral y penalizaciones: tablero A [2,5,6] y 10/30/40/60/80/100; tablero B [2,4,5] y 10/30/50/80/100; recompensas 1/2/1 fichas + disco en la 3.ª línea. Coinciden.
- (Verificado contra imágenes) Precios de Contactos y Fixers: coinciden todos salvo la Motocicleta (imagen $1k, reglamento 2022 $2k); se mantiene $2k porque manda el libro.
- (Verificado contra imágenes) Habilidades de Banda: la del helipuerto lleva el mismo icono que el Chopper → sin coste de PM (corregido en el motor; antes costaba 1 PM). Perder 1 notoriedad y evitar los policías de una tile coinciden con el icono.
- La colocación de la loseta cuando no existe colocación legal (el reglamento no lo prevé; el motor relaja condiciones: ~1 de 80 partidas).
- Texto y orden exacto de los popups (UI), que no es regla de juego.

## Auditoría frase a frase nº2 (14-dic)
- Se recorrieron las 865 frases del reglamento 2022 y se cruzaron con los oráculos. Hueco encontrado: Sandra y Costa solo tenían comprobaciones mínimas. Nuevo test/oracle7.js (0 violaciones; 8 mutaciones detectadas).
- **Bug real corregido (1):** Costa tomaba un Contacto también en tiendas y salidas; su carta solo lleva el icono de Contacto en los Negocios (en tiendas y salidas solo lleva losetas). Ahora Costa toma Contacto solo en Negocios; Sandra sigue descartando 2 en Negocios, tiendas y salidas.
- Decisiones por ambigüedad (documentadas): (1) las tiendas/salidas de Costa toman las **2** losetas superiores según el texto del reglamento aunque la carta muestre «1x»; (2) cada pila de Costa puntúa solo su loseta de mayor valor (un 0 cuenta como el mayor de su pila); (3) en una salida abierta del día 3 Sandra solo se mueve (no suma notoriedad por otros jugadores).
- Ya verificado en la pasada anterior contra imágenes: geometría de losetas, umbrales, precios, habilidades de Banda (helipuerto sin PM).

## Auditoría frase a frase nº3 (14-dic): datos contra imágenes
- Contrastados con las imágenes del mod y fijados en test/oracle_data.js: las 9 cartas de Plan de Escape (valores por Negocio/Casa Segura), las 2 pilas de 5 losetas de Salida (0,0,50,50,70), las 3 Taquillas (negra 0/70/70/100/100, verde 0/60/60/60/90, marrón 0/80/110/110/110) y el coste/protección del Equipo.
- Diferencia de componentes (el reglamento gana): el mod trae 5 copias de cada Equipo; el reglamento dice 16 losetas en 4 tipos = 4 de cada una. El motor usa 4.
- Frases de reglas con texto truncado en el PDF (salidas, Taquillas): releídas del texto original; el motor coincide (salida abierta: ingresos opcionales + Contacto; cerrada: ingresos O loseta + Contacto; robo de losetas = nº de Contactos, +1 verde, −1 marrón).

## Auditoría con oráculo independiente nº4: leyes de conservación (test/oracle8.js)
- Comprueba tras cada paso, sin reutilizar lógica del motor: componentes finitos (contactos 33, +1 «Gas Can» con Upgrade Pack; llaves 9; taquillas 15; fixers 8; equipo 16; fichas de salida 10) nunca aumentan ni superan el total; 14 losetas de ciudad; 8 miembros de banda; 6 bidones; patrullas ≤5 y bloqueo ⇔ patrulla ≥2; esposas ≤5 por jugador y ≤10 en total; 9 cubos de ingreso por jugador; 4 de notoriedad; heridas 3; 2 marcadores de control; tiempo; contador de escapados.
- Una loseta robada y aún sin colocar («en vuelo») no cuenta como duplicada (falso positivo del oráculo, corregido).
- **Fallo real del motor corregido:** `takeWound` ponía una 6ª/7ª carta de Esposas con índice negativo (`P.contacts[-1]`). Ahora hay máximo 5 por jugador y 10 en total (componentes limitados); el cubo de herida pasa igualmente de rojo a verde. oracle2 acepta esa pérdida solo cuando no queda hueco/cartas.
- Mutaciones (cubo de ingreso, bidón, esposas sin tope, herida que pierde cubo): 5/5 detectadas.
- Nota de fuentes: `base_plain.txt` procede del reglamento 2018; el diff 2018→2022 solo cambia recuentos (32→33 contactos, 15→16 inspectores), «Heliport»→«Helipad» y una nota de Sandra; el motor ya usa los datos de 2022.

## Ambigüedades Sandra/Costa: resueltas con la fuente (reglamento 2022, búsqueda web)
- Costa en tiendas y salidas cerradas: «take the 2 topmost tiles» y los pone en una pila en un hueco de Objeto (Store D: la loseta superior de cada pila) → el motor ya lo hace.
- Puntuación de pilas de Costa: «choose the one with the highest value» (un 0 cuenta como la más alta de su pila) → el motor ya lo hace.
- Sandra en salida abierta el día 3: «she simply moves to that Location but does not perform any other action» → el motor ya lo hace (sin notoriedad).
- Costa se queda los contactos que toma (VideoGameGeek) → coincide. Sin FAQ oficial en BGG que contradiga el reglamento.

## Auditoría con oráculo independiente nº5: proceso y motor (test/oracle9.js)
- Tiempo (3 días, nunca retrocede ni salta), un turno por jugador y parte, arrestados no juegan; opciones nunca vacías ni duplicadas; toda opción ofrecida se ejecuta sin excepción sobre una copia; la acción de la IA siempre está entre las opciones; determinismo (misma semilla ⇒ mismo final); clonar el estado y continuar da el mismo final.
- Hallazgo: `core.clone` copiaba `_graph` (con Sets) por JSON y rompía las copias (`ferryBodies.has is not a function`). Corregido: el grafo derivado se omite y se reconstruye al primer uso.
- Mutaciones (no determinismo, salto de día): 2/2 detectadas.

## Auditoría con oráculos independientes nº6 y nº7: preparación y fases de la ronda
- **oracle10 (preparación, 1-5 jugadores, con/sin Upgrade Pack):** cara del tablero por nº de jugadores (1-3 → B, 4-5 → A), cierre de Negocios (2 visitas con 1-3 jugadores, 3 con 4-5), 2 losetas iniciales con la misma orientación, 4 pilas de 3 losetas, 14 losetas distintas, 5 cartas de patrulla (de 6, una al azar fuera), 30 policías (bolsa + losetas, 10 por tipo, sin repetidos en una loseta, ninguno en el Hospital), 9 llaves (3 por color, 3 por casa segura), 8 fixers, 5 taquillas por color, equipo 4×4, 6 bidones, 2 montones de salidas de 5, 33 contactos (+1 Gas Can) con exposición de 7, bandas 6 + 2 en la Sede, jugadores (Hospital, $9k, 9 cubos, 3 heridas verdes, Activos en su sitio, planes distintos), Sandra (2 jugadores, 3ª posición), Costa y Sandra (solitario, Costa 2ª). 0 violaciones; 6/6 mutaciones detectadas.
- **oracle11 (fases):** Patrulla (2/4/5 cartas acumuladas; el día 3 queda 1 sola salida abierta; una pila de salidas por salida bloqueada), Ciudad (4 losetas por día; adyacencia a ≥2 losetas recalculada desde las coordenadas; policías viajan con la loseta; la Sede de Bandas coloca 2 miembros de la reserva; la exposición se rellena con la loseta superior de cada pila), Cambio de día (Descanso a sol, tiempo al inicio). 0 violaciones; 3/3 mutaciones detectadas.
- No verificado de forma independiente: la coincidencia de tipos de terreno al colocar una loseta (depende de la geometría de bordes de las losetas, ya contrastada en la auditoría de datos).
- Falsos positivos del oráculo resueltos en esta ronda (con semillas nuevas): una Banda controlada aporta 2 miembros (límite 2 por marcador colocado, no 2 en total) y la habilidad K1.2 (pagar $2k para no girar el Contacto) también aplica al Jet Ski. El motor era correcto en ambos casos.

## Auditoría con oráculo independiente nº8: orden de turno, notoriedad, umbrales y escape (test/oracle12.js)
- Orden de turno (notoriedad ↓; empates con posiciones invertidas; día 1: el último pasa a primero), actualización de notoriedad (nivel + rojos − azules, mín. 1, máx. de la pista, 1 herida por exceso, 4 cubos abajo), umbrales (un movimiento de policía por cada jugador con menos notoriedad, que acabe ≥1 loseta más cerca, sin repetir tipo, nunca en el Hospital; 1/2/1 activos y disco extra solo en la 3ª línea), escape (solo día 3, 1 salida abierta, coste 0/5/10 según nº de jugadores y orden, $1k por turno tras el primer escape o arresto), turnos (1 por parte, 3-5 por día, Noche/Alba solo con un disco que ya se tenía al empezar la parte).
- **Fallo real del motor corregido:** la distancia «en losetas» (movimiento de policías por umbral, y Chopper/Helicóptero/habilidad de Helipuerto de 1-2 losetas) se medía sobre toda la rejilla del tablero, atravesando huecos aún vacíos. Ahora se mide solo a través de losetas colocadas (`bfsCityDist`). Antes un policía podía «acercarse» por un hueco sin que la distancia real por la ciudad cambiara.
- Mutaciones (empate sin invertir, línea 2 desbloquea 1, coste de escape desplazado, pago de $2k, sin herida por exceso, policía que no se acerca): 6/6 detectadas.

## Auditoría con oráculo independiente nº9: paso EVITAR (test/oracle13.js)
- Reconstruye las losetas dejadas observando cada acción de viaje (posición antes/después, sin leer `T.left`) y compara con la lista de policías a evitar: losetas dejadas sin la de destino (también con Metro/Helipuerto/Chopper: solo las de salto), Sandra como policía de cualquier tipo, al escapar se incluye la loseta de la salida, 1 herida por cada policía no evitado, Costa $3k o 2 heridas. 0 violaciones (IA y aleatorio); 4/4 mutaciones detectadas.
- **Ambigüedad documentada:** un viaje de ida y vuelta que acaba en la loseta de salida no está cubierto por el reglamento (solo cubre «otra loseta» y «misma loseta»). El motor evita a los policías de las losetas intermedias (filosofía de diseño: estuviste a la intemperie); la de destino nunca.

## oracle14 — Cobertura de anuncios (norma: toda acción automática se anuncia con popup + OK antes de ocurrir)
Cada paso que cambia el estado debe: anunciarse él mismo, descender de un paso anunciado o de una decisión humana, o ser contabilidad interna (partStart, nextTurn, turnEnd, startTurn, afterAvoid). Además el anuncio de la VISITA debe mencionar cada efecto automático real (notoriedad por otros jugadores, cubo, pérdida de notoriedad, llave, contacto, loseta de Salida).
Hallazgos corregidos: anuncios nuevos en pickBiz/pickSh (último Negocio/Casa Segura automático), placeGang (+2 bandas al colocar el Cuartel) y lockerChoose (Taquilla con losetas idénticas); el anuncio de visita ahora detalla los efectos. Mutaciones 3/3 detectadas (las que quitan un anuncio ya cubierto por el del padre son equivalentes).
Sin verificar: texto exacto de los popups (solo existencia y palabras clave).

## oracle15 — Puntuación final y ganador (pág. 21)
Recalcula desde el estado de cada jugador justo antes de endGame: dinero de Negocios G1/G2 y Casas Seguras según el Plan de Escape, dinero tras la pantalla, 10k por Activo usado, 0/10/30/60/100 por Contactos (descartando 1 por Esposas), losetas Taquilla/Salida, penalización de notoriedad, -20k por herida roja; Costa (planes, contactos, notoriedad; sin heridas ni dinero; siempre escapa); Sandra no puntúa. Ganador: sólo escapados, más total; desempates dinero → menos notoriedad → menos heridas → victoria compartida. Fin: tras el día 3 o sin humanos en juego. Incluye modo estrés (la mitad de las partidas fuerza empates y 0-5 contactos en el estado final).
Resultado: 0 violaciones; mutaciones 8/8 detectadas (contactos 100→90, tope de contactos, heridas, activos, elegibilidad, 3 desempates).
Sin verificar: tabla de penalización de notoriedad (impresa en el tablero, se toma de los datos) y pila de losetas de Costa (aleatoria en ceros).

## oracle16 — Losetas de Costa y verificación de la tabla de notoriedad
- Tabla de penalización de notoriedad VERIFICADA contra las imágenes del tablero (sheets/notor_a.jpg y notor_b.jpg): cara A 0/10/30/40/60/80/100 (líneas de umbral tras 2, 5 y 6), cara B 0/10/30/50/80/100 (líneas tras 2, 4 y 5); los iconos de umbral dan 1/2/1 activos y el 3.º, disco extra. Coincide con el motor.
- Costa: Tienda D = 1 loseta de cada pila en UNA pila; salida cerrada y Tiendas A/B/C = 2 losetas de su pila en UNA pila; puntuación = la mejor de cada pila, con el 0 como el máximo de su pila de origen (verde 90, negra 100, marrón 110, salida 70). Máximos comprobados contra los datos. Costa nunca puntúa dinero/heridas/activos y siempre escapa.
- HALLAZGO REAL: Costa sólo tiene 5 espacios de Objeto, pero el motor permitía una 6.ª pila (≈0,7 % de las partidas). Corregido (src/bots.js `costaMakeRoom`): con 5 pilas descarta una al azar (no mira las losetas) y gana 1 de notoriedad (regla general «reemplazas una carta o loseta de tu tablero»); consenso de BGG (5 pilas máx., +1 notoriedad). Ambigüedad residual: cuál se reemplaza (reglamento no lo dice; se elige al azar).
- Mutaciones 7/7 detectadas.

## oracle17 — Tiendas, Taquillas, Fixers y colocación de objetos (págs. 14-16)
Comprueba las opciones EXACTAS ofrecidas (conjuntos recalculados): Equipo (existencias, no repetir en la visita, máx. 2, precio, espacio de Objeto disponible), Fixer (cualquiera de la pila, precio, espacio), bidón (sólo con <2 y existencias; +1), Taquilla (llave del mismo color o llave maestra, nivel de notoriedad + Contactos sin los tapados por Esposas ≥ número de la loseta, llave girada, nº de losetas robadas = Contactos +1/0/-1, las demás vuelven a la pila) y colocación (vacío o sustituir una loseta que no sea Activo; sustituir = +1 notoriedad, sólo entonces). Estrés: 30 % de las visitas con 0-2 bidones.
Resultado: 0 violaciones en ~160 partidas; mutaciones 6/6 detectadas. Verificado contra las imágenes de la pág. 16: precios de Equipo 2/2/2/3, Taquilla negra mínimo 5 con losetas 0/70/70/100/100, Taquilla marrón mínimo 8 y robo -1. Sin verificar visualmente: mínimo 1 de la verde (imagen pequeña).

## Verificación profunda (tras oracle17)
- Barrido grande con semillas 31001-35001 (IA y acciones aleatorias) en todos los oráculos: 0 violaciones salvo un falso positivo de test/audit.js: medía la distancia de los policías movidos por la rejilla completa (a través de celdas vacías); ahora la mide sólo por losetas colocadas (igual que el motor desde oracle12).
- Taquilla verde verificada con la imagen de la loseta del mod (3×60, 1×90, mínimo «1+»); negra (2×70, 2×100, «5+») y marrón (1×80, 3×110, «8+») también. Los mínimos del motor coinciden.
- Colocación de losetas de Ciudad: el reglamento (pág. 7) exige ≥2 losetas vecinas y que algún tipo de terreno conecte con el mismo tipo de otra loseta; contacto en una esquina no cuenta. Regla del diseñador (FAQ de terceros): si no hay colocación con coincidencia, se prioriza tocar 2 losetas y se ignora el terreno (el motor ya lo hace: placementsFB).
- Colocación (CORREGIDO): pág. 8 «A Location is any space on a City tile which is not a Land type»: los bordes ocupados por un Lugar NO cuentan como terreno. El motor es estricto; se revirtió un cambio laxo erróneo. oracle3 recalcula el conjunto EXACTO de colocaciones ofrecidas (≥2 vecinas + terreno coincidente; sin ninguna, sólo ≥2 vecinas).

- Viaje de ida y vuelta (acaba en otra Ubicación de la loseta de salida): pág. 12 sólo manda evitar si acabas en una loseta DISTINTA y omite el paso entre Ubicaciones de la misma loseta → se omite. Ya no hay ambigüedad (oracle13 lo verifica).
- Pila 6ª de Costa: el reglamento no dice cuál; las pilas están boca abajo e indistinguibles, así que el azar es exacto; se aplica «como un jugador humano» (+1 notoriedad). oracle16 verifica ≤5 pilas y el +1.
- Sin fuente que lo cierre (no hay imagen del tablero solitario de Costa ni FAQ oficial): nº de espacios de Item de Costa (5, supuesto); redacción exacta de popups (el oráculo14 sólo exige existencia y efectos reales).
## oracle18 — Salidas (págs. 17 y 20) y patrulla
- Texto transcrito: visita a Salida abierta (ingreso opcional + Contacto) y cerrada (ingreso O loseta + Contacto); tirada = nº de Contactos no tapados por Esposas; se elige 1 en secreto; las demás vuelven a la pila y se baraja; pilas de 5 (10 losetas = 2 pilas); día 3 queda 1 salida abierta (1 carta).
- Comprueba: tipo de decisión según nº de cartas, conjunto exacto de opciones de la salida cerrada, nº de losetas robadas, conservación de la pila (robadas / devueltas), opciones de elección (valores distintos), invariantes patrulla/bloqueo/pilas libres en cada paso, y el estado del día 3. Modo estrés: fuerza elegir loseta y elecciones aleatorias.
- Mutaciones detectadas: loseta sin Contactos, robo +1, no devolver a la pila, cerrada con 1 carta.
- Sin fuente que lo cierre: los valores de las 2 pilas de Salida (0,0,50,50,70 en ambas) vienen de las imágenes del mod; no hay texto oficial.

## oracle19 — Viaje de extremo a extremo con grafo y geometría propios (págs. 10-11, 13-15)
- NO usa el grafo del motor: reconstruye la ciudad desde data/tiles.json + posición/rotación de las losetas con código propio y geometría hexagonal propia (coordenadas dobles; comprueba además los vecinos de CELLS del motor). Calcula por Dijkstra sobre (nodo, PM, bidones, metro) el CONJUNTO EXACTO de Ubicaciones donde se puede terminar el movimiento y lo compara con el conjunto que sale de explorar TODAS las opciones del motor (E.options sobre copias) al empezar cada viaje.
- Reglas aplicadas: 3 PM; salir/entrar de Ubicación 1 PM; cambio de tipo de Tierra 1; mismo tipo 0 (cruzando losetas); Ubicación↔Ubicación adyacente 1; agua sólo con Ferry en esa masa; Metro (sin coste, +1 PM una vez); Helipuerto (1 PM, a 1-2 losetas de distancia hexagonal, Tierra o Ubicación); bidones +1 PM (estrés: se fuerzan 1-2 bidones); «cannot visit = cannot end»: negocio ya visitado o cerrado sin llave, casa segura visitada, banda ocupada/controlada/sin $5k o sin miembros.
- Comprobación de datos: ninguna pareja de Ubicaciones de una misma loseta se toca (tile_analysis.json) → no hay enlaces Ubicación↔Ubicación dentro de una loseta; tipos de Ubicación únicos por loseta.
- Mutaciones detectadas: helipuerto a 3 losetas, metro sin +1 PM, un Ferry menos, casa segura repetible, negocio repetible, bordes sin invertir. («banda con marcador» es equivalente: al controlar una banda se retiran sus miembros, y la regla de miembros ya la cubre.)
- Supuestos importados (no verificables con texto): lista de losetas con Ferry (135, 139, 142, verificada con imágenes en la auditoría nº3) y el orden en sentido horario de las muestras de borde (derivado geométricamente: dos lados enfrentados se recorren al revés).
