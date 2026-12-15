// Oráculo independiente nº14: COBERTURA DE ANUNCIOS (norma del usuario: toda acción automática del motor se anuncia con popup + OK ANTES de que ocurra).
// Para cada paso que cambia el estado: (a) lo anuncia él mismo (announce con texto), o (b) desciende de un paso anunciado o de una decisión humana, o (c) es contabilidad interna (lista blanca).
// Además, el anuncio de la VISITA debe mencionar cada efecto automático que realmente se encola (ganar notoriedad por otros jugadores, cubo, perder notoriedad, llave, contacto...).
const E = require('../src/engine'); const AI = require('../src/ai'); const SETUP = require('../src/setup'); const fs = require('fs');
const W = JSON.parse(fs.readFileSync('data/w_hard_base.json'));
const N = Number(process.argv[2] || 12), SEED0 = Number(process.argv[3] || 1);
const viol = {}; const V = (id, ex) => { const v = viol[id] = viol[id] || { n: 0, ex: String(ex === undefined ? '' : ex).slice(0, 240) }; v.n++; };
const cov = {}; const Cv = id => { cov[id] = (cov[id] || 0) + 1; };
const strip = S => JSON.stringify(S, (k, v) => ['log', 'q', 'pending', 'rng', 'opts', '_graph'].includes(k) ? undefined : v);
const BOOK = new Set(['partStart', 'nextTurn', 'turnEnd', 'turnEndFinal', 'startTurn', 'afterAvoid']); // afterAvoid: sólo confirma el movimiento ya elegido por el jugador (P.pos = destino) // contabilidad interna: no cambia nada que el jugador deba decidir
let cur = { ann: false, dec: false }; let announcedNow = false;
const tag = (S, origin) => { for (const s of S.q) if (s._o === undefined) s._o = origin; };
const okOf = a => !!(a && a.__ok);
const mk = (s, v) => { if (!s.a) s.a = {}; if (s.a.__ok === undefined) Object.defineProperty(s.a, '__ok', { value: v, enumerable: false, writable: true, configurable: true }); };
for (const name of Object.keys(E.STEP)) { const d = E.STEP[name]; const o = d.run;
  d.run = function (S, a) { const before = strip(S); const ok = okOf(a);
    const r = o.call(this, S, a); const after = strip(S);
    if (before !== after) { Cv('paso-cambia:' + name); if (!ok && !BOOK.has(name)) V('SIN ANUNCIO: el paso ' + name + ' cambia el estado de forma automática sin anuncio ni decisión previa', name + ' <- ' + (a && a.__par)); }
    for (const s of S.q) { mk(s, ok); if (s.a && s.a.__par === undefined) Object.defineProperty(s.a, '__par', { value: name, enumerable: false, configurable: true }); } return r; }; }
const _adv = E.advance;
E.advance = function (S) { return _adv.call(this, S); };
// marcamos cada paso antes de ejecutarlo: ¿viene de un anunciado/decisión?
const _shift = Array.prototype.shift;
for (let g = 0; g < N; g++) {
  const np = [2, 3, 4, 5, 1][g % 5]; const up = g % 3 === 0 ? {} : g % 3 === 1 ? { missions: true } : { powers: true, missions: true };
  const S = SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'P' + i, human: i === 0 })), seed: SEED0 * 1000 + g, announce: true, upgrade: up });
  S.__meta = {}; let a = SEED0 + g; const rng = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
  const pol = new AI.Policy ? new AI.Policy(W, { tau: 0.7, eps: 0.05, rng }) : null;
  // seguimiento: pasos nacidos de una decisión humana o de un paso anunciado heredan _ok=true
  const mark = () => { for (const s of S.q) mk(s, true); };
  let n = 0; S.__meta.mark = true; E.advance(S);
  while (!S.over && n < 30000) { n++;
    const p = S.pending; let act;
    if (p.kind === 'announce') { if (p.step) { if (!p.step.a) p.step.a = {}; Object.defineProperty(p.step.a, '__ok', { value: true, enumerable: false, writable: true, configurable: true }); } act = { a: 'ok' }; } else { S.__meta.mark = true; act = pol.decide(S); }
    // antes del paso anunciado: el texto debe existir (el motor sólo crea 'announce' si hay texto)
    if (p.kind === 'announce') { Cv('anuncio'); if (!p.text || p.text.length < 12) V('ANUNCIO vacío o ilegible', p.step && p.step.s); }
    // visita: contrastar el anuncio con los efectos realmente encolados
    if (p.kind === 'announce' && p.step && p.step.s === 'visit') {
      const txt = p.text; const S2 = JSON.parse(JSON.stringify(S, (k, v) => k === '_graph' ? undefined : v));
      const need = []; const T = S.turn; const P = S.players[p.step.a.pid];
      const others = S.players.filter(q => q.id !== P.id && !q.escaped && !q.arrested && q.pos === P.pos).length;
      const kind = require('../src/core').locDesc(S, P.pos).kind;
      if (others && kind !== 'hospital' && kind !== 'ganghq' && !(kind === 'safehouse' && require('../src/powers').mab(P, 'B1', 1))) need.push(['notoriedad por otros jugadores', /\+\d+ de notoriedad/]);
      if (kind === 'business') need.push(['cubo en el Negocio', /cubo en el Negocio/], ['contacto', /Contacto/]);
      if (kind === 'safehouse') need.push(['cubo en la Casa Segura', /cubo en la Casa Segura/], ['perder notoriedad', /pierdes 1 de notoriedad/], ['llave', /Llave/]);
      if (kind === 'hospital') need.push(['ganar notoriedad', /ganas 1 de notoriedad/]);
      if (/^exit/.test(kind)) need.push(['loseta de Salida', /loseta de Salida/], ['contacto', /Contacto/]);
      for (const [nm, re] of need) { Cv('visita-' + nm); if (!re.test(txt)) V('ANUNCIO DE VISITA no menciona: ' + nm, kind + ' :: ' + txt); }
    }
    // los pasos nacidos tras este acto heredan la marca
    const q0 = S.q.length; E.act(S, act); mark();
  }
}
// PASO sin anuncio y SIN decisión: contabilizado arriba por meta.curOk (ver abajo)
const ids = Object.keys(viol); console.log('oracle14: ' + N + ' partidas · cobertura ' + Object.keys(cov).length + ' casos');
if (process.env.COV) console.log(cov);
if (ids.length) { for (const id of ids) console.log('  ✗ ' + id + ' ×' + viol[id].n + '  ej: ' + viol[id].ex); process.exit(1); } else console.log('VIOLACIONES {}');
