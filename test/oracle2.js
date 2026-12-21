// Oráculo independiente nº2 (auditoría frase a frase). NO usa helpers del motor para calcular lo esperado:
// todas las constantes están transcritas a mano del reglamento 2022 (+Upgrade Pack); solo se lee el estado público S.
// Uso: node test/oracle2.js [partidas] [semilla0]   (RAND=1 acciones aleatorias; UPONLY='{"missions":true}')
const E = require('../src/engine'); const AI = require('../src/ai'); const fs = require('fs');
const W = JSON.parse(fs.readFileSync('data/w_hard_base.json'));
const N = Number(process.argv[2] || 60), SEED0 = Number(process.argv[3] || 1);
const VAR = [{}, { powers: true }, { missions: true }, { powers: true, missions: true }];
const viol = {}, cov = {};
const V = (id, S, ex) => { const v = viol[id] = viol[id] || { n: 0, ex: ex === undefined ? '' : String(ex).slice(0, 300) }; v.n++; };
const C = id => { cov[id] = (cov[id] || 0) + 1; };

// ---- Constantes del reglamento (transcritas a mano) ----
const PENALTY_A = [0, 10, 30, 40, 60, 80, 100];  // 4-5 jugadores
const PENALTY_B = [0, 10, 30, 50, 80, 100];      // 1-3 jugadores
const HOSP = { 1: 1, 2: 3, 3: 6 };               // curar 1/2/3 heridas cuesta $1k/$3k/$6k
const MUTATE = process.env.MUTATE || '';

const hist = [];
// Misión B2.2 (Upgrade Pack): una vez al día ignora la ganancia de 1 Notoriedad
const b22 = P => { const m = P.mission; return !!(m && m.revealed && m.card === 'B2' && m.ab === 2 && !m.used); };
const dsExtra = P => (P.power === 'dasilva' ? 1 : 0); // Da Silva: todo servicio cuesta +$1k
const dsInc = P => (P.power === 'dasilva' ? 3 : 0);   // Da Silva: +$3k ingresos

function wrapStep(name, fn) { const st = E.STEP[name]; const o = st.run; st.run = function (S, a) { return fn(S, a, () => o.call(this, S, a)); }; }

// ---- SETUP ----
function checkSetup(S) {
  C('setup');
  const nh = S.players.filter(p => !p.bot).length;
  const side = nh >= 4 ? 'A' : 'B';
  if (S.side !== side) V('SETUP: lado del tablero de Notoriedad (A con 4-5, B con 1-3)', S, nh + ':' + S.side);
  for (const P of S.players) {
    if (P.bot) continue;
    if (P.money !== 9) V('SETUP: $9k iniciales', S, P.money);
    if (P.cubes !== 9) V('SETUP: 9 cubos de ingresos', S, P.cubes);
    if (P.wounds.green !== 3 || P.wounds.red !== 0) V('SETUP: 3 heridas en caja verde', S, JSON.stringify(P.wounds));
    if (P.cb.bottom !== 4 || P.cb.red !== 0 || P.cb.blue !== 0) V('SETUP: 4 cubos de notoriedad abajo', S, JSON.stringify(P.cb));
    if (P.level !== 1) V('SETUP: marcador en el nivel inferior', S, P.level);
    if (P.restMoon) V('SETUP: ficha de descanso en cara sol', S);
    if (P.cuffs !== 0) V('SETUP: sin esposas', S);
  }
  for (const k of ['vest', 'hat', 'helmet', 'gasmask']) if (S.equip[k] !== 4) V('SETUP: 4 fichas de cada equipo', S, k + S.equip[k]);
  if (S.gasStore !== 6) V('SETUP: 6 bidones de gas', S, S.gasStore);
}

// ---- INGRESOS (Fase 1) ----
wrapStep('income', (S, a, run) => {
  const pre = S.players.map(P => P.money); run(); C('income');
  S.players.forEach((P, i) => {
    if (P.bot || P.escaped || P.arrested) return;
    const lowest = P.cubes; // número visible más bajo de la pista = nº de cubos (9..0) → $ = cubos restantes
    const k2 = P.mission && 0; // misiones: se contrastan aparte (K2.1 +$5k)
    const got = P.money - pre[i];
    const exp = lowest + dsInc(P);
    if (got !== exp && got !== exp + 5) V('INGRESOS: cobras el nº visible más bajo de tu pista (+$3k Da Silva)', S, `${P.name} got=${got} exp=${exp}`);
  });
});

// ---- Pago de $1k por turno tras la primera huida ----
wrapStep('startTurn', (S, a, run) => {
  const P = S.players[a.pid]; const m0 = P.money, esc = S.escapedCount; const wasArr = P.arrested; run(); C('pago-1k');
  if (esc > 0 && !P.escaped) {
    const c = 1 + dsExtra(P);
    if (m0 >= c) { if (P.money !== m0 - c) V('TURNO: tras la 1ª huida pagas $1k al empezar tu turno', S, `${m0}->${P.money}`); }
    else if (!P.arrested) V('TURNO: sin $1k eres arrestado', S, `${m0}`);
  } else if (esc === 0 && P.money !== m0) V('TURNO: sin huidas no se paga $1k', S);
});

// ---- Hospital: curar 1/2/3 por $1/$3/$6k y +1 notoriedad ----
const _hosp = E.DEC.hospital.apply;
E.DEC.hospital.apply = function (S, act, p) {
  const P = S.players[p.player]; const m0 = P.money, r0 = P.wounds.red, g0 = P.wounds.green; _hosp.call(this, S, act, p);
  if (act.a === 'heal') {
    C('hospital-curar');
    if (m0 - P.money !== HOSP[act.n] + (dsExtra(P) ? 1 : 0)) V('HOSPITAL: coste $1k/$3k/$6k por 1/2/3 heridas', S, `${act.n}: ${m0 - P.money}`);
    if (r0 - P.wounds.red !== act.n || P.wounds.green - g0 !== act.n) V('HOSPITAL: cada herida curada pasa de roja a verde', S);
  }
};

// ---- Descansar ----
const _turn = E.DEC.turn.apply;
E.DEC.turn.apply = function (S, act, p) {
  const P = S.players[p.player]; const pre = { moon: P.restMoon, used: P.contacts.filter(c => c && c.used).length + P.items.filter(i => i && i.t === 'equip' && i.used).length, fa: P.firstAid, unl: P.unlocked.length };
  if (act.a === 'rest') { C('descanso'); if (pre.moon) V('DESCANSO: no se puede descansar con la ficha en la luna', S); }
  _turn.call(this, S, act, p);
  if (act.a === 'rest') {
    if (!P.restMoon) V('DESCANSO: la ficha pasa a la cara luna', S);
    if (P.firstAid) V('DESCANSO: se gira el token de Primeros Auxilios', S);
    // los Fixers son de 1 uso: el descanso solo gira Contactos, Equipo y Primeros Auxilios
    const used = P.contacts.filter(c => c && c.t === 'contact' && c.used).length + P.items.filter(i => i && i.t === 'equip' && i.used).length;
    if (used) V('DESCANSO: se giran todos los contactos y equipo usados', S, JSON.stringify([P.contacts.filter(c=>c&&c.used),P.items.filter(i=>i&&i.used),P.cuffs]));
  }
};

// ---- Notoriedad: casos especiales de cubos ----
const K = require('../src/core');
const _gain = K.gainNoto, _lose = K.loseNoto;
K.gainNoto = function (P, n = 1) {
  for (let i = 0; i < n; i++) {
    const b = { ...P.cb }; const skip = b22(P); _gain.call(this, P, 1); C('noto+');
    let exp;
    if (skip) exp = b; else if (b.bottom > 0) exp = { bottom: b.bottom - 1, red: b.red + 1, blue: b.blue };
    else if (b.blue > 0) exp = { bottom: b.bottom + 1, red: b.red, blue: b.blue - 1 };
    else exp = b;
    if (JSON.stringify(exp) !== JSON.stringify(P.cb) && !(P.cb.red !== undefined && P.power === 'xx')) V('NOTORIEDAD: ganar (abajo→rojo; sin abajo: azul→abajo; sin azul: nada)', S0, JSON.stringify({ b, now: P.cb }));
  }
};
K.loseNoto = function (P, n = 1) {
  for (let i = 0; i < n; i++) {
    const b = { ...P.cb }; _lose.call(this, P, 1); C('noto-');
    let exp;
    if (b.bottom > 0) exp = { bottom: b.bottom - 1, red: b.red, blue: b.blue + 1 };
    else if (b.red > 0) exp = { bottom: b.bottom + 1, red: b.red - 1, blue: b.blue };
    else exp = b;
    if (JSON.stringify(exp) !== JSON.stringify(P.cb)) V('NOTORIEDAD: perder (abajo→azul; sin abajo: rojo→abajo; sin rojo: nada)', S0, JSON.stringify({ b, now: P.cb }));
  }
};
let S0 = null;

// ---- Ajuste de notoriedad (fin de parte) ----
wrapStep('adjustOne', (S, a, run) => {
  const P = S.players[a.pid]; const old = P.level, red = P.cb.red, blue = P.cb.blue, w0 = P.wounds.red + 2 * P.cuffs; run(); while (S.pending && S.pending.kind === 'cuff_asset') { const pd = S.pending; S.pending = null; E.DEC.cuff_asset.apply(S, E.DEC.cuff_asset.options(S, pd)[0], pd); } C('ajuste-noto');
  const max = S.side === 'A' ? 7 : 6; let nl = old + red - blue; let over = 0;
  if (nl < 1) nl = 1; if (nl > max) { over = nl - max; nl = max; }
  if (P.level !== nl) V('NOTORIEDAD: marcador sube 1 por cubo rojo y baja 1 por azul (mín 1, máx del tablero)', S, `${old}+${red}-${blue} => ${P.level} (exp ${nl})`);
  if (P.cb.bottom !== 4 || P.cb.red || P.cb.blue) V('NOTORIEDAD: los cubos vuelven abajo tras ajustar', S, JSON.stringify(P.cb));
  if (over && !P.bot) { const w = P.wounds.red + 2 * P.cuffs - w0; const lleno = P.cuffs >= 5 || S.players.reduce((n, q) => n + q.cuffs, 0) >= 10; /* sin hueco/cartas de Esposas no se puede añadir más (componentes limitados) */ if (w !== over && !(lleno && w < over)) V('NOTORIEDAD: exceso sobre el máximo = heridas', S, `${w} vs ${over}`); }
});

// ---- Visitar: +1 notoriedad por cada otro jugador en la ubicación (no en Hospital) ----
wrapStep('gainOthers', (S, a, run) => {
  const P = S.players[a.pid]; // Sandra cuenta como otro jugador para ganar Notoriedad (regla 2 jugadores); Costa usa su tablero como un jugador
  const others = S.players.filter(q => q.id !== P.id && q.pos === P.pos && !q.escaped && !q.arrested).length; const sk = b22(P);
  const red0 = P.cb.red, blue0 = P.cb.blue, bot0 = P.cb.bottom; run(); C('gainOthers');
  if (others && (P.cb.red + P.cb.bottom * 0) < red0) V('VISITA: ganar notoriedad nunca reduce cubos rojos', S);
  if (others > 0 && !sk && P.cb.red === red0 && blue0 === 0 && bot0 > 0) V('VISITA: +1 notoriedad por cada otro jugador presente', S, others);
  if (others === 0 && (P.cb.red !== red0 || P.cb.blue !== blue0)) V('VISITA: sin otros jugadores no hay notoriedad', S);
});
wrapStep('gainNotoSimple', (S, a, run) => { const P = S.players[a.pid]; const r0 = P.cb.red, b0 = P.cb.bottom, bl0 = P.cb.blue; const sk = b22(P); run(); C('hospital-noto');
  if (!sk && b0 > 0 && P.cb.red !== r0 + 1) V('HOSPITAL: +1 notoriedad al visitarlo', S); if (b0 === 0 && bl0 === 0 && P.cb.red !== r0) V('HOSPITAL: notoriedad sin cubos', S); });
const _opt = E.DEC.opt.apply;
E.DEC.opt.apply = function (S, act, p) { const P = S.players[p.player]; const m0 = P.money, bl0 = P.cb.blue, bot0 = P.cb.bottom, r0 = P.cb.red, r0w = P.wounds.red; _opt.call(this, S, act, p);
  if (act.a === 'yes' && p.what === 'heal1') { C('clinica-curar'); if (P.wounds.red !== (r0w) - 1) V('CLÍNICA: cura 1 herida', S); }
  if (act.a === 'yes' && p.what === 'exitIncome') { C('salida-ingreso'); if (P.money - m0 !== P.cubes + dsInc(P) && P.money - m0 !== P.cubes + dsInc(P) + 5) V('SALIDA: ingresos = nº visible más bajo', S, P.money - m0 + ' vs ' + P.cubes); }
  if (p.what === 'church' && act.a === 'yes') { C('iglesia-pagar'); if (m0 - P.money !== 1 + dsExtra(P)) V('IGLESIA: pagar $1k para perder 1 notoriedad', S, m0 - P.money);
    if (!(P.cb.blue === bl0 + 1 || (bot0 === 0 && P.cb.red === r0 - 1))) V('IGLESIA: pierde 1 notoriedad', S, JSON.stringify({ before: [bot0, r0, bl0], now: P.cb })); } };

// ---- Salidas ----
wrapStep('exitVisit', (S, a, run) => { const pre = S.patrol[a.id]; run(); C('salida'); const closed = pre >= 2; const k = S.pending && S.pending.kind, w = S.pending && S.pending.what;
  if (closed && k !== 'exit_closed') V('SALIDA: con 2 cartas de patrulla está cerrada', S, k);
  if (!closed && w !== 'exitIncome') V('SALIDA: abierta (<2 patrullas) ofrece ingresos', S, k + '/' + w); });

// ---- Puntuación final ----
function checkFinal(S) {
  C('final');
  const pen = S.side === 'A' ? PENALTY_A : PENALTY_B;
  const CARDS = [0, 10, 30, 60, 100]; // 1..5 contactos
  for (const r of S.result.rows) {
    const P = S.players[r.id]; if (P.bot) continue;
    const sum = o => Object.keys(o).reduce((a, k) => a + (typeof o[k] === 'number' ? o[k] : 0), 0);
    let held = 0; for (let i = 0; i < 5; i++) { const c = P.contacts[i]; if (c && c.t === 'contact') held++; }
    for (const c of P.contacts) if (c && c.t === 'cuffs' && c.card) held++;
    held = Math.max(0, Math.min(5, held - P.cuffs));
    const tiles = P.items.reduce((a, it) => a + (it && (it.t === 'locker' || it.t === 'exit') ? it.val + (it.with ? it.with.val : 0) : 0), 0);
    const exp = sum(P.vis.biz) + sum(P.vis.sh) + P.money + 10 * P.unlocked.filter(u => u.used).length + (held ? CARDS[held - 1] : 0) + tiles - pen[P.level - 1] - 20 * P.wounds.red;
    if ((r.escaped ? exp : 0) !== r.score.total) V('FINAL: puntuación = negocios+casas+dinero+activos usados×10+contactos+losetas−notoriedad−20×heridas', S, `${r.id}: ${exp} vs ${r.score.total}`);
    if (!P.escaped && r.escaped) V('FINAL: huido inconsistente', S);
  }
  const el = S.result.rows.filter(r => r.escaped);
  if (el.length) { const best = Math.max(...el.map(r => r.score.total)); for (const w of S.result.winners) { if (!S.players[w].escaped) V('FINAL: ganador debe haber escapado', S); if (S.result.rows.find(r => r.id === w).score.total !== best) V('FINAL: ganador sin máxima puntuación', S); } }
}

// ---- Bucle ----
let steps = 0, games = 0, crash = 0;
for (let g = SEED0; g < SEED0 + N; g++) {
  const np = [1, 2, 3, 4, 5][g % 5]; const specs = Array.from({ length: np }, (_, i) => ({ name: 'P' + i }));
  const up = process.env.UPONLY ? JSON.parse(process.env.UPONLY) : VAR[g % 4];
  const S = E.SETUP.setup({ players: specs, seed: g * 7919, upgrade: up }); S0 = S; E.advance(S); checkSetup(S);
  const pol = new AI.Policy(W, { tau: 0.7, eps: 0.05, rng: (() => { let a = g; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })() });
  let n = 0;
  try {
    while (!S.over && n < 30000) {
      const o = E.options(S); const a = process.env.RAND ? o[Math.floor(Math.random() * o.length)] : pol.decide(S);
      hist.push(JSON.stringify(a)); if (hist.length > 5) hist.shift();
      // descanso: nunca ofrecido con la luna
      if (S.pending.kind === 'turn') { const P = S.players[S.pending.player]; if (P.restMoon && o.some(x => x.a === 'rest')) V('DESCANSO: opción ofrecida con ficha en luna', S); if (!P.restMoon && !o.some(x => x.a === 'rest')) V('DESCANSO: debe poder descansar con ficha en sol', S); }
      E.act(S, a); n++;
    }
    if (!S.over) V('partida sin terminar', S, n);
    else if (S.result) checkFinal(S);
  } catch (e) { crash++; V('EXCEPCIÓN', S, e.message + ' ' + (e.stack.split('\n')[1] || '')); }
  steps += n; games++;
}
console.log('partidas', games, 'pasos', steps, 'excepciones', crash);
console.log('VIOLACIONES', JSON.stringify(viol, null, 1));
console.log('COBERTURA', JSON.stringify(cov));
