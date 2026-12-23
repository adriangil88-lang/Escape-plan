'use strict';
const K = require('./core');
const { D, C, TILES, STACKS, ri, shuffle, rnd, log } = K;

const COLORS = ['green', 'orange', 'pink', 'purple', 'yellow'];

function newPlayer(id, color, name, bot) {
  return {
    id, color, name, bot: bot || null, human: false, ai: null,
    pos: null, escaped: false, arrested: false, escapeRank: null,
    money: bot ? 0 : 9, cubes: 9,
    level: 1, cb: { bottom: 4, red: 0, blue: 0 },
    wounds: { green: 3, red: 0 }, cuffs: 0,
    restMoon: false, firstAid: false /* true = usado (boca abajo) */, discs: 0, discUsed: 0,
    items: [null, null, null, null, null],
    contacts: [null, null, null, null, null],
    unlocked: [], // [{id, used}] en orden de precio 5,4,3,2,1,0
    keys: [null, null, null], // por casa segura: {color, used}
    gas: 0, gangs: 0, gangMarkers: 2,
    vis: { biz: {}, sh: {}, bonusBiz: [false, false], bonusSh: false },
    plan: null, power: null, mission: null,
    notes: {},
  };
}

function setup(opts) {
  opts = opts || {};
  const S = { rng: (opts.seed == null ? 12345 : opts.seed) >>> 0, log: [], q: [], pending: null, opts: { announce: !!opts.announce, upgrade: opts.upgrade || {} } };
  const specs = opts.players || [{ name: 'Jugador 1', human: true }, { name: 'IA 1' }];
  const n = specs.length;
  S.nHuman = n;
  S.side = n >= 4 ? 'A' : 'B';
  S.day = 1; S.part = 0; S.timeMarker = -1; S.phase = 'setup';
  S.closeAt = n >= 4 ? 3 : 2;

  // --- ciudad ---
  S.city = {}; S.officers = {}; S.bizAt = {}; S.shAt = {}; S.gangAt = {};
  S.bag = []; for (const t of D.POLICE) for (let i = 0; i < 10; i++) S.bag.push(t);
  const [c1, c2] = C.START_CELLS;
  const swap = rnd(S) < 0.5;
  const rot = rnd(S) < 0.5 ? 0 : 3;
  const hospCell = swap ? c2 : c1, gangCell = swap ? c1 : c2;
  S.city[hospCell] = { tile: K.START.hospital, rot };
  S.city[gangCell] = { tile: K.START.gang, rot };
  S.stacks = {}; for (const l of 'ABCD') S.stacks[l] = shuffle(S, STACKS[l].slice());
  S.display = {};
  for (const l of 'ABCD') { const t = S.stacks[l].shift(); S.display[l] = { tile: t, off: [] }; }
  for (const l of 'ABCD') { S.display[l].off.push(K.bagDraw(S), K.bagDraw(S)); }
  S.officers[gangCell] = [K.bagDraw(S), K.bagDraw(S)];
  for (const l of 'ABCD') K.dedupOfficers(S, S.display[l].off);
  K.dedupOfficers(S, S.officers[gangCell]);
  S.officers[hospCell] = [];
  K.rebuildGraph(S);
  S.hospitalKey = K.findLoc(S, 'hospital');
  // patrol
  S.patrolDeck = shuffle(S, [1, 1, 2, 2, 3, 3]); S.patrolDeck.splice(ri(S, 6), 1);
  S.patrol = { 1: 0, 2: 0, 3: 0 };
  S.blocked = { 1: false, 2: false, 3: false }; S.exitStack = { 1: null, 2: null, 3: null };
  S.exitFree = [shuffle(S, D.EXIT_STACK.slice()), shuffle(S, D.EXIT_STACK.slice())];
  // negocios / casas seguras
  S.bizFree = D.BIZ.slice(); S.shFree = ['sh1', 'sh2', 'sh3'];
  S.bizCubes = {}; D.BIZ.forEach(b => S.bizCubes[b] = []); S.shCubes = { sh1: [], sh2: [], sh3: [] }; // ids de jugador
  S.bizClosed = {}; S.shKeys = { sh1: [], sh2: [], sh3: [] };
  const keys = shuffle(S, ['black', 'black', 'black', 'green', 'green', 'green', 'brown', 'brown', 'brown']);
  ['sh1', 'sh2', 'sh3'].forEach((s, i) => { S.shKeys[s] = keys.slice(i * 3, i * 3 + 3); });
  // tiendas
  S.equip = { vest: 4, hat: 4, helmet: 4, gasmask: 4 }; S.gasStore = 6; S.discSupply = 8;
  S.fixers = shuffle(S, D.FIXERS.map(f => f.id));
  S.lockers = {}; for (const c of D.KEY_COLORS) S.lockers[c] = shuffle(S, D.LOCKERS[c].vals.slice());
  S.contactDeck = shuffle(S, D.CONTACTS.concat((S.opts.upgrade.powers || S.opts.upgrade.missions) ? [{ id: 'gascan', cost: 0, star: false, step: 'T' }] : []).map((c, i) => Object.assign({}, c, { uid: i })));
  S.contactDisplay = []; for (let i = 0; i < 7; i++) S.contactDisplay.push(S.contactDeck.shift());
  // bandas
  S.gangReserve = 6; S.gangAt = {}; S.gangCtl = {};
  S.gangAt[K.findLoc(S, 'ganghq')] = 2;
  // jugadores
  const cols = shuffle(S, COLORS.slice());
  S.players = [];
  const plans = shuffle(S, [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  specs.forEach((sp, i) => {
    const P = newPlayer(i, sp.color || cols[i], sp.name || ('Jugador ' + (i + 1)), null);
    P.human = !!sp.human; P.ai = sp.ai || null; P.level0 = 0;
    P.plan = plans.shift();
    P.pos = S.hospitalKey;
    P.items[2] = { t: 'asset', id: 'moveF' }; P.items[3] = { t: 'asset', id: 'moveC' }; P.items[4] = { t: 'asset', id: 'moveS' };
    P.contacts[2] = { t: 'asset', id: 'avoid' }; P.contacts[3] = { t: 'asset', id: 'masterkey' }; P.contacts[4] = { t: 'asset', id: 'heal' };
    P.unlocked = [{ id: 'extra', used: false }];
    S.players.push(P);
  });
  if (n <= 2) { // Sandra
    const sa = newPlayer(S.players.length, cols[n], 'Sandra', 'sandra'); sa.pos = S.hospitalKey; sa.sandraDeck = null; S.players.push(sa);
  }
  if (n === 1) { // Teniente Costa
    const co = newPlayer(S.players.length, cols[n + 1], 'Lt. Costa', 'costa'); co.pos = S.hospitalKey; co.plan = plans.shift(); co.costaCards = []; co.pile = [];
    S.players.push(co);
  }
  // orden de turno
  const firstHuman = ri(S, n);
  const humanOrder = []; for (let k = 0; k < n; k++) humanOrder.push((firstHuman + k) % n);
  S.order = humanOrder.slice();
  const sa = S.players.find(p => p.bot === 'sandra'), co = S.players.find(p => p.bot === 'costa');
  if (n === 1) S.order = [humanOrder[0], co.id, sa.id]; /* Costa 2º, Sandra 3º; el reparto del día 1 invierte los empates: Sandra y Costa mueven primero */
  else if (n === 2) S.order.splice(2, 0, sa.id);
  if (S.players.find(p => p.bot === 'sandra')) { const sa2 = S.players.find(p => p.bot === 'sandra'); sa2.deck = null; }
  S.sandraDeck = shuffle(S, D.SANDRA.map(c => c.slice()));
  S.costaDeck = shuffle(S, COSTA_DECK.map(c => c.slice()));
  S.turn = null; S.escapedCount = 0; S.over = false; S.result = null;
  S.q.push({ s: 'dealUpgrade' }, { s: 'startDay' });
  return S;
}

// Mazo del Teniente Costa: [ubicación, signo de notoriedad, efecto]
const COSTA_DECK = [
  ['exit3', -1, 'exit'], ['exit2', -1, 'exit'], ['casino', 1, 'biz'], ['storeA', 1, 'storeA'], ['sh1', -1, 'sh'], ['nightclub', 1, 'biz'], ['bar', 1, 'biz'],
  ['exit1', -1, 'exit'], ['restaurant', 1, 'biz'], ['storeC', 1, 'storeC'], ['storeB', -1, 'storeB'], ['gym', 1, 'biz'], ['sh2', -1, 'sh'],
  ['storeD', -1, 'storeD'], ['sh3', -1, 'sh'], ['art', 1, 'biz'],
];

module.exports = { setup, COLORS, COSTA_DECK, newPlayer };
