// tools/motion_probe_page.js — motion_probe.mjs 가 경기 화면 안에 심는 쪽: 틱마다 자세를 적고, 재고, 고른 틱만 다시 그린다. 담당 tools.
// 경기는 진짜 길(장면의 loop.stepOnce)로 돌린다. sim 과 src 는 고치지 않는다. 각본은 sim.debugScenario 와 단추 입력만 쓴다.
// 잰 값의 자: 몸의 정규 축 (x 왼쪽, y 위, z 앞), 도와 m. 관절의 0 은 뼈대가 곧게 선 때이고, 모델의 쉬는 자세(무릎 20° 굽음 등)는 빼 둔다.

export function pageProbe() {
  const DEG = 180 / Math.PI, PI = Math.PI;
  const wrap = (a) => a - 2 * PI * Math.floor((a + PI) / (2 * PI));
  const wd = (a) => wrap(a) * DEG;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a) => Math.hypot(a[0], a[1], a[2]);
  const nor = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mixv = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const qinv = (a) => [-a[0], -a[1], -a[2], a[3]], qa = (q) => [q.x, q.y, q.z, q.w];
  const qrot = (q, v) => { const t = cross(q, v), u = [2 * t[0], 2 * t[1], 2 * t[2]], w = cross(q, u); return [v[0] + q[3] * u[0] + w[0], v[1] + q[3] * u[1] + w[1], v[2] + q[3] * u[2] + w[2]]; };
  const twY = (q) => wd(2 * Math.atan2(q[1], q[3]));
  const MP = (window.__MP = {});

  // ───────────────────────── 준비 ─────────────────────────

  const NEUTRAL = { mx: 0, mz: 0, a: false, b: false, c: false, s: false, ult: false, sprint: false, switch: false, lob: false, through: false, mod1: false, mod2: false, shotMod: null };
  MP.setup = async function setup() {
    const hk = window.__hk, ctx = hk.ctx;
    ctx.loop.stop(); ctx.loop.setPaused(true);
    if (ctx.settings) ctx.settings.stickFrame = 'world';
    MP.hk = hk; MP.ctx = ctx; MP.sim = await import('/src/sim/index.js');
    MP.cmd = { ...NEUTRAL };
    ctx.input.sample = () => MP.cmd;
    MP.stage = hk.stage; MP.draw = MP.stage.render.bind(MP.stage);
    MP.stage.render = () => {};                      // 틱마다는 그리지 않는다 (자세 · 카메라 · 공은 진짜 길 그대로 흐른다)
    if (ctx.chars) ctx.chars.all = true;              // 화면 밖의 선수도 마무리까지 다 셈하게 (chars.js 의 _outside)
    MP.radius = 0.11;
    try { MP.radius = (await import('/src/data/index.js')).BALANCE.ball.radius; } catch { /* 그대로 */ }
    MP.rests = new WeakMap(); MP.geos = new WeakMap();
    MP.hide = MP.stage.scene.children.map((c) => c.name + ':' + c.type + ':' + c.children.length);
    const m = hk.match;
    return { tick: m.tick, phase: m.phase, scene: MP.hide, actors: ctx.chars.actors.map((a, i) => ({ id: i, who: a.heroId, h: a.height, build: a.def && a.def.build, generic: !!a.generic })), dir: m.teams.map((t) => t.dir) };
  };
  const M = () => MP.hk.match, A = (i) => MP.ctx.chars.actors[i];
  MP.step = function step(n = 1) { MP.ctx.loop.stepOnce(n); const m = M(); return m ? m.events : []; };
  MP.hash = () => MP.hk.hash();
  const scn = (sc) => MP.sim.debugScenario(M(), sc);
  const place = (id, x, z, yaw) => scn({ type: 'place', player: id, x, z, yaw });
  const setCmd = (c) => { Object.assign(MP.cmd, NEUTRAL, c || null); };

  // ───────────────────────── 뼈대의 쉬는 자세와 겉면의 자리 ─────────────────────────

  /** 쉬는 자세의 방향들 */
  function restOf(a) {
    let R = MP.rests.get(a); if (R) return R;
    const B = a.rig.bones, at = (k) => { const p = B[k].pos; return [p.x, p.y, p.z]; };
    R = { B, W: {}, P: {}, Wi: {}, at: {}, sc: a.root.scale.y || 1 };
    for (const k of Object.keys(B)) { R.W[k] = qa(B[k].W); R.P[k] = qa(B[k].P); R.Wi[k] = qinv(R.W[k]); R.at[k] = at(k); }
    for (const s of ['L', 'R']) {
      R['thigh' + s] = nor(sub(at('leg' + s), at('upleg' + s))); R['shank' + s] = nor(sub(at('foot' + s), at('leg' + s)));
      R['upper' + s] = nor(sub(at('forearm' + s), at('arm' + s))); R['fore' + s] = nor(sub(at('hand' + s), at('forearm' + s)));
      R['kneeAx' + s] = nor(cross(R['thigh' + s], R['shank' + s])); R['elbowAx' + s] = nor(cross(R['upper' + s], R['fore' + s]));
      const f = sub(at('toe' + s), at('foot' + s)); R['foot' + s] = nor([f[0], 0, f[2]]);
      R['ankle0' + s] = Math.acos(clamp(dot(R['shank' + s], R['foot' + s]), -1, 1)) * DEG;
      R['lenShank' + s] = len(sub(at('foot' + s), at('leg' + s)));
    }
    MP.rests.set(a, R); return R;
  }
  /** 스킨: 꼭짓점마다 뼈 · 무게, 그리고 겉면의 자리 이름 */
  function geoOf(a) {
    const g = a.skinned.geometry; let G = MP.geos.get(a.skinned); if (G && G.g === g) return G;
    const R = restOf(a), keyOf = new Array(a.skinned.skeleton.bones.length).fill('');
    for (const [k, o] of Object.entries(R.B)) keyOf[a.skinned.skeleton.bones.indexOf(o.bone)] = k;
    // 이름이 없는 뼈(손가락)는 부모의 이름
    a.skinned.skeleton.bones.forEach((b, i) => { let o = b, n = i; while (!keyOf[i] && o.parent && o.parent.isBone) { o = o.parent; n = a.skinned.skeleton.bones.indexOf(o); if (keyOf[n]) keyOf[i] = keyOf[n]; } });
    const P = g.attributes.position, N = g.attributes.normal, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, n = P.count;
    const reg = {}, put = (k, i) => { (reg[k] = reg[k] || []).push(i); };
    const bm = a.skinned.bindMatrix.elements, V = new Float32Array(n * 3), NN = new Float32Array(n * 3), dom = new Array(n);
    let hy0 = 9, hy1 = -9;
    for (let i = 0; i < n; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), u = N.getX(i), v = N.getY(i), w = N.getZ(i);
      V[3 * i] = bm[0] * x + bm[4] * y + bm[8] * z + bm[12]; V[3 * i + 1] = bm[1] * x + bm[5] * y + bm[9] * z + bm[13]; V[3 * i + 2] = bm[2] * x + bm[6] * y + bm[10] * z + bm[14];
      const nn = nor([bm[0] * u + bm[4] * v + bm[8] * w, bm[1] * u + bm[5] * v + bm[9] * w, bm[2] * u + bm[6] * v + bm[10] * w]); NN.set(nn, 3 * i);
      let bi = 0, bw = -1; for (let j = 0; j < 4; j++) { const ww = SW.getComponent(i, j); if (ww > bw) { bw = ww; bi = SI.getComponent(i, j); } }
      dom[i] = keyOf[bi]; if (dom[i] === 'head') { hy0 = Math.min(hy0, V[3 * i + 1]); hy1 = Math.max(hy1, V[3 * i + 1]); }
    }
    const headH = Math.min(0.30, hy1 - R.at.head[1] + 0.0), hB = R.at.head[1];      // 머리 뼈에서 정수리까지 (모자는 30 cm 에서 자른다)
    for (let i = 0; i < n; i++) {
      const k = dom[i], x = V[3 * i], y = V[3 * i + 1], z = V[3 * i + 2], nx = NN[3 * i], ny = NN[3 * i + 1], nz = NN[3 * i + 2], s = k.slice(-1);
      if (/^(foot|toe)[LR]$/.test(k)) {
        const f = R['foot' + s], c = R.at['foot' + s], t = R.at['toe' + s], L = Math.hypot(t[0] - c[0], t[2] - c[2]), u = ((x - c[0]) * f[0] + (z - c[2]) * f[2]) / L, med = [s === 'L' ? -f[2] : f[2], 0, s === 'L' ? f[0] : -f[0]];
        const m = nx * med[0] + nz * med[2], fr = nx * f[0] + nz * f[2];
        const r = ny < -0.6 ? 'sole' : u < -0.35 && fr < -0.4 ? 'heel' : u > 1.35 && fr > 0.45 ? 'toecap' : m > 0.62 ? 'inside' : m < -0.62 ? 'outside' : u > -0.2 && (ny > 0.25 || fr > 0.3) ? 'instep' : 'ankle';
        put(r + s, i);
        if (y < 0.03) put('ground' + s, i);
      } else if (/^leg[LR]$/.test(k)) put((nz > 0.2 ? 'shin' : 'calf') + s, i);
      else if (/^upleg[LR]$/.test(k)) put((nz > 0.25 ? 'thigh' : 'thighback') + s, i);
      else if (/^hand[LR]$/.test(k)) put('hand' + s, i);
      else if (/^forearm[LR]$/.test(k)) put('forearm' + s, i);
      else if (/^(arm|shoulder)[LR]$/.test(k)) put('arm' + s, i);
      else if (k === 'head' || k === 'neck') {
        const h = (y - hB) / headH;
        put(k === 'neck' || h < 0.02 ? 'neck' : h > 0.9 || ny > 0.8 ? 'headtop' : nz < -0.35 ? 'headback' : nz > 0.35 && h > 0.5 ? 'forehead' : nz > 0.35 ? 'face' : 'headside', i);
      } else if (k === 'spine' || k === 'spine1' || k === 'spine2') put(nz > 0.3 ? 'chest' : nz < -0.3 ? 'back' : 'flank', i);
      else if (k === 'hips') put(nz > 0 ? 'belly' : 'bottom', i);
    }
    // 몸통과 머리의 옆모습: 높이 4 cm 마다 [가장 옆 x, 앞 z, 뒤 z]
    const slice = {}, cut = (y) => Math.round(y / 0.04);
    for (let i = 0; i < n; i++) if (/^(hips|spine|spine1|spine2|head)$/.test(dom[i])) {
      const y = V[3 * i + 1], x = Math.abs(V[3 * i]), z = V[3 * i + 2]; if (dom[i] === 'head' && y > hB + 0.22) continue;
      const S = (slice[cut(y)] = slice[cut(y)] || { x: 0, z0: 9, z1: -9, k: {} }); S.x = Math.max(S.x, x); S.z0 = Math.min(S.z0, z); S.z1 = Math.max(S.z1, z); S.k[dom[i]] = (S.k[dom[i]] || 0) + 1;
    }
    const topBone = (S) => Object.entries(S.k).sort((p, q) => q[1] - p[1])[0][0];
    for (const c of Object.keys(slice)) slice[c].bone = topBone(slice[c]);
    G = { g, V, NN, SI, SW, reg, slice, cut, sk: a.skinned.skeleton, n, inv: a.skinned.skeleton.boneInverses.map((m) => m.elements) };
    // 땅에 닿는 점: 발마다 낮은 것 24개
    for (const s of ['L', 'R']) { const L = (reg['ground' + s] || reg['sole' + s] || []).slice().sort((p, q) => V[3 * p + 1] - V[3 * q + 1]); const st = Math.max(1, Math.floor(L.length / 24)); G['low' + s] = L.filter((_, i) => i % st === 0).slice(0, 30); }
    MP.geos.set(a.skinned, G); return G;
  }
  const VT = [0, 0, 0];
  /** 꼭짓점 i 의 지금 세계 자리 */
  function skin(G, i, out = VT) {
    const x = G.V[3 * i], y = G.V[3 * i + 1], z = G.V[3 * i + 2]; let X = 0, Y = 0, Z = 0, S = 0;
    for (let j = 0; j < 4; j++) {
      const w = G.SW.getComponent(i, j); if (w <= 0) continue;
      const b = G.SI.getComponent(i, j), v = G.inv[b], m = G.sk.bones[b].matrixWorld.elements;
      const px = v[0] * x + v[4] * y + v[8] * z + v[12], py = v[1] * x + v[5] * y + v[9] * z + v[13], pz = v[2] * x + v[6] * y + v[10] * z + v[14];
      X += w * (m[0] * px + m[4] * py + m[8] * pz + m[12]); Y += w * (m[1] * px + m[5] * py + m[9] * pz + m[13]); Z += w * (m[2] * px + m[6] * py + m[10] * pz + m[14]); S += w;
    }
    out[0] = X / S; out[1] = Y / S; out[2] = Z / S; return out;
  }
  function gapOf(a, name, c) {
    const G = geoOf(a), L = G.reg[name]; let d = 1e9, at = -1;
    if (L) for (const i of L) { const v = skin(G, i), q = Math.hypot(v[0] - c[0], v[1] - c[1], v[2] - c[2]); if (q < d) { d = q; at = i; } }
    return { d: d - MP.radius, i: at };
  }

  // ───────────────────────── 관절 ─────────────────────────

  const JKEYS = ['hips', 'spine', 'spine1', 'spine2', 'neck', 'head', 'armL', 'forearmL', 'handL', 'armR', 'forearmR', 'handR', 'uplegL', 'legL', 'footL', 'uplegR', 'legR', 'footR'];
  const wpos = (a, k) => { const e = a.rig.bones[k].bone.matrixWorld.elements; return [e[12], e[13], e[14]]; };
  function joints(a) {
    const R = restOf(a), D = {}, J = {};
    for (const k of JKEYS) if (R.B[k]) D[k] = qmul(qmul(R.P[k], qa(R.B[k].bone.quaternion)), R.Wi[k]);
    let sp = D.spine || [0, 0, 0, 1]; if (D.spine1) sp = qmul(sp, D.spine1); if (D.spine2) sp = qmul(sp, D.spine2);
    const up = qrot(sp, [0, 1, 0]); J.spineTwist = twY(sp); J.spineBend = Math.atan2(up[2], up[1]) * DEG; J.spineSide = Math.asin(clamp(up[0], -1, 1)) * DEG;
    const nk = D.neck ? qmul(D.neck, D.head) : D.head, hu = qrot(nk, [0, 1, 0]); J.neckTwist = twY(nk); J.neckBend = Math.atan2(hu[2], hu[1]) * DEG; J.neckSide = Math.asin(clamp(hu[0], -1, 1)) * DEG;
    for (const s of ['L', 'R']) {
      const g = s === 'L' ? 1 : -1, t = qrot(D['upleg' + s], R['thigh' + s]), t0 = R['thigh' + s];
      J['hipFlex' + s] = (Math.atan2(t[2], -t[1]) - Math.atan2(t0[2], -t0[1])) * DEG; J['hipAbd' + s] = (Math.asin(clamp(g * t[0], -1, 1)) - Math.asin(g * t0[0])) * DEG;
      const kh = R['kneeAx' + s], k = qrot(D['leg' + s], R['shank' + s]), kb = cross(kh, t0); J['knee' + s] = Math.atan2(dot(k, kb), dot(k, t0)) * DEG; J['kneeSide' + s] = Math.asin(clamp(dot(k, kh), -1, 1)) * DEG;
      const u0 = R['upper' + s], eh = R['elbowAx' + s], f = qrot(D['forearm' + s], R['fore' + s]), eb = cross(eh, u0); J['elbow' + s] = Math.acos(clamp(dot(f, u0), -1, 1)) * DEG;
      J['elbowDir' + s] = J['elbow' + s] > 12 ? Math.atan2(dot(f, eh), dot(f, eb)) * DEG : 0;       // 굽는 쪽이 팔꿈치의 축에서 벗어난 각 (0 = 앞으로 곧게, ±180 = 거꾸로)
      const ft = qrot(D['foot' + s], R['foot' + s]); J['ankle' + s] = Math.acos(clamp(dot(R['shank' + s], ft), -1, 1)) * -DEG + R['ankle0' + s];      // + 발끝을 편다(발등 펴기), − 발끝을 든다
      J['ankleSide' + s] = Math.asin(clamp(dot(ft, kh), -1, 1)) * DEG - Math.asin(clamp(dot(R['foot' + s], kh), -1, 1)) * DEG;
      const w = qrot(D['hand' + s], R['fore' + s]); J['wrist' + s] = Math.acos(clamp(dot(w, R['fore' + s]), -1, 1)) * DEG;
    }
    J.D = D; return J;
  }
  const fwdYaw = (q) => { const f = qrot(q, [0, 0, 1]); return Math.atan2(f[0], f[2]); };

  /** 팔다리가 몸통 · 머리 속에 든 깊이 (m), 두 정강이의 사이 */
  function inside(a) {
    const R = restOf(a), G = geoOf(a), sc = a.root.scale.y || 1, out = []; const inv = {};
    const local = (bone, p) => {      // 세계의 점 → 그 뼈가 쉬는 자세일 때의 모델 자리
      let I = inv[bone]; if (!I) { I = inv[bone] = a.rig.bones[bone].bone.matrixWorld.clone().invert().elements; }
      const v = [I[0] * p[0] + I[4] * p[1] + I[8] * p[2] + I[12], I[1] * p[0] + I[5] * p[1] + I[9] * p[2] + I[13], I[2] * p[0] + I[6] * p[1] + I[10] * p[2] + I[14]];
      const r = qrot(R.W[bone], v), c = R.at[bone]; return [r[0] + c[0], r[1] + c[1], r[2] + c[2]];
    };
    const test = (name, p) => {
      let worst = 0, where = '';
      for (const bone of ['hips', 'spine', 'spine1', 'spine2', 'head']) {
        if (!R.B[bone]) continue; const q = local(bone, p), S = G.slice[G.cut(q[1])]; if (!S || S.bone !== bone) continue;
        const d = Math.min(S.x * 0.92 - Math.abs(q[0]), q[2] - S.z0, S.z1 - q[2]) * sc; if (d > worst) { worst = d; where = bone; }
      }
      if (worst > 0.02) out.push([name, where, +worst.toFixed(3)]);
    };
    for (const s of ['L', 'R']) {
      const e = wpos(a, 'forearm' + s), h = wpos(a, 'hand' + s), k = wpos(a, 'leg' + s), f = wpos(a, 'foot' + s), t = wpos(a, 'toe' + s);
      test('팔뚝' + s, mixv(e, h, 0.35)); test('팔뚝' + s, mixv(e, h, 0.7)); test('손' + s, h); test('손' + s, mixv(e, h, 1.3)); test('무릎' + s, k); test('정강이' + s, mixv(k, f, 0.5)); test('발' + s, f); test('발' + s, t);
    }
    let legs = 9; const kl = wpos(a, 'legL'), fl = wpos(a, 'footL'), kr = wpos(a, 'legR'), fr = wpos(a, 'footR');
    for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) legs = Math.min(legs, len(sub(mixv(kl, fl, i / 6), mixv(kr, fr, j / 6))));
    return { out, legs: legs / sc };
  }
  function lowest(a, s) { const G = geoOf(a); let y = 9; for (const i of G['low' + s]) y = Math.min(y, skin(G, i)[1]); return y; }
  MP.joints = joints; MP.lowest = lowest; MP.soles = (a, s) => { const G = geoOf(a); return G['low' + s].map((i) => skin(G, i).slice()); };      // 온 경기 훑기가 쓴다

  // ───────────────────────── 틱의 기록 ─────────────────────────

  const nodesOf = (o) => { const l = []; o.traverse((c) => l.push(c)); return l; };
  function snapNodes(N) { const o = new Float32Array(N.length * 11); N.forEach((n, i) => { const p = n.position, q = n.quaternion, s = n.scale; o.set([p.x, p.y, p.z, q.x, q.y, q.z, q.w, s.x, s.y, s.z, n.visible ? 1 : 0], i * 11); }); return o; }
  function putNodes(N, o) { N.forEach((n, i) => { const k = i * 11; n.position.set(o[k], o[k + 1], o[k + 2]); n.quaternion.set(o[k + 3], o[k + 4], o[k + 5], o[k + 6]); n.scale.set(o[k + 7], o[k + 8], o[k + 9]); n.visible = o[k + 10] > 0; }); }
  function snapshot() {
    const c = MP.ctx.chars, cam = MP.stage.camera, S = { acts: [], cam: [cam.position.toArray(), cam.quaternion.toArray(), cam.fov] };
    for (const a of c.actors) { const N = nodesOf(a.root); S.acts.push([a, N, snapNodes(N)]); }
    const N = nodesOf(c.ball); S.ball = [N, snapNodes(N)]; return S;
  }
  function restore(S) {
    for (const [a, N, o] of S.acts) { putNodes(N, o); a.root.updateMatrixWorld(true); }
    putNodes(S.ball[0], S.ball[1]); MP.ctx.chars.ball.updateMatrixWorld(true);
  }

  /** 이 틱의 셈. T = 보는 배우 */
  function read(T, prev) {
    const m = M(), p = m.players[T], a = A(T), an = a.animator, r = { tick: m.tick, st: p.state + (p.sub ? ':' + p.sub : ''), s: +p.stateTick.toFixed(1), phase: m.phase, ts: p.ts ?? 1 };
    { const P = MP.ctx.camera && MP.ctx.camera.goalPlan; r.cut = m.phase === 'goal' && !!P && P.far && m.phaseTick >= 104 && m.phaseTick <= 106; }      // 화면을 겹쳐 넘기는 순간: 자세가 바뀌는 것은 편집이지 튐이 아니다
    a.root.updateMatrixWorld(true);
    const J = joints(a), R = restOf(a);
    r.J = J; r.clip = an.cur.name + (an.cur.spec && an.cur.spec.mod ? '+' + an.cur.spec.mod : ''); r.tau = +(an.cur.tau || 0).toFixed(2); r.mode = an.cur.spec && an.cur.spec.mode; r.lift = an.cur.spec ? +(an.cur.spec.lift || 0).toFixed(3) : 0;
    const rq = qa(a.root.quaternion); r.root = a.root.position.toArray(); r.rootYaw = fwdYaw(rq); r.hipYaw = fwdYaw(qmul(rq, J.D.hips));
    let sp = qmul(rq, J.D.hips); for (const k of ['spine', 'spine1', 'spine2']) if (J.D[k]) sp = qmul(sp, J.D[k]); r.chestYaw = fwdYaw(sp);
    r.simYaw = p.yaw; r.sim = [p.x, p.y || 0, p.z]; r.v = [p.vx || 0, p.vz || 0]; r.air = !p.grounded;
    const al = an.align || {}; r.align = Math.hypot(al.x || 0, al.y || 0, al.z || 0);
    const b = MP.ctx.chars.ball.position; r.ball = [b.x, b.y, b.z]; r.simBall = [m.ball.x, m.ball.y, m.ball.z]; r.bv = [m.ball.vx || 0, m.ball.vy || 0, m.ball.vz || 0]; r.wy = m.ball.wy || 0; r.style = m.ball.shot && m.ball.shot.style; r.ballK = MP.ctx.chars.ballView.k || 1; r.ballMode = m.ball.mode + (m.ball.owner === T ? ':me' : '');
    r.P = {}; for (const k of ['hips', 'head', 'handL', 'handR', 'footL', 'footR', 'toeL', 'toeR', 'legL', 'legR', 'forearmL', 'forearmR']) r.P[k] = wpos(a, k);
    r.lowL = lowest(a, 'L'); r.lowR = lowest(a, 'R');
    const I = inside(a); r.in = I.out; r.legs = I.legs;
    // 틱 사이의 회전: ω (도/틱) 와 그 변화 α
    r.om = {}; if (prev) for (const k of JKEYS) if (J.D[k] && prev.J.D[k]) { const d = qmul(J.D[k], qinv(prev.J.D[k])), g = d[3] < 0 ? -1 : 1, l = Math.hypot(d[0], d[1], d[2]), an2 = 2 * Math.atan2(l, g * d[3]) * DEG, q = l > 1e-9 ? an2 * g / l : 0; r.om[k] = [d[0] * q, d[1] * q, d[2] * q]; }
    return r;
  }

  // ───────────────────────── 닿는 순간 ─────────────────────────

  const FOOT = ['instep', 'inside', 'outside', 'toecap', 'sole', 'heel', 'ankle', 'shin', 'calf', 'thigh'];
  const REST = ['forehead', 'headtop', 'face', 'headside', 'headback', 'neck', 'chest', 'belly', 'flank', 'back', 'armL', 'armR', 'handL', 'handR', 'forearmL', 'forearmR'];
  /** 접촉 틱의 자세(이미 놓여 있다)에서 겉면마다 공까지의 사이 */
  function contactOf(a, c, want, foot) {
    const o = { all: {}, near: '', gap: 9, want: want.join('|') }, sides = ['L', 'R'];
    for (const r of FOOT) for (const s of sides) o.all[r + s] = +gapOf(a, r + s, c).d.toFixed(3);
    for (const r of REST) o.all[r] = +gapOf(a, r, c).d.toFixed(3);
    for (const [k, v] of Object.entries(o.all)) if (v < o.gap) { o.gap = v; o.near = k; }
    o.wantGap = 9; for (const w of want) for (const k of o.all[w] !== undefined ? [w] : foot ? [w + foot] : [w + 'L', w + 'R']) if (o.all[k] !== undefined && o.all[k] < o.wantGap) { o.wantGap = o.all[k]; o.wantAt = k; }
    return o;
  }

  MP.contactOf = contactOf;      // tools/motion_real.mjs (진짜 경기 통째로)

  // ───────────────────────── 각본 ─────────────────────────

  const far = (T, keep = []) => {      // 둘레를 비운다: 다른 선수는 멀리 세워 둔다
    const m = M(), d = m.teams[0].dir || 1; scn({ type: 'drive', player: T, off: true });
    for (const q of m.players) {
      if (q.id === T || keep.includes(q.id)) continue;
      if (q.isGK) { scn({ type: 'drive', player: q.id, hold: true }); continue; }
      place(q.id, (q.team === m.players[T].team ? -1 : 1) * d * (m.players[T].team ? -1 : 1) * 17, (q.id % 5 - 2) * 5.5, 0); scn({ type: 'drive', player: q.id, hold: true });
    }
  };
  const goalYaw = (T) => (M().teams[M().players[T].team].dir > 0 ? PI / 2 : -PI / 2);
  const dirOf = (T) => M().teams[M().players[T].team].dir;
  const vec = (y) => [Math.sin(y), Math.cos(y)];
  const stick = (y, k = 1) => ({ mx: Math.sin(y) * k, mz: Math.cos(y) * k });
  const press = (k, at, n, key) => (k >= at && k < at + n ? { [key]: true } : null);
  /** 공을 가지고 (달려가다) 하는 것. th = 몸이 보는 쪽에서 차는 쪽까지의 각(도, 왼쪽 +) */
  const mir = () => MP.mir || 1;      // −1 이면 장면을 좌우로 뒤집는다 (반대 발)
  const withBall = (o) => ({
    setup(T, C) {
      far(T); const m = M(), g = goalYaw(T), d = dirOf(T), y = g + mir() * (o.face || 0) / DEG; C.yaw = y;
      const x = d * (o.x ?? 0), z = mir() * (o.z ?? 2), run = o.run || 0, V = run === 2 ? 6.8 : run ? 5 : 0, back = V * (o.at ?? 34) / 60 * 0.85, v = vec(y);
      place(T, x - v[0] * back, z - v[1] * back, y); scn({ type: 'give', player: T });
      if (o.mate !== undefined) { const u = y + mir() * (o.th || 0) / DEG, w = vec(u), id = m.players.find((q) => q.team === m.players[T].team && !q.isGK && q.id !== T).id; place(id, clamp(x + w[0] * o.mate, -17, 17), clamp(z + w[1] * o.mate, -10, 10), u + PI); scn({ type: 'drive', player: id, hold: true }); C.mate = id; }
      if (o.gkOff) { const gk = m.players.find((q) => q.isGK && q.team !== m.players[T].team).id; scn({ type: 'drive', player: gk, hold: true }); }
    },
    input(k, T, C) {
      const at = o.at ?? 34, y = C.yaw, mv = o.run ? { ...stick(y), sprint: o.run === 2 } : {}; let c = k < at ? mv : null;
      const p = M().players[T], gold = o.hold === 'perfect'; if (gold && p.state === 'charge' && p.stateTick >= p.pf) C.rel = C.rel ?? k;
      const n = gold ? (C.rel === undefined ? 99 : C.rel - at) : o.hold || 4, on = k >= at && k < at + n;
      if (on) { c = { ...(o.key === 'b' && !o.aim ? mv : {}), [o.key]: true, sprint: false }; if (o.th !== undefined && o.key !== 'b') Object.assign(c, stick(y + mir() * o.th / DEG)); if (o.mod) Object.assign(c, o.mod(k - at)); if (o.aim !== undefined) Object.assign(c, stick(goalYaw(T) + mir() * o.aim / DEG)); }
      else if (k >= at + n && k < at + n + 3 && o.th !== undefined && o.key !== 'b') c = stick(y + mir() * o.th / DEG);
      return c;
    },
  });
  /** 날아오는 공. b = 공 {dx, y, dz, vx, vy}, 몸 앞(+dx)에서 온다 */
  const flying = (o) => ({
    setup(T, C) {
      far(T); const g = goalYaw(T) + mir() * (o.face || 0) / DEG, v = vec(g), l = [mir() * Math.cos(g), -mir() * Math.sin(g)], d = dirOf(T), x = d * (o.x ?? -2), z = mir() * (o.z ?? 2); C.yaw = g; C.pressed = -1;
      const run = o.run ? 4.6 : 0, back = run * (o.t || 20) / 60 * 0.8;
      place(T, x - v[0] * back, z - v[1] * back, g); const b = o.b;
      C.ball = { type: 'ball', x: x + v[0] * b.dx + l[0] * (b.dz || 0), y: b.y, z: z + v[1] * b.dx + l[1] * (b.dz || 0), vx: v[0] * b.v + l[0] * (b.vs || 0), vy: b.vy || 0, vz: v[1] * b.v + l[1] * (b.vs || 0) };
      if (o.pass) { const m = M(), id = m.players.find((q) => q.team === m.players[T].team && !q.isGK && q.id !== T).id; place(id, C.ball.x, C.ball.z, g + PI); C.ball.pass = { kind: 'ground', from: id, to: T, tx: x, tz: z, ticks: Math.round(b.dx / Math.abs(b.v || 1) * 66) }; }
      if (!o.run) scn(C.ball);
    },
    input(k, T, C) {
      const m = M(), b = m.ball, mv = o.run ? stick(C.yaw) : null; if (o.run && k === (o.t0 || 14)) scn(C.ball);
      if (k < (o.run ? (o.t0 || 14) + 2 : 2)) return mv;
      if (o.key && C.pressed < 0 && (!o.near || Math.hypot(b.x - m.players[T].x, b.z - m.players[T].z) < o.near) && b.mode === 'free' && b.y < (o.below ?? 9) && (o.down === false || b.vy < 0.5)) C.pressed = k;
      if (C.pressed >= 0 && k < C.pressed + 3) return { ...mv, ...(o.goal === false ? null : o.stick !== undefined ? stick(goalYaw(T) + mir() * o.stick / DEG) : stick(goalYaw(T))), [o.key]: true };
      return o.run ? mv : null;
    },
  });
  /** 상대 하나와 붙기 */
  const versus = (o) => ({
    setup(T, C) {
      const m = M(), O = m.players.find((q) => q.team !== m.players[T].team && !q.isGK).id, g = goalYaw(T), v = vec(g); C.other = O; C.yaw = g; far(T, [O]);
      place(T, -v[0] * (o.d || 1), 2 - v[1] * (o.d || 1), g); place(O, v[0] * 0.0, 2 + v[1] * 0.0, g + (o.oface ?? PI)); scn({ type: 'drive', player: O, hold: true });
      scn({ type: 'give', player: o.ball === false ? m.players.find((q) => q.team !== m.players[T].team && q.isGK).id : O });
    },
    input(k, T, C) { return o.input(k, T, C); },
  });

  const SC = (MP.SC = {});
  const add = (fam, name, desc, o) => { SC[name] = { fam, name, desc, ticks: 90, ev: 'kick', want: ['inside'], face: 'yaw', ...o }; };
  // ── 패스 (공은 안쪽으로 받아 미는 것이 맞다)
  add('pass', 'pass_run', '달리며 짧은 땅 패스 (앞 20°)', withBall({ run: 1, key: 'a', th: 20, mate: 8 }));
  add('pass', 'pass_runR', '달리며 짧은 땅 패스 (앞 −20°)', withBall({ run: 1, key: 'a', th: -20, mate: 8 }));
  add('pass', 'pass_stand', '서서 짧은 땅 패스', withBall({ key: 'a', th: 10, mate: 7, at: 20 }));
  add('pass', 'pass_firm', '달리며 센 패스 (길게 누름)', { ...withBall({ run: 1, key: 'a', th: 12, mate: 12, hold: 17 }), want: ['inside', 'instep'] });
  add('pass', 'pass_through', '달리며 스루', withBall({ run: 1, key: 'through', th: 15, mate: 9, x: -6 }));
  // 원터치는 몸마다 공을 받는 거리가 달라 누를 때를 바꿔 가며 다시 해 본다 (alts)
  const first1 = (near) => flying({ b: { dx: 6, y: 0.11, v: -11 }, pass: 1, key: 'a', near, below: 9, down: false, goal: true, stick: 25, t: 12 }), first2 = (near) => flying({ b: { dx: 6, y: 0.11, v: -11 }, pass: 1, key: 'b', near, down: false, x: 6, t: 12 });
  add('pass', 'pass_first', '굴러오는 공을 원터치 패스', { ...first1(1.7), alts: [2.2, 2.8, 1.4].map(first1) });
  add('turned', 'pass_45', '몸에서 45° 쪽으로 패스', withBall({ key: 'a', th: 45, mate: 7, at: 20 }));
  add('turned', 'pass_75', '몸에서 75° 쪽으로 패스', withBall({ key: 'a', th: 75, mate: 7, at: 20 }));
  add('turned', 'pass_110', '몸에서 110° 쪽으로 패스', withBall({ key: 'a', th: 110, mate: 7, at: 20 }));
  add('turned', 'pass_160', '몸에서 160° 쪽으로 패스', withBall({ key: 'a', th: 160, mate: 7, at: 20 }));
  add('turned', 'pass_run110', '달리며 110° 쪽으로 패스', withBall({ run: 1, key: 'a', th: 110, mate: 7 }));
  add('turned', 'pass_run160', '달리며 160° 뒤로 패스', withBall({ run: 1, key: 'a', th: 160, mate: 7 }));
  add('turned', 'shot_45', '골문이 45° 옆일 때의 슛', { ...withBall({ key: 'b', hold: 18, face: 45, x: 8, z: 0, at: 20 }), want: ['instep'] });
  add('turned', 'shot_80', '골문이 80° 옆일 때의 슛', { ...withBall({ key: 'b', hold: 18, face: 80, x: 9, z: 0, at: 20 }), want: ['instep', 'inside'] });
  add('turned', 'shot_80R', '골문이 −80° 옆일 때의 슛', { ...withBall({ key: 'b', hold: 18, face: -80, x: 9, z: 0, at: 20 }), want: ['instep', 'inside'] });
  add('turned', 'shot_run60', '옆으로 달리며 60° 꺾어 슛', { ...withBall({ run: 1, key: 'b', hold: 18, face: 60, x: 9, z: 0 }), want: ['instep', 'inside'] });
  // ── 긴 공
  add('long', 'lob', '달리며 로빙', { ...withBall({ run: 1, key: 'lob', th: 10, mate: 14, x: -10, hold: 14 }), want: ['instep', 'inside', 'toecap'] });
  add('long', 'cross_L', '왼쪽 옆줄에서 크로스', { ...withBall({ run: 1, key: 'lob', th: 0, x: 13, z: 9.5, hold: 12 }), want: ['instep', 'inside', 'toecap'] });
  add('long', 'cross_R', '오른쪽 옆줄에서 크로스', { ...withBall({ run: 1, key: 'lob', th: 0, x: 13, z: -9.5, hold: 12 }), want: ['instep', 'inside', 'toecap'] });
  add('long', 'clear', '제 진영에서 걷어내기', { ...withBall({ run: 1, key: 'b', hold: 12, face: 118, x: -12 }), want: ['instep', 'toecap'] });
  // ── 슛
  add('shot', 'shot_run', '달리며 보통 슛', { ...withBall({ run: 1, key: 'b', hold: 26, x: 6, z: 1.5 }), want: ['instep'] });
  add('shot', 'shot_sprint', '전력 질주하며 짧게 눌러 슛', { ...withBall({ run: 2, key: 'b', hold: 6, x: 8, z: 1.5 }), want: ['instep'] });
  add('shot', 'shot_stand', '서서 보통 슛', { ...withBall({ key: 'b', hold: 26, x: 6, z: 1.5, at: 20 }), want: ['instep'] });
  add('shot', 'shot_perfect', '금색 칸에서 뗀 슛', { ...withBall({ run: 1, key: 'b', hold: 'perfect', x: 7, z: 1.5 }), want: ['instep'] });
  add('shot', 'shot_first', '굴러오는 공을 원터치 슛', { ...first2(1.7), alts: [2.2, 2.8, 1.4].map(first2), want: ['instep', 'inside'] });
  add('shot', 'curl_L', '왼쪽에서 감아차기', { ...withBall({ run: 1, key: 'b', hold: 24, x: 6, z: 6, mod: (k) => (k === 16 ? { shotMod: 'curl' } : null) }), want: ['inside', 'instep'] });
  add('shot', 'curl_R', '오른쪽에서 감아차기', { ...withBall({ run: 1, key: 'b', hold: 24, x: 6, z: -6, mod: (k) => (k === 16 ? { shotMod: 'curl' } : null) }), want: ['inside', 'instep'] });
  add('shot', 'chip', '칩슛', { ...withBall({ run: 1, key: 'b', hold: 20, x: 9, z: 1, mod: (k) => (k >= 8 && k < 11 ? { a: true } : null) }), want: ['toecap', 'instep'] });
  add('shot', 'knuckle', '무회전 (먼 거리의 금색 칸)', { ...withBall({ run: 1, key: 'b', hold: 'perfect', x: -1, z: 1 }), want: ['instep'] });
  // ── 공중
  const HB = (o) => ({ ...flying(o), face: 'ball', want: ['forehead'], ticks: 110 });
  add('header', 'header_front', '앞에서 오는 공을 서서 헤딩 슛', HB({ b: { dx: 2.6, y: 2.2, v: -7.5, vy: 1.2 }, key: 'b', below: 2.6, x: 10 }));
  add('header', 'header_jump', '높은 공을 뛰어올라 헤딩 슛', HB({ b: { dx: 4.2, y: 2.4, v: -7, vy: 4.2 }, key: 'b', below: 3.2, x: 10 }));
  add('header', 'header_side', '옆에서 온 크로스를 헤딩 슛', HB({ b: { dx: 0.6, y: 2.2, v: 0, dz: 5, vs: -9, vy: 2.6 }, key: 'b', below: 2.9, x: 12, z: 1 }));
  add('header', 'header_pass', '앞에서 오는 공을 헤딩 패스', HB({ b: { dx: 2.8, y: 2.2, v: -7.5, vy: 1.2 }, key: 'a', below: 2.6, x: 0, stick: 30 }));
  add('header', 'header_clear', '제 골문 앞에서 헤딩으로 걷어내기', HB({ b: { dx: 4.2, y: 2.4, v: -7, vy: 4.2 }, key: 'b', below: 3.2, x: -14 }));
  add('volley', 'volley_front', '앞에서 오는 허리 높이 공 발리', { ...HB({ b: { dx: 2.6, y: 1.2, v: -7.5, vy: 0.8 }, key: 'b', below: 1.4, x: 9 }), want: ['instep'] });
  add('volley', 'volley_side', '옆에서 온 공 발리', { ...HB({ b: { dx: 0.7, y: 1.4, v: 0, dz: 4.6, vs: -8, vy: 2 }, key: 'b', below: 1.6, x: 11, z: 1 }), want: ['instep'] });
  add('volley', 'overhead', '골을 등지고 오버헤드킥', { ...HB({ b: { dx: 2.4, y: 2.1, v: -8, vy: 0 }, key: 'b', below: 2.3, x: 10, face: 180, goal: false }), want: ['instep'] });
  // ── 받기
  const TR = (o) => ({ ...flying(o), ev: 'trap', face: 'ball', ticks: 90 });
  add('trap', 'trap_foot', '서서 굴러오는 공 받기', { ...TR({ b: { dx: 6, y: 0.11, v: -11 } }), want: ['inside', 'instep', 'sole'] });
  add('trap', 'trap_thigh', '허벅지 높이의 공 받기', { ...TR({ b: { dx: 3.2, y: 1.15, v: -8, vy: 1.2 } }), want: ['thigh', 'instep', 'inside'] });
  add('trap', 'trap_chest', '가슴 높이의 공 받기', { ...TR({ b: { dx: 4.4, y: 2.3, v: -8.5, vy: 1.6 } }), want: ['chest'] });
  // ── 드리블
  const DB = (o) => ({ ...withBall({ key: 'x', ...o }), ev: 'touch', evN: 3, want: ['instep', 'outside', 'inside'] });
  add('dribble', 'dribble_run', '달리며 드리블', { ...DB({ run: 1, at: 150, x: -4 }), ticks: 130, all: 'touch' });
  add('dribble', 'dribble_sprint', '전력 질주 드리블', { ...DB({ run: 2, at: 130, x: -2 }), ticks: 110, all: 'touch' });
  add('dribble', 'dribble_turn', '드리블하며 90° 꺾기', { ...withBall({ run: 1, at: 40, key: 'x', x: -2 }), input(k, T, C) { return k < 40 ? stick(C.yaw) : k < 100 ? stick(C.yaw + mir() * PI / 2) : null; }, ev: 'at', at: 40, ticks: 90, want: ['inside', 'outside'] });
  add('dribble', 'dribble_back', '드리블하다 180° 돌기', { ...withBall({ run: 1, at: 40, key: 'x', x: 2 }), input(k, T, C) { return k < 40 ? stick(C.yaw) : k < 100 ? stick(C.yaw + PI) : null; }, ev: 'at', at: 40, ticks: 90, want: ['inside', 'sole'] });
  add('dribble', 'spin', '스핀', { ...withBall({ run: 1, at: 34, key: 'c', hold: 3, x: -2 }), ev: 'state', state: 'spin', ticks: 80 });
  // ── 몸싸움
  const VS = (o) => ({ ...versus(o), ev: 'state', want: [] });
  add('duel', 'slide', '슬라이딩 태클', { ...VS({ d: 3.6, input: (k, T, C) => (k < 8 ? stick(C.yaw) : k < 11 ? { ...stick(C.yaw), lob: true } : null) }), state: 'slide', shift: 10, want: ['sole', 'instep'], ticks: 90 });
  add('duel', 'strike1', '타격 1타', { ...VS({ d: 0.95, input: (k) => press(k, 6, 2, 'b') }), state: 'strike', ticks: 60 });
  add('duel', 'strike3', '타격 3연타', { ...VS({ d: 0.95, ball: false, input: (k) => press(k, 6, 2, 'b') || press(k, 18, 2, 'b') || press(k, 31, 2, 'b') }), state: 'strike', nth: 3, ticks: 100 });
  add('duel', 'barge', '달리며 어깨치기', { ...VS({ d: 4.2, input: (k, T, C) => (k < 26 ? { ...stick(C.yaw), sprint: true } : k < 29 ? { ...stick(C.yaw), sprint: true, b: true } : null) }), state: 'barge', shift: 3, ticks: 80 });
  // ── 걸음
  const GT = (input, o = {}) => ({ setup(T, C) { far(T); const g = goalYaw(T), v = vec(g); C.yaw = g; scn({ type: 'give', player: M().players.find((q) => q.isGK && q.team !== M().players[T].team).id }); place(T, -v[0] * (o.back ?? 6), 3, g); }, input, ev: 'at', at: 60, every: 3, want: [], ticks: 110, ...o });
  add('gait', 'idle', '서 있기', GT(() => null, { every: 12, at: 60, ticks: 150 }));
  add('gait', 'walk', '걷기', GT((k, T, C) => stick(C.yaw, 0.35), { back: 3 }));
  add('gait', 'run', '달리기', GT((k, T, C) => stick(C.yaw, 0.85), { back: 8 }));
  add('gait', 'sprint', '전력 질주', GT((k, T, C) => ({ ...stick(C.yaw), sprint: true }), { back: 12, ticks: 100 }));
  add('gait', 'stop', '달리다 서기', GT((k, T, C) => (k < 50 ? { ...stick(C.yaw), sprint: true } : null), { back: 8, at: 50, every: 4 }));
  add('gait', 'cut90', '달리다 90° 꺾기', GT((k, T, C) => stick(C.yaw + (k < 50 ? 0 : mir() * PI / 2)), { back: 8, at: 50, every: 3 }));
  add('gait', 'turn180', '달리다 180° 돌기', GT((k, T, C) => stick(C.yaw + (k < 50 ? 0 : PI)), { back: 8, at: 50, every: 4 }));
  // 골키퍼 · 필살기 · 세리머니 · 옆걸음은 진짜 경기와 아래의 따로 된 길에서

  // 필살기: 시킨 대로 바로. launch 는 공을 때리는 틱(sp 의 release)이 접촉
  // 필살 돌파 · 수비 · 세이브: 0 = 그 선수의 act.stage 가 'active' 가 된 틱 (세이브는 막은 틱)
  MP.skill = (id, name, desc) => { SC[name] = { fam: 'special', skill: true, name, desc, ticks: 420, ev: 'cele', want: [], setup() { scn({ type: 'special', id }); }, input(k, T, C) { const p = M().players[T]; if (C.rel === undefined && p.state === 'special' && p.sub === { sd: 'dribble', sg: 'defense', sv: 'save' }[name.slice(0, 2)] && p.act && (p.act.stage === 'active' || p.act.stage === 'recovery')) C.rel = k; return null; }, stop: (k, C) => C.rel !== undefined && k > C.rel + 40 }; };
  MP.special = (id, name, desc) => { SC[name] = { fam: 'special', name, desc, ticks: 420, ev: 'special', want: /summon/.test(name) ? [] : ['instep', 'inside', 'outside', 'heel', 'sole', 'toecap', 'forehead'], setup() { scn({ type: 'special', id }); }, input() { return null; } }; };

  // 세리머니: 골을 넣은 것으로 하고 고른 것을 시작한다
  // mate = 함께 달려올 다른 동료, must = 이 이름의 클립이 나와야 하는 장면(안기 · 손 마주치기가 정말 나왔는가)
  // by = 넣는 선수 (없으면 찍는 사람), end 'win'|'lose' = 경기가 끝난 뒤의 두 편, at = 골이 된 뒤(끝난 뒤)의 틱
  MP.cele = (name, o) => {
    SC[name] = {
      fam: 'cele', name, desc: o.desc || name, ticks: 560, ev: 'cele', at: o.at ?? 100, every: o.every || 12, want: [], still: true, must: o.must,
      setup(T, C) {
        const m = M(), S = (C.by = o.by ?? T); far(S, o.by === undefined ? [] : [T, o.mate]); const g = goalYaw(S);
        if (o.who) { const an = A(T).animator; C.who = an.view.who; an.view.who = o.who; an.view.memo.wipe(); C.hid = A(T).heroId; A(T).heroId = o.who; }
        if (o.bare) { C.bare = true; MP.ctx.chars.celeOf = () => null; }      // 그 선수가 쓰고 있는 상점의 세리머니를 벗긴다 (버릇 · 영웅의 것을 찍을 때)
        if (o.end) { scn({ type: 'goal', team: o.end === 'win' ? m.players[T].team : 1 - m.players[T].team }); return; }
        place(S, dirOf(S) * 12, 1, g); if (o.by !== undefined) place(T, dirOf(S) * 7, o.tz ?? -3, m.players[T].team === m.players[S].team ? g : g + PI); if (o.mate !== undefined) place(o.mate, dirOf(S) * 6, 3.5, g); scn({ type: 'give', player: S });
      },
      input(k, T, C) {
        const m = M(); if (k === 14 && !o.end) scn({ type: 'shot', player: C.by, charge: 0.8 });
        if (o.end && k === 8) scn({ type: 'phase', phase: 'fulltime' });
        if (C.rel === undefined && k > 9 && m.phase === (o.end ? 'fulltime' : 'goal')) C.rel = k + (o.at ?? 100);
        if (m.phase === 'goal' && o.sadWho && !C.sad) { const p = m.players[T], n = /^defeat(\d)/.exec(p.sub || ''); if (n) { C.sad = true; const an = A(T).animator; an.view.who = o.sadWho(n[1] - 1); an.view.memo.wipe(); } }      // 몇째 아쉬움인지는 sim 이 뽑는다: 그 차례가 고른 몸짓인 이름으로
        if (m.phase === 'goal' && o.id) MP.ctx.chars.pickCele(m.goal && m.goal.scorer, o.id);
        return null;
      },
      stop: (k, C) => C.rel !== undefined && k > C.rel + 9 * (o.every || 12) + 2,
      done(T, C) { if (C.bare) delete MP.ctx.chars.celeOf; if (C.hid) A(T).heroId = C.hid; if (C.who) { const an = A(T).animator; an.view.who = C.who; an.view.memo.wipe(); } },
    };
  };

  MP.list = () => Object.values(SC).map((s) => ({ name: s.name, fam: s.fam, desc: s.desc }));

  // ───────────────────────── 찍기 ─────────────────────────

  /** 각본 하나: name, T, foot (주발로 고를 발) → 틱의 기록과 접촉 */
  MP.film = function film(name, T, o = {}) {
    const S0 = SC[name], sc = S0 && o.alt ? { ...S0, ...S0.alts[o.alt - 1] } : S0; if (!sc) throw new Error('모르는 각본 ' + name);
    let m = M(), guard = 0; setCmd(null);
    if (m.phase === 'play') { scn({ type: 'ball', x: 0, y: 0.11, z: 0 }); MP.step(3); m = M(); }
    while (m.phase !== 'play' && guard++ < 2400) { MP.step(); m = M(); }
    const C = { k: 0 }, p = m.players[T], human = m.teams[p.team].human >= 0 && !p.isGK;
    if (o.foot && p.d && p.d.foot) { C.f0 = { ...p.d.foot }; }
    for (const q of m.players) if (q.state !== 'idle' && q.state !== 'move' && q.state !== 'out') { let g = 0; while (g++ < 260 && m.players.some((r) => !['idle', 'move', 'out', 'gkHold'].includes(r.state))) MP.step(); break; }
    if (human) scn({ type: 'ctrl', player: T });
    sc.setup(T, C); MP.step(2); MP.ctx.chars.resync(M());
    const L = [], ev = [];
    for (let k = 0; k < (o.ticks || sc.ticks); k++) {
      m = M(); if (human) scn({ type: 'ctrl', player: T });
      let c = sc.input(k, T, C);
      setCmd(c); const E = MP.step().map((e) => ({ ...e })); m = M(); if (!m) break; // 경기가 닫히면 (진 뒤의 결과 화면) 거기까지
      L.push({ r: read(T, L.length ? L[L.length - 1].r : null), S: snapshot(), x: MP.ctx.chars.actors.map((a, q) => { const p = m.players[q], c = a.animator.cur; return (p.state + (p.sub ? ':' + p.sub : '')).slice(0, 14) + ' ' + (c.name || '') + ' ' + (+(c.tau || 0)).toFixed(2); }) });
      for (const e of E) ev.push({ k, ...e });
      if (sc.fam === 'special' && !sc.skill && C.rel === undefined && E.some((e) => (e.type === 'special' && e.phase === 'release') || e.type === 'kick')) C.rel = k;
      if (sc.fam === 'special' && !sc.skill && C.rel !== undefined && k > C.rel + 45) break;
      if (sc.stop && sc.stop(k, C)) break;
    }
    setCmd(null); if (sc.done) sc.done(T, C);
    const R = finish(sc, T, L, ev, C, o), nx = (o.alt || 0) + 1; // 장면이 안 되면 다른 때에 눌러 다시
    return !R.ok && S0.alts && nx <= S0.alts.length ? film(name, T, { ...o, alt: nx }) : R;
  };

  /** 진짜 경기의 한 순간: 그 틱의 before 틱 앞에서부터 찍는다. want = 닿아야 하는 자리 */
  MP.filmReal = function filmReal(e, o = {}) {
    const m0 = M(), start = e.tick - (o.before || 40), warm = start - 45;
    if (m0.tick > warm) return { error: '이미 지나감 ' + m0.tick + ' > ' + warm };
    while (M().tick < warm) MP.step(Math.min(200, warm - M().tick));
    MP.ctx.chars.resync(M()); while (M().tick < start) MP.step();
    const L = [], ev = []; let k = 0;
    while (M().tick < e.tick + (o.after || 30)) { const E = MP.step().map((x) => ({ ...x })); L.push({ r: read(e.id, L.length ? L[L.length - 1].r : null), S: snapshot() }); for (const x of E) ev.push({ k, tick: M().tick, ...x }); k++; }
    return finish({ fam: o.fam || 'real', name: o.name || 'real', desc: o.desc || '', ev: o.ev || 'kick', want: o.want || ['inside', 'instep'], state: o.state, shift: o.shift, face: o.face || 'yaw', every: o.every }, e.id, L, ev, { real: e.tick }, o);
  };

  function finish(sc, T, L, ev, C, o) {
    const m = M(), type = sc.ev, mine = ev.filter((e) => (e.type === type) && e.by === T); let kc = -1, e = null;
    if (type === 'at') kc = sc.at;
    else if (type === 'state') { const re = new RegExp('^' + sc.state); let n = 0, prev = ''; for (let i = 0; i < L.length; i++) { const s = L[i].r.st, first = re.test(s) && (!re.test(prev) || L[i].r.s < L[i - 1].r.s); prev = s; if (first && ++n === (sc.nth || 1)) { kc = i + (sc.shift ?? 4) - (L[i].r.s > 0 ? 1 : 0); break; } } }
    else if (type === 'special' || type === 'cele') kc = C.rel ?? -1;
    else if (type === 'kick' && C.real) { e = mine.find((x) => x.tick === C.real) || null; kc = e ? e.k : -1; }
    else if (mine.length) { e = mine[Math.min(mine.length, sc.evN || 1) - 1]; kc = e.k; }
    else if (type === 'save') { e = ev.find((x) => x.type === 'save' && x.gk === T) || null; kc = e ? e.k : -1; }
    if (C.real && kc < 0) { kc = L.findIndex((x) => x.r.tick === C.real); e = ev.find((x) => x.k === kc && x.x !== undefined && ((x.type === 'save' && x.gk === T) || (x.type === 'trap' && x.by === T))) || null; }
    MP.last = { sc, T, L, ev, kc, C };
    const R = { name: sc.name, fam: sc.fam, desc: sc.desc, who: A(T).heroId, h: A(T).height, generic: !!A(T).generic, ok: kc >= 0 && kc < L.length, kc, states: [], n: L.length };
    { let was = ''; L.forEach((x, k) => { if (x.r.st !== was) { was = x.r.st; R.states.push(k + ' ' + was); } }); }
    if (!R.ok) { R.events = ev.filter((x) => x.by === T || x.type === 'goal').map((x) => x.k + ' ' + x.type + ':' + (x.kind || '')).slice(0, 20); return R; }
    if (sc.must) { const clips = [...new Set(L.slice(kc).map((x) => x.r.clip))]; if (!clips.some((c) => c && c.startsWith(sc.must))) { R.ok = false; R.why = sc.must + ' 가 나오지 않음: ' + clips.join(' '); return R; } }
    // 관절은 동작의 틱에서만 본다
    const act = (x) => ['kick', 'aerial', 'slide', 'strike', 'barge', 'gkDive', 'special', 'charge', 'spin', 'dodge', 'gkHold'].includes(x.r.st.split(':')[0]);
    let a0 = Math.max(0, kc - 12), a1 = Math.min(L.length - 1, kc + 20);
    if (type === 'cele') { a0 = Math.max(1, kc - (sc.skill ? 30 : 4)); a1 = L.length - 1; } else if (type === 'at' || type === 'touch') { a0 = Math.max(1, kc - (type === 'at' ? 10 : 30)); a1 = L.length - 1; } else { while (a0 > 0 && act(L[a0 - 1])) a0--; while (a1 < L.length - 1 && act(L[a1 + 1]) && a1 < kc + 60) a1++; }
    R.span = [a0 - kc, a1 - kc];
    R.joints = jointReport(L, a0, a1, kc);
    let start = kc; while (start > 0 && L[start - 1].r.st === L[kc].r.st) start--; R.wind = kc - start + 1;
    if (sc.all === 'touch') R.touches = mine.map((x) => { restore(L[x.k].S); const f = contactOf(A(T), [x.x, 0.11, x.z], ['instep', 'inside', 'outside', 'toecap'], null); let best = 9, bd = 0; for (let d = -5; d <= 5; d++) if (L[x.k + d]) { restore(L[x.k + d].S); const q = contactOf(A(T), [x.x, 0.11, x.z], ['instep', 'inside', 'outside', 'toecap'], null); if (q.wantGap < best) { best = q.wantGap; bd = d; } } return { k: x.k, near: f.near, gap: f.gap, foot: f.wantGap, best, late: bd }; });
    if (e && e.x !== undefined) R.hit = hitReport(sc, T, L, kc, e);
    else if (type === 'special' && sc.want.length && L[kc]) { const b = L[Math.max(0, kc - 1)].r.ball; R.hit = hitReport(sc, T, L, kc, { x: b[0], y: b[1], z: b[2], vx: m.ball.vx, vz: m.ball.vz, vy: m.ball.vy, kind: 'special' }); }
    R.hgt = []; for (let i = Math.max(0, kc - 34); i < Math.min(L.length, kc + 50); i++) { const r = L[i].r; R.hgt.push([i - kc, r.st, r.s, r.clip, r.tau, +r.root[1].toFixed(3), +r.sim[1].toFixed(3), +r.lowL.toFixed(3), +r.lowR.toFixed(3), r.lift]); }      // 틱마다의 높이 (--json 에만)
    if (window.__mpClean) window.__mpClean();
    return R;
  }

  /** 공이 닿는 틱의 숫자 */
  function hitReport(sc, T, L, kc, e) {
    if (/^(vl|ov)_/.test(L[kc].r.clip || '') && sc.want[0] === 'forehead') sc = { ...sc, want: ['instep'] };      // 헤딩 장면에서 sim 이 발리를 골랐다: 발등으로 본다
    const a = A(T), c = [e.x, e.y === undefined ? 0.11 : e.y, e.z], r = L[kc].r, H = { kind: e.kind || e.type, simFoot: e.foot || null, y: +c[1].toFixed(2), speed: e.speed ? +e.speed.toFixed(1) : 0 };
    restore(L[kc].S);
    const all = contactOf(a, c, sc.want, null); H.near = all.near; H.gap = all.gap; H.want = all.want; H.wantAt = all.wantAt; H.wantGap = all.wantGap;
    const hand = /^(hand|forearm)/.test(all.wantAt || ''), side = (all.wantAt || '').slice(-1), foot = hand ? '' : side === 'L' || side === 'R' ? side : /^(fore|head|chest|face|belly)/.test(all.wantAt || '') ? '' : 'R'; H.drawFoot = foot; H.hand = hand;
    const part = (all.wantAt || '').replace(/[LR]$/, ''), body = hand ? 'hand' + side : foot ? 'foot' + foot : /chest|belly/.test(part) ? 'hips' : 'head';
    // 앞뒤 8틱에서 가장 가까운 때
    H.best = 9; H.bestAt = 0; H.track = {}; for (let d = -8; d <= 8; d++) if (L[kc + d]) { restore(L[kc + d].S); let g = 9; for (const w of sc.want) for (const k of foot ? [w + foot] : [w]) if (geoOf(a).reg[k]) g = Math.min(g, gapOf(a, k, c).d); H.track[d] = +g.toFixed(2); if (g < H.best - 0.004) { H.best = +g.toFixed(3); H.bestAt = d; } }
    if (H.bestAt > 0) { let n = 0; while (L[kc + n + 1] && L[kc + n + 1].r.ts < 0.02) n++; H.bestAt = Math.max(1, H.bestAt - n); }      // 히트스톱에 멈춘 틱은 세지 않는다
    // 방향
    const hz = Math.hypot(e.vx || 0, e.vz || 0);
    if (hz > 1) {
      const go = Math.atan2(e.vx, e.vz); H.go = go; H.simAng = Math.round(wd(go - r.simYaw)); H.bodyAng = Math.round(wd(go - r.rootYaw)); H.hipAng = Math.round(wd(go - r.hipYaw)); H.chestAng = Math.round(wd(go - r.chestYaw));
      const q = L[kc - 1], n = L[kc + 1], k = foot ? 'toe' + foot : body; if (q && n) { const v = sub(n.r.P[k], q.r.P[k]), h = Math.hypot(v[0], v[2]); H.swing = +(len(v) * 30).toFixed(1); H.swingAng = h > 0.02 ? Math.round(wd(Math.atan2(v[0], v[2]) - go)) : null; }
      if (e.vy !== undefined) H.rise = Math.round(Math.atan2(e.vy, hz) * DEG);
      const la = L[Math.min(L.length - 1, kc + 16)].r, v0 = L[Math.min(L.length - 1, kc + 1)].r.bv; if (Math.hypot(la.bv[0], la.bv[2]) > 3) H.bend = +wd(Math.atan2(la.bv[0], la.bv[2]) - Math.atan2(v0[0], v0[2])).toFixed(1);      // 16틱 동안 휜 각 (왼쪽 +)
      H.style = r.style || null; H.wy = +r.wy.toFixed(1);
    }
    // 디딤발
    if (foot && c[1] < 1.4) {
      const s = foot === 'L' ? 'R' : 'L', P = r.P['foot' + s], tq = r.P['toe' + s], mid = mixv(P, tq, 0.5), y = hz > 1 ? H.go : r.simYaw, d = sub(c, mid), fw = d[0] * Math.sin(y) + d[2] * Math.cos(y), lt = d[0] * Math.cos(y) - d[2] * Math.sin(y);
      H.plant = { side: +Math.abs(lt).toFixed(2), ahead: +fw.toFixed(2), wrong: (s === 'L' ? lt > 0 : lt < 0) && Math.abs(lt) > 0.05, y: +r['low' + s].toFixed(3), kneeFlex: Math.round(r.J['knee' + s]), yaw: Math.round(wd(Math.atan2(tq[0] - P[0], tq[2] - P[2]) - y)) };
      let slip = 0; { let q = null; for (let i = Math.max(0, kc - 2); i <= Math.min(L.length - 1, kc + 4); i++) { const lo = s === 'L' ? L[i].r.lowL : L[i].r.lowR, f = L[i].r.P['foot' + s]; if (lo < 0.05) { if (q) slip += Math.hypot(f[0] - q[0], f[2] - q[2]); q = [f[0], 0, f[2]]; } else q = null; } }
      H.plant.slip = +slip.toFixed(2);
      H.kickKnee = Math.round(r.J['knee' + foot]); H.kickAnkle = Math.round(r.J['ankle' + foot]); H.kickHip = Math.round(r.J['hipFlex' + foot]);
      let back = 0, kf = 0; for (let i = Math.max(0, kc - 20); i < kc; i++) { back = Math.min(back, L[i].r.J['hipFlex' + foot]); kf = Math.max(kf, L[i].r.J['knee' + foot]); } H.windHip = Math.round(back); H.windKnee = Math.round(kf);
    } else if (!foot && !hand) { let mn = 0; for (let i = Math.max(0, kc - 15); i <= kc; i++) mn = Math.min(mn, L[i].r.J.spineBend + L[i].r.J.neckBend); H.arch = Math.round(mn); H.trunk = Math.round(r.J.spineBend); H.neck = Math.round(r.J.neckBend); const hp = r.P.head; H.headTo = [+(Math.hypot(hp[0] - c[0], hp[2] - c[2])).toFixed(2), +(c[1] - hp[1]).toFixed(2)]; }
    // 화면에 보이는 것: 공은 그 틱의 끝까지 이미 날아가 있고 히트스톱이 그 그림을 붙든다
    { restore(L[kc].S); const b = r.ball, rad = MP.radius * r.ballK; let g = 9; for (const w of sc.want) for (const k of foot ? [w + foot] : [w, w + 'L', w + 'R']) if (geoOf(a).reg[k]) g = Math.min(g, gapOf(a, k, b).d + MP.radius - rad); H.seen = +g.toFixed(2); let n = 0; while (L[kc + n + 1] && L[kc + n + 1].r.ts < 0.02) n++; H.freeze = n; H.ballK = +r.ballK.toFixed(2); }
    H.py = +r.sim[1].toFixed(2); H.nudge = +r.align.toFixed(2); H.rootOff = +Math.hypot(r.root[0] - r.sim[0], r.root[2] - r.sim[2]).toFixed(2); H.air = +(r.root[1]).toFixed(2);
    { const q = L[kc - 1]; H.ballOff = q ? +len(sub(q.r.ball, q.r.simBall)).toFixed(2) : 0; }
    H.lowL = +r.lowL.toFixed(3); H.lowR = +r.lowR.toFixed(3); H.clip = r.clip; H.tau = r.tau;
    return H;
  }

  const LIM = { knee: [-5, 150], elbow: [-5, 150], hipFlex: [-25, 120], hipAbd: [-30, 50], ankle: [-45, 45], wrist: [0, 65], spineTwist: [-50, 50], spineBend: [-40, 80], spineSide: [-40, 40], neckTwist: [-80, 80], neckBend: [-60, 60], neckSide: [-45, 45], kneeSide: [-15, 15] };
  MP.LIM = LIM;
  const LOWS = ['hips', 'head', 'handL', 'handR', 'legL', 'legR', 'forearmL', 'forearmR'];   // 땅에 묻히면 안 되는 관절
  function jointReport(L, a0, a1, kc) {
    const W = {}, note = (k, v, i) => { const o = W[k] || (W[k] = { min: 1e9, max: -1e9 }); if (v < o.min) { o.min = Math.round(v); o.minAt = i - kc; } if (v > o.max) { o.max = Math.round(v); o.maxAt = i - kc; } };
    const over = {}, IN = {}; let pop = 0, popAt = 0, popBone = '', om = 0, omAt = 0, omBone = '', back = 0, under = 0, underAt = 0, sunk = 0.02, sunkAt = 0, sunkBone = '', legs = 9, legsAt = 0, float = 0; const pops = {};
    for (let i = a0; i <= a1; i++) {
      const r = L[i].r, J = r.J;
      for (const k of ['spineTwist', 'spineBend', 'spineSide', 'neckTwist', 'neckBend', 'neckSide']) note(k, J[k], i);
      for (const s of ['L', 'R']) for (const k of ['knee', 'elbow', 'hipFlex', 'hipAbd', 'ankle', 'wrist', 'kneeSide']) note(k, J[k + s], i);
      for (const [k, [lo, hi]] of Object.entries(LIM)) for (const s of J[k] !== undefined ? [''] : ['L', 'R']) { const v = J[k + s]; if (v < lo - 0.5 || v > hi + 0.5) { const o = over[k] || (over[k] = { n: 0, worst: 0, at: 0 }); o.n++; const d = v < lo ? v - lo : v - hi; if (Math.abs(d) > Math.abs(o.worst)) { o.worst = Math.round(d); o.at = i - kc; o.s = s; } } }
      for (const s of ['L', 'R']) if (Math.abs(J['elbowDir' + s]) > 100 && J['elbow' + s] > 25) { const o = over.elbowBack || (over.elbowBack = { n: 0, worst: 0, at: 0 }); o.n++; if (J['elbow' + s] > o.worst) { o.worst = Math.round(J['elbow' + s]); o.at = i - kc; o.s = s; } }
      for (const [n, b, d] of r.in) { const k = n + '>' + b, o = IN[k] || (IN[k] = { n: 0, d: 0, at: 0 }); o.n++; if (d > o.d) { o.d = d; o.at = i - kc; } }
      if (r.legs < legs) { legs = +r.legs.toFixed(3); legsAt = i - kc; }
      const lo = Math.min(r.lowL, r.lowR); { let b = 9, n = ''; for (const q of LOWS) if (r.P[q] && r.P[q][1] < b) { b = r.P[q][1]; n = q; } if (b < sunk) { sunk = +b.toFixed(3); sunkAt = i - kc; sunkBone = n; } } if (lo < under) { under = +lo.toFixed(3); underAt = i - kc; }
      if (i > a0 && !r.cut && L[i - 1].r.om.hips && r.om.hips && r.ts > 0.99 && L[i - 1].r.ts > 0.99) for (const k of JKEYS) { const A0 = L[i - 1].r.om[k], B0 = r.om[k]; if (!A0 || !B0) continue; const w = len(B0), d = len(sub(B0, A0)); if (w > om) { om = w; omAt = i - kc; omBone = k; } if (d > pop) { pop = d; popAt = i - kc; popBone = k; } if (d > 30) pops[k] = Math.max(pops[k] || 0, Math.round(d)); }
    }
    return { range: W, over, in: IN, legs, legsAt, under, underAt, sunk, sunkAt, sunkBone, pop: Math.round(pop), popAt, popBone, pops, om: Math.round(om), omAt, omBone };
  }

  // ───────────────────────── 그림 ─────────────────────────

  function render() { MP.draw({ now: 0, rawDt: 0, dt: 0, worldDt: 0, alpha: 1, steps: 0, paused: true, silent: true }); return MP.stage.renderer.domElement; }
  const HIDE = /marker|^fx|particles|cross|path|name/i;
  /** 고른 틱을 다시 그린다 → jpg. at = 접촉에서 잰 틱, close = {az, d, h, fov}, tile 너비 */
  MP.strip = function strip(o) {
    const { sc, T, L, kc } = MP.last, cam = MP.stage.camera, a = A(T), sc0 = MP.stage.scene, W = MP.stage.renderer.domElement.width, H0 = MP.stage.renderer.domElement.height;
    const at = o.at.map((d) => kc + d).filter((i, j, l) => i >= 0 && i < L.length && l.indexOf(i) === j); if (!at.length) return null;
    const hidden = []; for (const c of sc0.children) if (c.visible && (HIDE.test(c.name || '') || c === MP.ctx.chars.markers.root || c === MP.ctx.chars.markers.group)) { hidden.push(c); c.visible = false; }
    const mk = MP.ctx.chars.markers; const fxr = MP.ctx.fx && (MP.ctx.fx.root || MP.ctx.fx.group); if (fxr && fxr.visible) { hidden.push(fxr); fxr.visible = false; }
    const save = [cam.position.toArray(), cam.quaternion.toArray(), cam.fov];
    const cols = o.cols || 5, tw = o.tile || 300, th = Math.round(tw * 1.0), mh = Math.round(tw * 0.62), rows = Math.ceil(at.length / cols), head = 40;
    const cv = document.createElement('canvas'); cv.width = cols * tw; cv.height = head + rows * (th + mh); const g = cv.getContext('2d'); g.fillStyle = '#111'; g.fillRect(0, 0, cv.width, cv.height);
    g.fillStyle = '#fff'; g.font = 'bold 15px sans-serif'; g.fillText((o.title || sc.name).slice(0, 170), 6, 17); g.font = '13px sans-serif'; g.fillStyle = '#ffd23f'; g.fillText((o.line || '').slice(0, 220), 6, 34);
    const C = L[clampI(kc, L)].r, e = MP.last.hitAt, y = o.yaw !== undefined ? o.yaw : C.simYaw, side = o.side || 1;
    let full = null;
    at.forEach((i, j) => {
      const X = (j % cols) * tw, Y = head + Math.floor(j / cols) * (th + mh), r = L[i].r; restore(L[i].S);
      // 옆에서: 몸이 보는 쪽의 옆 (차는 발 쪽), 조금 앞에서
      const az = y + side * (o.az ?? 72) / DEG, d = o.d || 4.3, fx = o.follow === false ? C.root[0] : r.root[0], fz = o.follow === false ? C.root[2] : r.root[2], hy = (o.look ?? 0.95) * (a.height / 1.8) + Math.max(0, r.P.hips[1] - 1.15) * 0.6;
      const sh = o.lead ?? 0.25; const lx = fx + Math.sin(y) * sh, lz = fz + Math.cos(y) * sh;
      cam.position.set(lx + Math.sin(az) * d, o.h || 1.35, lz + Math.cos(az) * d); cam.up.set(0, 1, 0); cam.lookAt(lx, hy, lz); cam.fov = o.fov || 34; const near0 = cam.near; cam.near = Math.max(0.1, d - 1.5); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
      const cover = []; if (!o.show) for (let q = 0; q < 10; q++) { const b = q !== T && A(q); if (!b || !b.root.visible) continue; const ux = lx - cam.position.x, uz = lz - cam.position.z, n = Math.hypot(ux, uz), qx = b.root.position.x - cam.position.x, qz = b.root.position.z - cam.position.z, f = (qx * ux + qz * uz) / n; if (f > 0 && f < n - (o.duel ? 1 : 0.15) && Math.abs(qx * uz - qz * ux) / n < 1.6) { cover.push(b.root); b.root.visible = false; } }   // 배우를 가리는 선수는 옆모습에서만 감춘다
      let src = render(); for (const b of cover) b.visible = true; const s = H0; g.drawImage(src, (W - s) / 2, 0, s, s, X, Y, tw, th);
      { const V = a.root.position.clone(), rt = [Math.cos(az), -Math.sin(az)], P2 = (k) => { V.set(fx + rt[0] * k, 0, fz + rt[1] * k).project(cam); return [X + ((V.x + 1) / 2 * W - (W - s) / 2) * tw / s, Y + (1 - V.y) / 2 * H0 * th / s]; }; const p = P2(-1), q = P2(1); g.strokeStyle = 'rgba(255,40,200,0.8)'; g.lineWidth = 1; g.setLineDash([5, 5]); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); g.setLineDash([]); }   // 배우 자리의 땅
      cam.near = near0;
      // 진짜 카메라: 1000×609 에서 배우 둘레를 그대로 오려 낸다
      const q = L[i].S.cam; cam.position.fromArray(q[0]); cam.quaternion.fromArray(q[1]); cam.fov = q[2]; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
      let v = a.root.position.clone(); v.y += 0.9; v.project(cam);
      if (o.whole) v.set(0, 0, 0); else if (Math.abs(v.x) > 0.8 || Math.abs(v.y) > 0.75 || v.z > 1) { const f = new cam.position.constructor(0, 0, -1).applyQuaternion(cam.quaternion), t = f.y < -0.05 ? (0.9 - cam.position.y) / f.y : 14; cam.position.x += a.root.position.x - (cam.position.x + f.x * t); cam.position.z += a.root.position.z - (cam.position.z + f.z * t); cam.updateMatrixWorld(true); v = a.root.position.clone(); v.y += 0.9; v.project(cam); }   // 화면 밖이면 같은 각도 · 거리로 배우를 비춘다
      src = render(); const px = (v.x + 1) / 2 * W, py = (1 - v.y) / 2 * H0, cw = tw / (o.zoom || 1.5), ch = mh / (o.zoom || 1.5);
      g.drawImage(src, clamp(px - cw / 2, 0, W - cw), clamp(py - ch / 2, 0, H0 - ch), cw, ch, X, Y + th, tw, mh);
      if (i === kc && o.full) { const f = document.createElement('canvas'); f.width = W; f.height = H0; f.getContext('2d').drawImage(src, 0, 0); full = f.toDataURL('image/jpeg', 0.85); }
      const isC = i === kc && !o.plain; g.fillStyle = isC ? 'rgba(210,30,30,0.85)' : 'rgba(0,0,0,0.6)'; g.fillRect(X, Y, tw, 32); g.fillStyle = '#fff'; g.font = 'bold 13px monospace'; g.fillText((isC ? '접촉 ' : '') + (i - kc > 0 ? '+' : '') + (i - kc) + ' ' + r.st, X + 4, Y + 13); g.font = '11px monospace'; g.fillText(r.clip + ' ' + r.tau, X + 4, Y + 27);
      g.strokeStyle = isC ? '#f33' : '#333'; g.lineWidth = isC ? 4 : 1; g.strokeRect(X + 1, Y + 1, tw - 2, th + mh - 2);
    });
    for (const c of hidden) c.visible = true;
    cam.position.fromArray(save[0]); cam.quaternion.fromArray(save[1]); cam.fov = save[2]; cam.updateProjectionMatrix(); restore(L[L.length - 1].S);
    return { strip: cv.toDataURL('image/jpeg', o.q || 0.84), full };
  };

  /** judge2: 진짜 경기에서 이 이름의 클립이 시작될 때마다 before..after 틱을 적어 둔다 → [{T, tick, clip, L}] . counts = 클립마다의 번 수 */
  MP.watch = function watch(re, ticks, max, before = 6, after = 130, skip = 0) {
    const R = new RegExp(re), ring = [], open = [], done = [], was = [], counts = {}; MP.seqs = done;
    for (let t = 0; t < ticks; t++) {
      MP.step(); const m = M(); if (!m) break; const x = MP.ctx.chars.actors.map((a, q) => { const p = m.players[q], c = a.animator.cur; return p.state + (p.sub ? ':' + p.sub : '') + ' ' + (c.name || '') + ' ' + (+(c.tau || 0)).toFixed(2); });
      const e = { r: { root: [0, 0, 0], simYaw: 0, st: '' }, x, S: null, tick: m.tick, phase: m.phase }; if (open.length || done.length + open.length < max) { e.S = snapshot(); ring.push(e); if (ring.length > before) ring.shift(); for (const o of open) if (o.L.length < before + after) o.L.push(e); for (let i = open.length - 1; i >= 0; i--) if (open[i].L.length >= before + after) done.push(open.splice(i, 1)[0]); }
      MP.ctx.chars.actors.forEach((a, q) => { const n = a.animator.cur.name || '', p = m.players[q]; if (n !== was[q]) { counts[n] = (counts[n] || 0) + 1; if (R.test(n) && !R.test(was[q] || '') && a.root.visible && t > 60) { if (skip > 0) skip--; else if (done.length + open.length < max && !open.some((o) => o.T === q)) open.push({ T: q, tick: m.tick, clip: n, yaw: p.yaw, L: ring.slice() }); } was[q] = n; } });
      if (done.length >= max && !open.length) { if (MP.stopAtMax) break; }
    }
    for (const o of open) done.push(o);
    return { counts, list: done.map((d) => ({ T: d.T, tick: d.tick, clip: d.clip, n: d.L.length })) };
  };
  MP.pick = (i, before = 6) => { const d = MP.seqs[i]; for (const e of d.L) e.r = { ...e.r, simYaw: d.yaw }; MP.last = { sc: { name: d.clip }, T: d.T, L: d.L, ev: [], kc: Math.min(before, d.L.length - 1), C: {} }; return d.T; };
  /** judge2: 정한 틱의 정한 선수를 담는다. w = [{t, T}] */
  MP.filmAt = function filmAt(w, before, after) {
    const last = Math.max(...w.map((x) => x.t)) + after; MP.seqs = w.map((x) => ({ T: x.T, tick: x.t, clip: 't' + x.t, yaw: 0, L: [] }));
    while (M() && M().tick < last) { MP.step(); const m = M(); if (!m) break; const hit = MP.seqs.filter((q) => m.tick >= q.tick - before && m.tick < q.tick + after); if (!hit.length) continue;
      const x = MP.ctx.chars.actors.map((a, q) => { const p = m.players[q], c = a.animator.cur; return p.state + (p.sub ? ':' + p.sub : '') + ' ' + (c.name || '') + ' ' + (+(c.tau || 0)).toFixed(2); }), e = { r: { root: [0, 0, 0], simYaw: 0, st: '' }, x, S: snapshot(), tick: m.tick, phase: m.phase };
      for (const q of hit) { if (m.tick === q.tick) q.yaw = m.players[q.T].yaw; q.L.push(e); } }
    return MP.seqs.map((q) => q.L.length); };
  /** judge2: 가까운 모습만 여러 틱을 촘촘히. o = {at:[틱], views:[{az,d,h,look,fov}], cols, tw, th} */
  MP.sheet = function sheet(o) {
    const { sc, L, kc } = MP.last, T = o.T ?? MP.last.T, cam = MP.stage.camera, a = A(T), sc0 = MP.stage.scene, W = MP.stage.renderer.domElement.width, H0 = MP.stage.renderer.domElement.height;
    const at = o.at.map((d) => kc + d).filter((i, j, l) => i >= 0 && i < L.length && l.indexOf(i) === j); if (!at.length) return null;
    const hidden = []; for (const c of sc0.children) if (c.visible && (HIDE.test(c.name || '') || c === MP.ctx.chars.markers.root || c === MP.ctx.chars.markers.group)) { hidden.push(c); c.visible = false; }
    const fxr = MP.ctx.fx && (MP.ctx.fx.root || MP.ctx.fx.group); if (fxr && fxr.visible) { hidden.push(fxr); fxr.visible = false; }
    const save = [cam.position.toArray(), cam.quaternion.toArray(), cam.fov], V = o.views, cols = o.cols || 9, tw = o.tw || 220, th = o.th || 290, n = Math.ceil(at.length / cols), rows = n * V.length, cv = document.createElement('canvas'); cv.width = cols * tw; cv.height = 20 + rows * th; const g = cv.getContext('2d'); g.fillStyle = '#111'; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = '#fff'; g.font = 'bold 14px sans-serif'; g.fillText((o.title || sc.name), 6, 15);
    const C = L[clampI(kc, L)].r;
    at.forEach((i, j) => { const r = { ...L[i].r }; restore(L[i].S); if (o.T !== undefined) { const p = a.root.position; r.root = p.toArray(); r.rootYaw = fwdYaw(qa(a.root.quaternion)); r.P = { hips: wpos(a, 'hips') }; r.clip = ((L[i].x || {})[T] || '') + ''; r.tau = ''; }
      V.forEach((v, vi) => { const X = (j % cols) * tw, Y = 20 + (Math.floor(j / cols) * V.length + vi) * th, y = v.world ? C.simYaw : v.face ? r.rootYaw : C.simYaw, az = y + v.az / DEG, d = v.d || 4, sc1 = a.height / 1.8;
        let fx = r.root[0], fz = r.root[2]; if (v.mid !== undefined && A(v.mid)) { const q = A(v.mid).root.position; if (Math.hypot(q.x - fx, q.z - fz) < 3) { fx = (fx + q.x) / 2; fz = (fz + q.z) / 2; } }
        const hy = (v.look ?? 0.95) * sc1 + Math.max(0, r.P.hips[1] - 1.15) * 0.6; if (v.real) { const q = L[i].S.cam; cam.position.fromArray(q[0]); cam.quaternion.fromArray(q[1]); cam.fov = q[2]; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); const w = a.root.position.clone(); w.y += 0.9; w.project(cam); const s2 = render(), cw = tw / (v.zoom || 1), ch = th / (v.zoom || 1); g.drawImage(s2, clamp((w.x + 1) / 2 * W - cw / 2, 0, W - cw), clamp((1 - w.y) / 2 * H0 - ch / 2, 0, H0 - ch), cw, ch, X, Y, tw, th); g.strokeStyle = '#a33'; g.strokeRect(X, Y, tw, th); return; }
        cam.position.set(fx + Math.sin(az) * d, (v.h || 1.35), fz + Math.cos(az) * d); cam.up.set(0, 1, 0); cam.lookAt(fx, hy, fz); cam.fov = v.fov || 34; const near0 = cam.near; cam.near = Math.max(0.1, d - 2); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
        const cover = []; if (!v.show) for (let q = 0; q < 10; q++) { const b = q !== T && A(q); if (!b || !b.root.visible) continue; cover.push(b.root); b.root.visible = false; }
        const src = render(); for (const b of cover) b.visible = true; const sw = H0 * tw / th; g.drawImage(src, (W - sw) / 2, 0, sw, H0, X, Y, tw, th); cam.near = near0;
        g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(X, Y, tw, 15); g.fillStyle = '#fff'; g.font = '11px monospace'; g.fillText((i - kc) + ' ' + r.clip.slice(0, 18) + ' ' + r.tau, X + 3, Y + 11); g.strokeStyle = '#333'; g.strokeRect(X, Y, tw, th); }); });
    for (const c of hidden) c.visible = true; cam.position.fromArray(save[0]); cam.quaternion.fromArray(save[1]); cam.fov = save[2]; cam.updateProjectionMatrix(); restore(L[L.length - 1].S);
    return cv.toDataURL('image/jpeg', o.q || 0.85);
  };
  const clampI = (i, L) => Math.max(0, Math.min(L.length - 1, i));
}
