// node tools/crowd/face_tex.cjs <outdir> — the painted skin / hair / shirt sheet of the ordinary player (src/gfx/chars/generic_paint.js) for every head of
// heads.json, calm and shouting, as PNG for crowd_figures.py. Needs Playwright (pre-installed), writes nothing into the game.
const path = require('path'), fs = require('fs'), { pathToFileURL } = require('url');
(async () => {
  const root = path.resolve(__dirname, '../..'), out = path.resolve(process.argv[2]);
  const pw = require('playwright');
  const { startServer } = await import(pathToFileURL(path.join(root, 'tools/serve.mjs')).href);
  const server = await startServer({ port: 0, root, quiet: true });
  const port = server.port || server.address.port;
  const b = await pw.chromium.launch({ headless: true });
  const page = await b.newPage();
  await page.route('**/blank.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
  await page.goto(`http://127.0.0.1:${port}/blank.html`);
  const heads = JSON.parse(fs.readFileSync(path.join(__dirname, 'heads.json'), 'utf8')).heads;
  fs.mkdirSync(out, { recursive: true });
  for (const h of heads) for (const shout of [0, 1]) {
    const url = await page.evaluate(async ([h, shout]) => {
      const P = await import('/src/gfx/chars/generic_paint.js');
      const uv = await (await fetch('/assets/chars/generic_uv.json')).json();
      const c = document.createElement('canvas'); c.width = 512; c.height = 256;
      const g = c.getContext('2d');
      P.paintGeneric(g, uv, { look: P.normLook({ skin: 2, hair: h.hair, hairCol: 1, face: h.face, beard: h.beard }), kit: { primary: '#9a9a9a', secondary: '#5a5a5a', pattern: 0 }, gk: false, number: null, name: '' });
      if (shout) {                      // an open mouth over the painted one
        const [x, y] = uv.landmarks.mouth;
        g.fillStyle = '#e8b896'; g.fillRect(x - 24, y - 8, 48, 20);
        g.fillStyle = '#2a0a08'; g.beginPath(); g.ellipse(x, y + 4, 17, 14.5, 0, 0, 7); g.fill();
        g.fillStyle = '#e8b896'; g.beginPath(); g.ellipse(x, y - 13, 26, 8, 0, 0, 7); g.fill();
      }
      return { url: c.toDataURL('image/png'), lm: uv.landmarks };
    }, [h, shout]);
    fs.writeFileSync(path.join(out, h.id + (shout ? '_shout' : '') + '.png'), Buffer.from(url.url.split(',')[1], 'base64'));
    if (h === heads[0] && !shout) console.log(JSON.stringify(url.lm));
  }
  await b.close(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
