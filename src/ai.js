'use strict';
// IA con autoaprendizaje: política softmax lineal (pesos aprendidos por REINFORCE en partidas de autojuego).
// Todas las decisiones opcionales (elecciones, movimiento, ataque/evitar, retiradas, objetivos, posicionamiento,
// sacrificios, forzar decisiones del rival al mover policías) pasan por la misma política aprendida.
const E = require('./engine');
const X = require('./exec');
const T_ = require('./turn');
const K = E.K;
const { D, C } = K;

const ND = 26; // dimensión de rasgos de destino

// ---------- utilidades ----------
function dot(w, f) { let s = 0; for (let i = 0; i < f.length; i++) s += (w[i] || 0) * f[i]; return s; }
function planOf(P) { return D.ESCAPE_PLANS[P.plan]; }
function valOf(P, id) { const p = planOf(P); if (/^sh\d/.test(id)) return p.sh[Number(id[2]) - 1]; return p[id]; }
function lockedCount(P) { return E.lockedAssets(P).length; }
function dayFrac(S) { return (S.day - 1 + S.part / 5) / 3; }
function expectedWoundsNear(S, cell) { return K.officersAt(S, cell).length; }

// ---------- rasgos de ubicación (destino de movimiento) ----------
function locFeatures(S, P, key) {
  const f = new Array(ND).fill(0);
  const d = K.locDesc(S, key); if (!d) return f;
  const plan = planOf(P); const ct = E.contactsCountable(P);
  const woundsRed = P.wounds.red;
  const others = S.players.filter(q => q.id !== P.id && !q.escaped && !q.arrested && q.pos === key).length;
  f[17] = others / 2;
  switch (d.kind) {
    case 'business': {
      const v = plan[d.id];
      f[0] = 1; f[1] = v === 'I' ? 0.5 : v / 100; f[2] = v === 'I' ? 1 : 0;
      const g = D.BIZ_GROUP[d.id]; const gi = D.GROUPS[g].filter(b => P.vis.biz[b]).length;
      f[3] = gi / 2 + (gi === 2 ? 0.5 : 0);
      f[18] = (S.bizCubes[d.id].length + 1 >= S.closeAt) ? 1 : 0; // cerraría
      f[19] = ct < 5 ? 1 : 0.3;
      break;
    }
    case 'safehouse': {
      const v = plan.sh[Number(d.id[2]) - 1];
      f[4] = 1; f[5] = v === 'I' ? 0.5 : v / 100; f[6] = v === 'I' ? 1 : 0;
      f[20] = S.shKeys[d.id].length ? 1 : 0;
      break;
    }
    case 'storeA': case 'storeB': case 'storeC': case 'storeD': {
      f[7] = 1; f[8] = P.money >= 4 ? 1 : 0; f[21] = P.gas < 2 ? 1 : 0;
      f[22] = P.keys.some(k => k && !k.used) ? 1 : 0;
      break;
    }
    case 'ganghq': f[9] = (P.money >= 5 && S.gangCtl[key] == null && (S.gangAt[key] || 0) >= 2) ? 1 : 0; break;
    case 'clinic': f[10] = woundsRed / 3 + (lockedCount(P) ? 0.3 : 0); f[19] = ct < 5 ? 0.5 : 0; break;
    case 'church': f[11] = Math.max(0, P.level - 2) / 4 + (lockedCount(P) ? 0.2 : 0); f[19] = ct < 5 ? 0.5 : 0; break;
    case 'hospital': f[12] = woundsRed / 3; break;
    case 'subway': case 'heliport': f[16] = 1; break;
    default:
      if (/^exit/.test(d.kind)) {
        const id = Number(d.kind.slice(4));
        const open = S.patrol[id] === 1 && !S.blocked[id] && S.day === 3;
        if (open) f[13] = 1;
        else if (S.patrol[id] >= 2) f[14] = ct > 0 ? 1 : 0;
        else f[15] = 1;
        f[23] = dayFrac(S);
      }
  }
  f[24] = dayFrac(S);
  f[25] = P.money / 20;
  return f;
}

// ---------- alcanzabilidad y rutas ----------
// Dijkstra con pesos: coste PM + pequeña penalización por policías de las losetas que se abandonan
function routeWeights(S, P, key, kind) { return null; }
function dijkstra(S, P, srcId, opts) {
  opts = opts || {};
  const g = K.G(S); const n = g.nodes.length; const T = S.turn;
  const dist = new Array(n).fill(Infinity), mp = new Array(n).fill(Infinity), prev = new Array(n).fill(-1), via = new Array(n).fill(null);
  dist[srcId] = 0; mp[srcId] = 0;
  const done = new Array(n).fill(false);
  const blocked = new Set(opts.blocked || []);
  const water = (m) => m.kind === 'land' && m.ltype === C.LAND.WATER && !g.ferryBodies.has(g.body[m.id]) && !(T && T.jetski);
  for (;;) {
    let u = -1, best = Infinity;
    for (let i = 0; i < n; i++) if (!done[i] && dist[i] < best) { best = dist[i]; u = i; }
    if (u < 0) break; done[u] = true;
    const nu = g.nodes[u];
    const relax = (v, cost, hop) => {
      const nv = g.nodes[v];
      if (done[v] || water(nv) || blocked.has(nv.key)) return;
      let w = cost + 0.02;
      if (nv.cell !== nu.cell) w += 0.25 * (K.officersAt(S, nu.cell).length) + 0.4 * sandraAt(S, P, nu.cell);
      const nd = dist[u] + w;
      if (nd < dist[v]) { dist[v] = nd; mp[v] = mp[u] + cost; prev[v] = u; via[v] = hop || 'step'; }
    };
    for (const e of g.adj[u]) relax(e.to, e.cost);
    if (nu.kind === 'loc' && nu.name === 'subway') for (const m of g.nodes) if (m.kind === 'loc' && m.name === 'subway' && m.id !== u) relax(m.id, 0, 'subway');
    if (nu.kind === 'loc' && nu.name === 'heliport') for (const m of g.nodes) { const d = C.bfsCellDist(nu.cell, m.cell); if (d >= 1 && d <= 2) relax(m.id, 1, 'heliport'); }
  }
  return { dist, mp, prev, via };
}
function sandraAt(S, P, cell) { let c = 0; for (const q of S.players) if (q.bot && q.id !== P.id && !q.escaped && K.cellOfKey(q.pos) === cell) c++; return c; }
function pathTo(R, dst) { const p = []; for (let v = dst; v !== -1; v = R.prev[v]) p.push(v); return p.reverse(); }
function exposureOf(S, P, path, endCell) {
  const g = K.G(S); const left = new Set();
  for (let i = 0; i + 1 < path.length; i++) { const a = g.nodes[path[i]], b = g.nodes[path[i + 1]]; if (a.cell !== b.cell) left.add(a.cell); }
  left.delete(endCell);
  let x = 0; for (const c of left) x += K.officersAt(S, c).length + sandraAt(S, P, c);
  return x;
}

// ---------- destinos del viaje ----------
function destinations(S, P) {
  const T = S.turn; const g = K.G(S);
  const srcId = K.nodeId(S, T.pos);
  const R = dijkstra(S, P, srcId, {});
  const slack = P.gas + (T.subwayBonus ? 0 : 1);
  const res = [];
  for (const m of g.nodes) {
    if (m.kind !== 'loc' || m.key === T.pos && !T.moved) continue;
    if (m.key === T.start) continue;
    if (!isFinite(R.dist[m.id])) continue;
    if (R.mp[m.id] > T.mp + slack) continue;
    // clave necesaria
    const ks = keyChoices(S, P, m.key);
    for (const ko of ks) {
      if (!T_.canVisit(S, P, m.key, ko)) continue;
      const path = pathTo(R, m.id);
      const exp = exposureOf(S, P, path, m.cell);
      const lf = locFeatures(S, P, m.key);
      const f = lf.slice();
      f.push(-R.mp[m.id] / 3, -exp / 3, ko ? (ko.k === 'master' ? -0.3 : ko.k === 'ruby' ? -0.2 : -0.1) : 0);
      // posición futura: distancia a salidas/otras ubicaciones valiosas (preparar decisiones futuras)
      res.push({ key: m.key, ko, f, exp, mp: R.mp[m.id], id: m.id });
    }
  }
  return res;
}
function keyChoices(S, P, key) {
  const d = K.locDesc(S, key); if (!d || d.kind !== 'business' || !S.bizClosed[d.id]) return [null];
  const r = [];
  P.keys.forEach((k, i) => { if (k && !k.used) r.push({ k: 'key', i }); });
  P.unlocked.forEach((u, i) => { if (u.id === 'masterkey' && !u.used) r.push({ k: 'master', i }); });
  if (P.power === 'ruby') r.push({ k: 'ruby' });
  return r;
}

// ---------- firmas y rasgos numéricos por decisión ----------
function cardId(S, uid) { const c = S.contactDisplay.find(x => x.uid === uid); return c ? c.id : '?'; }
function sigOf(S, P, kind, o, p) {
  switch (kind) {
    case 'contact_pick': return `cp|${o.a}|${cardId(S, o.uid)}` + (o.a === 'replace' ? `|${P.contacts[o.i].id}` : '');
    case 'place_tile': return `pt|${S.display[o.stack].tile}`;
    case 'pick_biz': return `pb|${o.id}`;
    case 'pick_sh': return `ps|${o.id}`;
    case 'choose_asset': return `ca|${o.id}`;
    case 'buy_fixer': return `bf|${o.id || o.a}`;
    case 'buy_equip': return `be|${o.id || o.a}`;
    case 'opt': return `opt|${p.what}|${o.a}`;
    case 'move_police': return `mp|${o.t}`;
    case 'step': return `st|${o.a}`;
    case 'turn': case 'travel': case 'avoid': case 'turn_end': {
      let s = `${kind}|${o.a}`;
      if (o.a === 'contact') s += '|' + P.contacts[o.slot].id + (o.ab ? '|' + o.ab : '') + (o.free ? '|free' : '') + (o.keep ? '|keep' : '');
      else if (o.a === 'equip') s += '|' + P.items[o.slot].id;
      else if (o.a === 'fixer') s += '|' + P.items[o.slot].id + (o.ab ? '|' + o.ab : '');
      else if (o.a === 'asset') s += '|' + P.unlocked[o.idx].id;
      else if (o.a === 'gang') s += '|' + (o.ab || '');
      return s;
    }
    default: return `${kind}|` + [o.a, o.id, o.color, o.val, o.n, o.which].filter(x => x !== undefined).join('|');
  }
}
function numFeatures(S, P, kind, o, p, ctx) {
  switch (kind) {
    case 'step': return ctx.f(o);
    case 'unlock_offer': return [P.money / 10, P.level / 3, lockedCount(P) / 6];
    case 'place_tile': {
      const myCell = K.cellOfKey(P.pos); const d = S.display[o.stack];
      const cell = o.cell;
      let adj = 0; for (const nb of C.CELLS[cell].nb) if (nb >= 0 && S.city[nb]) adj++;
      const oppD = S.players.filter(q => q.id !== P.id && !q.bot && !q.escaped && !q.arrested).map(q => C.bfsCellDist(cell, K.cellOfKey(q.pos)));
      const avgOpp = oppD.length ? oppD.reduce((a, b) => a + b, 0) / oppD.length : 0;
      return [adj / 4, d.off.length / 2, C.bfsCellDist(cell, myCell) / 4, avgOpp / 4, ctx && ctx.match ? ctx.match(o) : 0];
    }
    case 'pick_biz': { const v = valOf(P, o.id); return [v === 'I' ? 0.5 : v / 100, v === 'I' ? 1 : 0, C.bfsCellDist(K.cellOfKey(p.key), K.cellOfKey(P.pos)) / 4]; }
    case 'pick_sh': { const v = valOf(P, o.id); return [v === 'I' ? 0.5 : v / 100, v === 'I' ? 1 : 0, C.bfsCellDist(K.cellOfKey(p.key), K.cellOfKey(P.pos)) / 4]; }
    case 'move_police': {
      const my = P.escaped && P.lastCell != null ? P.lastCell : K.cellOfKey(P.pos);
      const dSrc = C.bfsCellDist(o.from, my), dDst = C.bfsCellDist(o.to, my);
      const tgt = p.target; const gain = C.bfsCellDist(o.from, tgt) - C.bfsCellDist(o.to, tgt);
      return [dSrc / 4, dDst / 4, gain / 2, (S.officers[o.to] || []).length / 2, o.from === my ? 1 : 0, o.to === my ? 1 : 0];
    }
    case 'turn': {
      if (o.a === 'rest') { const used = P.contacts.filter(c => c && c.used).length + P.items.filter(i => i && i.used && i.t === 'equip').length + (P.firstAid ? 1 : 0); return [used / 4, lockedCount(P) / 6, P.wounds.red / 3, dayFrac(S)]; }
      if (o.a === 'move') return [dayFrac(S), P.money / 20, P.wounds.red / 3, S.day === 3 ? 1 : 0];
      return [dayFrac(S), P.money / 20, 0, 0];
    }
    case 'travel': {
      if (o.a === 'contact' || o.a === 'fixer' || o.a === 'asset' || o.a === 'gang' || o.a === 'firstaid') {
        let cost = 0; if (o.a === 'contact') cost = P.contacts[o.slot].cost; if (o.a === 'asset') cost = E.assetPrice(P, o.idx);
        return [cost / 5, P.money / 20, P.level / 4, P.wounds.red / 3, ctx && ctx.progress ? ctx.progress : 0];
      }
      return [0, 0, 0, 0, 0];
    }
    case 'avoid': {
      const list = S.turn.av.list.filter(e => e.t !== '$');
      if (o.a === 'done') return [list.length / 3, list.length / 3 * (P.wounds.green === 0 ? 1 : 0), P.wounds.green / 3, 0, 0];
      let cost = 0, saved = 0;
      if (o.a === 'contact') cost = P.contacts[o.slot].cost; else if (o.a === 'asset') cost = E.assetPrice(P, o.idx);
      if (o.cell != null) { if (o.t) saved = 1; else saved = S.turn.av.list.filter(e => e.cell === o.cell && e.t !== '$').length; }
      const star = o.a === 'contact' && P.contacts[o.slot].star ? 1 : 0;
      return [saved / 3, cost / 5, star, P.money / 20, (S.turn.av.list.length - saved) / 3];
    }
    case 'night_offer': return [P.discs / 2, P.money / 20, dayFrac(S)];
    case 'contact_pick': return [E.contactsCountable(P) / 5, P.money / 20];
    case 'hospital': return [P.wounds.red / 3, P.money / 20, o.n ? o.n / 3 : 0];
    case 'opt': return [P.money / 20, P.wounds.red / 3, P.level / 4, lockedCount(P) / 6];
    default: return [P.money / 20, dayFrac(S)];
  }
}

// ---------- Política ----------
class Policy {
  constructor(W, opts) {
    this.W = W || { b: {}, n: {}, d: new Array(ND + 3).fill(0) };
    this.tau = opts && opts.tau != null ? opts.tau : 1;
    this.eps = opts && opts.eps != null ? opts.eps : 0;
    this.rng = (opts && opts.rng) || Math.random;
    this.record = !!(opts && opts.record);
    this.traj = [];
  }
  w(kind) { if (!this.W.n[kind] && kind === 'step') this.W.n[kind] = [-3, -0.3, -0.4, 0, -1.5, 0, 0, 0]; return this.W.n[kind] || (this.W.n[kind] = new Array(8).fill(0)); }
  softmax(scores) {
    const t = this.tau; let m = -Infinity; for (const s of scores) if (s > m) m = s;
    const ex = scores.map(s => Math.exp((s - m) / t)); const z = ex.reduce((a, b) => a + b, 0);
    return ex.map(x => x / z);
  }
  pick(probs) { let r = this.rng(), c = 0; for (let i = 0; i < probs.length; i++) { c += probs[i]; if (r <= c) return i; } return probs.length - 1; }

  /** Elige una acción para la decisión pendiente. Devuelve la acción. */
  decide(S) {
    const p = S.pending; const kind = p.kind;
    if (kind === 'announce') return { a: 'ok' };
    const P = S.players[p.player];
    let opts = E.options(S);
    if (opts.length === 1) return opts[0];
    if (kind === 'travel') return this.decideTravel(S, P, opts);
    return this.choose(S, P, kind, opts, p, null, true);
  }
  choose(S, P, kind, opts, p, ctx, rec) {
    const wn = this.w(kind);
    const sigs = opts.map(o => sigOf(S, P, kind, o, p));
    const nfs = opts.map(o => numFeatures(S, P, kind, o, p, ctx));
    const scores = opts.map((o, i) => (this.W.b[sigs[i]] || 0) + dot(wn, nfs[i]));
    let probs = this.softmax(scores);
    let idx;
    if (this.eps > 0 && this.rng() < this.eps) idx = Math.floor(this.rng() * opts.length); else idx = this.pick(probs);
    if (this.record && rec) this.traj.push({ pl: P.id, kind, sigs, nfs, probs, idx });
    return opts[idx];
  }
  decideTravel(S, P, opts) {
    opts = opts.filter(o => !(o.a === 'escape' && o.broke)); // la IA nunca elige salir sin dinero (sería arrestada)
    const T = S.turn;
    // 1) escoger destino (una vez por turno de movimiento, o si el plan dejó de ser válido)
    let plan = T.plan;
    const endOpts = opts.filter(o => o.a === 'end' || o.a === 'escape');
    if (plan && plan.key !== T.pos && !opts.some(o => o.a === 'step' || o.a === 'subway' || o.a === 'heliport')) plan = null;
    if (!plan || plan.stale) plan = this.planDestination(S, P);
    T.plan = plan;
    // 2) candidatos: seguir plan o acciones ejecutivas
    const exec = opts.filter(o => o.a !== 'step' && o.a !== 'subway' && o.a !== 'heliport' && o.a !== 'end' && o.a !== 'escape' && o.a !== 'gas' && o.a !== 'cancel');
    const follow = this.followPlan(S, P, opts, plan);
    if (!exec.length) return follow || opts[0];
    const cands = [{ a: '__follow' }].concat(exec);
    const act = this.choose(S, P, 'travel', cands, S.pending, { progress: plan ? 1 : 0 }, true);
    if (act.a === '__follow') return this.decideStep(S, P, opts, plan, follow);
    return act;
  }
  /** Movimiento: elige el paso (o bidón) con política aprendida; el camino más corto solo aporta una característica. */
  decideStep(S, P, opts, plan, follow) {
    const T = S.turn; const g = K.G(S);
    if (!follow || !plan || plan.none || T.pos === plan.key) return follow || opts.find(o => o.a === 'cancel') || opts[0];
    const dstId = K.nodeId(S, plan.key);
    const R = dijkstra(S, P, dstId, { blocked: T.path.concat([T.start]).filter(k => k !== plan.key) });
    const hereN = g.nodes[K.nodeId(S, T.pos)];
    const cand = opts.filter(o => o.a === 'step' || o.a === 'subway' || o.a === 'heliport' || o.a === 'gas');
    if (cand.length < 2) return follow;
    const need = R.mp[K.nodeId(S, T.pos)]; const lack = isFinite(need) && need > T.mp ? 1 : 0;
    const raw = new Map(); let bv = Infinity;
    for (const o of cand) {
      if (o.a === 'gas') continue;
      const toN = g.nodes[o.to]; let cost = 0; if (o.a === 'step') cost = g.adj[hereN.id].find(e => e.to === o.to).cost; else if (o.a === 'heliport') cost = 1;
      const off = toN.cell !== hereN.cell ? K.officersAt(S, toN.cell).length : 0;
      const w = cost + R.dist[o.to] + (toN.cell !== hereN.cell ? 0.25 * K.officersAt(S, hereN.cell).length : 0);
      raw.set(o, { w, cost, off }); if (w < bv) bv = w;
    }
    const ctx = { f: o => {
      if (o.a === 'gas') return [lack ? 0 : 2, 0, 0, 1, lack, 0, 0, 0];
      const r = raw.get(o); const d = isFinite(r.w) && isFinite(bv) ? r.w - bv : 9;
      return [Math.min(d, 9), r.cost / 3, r.off / 3, 0, 0, o.a === 'subway' ? 1 : 0, o.a === 'heliport' ? 1 : 0, 0];
    } };
    return this.choose(S, P, 'step', cand, S.pending, ctx, true);
  }
  planDestination(S, P) {
    const T = S.turn;
    const ds = destinations(S, P);
    // escape (día 3): destino salida abierta
    if (!ds.length) return { key: T.pos, none: true };
    const wd = this.W.d;
    const scores = ds.map(d => dot(wd, d.f));
    const probs = this.softmax(scores);
    let idx = (this.eps > 0 && this.rng() < this.eps) ? Math.floor(this.rng() * ds.length) : this.pick(probs);
    if (this.record) this.traj.push({ pl: P.id, kind: '__dest', dfs: ds.map(d => d.f), probs, idx });
    const d = ds[idx];
    return { key: d.key, ko: d.ko };
  }
  followPlan(S, P, opts, plan) {
    const T = S.turn; const g = K.G(S);
    if (!plan || plan.none) return opts.find(o => o.a === 'end') || opts.find(o => o.a === 'cancel');
    if (T.pos === plan.key) {
      const e = opts.find(o => o.a === 'escape'); if (e && S.day === 3) return e;
      const en = opts.find(o => o.a === 'end' && JSON.stringify(o.key || null) === JSON.stringify(plan.ko || null));
      if (en) return en;
      const any = opts.find(o => o.a === 'end'); if (any) return any;
    }
    // distancia al destino
    const dstId = K.nodeId(S, plan.key);
    const R = dijkstra(S, P, dstId, { blocked: T.path.concat([T.start]).filter(k => k !== plan.key) });
    let best = null, bv = Infinity;
    for (const o of opts) {
      if (o.a !== 'step' && o.a !== 'subway' && o.a !== 'heliport') continue;
      const hereN = g.nodes[K.nodeId(S, T.pos)], toN = g.nodes[o.to];
      let cost = 0; if (o.a === 'step') cost = g.adj[hereN.id].find(e => e.to === o.to).cost; else if (o.a === 'heliport') cost = 1;
      let w = cost + R.dist[o.to] + (toN.cell !== hereN.cell ? 0.25 * K.officersAt(S, hereN.cell).length : 0);
      if (w < bv) { bv = w; best = o; }
    }
    if (!best || !isFinite(bv)) { plan.stale = true; const g2 = opts.find(o => o.a === 'gas'); if (g2) return g2; return opts.find(o => o.a === 'end') || opts.find(o => o.a === 'cancel') || opts[0]; }
    // si no alcanzan los PM, usar bidones de gasolina
    const need = R.mp[K.nodeId(S, T.pos)];
    if (isFinite(need) && need > T.mp) { const g2 = opts.find(o => o.a === 'gas'); if (g2) return g2; }
    return best;
  }

  // ---------- aprendizaje (REINFORCE) ----------
  /** advantages: {playerId: A}. lr: tasa de aprendizaje */
  learn(advantages, lr) {
    const W = this.W;
    const cnt = {}; for (const t of this.traj) cnt[t.kind] = (cnt[t.kind] || 0) + 1;
    for (const t of this.traj) {
      const A = advantages[t.pl]; if (!A) continue;
      const scale = lr * A / Math.sqrt(cnt[t.kind]);
      if (t.kind === '__dest') {
        const wd = W.d; const n = t.dfs[0].length;
        for (let j = 0; j < n; j++) {
          let avg = 0; for (let i = 0; i < t.probs.length; i++) avg += t.probs[i] * t.dfs[i][j];
          wd[j] = (wd[j] || 0) + scale * (t.dfs[t.idx][j] - avg);
        }
        continue;
      }
      const wn = this.w(t.kind);
      const m = t.sigs.length;
      // sig
      const avgSig = {};
      for (let i = 0; i < m; i++) avgSig[t.sigs[i]] = (avgSig[t.sigs[i]] || 0) + t.probs[i];
      for (const s in avgSig) { W.b[s] = (W.b[s] || 0) - scale * avgSig[s]; }
      W.b[t.sigs[t.idx]] = (W.b[t.sigs[t.idx]] || 0) + scale;
      const nlen = t.nfs[0].length;
      for (let j = 0; j < nlen; j++) {
        let avg = 0; for (let i = 0; i < m; i++) avg += t.probs[i] * t.nfs[i][j];
        wn[j] = (wn[j] || 0) + scale * (t.nfs[t.idx][j] - avg);
      }
    }
    this.traj = [];
  }
}

// ---------- pesos iniciales (conocimiento básico del reglamento; el autoaprendizaje los ajusta) ----------
function priorWeights() {
  const d = new Array(ND + 3).fill(0);
  d[0] = 1.2; d[1] = 1.0; d[2] = 0.6; d[3] = 0.6; d[4] = 1.0; d[5] = 0.8; d[6] = 0.4; d[7] = 0.4; d[8] = 0.2; d[9] = 0.3;
  d[10] = 0.8; d[11] = 0.3; d[12] = 0.8; d[13] = 8; d[14] = 0.5; d[15] = 0.1; d[16] = -2; d[17] = -1.5; d[18] = -0.3;
  d[19] = 0.3; d[20] = 0.4; d[21] = 0.2; d[22] = 0.5; d[23] = 0; d[24] = 0; d[25] = 0;
  d[ND] = 1.2; d[ND + 1] = 1.5; d[ND + 2] = 0.5;
  return { b: {}, n: {}, d };
}

function cloneW(W) { return JSON.parse(JSON.stringify(W)); }

module.exports = { Policy, priorWeights, cloneW, destinations, locFeatures, dijkstra, ND };
