#!/usr/bin/env node
// The story tables of a piece as text: every key in its order. STORY lane, piece 2 round 1 (2026-12-23); any piece since piece 4 (2026-12-24).
//   node tools/v2/fixtures/story_piece1_dump.mjs > tools/v2/fixtures/story_piece1.json               (written ONCE, from the tree before chapter 2 was added)
//   node tools/v2/fixtures/story_piece1_dump.mjs --piece 2 > tools/v2/fixtures/story_piece2.json     (written ONCE, from the tree before piece 4 was added)
// tools/v2/story_check.mjs compares makeStory(1) and makeStory(2) with these files: the chapters that are out stay byte-equal while the next one is being built.
// (2026-12-24: chapter 1 is asked for by its number now. The game holds two chapters, and the whole STORY would have been written here.)
import { makeStory } from '../../../src/v2/data/index.js';
const i = process.argv.indexOf('--piece');
process.stdout.write(JSON.stringify(makeStory(i > 0 ? Number(process.argv[i + 1]) : 1), null, 1) + '\n');
