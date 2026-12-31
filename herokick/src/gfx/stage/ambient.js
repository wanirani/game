// src/gfx/stage/ambient.js — stadium show: theme life for all 8 pitches, light/sky cues, beams, pitch pools (STADIUM_SPEC 5). 담당 gfx-stage.
//# allFunctionsCalledOnLoad
// Pure view: reads events and match state only. Clocks: realT (Σ dt: lights, sky dark, lightning, beams) and
// worldT (Σ worldDt: particles, birds, devils, waves, eruptions — freezes in hit-stop and time-stop). No per-frame allocation.
// Idle objects stay visible with 0 instances for the first frames so every program compiles up front (R6), then hide.

import * as THREE from '../three.js';
import { elementInfo, getSpecial } from '../../data/index.js';
import { buildWeather } from './weather.js';
import { seeded } from './util.js';
import { createBursts } from './ambientfx.js';
import { createFlock, createDevils, createBeams, patchGround, patchSway, patchFlicker } from './ambientgeo.js';

// Counts are [low, mid, high]. bird = [hex, cx, cz, r, h, gull]
const THEME = {
  grass: { birds: [0, 7, 12], bird: ['#2A2A30', 0, -28, 9, 17, 0] },
  dirt: { birds: [0, 4, 6], bird: ['#1E1A1C', 0, -34, 11, 15, 0], devils: [0, 1, 2], dust: '#C9A36E', leaves: 'dirt_tree_autumn', flicker: ['dirt_lantern_post'] },
  beach: { birds: [0, 6, 10], bird: ['#F4F4F0', 0, -42, 14, 11, 1], sway: ['beach_palm_a', 'beach_palm_b'], bob: 'beach_boat', tower: 'beach_lighthouse' },
  moon: { motes: 1, blink: ['moon_dome', 'moon_antenna'] },
  ice: { mist: [0, 6, 12], glints: [0, 150, 300], flicker: ['ice_lamp'] },
  volcano: { shimmer: [0, 4, 8], cone: 'volcano_cone', lava: 'volcano_lava_pool' },
  palace: { birds: [0, 4, 6], bird: ['#22252E', 0, -32, 13, 19, 0], flicker: ['palace_stone_lantern'], drums: 'palace_drum' },
  desert: { devils: [1, 2, 3], dust: '#E3C584', haze: [4, 6, 10], dunes: 'desert_dune', sway: ['desert_palm'] },
};
const WHITE = new THREE.Color(1, 1, 1), ORANGE = new THREE.Color('#FF6A2A'), GREY = new THREE.Color(0.35, 0.33, 0.32), SOOT = new THREE.Color(0.16, 0.13, 0.12);
const WARM = new THREE.Color('#FFE6B8'), GOLDC = new THREE.Color('#FFC040');
const Q = 32;                                     // cue queue slots
const GOLD_LV = [0.5, 0.65, 0.8, 0.9, 1];        // golden-goal grade per stage
// cue ids
const C_SCAT = 1, C_CRACK = 2, C_LANT = 3, C_SPRAY = 4, C_COMET = 5, C_STAR = 6, C_PETAL = 7, C_GEYSER = 8, C_SPLASH = 9, C_GLIT = 10, C_ERUPT = 11;

function tierOf(q) { const w = q.weatherScale ?? 1; return w >= 0.95 ? 2 : w >= 0.5 ? 1 : 0; }

/**
 * buildAmbient({ pitch, quality, night, root, sky, sea, ground, props, weather, hazards }) → Ambient
 * Ambient = { group, bursts, bindRig(rig), setTeams(c0, c1), sync(match), onEvent(ev, match), update(dt, worldDt, camera, center), reset(), info(), setViewport(h, fov), dispose() }
 */
export function buildAmbient({ pitch, quality, night, sky, sea, ground, props, weather, hazards, calm = () => false }) {
  const id = pitch.id, look = pitch.look, th = THEME[id] || {};
  const tier = tierOf(quality), bloom = !!(quality.post && quality.post.bloom > 0);
  const dusk = night === 'dusk';                          // the lamps are lit but throw no beams and no pools on the grass; no stars, no painted sky band
  if (dusk) night = false;
  const dark = night || !!look.sky.stars;
  const rnd = seeded('ambient:' + id);
  const R = (a, b) => a + rnd() * (b - a);
  const group = new THREE.Group();
  group.name = 'stageShow';
  const placed = props.placed || new Map();
  const box = new THREE.Box3();
  const meshesOf = (pid) => (placed.get(pid) || { meshes: [] }).meshes;
  const matsOf = (pid) => (placed.get(pid) || { mats: [] }).mats;
  const emissiveOf = (pid) => meshesOf(pid).map((m) => m.material).filter((m) => m.emissive && m.emissiveIntensity > 0.5);
  const topOf = (pid) => { const ms = meshesOf(pid); if (!ms.length) return null; box.makeEmpty(); for (const m of ms) box.expandByObject(m); return box.isEmpty() ? null : { x: (box.min.x + box.max.x) / 2, z: (box.min.z + box.max.z) / 2, y: box.max.y }; };

  // ── particle pool + persistent cards ──
  const cards = [];
  const pick = (arr) => (arr ? arr[tier] : 0);
  for (let i = 0; i < pick(th.mist); i++) { const s = i % 2 ? 1 : -1; cards.push(['mist', R(-24, 24), 0.5, s * R(15.7, 16.5), R(2.4, 3.6), '#E4F2FF']); }   // 펜스와 관중석 사이의 좁은 길에 깔린다: 크면 출입구를 뿌옇게 막는다
  for (let i = 0; i < pick(th.glints); i++) cards.push(['glint', R(-24, 24), 0.04, R(-15.5, 15.5), 0.14, '#FFFFFF']);
  const lavaM = matsOf(th.lava);
  for (let i = 0; i < Math.min(pick(th.shimmer), lavaM.length); i++) cards.push(['shimmer', lavaM[i].elements[12], 1.4, lavaM[i].elements[14], 2.6, '#FF9A50']);
  for (let i = 0; i < pick(th.haze); i++) cards.push(['shimmer', R(-60, 60), R(1.5, 4), R(-60, -45), R(9, 13), '#F6E2B0']);
  const bursts = createBursts(Math.round((quality.maxParticles || 1500) * 0.8), cards.length, (id.length * 7919) | 0);
  const tmpC = new THREE.Color();
  for (const c of cards) bursts.card(c[0], c[1], c[2], c[3], c[4], tmpC.set(c[5]));
  group.add(bursts.mesh);

  // ── birds, devils, beams, motes ──
  const nBirds = pick(th.birds);
  const flock = nBirds ? createFlock(nBirds, th.bird[0], th.bird.slice(1), rnd) : null;
  if (flock) group.add(flock.mesh);
  const nDev = pick(th.devils);
  const devils = nDev ? createDevils(nDev, th.dust) : null;
  if (devils) group.add(devils.mesh);
  const beams = createBeams(8);
  group.add(beams.mesh);
  const motes = th.motes ? buildWeather({ weather: 'motes' }, { weatherScale: [0.25, 0.6, 1][tier] }) : null;
  if (motes && motes.points) group.add(motes.points);

  // ── pitch light pools (slots 0-3 night floodlights, 4 spot/sweep, 5 impact) ──
  const gm = ground && (ground.ground || ground).material;
  const pool = gm && gm.isMeshStandardMaterial ? patchGround(gm) : null;
  // D10 / V8 glare blob: a broad lobe (pitch.js ROUGH.ice 0.28; 0.42 washed the centre circle) and the direct specular at 35 %, so
  // neither the sun nor the far-side rim light blows a white patch where the players stand (the close view looks into the rim)
  if (pool && look.ground.type === 'ice') { gm.roughness = 0.5; pool.uSpecK.value = 0.35; }
  const flood = matsOf('floodlight').map((m) => {
    const p = new THREE.Vector3(0, 12.7, 0.34).applyMatrix4(m);
    const aim = new THREE.Vector3(p.x * 0.45, 0, p.z * 0.45);
    return { p, aim };
  });
  if (pool && dark && bloom) flood.forEach((f, i) => { if (i < 4) { pool.uPool.value[i].set(f.aim.x, f.aim.z, 16, night === 'lit' ? 0.32 : 0.9); pool.uPoolC.value[i].copy(WARM); } });
  const aur = look.sky.aurora;
  if (pool && aur) { pool.uAurC0.value.set(aur.colors[0]); pool.uAurC1.value.set(aur.colors[1]); }

  // ── prop animation hooks ──
  const floodMats = emissiveOf('floodlight').map((m) => [m, m.emissiveIntensity * (dark ? 1 : dusk ? 0.6 : 0.12)]);   // D6: lamps unlit by day
  for (const [m, k] of floodMats) m.emissiveIntensity = k;
  const flkU = { value: new THREE.Vector3(0, 0.22, 1) }, lavaU = { value: new THREE.Vector3(0, 0.3, 0.5) };
  const lanterns = [];
  for (const pid of th.flicker || []) for (const m of emissiveOf(pid)) { patchFlicker(m, flkU); lanterns.push([m, m.emissiveIntensity]); }
  const lavaMats = emissiveOf(th.lava).map((m) => { patchFlicker(m, lavaU); return [m, m.emissiveIntensity]; });
  const swayU = { value: new THREE.Vector2(0, 1) }, still = { value: new THREE.Vector2(0, 0) };
  for (const pid of th.sway || []) for (const ms of meshesOf(pid)) { ms.material = ms.material.clone(); patchSway(ms.material, swayU); }   // GLB materials are shared
  const blink = (th.blink || []).flatMap((pid, j) => emissiveOf(pid).map((m) => [m, m.emissiveIntensity, m.emissive.clone(), j]));
  // matrix-animated props: [mesh, entryMatrix, nodeMatrix] per instance
  const movers = (pid) => meshesOf(pid).flatMap((ms) => matsOf(pid).map((em, i) => {
    const cur = new THREE.Matrix4(); ms.getMatrixAt(i, cur); 
    if (!ms.userData.live) { ms.userData.live = true; if (th.sway && !ms.material.map) { ms.material = ms.material.clone(); patchSway(ms.material, still); } }      // moves every picture: not for the one draw (onedraw.js). Shares the palms' program, without wind
    return { ms, i, em, node: new THREE.Matrix4().copy(em).invert().multiply(cur) };
  }));
  const boats = th.bob ? movers(th.bob) : [];
  const drums = th.drums ? movers(th.drums) : [];
  const earth = look.sky.earth ? movers('moon_earth') : [];
  if (earth.length) {
    const e = look.sky.earth, d = new THREE.Vector3().fromArray(e.dir).normalize().multiplyScalar(e.dist || 130);
    const s = e.scale || 3;
    for (const o of earth) o.em = new THREE.Matrix4().compose(d, new THREE.Quaternion(), new THREE.Vector3(s, s, s));
  }
  const cone = th.cone ? topOf(th.cone) : null;
  const tower = th.tower ? topOf(th.tower) : null;
  const trees = th.leaves ? matsOf(th.leaves).map((m) => [m.elements[12], m.elements[13] + 6.5 * Math.cbrt(m.determinant()), m.elements[14]]) : [];
  const dunes = th.dunes ? matsOf(th.dunes).map((m) => [m.elements[12] * 0.55, 6, m.elements[14] * 0.55]) : [];
  const stands = (props.anchors && props.anchors.stand) || [];

  if (sky.loadBand && night !== 'lit' && !dusk) sky.loadBand(id).catch(() => false);   // Fable band tex/sky/<id>.webp (R9: no request when the manifest lacks it). 조명을 켠 저녁은 별과 남색 하늘뿐이다: 낮의 띠를 어둡게 하면 갈색으로 보인다

  // ── state ──
  let rig = null, m = null, realT = 0, worldT = 0, warm = 0;
  const team = [new THREE.Color('#E04040'), new THREE.Color('#3060E0')];
  const qt = new Float64Array(Q), qid = new Int16Array(Q), qa = new Float32Array(Q), qx = new Float32Array(Q), qz = new Float32Array(Q), qw = new Uint8Array(Q);
  const S = {
    dark: 0, darkT: 0, spot: 0, spotBy: -1, spotOn: false, cineT: -99, spotX: 0, spotZ: 0, imp: -9, impX: 0, impZ: 0, sweep: -9, gold: 0,
    bolts: 0, boltNext: 0, clash: false, clashX: 0, clashZ: 0, bolt: 0, b0: -9, b1: -9, star: 0, s0: -9, s1: -9,
    erupt: 0, eruptCd: -9, ash: -9, aurora: 1, aurT: -9, scat: -99, roll: -9, lantBoost: 0, dome: -9, gustDev: -9,
    goldenT: -9, goldStage: 0, domeTeam: 0, beatPh: 0, set: 1, setEnd: 0, lastCrest: 0,
    tErupt: R(7, 11), tStar: R(3, 8), tDevil: R(3, 7), tSquall: R(6, 12), tSet: R(25, 35), tLeaf: 0, tDune: 0,
  };
  const impC = new THREE.Color(), elemCache = new Map();
  const bv = sky.uniforms.uBolt.value, sv = sky.uniforms.uStar.value, fx = sky.uniforms.uFx.value;
  const mtx = new THREE.Matrix4(), q4 = new THREE.Quaternion(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(), yAxis = new THREE.Vector3(0, 1, 0);

  function later(sec, world, cue, a = 0, x = 0, z = 0) {
    for (let i = 0; i < Q; i++) if (!qid[i]) { qid[i] = cue; qw[i] = world ? 1 : 0; qt[i] = (world ? worldT : realT) + sec; qa[i] = a; qx[i] = x; qz[i] = z; return; }
  }
  function elemColor(sid, el) {
    const key = sid || el || '';
    let c = elemCache.get(key);
    if (!c) {
      let hex = null;
      try { const sp = sid ? getSpecial(sid) : null; hex = sp && sp.fx && sp.fx.color; if (!hex) hex = elementInfo(el || (sp && sp.element)).primary; } catch { hex = null; }
      c = new THREE.Color(hex || '#FFFFFF');
      elemCache.set(key, c);
    }
    return c;
  }
  const n3 = (a) => a[tier];

  function bolt() {
    S.bolt ^= 1;
    bv[S.bolt].set(R(-0.7, 0.7), R(0.14, 0.44), 0, R(0, 10));
    if (S.bolt) S.b1 = realT; else S.b0 = realT;
    if (rig) rig.cue('flash', 0.9, WHITE);
  }
  function star() {
    S.star ^= 1;
    const az = R(-1.2, 1.2), el = R(0.35, 0.7), dir = rnd() < 0.5 ? -1 : 1;
    sv[S.star].set(az, el, az + dir * R(0.18, 0.3), el - R(0.1, 0.18));
    if (S.star) S.s1 = worldT; else S.s0 = worldT;
  }
  function erupt(big) {
    if (!cone) return;
    bursts.emit('bomb', cone.x, cone.y - 2, cone.z, big ? n3([30, 60, 90]) : n3([20, 40, 60]), null, null, big ? 1.15 : 1);
    bursts.emit('ash', cone.x, cone.y + 3, cone.z, 8, null, null, 1);
    bursts.emit('ember', 0, 14, -27, big ? n3([60, 140, 220]) : n3([30, 70, 120]));   // ember rain over the far stands: what the play camera sees
    const lobs = big ? n3([4, 8, 12]) : n3([2, 4, 6]);
    for (let i = 0; i < lobs; i++) {
      const tx = R(-34, 34), tz = R(-44, -24), T = R(3.4, 4.4);
      bursts.shot(cone.x, cone.y, cone.z, (tx - cone.x) / T, (0.3 - cone.y + 4.9 * T * T) / T, (tz - cone.z) / T, T, 9.8, 0, 1.3, 1.0, 4, ORANGE, 0, 3);
      later(T, true, C_SPLASH, 0, tx, tz);
    }
    S.erupt = big ? 1.4 : 1;
    S.ash = worldT;
    if (rig) rig.cue('flash', 0.5, ORANGE);
  }
  function goalTheme(ev) {
    const t = typeof ev.team === 'number' ? ev.team : 0, tc = team[t] || WHITE;
    if (flock) later(1.5, true, C_SCAT);
    switch (id) {
      case 'dirt': {
        // V5: firecrackers go off over the scoring end (each team's fans sit behind the goal it attacks), the conceding end stays dark
        const e = Math.sign(ev.x || 0);
        for (let i = 0; i < 10; i++) later(0.1 + i * 0.14, true, C_CRACK, e);
        for (let i = 0; i < 6; i++) later(0.4 + i * 0.25, true, C_LANT);
        break;
      }
      case 'beach': for (let i = 0; i < 4; i++) later(0.1 + i * 0.12, true, C_SPRAY, i); break;
      case 'moon':
        for (let i = 0; i < 6; i++) { later(0.3 + i * 0.22, true, C_COMET, t); later(0.2 + i * 0.3, true, C_STAR); }
        S.dome = realT; S.domeTeam = t;
        break;
      case 'ice': S.aurT = realT; sky.uniforms.uAurT.value.set(tc.r, tc.g, tc.b, 0.3); later(0.2, true, C_GLIT, t); later(0.7, true, C_GLIT, t); break;
      case 'volcano': later(0.3, true, C_ERUPT, 1); if (weather) weather.gust(1, 3, 1, 0.4); break;
      case 'palace': later(0.1, true, C_PETAL, t); later(0.8, true, C_PETAL, t); S.lantBoost = realT; S.roll = realT; break;
      case 'desert': for (let i = 0; i < 4; i++) later(0.15 + i * 0.2, true, C_GEYSER, i); break;
      default: break;
    }
  }
  function fire(cue, a, x, z) {
    switch (cue) {
      case C_SCAT: S.scat = worldT; break;
      case C_CRACK: {
        // a = end (−1 / +1, 0 = anywhere): a random stand on that half (no array is built: count, then take the k-th)
        let nc = 0;
        for (let i = 0; i < stands.length; i++) if (!a || stands[i].elements[12] * a > 4) nc++;
        let st = null;
        if (nc) { let k = (rnd() * nc) | 0; for (let i = 0; i < stands.length && !st; i++) if (!a || stands[i].elements[12] * a > 4) { if (k === 0) st = stands[i]; else k--; } }
        const sx = (st ? st.elements[12] * 0.9 : a ? a * R(8, 25) : R(-25, 25)) + R(-3, 3), sz = (st ? st.elements[14] * 0.9 : -19) + R(-3, 3);
        bursts.emit('cracker', sx, R(0.5, 3), sz, n3([10, 20, 30]));
        bursts.emit('smoke', sx, 1.5, sz, 2);
        break;
      }
      case C_LANT: bursts.emit('lantern', R(-24, 24), R(3, 6), R(-24, -19), 1); break;
      case C_SPRAY: bursts.emit('spray', -18 + a * 12, 0.2, -23.4, n3([20, 40, 60]), null, null, 1.6); break;
      case C_COMET: bursts.emit('comet', R(-28, 28), 0, R(-34, -24), n3([16, 28, 40]), team[a] || WHITE, WHITE, R(18, 26)); break;
      case C_STAR: star(); break;
      case C_PETAL: for (let i = 0; i < 5; i++) bursts.emit('petal', R(-22, 22), R(12, 16), R(-12, 10), Math.round(n3([60, 150, 300]) / 10), null, i % 2 ? team[a] : null); break;
      case C_GEYSER: bursts.emit('geyser', -24 + a * 16, 0, R(-32, -28), n3([20, 40, 60])); break;
      case C_SPLASH: bursts.emit('spark', x, 0.4, z, n3([6, 12, 18]), ORANGE, null, 1); bursts.emit('smoke', x, 0.8, z, 2, SOOT, GREY); break;
      case C_GLIT: bursts.emit('glitter', a ? 24 : -24, 1, 0, n3([60, 120, 200]), team[a], null, 1); break;
      case C_ERUPT: erupt(!!a); break;
      default: break;
    }
  }

  // ── theme timers (world time) ──
  function timers(center) {
    if (cone && worldT >= S.tErupt) { erupt(false); S.tErupt = worldT + R(18, 30); }
    if ((id === 'moon' || dark) && worldT >= S.tStar) { star(); S.tStar = worldT + R(6, 14); }
    if (devils && worldT >= S.tDevil) {
      const far = id === 'desert';
      const side = rnd() < 0.5 ? -1 : 1;
      devils.spawn(far ? -side * 45 : R(-20, 20), far ? R(-55, -30) : side * R(18, 22), far ? side * R(2.5, 4) : R(-0.6, 0.6), 0, worldT, far ? 18 : 9, far ? R(1.2, 1.8) : R(0.8, 1.1), R(0, 1));
      S.tDevil = worldT + (far ? R(12, 20) : R(14, 24));
    }
    if (id === 'ice' && weather && worldT >= S.tSquall) { weather.gust(1, 2, R(-1, 1), R(0.2, 1)); S.tSquall = worldT + R(10, 20); }
    if (sea) {
      if (worldT >= S.tSet) { S.set = 1.6; S.setEnd = worldT + 9; S.tSet = worldT + R(25, 35); }
      if (S.set > 1 && worldT > S.setEnd) S.set = 1;
      const crest = Math.floor(worldT / 7);
      if (crest !== S.lastCrest) { S.lastCrest = crest; if (tier) bursts.emit('spray', center.x + R(-14, 14), 0.1, -23.2, Math.round(12 * (S.set > 1 ? 3 : 1) * (tier === 2 ? 1 : 0.5)), null, null, S.set > 1 ? 1.4 : 0.9); }
    }
    if (trees.length && tier && worldT >= S.tLeaf) { const t = trees[(rnd() * trees.length) | 0]; bursts.emit('leaf', t[0] + R(-2, 2), t[1], t[2] + R(-2, 2), 1); S.tLeaf = worldT + 0.4; }
    if (dunes.length && tier && worldT >= S.tDune) {
      const k = worldT - S.gustDev < 6 ? 4 : 1;
      for (let i = 0; i < dunes.length; i++) bursts.emit('dune', dunes[i][0], dunes[i][1], dunes[i][2], Math.round(6 * k * (tier === 2 ? 1 : 0.5)));
      S.tDune = worldT + 0.3;
    }
  }

  // ── per-frame ──
  function beamFrame() {
    beams.begin();
    const k = 1 + 1.5 * (rig ? rig.mod.strobe : 0);
    if (night && night !== 'lit' && tier) for (let i = 0; i < flood.length; i++) { const f = flood[i]; beams.add(f.p.x, f.p.y, f.p.z, f.aim.x + Math.sin(realT * 0.3 + f.p.x) * 1.5, 0, f.aim.z, 7, WARM, 0.6 * k); }
    if (tower) {
      const a = realT * Math.PI * 0.5;
      beams.add(tower.x, tower.y - 1.6, tower.z, tower.x + Math.cos(a) * 70, tower.y - 6, tower.z + Math.sin(a) * 70, 6, WARM, dark ? 1.2 : 0.3);
    }
    // 시전자를 비추는 빛은 바닥에만 (pool): 하늘에서 내려오는 기둥은 필살 슛의 카메라 앞에서 공과 선수를 가렸다 (PLAY3 2.7)
    const sw = realT - S.sweep;
    if (sw >= 0 && sw < 1.8) { const x = -30 + 60 * Math.min(1, sw / 1.4), e = Math.sin(Math.PI * Math.min(1, sw / 1.8)); for (let s = -1; s < 2; s += 2) beams.add(s * 30, 22, -26, x * s, 0, 0, 5, WARM, 0.8 * e); }
    const gt = realT - S.goldenT;
    if (gt >= 0 && gt < 5) {
      const e = Math.sin(Math.PI * gt / 5), sx = gt < 1.5 ? 0 : Math.sin((gt - 1.5) * 1.8) * 18;
      for (let s = -1; s < 2; s += 2) beams.add(s * 30, 22, -26, sx * s, 0, 0, 5, GOLDC, 1.1 * e);
    }
    if (S.clash) for (let s = -1; s < 2; s += 2) beams.add(s * 30, 22, -26, S.clashX, 0, S.clashZ, 4, WHITE, 0.8);
    return beams.end();
  }

  function propsFrame(dt) {
    flkU.value.x = realT;
    lavaU.value.x = worldT;
    if (night && rig) for (let i = 0; i < floodMats.length; i++) floodMats[i][0].emissiveIntensity = floodMats[i][1] * (1 + 1.5 * rig.mod.strobe);
    const lb = 1 + 1.5 * Math.max(0, 1 - (realT - S.lantBoost) / 3);
    for (let i = 0; i < lanterns.length; i++) lanterns[i][0].emissiveIntensity = lanterns[i][1] * lb;
    for (let i = 0; i < lavaMats.length; i++) lavaMats[i][0].emissiveIntensity = lavaMats[i][1] * (1 + 1.5 * S.erupt);
    swayU.value.set(worldT, 1 + (hazards && hazards.gust ? hazards.gust.k * 2 : 0));
    for (let i = 0; i < blink.length; i++) {
      const mt = blink[i][0], k = blink[i][1], base = blink[i][2], j = blink[i][3];
      const on = j ? (realT % 2) < 0.25 : (realT % 1) < 0.5, d = realT - S.dome;
      mt.emissiveIntensity = k * (on || d < 6 ? 1 : 0.15);
      if (d >= 0 && d < 6 && !j) mt.emissive.copy(team[S.domeTeam]); else mt.emissive.copy(base);
    }
    for (let i = 0; i < boats.length; i++) { const o = boats[i]; mtx.makeRotationZ(Math.sin(worldT * 0.9 + o.i * 2) * 0.04).setPosition(0, Math.sin(worldT * 1.3 + o.i) * 0.12, 0); mtx.premultiply(o.em).multiply(o.node); o.ms.setMatrixAt(o.i, mtx); o.ms.instanceMatrix.needsUpdate = true; }
    if (drums.length) {
      const golden = realT - S.goldenT < 1e5 && S.gold > 0, roll = realT - S.roll < 2;
      const mood = api.mood, hz = roll ? 4 : golden ? 2 + 0.15 * S.goldStage : mood && mood.chant > 0.4 ? mood.beatHz || 2 : 0;
      S.beatPh = hz ? (S.beatPh + dt * hz) % 1 : 0;
      const p = hz ? 1 + 0.04 * Math.pow(1 - S.beatPh, 3) : 1;
      for (let i = 0; i < drums.length; i++) { const o = drums[i]; mtx.makeScale(p, p, p).premultiply(o.em).multiply(o.node); o.ms.setMatrixAt(o.i, mtx); o.ms.instanceMatrix.needsUpdate = true; }
    }
    for (let i = 0; i < earth.length; i++) { const o = earth[i]; q4.setFromAxisAngle(yAxis, worldT * 0.01 + 0.6); mtx.makeRotationFromQuaternion(q4).premultiply(o.em).multiply(o.node); o.ms.setMatrixAt(o.i, mtx); o.ms.instanceMatrix.needsUpdate = true; }
  }

  const api = {
    group, bursts, mood: null,
    bindRig(r) { rig = r; },
    setTeams(c0, c1) { if (c0) team[0].set(c0); if (c1) team[1].set(c1); },
    sync(match) { if (match) m = match; },
    onEvent(ev, match) {
      if (match) m = match;
      // team colours come from setTeams (once per match, and after a quality rebuild) — never re-parsed per event (RV-03)
      const r = rig;
      switch (ev.type) {
        case 'goal': if (r && !calm()) r.cue('strobe');      // 번쩍임 줄이기: 조명은 그대로 두고 색종이만
          goalTheme(ev); break;
        case 'special': {
          const ult = !!ev.ultimate, col = elemColor(ev.id, ev.element);
          if (ev.phase === 'cutin') {
            if (r) r.cue('dim', ult ? 0.35 : 0.55, 6);
            S.darkT = ult ? 0.7 : 0.3;
            S.spotBy = typeof ev.by === 'number' ? ev.by : -1;
            S.spotOn = true; S.cineT = realT; S.spotX = ev.x || 0; S.spotZ = ev.z || 0;
            if (ult) { S.bolts = 2 + (rnd() < 0.5 ? 1 : 0); S.boltNext = realT + 0.15; }
          } else if (ev.phase === 'release') {
            if (r) r.cue('flash', ult ? 0.8 : 0.6, col);
            if (cone && (ult || (ev.power || 0) >= 0.8) && worldT - S.eruptCd > 8) { S.eruptCd = worldT; later(0.4, true, C_ERUPT, 0); }
          } else if (ev.phase === 'impact') {
            if (r) r.cue('flash', ult ? 0.8 : 0.6, col);
            S.imp = realT; S.impX = ev.x || 0; S.impZ = ev.z || 0; impC.copy(col);
            if (id === 'moon' && (ev.powerLeft ?? 1) >= 0.5) { bursts.emit('debris', S.impX, 0.2, S.impZ, n3([8, 16, 24])); bursts.emit('moondust', S.impX, 0.5, S.impZ, 4); }
          } else if (ev.phase === 'end') { if (r) r.cue('undim'); S.darkT = 0; S.spotBy = -1; S.spotOn = false; }
          break;
        }
        case 'hit': if (ev.cls === 'special_hit' && r) r.cue('flash', 0.4, elemColor(ev.specialId, ev.element)); break;
        case 'clash':
          if (ev.stage === 'start') { if (r) r.cue('dim', 0.45, 10); S.darkT = 0.5; S.clash = true; S.cineT = realT; S.clashX = ev.x || 0; S.clashZ = ev.z || 0; S.boltNext = realT + 0.2; }
          else { if (r) { r.cue('flash', 1, WHITE); r.cue('undim'); } S.darkT = 0; S.clash = false; }
          break;
        case 'golden': {
          const st = ev.stage | 0;
          if (st === 0) { if (r) r.cue('dim', 0.5, 0.6); S.goldenT = realT; }
          S.gold = GOLD_LV[Math.min(4, st)];
          S.goldStage = st;
          if (r) r.cue('gold', S.gold);
          break;
        }
        case 'kickoff': if (ev.period === 1 || ev.period === 3 || ev.period == null) S.sweep = realT; break;
        case 'whistle': if ((ev.kind === 'half' || ev.kind === 'full') && r) r.cue('dim', 0.8, 1.5); if (flock && ev.kind !== 'goal') S.scat = worldT; break;
        case 'matchEnd': S.gold = 0; if (r) r.cue('gold', 0); break;
        case 'phase': if (ev.phase === 'intro' || ev.phase === 'ended') { S.gold = 0; if (r) r.cue('gold', 0); } break;
        case 'hazard':
          if (ev.kind === 'gust' && ev.stage === 'start') {
            S.gustDev = worldT;
            if (devils && id === 'desert') devils.spawn(-(ev.dx || 1) * 30, R(-26, -20), (ev.dx || 1) * 5, (ev.dz || 0) * 5, worldT, 10, 1.6, R(0, 1));
            bursts.wind(ev.dx || 1, ev.dz || 0);
          }
          break;
        default: break;
      }
    },
    update(dt, worldDt, camera, center) {
      realT += dt || 0;
      worldT += worldDt || 0;
      warm++;
      for (let i = 0; i < Q; i++) if (qid[i] && (qw[i] ? worldT : realT) >= qt[i]) { const c = qid[i]; qid[i] = 0; fire(c, qa[i], qx[i], qz[i]); }
      if (worldDt > 0) timers(center);
      // lightning (≤ 2 flashes/s)
      if ((S.bolts > 0 || S.clash) && realT >= S.boltNext) { bolt(); if (S.bolts > 0) S.bolts--; S.boltNext = realT + (S.clash ? R(1.4, 2.0) : R(0.5, 0.62)); }
      // sky
      const dd = S.darkT - S.dark;
      S.dark += Math.sign(dd) * Math.min(Math.abs(dd), dt * (dd > 0 ? 2.8 : 1.2));
      S.erupt = Math.max(0, S.erupt - (worldDt || 0) / 3);
      const aurA = realT - S.aurT;
      S.aurora = aurA < 6 ? 1 + 1.5 * Math.sin(Math.min(1, aurA / 0.6) * Math.PI / 2) * (1 - aurA / 6) : 1;
      if (aurA >= 6) sky.uniforms.uAurT.value.w = 0;
      fx.set(S.dark, rig ? rig.mod.gold : 0, S.aurora, S.erupt);
      bv[0].z = realT - S.b0 < 0.45 ? realT - S.b0 : -1;
      bv[1].z = realT - S.b1 < 0.45 ? realT - S.b1 : -1;
      const su = sky.uniforms.uStarT.value;
      su.set(worldT - S.s0 < 0.6 ? worldT - S.s0 : -1, worldT - S.s1 < 0.6 ? worldT - S.s1 : -1);
      if (cone) { const dx = cone.x - camera.position.x, dz = cone.z - camera.position.z; sky.uniforms.uErupt.value.set(Math.atan2(dx, -dz), Math.atan2(cone.y - camera.position.y, Math.hypot(dx, dz))); }
      if (weather && cone) weather.tint(GREY, worldT - S.ash < 6 ? Math.min(1, (worldT - S.ash) / 0.5, (6 - (worldT - S.ash)) / 1.5) : 0);
      if (sea) { sea.uniforms.uTime.value = worldT; sea.uniforms.uSet.value += (S.set - sea.uniforms.uSet.value) * Math.min(1, (worldDt || 0) * 0.8); }
      // spot / pools
      const pl = m && m.players && S.spotBy >= 0 ? m.players[S.spotBy] : null;
      if (pl) { S.spotX = pl.x; S.spotZ = pl.z; }
      if ((S.spotOn || S.clash) && realT - S.cineT > (S.clash ? 10 : 7)) { S.spotOn = S.clash = false; S.spotBy = -1; S.darkT = 0; }   // fail-safe: missed 'end'
      S.spot += ((S.spotOn ? 1 : 0) - S.spot) * Math.min(1, dt * (S.spotOn ? 8 : 3));
      if (pool) {
        const p4 = pool.uPool.value[4], sw = realT - S.sweep;
        if (sw >= 0 && sw < 1.6 && S.spot < 0.05) { p4.set(-30 + 60 * Math.min(1, sw / 1.4), 0, 7, 0.6 * Math.sin(Math.PI * Math.min(1, sw / 1.6))); pool.uPoolC.value[4].copy(WARM); }
        else { p4.set(S.spotX, S.spotZ, 3.2, 1.2 * S.spot); pool.uPoolC.value[4].copy(WHITE); }
        const ia = realT - S.imp;
        pool.uPool.value[5].set(S.impX, S.impZ, 5, ia < 0.8 ? 1.5 * (1 - ia / 0.8) : 0);
        pool.uPoolC.value[5].copy(impC);
        if (aur) pool.uAur.value.set(0.12 * S.aurora * (night ? 1.3 : 1), worldT, 0, 0);
        pool.uLava.value = id === 'volcano' ? (0.75 + 0.25 * Math.sin(Math.PI * 0.5 * worldT)) * (1 + 0.8 * S.erupt) : 1;
        const dk = rig ? 0.5 + 0.5 * rig.mod.dimH : 1, gk = rig ? 0.6 * rig.mod.gold : 0;   // pitch grade: dims and the golden tint (R8)
        pool.uGrade.value.setRGB(dk * (1 + 0.1 * gk), dk * (1 - 0.03 * gk), dk * (1 - 0.32 * gk));
      }
      propsFrame(dt);
      // life primitives
      const scA = worldT - S.scat, scat = scA < 0 ? 0 : scA < 6 ? Math.min(1, scA) : Math.max(0, 1 - (scA - 6) / 4);
      if (flock) { flock.uniforms.uTime.value = worldT; flock.uniforms.uScat.value = scat; flock.mesh.geometry.instanceCount = flock.count; }
      if (devils) { devils.uniforms.uTime.value = worldT; devils.mesh.visible = devils.alive(worldT) || warm < 3; }
      if (motes) motes.update(worldDt, center, null);
      const nb = beamFrame();
      beams.mesh.visible = nb > 0 || warm < 3;
      const bon = bursts.update(worldT);
      bursts.mesh.visible = bon || warm < 3;
    },
    reset() {
      qid.fill(0);
      S.darkT = S.dark = 0; S.spotBy = -1; S.spot = 0; S.spotOn = false; S.clash = false; S.bolts = 0; S.gold = 0; S.goldenT = S.sweep = -9;
      if (rig) rig.cue('reset');
    },
    info() { return { birds: nBirds, devils: nDev, cards: cards.length, pool: bursts.size, beams: beams.mesh.count, pools: pool ? (bloom ? 6 : 2) : 0 }; },
    setViewport(h, fov) { bursts.setViewport(h, fov); if (motes) motes.setViewport(h, fov); },
    dispose() { bursts.dispose(); },
  };
  return api;
}
