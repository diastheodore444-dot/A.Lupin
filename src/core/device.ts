/** Two versions live side by side behind one address: the computer version (keys, mouse, gamepad) and the mobile version (thumbs on the glass). The device decides which one runs; Settings can overrule it, for this device only. */
export type Version = 'auto' | 'computer' | 'mobile';
const KEY = 'alupin-version', LIST: Version[] = ['auto', 'computer', 'mobile'];
function guess() {
  const n = navigator as Navigator & { userAgentData?: { mobile?: boolean } }; if (n.userAgentData?.mobile || /Android|iPhone|iPad|iPod|Mobile|Silk/i.test(n.userAgent)) return true;
  if (/Macintosh/.test(n.userAgent) && n.maxTouchPoints > 1) return true; // an iPad calls itself a Mac
  try { return matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches; } catch { return false; }
}
function wanted(): Version { const q = new URLSearchParams(location.search); if (q.has('mobile')) return 'mobile'; if (q.has('computer')) return 'computer'; try { const v = localStorage.getItem(KEY) as Version; if (LIST.includes(v)) return v; } catch { /* storage may be blocked */ } return 'auto'; }
class Device {
  pick: Version = wanted(); mobile = false; onSwitch: (() => void)[] = [];
  constructor() { this.apply(); }
  private apply() { this.mobile = this.pick === 'auto' ? guess() : this.pick === 'mobile'; document.documentElement.classList.toggle('mob', this.mobile); }
  /** Automatic → computer → mobile → automatic. */
  next() { this.pick = LIST[(LIST.indexOf(this.pick) + 1) % 3]; try { localStorage.setItem(KEY, this.pick); } catch { /* storage may be blocked */ } const was = this.mobile; this.apply(); if (was !== this.mobile) for (const f of this.onSwitch) f(); }
  get name() { return this.pick === 'auto' ? `Automatic (${this.mobile ? 'mobile' : 'computer'})` : this.pick === 'mobile' ? 'Mobile' : 'Computer'; }
  /** iPhones only give a page the whole screen when it was opened from the home screen. */
  get iphone() { return /iPhone|iPod/.test(navigator.userAgent); }
  get installed() { try { return matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || !!(navigator as { standalone?: boolean }).standalone; } catch { return false; } }
}
export const device = new Device();
