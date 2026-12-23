// Extras de calidad de producto: ayudas, tutorial, preferencias, números flotantes, guardado, enlaces/QR, rendimiento, PWA
import qrcode from 'qrcode-generator';
import * as A from './audio.js';
export { A };
const $ = (s) => document.querySelector(s);

// ---------- preferencias ----------
export const prefs = { fs: 100, lefty: false, cb: false, help: true, perf: false, amb: false };
try { Object.assign(prefs, JSON.parse(localStorage.getItem('ep_prefs') || '{}')); } catch (e) {}
export function savePrefs() { try { localStorage.setItem('ep_prefs', JSON.stringify(prefs)); } catch (e) {} }
export function applyPrefs() {
  document.documentElement.style.setProperty('--fs', (prefs.fs / 100).toString());
  document.body.classList.toggle('lefty', !!prefs.lefty);
  document.body.classList.toggle('cb', !!prefs.cb);
  const p = $('#perf'); if (p) p.style.display = prefs.perf ? 'block' : 'none';
  A.ambient(!!prefs.amb);
}

// ---------- ayudas por tipo de decisión (texto basado en el reglamento 2022) ----------
export const HELP = {
  turn: 'Elige Descansar (1 vez por día) o Mover. Mover = 1) Viajar (1–3 PM), 2) Evitar policías, 3) Visitar. Al mover puedes usar acciones ejecutivas.',
  travel: 'Gastas 1–3 puntos de movimiento: salir de una ubicación, entrar, cruzar a otro tipo de terreno o pasar entre ubicaciones contiguas. Moverte por el mismo terreno es gratis. Debes acabar en una ubicación distinta, nunca en calle o agua. Toca un aro amarillo del mapa.',
  avoid: 'Evitar: cada policía de las losetas que dejaste (no la de destino) te hiere si no lo evitas. Evitarlos requiere acciones ejecutivas. Cada policía no evitado = 1 herida.',
  contact_pick: 'Elige una carta de contacto de la exposición: devolverla a la caja, ponerla en tu hueco libre más a la izquierda, o reemplazar una tuya (ganas 1 notoriedad).',
  place_tile: 'Coloca una loseta nueva: debe tocar al menos 2 losetas ya puestas y estar girada para que al menos un tipo de terreno conecte con el mismo tipo vecino (solo por esquina no cuenta).',
  exit_choose: 'Salida (solo el Día 3): su coste depende del nº de jugadores y de en qué orden escapas (el primero no paga). Si no puedes pagarla te arrestan, no puntúas y no puedes ganar. Tras el primer escape, los demás pagan $1k al empezar cada turno.',
  exit_closed: 'Esa salida ya está cerrada por patrullas. Solo queda abierta una el Día 3.',
  night_offer: 'Opcional (Noche y Alba). Gastas 1 disco de Acción Extra que ya tuvieras antes de empezar esta parte para hacer un turno extra; si no lo usas, pasas. El disco gastado vuelve a la reserva.',
  opt: 'Decisión opcional (el reglamento dice «puedes»). Elige o salta.',
};
export function helpFor(kind) { return HELP[kind] || ''; }
export function reasons(kind, opts) {
  const r = [];
  if (kind === 'turn' && !opts.some(o => o.a === 'rest')) r.push('Descansar no disponible: solo se puede descansar una vez por día (la ficha de descanso ya está del lado de la luna).');
  return r;
}
export function helpHtml(kind, opts) {
  if (!prefs.help) return '';
  const t = helpFor(kind), rs = reasons(kind, opts || []);
  if (!t && !rs.length) return '';
  return `<div class="gd">${t ? 'ℹ ' + t : ''}${rs.map(x => '<div class="why">⚠ ' + x + '</div>').join('')}</div>`;
}

// ---------- tutorial ----------
const TUT = [
  ['🎯 Objetivo', 'Juegas 3 días. El Día 3 debes huir por la única salida abierta y tener dinero suficiente para pagarla. Gana quien escapa con más dinero total. Si no puedes pagar, te arrestan y no puntúas.'],
  ['🗺 El mapa', 'Arrastra para girar, pellizca para acercar. Doble toque en una casilla muestra todo lo que hay allí; doble toque en una carta la amplía. El botón 👁 oculta las fichas para ver el mapa limpio.'],
  ['📋 Panel de acciones', 'Abajo (o a la derecha en tablet/PC) está el panel con tus opciones. En móvil horizontal hay un desplegable. Lo que decide el motor por ti se anuncia antes con un aviso y un OK.'],
  ['🔁 Fases del día', '1 Ingresos · 2 Patrulla (cierran salidas) · 3 Ciudad (se colocan losetas) · 4 Orden de turno (por notoriedad) · 5 Acciones (mañana, tarde, tarde-noche, noche, amanecer) · 6 Cambio de día.'],
  ['🚶 Tu acción', 'En tu turno haces UNA acción: Descansar (recupera cartas usadas, solo 1 vez por día) o Mover. Mover = Viajar (1–3 PM) → Evitar policías → Visitar la ubicación. Además puedes usar acciones ejecutivas.'],
  ['🔥 Notoriedad y heridas', 'Visitar y otras acciones suben o bajan tu notoriedad (cubos rojos/azules), que se actualiza en la segunda mitad de cada parte del día. Cada policía que no evitas te causa una herida y las heridas rojas restan puntos al final.'],
  ['↶ Deshacer y repetición', 'Puedes deshacer tus acciones hasta un punto donde intervino el azar. ⏪ repite el último turno rival a velocidad normal o ½. 📖 abre todos los PDFs con buscador.'],
  ['⚙ Ajustes', 'En ☰ puedes ajustar volumen, tamaño de texto, modo zurdo, etiquetas para daltonismo y ayudas. Puedes guardar/exportar partidas y jugar online con enlace o QR.'],
];
export function startTutorial() {
  let i = 0; const box = $('#insp');
  const show = () => {
    const [h, t] = TUT[i];
    box.innerHTML = `<div class="card" style="max-width:min(92vw,460px);text-align:left"><h3>${h}</h3><p style="line-height:1.45">${t}</p><div style="display:flex;gap:8px;justify-content:space-between;align-items:center"><small>${i + 1}/${TUT.length}</small><span><button id="tPrev" ${i ? '' : 'disabled'}>‹</button> <button id="tNext">${i < TUT.length - 1 ? 'Siguiente ›' : 'Terminar'}</button> <button id="tX" style="background:#555">✕</button></span></div></div>`;
    box.style.display = 'flex'; A.sfx('click');
    $('#tPrev').onclick = () => { i--; show(); };
    $('#tNext').onclick = () => { if (i < TUT.length - 1) { i++; show(); } else end(); };
    $('#tX').onclick = end;
  };
  const end = () => { box.style.display = 'none'; try { localStorage.setItem('ep_tut', '1'); } catch (e) {} };
  show();
}
export function tutorialSeen() { try { return localStorage.getItem('ep_tut') === '1'; } catch (e) { return true; } }

// ---------- números flotantes y sonidos por cambio de estado ----------
let prev = null;
export function diffFloaters(S) {
  const cur = {}; S.players.forEach(P => { cur[P.id] = { money: P.money, level: P.level, wounds: P.wounds ? P.wounds.red : 0 }; });
  if (prev) {
    const rows = document.querySelectorAll('#players tr'); let sound = null;
    S.players.forEach((P, i) => {
      const a = prev[P.id], b = cur[P.id]; if (!a || !rows[i]) return;
      if (b.money !== a.money) { fl(rows[i], (b.money > a.money ? '+$' : '−$') + Math.abs(b.money - a.money) + 'k', b.money > a.money ? '#4cd964' : '#ff6b6b'); sound = sound || (b.money > a.money ? 'money' : 'loss'); }
      if (b.level !== a.level) fl(rows[i], (b.level > a.level ? '▲' : '▼') + ' Notoriedad', b.level > a.level ? '#ffa94d' : '#74c0fc');
      if (b.wounds > a.wounds) { fl(rows[i], '+herida', '#ff6b6b'); A.buzz(60); sound = 'alarm'; }
    });
  }
  prev = cur;
}
export function resetFloaters() { prev = null; }
function fl(row, txt, col) {
  const r = row.getBoundingClientRect(), d = document.createElement('div'); d.className = 'fl'; d.textContent = txt; d.style.color = col; d.style.left = (r.right + 6) + 'px'; d.style.top = r.top + 'px';
  document.body.appendChild(d); setTimeout(() => d.remove(), 1500);
}

// ---------- guardado: exportar / importar ----------
export function exportSaves(saves) {
  const blob = new Blob([JSON.stringify({ app: 'escape-plan', v: 1, saves })], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'escape-plan-partidas.json'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
export function importSaves(file, cb) {
  const r = new FileReader(); r.onload = () => { try { const o = JSON.parse(r.result); if (o.app !== 'escape-plan' || !Array.isArray(o.saves)) throw 0; cb(o.saves); } catch (e) { alert('Archivo no válido'); } }; r.readAsText(file);
}
export function persistStorage() { try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {} }
// espejo en IndexedDB por si localStorage se borra o se llena
const IDB = 'ep_mirror';
function idb() { return new Promise((res, rej) => { const q = indexedDB.open(IDB, 1); q.onupgradeneeded = () => q.result.createObjectStore('s'); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); }
export async function mirrorPut(data) { try { const d = await idb(); d.transaction('s', 'readwrite').objectStore('s').put(data, 'saves'); } catch (e) {} }
export async function mirrorGet() { try { const d = await idb(); return await new Promise(r => { const q = d.transaction('s').objectStore('s').get('saves'); q.onsuccess = () => r(q.result || null); q.onerror = () => r(null); }); } catch (e) { return null; } }

// ---------- códigos online comprimidos, enlace y QR ----------
async function pipe(bytes, S) { const s = new Blob([bytes]).stream().pipeThrough(S); return new Uint8Array(await new Response(s).arrayBuffer()); }
const toB64u = (u) => { let s = ''; for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const fromB64u = (s) => { s = s.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const b = atob(s); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
export async function packDesc(desc) {
  const raw = new TextEncoder().encode(JSON.stringify({ t: desc.type, s: desc.sdp }));
  if (typeof CompressionStream === 'undefined') return 'r' + toB64u(raw);
  return 'z' + toB64u(await pipe(raw, new CompressionStream('deflate-raw')));
}
export async function unpackDesc(code) {
  code = code.trim(); const m = code[0]; const body = fromB64u(code.slice(1)); let raw = body;
  if (m === 'z') raw = await pipe(body, new DecompressionStream('deflate-raw')); else if (m !== 'r') throw new Error('formato');
  const o = JSON.parse(new TextDecoder().decode(raw)); return { type: o.t, sdp: o.s };
}
export function linkFor(code, kind) { const u = location.href.split('#')[0]; return u + '#' + kind + '=' + code; }
export function parseHash() { const m = /^#(o|a)=(.+)$/.exec(location.hash); return m ? { kind: m[1], code: m[2] } : null; }
export function qrSvg(text) {
  try { const q = qrcode(0, 'L'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 3, margin: 2, scalable: true }); } catch (e) { return ''; }
}
export async function shareLink(url, title) {
  try { if (navigator.share) { await navigator.share({ title: title || 'Escape Plan', url }); return true; } } catch (e) { return false; }
  try { await navigator.clipboard.writeText(url); return true; } catch (e) { return false; }
}

// ---------- rendimiento ----------
let fpsN = 0, fpsT = performance.now(), fps = 60, lowCount = 0, perfHook = null;
export function perfInit(renderer, onLow) { perfHook = { renderer, onLow }; }
export function perfFrame() {
  fpsN++; const n = performance.now(); if (n - fpsT < 1000) return;
  fps = fpsN * 1000 / (n - fpsT); fpsN = 0; fpsT = n;
  if (prefs.perf) { const el = $('#perf'); const i = perfHook && perfHook.renderer.info; const mem = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) + ' MB JS · ' : ''; if (el) el.textContent = `${fps.toFixed(0)} fps · ${mem}${i ? i.render.calls + ' draws · ' + i.memory.textures + ' tex · ' + i.memory.geometries + ' geo' : ''}`; }
  // resolución adaptativa: si va lento de forma sostenida, baja el pixel ratio (y lo sube si sobra)
  if (perfHook) { const r = perfHook.renderer; const pr = r.getPixelRatio(); if (fps < 28) { if (++lowCount >= 3 && pr > 1) { r.setPixelRatio(Math.max(1, pr - 0.5)); perfHook.onLow && perfHook.onLow(); lowCount = 0; } } else lowCount = 0; }
}

// ---------- PWA ----------
export function setupPWA() {
  try {
    const icon = makeIcon(192), icon5 = makeIcon(512);
    const mf = { name: 'Escape Plan', short_name: 'Escape Plan', start_url: '.', display: 'fullscreen', orientation: 'any', background_color: '#10151c', theme_color: '#10151c', icons: [{ src: icon, sizes: '192x192', type: 'image/png' }, { src: icon5, sizes: '512x512', type: 'image/png' }] };
    const l = document.createElement('link'); l.rel = 'manifest'; l.href = URL.createObjectURL(new Blob([JSON.stringify(mf)], { type: 'application/manifest+json' })); document.head.appendChild(l);
    const ti = document.createElement('link'); ti.rel = 'apple-touch-icon'; ti.href = icon5; document.head.appendChild(ti);
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => { const d = document.createElement('div'); d.textContent = '✔ Disponible sin conexión'; d.style.cssText = 'position:fixed;bottom:10px;left:50%;transform:translateX(-50%);background:#1a7f37;color:#fff;padding:6px 12px;border-radius:8px;z-index:40;font-size:13px'; document.body.appendChild(d); setTimeout(() => d.remove(), 3500); }).catch(() => {});
  } catch (e) {}
}
function makeIcon(n) {
  const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d');
  g.fillStyle = '#10151c'; g.fillRect(0, 0, n, n); g.fillStyle = '#1f6feb'; g.beginPath(); g.arc(n / 2, n / 2, n * 0.38, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.font = `bold ${n * 0.38}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('EP', n / 2, n / 2 + n * 0.02);
  return c.toDataURL('image/png');
}
