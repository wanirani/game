#!/usr/bin/env node
// The story tables of chapter 1 as text: every key in its order. STORY lane, piece 2 round 1 (2026-12-23).
//   node tools/v2/fixtures/story_piece1_dump.mjs > tools/v2/fixtures/story_piece1.json     (written ONCE, from the tree before chapter 2 was added)
// tools/v2/story_check.mjs compares makeStory(1) with that file: chapter 1's tables stay byte-equal while chapter 2 is being built.
// (2026-12-24: chapter 1 is asked for by its number now. The game holds two chapters, and the whole STORY would have been written here.)
import { makeStory } from '../../../src/v2/data/index.js';
process.stdout.write(JSON.stringify(makeStory(1), null, 1) + '\n');
