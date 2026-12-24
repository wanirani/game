// Chapter 5 of the 3D edition (piece 4, 「새벽의 서약」): items, objectives, chronicle, flags, people, texts, the map, letters, growth. Shape: docs/v2/DATA_FORMAT.md 15.
// EMPTY until the sheet stands. Then WRITTEN BY tools/v2/piece2_tables.mjs --piece 4 FROM docs/v2/PIECE4.md (never by hand). null = what piece 2 has stays.

export const P4_PEOPLE = {};

export const P4_ITEMS = {};

export const P4_OBJECTIVES = {};

export const P4_CHRONICLE = {};

export const P4_FLAGS = {};

export const P4_LETTERS = [];

export const P4_GROWTH = null;

export const P4_TEXT = {
  chapters: {},
  banners: {},
  areas: {},
  sections: {},
  boss: {},
  attacks: {},
  kinds: {},
  toasts: {},
  system: {},
  screens: {},
  prompts: {},
  endings: {},
  shots: {},
  music: {},
};

export const P4_MAP = { rings: null, areas: {}, places: [], roads: [], bells: [], goals: {} };

export const P4_PLAY_EVENTS = [];
