// tools/simtest/summon_test.mjs — 소환물 모델(거북선 · 대포 · 군마와 연출표를 따르는 11종)과 말 타기의 약속 (ARCHITECTURE 20.19). 브라우저 없이 돈다.
// 진짜 GLB 의 노드 · 재질 이름으로 원본을 짓고 EntViews 를 돌린다. 그림은 그리지 않는다.
// node tools/simtest/summon_test.mjs [herokick 폴더] [GLB 폴더]
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
import { registerHooks } from 'node:module';
const root = process.argv[2] || path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..'), props = process.argv[3] || path.join(root, 'assets/props'); const V = pathToFileURL(path.join(path.resolve(root), 'vendor/three') + '/').href;
registerHooks({ resolve(x, c, next) { return next(x === 'three' ? V + 'three.module.js' : x.startsWith('three/addons/') ? V + x.slice(6) : x, c); } });
 const imp = (p) => import(pathToFileURL(path.join(path.resolve(root), 'src', p)).href);
globalThis.self = globalThis; const THREE = await imp('gfx/three.js'); const { EntViews } = await imp('gfx/fx/ents.js'); const { HORSE_COAT } = await imp('gfx/fx/summonrig.js');
function load(id) { const b = fs.readFileSync(path.join(props, id + '.glb')); const n = b.readUInt32LE(12); const j = JSON.parse(b.subarray(20, 20 + n)); const mats = j.materials.map((m) => { const q = new THREE.MeshStandardMaterial(); q.name = m.name; return q; });
  const mk = (i) => { const d = j.nodes[i]; let o; if (d.mesh !== undefined) { const P = j.meshes[d.mesh].primitives; const one = (p) => { const A = j.accessors[p.attributes.POSITION]; const s = [0, 1, 2].map((k) => Math.max(.01, A.max[k] - A.min[k])); const g = new THREE.BoxGeometry(...s); g.translate(...[0, 1, 2].map((k) => (A.max[k] + A.min[k]) / 2)); return new THREE.Mesh(g, mats[p.material]); }; if (P.length === 1) o = one(P[0]); else { o = new THREE.Group(); P.forEach((p) => o.add(one(p))); } } else o = new THREE.Group(); o.name = d.name; if (d.translation) o.position.set(...d.translation); (d.children || []).forEach((c) => o.add(mk(c))); return o; };
  const g = new THREE.Group(); j.scenes[0].nodes.forEach((i) => g.add(mk(i))); return g; }
const E = new EntViews(); E.templates = new Map(['turtle_ship', 'grand_cannon', 'war_horse'].map((k) => [k, load(k)]));
let bad = 0; const ok = (n, c, d = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + '  ' + d); if (!c) bad++; };
let id = 1; const ent = (type, summon, specialId, o = {}) => ({ id: id++, type, owner: 3, team: 0, specialId, element: 'water', summon, x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, yaw: Math.PI / 2, sx: 1, sy: 1, sz: 1, life: 0, data: {}, ...o });
const m = { ents: [], teams: [{ colors: { primary: '#123456' } }, { colors: { primary: '#ffffff' } }], players: [] }; const run = (sec, fn) => { for (let i = 0; i < Math.round(sec * 60); i++) { if (fn) fn(); E.sync(m, 1); E.tick(1 / 60); } };
const view = (e) => E.views.get(e.id); const node = (v, n) => { let r; v.obj.traverse((o) => { if (o.name === n && !r) r = o; }); return r; }; const mat = (v, n) => v.mats.find((q) => q.name === n);
{ const p = ent('summonProp', 'turtle_ship', 'turtle_ship_charge'); m.ents = [p]; run(.6); const v = view(p); ok('거북선 재질 = 이 배만의 것', v.mats.length === 3 && !!mat(v, 'glow'), v.mats.map((q) => q.name).join()); ok('물보라: 불투명도 0.45 · 꼭짓점 투명도', mat(v, 'foam').opacity === .45 && mat(v, 'foam').vertexColors === true); const a = node(v, 'oar_l1').rotation.y; run(.2); ok('노가 움직임', Math.abs(node(v, 'oar_l1').rotation.y - a) > .05);
  const s = ent('sweeper', 'turtle_ship', 'turtle_ship_charge', { data: { vx: 24, vz: 0 } }); m.ents = [s]; E.sync(m, 1); ok('돌격하면 배는 한 척', E.count === 1 && !view(p)); ok('돌격은 바로 act · 온 크기', view(s).stage === 'act' && Math.abs(view(s).obj.scale.x - 1) < .1, view(s).stage + ' ' + view(s).obj.scale.x.toFixed(2)); let top = 0; run(.5, () => { s.px = s.x; s.x += 24 / 60; }); top = view(s).spd; ok('빠르기를 읽음', Math.abs(top - 24) < 1, top.toFixed(1)); m.ents = []; run(.45); ok('퇴장 뒤 치움', E.count === 0); }
{ const p = ent('summonProp', 'grand_cannon', 'emperors_battery'); m.ents = [p]; run(.6); const v = view(p), rest = node(v, 'barrel').position.z; const s = ent('sweeper', 'grand_cannon', 'emperors_battery', { data: { vx: 24, vz: 0 } }); m.ents = [s]; E.sync(m, 1); ok('대포는 남아서 쏜다', E.count === 2 && v.stage === 'fire', v.stage); ok('날아가는 것은 포격 빛 (대포 모델이 아님)', view(s).kind === 'sweeper'); let back = 0, bx = v.obj.position.x; const mv = () => { s.px = s.x; s.x += .4; back = Math.min(back, node(v, 'barrel').position.z - rest); }; run(.3, mv); ok('포신이 뒤로', back < -.3, back.toFixed(2) + ' m'); ok('대포 몸은 제자리', v.obj.position.x === bx); run(.5, mv); ok('0.85초 동안 퇴장하지 않음', v.stage === 'fire'); run(.15, mv); ok('그 뒤 퇴장', v.stage === 'leave'); m.ents = []; run(.6); ok('치움', E.count === 0); }
{ const p = ent('mount', 'war_horse', 'gaemamusa_sally', { data: { rider: 3 } }); m.ents = [p]; run(.6, () => { p.px = p.x; p.x += 12 / 60; }); const v = view(p); ok('말: 마갑 천 = 팀 색, 털 = 개마무사', '#' + mat(v, 'team').color.getHexString() === '#123456' && '#' + mat(v, 'coat').color.getHexString() === HORSE_COAT.gaemamusa_sally.toLowerCase(), '#' + mat(v, 'coat').color.getHexString()); let lo = 9, hi = -9; run(.6, () => { p.px = p.x; p.x += .2; const r = node(v, 'leg_fl').rotation.x; lo = Math.min(lo, r); hi = Math.max(hi, r); }); ok('달릴 때 다리가 크게', hi - lo > 1, ((hi - lo) * 57.3).toFixed(0) + '도'); E.onSummon({ ent: p.id, stage: 'act' }); run(.12, () => { p.px = p.x; p.x += .2; }); ok('말은 튀어 나가지 않음 (늘 0.15 m 앞)', Math.abs(v.obj.position.x - p.x - .15) < .01 && v.obj.scale.x === 1, (v.obj.position.x - p.x).toFixed(2) + ' m');
  const q = ent('mount', 'war_horse', 'thousand_li_ride', { team: 1 }); m.ents = [p, q]; run(.1); ok('두 말의 색이 섞이지 않음', mat(view(q), 'coat') !== mat(v, 'coat') && mat(view(q), 'coat').color.getHexString() === 'a8402a'); m.ents = []; run(.6); }
{ E.templates = new Map(); const p = ent('summonProp', 'grand_cannon', 'emperors_battery'); m.ents = [p]; run(.6); const s = ent('sweeper', 'grand_cannon', 'emperors_battery'); m.ents = [s]; E.sync(m, 1); ok('모델이 없으면 도형 대역이 날아감', view(s).kind === 'summon' && E.count === 1); E.clear(); }
{ const R = await imp('gfx/ride.js'), { SHIP_BACK } = await imp('gfx/camera/shots.js'), W = 16, u = {}, d = {}, i = {};
  R.rideUp(0, W, u); ok('올라타기: 땅에서 시작', u.lift === 0 && u.w === 0); R.rideUp(W, W, u); ok('올라타기: 준비가 끝나면 안장 위', Math.abs(u.lift - 1) < 1e-9 && u.w === 1, u.lift.toFixed(4));
  R.rideDown(0, d); ok('내리기: 안장에서 시작', d.lift === 1 && d.hop === 0); R.rideDown(R.RIDE.off, d); ok('내리기: off 틱에 땅', d.lift === 0 && d.w === 0 && Math.abs(d.hop) < 1e-9);
  let big = 0, last = 0; for (let s = 0; s <= W; s++) { R.rideUp(s, W, u); big = Math.max(big, Math.abs(u.lift - last)); last = u.lift; } ok('올라타는 동안 순간 이동이 없음 (한 틱에 앉는 높이의 3할 밑 — 뛰는 빠르기)', big < 0.3, big.toFixed(3));
  R.rideIn(W, W, i); ok('달려온 말이 선수 밑에 든다', i.back === 0 && Math.abs(i.side) < 1e-6 && i.k === 1);
  ok('걸음의 위상 0 = 앉는 틱, 보폭 = 달린 거리', R.rideGait(W, W) === 0 && Math.abs(R.rideGait(W + 60, W) * R.RIDE.stride - R.RIDE.speed) < 1e-9);
  const g = load('turtle_ship'); const box = new THREE.Box3().setFromObject(g); ok('거북선의 용머리가 sim 의 뱃머리(+2 m)를 앞지르지 않음', box.max.z - SHIP_BACK <= 2, (box.max.z - SHIP_BACK).toFixed(2) + ' m'); }
// 연출표(summonstage.js)를 따르는 소환물 11종: 모델의 크기와 재질 수, 움직이는 조각의 이름, 나타나고 떠나는 자리가 튀지 않는지
{ const { STAGE } = await imp('gfx/fx/summonstage.js'), { skinTemplate } = await imp('gfx/fx/summonskin.js'), roster = JSON.parse(fs.readFileSync(path.join(root, 'src/data/roster.json'), 'utf8'));
  const info = (id) => { const b = fs.readFileSync(path.join(props, id + '.glb')), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))); let tris = 0; for (const q of j.meshes) for (const r of q.primitives) tris += j.accessors[r.indices ?? r.attributes.POSITION].count / 3; return { kb: b.length / 1024, tris, tex: (j.textures || []).length }; };
  let sum = 0; const ids = Object.keys(STAGE); ok('연출표의 소환물 11종', ids.length === 11, ids.join());
  const HOW = { great_wall: ['saveWall'], great_pyramid: ['summonProp'], war_chariot: ['summonProp', 'mount'], ornithopter: ['mount'], gordian_knot: ['summonProp'], ramesses_colossus: ['summonProp'], trojan_horse: ['summonProp'] };
  E.templates = new Map(ids.map((k) => { const g = load(k); skinTemplate(k, g); return [k, g]; }));
  const fin = (o) => [o.position, o.rotation, o.scale].every((q) => [q.x, q.y, q.z].every(Number.isFinite)), at = (v) => { const p = new THREE.Vector3(); v.obj.updateWorldMatrix(true, true); let b = null; for (const n of ['sword', 'eagle', 'body', 'blade', 'root']) if (!b) b = node(v, n); (b || v.obj).getWorldPosition(p); return p; };
  for (const id of ids) {
    const q = info(id), sp = roster.summons.find((x) => x.id === id).usedBy[0]; sum += q.kb;
    ok(id + ': 삼각형 8천 이하, 그림 한 장, 180 KB 이하', q.tris <= 8000 && q.tex === 1 && q.kb <= 180, `${Math.round(q.tris)} · ${q.kb.toFixed(0)} KB`);
    for (const type of HOW[id] || ['summonProp']) {
      m.ents = []; run(3); let good = true, step = 0, last = null;
      const e = ent(type, id, sp, type === 'mount' ? { data: { rider: 3 } } : {}); m.ents = [e];
      run(0.75, () => { const v = view(e); if (!v) return; if (!fin(v.obj)) good = false; });
      const v = view(e), skins = []; v.obj.traverse((o) => { if (o.isMesh) skins.push(o); });
      ok(`${id} ${type}: 재질마다 한 번에 그린다 (3번 이하), 자리는 늘 유한한 수`, good && fin(v.obj) && skins.length <= 3, `${skins.length}번`);
      if (!HOW[id]) {                                                      // 날아가는 것: 서 있던 자리에서 이어서 떠난다
        last = at(v); const w = ent('sweeper', id, sp, { data: { vx: 24, vz: 0 } }); m.ents = [w]; E.sync(m, 1); step = at(view(w)).distanceTo(last); m.ents = [w];
        ok(`${id}: 나아가기 시작할 때 자리가 튀지 않음 (1.5 m 안)`, step < 1.5, step.toFixed(2) + ' m'); run(0.4, () => { w.px = w.x; w.x += 0.4; if (!fin(view(w).obj)) good = false; }); ok(`${id}: 나아가는 동안 자리는 늘 유한한 수`, good);
      }
      m.ents = []; run(2.5); ok(`${id} ${type}: 떠난 뒤 남는 것이 없음`, E.count === 0, String(E.count));
    } }
  ok('새 소환물 11종의 크기 합 1.35 MB 이하', sum <= 1382, (sum / 1024).toFixed(2) + ' MB');
  E.templates = new Map(); const e = ent('summonProp', 'oar_sword', 'ganryu_cleave'); m.ents = [e]; run(0.3); ok('모델을 받지 못하면 도형 대역이 선다', !!view(e) && !view(e).rig && view(e).inner.children.length > 1, `${view(e).inner.children.length}조각`); m.ents = []; run(2); }
// 미리 짜기: 경기 첫 프레임에만 땅속에 그리고 치운다. 낮은 화질도 모두 짠다 (전에는 연출표의 소환물만이라 거북선 · 군마가 나올 때마다 셰이더를 짰다). 속이 빈 피라미드에 카메라가 들면 그리지 않는다
{ const seg = () => {}, fx = { _cam: new THREE.Vector3(0, 3, -20), streak: { segment: seg }, rings: { ring: seg }, glow: {}, dust: {}, dustHex: '#C8B48A', spawn: seg, defense: null, ctx: { camera: null } };
  for (const [name, size, want] of [['낮은 화질', 512, ['great_pyramid', 'turtle_ship']], ['높은 화질', 2048, ['great_pyramid', 'turtle_ship']]]) {
    const V = new EntViews(); V.templates = new Map(['great_pyramid', 'turtle_ship'].map((k) => [k, load(k)])); let n = 0;
    V.warm({ renderer: { initTexture() {} }, precompile() { n++; } }, { textureMaxSize: size, shadows: size > 512 });
    const deep = V.warmed.every((o) => o.obj.parent === V.group && o.obj.position.y < -20), k0 = V.group.children.length; V.draw(fx, m, 1, 0); const k1 = V.group.children.length; V.draw(fx, m, 1, 0.02);
    ok(`미리 짜기 (${name}): 땅속에 한 프레임만`, n === want.length && deep && k0 === n && k1 === n && V.group.children.length === 0, `${n}가지 · ${k0} → ${k1} → ${V.group.children.length}`); }
  E.templates = new Map([['great_pyramid', load('great_pyramid')]]); const e = ent('summonProp', 'great_pyramid', 'eternal_pyramid'); m.ents = [e]; run(0.8); const v = view(e), see = (x, y, z) => { fx._cam.set(x, y, z); for (let i = 0; i < 60; i++) { E.tick(1 / 60); E.draw(fx, m, 1, 10); } return v.obj.visible; };
  v.cues.length = 0; v.puffT = 99; const out = see(0, 2, -9), inside = see(0, 1.2, 0), again = see(0, 2, -9); ok('피라미드: 밖에서는 보이고 카메라가 속에 들면 비킨다', out && !inside && again, [out, inside, again].join()); m.ents = []; run(2); E.templates = new Map(); }
// 그리기까지 도는 한살이: 나타나고 · 나아가고 · 떠나는 동안 draw() 가 멈추지 않고, 휘두른 날의 빛줄기가 각지지 않는다 (한 조각 0.8 m 밑)
{ const { STAGE } = await imp('gfx/fx/summonstage.js'), { skinTemplate } = await imp('gfx/fx/summonskin.js'), roster = JSON.parse(fs.readFileSync(path.join(root, 'src/data/roster.json'), 'utf8'));
  const none = () => {}, pool = () => ({ brush: { color: none }, emit: none, segment: none, ring: none }), fx = { _cam: new THREE.Vector3(0, 3, -20), streak: pool(), rings: pool(), glow: pool(), dust: pool(), dustHex: '#C8B48A', decals: { addCrack: none }, shake: none, defense: null, ctx: { camera: null }, n: (q) => Math.max(1, Math.round(q)), opts: () => ({ dx: 0, dy: 0, dz: 0, scale: 1, world: false }) };
  m.ball = { x: 6, y: 1, z: 0, hidden: false }; let now = 100;
  for (const id of Object.keys(STAGE)) {
    const g = load(id), sp = roster.summons.find((x) => x.id === id).usedBy[0], type = id === 'great_wall' ? 'saveWall' : id === 'ornithopter' ? 'mount' : 'summonProp'; skinTemplate(id, g); E.templates = new Map([[id, g]]);
    let long = 0, n = 0, err = ''; const go = (sec) => run(sec, () => { now += 1 / 60; for (const v of E.views.values()) if (v.tq) fx.streak.segment = (x, y, z, X, Y, Z) => { n++; long = Math.max(long, Math.hypot(X - x, Y - y, Z - z)); }; try { E.draw(fx, m, 1, now); } catch (q) { err = err || q.message; } fx.streak.segment = none; });
    const e = ent(type, id, sp, type === 'mount' ? { data: { rider: 3 } } : {}); m.ents = [e]; go(0.7);
    if (type === 'summonProp' && id !== 'great_pyramid' && id !== 'war_chariot' && id !== 'trojan_horse') { const w = ent('sweeper', id, sp, { data: { vx: 24, vz: 0 } }); m.ents = [w]; for (let i = 0; i < 24; i++) { go(1 / 60); w.t = i + 1; w.px = w.x; w.x += 0.4; } }
    m.ents = []; go(2.5);
    const arc = id === 'oar_sword' || id === 'dragon_blade'; ok(`${id}: 그리기까지 한살이${arc ? ', 날의 빛줄기 한 조각 0.8 m 밑' : ''}`, !err && E.count === 0 && (!arc || (n > 40 && long < 0.8)), err || (arc ? `${n}조각 · ${long.toFixed(2)} m` : ''));
  }
  delete m.ball; E.templates = new Map(); }
console.log(bad ? `실패 ${bad}` : '모두 통과'); process.exit(bad ? 1 : 0);
