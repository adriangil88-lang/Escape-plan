// Oráculo independiente nº57 (auditoría nº39): FICHA PERSONAL VISIBLE (src/view.js · mesa/mesaText, usada por la interfaz) frente al estado real, tras CADA acción de partidas IA-vs-IA.
// Reglamento transcrito: los Contactos, Activos, Fixers, Equipo, Taquillas/Salidas y Esposas ocupan los espacios de la ficha; las cubos de Notoriedad (abajo/rojo/azul), las Heridas verdes/rojas, las Esposas,
// el nº de cubos de Ingresos (9 menos uno por cada Negocio/Casa Segura visitado: «each cube on your income track represents a return from money invested in various Businesses»), bidones, Descanso (sol/luna),
// Primeros Auxilios y discos son visibles; la tarjeta de Plan de Escape y la Misión sin revelar «se revelan sólo al final» y NO deben mostrarse a otros jugadores («Escape Plan cards are revealed only at the end of the game»).
const E = require('../src/engine'); const V = require('../src/view');
const n = Number(process.argv[2] || 10), seed0 = Number(process.argv[3] || 1);
let ok = 0, bad = 0; const cov = {}; const cv = (k) => cov[k] = (cov[k] || 0) + 1;
const T = (nm, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (bad < 25) console.log('FALLO', nm, 'obtenido', JSON.stringify(got), 'esperado', JSON.stringify(exp)); } };
const lcg = (s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
const L = {  // etiquetas esperadas, escritas aquí con tablas propias
  asset: (e) => 'Activo ' + e.id, contact: (e) => 'Contacto ' + e.id + (e.used ? ' (usado)' : ''), equip: (e) => 'Equipo ' + e.id + (e.used ? ' (usado)' : ''), fixer: (e) => 'Fixer ' + e.id + (e.used ? ' (usado)' : ''),
  locker: (e) => 'Taquilla ' + e.color + ' $' + e.val + 'k', exit: (e) => 'Salida $' + e.val + 'k', cuffs: (e) => 'Esposas' + (e.card ? ' sobre ' + (e.card.t === 'asset' ? 'Activo ' : 'Contacto ') + e.card.id : '') };
const lab = (e) => e ? (L[e.t] ? L[e.t](e) : e.t) : '—';
let BIZ = 0;
function check(S) { const tex = {};
  for (const P of S.players.filter(p => !p.bot)) { cv('ficha');
    for (const viewer of [P.id, -1, (P.id + 1) % S.players.length]) { const m = V.mesa(S, P, viewer); const tx = V.mesaText(S, P, viewer).join('\n'); const own = viewer === P.id;
      T('objetos: una etiqueta por espacio, en su sitio', m.items, P.items.map(lab)); T('contactos: una etiqueta por espacio, en su sitio', m.contacts, P.contacts.map(lab));
      T('nº de fichas no vacías visibles = reales (objetos+contactos)', m.items.concat(m.contacts).filter(x => x !== '—').length, P.items.concat(P.contacts).filter(Boolean).length);
      T('números visibles', [m.level, m.cubes, m.wounds, m.cuffs, m.income, m.gas, m.gangs, m.discs, m.money], [P.level, { bottom: P.cb.bottom, red: P.cb.red, blue: P.cb.blue }, { green: P.wounds.green, red: P.wounds.red }, P.cuffs, P.cubes, P.gas, P.gangs, P.discs, P.money]);
      T('descanso y botiquín', [m.rest, m.firstAid], [P.restMoon ? 'luna' : 'sol', P.firstAid ? 'usado' : 'listo']);
      T('3 cubos de notoriedad suman 4', m.cubes.bottom + m.cubes.red + m.cubes.blue, 4);
      T('llaves visibles', m.keys, P.keys.filter(Boolean).map(k => k.color)); T('fichas de Activo', m.assets, P.unlocked.map(u => u.id + (u.used ? ' (usada)' : '')));
      const bz = Object.keys(S.bizCubes).filter(b => S.bizCubes[b].includes(P.id)).sort(), sh = Object.keys(S.shCubes).filter(b => S.shCubes[b].includes(P.id)).sort();
      T('Negocios visitados = donde hay un cubo suyo', m.bizVisited.slice().sort(), bz); T('Casas Seguras visitadas = donde hay un cubo suyo', m.shVisited.slice().sort(), sh);
      T('cubos de ingresos = 9 − visitas', P.cubes, 9 - bz.length - sh.length);
      if (own) { cv('dueño'); T('el dueño ve su Plan de Escape', m.plan, P.plan); T('texto del dueño incluye el plan', tx.includes('Plan de Escape: nº ' + P.plan), true); if (P.mission) T('el dueño ve su misión', m.mission, P.mission.card); }
      else { cv('rival'); T('un rival NO ve el Plan', [m.plan, m.mission], [undefined, undefined]); T('texto de rival sin Plan ni Misión', [tx.includes('Plan de Escape'), tx.includes('Misión')], [false, false]); } } } }
for (let g = 0; g < n; g++) { const rnd = lcg(seed0 * 1000 + g + 1); const np = [1, 2, 3, 4, 5][g % 5];
  const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'p' + i, human: i === 0 })), seed: seed0 * 100 + g, upgrade: { powers: g % 2 === 0, missions: g % 3 !== 1 } });
  E.advance(S); let guard = 0; check(S);
  while (!S.over && guard++ < 12000) { if (!S.pending) { E.advance(S); continue; } const o = E.options(S); if (!o.length) break; E.act(S, o[Math.floor(rnd() * o.length)]); if (guard % 3 === 0) check(S); }
  check(S); T('la partida termina', S.over, true); }
console.log('cobertura', JSON.stringify(cov)); console.log('ok', ok, 'fallos', bad);
