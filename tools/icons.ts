// bun tools/icons.ts <out.rgba>: dumps the icon atlas without a browser
import { Px } from '../src/gfx/px'; import { writeFileSync } from 'fs';
let out: { w: number; h: number; d: Uint8Array } | null = null;
(globalThis as any).ImageData = class { constructor(public data: Uint8ClampedArray, public width: number, public height: number) {} };
(globalThis as any).document = { createElement: () => { const c: any = { width: 0, height: 0 }; c.getContext = () => ({ putImageData: (im: any, x: number, y: number) => { out ??= { w: c.width, h: c.height, d: new Uint8Array(c.width * c.height * 4) }; for (let j = 0; j < im.height; j++) for (let i = 0; i < im.width; i++) for (let k = 0; k < 4; k++) out!.d[((y + j) * c.width + x + i) * 4 + k] = im.data[(j * im.width + i) * 4 + k]; } }); return c; } };
const { iconAtlas, iconNames } = await import('../src/gfx/icons'); iconAtlas(); writeFileSync(process.argv[2], out!.d); console.log(out!.w, out!.h, iconNames().length); void Px;
