import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
const E = require('../../src/engine');
const AI = require('../../src/ai');
const C = require('../../src/city');
const K = require('../../src/core');
const TA = require('../../tile_analysis.json');
const WEIGHTS = { easy: require('../../data/w_easy_base.json'), medium: require('../../data/w_medium_base.json'), hard: require('../../data/w_hard_base.json') };
const TAU = { easy: 2.5, medium: 1.2, hard: 0.5 };
const TEXT = window.__TEX__ || {};
const $ = (s) => document.querySelector(s);
const R = 1.35, HH = Math.sqrt(3) * R, IW = 1573, IH = 1359;
const PWR = require('../../src/powers');
const VIEW = require('../../src/view');
import { openPdfViewer } from './pdfview.js';
import * as X from './extras.js';
import * as MOD from './mod.js';
const A = X.A;
const ES = { extra:'Robar extra', lose:'Perder 1 de notoriedad', gain:'Ganar 1 de notoriedad y recibir una Herida', none:'No perder notoriedad y recibir una Herida', refresh:'Refrescar Fixer', mabcontact:'Tomar un Contacto (misión)', scar:'Scar: pagar $2k y descartar bidón para evitar un policía', mab3:'Evitar un policía (misión)', shield:'Evitar un policía (activo con escudo)', mab2heli:'Helipuerto como helicóptero (misión)', rest:'Descansar (recuperar cartas usadas)', move:'Moverse', pass:'Pasar', exec:'Acción ejecutiva', ok:'OK', yes:'Sí', no:'No', skip:'Saltar', pay:'Pagar', use:'Usar disco extra', done:'Terminar', end:'Terminar movimiento', escape:'¡Escapar!', gas:'Gastar bidón de gasolina', cancel:'Cancelar movimiento', income:'Cobrar' };
Object.assign(ES, { endTurn:'Terminar el turno', firstaid:'Usar Primeros Auxilios (curar 1 herida)', disc:'Tomar un disco de Acción Extra', unlock:'Desbloquear un Activo (bonificación de grupo)', tile:'Coger Contactos de la pila de la Salida (en vez de ingresos)', income:'Cobrar los ingresos' });
const TN = { F: 'Frente', C: 'Centro', S: 'Sur', '*': 'Sandra', '$': 'Costa' };
const KIND = { bonus:'Bonificación de grupo', turn_end:'Fin de turno', pick_power:'Elige tu poder', mrv:'Mr.V: Casa Segura', claws:'Claws: losetas adicionales', refresh_fixer:'Lady T.: refrescar Fixer', mission_pick:'Misión cumplida: elige habilidad', place_tile:'Colocar loseta', pick_biz:'Elige un negocio', pick_sh:'Elige una casa segura', turn:'Tu turno', choose_asset:'Elige un activo', cuff_asset:'Esposas: ¿qué activo pierdes?', travel:'Movimiento', avoid:'Evitar policías', opt:'Decisión', contact_pick:'Contactos', night_offer:'¿Usar acción nocturna?', move_police:'Mueve un policía', unlock_offer:'¿Desbloquear un activo?', buy_equip:'Comprar equipo', open_locker:'Taquilla', locker_choose:'Elige botín', place_item:'Colocar objeto', take_key:'Elige llave', buy_fixer:'Comprar apaño', hospital:'Hospital', exit_closed:'Salida cerrada', exit_choose:'Salida' };
let S = null, humanSeats = [], busy = false, lastDay = null;
// ---------- escena ----------
const cv = $('#c'); const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x10151c);
const cam = new THREE.PerspectiveCamera(45, 1, 0.1, 200); cam.position.set(0, 13, 9);
const ctl = new OrbitControls(cam, cv); ctl.target.set(0, 0, 0); ctl.maxPolarAngle = 1.3; ctl.enableDamping = true;
scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.1)); const dl = new THREE.DirectionalLight(0xffffff, 0.9); dl.position.set(6, 12, 4); scene.add(dl);
const texLoader = new THREE.TextureLoader(); const texCache = {};
function tex(id) { if (!texCache[id]) { const t = texLoader.load(TEXT[id]); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; texCache[id] = t; } return texCache[id]; }
function hexGeo() {
  const pts = []; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; pts.push([R * Math.cos(a), R * Math.sin(a)]); }
  const pos = [], uv = [];
  const put = (x, z) => { pos.push(x, 0, z); uv.push((x / R + 1) / 2, 0.5 + z / HH * -1 + 0 > 1 ? 1 : 0.5 - z / HH); };
  for (let i = 0; i < 6; i++) { const a = pts[i], b = pts[(i + 1) % 6]; put(0, 0); put(b[0], b[1]); put(a[0], a[1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
const HEX = hexGeo();
const cellPos = (c) => new THREE.Vector3((C.CELLS[c].x - 950) / 100, 0, (C.CELLS[c].y - 520) / 100);
const tileMeshes = {}, tokens = {}, markers = [], ghosts = [];
const group = new THREE.Group(); scene.add(group);
// base: rejilla fantasma de las 18 casillas
(function () { for (const c of C.CELLS) { const m = new THREE.Mesh(HEX, new THREE.MeshBasicMaterial({ color: 0x1b2430, transparent: true, opacity: 0.55, side: THREE.DoubleSide })); m.position.copy(cellPos(c.id)).setY(-0.02); group.add(m); } })();
function frame() { const ks=Object.keys(S.city); if(!ks.length) return; let x=0,z=0; ks.forEach(k=>{const v=cellPos(+k);x+=v.x;z+=v.z}); x/=ks.length; z/=ks.length; ctl.target.set(x,0,z); cam.position.set(x,13,z+9); }
function syncTiles() {
  for (const k in S.city) {
    const t = S.city[k]; const key = k + ':' + t.tile + ':' + t.rot; if (tileMeshes[k] && tileMeshes[k].key === key) continue;
    if (tileMeshes[k]) group.remove(tileMeshes[k].m);
    const m = new THREE.Mesh(HEX, new THREE.MeshStandardMaterial({ map: tex(t.tile), side: THREE.DoubleSide, transparent: true, roughness: 0.9 }));
    m.position.copy(cellPos(+k)); m.rotation.y = -t.rot * Math.PI / 3; group.add(m);
    const edge = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([...Array(6)].map((_, i) => new THREE.Vector3(R * Math.cos(i * Math.PI / 3), 0.01, R * Math.sin(i * Math.PI / 3)))), new THREE.LineBasicMaterial({ color: 0x000000 }));
    m.add(edge);
    tileMeshes[k] = { m, key };
  }
}
// posición de una ubicación en el mundo
const LOCSHAPE = {}; for (const t in TA) LOCSHAPE[t] = TA[t].locations.map(l => l.shape);
function locWorld(key) {
  const [cs, rest] = key.split(':'); const c = +cs; const t = S.city[c]; const base = cellPos(c).clone();
  if (rest[0] === 'l') { const sh = (LOCSHAPE[t.tile] || [])[+rest.slice(1)]; if (sh) {
    const lx = (sh[1] - IW / 2) / IW * 2 * R, lz = (sh[2] - IH / 2) / IH * HH, th = t.rot * Math.PI / 3;
    return base.add(new THREE.Vector3(lx * Math.cos(th) - lz * Math.sin(th), 0, lx * Math.sin(th) + lz * Math.cos(th))); } }
  return base;
}
const COLORS = { purple: 0x9b59b6, red: 0xe74c3c, blue: 0x3498db, green: 0x2ecc71, yellow: 0xf1c40f, orange: 0xe67e22, black: 0x333333, white: 0xeeeeee };
function tok(color, h, r, shape) {
  const g = shape === 'box' ? new THREE.BoxGeometry(r * 1.6, h, r * 1.6) : new THREE.CylinderGeometry(r, r, h, 16);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color })); m.position.y = h / 2 + 0.05; return m;
}
const lblTex = {};
function lblSprite(txt, y) {
  if (!lblTex[txt]) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#000c'; g.beginPath(); g.arc(32, 32, 30, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = 'bold 40px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 32, 34); lblTex[txt] = new THREE.CanvasTexture(c); }
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: lblTex[txt], depthTest: false })); sp.scale.set(0.5, 0.5, 1); sp.position.y = y; sp.userData.lbl = 1; sp.visible = !!X.prefs.cb; sp.renderOrder = 9; return sp;
}
const offs = (i, n) => { const a = i / Math.max(1, n) * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * 0.22, 0, Math.sin(a) * 0.22); };
let tokenGroup = new THREE.Group(); scene.add(tokenGroup);
const tokMeshes = {}; let offState = {}; let tokensHidden = false;
function setMesh(id, mk, pos) {
  let m = tokMeshes[id];
  if (!m) { m = mk(); m.userData.y = m.position.y; m.userData.id = id; m.position.copy(pos).setY(m.userData.y); tokMeshes[id] = m; tokenGroup.add(m); }
  m.userData.target = pos.clone().setY(m.userData.y);
}
function syncTokens() {
  const keep = new Set();
  const at = {};
  for (const P of S.players) { const k = (P.turn && P.pos) || P.pos; if (!k || P.escaped) continue; (at[k] = at[k] || []).push(P); }
  for (const k in at) at[k].forEach((P, i) => {
    const id = 'p' + P.id; keep.add(id);
    setMesh(id, () => { const pw = MOD.pawnMesh(P.bot, COLORS[P.color] || 0xffffff, 0.8); const t = pw || tok(P.bot ? 0xffd166 : (COLORS[P.color] || 0xffffff), P.bot ? 0.55 : 0.8, 0.13, P.bot ? 'box' : 'cyl'); t.userData.player = P.id; t.add(lblSprite(P.bot ? 'B' : String(P.id + 1), 1.05)); return t; }, locWorld(k).add(offs(i, at[k].length)));
  });
  // policías: se empareja cada ficha con su casilla anterior para que deslicen
  const newOff = {};
  for (const c in S.officers) for (const o of S.officers[c]) (newOff[o] = newOff[o] || []).push(+c);
  const assigned = [];
  for (const t of new Set([...Object.keys(newOff), ...Object.keys(offState)])) {
    const old = (offState[t] || []).slice(); const cells = newOff[t] || []; const left = [], out = [];
    for (const c of cells) { const j = old.findIndex(o => o.cell === c); if (j >= 0) out.push(old.splice(j, 1)[0]); else left.push(c); }
    for (const c of left) { const o = old.length ? old.shift() : { id: 'o' + t + Math.random().toString(36).slice(2, 7) }; o.cell = c; out.push(o); }
    for (const o of old) { const m = tokMeshes[o.id]; if (m) { tokenGroup.remove(m); delete tokMeshes[o.id]; } }
    offState[t] = out; out.forEach(o => assigned.push({ t, o }));
  }
  const per = {}; for (const a of assigned) (per[a.o.cell] = per[a.o.cell] || []).push(a);
  for (const c in per) per[c].forEach((a, i) => { keep.add(a.o.id);
    setMesh(a.o.id, () => { const t = MOD.copMesh(a.t, 0.62) || tok(a.t === 'C' ? 0x2c6dff : a.t === 'S' ? 0x1abc9c : 0x8e44ad, 0.4, 0.12); t.add(lblSprite(a.t, 0.8)); return t; }, cellPos(+c).add(new THREE.Vector3((i - per[c].length / 2) * 0.28, 0, -0.85))); });
  for (const id in tokMeshes) if (!keep.has(id)) { tokenGroup.remove(tokMeshes[id]); delete tokMeshes[id]; }
  tokenGroup.visible = !tokensHidden;
}
// rastro del rival
let trailGroup = new THREE.Group(); scene.add(trailGroup); let trail = [], trailHead = null;
function clearTrail() { scene.remove(trailGroup); trailGroup = new THREE.Group(); scene.add(trailGroup); trail = []; trailHead = null; const r = $('#rival'); if (r) r.style.display = 'none'; }
function addTrail(pos, cellId) {
  if (!pos) return; if (trail.length && trail[trail.length - 1].distanceTo(pos) < 0.05) return;
  trail.push(pos.clone());
  if (trail.length > 1) { const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints(trail.map(p => p.clone().setY(0.35))), new THREE.LineBasicMaterial({ color: 0xff8c1a })); ln.userData.line = 1; trailGroup.children.filter(c => c.userData.line).forEach(c => trailGroup.remove(c)); trailGroup.add(ln); }
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), new THREE.MeshBasicMaterial({ color: 0xff8c1a })); dot.position.copy(pos).setY(0.35); trailGroup.add(dot);
  if (trailHead) trailGroup.remove(trailHead);
  trailHead = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.05, 8, 28), new THREE.MeshBasicMaterial({ color: 0xffd400 })); trailHead.rotation.x = Math.PI / 2; trailHead.position.copy(pos).setY(0.3); trailGroup.add(trailHead);
  if (cellId != null && !trailGroup.userData['c' + cellId]) { trailGroup.userData['c' + cellId] = 1;
    const e = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([...Array(6)].map((_, i) => new THREE.Vector3(R * Math.cos(i * Math.PI / 3), 0.06, R * Math.sin(i * Math.PI / 3)))), new THREE.LineBasicMaterial({ color: 0xff8c1a })); e.position.copy(cellPos(cellId)); trailGroup.add(e); }
}
function showRival(lines) { const r = $('#rival'); if (!r || !lines.length) return; r.innerHTML = '<b>Último turno del rival</b>' + lines.slice(-14).map(t => '<div>• ' + t + '</div>').join(''); r.style.display = 'block'; }
function clearMarkers() { for (const m of markers) scene.remove(m); markers.length = 0; for (const g of ghosts) scene.remove(g); ghosts.length = 0; }
function addMarker(pos, action, color) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.05, 8, 24), new THREE.MeshBasicMaterial({ color: color || 0xffd400 }));
  m.rotation.x = Math.PI / 2; m.position.copy(pos).setY(0.2); m.userData = { action }; scene.add(m); markers.push(m); return m;
}
// ---------- UI ----------
const ray = new THREE.Raycaster(), mv = new THREE.Vector2();
cv.addEventListener('pointerup', (e) => {
  if (ctl._moved) return; const r = cv.getBoundingClientRect(); mv.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(mv, cam); const hit = ray.intersectObjects(markers, false);
  const nowT = performance.now(); const dbl = nowT - lastTap.t < 380 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 26; lastTap = { t: nowT, x: e.clientX, y: e.clientY };
  if (!hit.length && dbl && S) { inspectAt(); return; }
  if (hit.length && hit[0].object.userData.onPick) { hit[0].object.userData.onPick(); return; }
  if (hit.length) { const acts = markers.filter(m => m.userData.action && hit[0].object === m).map(m => m.userData.action); if (acts.length) pickAct(acts); }
});
let lastTap = { t: 0, x: 0, y: 0 };
let downPos; cv.addEventListener('pointerdown', (e) => { downPos = [e.clientX, e.clientY]; ctl._moved = false; });
cv.addEventListener('pointermove', (e) => { if (downPos && Math.hypot(e.clientX - downPos[0], e.clientY - downPos[1]) > 6) ctl._moved = true; });
function resize() { const w = innerWidth, h = innerHeight; document.body.dataset.lay = w >= 1000 ? 'pc' : (w >= 700 && h >= 600) ? 'tablet' : w > h ? 'phone-l' : 'phone-p'; if (S) try { render(); fitTop(); } catch (e) {} renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
let camGoal = null;
const FOLLOW_OFF = new THREE.Vector3(0, 8, 6.5);
function guideTo(v) { camGoal = v.clone(); }
(function loop() { requestAnimationFrame(loop);
  if (camGoal) { const d = camGoal.clone().sub(ctl.target); const off = cam.position.clone().sub(ctl.target); const dOff = FOLLOW_OFF.clone().sub(off).multiplyScalar(0.06);
    d.multiplyScalar(0.08); ctl.target.add(d); cam.position.add(d).add(dOff); if (d.length() < 0.005) camGoal = null; }
  for (const id in tokMeshes) { const t = tokMeshes[id]; if (t.userData.target) t.position.lerp(t.userData.target, 0.16); }
  if (trailHead) { const s = 1 + 0.18 * Math.sin(performance.now() / 160); trailHead.scale.set(s, s, s); }
  ctl.update(); renderer.render(scene, cam); X.perfFrame(); })();
X.perfInit(renderer, () => {});

const CARDS = window.__CARDS__ || {};
function onDouble(el, fn) { let t = 0; el.addEventListener('pointerup', (e) => { const n = performance.now(); if (n - t < 380) { t = 0; fn(e); } else t = n; }); el.addEventListener('dblclick', fn); }
function zoomCard(id) { if (!CARDS[id]) return; const z = $('#insp'); z.innerHTML = `<div class="card" style="position:relative;background:#000"><img src="${CARDS[id]}" style="max-height:80vh;max-width:90vw"><br><b>${nm(id)}</b><br><button id="zx">Cerrar</button></div>`; z.style.display = 'flex'; z.style.zIndex = 12; $('#zx').onclick = () => { z.style.display = 'none'; z.style.zIndex = 8; }; z.onclick = (ev) => { if (ev.target === z) { z.style.display = 'none'; z.style.zIndex = 8; } }; }
function optCard(o, P) {
  try {
    if (o.a === 'contact') return P.contacts[o.slot] && P.contacts[o.slot].id;
    if (o.a === 'fixer') return P.items[o.slot] && P.items[o.slot].id;
    if (o.id && CARDS[o.id]) return o.id;
    if (o.uid != null) { const c = S.contactDisplay.find(x => x.uid === o.uid); return c && c.id; }
  } catch (e) {} return null;
}
function thumb(id) { return id && CARDS[id] ? `<img class="th" data-z="${id}" src="${CARDS[id]}">` : ''; }
function bindThumbs(root) { root.querySelectorAll('img.th').forEach(im => { im.onclick = (e) => { e.stopPropagation(); e.preventDefault(); zoomCard(im.dataset.z); }; }); }
function showCards() {
  const P = S.players[(net ? mySeat : (S.pending ? S.pending.player : 0))] || S.players[0]; const cs = P.contacts.filter(c => c && CARDS[c.id]).map(c => c.id).concat(P.items.filter(i => i && i.t === 'fixer' && CARDS[i.id]).map(i => i.id)); const ds = S.contactDisplay.filter(c => CARDS[c.id]).map(c => c.id);
  const im = (id) => `<figure style="display:inline-block;margin:4px;text-align:center;font-size:11px"><img class="cz" data-z="${id}" src="${CARDS[id]}" style="height:150px"><figcaption>${nm(id)}</figcaption></figure>`;
  const z = $('#insp'); z.innerHTML = `<div class="card" style="max-width:96vw;max-height:92vh;overflow:auto"><h3>Tus contactos (${P.name})</h3>${cs.map(im).join('') || '<i>ninguno</i>'}<h3>Exposición</h3>${ds.map(im).join('')}<p><small>Toca dos veces una carta para ampliarla.</small></p><button id="zx">Cerrar</button></div>`; z.style.display = 'flex'; $('#zx').onclick = () => { z.style.display = 'none'; };
  z.querySelectorAll('img.cz').forEach(e => onDouble(e, () => zoomCard(e.dataset.z)));
}
const nm = (id) => (window.NAMES && window.NAMES[id]) || id;
function label(o, kind) { return labelBase(o, kind) + detalle(o, kind); }
// Detalle que distingue opciones con el mismo texto base (destino, casilla, tipo de policía, llave, hueco): el humano debe poder diferenciarlas.
function detalle(o, kind) {
  if (o.a === 'step' || o.a === 'subway' || o.a === 'heliport' || o.a === 'place') return '';
  const x = [], nodes = () => K.G(S).nodes;
  if (o.from != null && o.to != null) x.push(`casilla ${o.from} → ${o.to}`);
  else if (o.to != null && nodes()[o.to]) x.push(`destino ${nodes()[o.to].key}`);
  if (o.cell != null) x.push(`casilla ${o.cell}`);
  if (o.t && TN[o.t]) x.push(o.t === '*' || o.t === '$' ? `objetivo ${TN[o.t]}` : `policía ${TN[o.t]}`);
  if (o.a === 'escape' && o.broke) x.push('⚠ sin dinero suficiente: te arrestarán');
  if (o.a === 'end' && o.key) x.push('abriendo con ' + keyTxt(o.key));
  if (o.slot != null && (o.a === 'contact' || o.a === 'equip' || o.a === 'fixer')) x.push('hueco ' + (o.slot + 1));
  if (o.a === 'gang' && o.at) x.push('casilla ' + K.cellOfKey(o.at));
  if (o.a === 'fixer' && o.ab) x.push(o.ab);
  if (o.a === 'shield' && o.idx != null) { const u = S.players[S.pending.player].unlocked[o.idx]; x.push('con el activo ' + nm(u && u.id)); }
  return x.length ? ' · ' + x.join(' · ') : '';
}
const keyTxt = (k) => !k ? 'ninguna llave' : k.k === 'master' ? 'la llave maestra' : k.k === 'vinnie' ? 'el poder de Vinnie' : k.k === 'ruby' ? 'el poder de Ruby' : `la llave nº ${k.i + 1}`;
function labelBase(o, kind) {
  const P = S.players[S.pending.player];
  switch (o.a) {
    case 'power': return PWR.POWERS[o.id] + ' — ' + PWR.POWER_TEXT[o.id];
    case 'ab': { const m = S.players[S.pending.player].mission; return m && PWR.MISSIONS[m.card] ? 'Habilidad ' + o.n + ': ' + PWR.MISSIONS[m.card].abs[o.n - 1] : 'Habilidad ' + o.n; }
    case 'extra': return o.n ? `Robar ${o.n} loseta(s) adicional(es) (paga $${2 * o.n}k${S.players[S.pending.player].power === 'dasilva' ? '+' + o.n : ''})` : 'No robar adicionales';
    case 'contact': return (o.free ? '[GRATIS] ' : o.keep ? '[+$2k, no se gira] ' : '') + 'Contacto: ' + nm(P.contacts[o.slot] && P.contacts[o.slot].id) + (o.ab ? ' · ' + o.ab : '');
    case 'equip': return 'Equipo: ' + nm(P.items[o.slot] && P.items[o.slot].id);
    case 'fixer': return 'Apaño: ' + nm(o.id || (P.items[o.slot] && P.items[o.slot].id));
    case 'gang': { let d = null; try { d = K.locDesc(S, o.at); } catch (e) {} return 'Banda (' + nm(d && (d.id || d.kind)) + '): ' + ({ noto: 'perder 1 de notoriedad', heli: 'volar como el helicóptero', avoid: 'evitar los policías de una loseta' }[o.ab] || o.ab); }
    case 'refresh': return 'Refrescar Fixer: ' + nm(P.items[o.slot] && P.items[o.slot].id) + ' (hueco ' + (o.slot + 1) + ')';
    case 'heal': return `Curar ${o.n} herida${o.n > 1 ? 's' : ''} (${[1, 3, 6][o.n - 1]}k)`;
    case 'open': return `Abrir el casillero (${nm(o.color)}) con ` + keyTxt(o.key);
    case 'lose': return o.id ? 'Descartar activo: ' + nm(o.id) : ES.lose;
    case 'keep': return 'No perder ningún activo (reordenarlos)';
    case 'asset': return 'Activo: ' + nm(o.id || (P.unlocked[o.idx] && P.unlocked[o.idx].id));
    case 'step': case 'subway': case 'heliport': return (o.a === 'step' ? 'Ir a ' : o.a + ' → ') + (K.G(S).nodes[o.to] ? K.G(S).nodes[o.to].key : o.to);
    case 'place': return `Pila ${o.stack} · casilla ${o.cell} · giro ${o.rot * 60}°`;
    case 'pick': if (o.val != null && !o.id && !o.color) return o.val === 0 ? 'Loseta de valor 0 (al puntuar cuenta como la de mayor valor de su pila)' : `Loseta de valor $${o.val}k`; // val 0 es válido: antes salía vacío
    case 'biz': case 'sh': case 'buy': case 'key': return nm(o.id || o.color || o.val) + (o.val ? ' ' + o.val : '');
    case 'police': return `Policía ${o.t}: casilla ${o.from} → ${o.to}`;
    case 'box': case 'slot': case 'replace': return `Contacto ${o.uid != null ? '#' + o.uid : ''} ${o.a === 'box' ? '(ver)' : o.a === 'slot' ? '→ hueco ' + (o.i + 1) : '(reemplazar el hueco ' + (o.i + 1) + ')'}`;
    default: return ES[o.a] || (o.a + ' ' + JSON.stringify(Object.assign({}, o, { a: undefined })));
  }
}
function showLog() { const L = $('#log'); const lines = S.log.slice(-40).map(x => typeof x === 'string' ? x : (x.text || JSON.stringify(x))); L.innerHTML = lines.map(t => '<div>' + t + '</div>').join(''); L.scrollTop = L.scrollHeight; }
// Prueba visual nº67: el HUD (texto largo) no puede quedar bajo la barra de botones ni encima de la tabla de jugadores: se acota su ancho y se coloca la tabla (y el aviso del rival) justo debajo.
function fitTop() {
  const h = $('#hud'), pl = $('#players'), rv = $('#rival'), tb = $('#tb'); if (!h || !pl || !tb) return;
  for (const e of [h, pl, rv]) if (e) { e.style.top = ''; e.style.maxWidth = ''; }
  const lay = document.body.dataset.lay; if (document.body.classList.contains('lefty')) return;
  const tr = tb.getBoundingClientRect();
  if (lay === 'phone-l') h.style.maxWidth = Math.max(120, tr.left - 14) + 'px'; else if (lay === 'phone-p') h.style.maxWidth = (innerWidth - 16) + 'px';
  pl.style.top = Math.ceil(h.getBoundingClientRect().bottom + 2) + 'px'; if (rv) rv.style.top = Math.ceil(pl.getBoundingClientRect().bottom + 8) + 'px';
}
function hud() {
  const T = S.turn; const PARTS = ['Mañana', 'Tarde', 'Tarde-noche', 'Noche', 'Alba']; let h = `Día ${S.day}/3 · ${S.phase === 'action' ? PARTS[S.part] + (S.timeMarker % 2 === 1 ? ' (notoriedad)' : '') : (S.phase || '')}`;
  $('#hud').textContent = h + ' · ' + VIEW.text(S); $('#hud').onclick = showBoard; $('#hud').style.cursor = 'pointer'; $('#hud').title = 'Toca para ver el tablero (tienda, contactos, bandas, visitas…)';
  const rows = S.players.map(P => `<tr class="${P.id === (S.pending && S.pending.player) ? 'cur' : ''}" data-mesa="${P.id}"><td style="color:#${(COLORS[P.color] || 0xffffff).toString(16).padStart(6, '0')}">${MOD.restHtml(P.color, P.restMoon) || '●'}</td><td>${P.name}${P.bot ? ' (bot)' : P.ai ? ' (IA ' + P.ai + ')' : ''}</td><td>$${P.money}k</td><td>N${P.level}</td><td>♥${P.wounds.green}/${P.wounds.red}</td><td title="Discos de Acción Extra · cubos de ingresos · bidones">⏺${P.discs} 💵${P.cubes} ⛽${P.gas || 0}</td><td>${P.escaped ? 'huido' : P.arrested ? 'detenido' : ''}</td><td>${P.power ? PWR.POWERS[P.power].split(' - ')[0] : ''}${P.mission ? (P.mission.revealed ? ' ✔' + P.mission.card : ' ?') : ''}</td></tr>`).join('');
  $('#players').innerHTML = '<table>' + rows + '</table>'; document.querySelectorAll('#players tr[data-mesa]').forEach(tr => tr.onclick = () => showMesa(S.players[+tr.dataset.mesa]));
  fitTop(); X.diffFloaters(S); if (lastDay != null && S.day > lastDay) A.sfx('day'); lastDay = S.day;
}
function showBoard() { const box = $('#insp'); box.innerHTML = `<div class="card" style="max-width:min(96vw,640px);max-height:90vh;overflow:auto;text-align:left"><h3>Tablero</h3><div style="font-size:13px;line-height:1.6">${[VIEW.text(S)].concat(VIEW.boardText(S)).map(t => '<div>' + t + '</div>').join('')}</div><button id="mesaX">Cerrar</button></div>`; box.style.display = 'flex'; $('#mesaX').onclick = () => { box.style.display = 'none'; }; }
function showMesa(P) {
  const m = MOD.modImg, EQ = { helmet: 44, hat: 46, vest: 47, gasmask: 48 }, KEY = { brown: 58, black: 59, green: 60 };
  let money = ''; let r = P.money; for (const [v, i] of [[10, 80], [5, 79], [3, 78], [1, 77]]) while (r >= v) { money += m(i, 'height:34px'); r -= v; }
  const bd = MOD.BOARD[P.color]; const box = $('#insp');
  box.innerHTML = `<div class="card" style="max-width:min(96vw,640px);max-height:90vh;overflow:auto;text-align:left"><h3>${MOD.restHtml(P.color, false)} ${P.name} · $${P.money}k</h3>${bd ? m(bd, 'width:100%') : ''}
  <p>Dinero: ${money || '—'}</p><p>Descanso: ${MOD.restHtml(P.color, P.restMoon)} · Botiquín: ${m(P.firstAid ? 138 : 137, 'height:44px')}</p>
  <p>Equipo: ${(P.items || []).filter(Boolean).map(i => EQ[i.id || i] ? m(EQ[i.id || i], 'height:70px') : '').join('') || '—'}</p>
  <p>Llaves: ${(P.keys || []).filter(Boolean).map(k => KEY[k.color] ? m(KEY[k.color], 'height:50px') : '').join('') || '—'}</p>
  <p>Fichas de acción: ${(P.unlocked || []).map(u => '<span>' + u.id + (u.used ? ' (usada)' : '') + '</span>').join(', ') || '—'}</p><div style="font-size:13px;line-height:1.5">${VIEW.mesaText(S, P, S.pending && S.pending.player != null ? S.pending.player : -1).map(t => '<div>' + t + '</div>').join('')}</div><button id="mesaX">Cerrar</button></div>`;
  box.style.display = 'flex'; $('#mesaX').onclick = () => { box.style.display = 'none'; };
}
function pickAct(acts) {
  if (acts.length === 1) return doAct(acts[0]);
  const P = S.players[S.pending.player]; const pk = $('#pick'); pk.style.display = 'flex';
  pk.innerHTML = `<div class="card" style="max-width:92vw;max-height:88vh;overflow:auto;position:relative"><button id="pkx" style="position:absolute;right:6px;top:6px;background:#b62324;padding:4px 10px">✕</button><h3>Elegir</h3>` + acts.map((a, i) => `<div class="pk">${thumb(optCard(a, P))}<span>${label(a)}</span><button data-i="${i}">Elegir</button></div>`).join('') + '</div>';
  bindThumbs(pk); $('#pkx').onclick = () => { pk.style.display = 'none'; }; pk.onclick = (e) => e.stopPropagation();
  pk.querySelectorAll('button[data-i]').forEach(b => b.onclick = () => { pk.style.display = 'none'; doAct(acts[+b.dataset.i]); });
}
function render() {
  updTb(); clearMarkers(); $('#panel').className = ''; syncTiles(); syncTokens(); hud(); showLog();
  const p = S.pending; const box = $('#panel'); const modal = $('#modal');
  modal.style.display = 'none';
  if (S.over) { box.innerHTML = '<h3>Fin de partida</h3><pre>' + JSON.stringify(S.result.rows.map(r => ({ jugador: S.players[r.id].name, huido: r.escaped, puntos: r.score && r.score.total })), null, 1) + '</pre>'; return; }
  const opts = E.options(S); const P = S.players[p.player];
  if (net && P.human && p.player !== mySeat) { box.innerHTML = `<h3>Esperando a ${P.name}…</h3>`; return; }
  if (p.kind === 'announce') { modal.style.display = 'flex'; A.sfx('announce'); modal.innerHTML = `<div class="card"><p>${p.text}</p><button id="okb">OK</button></div>`; $('#okb').onclick = () => doAct({ a: 'ok' }); box.innerHTML = ''; return; }
  const title = (P.name) + ' — ' + (KIND[p.kind] || p.kind);
  // acciones espaciales
  if (p.kind === 'travel') {
    const g = K.G(S); const byTo = {};
    for (const o of opts) if (o.to != null) { (byTo[o.to] = byTo[o.to] || []).push(o); }
    for (const to in byTo) addMarker(locWorld(g.nodes[to].key), byTo[to].length === 1 ? byTo[to][0] : null, 0xffd400).userData.action = byTo[to][0];
  }
  if (p.kind === 'place_tile') { renderPlace(opts, P); return; }
  const nonSpatial = opts;
  let html = `<h3>${title}</h3>` + X.helpHtml(p.kind, opts);
  const hint = p.kind === 'travel' ? '<small>Toca un aro amarillo en el mapa o usa la lista.</small>' : '';
  html += hint + '<div class="lst">' + nonSpatial.map((o, i) => `<button data-i="${i}">${thumb(optCard(o, P))}${label(o, p.kind)}</button>`).join('') + '</div>';
  html += `<div class="sel"><select id="actSel">${opts.map((o, i) => `<option value="${i}">${label(o, p.kind).replace(/</g, '&lt;')}</option>`).join('')}</select><button id="actGo">Hacer</button></div>`;
  box.className = 'hasSel'; box.innerHTML = html; box.querySelectorAll('.lst button').forEach(b => b.onclick = () => doAct(opts[+b.dataset.i])); bindThumbs(box); $('#actGo').onclick = () => doAct(opts[+$('#actSel').value]);
}
let plSel = { stack: null, cell: null };
function renderPlace(opts, P) {
  const box = $('#panel'); box.className = 'big'; const stacks = [...new Set(opts.map(o => o.stack))];
  if (plSel.stack == null || !stacks.includes(plSel.stack)) plSel = { stack: stacks.length === 1 ? stacks[0] : null, cell: null };
  let h = `<h3>${P.name} — Colocar loseta</h3>` + X.helpHtml('place_tile');
  if (plSel.stack == null) {
    h += '<small>Elige la pila:</small>' + stacks.map(st => `<button data-st="${st}">Pila ${st}: loseta ${S.display[st].tile}</button>`).join('');
    box.innerHTML = h; box.querySelectorAll('button').forEach(b => b.onclick = () => { plSel.stack = b.dataset.st; render(); }); return;
  }
  const mine = opts.filter(o => o.stack === plSel.stack); const cells = [...new Set(mine.map(o => o.cell))];
  const tile = S.display[plSel.stack].tile;
  if (plSel.cell == null || !cells.includes(plSel.cell)) {
    h += `<small>Pila ${plSel.stack} (loseta ${tile}). Toca una casilla azul del mapa.</small>`;
    cells.forEach(c => { const m = addMarker(cellPos(c), null, 0x00e0ff); m.userData.cell = c; m.userData.onPick = () => { plSel.cell = c; render(); }; });
    if (stacks.length > 1) h += '<button id="back">« Cambiar pila</button>';
    box.innerHTML = h; const bk = $('#back'); if (bk) bk.onclick = () => { plSel = { stack: null, cell: null }; render(); }; return;
  }
  const rots = mine.filter(o => o.cell === plSel.cell);
  const gm = new THREE.Mesh(HEX, new THREE.MeshBasicMaterial({ map: tex(tile), transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
  gm.position.copy(cellPos(plSel.cell)).setY(0.05); ghosts.push(gm); scene.add(gm);
  const setRot = (i) => { gm.rotation.y = -rots[i].rot * Math.PI / 3; };
  setRot(0);
  h += `<small>Casilla ${plSel.cell}: elige giro (vista previa en el mapa).</small>` + rots.map((o, i) => `<button data-i="${i}" class="rot">Giro ${o.rot * 60}°</button>`).join('') + '<button id="back">« Otra casilla</button>';
  box.innerHTML = h;
  box.querySelectorAll('.rot').forEach(b => { b.onmouseenter = () => setRot(+b.dataset.i); b.onclick = () => { const i = +b.dataset.i; setRot(i); if (b.dataset.ok === '1') { plSel = { stack: null, cell: null }; doAct(rots[i]); } else { box.querySelectorAll('.rot').forEach(x => { x.dataset.ok = '0'; x.style.outline = ''; }); b.dataset.ok = '1'; b.style.outline = '2px solid #ffd400'; b.textContent += ' — toca de nuevo para confirmar'; } }; });
  $('#back').onclick = () => { plSel.cell = null; render(); };
}

function inspectAt() {
  const tiles = Object.entries(tileMeshes).map(([k, t]) => ({ k, m: t.m })); const hit = ray.intersectObjects(tiles.map(t => t.m), false); if (!hit.length) return;
  const cell = +tiles.find(t => t.m === hit[0].object).k; const pt = hit[0].point; const t = S.city[cell];
  let best = null, bd = 0.8; for (const n of K.G(S).nodes) { if (n.cell !== cell || !n.key || n.key.indexOf(':') < 0) continue; const d = locWorld(n.key).distanceTo(pt); if (d < bd) { bd = d; best = n.key; } }
  let h = `<h3>Casilla ${cell} · loseta ${t.tile}</h3>`;
  if (best) { let d = null; try { d = K.locDesc(S, best); } catch (e) {} if (d) { h += `<p><b>${nm(d.id || d.kind)}</b>`; const id = d.id; const cubes = (S.bizCubes && S.bizCubes[id]) || (S.shCubes && S.shCubes[id]); if (cubes && cubes.length) h += ` · visitas: ${cubes.map(i => S.players[i] ? S.players[i].name : i).join(', ')}`; if (S.bizClosed && S.bizClosed[id]) h += ' · CERRADO'; h += '</p>'; }
    const here = S.players.filter(p => p.pos === best && !p.escaped); h += '<p>Aquí: ' + (here.length ? here.map(p => p.name).join(', ') : 'nadie') + '</p>'; }
  const inCell = S.players.filter(p => p.pos && K.cellOfKey(p.pos) === cell && !p.escaped); h += '<p>Jugadores en la casilla: ' + (inCell.length ? inCell.map(p => p.name).join(', ') : 'ninguno') + '</p>';
  const os = S.officers[cell] || []; const cnt = {}; os.forEach(o => cnt[o] = (cnt[o] || 0) + 1); h += '<p>Policías: ' + (os.length ? Object.entries(cnt).map(([k, v]) => k + ' ×' + v).join(', ') : 'ninguno') + '</p>';
  h += `<img src="${TEXT[t.tile]}" style="max-width:min(70vmin,420px);transform:rotate(${t.rot * 60}deg)">`;
  const box = $('#insp'); box.innerHTML = `<div class="card" style="position:relative">${h}<br><button id="inspx">Cerrar</button></div>`; box.style.display = 'flex'; $('#inspx').onclick = () => { box.style.display = 'none'; }; box.onclick = (ev) => { if (ev.target === box) box.style.display = 'none'; };
}
let confirmOn = false; try { confirmOn = localStorage.getItem('ep_confirm') === '1'; } catch (e) {}
function askConfirm(a) {
  return new Promise(res => { const md = $('#modal'); md.style.display = 'flex'; const kind = S.pending ? (KIND[S.pending.kind] || S.pending.kind) : '';
    md.innerHTML = `<div class="card"><h3>${kind}</h3><p>${label(a, S.pending && S.pending.kind)}</p><button id="cfY">Confirmar</button> <button id="cfN" style="background:#b62324">Cancelar</button></div>`;
    $('#cfY').onclick = () => { md.style.display = 'none'; res(true); }; $('#cfN').onclick = () => { md.style.display = 'none'; res(false); }; });
}
// ---------- partidas guardadas ----------
const SKEY = 'ep_saves_v1';
function loadSaves() { try { return JSON.parse(localStorage.getItem(SKEY) || '[]'); } catch (e) { return []; } }
function writeSaves(a) {
  const j = JSON.stringify(a);
  try { localStorage.setItem(SKEY, j); } catch (e) { try { localStorage.setItem(SKEY, JSON.stringify(a.slice(0, 2))); } catch (e2) { toast('⚠ No se pudo guardar en el navegador: usa «Exportar partidas»'); } }
  X.mirrorPut(a);
}
function toast(t) { const b = $('#banner'); b.textContent = t; b.style.display = 'block'; setTimeout(() => { if (b.textContent === t) b.style.display = 'none'; }, 4000); }
// recuperación: si localStorage está vacío pero el espejo (IndexedDB) tiene partidas, se restauran
setTimeout(async () => { if (!loadSaves().length) { const m = await X.mirrorGet(); if (m && m.length) { try { localStorage.setItem(SKEY, JSON.stringify(m)); } catch (e) {} showSaves(); } } }, 0);
addEventListener('pagehide', () => { try { saveGame(); } catch (e) {} });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') try { saveGame(); } catch (e) {} });
function saveGame() {
  if (!S || net || S.over) return;
  try { if (!S.__sid) S.__sid = Date.now().toString(36); const s = JSON.parse(snap()); s.log = s.log.slice(-40);
    const a = loadSaves().filter(x => x.id !== S.__sid); a.unshift({ id: S.__sid, ts: Date.now(), day: S.day, np: S.players.length, hum: S.players.filter(p => p.human).length, snap: JSON.stringify(s) }); writeSaves(a.slice(0, 8)); } catch (e) {}
}
function showSaves() {
  const box = $('#saves'); const a = loadSaves(); if (!box) return;
  box.innerHTML = a.length ? '<h3>Partidas guardadas</h3>' + a.map(x => `<div class="sv"><button data-r="${x.id}">▶ Día ${x.day} · ${x.np} jug. (${x.hum} hum.) · ${new Date(x.ts).toLocaleString()}</button><button data-d="${x.id}" style="background:#b62324">🗑</button></div>`).join('') : '';
  box.innerHTML += `<div class="sv"><button id="svExp">⬇ Exportar partidas</button><button id="svImp">⬆ Importar</button><input id="svFile" type="file" accept=".json,application/json" style="display:none"></div>`;
  $('#svExp').onclick = () => X.exportSaves(loadSaves()); $('#svImp').onclick = () => $('#svFile').click();
  $('#svFile').onchange = (ev) => { const f = ev.target.files[0]; if (f) X.importSaves(f, (inc) => { const cur = loadSaves(); const ids = new Set(cur.map(x => x.id)); writeSaves(cur.concat(inc.filter(x => !ids.has(x.id))).sort((a, b) => b.ts - a.ts).slice(0, 12)); showSaves(); }); };
  box.querySelectorAll('[data-r]').forEach(b => b.onclick = () => resume(b.dataset.r)); box.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { writeSaves(loadSaves().filter(x => x.id !== b.dataset.d)); showSaves(); });
}
async function resume(id) {
  const e = loadSaves().find(x => x.id === id); if (!e) return; S = JSON.parse(e.snap); net = null; X.resetFloaters(); lastDay = S.day; $('#menu').style.display = 'none'; frame(); undoStack = []; lastReplay = null; clearTrail(); render();
  busy = true; try { await runBots(); } catch (er) { console.error(er); } busy = false; render();
}
let net = null, mySeat = null;
let spd = 1, lastReplay = null, replaying = false, undoStack = [], rivalLines = [];
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const snap = () => JSON.stringify(S, (k, v) => k === '_graph' ? undefined : v);
function updTb() { $('#bUndo').disabled = busy || replaying || net || !undoStack.length || !S || S.over; $('#bRep').disabled = busy || replaying || !lastReplay; $('#bCfm').textContent = confirmOn ? '✔ Confirmar: sí' : '✔ Confirmar: no'; $('#bTok').textContent = tokensHidden ? '👁 Mostrar fichas' : '👁 Ocultar fichas'; }
function actPos(P, a) {
  try {
    if (a && a.to != null && S.pending && S.pending.kind === 'travel') return locWorld(K.G(S).nodes[a.to].key);
    if (a && a.cell != null && a.stack != null) return cellPos(a.cell);
    if (a && a.a === 'police' && a.to != null) return cellPos(a.to);
    const k = (S.turn && S.turn.pos) || P.pos; if (k) return locWorld(k);
  } catch (e) {}
  return null;
}
function sndLog(n0) { try { for (const l of S.log.slice(Math.min(n0, S.log.length))) { const k = A.sfxForLog(typeof l === 'string' ? l : l.text); if (k) { A.sfx(k); if (k === 'escape') A.buzz([80, 40, 80]); return; } } } catch (e) {} }
const SILENT = new Set(['ok', 'done', 'none', 'no', 'pass', 'cancel', 'disc']);
async function playAct(P, a, hl) {
  const g = actPos(P, a); if (g) guideTo(g);
  const n0 = S.log.length;
  if (hl) { if (a.a === 'police' && a.from != null) addTrail(cellPos(a.from), a.from); addTrail(g, g ? nearestCell(g) : null); }
  E.act(S, a); sndLog(n0); if (a.a === 'step' || a.a === 'subway' || a.a === 'heliport') A.sfx('move');
  if (hl) for (const l of S.log.slice(Math.min(n0, S.log.length))) rivalLines.push(typeof l === 'string' ? l : l.text);
  if (!SILENT.has(a.a)) { syncTokens(); syncTiles(); hud(); showLog(); await sleep(520 / spd); }
}
function nearestCell(v) { let b = null, bd = 1e9; for (const k in S.city) { const d = cellPos(+k).distanceTo(v); if (d < bd) { bd = d; b = +k; } } return b; }
function advanceAll() { for (let g = 0; g < 1000 && !S.over; g++) { if (S.pending) break; E.advance(S); if (!S.pending) break; } }
async function doAct(a, fromNet) {
  if (busy || replaying) return;
  if (net && !fromNet && net.role === 'guest') { if (S.pending && S.pending.player === mySeat) net.send({ t: 'req', a }); return; }
  if (confirmOn && !fromNet && S.pending && S.pending.kind !== 'announce' && !(await askConfirm(a))) { render(); return; }
  busy = true;
  try {
    clearTrail(); rivalLines = [];
    const before = net ? null : snap(), rng0 = S.rng, nl0 = S.log.length; A.unlock(); A.sfx('click'); E.act(S, a); sndLog(nl0); if (net) net.send({ t: 'act', a });
    if (!net) { if (S.rng !== rng0) undoStack = []; else undoStack.push(before); }   // el azar resuelto fija una barrera
    await runBots(); saveGame();
  } catch (e) { console.error(e); alert('Error: ' + e.message); }
  busy = false; render();
}
async function runBots() {
  if (net && net.role === 'guest') return;
  let n = 0, rec = null;
  while (!S.over && n < 20000) {
    const p = S.pending; if (!p) { E.advance(S); if (!S.pending) break; continue; }
    const P = S.players[p.player];
    if (P && P.human) break;
    if (!rec) { rec = { start: snap(), acts: [] }; undoStack = []; rivalLines = []; $('#banner').textContent = 'Turno de la IA'; $('#banner').style.display = 'block'; updTb(); }
    const a = p.kind === 'announce' ? { a: 'ok' } : (P && P.ai ? aiFor(P) : aiFor({ ai: 'medium' })).decide(S);
    rec.acts.push(a); if (net) net.send({ t: 'act', a }); await playAct(P, a, !SILENT.has(a.a)); n++;
    if (n % 200 === 0) await sleep(0);
  }
  $('#banner').style.display = 'none';
  if (rec && rec.acts.some(a => !SILENT.has(a.a))) { lastReplay = rec; showRival(rivalLines); }
}
async function replay() {
  if (!lastReplay || busy || replaying) return; const live = S; replaying = true; updTb(); const keepT = trailGroup, keepTr = trail, keepH = trailHead; scene.remove(trailGroup); trailGroup = new THREE.Group(); scene.add(trailGroup); trail = []; trailHead = null;
  $('#modal').style.display = 'none'; $('#panel').innerHTML = '<button id="stopRep">⏹ Salir de la repetición</button>';
  $('#banner').textContent = '⏪ Repetición del turno rival'; $('#banner').style.display = 'block';
  let stop = false; $('#stopRep').onclick = () => { stop = true; };
  S = JSON.parse(lastReplay.start); X.resetFloaters(); syncTokens(); syncTiles(); hud(); showLog();
  try { for (const a of lastReplay.acts) { if (stop) break; const P = S.players[S.pending.player]; await playAct(P, a, !SILENT.has(a.a)); } } catch (e) { console.error(e); }
  S = live; X.resetFloaters(); replaying = false; $('#banner').style.display = 'none'; scene.remove(trailGroup); trailGroup = keepT; scene.add(trailGroup); trail = keepTr; trailHead = keepH; syncTokens(); syncTiles(); render();
}
function undo() {
  if (busy || replaying || net || !undoStack.length) return; S = JSON.parse(undoStack.pop()); plSel = { stack: null, cell: null }; render();
}
$('#bCfm').onclick = () => { confirmOn = !confirmOn; try { localStorage.setItem('ep_confirm', confirmOn ? '1' : '0'); } catch (e) {} updTb(); };
$('#bTok').onclick = () => { tokensHidden = !tokensHidden; tokenGroup.visible = !tokensHidden; updTb(); };
$('#bMenu').onclick = () => { showSaves(); $('#menu').style.display = 'flex'; };
$('#bUndo').onclick = undo; $('#bRep').onclick = replay; $('#bPdf').onclick = () => openPdfViewer(); $('#bMod').onclick = () => MOD.openGallery(); $('#bCards').onclick = () => S && showCards();
$('#spd').onchange = () => { spd = +$('#spd').value; };
const pols = {};
function aiFor(P) { const l = P.ai || 'medium'; if (!pols[l]) pols[l] = new AI.Policy(WEIGHTS[l], { tau: TAU[l], rng: Math.random }); return pols[l]; }
// ---------- inicio ----------
$('#start').onclick = async () => {
  const n = +$('#np').value, hum = +$('#nh').value, lvl = $('#lvl').value; const specs = [];
  for (let i = 0; i < n; i++) specs.push(i < hum ? { name: 'Jugador ' + (i + 1), human: true } : { name: 'IA ' + (i + 1 - hum), ai: lvl });
  net = null; mySeat = null; confirmOn = $('#cfmM').checked; try { localStorage.setItem('ep_confirm', confirmOn ? '1' : '0'); } catch (e) {}
  S = E.SETUP.setup({ players: specs, seed: (Math.random() * 1e9) | 0, announce: true, upgrade: { powers: $('#upP').checked, missions: $('#upM').checked } }); X.resetFloaters(); lastDay = null;
  $('#menu').style.display = 'none'; undoStack = []; lastReplay = null; clearTrail(); E.advance(S); frame(); render(); busy = true; await runBots(); busy = false; saveGame(); render();
};
$('#np').onchange = () => { $('#nh').max = $('#np').value; };
window.__dbg = () => S; window.__net = () => net;
window.__auto = async (n) => { for (let i = 0; i < n && !S.over; i++) { const p = S.pending; if (!p || !S.players[p.player].human || busy) { await sleep(50); continue; } await doAct(aiFor({ ai: 'hard' }).decide(S)); if (lastReplay) return i; } return -1; };

$('#cfmM').checked = confirmOn; showSaves();
// ---------- online (WebRTC directo, sin servidor de partida) ----------
const b64e = (o) => btoa(unescape(encodeURIComponent(JSON.stringify(o))));
const b64d = (s) => JSON.parse(decodeURIComponent(escape(atob(s.replace(/\s+/g, '')))));
function mkNet(role) { const n = { role, dc: null, pc: new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] }), send(o) { if (n.dc && n.dc.readyState === 'open') n.dc.send(JSON.stringify(o)); } }; return n; }
function iceDone(pc) { return new Promise(r => { if (pc.iceGatheringState === 'complete') return r(); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') r(); }); setTimeout(r, 5000); }); }
function bindDc(n, dc) { n.dc = dc; dc.onopen = () => onNetOpen(n); dc.onmessage = (ev) => onNetMsg(JSON.parse(ev.data)); dc.onclose = () => { if (net !== n) return; needResume = !!S && !S.over; $('#banner').textContent = 'Conexión perdida · ☰ → Online para reconectar (la partida se conserva)'; $('#banner').style.display = 'block'; A.sfx('error'); }; }
let netQ = Promise.resolve(), netCfg = null, grec = null;
function onl(html) { const b = $('#onl'); b.innerHTML = html; b.style.display = html ? 'block' : 'none'; }
let needResume = false;
function showOffer(code, kind, title) {
  const link = X.linkFor(code, kind);
  return `<b>${title}</b><div style="display:flex;gap:6px;flex-wrap:wrap;margin:4px 0"><button id="ol">🔗 Enviar enlace</button><button id="ocp">Copiar código</button></div><div id="qr" style="width:min(70vw,240px);background:#fff;padding:4px;border-radius:6px;margin:4px auto">${X.qrSvg(link)}</div><textarea id="oc" readonly rows="3">${code}</textarea>`;
}
function wireOffer(code, kind) {
  const link = X.linkFor(code, kind);
  $('#ol').onclick = async () => { const ok = await X.shareLink(link, 'Escape Plan online'); toast(ok ? 'Enlace listo (compartido o copiado)' : 'Copia el código manualmente'); };
  $('#ocp').onclick = () => { $('#oc').select(); try { navigator.clipboard.writeText(code); } catch (e) { document.execCommand('copy'); } };
}
const codeOf = (t) => { t = (t || '').trim(); const m = /#(?:o|a)=(.+)$/.exec(t); return m ? m[1] : t; };
$('#onHost').onclick = async () => {
  const np = Math.max(2, +$('#np').value), lvl = $('#lvl').value; const specs = [];
  if (!needResume) {
    for (let i = 0; i < np; i++) specs.push(i < 2 ? { name: 'Jugador ' + (i + 1), human: true } : { name: 'IA ' + (i - 1), ai: lvl });
    netCfg = { specs, seed: (Math.random() * 1e9) | 0, announce: true, upgrade: { powers: $('#upP').checked, missions: $('#upM').checked } };
  }
  const n = mkNet('host'); net = n; mySeat = 0; bindDc(n, n.pc.createDataChannel('g'));
  await n.pc.setLocalDescription(await n.pc.createOffer()); onl('Generando código…'); await iceDone(n.pc);
  const code = await X.packDesc(n.pc.localDescription);
  onl(showOffer(code, 'o', '1. Pasa este enlace/QR al otro jugador (o el código):') + `<br><b>2.</b> Pega aquí su respuesta (enlace o código):<textarea id="oa" rows="3"></textarea><button id="ocn">Conectar</button><div id="ost"></div>`);
  wireOffer(code, 'o');
  $('#ocn').onclick = async () => { try { await n.pc.setRemoteDescription(await X.unpackDesc(codeOf($('#oa').value))); $('#ost').textContent = 'Conectando…'; } catch (e) { $('#ost').textContent = 'Código no válido'; } };
};
async function joinWith(raw) {
  try { const n = mkNet('guest'); net = n; mySeat = 1; n.pc.ondatachannel = (e) => bindDc(n, e.channel);
    await n.pc.setRemoteDescription(await X.unpackDesc(codeOf(raw))); await n.pc.setLocalDescription(await n.pc.createAnswer()); await iceDone(n.pc);
    const code = await X.packDesc(n.pc.localDescription);
    $('#oout').innerHTML = showOffer(code, 'a', '2. Envía esta respuesta al anfitrión y espera:'); wireOffer(code, 'a');
  } catch (e) { $('#oout').textContent = 'Código no válido'; net = null; }
}
$('#onJoin').onclick = () => {
  onl('<b>1.</b> Pega el enlace o código del anfitrión:<textarea id="oh" rows="3"></textarea><button id="ogo">Generar respuesta</button><div id="oout"></div>');
  $('#ogo').onclick = () => joinWith($('#oh').value);
};
// si se abre un enlace de invitación (#o=…) se une automáticamente
(function autoJoin() { const h = X.parseHash(); if (h && h.kind === 'o') { onl('<b>Invitación recibida</b><div id="oout">Generando respuesta…</div>'); joinWith(h.code); } })();
async function startOnline(cfg) {
  S = E.SETUP.setup(cfg); undoStack = []; lastReplay = null; clearTrail(); $('#menu').style.display = 'none'; onl(''); E.advance(S); frame(); render();
  if (net.role === 'host') { busy = true; try { await runBots(); } catch (e) { console.error(e); } busy = false; render(); }
}
function onNetOpen(n) {
  if (n.role === 'host') {
    if (needResume && S && !S.over) { needResume = false; onl(''); $('#menu').style.display = 'none'; $('#banner').style.display = 'none'; n.send({ t: 'sync', snap: snap() }); render(); toast('Reconectado'); }
    else { n.send({ t: 'init', cfg: netCfg }); startOnline(netCfg); }
  }
}
function onNetMsg(msg) {
  if (msg.t === 'init') startOnline(msg.cfg);
  else if (msg.t === 'sync' && net && net.role === 'guest') { S = JSON.parse(msg.snap); X.resetFloaters(); lastDay = S.day; needResume = false; onl(''); $('#menu').style.display = 'none'; $('#banner').style.display = 'none'; grec = null; clearTrail(); frame(); render(); toast('Reconectado'); }
  else if (msg.t === 'act' && net && net.role === 'guest') netQ = netQ.then(async () => { try { const P = S.players[S.pending.player]; if (P.id === mySeat) { clearTrail(); if (grec && grec.acts.some(x => !SILENT.has(x.a))) lastReplay = grec; grec = null; } else { if (!grec) grec = { start: snap(), acts: [] }; grec.acts.push(msg.a); } await playAct(P, msg.a, P.id !== mySeat); advanceAll(); if (P.id !== mySeat && !S.pending || (S.pending && S.pending.player === mySeat)) { showRival(rivalLines); rivalLines = []; } render(); } catch (e) { console.error(e); } });
  else if (msg.t === 'req' && net && net.role === 'host') { if (S.pending && S.pending.player === 1 && !busy) doAct(msg.a, true); }
}

// ---------- ajustes, tutorial, PWA ----------
(function settings() {
  const P = X.prefs; $('#sVol').value = A.getVol(); $('#sMute').checked = A.isMuted(); $('#sAmb').checked = P.amb; $('#sFs').value = P.fs; $('#sLeft').checked = P.lefty; $('#sCb').checked = P.cb; $('#sHelp').checked = P.help; $('#sPerf').checked = P.perf;
  const upd = () => { $('#bSnd').textContent = A.isMuted() ? '🔇' : '🔊'; };
  const setCb = () => { for (const id in tokMeshes) tokMeshes[id].traverse(o => { if (o.userData.lbl) o.visible = !!P.cb; }); };
  $('#sVol').oninput = () => { A.setVol(+$('#sVol').value); A.unlock(); A.sfx('click'); };
  $('#sMute').onchange = () => { A.setMute($('#sMute').checked); upd(); };
  $('#sAmb').onchange = () => { P.amb = $('#sAmb').checked; A.unlock(); X.savePrefs(); X.applyPrefs(); };
  $('#sFs').oninput = () => { P.fs = +$('#sFs').value; X.savePrefs(); X.applyPrefs(); if (S) try { render(); } catch (e) {} };
  $('#sLeft').onchange = () => { P.lefty = $('#sLeft').checked; X.savePrefs(); X.applyPrefs(); };
  $('#sCb').onchange = () => { P.cb = $('#sCb').checked; X.savePrefs(); setCb(); };
  $('#sHelp').onchange = () => { P.help = $('#sHelp').checked; X.savePrefs(); if (S) try { render(); } catch (e) {} };
  $('#sPerf').onchange = () => { P.perf = $('#sPerf').checked; X.savePrefs(); X.applyPrefs(); };
  $('#bSnd').onclick = () => { A.setMute(!A.isMuted()); $('#sMute').checked = A.isMuted(); A.unlock(); A.sfx('click'); upd(); };
  $('#bHelp').onclick = () => X.startTutorial(); $('#sTut').onclick = () => X.startTutorial();
  addEventListener('pointerdown', () => A.unlock(), { once: true });
  X.applyPrefs(); upd(); X.persistStorage(); X.setupPWA();
  window.__setCb = setCb;
  if (!X.tutorialSeen() && !X.parseHash()) setTimeout(() => X.startTutorial(), 400);
})();
window.__EP = { setS: (s) => { S = s; }, label, KIND, E, K, PWR };

// ---- Ventanas emergentes ARRASTRABLES (#modal .card, #insp .card): asa «⠿» arriba (táctil) o cualquier zona sin botones (ratón/lápiz); se mantienen dentro de la pantalla y vuelven al centro al cerrarse ----
(function dragCards() {
  for (const id of ['modal', 'insp']) { const host = document.getElementById(id); if (!host) continue;
    const addGrip = () => { const c = host.querySelector('.card'); if (c && !c.querySelector('.grip')) { const g = document.createElement('div'); g.className = 'grip'; g.textContent = '⠿ arrastra para mover'; c.insertBefore(g, c.firstChild); } };
    new MutationObserver(() => { addGrip(); if (getComputedStyle(host).display === 'none') { const c = host.querySelector('.card'); if (c) c.style.transform = ''; } }).observe(host, { childList: true, attributes: true, attributeFilter: ['style'] });
    let st = null;
    host.addEventListener('pointerdown', (e) => { const c = e.target.closest('.card'); if (!c || e.target.closest('button,select,input,a,textarea')) return; if (e.pointerType === 'touch' && !e.target.closest('.grip')) return;
      const m = /translate\(([-\d.]+)px,\s*([-\d.]+)px\)/.exec(c.style.transform || ''); st = { c, x: e.clientX, y: e.clientY, tx: m ? +m[1] : 0, ty: m ? +m[2] : 0, id: e.pointerId }; try { c.setPointerCapture(e.pointerId); } catch (_) {} e.preventDefault(); });
    host.addEventListener('pointermove', (e) => { if (!st || e.pointerId !== st.id) return; let tx = st.tx + e.clientX - st.x, ty = st.ty + e.clientY - st.y; const c = st.c; c.style.transform = `translate(${tx}px,${ty}px)`;
      const r = c.getBoundingClientRect(); let dx = 0, dy = 0; if (r.left < 0) dx = -r.left; if (r.right > innerWidth) dx = innerWidth - r.right; if (r.top < 0) dy = -r.top; if (r.bottom > innerHeight) dy = innerHeight - r.bottom; if (dx || dy) c.style.transform = `translate(${tx + dx}px,${ty + dy}px)`; });
    const end = (e) => { if (st && e.pointerId === st.id) st = null; }; host.addEventListener('pointerup', end); host.addEventListener('pointercancel', end); }
})();
