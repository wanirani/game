// tools/pipeline/proof/weapons_proof.js — 무기 소품을 영웅에 붙여 경기 카메라 크기로 보는 검수 페이지 (게임에는 들어가지 않는다).
//   node tools/serve.mjs 를 띄우고  /tools/pipeline/proof/weapons.html?<인자>
//   mode=lineup&team=kor        그 팀 영웅들의 무기를 한 줄로 (팀 색 술)
//   mode=team&team=kor          그 팀 5명: 뒷모습 · 옆모습 · 앞모습 세 줄. cam=diagonal|broadcast|close|near
//   mode=rig&heroes=a,b,c       이순신 GLB(실제 Meshy 뼈대) 에 그 영웅들의 무기를 붙여 본다 + 같은 것을 대역 인형에
//   pose=1                      척추를 굽히고 허리를 돌려 무기가 뼈를 따라가는지 본다
//   data=<json 경로>            무기 데이터 (기본 ../weapons.json, 없으면 ../../../src/data/weapons.json)
// 끝나면 window.__proofReady = true, window.__proofInfo = { sockets, warnings }.  찍기: node tools/pipeline/proof_shot.mjs

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { buildPlaceholder, loadLooks } from '../../../src/gfx/chars/placeholder.js';
import { attachWeapon, tintWeapon, tintColor } from '../lib/weapon_attach.js';
import { weaponFile } from '../../../src/gfx/chars/weapon_data.js';

const Q = new URLSearchParams(location.search);
const MODE = Q.get('mode') || 'team';
const W = +(Q.get('w') || 1280), H = +(Q.get('h') || 720);
const info = { sockets: {}, warnings: [] };
window.__proofInfo = info;
const warn = (m) => { info.warnings.push(String(m)); };

const CAMS = {   // src/data/balance.js camera.views 와 같은 값
  diagonal: { pitch: 37, yaw: 26, fov: 40, dist: 21 },
  broadcast: { pitch: 52, yaw: 0, fov: 38, dist: 26 },
  close: { pitch: 30, yaw: 20, fov: 42, dist: 15.5 },
  near: { pitch: 22, yaw: 24, fov: 35, dist: 7.5 },
};

async function getJson(urls) {
  for (const u of urls) {
    try { const r = await fetch(u); if (r.ok) return { url: u, json: await r.json() }; } catch { /* 다음 */ }
  }
  throw new Error('읽지 못함: ' + urls.join(', '));
}

const loader = new GLTFLoader();
let HAVE = new Set();   // assets/manifest.json 의 열쇠 (serve.mjs 가 요청 때마다 만든다) — 없는 GLB 를 찌르지 않는다
const glbCache = new Map();
function loadGlb(url) {
  if (!glbCache.has(url)) glbCache.set(url, loader.loadAsync(url).catch((e) => { warn('GLB ' + url + ' ' + e.message); return null; }));
  return glbCache.get(url);
}

/** 영웅의 무기 한 벌: 파일에는 앞쪽 반(half)만 있으므로 뒤쪽은 거울로 붙인다 (src/gfx/chars/weapons.js merge 와 같은 약속) */
async function loadWeapon(id) {
  const g = await loadGlb('../../../assets/' + weaponFile(id));
  if (!g) return null;
  const root = g.scene.clone(true), add = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh) return;
    const geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
    if (!geo.attributes.normal) geo.computeVertexNormals();
    add.push(new THREE.Mesh(geo, o.material));
    if (o.name !== 'half') return;
    geo.computeBoundingBox();
    const rim = geo.boundingBox.min.z, m = o.material.clone(), back = new THREE.Mesh(geo, m);
    m.side = THREE.BackSide; back.scale.z = -0.5; back.position.z = rim * 1.5; add.push(back);
  });
  const out = new THREE.Group();
  out.add(...add);
  return out;
}

function hexToTeamColors(team) { return { primary: team.colors.primary, secondary: team.colors.secondary, accent: team.colors.accent }; }

/** 영웅 몸 하나 (+무기). real=true 면 heroes/<id>.glb 를 먼저 찾는다 */
async function buildHero(hero, team, spec, { real = true, weaponId = hero.id, specOverride } = {}) {
  let model = null, body = null, findBone = null, placeholder = false;
  if (real && HAVE.has('heroes/' + hero.id + '.glb')) {
    const g = await loadGlb('../../../assets/heroes/' + hero.id + '.glb');
    if (g) {
      model = SkeletonUtils.clone(g.scene);
      let skinned = null;
      model.traverse((o) => { if (o.isSkinnedMesh && !skinned) skinned = o; });
      body = skinned ? skinned.geometry : null;
      findBone = (n) => model.getObjectByName(n);
    }
  }
  if (!model) {
    // 무기가 붙으면 대역 인형의 'sword' 칼집 상자는 뺀다(겹친다) — 통합 때 placeholder.js 에서 같은 처리 필요 (openIssues)
    const h = { ...hero, atkStyle: hero.atkStyle === 'sword' && spec && spec.kind ? null : hero.atkStyle };
    await loadLooks();
    const ph = buildPlaceholder(h, hexToTeamColors(team), hero.role);
    model = ph.scene;
    body = ph.skinned.geometry;
    findBone = (n) => { let b = null; model.traverse((o) => { if (o.isBone && o.name === n && !b) b = o; }); return b; };
    placeholder = true;
  }
  const root = new THREE.Group();
  root.add(model);
  const s = specOverride || spec;
  if (s && s.kind) {
    const g = await loadWeapon(weaponId);
    const bone = findBone(s.bone);
    if (!g) warn('무기 GLB 없음 ' + weaponId);
    else if (!bone) warn(hero.id + ': 뼈 없음 ' + s.bone);
    else {
      const weapon = g;
      tintWeapon(THREE, weapon, tintColor(s.tint, team.colors));
      const r = attachWeapon(THREE, { model, bone, body, weapon, spec: s });
      info.sockets[(placeholder ? 'ph:' : 'glb:') + hero.id + ':' + s.kind + ':' + s.slot] = r.socket.map((v) => +v.toFixed(3));
    }
  }
  root.scale.setScalar(hero.height / 1.8);
  root.userData = { findBone, placeholder };
  return root;
}

function pose(root) {
  const fb = root.userData.findBone;
  const d = Math.PI / 180;
  const sp = fb('Spine01'); if (sp) { sp.rotateX(28 * d); sp.rotateY(25 * d); }
  const s2 = fb('Spine'); if (s2) s2.rotateZ(-12 * d);
  const hips = fb('Hips'); if (hips) hips.rotateY(-20 * d);
}

function label(text, pos, camera) {
  const v = pos.clone().project(camera);
  const el = document.createElement('div');
  el.className = 'lab';
  el.textContent = text;
  el.style.left = ((v.x * 0.5 + 0.5) * W).toFixed(0) + 'px';
  el.style.top = ((-v.y * 0.5 + 0.5) * H).toFixed(0) + 'px';
  document.body.appendChild(el);
}

async function main() {
  const canvas = document.getElementById('c');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, true);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#9fb8cf');
  scene.add(new THREE.HemisphereLight('#dcebff', '#4d6b3c', 1.25));
  const sun = new THREE.DirectionalLight('#fff0dc', 2.4); sun.position.set(6, 12, 8); scene.add(sun);
  const rim = new THREE.DirectionalLight('#bcd2ff', 0.8); rim.position.set(-8, 6, -10); scene.add(rim);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 60), new THREE.MeshStandardMaterial({ color: '#4f9a45', roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; scene.add(ground);
  for (let i = -6; i <= 6; i += 2) {   // 잔디 줄무늬
    const st = new THREE.Mesh(new THREE.PlaneGeometry(3, 60), new THREE.MeshStandardMaterial({ color: '#58a74d', roughness: 1 }));
    st.rotation.x = -Math.PI / 2; st.position.set(i * 3, 0.002, 0); scene.add(st);
  }

  try { HAVE = new Set(Object.keys((await getJson(['../../../assets/manifest.json'])).json.files || {})); } catch { /* 모름 */ }
  const roster = (await getJson(['../../../src/data/roster.json'])).json;
  const data = await getJson(Q.get('data') ? [Q.get('data')] : ['../weapons.json', '../../../src/data/weapons.json']);
  const W8 = data.json;
  const kinds = W8.kinds;
  const teamOf = (id) => roster.teams.find((t) => t.id === id);
  const heroById = new Map(roster.heroes.map((h) => [h.id, h]));
  const camName = Q.get('cam') || (MODE === 'team' ? 'diagonal' : 'near');
  const cv = CAMS[camName] || CAMS.diagonal;
  const camera = new THREE.PerspectiveCamera(cv.fov, W / H, 0.1, 200);
  const target = new THREE.Vector3(0, 0.9, 0);
  const labels = [];
  let caption = '';

  if (MODE === 'lineup') {
    const team = teamOf(Q.get('team') || 'kor');
    const ks = roster.heroes.filter((h) => h.team === team.id && W8.heroes[h.id].kind);
    for (let i = 0; i < ks.length; i++) {
      const w = await loadWeapon(ks[i].id);
      if (!w) continue;
      tintWeapon(THREE, w, team.colors.primary);
      w.position.set((i - (ks.length - 1) / 2) * 0.95, 1.2, 0);
      w.rotation.y = 0.35;
      scene.add(w);
      labels.push([ks[i].name + ' ' + kinds[W8.heroes[ks[i].id].kind].name, new THREE.Vector3(w.position.x, 0.02, 0)]);
    }
    camera.fov = 30; camera.position.set(0, 1.4, 11.5); target.set(0, 1.05, 0);
    caption = `${team.name} 영웅들의 무기 (술은 팀 색 ${team.colors.primary})`;
  } else if (MODE === 'team') {
    const team = teamOf(Q.get('team') || 'kor');
    const ids = roster.heroes.filter((h) => h.team === team.id).map((h) => h.id);
    const rows = [['뒤', 180 + cv.yaw, -2.6], ['옆', 90, 0], ['앞', cv.yaw, 2.6]];
    for (const [rowName, yawDeg, z] of rows) {
      for (let i = 0; i < ids.length; i++) {
        const hero = heroById.get(ids[i]);
        const spec = W8.heroes[hero.id];
        const r = await buildHero(hero, team, spec, { real: Q.get('real') !== '0' });
        r.position.set((i - 2) * 2.3, 0, z);
        r.rotation.y = yawDeg * Math.PI / 180;
        if (Q.get('pose') === '1') pose(r);
        scene.add(r);
        if (rowName === '앞') labels.push([hero.name + ' · ' + (spec.kind || '없음'), new THREE.Vector3(r.position.x, 0, z + 1.2)]);
      }
    }
    caption = `${team.name} 5명 — 줄마다 뒤 · 옆 · 앞. 카메라 ${camName} (거리 ${cv.dist} m, 화각 ${cv.fov}°, 내려다보기 ${cv.pitch}°)`;
  } else if (MODE === 'rig') {
    const list = (Q.get('heroes') || 'yi_sunsin,guan_yu,robin_hood,zhuge_liang,leonidas,sejong,seondeok,kintaro,miyamoto_musashi,minamoto_yoshitsune').split(',');
    const yi = heroById.get('yi_sunsin');
    const kor = teamOf('kor');
    for (let i = 0; i < list.length; i++) {
      const src = heroById.get(list[i]);
      const spec = W8.heroes[list[i]];
      const x = (i - (list.length - 1) / 2) * 1.35;
      const a = await buildHero(yi, kor, spec, { real: true, weaponId: src.id });
      a.position.set(x, 0, -1.6); a.rotation.y = Math.PI + 0.45;
      if (Q.get('pose') === '1') pose(a);
      scene.add(a);
      const b = await buildHero({ ...src, height: 1.8 }, teamOf(src.team), spec, { real: false });
      b.position.set(x + 0.4, 0, 1.4); b.rotation.y = Math.PI + 0.45;
      if (Q.get('pose') === '1') pose(b);
      scene.add(b);
      labels.push([src.name + ' ' + (spec.kind || '-') + '/' + (spec.slot || '-'), new THREE.Vector3(x + 0.4, 0, 2.4)]);
    }
    caption = '윗줄: 이순신 GLB(실제 Meshy 24뼈) 에 각 영웅의 무기 · 아랫줄: 같은 무기를 대역 인형에. 뒤에서 비스듬히' + (Q.get('pose') === '1' ? ' · 척추 굽힘' : '');
    camera.fov = 34; target.set(0, 1.0, 0);
    const dist = +(Q.get('dist') || 13);
    camera.position.set(Math.sin(0.2) * dist, 4.2, Math.cos(0.2) * dist);
  }

  if (MODE === 'team') {
    const p = cv.pitch * Math.PI / 180, y = cv.yaw * Math.PI / 180;
    camera.position.set(target.x + Math.sin(y) * Math.cos(p) * cv.dist, target.y + Math.sin(p) * cv.dist, target.z + Math.cos(y) * Math.cos(p) * cv.dist);
  }
  camera.lookAt(target);
  camera.updateMatrixWorld(true);
  scene.updateMatrixWorld(true);
  renderer.render(scene, camera);
  for (const [t, pos] of labels) label(t, pos, camera);
  document.getElementById('cap').textContent = caption + (info.warnings.length ? '\n경고: ' + info.warnings.join(' / ') : '');
  window.__proofReady = true;
}

main().catch((e) => { warn(e.stack || e.message); document.getElementById('cap').textContent = '오류: ' + e.message; window.__proofReady = true; });
