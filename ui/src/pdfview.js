import * as pdfjs from 'pdfjs-dist/build/pdf.min.mjs';
const $ = (s) => document.querySelector(s);
let ready = false, docs = {}, texts = {}, cur = null, pageNo = 1, scale = 1.2, hits = [], hitIdx = -1, term = '';
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function init() {
  if (ready) return; ready = true;
  pdfjs.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([window.__PDFWORKER__ || ''], { type: 'text/javascript' }));
  const L = window.__PDFS__ || {};
  const root = document.createElement('div'); root.id = 'pdfv'; root.style.cssText = 'display:none;position:fixed;inset:0;z-index:20;background:#10151c;flex-direction:column';
  root.innerHTML = `<div style="display:flex;gap:6px;flex-wrap:wrap;padding:6px;background:#161b22;align-items:center">
  <select id="pv_sel" style="font-size:15px;padding:6px;max-width:60%">${Object.keys(L).map(k => `<option value="${k}">${L[k].name}</option>`).join('')}</select>
  <input id="pv_q" placeholder="Buscar palabra…" style="font-size:15px;padding:6px;flex:1;min-width:110px">
  <button id="pv_go">🔍</button><button id="pv_prev">▲</button><button id="pv_next">▼</button><span id="pv_cnt" style="font-size:12px"></span>
  <button id="pv_pm">◀</button><span id="pv_pg" style="font-size:13px"></span><button id="pv_pp">▶</button><button id="pv_zo">−</button><button id="pv_zi">+</button>
  <button id="pv_x" style="margin-left:auto;background:#b62324">✕</button></div>
  <div id="pv_list" style="display:none;max-height:28%;overflow:auto;background:#0d1117;font-size:12px"></div>
  <div id="pv_area" style="flex:1;overflow:auto;text-align:center;background:#222"><div id="pv_wrap" style="position:relative;display:inline-block"><canvas id="pv_cv"></canvas><div id="pv_hl"></div></div></div>`;
  document.body.appendChild(root);
  root.querySelectorAll('button').forEach(b => b.style.cssText += ';padding:6px 10px;background:#1f6feb;color:#fff;border:0;border-radius:6px;font-size:15px');
  $('#pv_x').onclick = () => { root.style.display = 'none'; };
  $('#pv_sel').onchange = () => load($('#pv_sel').value);
  $('#pv_go').onclick = search; $('#pv_q').onkeydown = (e) => { if (e.key === 'Enter') search(); };
  $('#pv_next').onclick = () => step(1); $('#pv_prev').onclick = () => step(-1);
  $('#pv_pm').onclick = () => go(pageNo - 1); $('#pv_pp').onclick = () => go(pageNo + 1);
  $('#pv_zi').onclick = () => { scale *= 1.2; draw(); }; $('#pv_zo').onclick = () => { scale /= 1.2; draw(); };
}
async function load(id) {
  cur = id; hits = []; hitIdx = -1; $('#pv_list').style.display = 'none'; $('#pv_cnt').textContent = '';
  if (!docs[id] && window.__PDFS__[id].url) { const r = await fetch(window.__PDFS__[id].url); docs[id] = await pdfjs.getDocument({ data: new Uint8Array(await r.arrayBuffer()) }).promise; }
  if (!docs[id]) { const b = atob(window.__PDFS__[id].b64); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); docs[id] = await pdfjs.getDocument({ data: u }).promise; }
  pageNo = 1; await draw();
}
async function go(n) { const d = docs[cur]; if (!d) return; pageNo = Math.max(1, Math.min(d.numPages, n)); await draw(); }
async function draw() {
  const d = docs[cur]; if (!d) return; const pg = await d.getPage(pageNo);
  const area = $('#pv_area'); const base = pg.getViewport({ scale: 1 }); const fit = (area.clientWidth - 8) / base.width;
  const vp = pg.getViewport({ scale: fit * scale }); const cv = $('#pv_cv'); const dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = vp.width * dpr; cv.height = vp.height * dpr; cv.style.width = vp.width + 'px'; cv.style.height = vp.height + 'px';
  await pg.render({ canvasContext: cv.getContext('2d'), viewport: vp, transform: [dpr, 0, 0, dpr, 0, 0] }).promise;
  $('#pv_pg').textContent = pageNo + '/' + d.numPages;
  const hl = $('#pv_hl'); hl.innerHTML = '';
  if (term) { const tc = await pg.getTextContent(); const t = norm(term);
    for (const it of tc.items) { const s = norm(it.str); let i = s.indexOf(t); while (i >= 0 && t) {
      const m = pdfjs.Util.transform(vp.transform, it.transform); const h = Math.hypot(m[2], m[3]); const w = it.width * vp.scale; const L = it.str.length || 1;
      const e = document.createElement('div'); e.style.cssText = `position:absolute;background:#ffe60066;left:${m[4] + w * i / L}px;top:${m[5] - h}px;width:${w * t.length / L}px;height:${h}px;pointer-events:none`; hl.appendChild(e); i = s.indexOf(t, i + t.length); } } }
}
async function pageText(id, n) { const k = id + ':' + n; if (!texts[k]) { const pg = await docs[id].getPage(n); const tc = await pg.getTextContent(); texts[k] = tc.items.map(i => i.str).join(' '); } return texts[k]; }
async function search() {
  term = $('#pv_q').value.trim(); hits = []; hitIdx = -1; const list = $('#pv_list');
  if (!term || !docs[cur]) { list.style.display = 'none'; draw(); return; }
  $('#pv_cnt').textContent = '…'; const t = norm(term);
  for (let n = 1; n <= docs[cur].numPages; n++) { const tx = await pageText(cur, n); const s = norm(tx); let i = s.indexOf(t);
    while (i >= 0) { hits.push({ n, snip: tx.slice(Math.max(0, i - 40), i + t.length + 50) }); i = s.indexOf(t, i + t.length); } }
  $('#pv_cnt').textContent = hits.length + ' result.';
  list.style.display = hits.length ? 'block' : 'none';
  list.innerHTML = hits.slice(0, 300).map((h, i) => `<div data-i="${i}" style="padding:4px 8px;border-bottom:1px solid #333;cursor:pointer">p.${h.n} · …${h.snip.replace(/</g, '&lt;')}…</div>`).join('');
  list.querySelectorAll('div').forEach(d => d.onclick = () => { hitIdx = +d.dataset.i; go(hits[hitIdx].n); });
  if (hits.length) { hitIdx = 0; go(hits[0].n); } else draw();
}
function step(dir) { if (!hits.length) return; hitIdx = (hitIdx + dir + hits.length) % hits.length; go(hits[hitIdx].n); }
export function openPdfViewer(id) { init(); $('#pdfv').style.display = 'flex'; const sel = $('#pv_sel'); if (id) sel.value = id; if (!cur || (id && id !== cur)) load(sel.value); }
