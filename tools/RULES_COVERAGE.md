# Cobertura frase a frase del reglamento (oráculo de cobertura, método nº2)

Frases con regla analizadas: **458** (Base + Upgrade Pack). Pruebas leídas: **92** archivos.

| Nivel | Significado | Frases |
|---|---|---|
| 2 | un MISMO fragmento (etiqueta de aserción o comentario) de una prueba junta todos sus conceptos | 393 (85.8%) |
| 1 | cada concepto está en alguna prueba, pero ninguna los junta | 43 (9.4%) |
| 0 | algún concepto no lo menciona ninguna prueba | 0 (0.0%) |
| M | sin conceptos del glosario pero verificada a mano en una prueba | 7 (1.5%) |
| N | sin conceptos del glosario (sin clasificar: relleno narrativo o por revisar) | 15 (3.3%) |

## Nivel 0 — SIN VIGILAR (ninguna prueba menciona el concepto) (0)


## Nivel 1 — conceptos vigilados por separado, nunca juntos (43)

- [Base p.4] Separate the Equipment tiles by type and place them face up in the corresponding spaces near the Convenience Store. — _conceptos: equipo, loseta, tienda; mejor prueba: oracle16.js: «Transcrito: Tienda D → toma la loseta superior de CADA pila de Taquill» (2/3)_
- [Base p.5] Place a First Aid token face up on its space. — _conceptos: primeros auxilios, espacio/hueco; mejor prueba: audit.js: «&&c.used&&i!==cs.slot&&!cs.keep) V(» (1/2)_
- [Base p.5] They place their Turn order marker on the first space of the Turn order track. — _conceptos: orden de turno, espacio/hueco; mejor prueba: audit.js: «R: orden de turno por notoriedad descendente» (1/2)_
- [Base p.5] Continuing in clockwise order, each other player places their Turn order markers in the next available space. — _conceptos: orden de turno, espacio/hueco; mejor prueba: audit.js: «R: orden de turno por notoriedad descendente» (1/2)_
- [Base p.5] Place 4 of Sandra’s Notoriety cubes and her 9 Income cubes next to the Game board. — _conceptos: notoriedad, ingresos, Sandra; mejor prueba: oracle18.js: ««When you visit an Exit: 1. Gain 1 Notoriety per other player in your » (2/3)_
- [Base p.5] Place Sandra’s pawn on the Hospital tile. — _conceptos: loseta, hospital, Sandra; mejor prueba: oracle10.js: «2. dos losetas iniciales, misma orientación, una con Hospital y otra c» (2/3)_
- [Base p.6] On the 3rd day, players attempt to leave the city through the only open exit, but they need to have enough money to pay for their escape; otherwise, they are arrested, score no points, and cannot win the game. — _conceptos: dinero, ciudad, salida, fase, arresto, puntuación; mejor prueba: oracle33.js: «); if (co) { co.escaped = false; co.pos = Object.keys(S2.city).length » (4/6)_
- [Base p.6] Due to these actions, players’ Notoriety may increase, unlocking new abilities, while unfortunately causing the Police Officers to become more aware of them. — _conceptos: notoriedad, policía, poder, desbloquear; mejor prueba: oracle12.js: «UMBRAL: un movimiento de policía por cada jugador con menos notoriedad» (2/4)_
- [Base p.6] Income Phase — Receive money for your investments and you may pay to unlock an Asset tile. 2. — _conceptos: dinero, ingresos, activo, loseta, fase, desbloquear; mejor prueba: oracle22.js: ««All game components are limited with the exception of money.» Compone» (4/6)_
- [Base p.6] After taking Income, all players with a Notoriety of 1 or 2 may spend $3k to unlock an Asset tile (see page 19). — _conceptos: notoriedad, dinero, ingresos, activo, loseta, desbloquear; mejor prueba: oracle2.js: «FINAL: puntuación = negocios+casas+dinero+activos usados×10+contactos+» (4/6)_
- [Base p.8] • If the tile has a Gang space on it, place 2 Gang members from their area on the board onto that Location. — _conceptos: banda, loseta, espacio/hueco; mejor prueba: oracle10.js: «2. dos losetas iniciales, misma orientación, una con Hospital y otra c» (2/3)_
- [Base p.8] In each part of the day, in turn order, players first take one Action each (and any number of Executive Actions), and after that, the Notoriety track is updated, which is also done in turn order. — _conceptos: notoriedad, orden de turno, fase; mejor prueba: audit.js: «R: orden de turno por notoriedad descendente» (2/3)_
- [Base p.8] The only time you may take fewer than 3 turns is during Day 3 when you can escape the city. — _conceptos: ciudad, salida, fase; mejor prueba: oracle11.js: «Oráculo independiente nº11: FASES DE LA RONDA. Patrulla (2 cartas días» (2/3)_
- [Base p.8] During the Night of each day, each player (in turn order) decides whether or not they want to discard one of their Extra Action discs to play during that part of the day. — _conceptos: disco, orden de turno, fase; mejor prueba: oracle10.js: «orden de turno: permutación de todos; con 2 jugadores Sandra en la 3ª » (2/3)_
- [Base p.10] You must always end your movement on a different Location than the one you started on, and may never end on a Land space (streets or water). — _conceptos: viaje, agua, espacio/hueco; mejor prueba: oracle28.js: «Parte A: tabla de las 33 cartas de Contacto transcrita A MANO de las i» (2/3)_
- [Base p.10] Move from a Location to an adjacent Land space. — _conceptos: viaje, ciudad, espacio/hueco; mejor prueba: oracle25.js: «(a) PH.landMatch del motor == «hay ≥ 60 px continuos del mismo terreno» (2/3)_
- [Base p.10] Move from a Land space to an adjacent Location. — _conceptos: viaje, ciudad, espacio/hueco; mejor prueba: oracle25.js: «(a) PH.landMatch del motor == «hay ≥ 60 px continuos del mismo terreno» (2/3)_
- [Base p.10] She spends one Movement point to leave the Business and onto the water, moves freely across the water, spends another Movement point to move from the water to the Commercial area, and then her final Movement point to enter the Con… — _conceptos: negocio, viaje, PM, agua, tienda; mejor prueba: oracle3.js: «Oráculo independiente nº3: VIAJE (coste de PM, metro, helipuerto, ferr» (3/5)_
- [Base p.11] If you begin your turn on a Subway or Heliport (i.e., you ended the previous turn there), you may use its ability or leave as normal. — _conceptos: metro, helipuerto, poder; mejor prueba: oracle13.js: «(la de salida y todas por las que pasaste), no los de la loseta donde » (2/3)_
- [Base p.12] on th e t ile w he re he started , an d al so th e Fed eral where he e nd ed his m ovem e n t. — _conceptos: viaje, loseta, estrella; mejor prueba: audit.js: «R: policía movido debe acercarse >=1 tile» (2/3)_
- [Base p.14] If this is your Escape Plan card, you receive income as soon as you visit the Bar, the Art Gallery, and Safe House 1. — _conceptos: ingresos, casa segura, salida, mazo/cartas, visitar; mejor prueba: oracle15.js: «(según la carta de Plan de Escape, sólo los visitados), dinero tras la» (3/5)_
- [Base p.19] U se a Gan g me mb er Return one of your Gang members to the Gang space where you have a Gang Control marker to use any one of their 3 abilities. — _conceptos: banda, poder, espacio/hueco; mejor prueba: oracle21.js: «Misión B1.2 (habilidad 1): ignoras a los otros jugadores en las Casas » (2/3)_
- [Base p.21] ESCAPING THE CITY Only on Day 3 can you escape the city. — _conceptos: ciudad, salida, fase; mejor prueba: oracle11.js: «Oráculo independiente nº11: FASES DE LA RONDA. Patrulla (2 cartas días» (2/3)_
- [Base p.22] During the Income Phase, Sandra does not receive any income. — _conceptos: ingresos, fase, Sandra; mejor prueba: oracle10.js: «orden de turno: permutación de todos; con 2 jugadores Sandra en la 3ª » (2/3)_
- [Base p.22] Sandra counts as another player for the purposes of increasing Notoriety if you visit a location where she is. — _conceptos: notoriedad, Sandra, visitar; mejor prueba: audit.js: «R: Sandra/Costa visita como mucho 1 ubicación por turno» (2/3)_
- [Base p.22] • Also, for the purposes of a player avoiding Police Officers, Sandra counts as another Police Officer of any type (chosen by the player avoiding her). — _conceptos: policía, evitar, Sandra; mejor prueba: audit.js: «R: policías a evitar != tiles abandonadas (sin la final)» (2/3)_
- [Base p.22] • Sandra is able to visit Businesses whether they are open or closed. — _conceptos: negocio, Sandra, visitar; mejor prueba: audit.js: «---- Oráculos de visita (Negocios, Casas Seguras, Bandas, Taquillas, H» (2/3)_
- [Base p.22] • At night and dawn, Sandra uses her Extra Action discs if she has any. — _conceptos: disco, fase, Sandra; mejor prueba: oracle10.js: «orden de turno: permutación de todos; con 2 jugadores Sandra en la 3ª » (2/3)_
- [Base p.22] SANDRA’S TURN On her turn, Sandra always moves, she never rests. — _conceptos: viaje, Sandra; mejor prueba: audit.js: «R: la carta de Sandra/Costa se retira del juego tras usarse» (1/2)_
- [Base p.22] Place one of Sandra’s cubes in the red hex of the Safe House. — _conceptos: casa segura, Sandra; mejor prueba: audit.js: «R: una Casa Segura solo se visita una vez» (1/2)_
- [Base p.22] If, on this turn, Sandra has now visited all 3 Safe Houses, she gets an Extra Action disc. — _conceptos: casa segura, disco, Sandra, visitar; mejor prueba: audit.js: «R: una Casa Segura solo se visita una vez» (2/4)_
- [Base p.22] If any or both of the discarded cards have the benefit of giving an Extra Action disc, Sandra gets that disc (or discs). 3. For Stores A, B, and C, discard one Locker tile at random from the depicted stack of Locker tiles (return… — _conceptos: loseta, tienda, taquilla, disco, Sandra, reserva, mazo/cartas; mejor prueba: oracle16.js: «Transcrito: Tienda D → toma la loseta superior de CADA pila de Taquill» (4/7)_
- [Base p.22] Move Sandra directly there (she has unlimited MP). — _conceptos: viaje, PM, Sandra; mejor prueba: oracle19.js: «Ubicaciones donde se puede terminar el movimiento (Dijkstra sobre esta» (2/3)_
- [Base p.22] Sandra loses 1 Notoriety. 2. D iscard one of the Exit tiles on this exit at random (return it to the box without anyone seeing it). 3. D iscard the 2 rightmost Contact cards (back to the game box). — _conceptos: notoriedad, contacto, loseta, salida, Sandra, mazo/cartas; mejor prueba: oracle15.js: «(según la carta de Plan de Escape, sólo los visitados), dinero tras la» (4/6)_
- [Base p.22] After all steps have been performed, remove that card from the game; Sandra never visits the same location twice. — _conceptos: Sandra, mazo/cartas, visitar; mejor prueba: audit.js: «R: la carta de Sandra/Costa se retira del juego tras usarse» (2/3)_
- [Base p.23] Costa Money, and do not place Asset tiles, Rest token, First Aid, or Gang Control markers. — _conceptos: dinero, activo, banda, loseta, Costa, descanso, primeros auxilios; mejor prueba: oracle4.js: «Oráculo independiente nº4: ACCIONES EJECUTIVAS (Equipo, Fixers, Primer» (4/7)_
- [Base p.23] Costa’s does not have an income track because he does not gain income during the game, but his 9 cubes will be used to track Safe Houses and Businesses he visits, just like Sandra. — _conceptos: ingresos, casa segura, negocio, Sandra, Costa, visitar; mejor prueba: oracle21.js: «Sólo una visita por Negocio y jugador. Casa Segura: 1. +1 Notoriedad p» (4/6)_
- [Base p.23] Costa will move first during phase 5. — _conceptos: viaje, fase, Costa; mejor prueba: oracle10.js: «orden de turno: permutación de todos; con 2 jugadores Sandra en la 3ª » (2/3)_
- [Base p.23] • Although Costa is a Police Officer, he is corrupt, so you need to pay $3k (to the bank) to “escape” from him when moving from a City tile containing Costa. — _conceptos: dinero, policía, viaje, loseta, ciudad, salida, Costa; mejor prueba: oracle13.js: «Sandra cuenta como un policía más (de cualquier tipo). Por cada policí» (5/7)_
- [Base p.23] • Costa does not score negative points for wounds, as that is not tracked. — _conceptos: herida, Costa, puntuación; mejor prueba: oracle13.js: «Sandra cuenta como un policía más (de cualquier tipo). Por cada policí» (2/3)_
- [Base p.23] Every time you increase Notoriety and cross any of the threshold lines on the Notoriety track Every time you Rest  By paying $3k during the Income phase at the beginning of the 2nd and 3rd day, if you have Notoriety below the f… — _conceptos: notoriedad, dinero, ingresos, fase, descanso; mejor prueba: oracle21.js: «Negocio: 1. +1 Notoriedad por cada otro jugador en tu Ubicación. 2. To» (3/5)_
- [Upgrade p.1] THE BO THE FIX GANG M HACKE You star SS You can ER You begi EM BER Yo R u can en only be used once a day, t with 1 Gas Cawn.ere Eq refresh Fixer tilfrom th n the game inGa ter a clos Receive income You trea t all City uipmen t til… — _conceptos: dinero, ingresos, negocio, fixer, banda, loseta, ciudad, salida, poder, fase, gasolina, estrella, mazo/cartas; mejor prueba: oracle29.js: «Misión de ejemplo K2: «Receive income from 2 Businesses OR Have 1 Lock» (5/13)_
- [Upgrade p.2] NOTORIETY STARS & METAL KEYS SANDRA AND Use these in place of the LT. — _conceptos: notoriedad, Sandra, estrella; mejor prueba: oracle2.js: «NOTORIEDAD: los cubos vuelven abajo tras ajustar» (2/3)_

## Nivel M — verificadas a mano (7)

- [Base p.8] All players must take one action during the Morning, Afternoon, and Evening. — _vigilada en oracle12/52_
- [Base p.8] Once you have done this, you take no further turns. — _vigilada en oracle12/20/52_
- [Base p.13] Each step is carried out in order and must be carried out unless the step includes the word may, in which case it is optional. — _vigilada en oracle26/33/52_
- [Base p.18] EXECUTIVE ACTIONS During your turn, there are a number of different Executive Actions that you can perform. — _vigilada en oracle4/6_
- [Base p.18] Any number of Executive Actions can be used during your turn. — _vigilada en oracle4/6_
- [Base p.20] Note that your token cannot go below the bottom of the track. — _vigilada en oracle27_
- [Base p.20] If it were to do this, leave it on the bottom row. — _vigilada en oracle27_

## Nivel N — sin clasificar por el glosario (revisar a mano) (15)

- [Base p.1] INTRODUCTION After a successful bank heist, you and your fellow thieves are laying low and enjoying the good life. — _sin conceptos_
- [Base p.1] Accusations are made, fingers are pointed, and after a heated argument, you decide to go your separate ways. — _sin conceptos_
- [Base p.1] Disguises may help, but they don’t fool everyone. — _sin conceptos_
- [Base p.3] 5 Player pawns, one color for each player — _sin conceptos_
- [Base p.4] I already told you I don’t know anything about any §@#$#!& setup; you can torture me all you want. — _sin conceptos_
- [Base p.4] Place the Game board in the middle of the playing area. — _sin conceptos_
- [Base p.4] The order of these does not matter. — _sin conceptos_
- [Base p.5] Choose one player color not currently in use this game. — _sin conceptos_
- [Base p.5] Each player chooses a color and takes the respective Player board, Player screen, and all pieces of their chosen color. — _sin conceptos_
- [Base p.5] Place your Player board in front of you and arrange the pieces as shown above: — _sin conceptos_
- [Base p.7] th e 2nd , a nd Claws pl ace s th e 3 rd . — _sin conceptos_
- [Base p.9] You can stil l use E xecut ive Act io ns. — _sin conceptos_
- [Base p.13] Don’t l e t yo u rsel f g et attac h ed to any thing you are not wil l ing to wal k out on in 3 0 — _sin conceptos_
- [Base p.15] Get it straight buster — I’m not here to say please, I’m here to tell you what to do and if self-preservation is an instinct you possess you’d better $&•#*% do it and do it quick. — _sin conceptos_
- [Upgrade p.1] You may look at your own illustration on their player board. — _sin conceptos_

## Cobertura por página (nivel 2 / frases)

Base p.1: 4/7 · Base p.3: 4/5 · Base p.4: 22/26 · Base p.5: 18/26 · Base p.6: 20/24 · Base p.7: 6/7 · Base p.8: 10/16 · Base p.9: 23/24 · Base p.10: 10/14 · Base p.11: 6/7 · Base p.12: 7/8 · Base p.13: 25/27 · Base p.14: 27/28 · Base p.15: 19/20 · Base p.16: 21/21 · Base p.17: 24/24 · Base p.18: 7/9 · Base p.19: 22/23 · Base p.20: 27/29 · Base p.21: 20/21 · Base p.22: 20/32 · Base p.23: 21/27 · Base p.24: 22/22 · Upgrade p.1: 6/8 · Upgrade p.2: 2/3
