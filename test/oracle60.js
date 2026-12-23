// Oráculo independiente nº60 (auditoría nº42): USAR UN MIEMBRO DE BANDA (pág. 19) en partidas reales IA-vs-IA.
// Transcrito: «Use a Gang member: Return one of your Gang members to the Gang space where you have a Gang Control marker to use any one of their 3 abilities.» Las 3 habilidades: «Lose 1 Notoriety»;
// «During the TRAVEL step, if you are on a tile with a Helipad, spend 1 MP to move to any Location or Land space on a City tile adjacent to or 2 tiles away…»; «During the AVOID step, ignore all the Police
// Officers on a tile of your choice.» «Once both Gang members have been returned, take back your Gang Control marker. The gang is available again to any player who wants to control it.»
// Pág. 9: perder Notoriedad: cubo de abajo → azul; sin cubos abajo, uno rojo vuelve abajo; sin rojos ni abajo, no se puede perder más ese turno.
const E = require('../src/engine'); const K = E.K; const X = require('../src/exec');
const n = Number(process.argv[2] || 10), seed0 = Number(process.argv[3] || 1);
let ok = 0, bad = 0; const cov = {}; const cv = (k) => cov[k] = (cov[k] || 0) + 1;
const T = (nm, got, exp) => { if (JSON.stringify(got) === JSON.stringify(exp)) ok++; else { bad++; if (bad < 25) console.log('FALLO', nm, 'obtenido', JSON.stringify(got), 'esperado', JSON.stringify(exp)); } };
const lcg = (s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
const canLose = (P) => P.cb.bottom + P.cb.red > 0;
const loseModel = (cb) => cb.bottom > 0 ? { bottom: cb.bottom - 1, red: cb.red, blue: cb.blue + 1 } : cb.red > 0 ? { bottom: cb.bottom + 1, red: cb.red - 1, blue: cb.blue } : cb;
const oa = X.applyExec; X.applyExec = function (S, P, act) {
  if (act.a !== 'gang') return oa.apply(this, arguments);
  const b = { g: P.gangs, at: S.gangAt[act.at] || 0, ctl: S.gangCtl[act.at], mk: P.gangMarkers, cb: Object.assign({}, P.cb), mp: S.turn ? S.turn.mp : null };
  T('el marcador de control de esa Banda es del jugador', b.ctl, P.id); T('tiene un miembro de banda para devolver', b.g >= 1, true);
  const r = oa.apply(this, arguments); cv('uso_' + act.ab);
  T('miembros del jugador −1', b.g - P.gangs, 1); T('miembro devuelto a la loseta +1', (S.gangAt[act.at] || 0) - b.at, 1);
  if (b.at + 1 >= 2) { cv('devuelve_marcador'); T('con los 2 miembros devueltos: marcador recuperado y Banda libre', [S.gangCtl[act.at], P.gangMarkers], [undefined, b.mk + 1]); }
  else T('con 1 miembro devuelto el marcador sigue puesto', [S.gangCtl[act.at], P.gangMarkers], [P.id, b.mk]);
  if (act.ab === 'noto') T('habilidad: perder 1 notoriedad (cubos)', P.cb, loseModel(b.cb)); if (act.ab === 'heli') T('habilidad Helipuerto: cuesta 1 PM', b.mp - S.turn.mp, 1);
  if (act.ab !== 'noto') T('las demás habilidades no tocan los cubos de notoriedad', P.cb, b.cb); return r; };
function checkOpts(S) { const p = S.pending; if (!p || p.player == null) return; const P = S.players[p.player]; if (!P || P.bot) return; let o; try { o = E.options(S); } catch (e) { return; }
  const g = o.filter(x => x.a === 'gang'); if (!g.length && !(P.gangs > 0 && Object.keys(S.gangCtl).some(k => S.gangCtl[k] === P.id))) return; cv('opciones_banda');
  const keys = Object.keys(S.gangCtl).filter(k => S.gangCtl[k] === P.id);
  for (const x of g) { T('opción de banda: sólo en Bandas con su marcador y con miembros disponibles', P.gangs > 0 && keys.includes(x.at), true); T('habilidad válida', ['noto', 'heli', 'avoid'].includes(x.ab), true);
    if (x.ab === 'heli') T('Helipuerto: sólo durante el VIAJE', p.kind, 'travel'); if (x.ab === 'avoid') T('Evitar: sólo durante el paso de EVITAR', S.turn && S.turn.stage === 'avoid', true); }
  const noto = g.filter(x => x.ab === 'noto').map(x => x.at).sort(); const expNoto = P.gangs > 0 ? keys.slice().sort() : [];
  if (['travel', 'turn', 'turn_end', 'avoid_ask', 'avoid'].includes(p.kind)) T('habilidad «perder notoriedad»: una por Banda controlada, aunque no queden cubos que perder (pág. 19: cualquiera de sus 3 habilidades)', noto, expNoto); }
// inyección: da al jugador al que le toca un control de Banda (2 miembros en su ficha) para ejercitar las 3 habilidades en todas las fases
const p0 = (S) => S.pending && S.pending.kind === 'turn' && S.players[S.pending.player] && !S.players[S.pending.player].bot;
function inject(S, rnd) { const P = S.players[S.pending.player]; if (P.gangs > 0 || P.gangMarkers < 1) return; const ks = Object.keys(S.gangAt); const free = ks.filter(k => S.gangCtl[k] == null); if (!free.length) return; const k = free[Math.floor(rnd() * free.length)]; if ((S.gangAt[k] || 0) < 2) return; P.gangs = 2; S.gangAt[k] = 0; S.gangCtl[k] = P.id; P.gangMarkers--; S.gangReserve = S.gangReserve; cv('inyeccion'); }
for (let g = 0; g < n; g++) { const rnd = lcg(seed0 * 1000 + g + 1); const np = [1, 2, 3, 4, 5][g % 5];
  const S = E.SETUP.setup({ players: Array.from({ length: np }, (_, i) => ({ name: 'p' + i, human: i === 0 })), seed: seed0 * 100 + g, upgrade: { powers: g % 2 === 0, missions: g % 3 !== 1 } });
  E.advance(S); let guard = 0;
  while (!S.over && guard++ < 12000) { if (!S.pending) { E.advance(S); continue; } if (p0(S) && rnd() < 0.5) inject(S, rnd); checkOpts(S); const o = E.options(S); if (!o.length) break; const gg = o.filter(x => x.a === 'gang'); E.act(S, gg.length && rnd() < 0.5 ? gg[Math.floor(rnd() * gg.length)] : o[Math.floor(rnd() * o.length)]); }
  T('la partida termina', S.over, true); }
console.log('cobertura', JSON.stringify(cov)); console.log('ok', ok, 'fallos', bad);
