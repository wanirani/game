import fs from 'node:fs';
globalThis.__openings = Object.fromEntries(JSON.parse(fs.readFileSync(new URL('./openings.json', import.meta.url), 'utf8')).map((h) => [h.id, h.list]));
