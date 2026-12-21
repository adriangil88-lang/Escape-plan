// Material del mod: todos los archivos (imágenes y mallas) se muestran en la galería y varios se usan en la partida
import * as THREE from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
const MAN = require('../../tools/mod_manifest.json');
const $ = (s) => document.querySelector(s);
export const MANIFEST = MAN;
const MOD = window.__MOD__ || {};
export const hasMod = (i) => !!MOD[String(i).padStart(3, '0')];
export const modUrl = (i) => MOD[String(i).padStart(3, '0')] || '';
const loader = new OBJLoader(), texCache = {}, objCache = {};
const texReady = {};
export function modTex(i) {
  if (!texCache[i]) { const t = new THREE.TextureLoader().load(modUrl(i), () => { texReady[i] && texReady[i](); texReady[i] = null; texDone[i] = 1; }); t.colorSpace = THREE.SRGBColorSpace; t.flipY = true; texCache[i] = t; }
  return texCache[i];
}
const texDone = {};
export const modTexP = (i) => new Promise(res => { modTex(i); if (texDone[i]) res(); else { const f = texReady[i]; texReady[i] = () => { f && f(); res(); }; } });
export function modObj(i) {
  if (!objCache[i]) { const m = new THREE.Group(); const o = loader.parse(modUrl(i)); o.traverse(c => { if (c.isMesh) c.geometry.computeVertexNormals(); }); m.add(o); objCache[i] = m; }
  return objCache[i];
}
// policía: C azul, F rojo, S negro (cartas Sobornar del propio mod)
export const COP_TEX = { C: 158, F: 159, S: 160 };
export function copMesh(type, h) {
  if (!hasMod(157)) return null;
  const g = modObj(157).clone(true); const mat = new THREE.MeshStandardMaterial({ map: modTex(COP_TEX[type]), roughness: 0.7 });
  g.traverse(c => { if (c.isMesh) c.material = mat; });
  const b = new THREE.Box3().setFromObject(g), sz = b.getSize(new THREE.Vector3()), k = h / (sz.y || 1);
  g.scale.setScalar(k); const b2 = new THREE.Box3().setFromObject(g); g.position.y = -b2.min.y + 0.05; const w = new THREE.Group(); w.add(g); return w;
}
// marcador de descanso (sol/luna) por color: pares 87-96
export const REST = { green: [87, 88], red: [89, 90], orange: [91, 92], purple: [93, 94], yellow: [95, 96], blue: [95, 96] };
export const BOARD = { red: 61, orange: 62, purple: 63, yellow: 64, green: 53, blue: 53 };
export const modImg = (i, st) => hasMod(i) ? `<img class="mi" src="${modUrl(i)}" ${st ? 'style="' + st + '"' : ''} alt="mod ${i}">` : '';
export const restHtml = (color, moon) => { const r = REST[color]; return r ? modImg(r[moon ? 1 : 0], 'height:14px;vertical-align:middle') : ''; };

// ---------- render de mallas a imagen ----------
let rr = null;
function shot(obj, texIdx, size = 256) {
  if (!rr) { rr = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); rr.setSize(size, size); }
  const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xffffff, 0x556655, 1.6)); const dl = new THREE.DirectionalLight(0xffffff, 1.4); dl.position.set(2, 4, 3); sc.add(dl);
  const g = obj.clone(true);
  g.traverse(c => { if (c.isMesh) c.material = new THREE.MeshStandardMaterial(texIdx != null ? { map: modTex(texIdx), roughness: 0.7 } : { color: 0x9aa4ad, roughness: 0.6 }); });
  const b = new THREE.Box3().setFromObject(g), ct = b.getCenter(new THREE.Vector3()), sz = b.getSize(new THREE.Vector3()), mx = Math.max(sz.x, sz.y, sz.z) || 1;
  g.position.sub(ct); sc.add(g);
  const cam = new THREE.PerspectiveCamera(35, 1, 0.01, 100); cam.position.set(mx * 1.5, mx * 1.1, mx * 1.9); cam.lookAt(0, 0, 0);
  rr.setSize(size, size); rr.render(sc, cam); return rr.domElement.toDataURL('image/png');
}
export async function renderMeshes() {
  const out = {};
  for (const d of MAN) if (d.kind === 'MeshURL') {
    const o = modObj(d.i); await Promise.all(d.tex.map(modTexP)); out[d.i] = (d.tex.length ? d.tex : [null]).map(t => shot(o, t));
  }
  return out;
}
// ---------- galería ----------
export const rendered = new Set();
export function report() {
  const miss = MAN.filter(d => !rendered.has(d.i)).map(d => d.i);
  return { total: MAN.length, rendered: rendered.size, missing: miss };
}
window.__modReport = report;
export async function openGallery() {
  let box = $('#modg'); if (!box) { box = document.createElement('div'); box.id = 'modg'; document.body.appendChild(box); }
  const groups = {}; for (const d of MAN) (groups[d.group] = groups[d.group] || []).push(d);
  const meshImgs = await renderMeshes();
  let h = `<div class="mgh"><b>🧩 Material del mod</b> <span id="mgc"></span><button id="mgx">✕</button></div><div class="mgb">`;
  for (const g in groups) {
    h += `<h4>${g} (${groups[g].length})</h4><div class="mgg">`;
    for (const d of groups[g]) {
      if (d.kind === 'MeshURL') h += (meshImgs[d.i] || []).map((u, k) => `<figure><img data-r="${d.i}" src="${u}"><figcaption>#${d.i} malla ${d.verts} vértices${d.tex.length ? ' · textura #' + d.tex[k] : ' · sin textura en el mod'}</figcaption></figure>`).join('');
      else h += `<figure><img data-r="${d.i}" loading="lazy" src="${modUrl(d.i)}"><figcaption>#${d.i} ${d.w}×${d.h}</figcaption></figure>`;
    }
    h += '</div>';
  }
  box.innerHTML = h + '</div>'; box.style.display = 'flex';
  const upd = () => { const r = report(); $('#mgc').textContent = `${r.rendered}/${r.total} archivos mostrados`; };
  rendered.clear();
  box.querySelectorAll('img[data-r]').forEach(im => {
    const ok = () => { if (im.naturalWidth > 0) { rendered.add(+im.dataset.r); upd(); } };
    if (im.complete) ok(); else im.onload = ok;
  });
  upd(); $('#mgx').onclick = () => { box.style.display = 'none'; };
}

// peones: jugadores = figura del juego (malla 153) teñida con su color; Sandra = 147, Costa = 149 con sus texturas
export function pawnMesh(bot, color, h) {
  if (!hasMod(153)) return null;
  const [mi, ti] = bot === 'costa' ? [149, 150] : bot ? [147, 148] : [153, 154];
  const g = modObj(mi).clone(true);
  const mat = new THREE.MeshStandardMaterial({ map: modTex(ti), roughness: 0.7, color: bot ? 0xffffff : color });
  g.traverse(c => { if (c.isMesh) c.material = mat; });
  const b = new THREE.Box3().setFromObject(g), k = h / ((b.max.y - b.min.y) || 1); g.scale.setScalar(k);
  const b2 = new THREE.Box3().setFromObject(g); g.position.y = -b2.min.y + 0.05; const w = new THREE.Group(); w.add(g); return w;
}
