// usage: node tools/shot.cjs <path?query> <out.png> [w] [h]   (vite dev server on 5173)
const { chromium } = require('playwright');
(async () => { const jobs = []; const a = process.argv.slice(2); while (a.length) jobs.push([a.shift(), a.shift()]); const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  await Promise.all(jobs.map(async ([u, o]) => { const p = await b.newPage({ viewport: { width: 1280, height: +(process.env.H || 480) } }); p.on('console', m => { const t = m.text(); if (!/GPU stall|vite|DevTools/.test(t)) console.log('[page]', t.slice(0, 600)); }); p.on('pageerror', e => console.log('[err]', e.message, (e.stack || '').split('\n').slice(1, 4).join(' | '))); await p.goto('http://localhost:5173/' + u); await p.waitForFunction('window.done', null, { timeout: 50000 }).catch(() => console.log('timeout', u)); await p.screenshot({ path: o }); }));
  await b.close(); })();
