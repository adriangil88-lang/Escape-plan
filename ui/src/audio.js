// Efectos de sonido sintetizados con WebAudio (sin archivos: no pesa nada y funciona offline)
let ctx = null, master = null, vol = 0.6, muted = false, amb = null;
try { const v = localStorage.getItem('ep_vol'); if (v != null) vol = +v; muted = localStorage.getItem('ep_mute') === '1'; } catch (e) {}
function ac() {
  if (!ctx) { try { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); master = ctx.createGain(); master.gain.value = muted ? 0 : vol; master.connect(ctx.destination); } catch (e) { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(f, d, o) {
  const c = ac(); if (!c) return; o = o || {}; const t = c.currentTime + (o.at || 0);
  const os = c.createOscillator(), g = c.createGain(); os.type = o.type || 'sine'; os.frequency.setValueAtTime(f, t); if (o.to) os.frequency.exponentialRampToValueAtTime(o.to, t + d);
  const a = o.gain == null ? 0.25 : o.gain; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(a, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  os.connect(g); g.connect(master); os.start(t); os.stop(t + d + 0.02);
}
function noise(d, o) {
  const c = ac(); if (!c) return; o = o || {}; const t = c.currentTime + (o.at || 0); const n = Math.floor(c.sampleRate * d); const b = c.createBuffer(1, n, c.sampleRate); const ch = b.getChannelData(0);
  for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = c.createBufferSource(); s.buffer = b; const f = c.createBiquadFilter(); f.type = o.ft || 'bandpass'; f.frequency.value = o.f || 1800; const g = c.createGain(); g.gain.value = o.gain == null ? 0.3 : o.gain;
  s.connect(f); f.connect(g); g.connect(master); s.start(t);
}
const SFX = {
  click() { tone(660, 0.05, { type: 'triangle', gain: 0.12 }); },
  move() { tone(220, 0.09, { type: 'square', gain: 0.08, to: 330 }); noise(0.05, { f: 900, gain: 0.08 }); },
  card() { noise(0.09, { f: 3200, gain: 0.18 }); tone(500, 0.05, { type: 'triangle', gain: 0.07, at: 0.04 }); },
  money() { tone(988, 0.08, { type: 'square', gain: 0.09 }); tone(1319, 0.16, { type: 'square', gain: 0.09, at: 0.07 }); },
  loss() { tone(300, 0.2, { type: 'sawtooth', gain: 0.1, to: 140 }); },
  siren() { tone(700, 0.22, { type: 'sawtooth', gain: 0.08, to: 950 }); tone(950, 0.22, { type: 'sawtooth', gain: 0.08, to: 700, at: 0.22 }); },
  alarm() { for (let i = 0; i < 3; i++) tone(880, 0.1, { type: 'square', gain: 0.1, at: i * 0.18 }); },
  announce() { tone(523, 0.1, { type: 'sine', gain: 0.14 }); tone(784, 0.18, { type: 'sine', gain: 0.14, at: 0.09 }); },
  escape() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, { type: 'triangle', gain: 0.16, at: i * 0.12 })); },
  arrest() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, { type: 'sawtooth', gain: 0.1, at: i * 0.16 })); },
  dice() { for (let i = 0; i < 5; i++) noise(0.04, { f: 1200 + i * 150, gain: 0.2, at: i * 0.05 }); },
  error() { tone(180, 0.15, { type: 'square', gain: 0.1 }); },
  day() { [392, 523, 392, 659].forEach((f, i) => tone(f, 0.25, { type: 'sine', gain: 0.14, at: i * 0.15 })); },
};
export function sfx(n) { if (muted || !SFX[n]) return; try { SFX[n](); } catch (e) {} }
export function setVol(v) { vol = v; try { localStorage.setItem('ep_vol', String(v)); } catch (e) {} if (master) master.gain.value = muted ? 0 : vol; }
export function setMute(m) { muted = m; try { localStorage.setItem('ep_mute', m ? '1' : '0'); } catch (e) {} if (master) master.gain.value = muted ? 0 : vol; if (m) ambient(false); }
export const getVol = () => vol, isMuted = () => muted;
// ambiente: pulso grave muy suave (opcional)
export function ambient(on) {
  if (!on) { if (amb) { clearInterval(amb); amb = null; } return; } if (amb || muted) return;
  amb = setInterval(() => { if (!muted) tone(55, 1.6, { type: 'sine', gain: 0.05 }); }, 3200);
}
export function unlock() { ac(); }
// vibración (Android; iOS Safari no la soporta)
export function buzz(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }
// elige sonido a partir de una línea de registro
export function sfxForLog(t) {
  t = String(t || '').toLowerCase();
  if (/escap|huy/.test(t)) return 'escape'; if (/arrest|detenid|capturad/.test(t)) return 'arrest';
  if (/polic/.test(t) && /mueve|movi|→/.test(t)) return 'siren'; if (/herid|herida|alarma|ataca|disparo/.test(t)) return 'alarm';
  if (/\+\$|cobra|recibe|gana \$|ingres/.test(t)) return 'money'; if (/paga|pierde|-\$|coste/.test(t)) return 'loss';
  if (/carta|contacto|apaño|equipo|loseta|activo|desbloquea/.test(t)) return 'card'; if (/dado|tirada/.test(t)) return 'dice'; if (/se mueve a/.test(t)) return 'move';
  return null;
}
