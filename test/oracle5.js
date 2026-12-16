// Oráculo independiente nº5: UPGRADE PACK (poderes de jugador y misiones). Texto: "Rules & Cards - Missions & Powers".
const E = require('../src/engine'); const AI = require('../src/ai'); const K = require('../src/core'); const fs = require('fs');
const W = JSON.parse(fs.readFileSync('data/w_hard_base.json'));
const N = Number(process.argv[2] || 60), SEED0 = Number(process.argv[3] || 1);
const viol = {}, cov = {}; const V = (id, ex) => { const v = viol[id] = viol[id] || { n: 0, ex: ex === undefined ? '' : String(ex).slice(0, 300) }; v.n++; }; const C = id => { cov[id] = (cov[id] || 0) + 1; };
const POW = ['mrv', 'ladyt', 'bones', 'kitty', 'ruby', 'vinnie', 'claws', 'scar', 'shadow', 'dasilva'];
function wrapStep(name, fn) { const st = E.STEP[name]; const o = st.run; st.run = function (S, a) { return fn(S, a, () => o.call(this, S, a)); }; }
const gains = {}; const _g = K.gainNoto; K.gainNoto = function (P, n = 1) { gains[P.id] = (gains[P.id] || 0) + n; return _g.call(this, P, n); };

// Reparto de poderes: cada poder una sola vez
const _pp = E.DEC.pick_power.apply;
E.DEC.pick_power.apply = function (S, act, p) { const P = S.players[p.player]; const m0 = P.money, g0 = P.gas, store0 = S.gasStore; const taken = S.players.filter(q => q.power === act.id).length; if (taken) V('PODER: cada poder solo lo tiene un jugador', act.id); _pp.call(this, S, act, p); C('poder-' + act.id);
  if (act.id === 'bones' && (P.gas !== 1 || S.gasStore !== store0 - 1)) V('Bones: empieza con 1 bidón');
  if (act.id === 'kitty') { if (m0 - P.money !== 3) V('Kitty: $3k menos', m0 - P.money); if (P.gangs < 1) V('Kitty: empieza controlando Bandas'); } };
// Mr. V
const _mrv = E.DEC.mrv.apply; E.DEC.mrv.apply = function (S, act, p) { const P = S.players[p.player]; const w0 = P.wounds.red + 2 * P.cuffs; _mrv.call(this, S, act, p); while (S.pending && S.pending.kind === 'cuff_asset') { const pd = S.pending; S.pending = null; E.DEC.cuff_asset.apply(S, E.DEC.cuff_asset.options(S, pd)[0], pd); } C('mrv'); const w = P.wounds.red + 2 * P.cuffs - w0;
  const lleno = P.cuffs >= 5 || S.players.reduce((n, q) => n + q.cuffs, 0) >= 10; /* sin hueco/cartas de Esposas la herida no se puede colocar */ if ((act.a === 'lose' && w !== 0) || (act.a !== 'lose' && w !== 1 && !(lleno && w < 1))) V('Mr. V: perder la notoriedad no cuesta herida; ganar 1 o ninguna sí (1 herida)', act.a + ':' + w); };
// Claws: $2k por loseta extra, máx. 2
const _cl = E.DEC.claws.apply; E.DEC.claws.apply = function (S, act, p) { const P = S.players[p.player]; const m0 = P.money; if (act.n > 2) V('Claws: máx. 2 adicionales'); _cl.call(this, S, act, p); C('claws'); if (m0 - P.money !== 2 * act.n + (P.power === 'dasilva' ? act.n : 0)) V('Claws: $2k por loseta adicional', act.n + ':' + (m0 - P.money)); };
// Scar: $2k + bidón
['turn', 'travel', 'avoid'].forEach(k => { const o = E.DEC[k].apply; E.DEC[k].apply = function (S, act, p) { const P = S.players[p.player]; const m0 = P.money, g0 = P.gas, n0 = S.turn && S.turn.av ? S.turn.av.list.length : 0; o.call(this, S, act, p);
  if (act.a === 'scar') { C('scar'); if (P.power !== 'scar') V('Scar: solo Scar'); if (m0 - P.money !== 2 + (P.power === 'dasilva' ? 1 : 0) || g0 - P.gas !== 1) V('Scar: paga $2k y descarta un bidón', `${m0 - P.money}/${g0 - P.gas}`); if (n0 - S.turn.av.list.length !== 1) V('Scar: evita 1 policía'); }
  if (act.a === 'mab3') { C('mision-hab3'); if (n0 - S.turn.av.list.length !== 1) V('Misión hab.3: evita 1 policía'); if (!P.mission.used) V('Misión hab.3: una vez al día'); } }; });
// Kitty no contrata bandas; Shadow no reemplaza; Ruby/Vinnie
const _hg = E.STEP.hireGang.run; E.STEP.hireGang.run = function (S, a) { const P = S.players[a.pid]; const g0 = P.gangs; _hg.call(this, S, a); if (P.power === 'kitty' && P.gangs > g0) V('Kitty: no puede contratar Bandas'); if (P.mission && P.mission.revealed && P.mission.card === 'R1' && P.mission.ab === 2) C('R1.2-banda-gratis'); };
const _pi = E.DEC.place_item.options; E.DEC.place_item.options = function (S, p) { const r = _pi.call(this, S, p); const P = S.players[p.player]; C('place-item'); if (P.power === 'shadow' && r.some(o => o.repl)) V('Shadow: no puede reemplazar losetas'); if (P.power !== 'shadow' && r.some(o => o.stack)) V('apilar solo Shadow'); return r; };
let vis0 = null;
wrapStep('visit', (S, a, run) => { const P = S.players[a.pid]; const d = K.locDesc(S, P.pos); const closed = d.kind === 'business' && S.bizClosed[d.id]; const others = S.players.filter(q => q.id !== P.id && !q.escaped && !q.arrested && q.pos === P.pos).length;
  vis0 = { pid: P.id, g: gains[P.id] || 0, closed, kind: d.kind, others, key: S.turn.endKey }; run(); });
wrapStep('turnEnd', (S, a, run) => { if (vis0 && vis0.pid === a.pid) { const P = S.players[a.pid]; const got = (gains[P.id] || 0) - vis0.g;
    if (P.power === 'ruby' && vis0.closed && vis0.key && vis0.key.k === 'ruby') { C('ruby-cerrado'); if (got < vis0.others + 2) V('Ruby: +2 notoriedad al entrar en Negocio cerrado sin llave', `${got} vs ${vis0.others}+2`); }
    vis0 = null; } run(); });
const _lc = E.DEC.open_locker.options; E.DEC.open_locker.options = function (S, p) { const r = _lc.call(this, S, p); const P = S.players[p.player]; if (P.power === 'vinnie') { C('vinnie-taquilla'); if (!r.some(o => o.key && o.key.k === 'vinnie') && r.length > 1) V('Vinnie: puede abrir Taquillas sin llave'); } return r; };
// Orden de poderes día a día: refresco de habilidades de misión (una vez al día)
wrapStep('startDay', (S, a, run) => { run(); C('dia'); for (const P of S.players) if (P.mission && P.mission.revealed && P.mission.used && S.day > 1 && P.mission.ab !== 0) { /* una vez al día */ if (P.mission.used) V('Misión: la habilidad "una vez al día" se renueva cada día', P.mission.card + P.mission.ab); } });
let steps = 0, crash = 0;
for (let g = SEED0; g < SEED0 + N; g++) {
  const np = [1, 2, 3, 4, 5][g % 5]; const specs = Array.from({ length: np }, (_, i) => ({ name: 'P' + i }));
  const up = g % 3 === 0 ? { missions: true } : g % 3 === 1 ? { powers: true } : { powers: true, missions: true };
  const S = E.SETUP.setup({ players: specs, seed: g * 7919, upgrade: up });
  const pol = new AI.Policy(W, { tau: 0.7, eps: 0.05, rng: (() => { let a = g; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })() }); let n = 0;
  try { E.advance(S); while (!S.over && n < 30000) { const o = E.options(S); const a = process.env.RAND ? o[Math.floor(Math.random() * o.length)] : pol.decide(S); E.act(S, a); n++; } } catch (e) { crash++; V('EXCEPCIÓN', e.message + ' ' + (e.stack.split('\n')[1] || '')); }
  steps += n;
}
console.log('pasos', steps, 'excepciones', crash); console.log('VIOLACIONES', JSON.stringify(viol, null, 1)); console.log('COBERTURA', JSON.stringify(cov));
