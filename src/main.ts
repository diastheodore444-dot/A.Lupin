import { engine } from './core/engine';
import { input } from './core/input';
import { adopt, loadSave, save, store } from './core/save';
import * as roomM from './online/room';
import * as netM from './online/net';
import * as partyM from './online/party';
import { applyLook } from './game/looks';
import { connect, follow, host, newer } from './core/cloud';
import { initUI, Screen, updateScreens } from './ui/ui';
import { applySettings } from './ui/menus';
import { touch } from './ui/touch';
import { device } from './core/device';
import * as flow from './game/flow';
import { Hideout } from './hideout/hideout';
import { audio } from './audio/audio';
import { TitleScene } from './game/title';
import { Street } from './street/street';
import { getWorld } from './street/world';
import { startChase } from './chase/start';
import { ending } from './story/ending';
import { boot as bootOnline, configured, hooks } from './online/net';

const boot = document.getElementById('boot')!, msg = (t: string, p: number) => { document.getElementById('bootmsg')!.textContent = t; boot.querySelector('i')!.style.setProperty('--p', p + '%'); return new Promise<void>(r => setTimeout(r, 30)); };
async function main(d: { json?: string } = {}) {
  const cv = document.getElementById('c') as HTMLCanvasElement; loadSave(d?.json); applyLook(); host()?.hot?.snapshot?.(() => ({ json: JSON.stringify(save) })); const cloudy = connect(); await msg('Inking the outlines', 20); try { await Promise.race([Promise.all(['40px Bangers', '600 20px Barlow', 'italic 800 20px Barlow'].map(f => document.fonts.load(f, 'A'))), new Promise(r => setTimeout(r, 2500))]); } catch { /* fallback fonts */ } engine.resH = device.mobile ? save.set.mres : save.set.res; engine.init(cv); input.init(cv); initUI(); touch.init(); applySettings(); await msg('Building Paris, one shutter at a time', 50); getWorld(); await msg('Ironing the cape', 90); const early = await Promise.race([cloudy, new Promise<undefined>(r => setTimeout(r, 4000))]);
  if (early !== undefined) { if (newer(early)) { adopt(early); applyLook(); applySettings(); } follow(); } else void cloudy.then(c => { if (!newer(c)) follow(); else if (engine.current instanceof TitleScene) { adopt(c); applyLook(); applySettings(); flow.toTitle(); follow(); } });
  hooks.free = () => engine.current instanceof TitleScene; hooks.load = c => { adopt(c); applyLook(); applySettings(); }; if (configured()) void bootOnline().then(() => { if (engine.current instanceof TitleScene && Screen.top && document.querySelector('.title1')) { Screen.closeAll(); flow.toTitle(); } });
  engine.onFrame.push((_dt, raw) => { updateScreens(raw); touch.update(); audio.update(raw); engine.paused = Screen.paused; }); for (const e of ['pointerdown', 'pointerup', 'keydown', 'click', 'touchend']) addEventListener(e, () => audio.unlock(), { capture: true }); document.addEventListener('visibilitychange', () => { audio.sleep(document.hidden); if (document.hidden) input.onLockLost?.(); }); input.onLockLost = () => { const s = engine.current; if (!Screen.top && s && 'o' in s) (s as Street).o.onPause(); }; const q = new URLSearchParams(location.search); if (q.has('dev')) { engine.manual = true; Object.defineProperty(window, 'save', { get: () => save }); Object.assign(window, { engine, input, Screen, Street, Hideout, getWorld, TitleScene, flow, startChase, ending, audio, store, touch, device, R: roomM, N: netM, P: partyM }); }
  document.fonts?.load?.('20px Limelight'); flow.toTitle(); engine.start(); boot.style.opacity = '0'; setTimeout(() => boot.remove(), 500); (window as unknown as { done: number }).done = 1;
}
const fail = (e: unknown) => { console.error(e); const m = document.getElementById('bootmsg'); if (m) { m.textContent = 'This browser could not start the 3D graphics. Try a recent Chrome, Edge, Firefox or Safari with hardware acceleration switched on.'; boot.querySelector('i')?.remove(); } };
const start = (d?: { json?: string }) => void main(d).catch(fail), hot = host()?.hot; if (hot?.ready) hot.ready(start); else start(hot?.data);
