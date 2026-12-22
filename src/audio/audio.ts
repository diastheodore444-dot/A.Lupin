import { engine } from '../core/engine';
import { clamp, clamp01, damp } from '../core/math';
import { save } from '../core/save';
import sprite from './sprite.json';
import tracks from './tracks.json';

/** Sound effects live in one sprite, music in seamless loops with an extra layer that fades in when things heat up. */
type Opt = { vol?: number; rate?: number; x?: number; y?: number; z?: number }; const S = sprite as unknown as Record<string, [number, number][]>, LEN = tracks as Record<string, number>; const PRE = 0.25, LAYER: Record<string, string> = { street: 'chase', stealth: 'alert', ball: 'alert', train: 'alert' };
/** Background noise per track: traffic, wind, humming room. */
const AMB: Record<string, [number, number, number]> = { street: [0.5, 0.25, 0], title: [0.25, 0.35, 0], hideout: [0, 0, 0.5], stealth: [0, 0, 0.35], ball: [0, 0, 0.2], train: [0.1, 0.5, 0], chase: [0.15, 0.6, 0] };
interface Playing { name: string; g: GainNode; src: AudioBufferSourceNode[]; top: GainNode | null }
let cx: AudioContext | null = null, out: GainNode, sBus: GainNode, mBus: GainNode, lp: BiquadFilterNode, dg: GainNode, sfxBuf: AudioBuffer | null = null, shift = 0, cur: Playing | null = null, want: string | null = null, wantFade = 1, live = 0; const amb: GainNode[] = [], bufs = new Map<string, Promise<AudioBuffer | null>>(), last: Record<string, { t: number; i: number }> = {}, layers: Record<string, number> = {}; let topK = 0, rate = 1, muff = 0, ambK = [0, 0, 0], far = 20;
/** Music that keeps playing at full clarity behind menus. */
const CALM = new Set(['title', 'hideout', 'plan', '']);
const load = (n: string): Promise<AudioBuffer | null> => { let p = bufs.get(n); if (!p) { p = fetch(`audio/${n}.mp3`).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(n)))).then(b => cx!.decodeAudioData(b)).catch(() => { bufs.delete(n); return null; }); bufs.set(n, p); } else { bufs.delete(n); bufs.set(n, p); } for (const k of bufs.keys()) { if (bufs.size <= 5) break; if (k !== 'sfx') bufs.delete(k); else { const q = bufs.get(k)!; bufs.delete(k); bufs.set(k, q); } } return p; };
function noise(): AudioBuffer { const n = cx!.sampleRate * 5, b = cx!.createBuffer(1, n, cx!.sampleRate), d = b.getChannelData(0); let a = 0, c = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; a = a * 0.985 + w * 0.12; c = c * 0.9 + w * 0.2; d[i] = a * 0.7 + c * 0.25; } for (let i = 0; i < 4000; i++) { const k = i / 4000; d[i] = d[i] * k + d[n - 4000 + i] * (1 - k); } return b; }
function start() {
  cx = new AudioContext({ latencyHint: 'interactive' }); const c = cx; out = c.createGain(); const comp = c.createDynamicsCompressor(); comp.threshold.value = -9; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.16; out.connect(comp); comp.connect(c.destination); sBus = c.createGain(); mBus = c.createGain(); lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 20000; lp.Q.value = 0.4; sBus.connect(out); mBus.connect(lp); dg = c.createGain(); lp.connect(dg); dg.connect(out);
  const nb = noise(); for (const [type, f, q] of [['lowpass', 260, 0.5], ['bandpass', 620, 0.6], ['lowpass', 130, 2]] as [BiquadFilterType, number, number][]) { const s = c.createBufferSource(), g = c.createGain(), b = c.createBiquadFilter(); s.buffer = nb; s.loop = true; s.loopEnd = 5 - 4000 / c.sampleRate; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b); b.connect(g); g.connect(sBus); s.start(0, Math.random() * 4); amb.push(g); }
  void load('sfx').then(b => { if (!b) return; const d = b.getChannelData(0); for (let i = 0; i < b.sampleRate * 0.25; i++) if (Math.abs(d[i]) > 0.15) { shift = i / b.sampleRate - 0.1; break; } sfxBuf = b; }); audio.apply(); if (want) { const w = want; want = null; music(w, { fade: 0.4 }); }
}
/** Plays an effect. With a position it is panned and gets quieter with distance. */
export function sfx(name: string, o: Opt = {}) {
  if (!cx || !sfxBuf || cx.state !== 'running') return; const v = S[name]; if (!v) { if (import.meta.env.DEV) console.warn('no sound', name); return; } const t = cx.currentTime, l = (last[name] ??= { t: -1, i: -1 }); if (t - l.t < 0.028 || live > 28) return; let vol = o.vol ?? 1, pan = 0; if (o.x !== undefined) { const L = audio.listener, dx = o.x - L.x, dy = (o.y ?? L.y) - L.y, dz = (o.z ?? L.z) - L.z, d = Math.hypot(dx, dy, dz); vol *= 1 / (1 + (d / 11) ** 2); if (d > 1) pan = clamp(((dx * Math.cos(L.yaw) - dz * Math.sin(L.yaw)) / d) * 0.8, -0.8, 0.8); } if (vol < 0.012) return;
  l.t = t; let i = Math.floor(Math.random() * v.length); if (v.length > 1 && i === l.i) i = (i + 1) % v.length; l.i = i; const s = cx.createBufferSource(), g = cx.createGain(), p = cx.createStereoPanner(); s.buffer = sfxBuf; s.playbackRate.value = clamp(o.rate ?? 1, 0.3, 3); g.gain.value = vol; p.pan.value = pan; s.connect(g); g.connect(p); p.connect(sBus); s.start(t, v[i][0] + shift, v[i][1] + 0.02); live++; s.onended = () => { live--; p.disconnect(); };
}
/** Changes the music. null fades to silence. */
export function music(name: string | null, o: { fade?: number } = {}) {
  if (name === want) return; want = name; wantFade = o.fade ?? 0.9; if (!cx) return; const c = cx, old = cur; cur = null; if (old) { const t = c.currentTime; old.g.gain.cancelScheduledValues(t); old.g.gain.setTargetAtTime(0, t, wantFade / 3); for (const s of old.src) s.stop(t + wantFade * 2); setTimeout(() => old.g.disconnect(), wantFade * 2000 + 300); } if (!name) return; const L = LAYER[name];
  void Promise.all([load(name), L ? load(name + '_x') : null]).then(([a, b]) => { if (want !== name || cur || !a) return; const g = c.createGain(), t = c.currentTime + 0.06, src: AudioBufferSourceNode[] = []; let top: GainNode | null = null; const mk = (q: AudioBuffer, to: AudioNode) => { const s = c.createBufferSource(); s.buffer = q; s.loop = true; s.loopStart = PRE; s.loopEnd = PRE + LEN[name]; s.playbackRate.value = rate; s.connect(to); s.start(t, PRE); src.push(s); }; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + Math.min(1.2, wantFade)); g.connect(mBus); mk(a, g); if (b) { top = c.createGain(); top.gain.value = 0; topK = 0; top.connect(g); mk(b, top); } cur = { name, g, src, top }; });
}
export const audio = {
  listener: { x: 0, y: 0, z: 0, yaw: 0 }, get ready() { return !!sfxBuf; }, get debug() { return { state: cx?.state, want, cur: cur?.name, topK, rate, live, shift, bufs: [...bufs.keys()] }; },
  /** Browsers allow sound only after a click or key press. */
  unlock() { try { if (!cx) start(); if (cx!.state === 'suspended') void cx!.resume().catch(() => {}); } catch { cx = null; /* no sound on this machine */ } },
  /** Silence while the tab is in the background. */
  sleep(on: boolean) { if (!cx) return; void (on ? cx.suspend() : cx.resume()).catch(() => {}); },
  setLayer(n: string, v: number) { layers[n] = v; }, apply() { if (!cx) return; const t = cx.currentTime; sBus.gain.setTargetAtTime(save.set.sfx ** 1.6 * 1.15, t, 0.05); mBus.gain.setTargetAtTime(save.set.music ** 1.6 * 0.85, t, 0.05); },
  /** Once per frame: layers, muffled music behind menus, tape slowdown and the noises of the city. */
  update(dt: number) {
    if (!cx || cx.state !== 'running') return; const t = cx.currentTime, k = cur ? layers[LAYER[cur.name]] ?? 0 : 0; topK = damp(topK, k, k > topK ? 3 : 0.8, dt); if (cur?.top) cur.top.gain.value = topK * 0.9; const r = engine.paused ? 1 : clamp(0.55 + engine.timeScale * 0.45, 0.6, 1); if (Math.abs(r - rate) > 0.002) { rate = damp(rate, r, 9, dt); if (Math.abs(r - rate) < 0.004) rate = r; for (const s of cur?.src ?? []) s.playbackRate.value = rate; } const m = engine.paused && !CALM.has(want ?? '') ? 1 : 0; if (Math.abs(m - muff) > 0.001) { muff = damp(muff, m, 7, dt); lp.frequency.value = 20000 * Math.pow(0.04, muff); dg.gain.value = 1 - 0.45 * muff; }
    const a = AMB[want ?? ''] ?? [0, 0.25, 0], h = clamp01(this.listener.y / 34); for (let i = 0; i < 3; i++) { const g = a[i] * (i === 1 ? 0.35 + h * 1.3 + Math.sin(t * 0.37) * 0.12 + Math.sin(t * 0.91) * 0.08 : i === 0 ? 1 - h * 0.5 : 1) * (engine.paused ? 0.4 : 1); ambK[i] = damp(ambK[i], g, 1.2, dt); amb[i].gain.value = Math.max(0, ambK[i] * 0.5); }
    if (want === 'street' && !engine.paused) { far -= dt; if (far < 0) { far = 9 + Math.random() * 22; const n = ['siren', 'honk', 'honk', 'bell', 'metro', 'rooster', 'whistle'][Math.floor(Math.random() * 7)], L = this.listener, an = Math.random() * 6.28; sfx(n === 'rooster' ? 'honk' : n, { x: L.x + Math.cos(an) * 46, z: L.z + Math.sin(an) * 46, vol: n === 'bell' ? 0.6 : 0.8 }); } }
  },
};
