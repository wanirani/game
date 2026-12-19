// src/gfx/stage/props.js — 소품 목록 · 배치 · 인스턴스 (ARCHITECTURE 13.5 · 20.1 · 20.11절). 담당 gfx-stage.
// 배치의 정본은 assets/props/layouts.json. 없으면(에셋 0개 포함) 공통 시설의 기본 배치 + 시드로 뽑은 테마 소품.
// 같은 GLB 는 InstancedMesh 하나로 묶고, GLB 가 없으면 항목의 size 를 그대로 쓴 도형 대역으로 놓는다.

import * as THREE from '../three.js';
import { BALANCE } from '../../data/index.js';
import { loadGLB } from '../gltf.js';
import { seeded } from './util.js';
import { shapeFor, shapeGeometry, palette } from './shapes.js';

const F = BALANCE.field;
// 계약과 다름: 13.5절은 manifest 에서 props/index.*.json 을 "모두 찾아" 읽으라 하지만 core 의 Assets 에는 목록 API 가 없어
// 지금 있는 네 목록의 이름을 읽는다 (has() 가 false 면 네트워크에 가지 않는다).
export const PROP_INDEXES = ['props/index.kit.json', 'props/index.themes1.json', 'props/index.themes2.json', 'props/index.backdrops.json'];
export const LAYOUTS_PATH = 'props/layouts.json';
export const EMISSIVE_BOOST = 2.6;                       // hk_emit 의 빛 (HDR — 블룸 문턱 1.0 을 넘는다)

/** 13.5절의 맞춤표: 경기장별 설계 이름 → GLB id (여럿이면 번갈아) */
export const PROP_ALIAS = Object.freeze({
  grass: { stand_main: ['stand'], stand_side: ['stand'], floodlight: ['floodlight'], banner_row: ['grass_flagpole_row'], bench: ['dugout'], scoreboard_tower: ['scoreboard'] },
  dirt: { wood_fence: ['dirt_wall'], thatched_house: ['dirt_choga'], big_tree: ['dirt_tree_autumn'], guardian_post: ['dirt_jangseung'], drum_stand: ['palace_drum'] },
  beach: { pine_tree: ['beach_palm_a', 'beach_palm_b'], lighthouse: ['beach_lighthouse'], fishing_boat: ['beach_boat'], parasol: ['beach_parasol'], rock_pile: ['beach_rock'] },
  moon: { crater_rim: ['moon_crater'], dome_habitat: ['moon_dome'], antenna_dish: ['moon_antenna'], rover: ['moon_lander'], light_pylon: ['floodlight'], boulder: ['moon_rock_a', 'moon_rock_b'] },
  ice: { snow_pine: ['ice_pine_a', 'ice_pine_b'], ice_hut: ['ice_igloo'], bonfire_barrel: ['ice_lamp'], snow_mountain: ['ice_mountain'] },
  volcano: { lava_river: ['volcano_lava_pool'], basalt_column: ['volcano_spire_a', 'volcano_spire_b'], vent_cone: ['volcano_vent'], crater_wall: ['volcano_cone'] },
  palace: { throne_hall: ['palace_hall'], gate_pavilion: ['palace_corridor'], stone_lantern: ['palace_stone_lantern'], silk_lantern_row: ['palace_banner'], court_drum: ['palace_drum'], pine_old: ['palace_pine'] },
  desert: { broken_column: ['desert_ruin_columns'], obelisk: ['desert_obelisk'], pyramid_far: ['desert_pyramid', 'desert_pyramid_small'], lion_statue: ['desert_statue'], palm_tree: ['desert_palm'] },
});

/** propsTheme → 펜스 색 (13.5절: "propsTheme 에 따라 색만 바꾼다"). 꼭짓점 색에 곱한다 */
const FENCE_TINT = { stadium: '#FFFFFF', village: '#E8C9A0', seaside: '#F2E6D0', lunar: '#C9D6E8', winter: '#DDEBFF', volcanic: '#B08A7A', palace: '#F0D6B0', ruins: '#E6CFA0' };

// ── 목록 ─────────────────────────────────────────────────────────────────────

function lastSegment(file) { const s = String(file || '').split('/'); return s[s.length - 1]; }

/** 목록 JSON 들 → Map(id → 항목 + path). 순수 함수 */
export function buildCatalog(indexes) {
  const map = new Map();
  for (const idx of indexes) {
    if (!idx || !Array.isArray(idx.props)) continue;
    for (const p of idx.props) {
      if (!p || !p.id) continue;
      map.set(p.id, { ...p, path: 'props/' + (lastSegment(p.file) || p.id + '.glb') });
    }
  }
  return map;
}

export async function loadCatalog(assets) {
  const list = await Promise.all(PROP_INDEXES.map((p) => assets.json(p)));
  return buildCatalog(list);
}

// ── 배치 ─────────────────────────────────────────────────────────────────────

/** 20.1절: 펜스 판의 앞면을 충돌 면에 둔다 (front = bbox.max[2] × scale) */
export function fencePosition(e, front = 0.18) {
  const p = e.position.slice();
  const ry = ((e.rotationY % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  const off = front * (e.scale || 1);
  const axisZ = Math.abs(Math.sin(ry)) < 0.5;              // 0 · π → z 면, ±π/2 → x 면
  if (axisZ) p[2] = Math.sign(p[2] || (Math.cos(ry) > 0 ? -1 : 1)) * (F.halfWidth + off);
  else p[0] = Math.sign(p[0] || (Math.sin(ry) > 0 ? -1 : 1)) * (F.halfLength + off);
  return p;
}

/** layouts.json 이 없을 때의 공통 시설 배치 (13.5절 표). → 항목[] (layouts.json 과 같은 모양) */
export function defaultKitLayout(pitch) {
  const L = F.halfLength, W = F.halfWidth;
  const out = [];
  const add = (prop, x, z, rotationY, group, scale = 1, y = 0) => out.push({ prop, position: [x, y, z], rotationY, scale, group });
  add('goal', -L, 0, Math.PI / 2, 'kit');
  add('goal', L, 0, -Math.PI / 2, 'kit');
  for (let x = -L + 2; x < L; x += 4) { add('fence', x, -W, 0, 'kit'); add('fence', x, W, Math.PI, 'kit'); }
  for (const z of [4.91, 8.73, 12.55]) for (const s of [-1, 1]) {
    add('fence', -L, s * z, Math.PI / 2, 'kit', 0.955);
    add('fence', L, s * z, -Math.PI / 2, 'kit', 0.955);
  }
  for (const [x, z, r] of [[-L, -W, 0], [L, -W, Math.PI], [-L, W, 0], [L, W, Math.PI]]) add('cornerflag', x, z, r, 'kit');
  const look = pitch.look;
  if (look.crowd) {
    for (const x of [-12, 0, 12]) add('stand', x, -21.5, 0, 'stadium');
    add('stand', -31.5, 0, Math.PI / 2, 'stadium');
    add('stand', 31.5, 0, -Math.PI / 2, 'stadium');
    add('dugout', -8.5, -17.1, 0, 'stadium');
    add('dugout', 8.5, -17.1, 0, 'stadium');
    add('scoreboard', 0, -27.5, 0, 'stadium');
  }
  const night = !!look.sky.stars;
  const wantsLights = night || (look.props || []).some((n) => /floodlight|light_pylon/.test(n));
  if (wantsLights) for (const [x, z, r] of [[-27.5, -20.5, 0.81], [-27.5, 18.5, 2.28], [27.5, -20.5, -0.81], [27.5, 18.5, -2.28]]) add('floodlight', x, z, r, 'stadium');
  return out;
}

/** 13.5절의 이름 풀기: ① 맞춤표 → ② <pitchId>_<이름> → ③ <이름> → ④ 도형 대역(이름 그대로) */
export function resolveName(pitchId, name, catalog) {
  const alias = (PROP_ALIAS[pitchId] || {})[name];
  if (alias) return alias;
  if (catalog.has(pitchId + '_' + name)) return [pitchId + '_' + name];
  if (catalog.has(name)) return [name];
  return [name];
}

/** 시드 배치 (layouts 가 없을 때의 테마 소품). 경기장마다 언제나 같다 */
export function seededThemeLayout(pitch, catalog) {
  const rnd = seeded('props:' + pitch.id);
  const look = pitch.look;
  const kitNames = new Set(['stand_main', 'stand_side', 'floodlight', 'bench', 'scoreboard_tower', 'light_pylon', 'sea_plane']);
  const ids = [];
  const extras = new Set();            // 17.1절의 '덤': theme 이 이 경기장인데 look.props 에 없는 것 — propDensity · propMaxTris 가 솎는다
  for (const name of look.props || []) if (!kitNames.has(name)) ids.push(...resolveName(pitch.id, name, catalog));
  for (const [id, e] of catalog) if (e.theme === pitch.id && !ids.includes(id) && !/earth/.test(id)) { ids.push(id); extras.add(id); }
  const out = [];
  const sizeOf = (id) => (catalog.get(id) && catalog.get(id).size) || shapeFor(id).size || [3, 3, 3];
  for (const id of ids) {
    const size = sizeOf(id);
    const big = Math.max(size[0], size[2]) > 12 || size[1] > 9;
    const huge = Math.max(size[0], size[2]) > 30;
    const count = huge ? 1 : big ? 1 + ((rnd() * 2) | 0) : 3 + ((rnd() * 4) | 0);
    for (let i = 0; i < count; i++) {
      let x, z;
      if (huge) { x = (rnd() - 0.5) * 140; z = -60 - rnd() * 40; }
      else if (big) { x = (rnd() - 0.5) * 70; z = -26 - rnd() * 10; }
      else {
        const side = rnd();
        if (side < 0.55) { x = (rnd() - 0.5) * 64; z = -18 - rnd() * 6; }
        else if (side < 0.85) { x = (rnd() < 0.5 ? -1 : 1) * (27 + rnd() * 8); z = (rnd() - 0.5) * 30; }
        else if (size[1] <= 2.5) { x = (rnd() - 0.5) * 56; z = 19 + rnd() * 4; }
        else { x = (rnd() - 0.5) * 64; z = -19 - rnd() * 5; }
      }
      if (Math.abs(x) <= F.halfLength + 3 && Math.abs(z) <= F.halfWidth + 3) continue;
      out.push({ prop: id, position: [x, 0, z], rotationY: rnd() * Math.PI * 2, scale: 0.85 + rnd() * 0.3, group: big || huge ? 'backdrop' : 'theme', extra: extras.has(id) });
    }
  }
  if (look.sky.earth) {
    const d = new THREE.Vector3().fromArray(look.sky.earth.dir).normalize().multiplyScalar(130);
    out.push({ prop: 'moon_earth', position: [d.x, d.y, d.z], rotationY: 0.6, scale: 3, group: 'sky' });
  }
  return out;
}

/** 골대 뒤 관중석 (fix-stadium V4): layouts.json 에 끝 관중석이 없는 관중 경기장(잔디 · 얼음)에 x = ±31.5 의 stand 를 더한다.
 *  look.stadium.ends 로 끄거나 켠다. 더한 항목은 end: true (crowd.js 가 윗단을 얹지 않는다) */
export const END_STANDS = Object.freeze({ grass: true, ice: true });
const END_X = 31.5;

/** entries 에 끝 관중석을 더하고 그 자리(앞 펜스 쪽 여유 포함)의 테마 소품을 뺀다. 순수 함수 */
export function addEndStands(pitch, entries) {
  const st = pitch.look && pitch.look.stadium;
  const want = st && st.ends !== undefined ? !!st.ends : !!END_STANDS[pitch.id];
  if (!want || !pitch.look.crowd) return entries;
  if (entries.some((e) => e.prop === 'stand' && Math.abs(Math.abs(e.position[0]) - END_X) < 3 && Math.abs(e.position[2]) < 6)) return entries;
  // stand 로컬 (lx, lz): 끝 관중석은 +z 가 경기장 쪽 — x = +31.5 에선 lz = 31.5 − x, lx = z
  const inside = (e) => {
    const [x, , z] = e.position;
    const lz = END_X - Math.abs(x);
    return Math.abs(z) < 7.2 && lz > -6 && lz < 4.4;
  };
  const out = entries.filter((e) => e.group === 'kit' || e.group === 'hazard' || e.prop === 'goal' || e.prop === 'fence' || !inside(e));
  out.push({ prop: 'stand', position: [-END_X, 0, 0], rotationY: Math.PI / 2, scale: 1, group: 'stadium', end: true });
  out.push({ prop: 'stand', position: [END_X, 0, 0], rotationY: -Math.PI / 2, scale: 1, group: 'stadium', end: true });
  return out;
}

/** 이 경기장의 배치. → { entries, source: 'layouts'|'seeded' } (hazard 묶음은 뺀다 — hazards.js 가 놓는다) */
export function layoutFor(pitch, layouts, catalog) {
  const list = layouts && Array.isArray(layouts[pitch.id]) ? layouts[pitch.id] : null;
  if (list) {
    const entries = list.filter((e) => e && e.group !== 'hazard' && (e.group !== 'stadium' || pitch.look.crowd || !/^(stand|crowd)/.test(e.prop)));
    return { entries: addEndStands(pitch, entries), source: 'layouts' };
  }
  return { entries: defaultKitLayout(pitch).concat(seededThemeLayout(pitch, catalog)), source: 'seeded' };
}

/** 단계의 소품 밀도 (17.1절): 시드 배치의 '덤'(extra) 만 결정적으로 솎는다. layouts.json 의 항목은 그대로 (20.11절) */
export function thinEntries(entries, density) {
  if (density >= 1) return entries;
  const rnd = seeded('thin');
  return entries.filter((e) => !e.extra || rnd() < density);
}

// ── 짓기 ─────────────────────────────────────────────────────────────────────

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _y = new THREE.Vector3(0, 1, 0);

export function entryMatrix(e, out = new THREE.Matrix4()) {
  const pos = e.prop === 'fence' ? fencePosition(e) : e.position;
  _p.fromArray(pos);
  _q.setFromAxisAngle(_y, e.rotationY || 0);
  const s = e.scale || 1;
  _s.set(s, s, s);
  return out.compose(_p, _q, _s);
}

function castFor(group, casters) {
  if (casters === 'all') return group !== 'sky';
  if (casters === 'near') return group === 'kit' || group === 'stadium' || group === 'theme';
  return false;
}

function boostMaterial(mat, night) {
  const m = mat.clone();
  m.emissiveIntensity = EMISSIVE_BOOST * (night ? 1.6 : 1);
  m.toneMapped = true;
  return m;
}

function isEmissive(mat) { return mat && mat.emissive && (mat.emissive.r + mat.emissive.g + mat.emissive.b) > 0.01; }

/**
 * buildProps({ pitch, entries, catalog, quality, night, skip }) → Promise<PropsBuild>
 * PropsBuild = { group, emissive: Material[], stats: { placed, fallback, fallbackIds, instanced }, anchors: { scoreboard: Matrix4[], stand: Matrix4[], standEnd: bool[], standMeta },
 *               placed: Map(id → { mats: Matrix4[], meshes: InstancedMesh[] }) }   (placed: for the stage show's prop animation)
 * skip: Set(prop id) — 따로 짓는 것 (goal 은 goals.js)
 */
export async function buildProps({ pitch, entries, catalog, quality, night = false, skip = new Set() }) {
  const group = new THREE.Group();
  group.name = 'props';
  const byId = new Map();
  for (const e of entries) {
    if (skip.has(e.prop)) continue;
    if (!byId.has(e.prop)) byId.set(e.prop, []);
    byId.get(e.prop).push(e);
  }
  const stats = { placed: 0, fallback: 0, fallbackIds: [], instanced: 0 };
  const emissive = [];
  const anchors = { scoreboard: [], stand: [], standEnd: [], standMeta: (catalog.get('stand') || {}).meta || null };
  const placed = new Map();
  const pal = palette(pitch.look);
  const maxTris = quality.propMaxTris ?? Infinity;
  const casters = quality.shadowCasters || 'none';
  const fenceTint = new THREE.Color(FENCE_TINT[pitch.look.propsTheme] || '#FFFFFF');

  await Promise.all(Array.from(byId, async ([id, list]) => {
    const entry = catalog.get(id);
    const mats = list.map((e) => entryMatrix(e));
    if (id === 'scoreboard') anchors.scoreboard.push(...mats);
    if (id === 'stand') { anchors.stand.push(...mats); anchors.standEnd.push(...list.map((e) => !!e.end)); }
    const groupName = list[0].group;
    const cast = castFor(groupName, casters);
    const receive = groupName !== 'backdrop' && groupName !== 'sky';
    if (list[0].extra && entry && (entry.tris || 0) > maxTris) return;   // 무거운 덤은 놓지 않는다 (17.1절)
    stats.placed += list.length;
    const rec = { mats, meshes: [] };
    placed.set(id, rec);
    const glb = entry ? await loadGLB(entry.path) : null;
    if (glb) {
      const meshes = [];
      glb.scene.updateMatrixWorld(true);
      glb.scene.traverse((o) => { if (o.isMesh) meshes.push(o); });
      for (const mesh of meshes) {
        let mat = mesh.material;
        if (isEmissive(mat)) { mat = boostMaterial(mat, night); emissive.push(mat); }
        else if (id === 'fence') { mat = mat.clone(); mat.color.copy(fenceTint); }
        const inst = new THREE.InstancedMesh(mesh.geometry, mat, mats.length);
        for (let i = 0; i < mats.length; i++) inst.setMatrixAt(i, _m.multiplyMatrices(mats[i], mesh.matrixWorld));
        inst.instanceMatrix.needsUpdate = true;
        inst.computeBoundingSphere();
        inst.castShadow = cast;
        inst.receiveShadow = receive;
        inst.name = 'prop:' + id;
        group.add(inst);
        rec.meshes.push(inst);
        stats.instanced += 1;
      }
      return;
    }
    // 도형 대역 — 항목의 size (목록이 없으면 도형의 기본 크기)
    const sh = shapeFor(id);
    if (!sh.shape) return;
    stats.fallback += list.length;
    stats.fallbackIds.push(id);
    const size = (entry && entry.size) || sh.size;
    const geo = shapeGeometry(sh.shape, pal);
    const scaleM = new THREE.Matrix4().makeScale(size[0], size[1], size[2]);
    const parts = [[geo.body, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 })]];
    if (geo.glow) {
      const gm = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1, 1, 1).multiplyScalar(EMISSIVE_BOOST * (night ? 1.4 : 1)) });   // 톤 매핑을 거쳐 색을 지킨다 (안 거치면 흰색으로 잘림)
      parts.push([geo.glow, gm]);
      emissive.push(gm);
    }
    for (const [g, mat] of parts) {
      if (!g) continue;
      const inst = new THREE.InstancedMesh(g, mat, mats.length);
      for (let i = 0; i < mats.length; i++) inst.setMatrixAt(i, _m.multiplyMatrices(mats[i], scaleM));
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      inst.castShadow = cast;
      inst.receiveShadow = receive;
      inst.name = 'shape:' + id;
      group.add(inst);
      rec.meshes.push(inst);
      stats.instanced += 1;
    }
  }));
  return { group, emissive, stats, anchors, placed };
}
