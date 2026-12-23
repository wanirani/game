// 전환을 20배 느리게 틀어 놓고 찍는다 → work/m_*.jpg, 그리고 제 속도로 걸리는 시간을 잰다
const { chromium } = require('playwright'); const D = '/tmp/claude-0/s/784790624879/scratchpad/look/final';
(async () => { const b = await chromium.launch({ args: ['--allow-file-access-from-files'] }), p = await b.newPage({ viewport: { width: 1000, height: 609 } }); const er = []; p.on('pageerror', (e) => er.push(e.message)); const c = await p.context().newCDPSession(p); await c.send('Animation.enable');
  const R = 25, run = async (name, scr, act, ts) => { await p.goto(`file://${D}/index.html?s=${scr}`); await p.waitForFunction(() => document.documentElement.dataset.ready); await p.waitForTimeout(700); await c.send('Animation.setPlaybackRate', { playbackRate: 1 / R }); const t0 = Date.now(); await p.evaluate(act); for (const t of ts) { const w = t * R - (Date.now() - t0); if (w > 0) await p.waitForTimeout(w); await p.screenshot({ path: `${D}/work/m_${name}_${String(t).padStart(3, '0')}.jpg`, type: 'jpeg', quality: 80 }); } await c.send('Animation.setPlaybackRate', { playbackRate: 1 }); };
  await run('go', 'main', () => __c.press('ok'), [20, 60, 110, 160, 215, 260, 320, 400]);
  await run('sel', 'main', () => __c.press('down'), [20, 60, 120, 200]);
  await run('back', 'pitch', () => __c.press('back'), [40, 90, 140, 200]);
  // 제 속도
  for (const [s, k] of [['main', 'ok'], ['team', 'ok'], ['pitch', 'back'], ['settings', 'back']]) { await p.goto(`file://${D}/index.html?s=${s}`); await p.waitForFunction(() => document.documentElement.dataset.ready); await p.waitForTimeout(700); const r = await p.evaluate((k) => new Promise((done) => { const t0 = performance.now(), a = __c.now; let sh = 0; __c.press(k); const f = () => { if (!sh && __c.now !== a) sh = performance.now() - t0; if (!__c.go.busy) done([sh | 0, (performance.now() - t0) | 0]); else requestAnimationFrame(f); }; requestAnimationFrame(f); }), k); console.log(s, k, '새 화면', r[0], 'ms, 끝', r[1], 'ms'); }
  console.log(er); await b.close(); })();
