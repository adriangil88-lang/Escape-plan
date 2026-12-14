// Datos transcritos de las imágenes/texto del mod, contrastados a mano (14-dic): Planes de Escape, Taquillas, losetas de Salida, Equipo.
const D = require('../src/defs'); let bad = 0; const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) { bad++; console.log('DATO ≠', m, JSON.stringify(a), JSON.stringify(b)); } };
const I = 'I';
const PLANS = [ // [casino,bar,restaurant],[gym,nightclub,art],[sh1,sh2,sh3] tal como se ven en las 9 cartas
  [[I, 90, 60], [70, I, 80], [50, 100, I]], [[90, 60, I], [I, 80, 70], [100, I, 50]], [[80, I, 70], [50, 100, I], [I, 60, 90]],
  [[60, I, 90], [80, 70, I], [I, 50, 100]], [[100, I, 50], [90, 60, I], [I, 80, 70]], [[I, 70, 80], [100, I, 50], [60, 90, I]],
  [[50, 100, I], [I, 90, 60], [70, I, 80]], [[70, 80, I], [I, 50, 100], [90, I, 60]], [[I, 50, 100], [60, I, 90], [80, 70, I]]];
const got = D.ESCAPE_PLANS.map(p => [[p.casino, p.bar, p.restaurant], [p.gym, p.nightclub, p.art], p.sh]); eq(got, PLANS, 'Planes de Escape');
const srt = a => a.slice().sort((x, y) => x - y);
eq(srt(D.EXIT_STACK), [0, 0, 50, 50, 70], 'Salida (2 pilas de 5)');
eq(srt(D.LOCKERS.black.vals), [0, 70, 70, 100, 100], 'Taquilla negra'); eq(srt(D.LOCKERS.green.vals), [0, 60, 60, 60, 90], 'Taquilla verde'); eq(srt(D.LOCKERS.brown.vals), [0, 80, 110, 110, 110], 'Taquilla marrón');
eq(Object.fromEntries(Object.entries(D.EQUIP).map(([k, v]) => [k, [v.cost, v.avoid.join('')]])), { vest: [2, 'F'], hat: [2, 'C'], helmet: [2, 'S'], gasmask: [3, 'SC'] }, 'Equipo'); eq(D.EQUIP_COPIES, 4, '4 copias por tipo (reglamento: 16 tiles en 4 tipos)');
console.log('datos ≠:', bad); process.exit(bad ? 1 : 0);
