#!/usr/bin/env node
// Is every file of the 3D edition that lies in assets/v2 in the shipping list? (the app holds only what tools/deploy/v2_ship.txt names; a file left out is a hole that no test of the repository tree can see)
//   node tools/v2/release/ship_diff.mjs        exit 1 = something is neither shipped nor known as old, or a listed file is not there
// While PIECE in src/v2/data/index.js is below the piece that is being built, the lines still waiting in tools/v2/workflows/piece4/ship_add.txt count as listed.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..') + '/', read = (f) => (fs.existsSync(ROOT + f) ? fs.readFileSync(ROOT + f, 'utf8') : '').split('\n').map((l) => l.split('#')[0].trim()).filter(Boolean);
const piece = +(/export const PIECE = (\d+)/.exec(fs.readFileSync(ROOT + 'src/v2/data/index.js', 'utf8')) ?? [])[1], ship = read('tools/deploy/v2_ship.txt'), add = piece < 4 ? read('tools/v2/workflows/piece4/ship_add.txt') : [];
const OLD = [/^assets\/v2\/pilot\//, /^assets\/v2\/ui\/uigem\//, /^assets\/v2\/ui\/uiink\//, /^assets\/v2\/ui\/gem\/atlas\.json$/];   // the first trials of 2025: nothing asks for them
const have = new Set([...ship, ...add]), all = [], walk = (d) => { for (const e of fs.readdirSync(ROOT + d, { withFileTypes: true })) e.isDirectory() ? walk(d + '/' + e.name) : all.push(d + '/' + e.name); }; walk('assets/v2');
const left = all.filter((f) => !have.has(f) && !OLD.some((r) => r.test(f))), gone = [...have].filter((f) => !f.includes('*') && !fs.existsSync(ROOT + f)), twice = ship.filter((f, i) => ship.indexOf(f) !== i);
console.log(`ship_diff: piece ${piece} · ${all.length} files in assets/v2 · ${ship.length} shipped${add.length ? ` + ${add.length} waiting in ship_add.txt` : ''}`);
for (const f of left) console.log('  NOT SHIPPED  ' + f); for (const f of gone) console.log('  NOT THERE    ' + f); for (const f of twice) console.log('  TWICE        ' + f);
console.log(left.length || gone.length ? 'FAILED' : 'OK'); process.exit(left.length || gone.length ? 1 : 0);
