import { paintAll, texNames } from '../src/gfx/textures'; import { writeFileSync } from 'fs';
const { data, count } = paintAll(); const cols = 20, S = 66, rows = Math.ceil(count / cols); const W = cols * S, H = rows * S; const out = new Uint8Array(W * H * 4).fill(40);
for (let i = 0; i < count; i++) for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const s = (i * 4096 + y * 64 + x) * 4, d = ((Math.floor(i / cols) * S + y) * W + (i % cols) * S + x) * 4; const a = data[s + 3] === 0 ? 0 : 1; for (let k = 0; k < 3; k++) out[d + k] = a ? data[s + k] : 90; out[d + 3] = 255; }
writeFileSync(process.argv[2], out); console.log(count, W, H); 
