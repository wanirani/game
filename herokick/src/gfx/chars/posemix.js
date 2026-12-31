// src/gfx/chars/posemix.js — 클립의 자세를 뼈에 쓴다 (ARCHITECTURE 17.7절). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
// three 의 AnimationMixer.update 가 하던 셈과 값이 같다 (차 < 1e-6). 다른 것은 일의 양: 무게가 있는 action 만 보고(믹서는 배우마다 쉰 개가 넘는 action 을
// 모두 돈다), 클립의 줄들이 같은 시각표를 쓰므로 자리를 한 번만 찾고, 뼈에 곧바로 적는다(회전을 적을 때마다 오일러 각을 다시 셈하던 것이 빠진다).
//   const mix = new PoseMixer(animator.mixer);  mix.update(acts)   acts = 이번 그림에 무게를 받은 action 들
// 클립의 값은 줄(뼈)마다가 아니라 자세(시각)마다 이어 담아 둔다: 한 자세가 400 바이트로 붙어 있어, 그림마다 뼈 스물넷의 배열을 따로 찾아 읽던 것이 두 군데를 읽는 일이 된다.
// 값이 지난 그림과 같아도 언제나 쓴다: 믹서 뒤의 덧입힘이 같은 뼈에 프레임마다 쌓이지 않게.
// 줄에는 예 · 아니오도 있다 (손에 드는 찻잔 · 사진기의 visible: procparty.js 의 dress). three 와 같이 사이를 섞지 않고 앞 열쇠의 값을 쓰며, 무게가 절반을 넘을 때만 켠다.
// 이 뼈들의 bone.rotation 은 따라오지 않는다 (읽는 곳은 rotation.setFromQuaternion 을 먼저 부른다: portrait.js).

import { PropertyBinding } from '../three.js';
import { Act, packOf, upperOf } from './lightact.js';

const mute = () => {};
const same = (a, b) => { if (a === b) return true; if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };

const V = new Float64Array(4);
const TW = new Float64Array([0.5, 0.5, 0.5]);              // 건네는 수: 시각 · 무게 · 섞는 몫 (수를 인자로 넘기면 부를 때마다 상자가 하나씩 생긴다)

/**
 * 사원수 섞기: dst[d…] = A[a…] 에서 B[b…] 쪽으로 TW[2]. 두 회전이 가까우면(거의 언제나 그렇다) sin(tθ)/sin θ 를 cos θ − 1 의 급수로 셈한다
 * (여섯 항, 차 < 1e-7). 멀면 three 의 식 그대로다. 이웃한 두 열쇠 사이(내적 > 0.99, 거의 모두)는 _sample 이 그 자리에서 셈하고 여기까지 오지 않는다
 */
function slerp(dst, d, A, a, B, b) {
  const x0 = A[a], y0 = A[a + 1], z0 = A[a + 2], w0 = A[a + 3];
  let x1 = B[b], y1 = B[b + 1], z1 = B[b + 2], w1 = B[b + 3], t = TW[2];
  let dot = x0 * x1 + y0 * y1 + z0 * z1 + w0 * w1, s = 1 - t;
  if (dot < 0) { x1 = -x1; y1 = -y1; z1 = -z1; w1 = -w1; dot = -dot; }
  if (dot > 0.9) {
    const y = dot - 1, p = s * s, q = t * t;
    s *= 1 + (p - 1) / 3 * y * (1 + (p - 4) / 10 * y * (1 + (p - 9) / 21 * y * (1 + (p - 16) / 36 * y * (1 + (p - 25) / 55 * y * (1 + (p - 36) / 78 * y)))));
    t *= 1 + (q - 1) / 3 * y * (1 + (q - 4) / 10 * y * (1 + (q - 9) / 21 * y * (1 + (q - 16) / 36 * y * (1 + (q - 25) / 55 * y * (1 + (q - 36) / 78 * y)))));
  } else {
    const th = Math.acos(dot), sin = Math.sin(th);
    s = Math.sin(s * th) / sin; t = Math.sin(t * th) / sin;
  }
  dst[d] = x0 * s + x1 * t; dst[d + 1] = y0 * s + y1 * t; dst[d + 2] = z0 * s + z1 * t; dst[d + 3] = w0 * s + w1 * t;
}

/** 클립 → 시각표마다 이어 담은 값: [{ times, step 한 자세의 칸 수, data, list 줄 번호들, off 줄마다의 자리 }]. 배우들이 같이 쓴다 */
const PACKS = new WeakMap();      // 줄들(clip.tracks) → 이어 담은 값: 같은 클립의 둘째 칸(#b)은 줄을 나눠 쓴다
function pack(clip) {
  let out = PACKS.get(clip.tracks);
  if (out) return out;
  const T = clip.tracks;
  out = [];
  for (let j = 0; j < T.length; j++) {
    let g = out.find((q) => same(q.times, T[j].times));
    if (!g) out.push(g = { times: T[j].times, step: 0, data: null, list: [], off: [] });
    g.list.push(j); g.off.push(g.step); g.step += T[j].getValueSize();
  }
  for (const g of out) {
    const n = g.times.length, D = g.data = new Float32Array(n * g.step);
    for (let k = 0; k < g.list.length; k++) { const v = T[g.list[k]].values, z = v.length / n; for (let i = 0, a = 0, o = g.off[k]; i < n; i++, o += g.step) for (let e = 0; e < z; e++) D[o + e] = v[a++]; }
  }
  PACKS.set(T, out);
  return out;
}

const NONE = [];
export class PoseMixer {
  constructor(mixer) {
    this.mixer = mixer;
    this.slots = [];                                      // { pm, v, node, prop, kind, size } — 움직이는 값 하나 (뼈의 회전 · 골반의 자리 · 찻잔이 보이는가 …)
    this.val = new Float64Array(0); this.cum = new Float64Array(0); this.kind = new Uint8Array(0);           // kind: 0 수 셋 · 1 사원수 · 2 예 · 아니오
    this.known = 0;                                       // 믹서가 지금 쓰는 값의 수 (클립이 늘면 다시 본다)
    this.list = [];
    this.paths = new Map(); this.seats = new Map(); this.made = 0; this.held = new Map();      // 줄 이름 → 칸 번호 · 이름들 → 그 칸 번호들 · 차례를 준 수 · 열쇠 → 맡아 둔 차례
  }

  /** 이 믹서가 맡은 배우의 action 은 three 의 보간기를 쓰지 않는다: 놓아준다 (뼈마다 하나씩, 한 경기에 삼만 개 남짓) */
  light(a) { a._interpolants = NONE; }

  /** 값 하나의 칸 번호 */
  _slot(pm) {
    if (pm.hkSlot !== undefined) return pm.hkSlot;
    const b = pm.binding; b.getValue(V, 0);               // 이름을 뼈에 잇는다 (three 는 처음 쓸 때 잇는다)
    if (this.paths.has(b.path)) return (pm.hkSlot = this.paths.get(b.path));      // 가벼운 action 과 three 의 것이 같은 값을 움직인다
    const node = b.targetObject || b.node, prop = b.parsedPath.propertyName, own = node ? node[prop] : null, kind = prop === 'quaternion' ? 1 : typeof own === 'boolean' ? 2 : 0, i = pm.hkSlot = this.slots.length;
    if (kind === 0 && node && !(own && 'x' in own)) console.warn('[hk:chars] PoseMixer: 쓸 줄 모르는 값', node.name, prop);
    if (node && kind === 1) node.quaternion._onChange(mute);
    else if (node) { node.hkLoose = true; if (node.hkRig) node.hkRig.loose[node.hkAt] = 1; }      // 자리 · 크기가 움직이는 뼈 (rigfast.js 는 나머지 뼈의 것을 외워 둔다)
    this.slots.push({ pm, v: kind !== 2 && own ? own : {}, node, prop, kind, size: pm.valueSize });
    if (this.cum.length <= i) {
      const val = new Float64Array((i + 32) * 4), cum = new Float64Array(i + 32), kinds = new Uint8Array(i + 32);
      val.set(this.val); cum.set(this.cum); kinds.set(this.kind); this.val = val; this.cum = cum; this.kind = kinds;
    }
    this.kind[i] = kind; this.paths.set(b.path, i);
    return i;
  }

  /** action 의 줄마다의 칸: [{ g 이어 담은 값, at 지난 자리, slot[] }] */
  _plan(a) { return a.hkPlan = pack(a.getClip()).map((g) => ({ g, at: 0, slot: Int16Array.from(g.list, (j) => this._slot(a._propertyBindings[j])), off: Int16Array.from(g.off) })); }

  /** 이 배우가 틀 가벼운 action (lightact.js). bones 를 주면 그 뼈들만 움직인다. 만들 때 칸과 이어 담은 값을 다 마련하므로 처음 트는 순간에 하는 일이 없다 */
  action(clip, bones = null) {
    const P = packOf(clip), G = bones ? upperOf(P, bones) : P.g, plan = new Array(G.length);
    for (let i = 0; i < G.length; i++) plan[i] = { g: G[i], at: 0, slot: this._seats(G[i].names), off: G[i].off };
    return new Act(clip, plan);
  }

  /** 섞는 차례를 준다: 맡아 둔 차례, 없으면 처음 쓰인 차례 (셋 넘게 섞을 때 값이 차례를 탄다) */
  rank(a, key) { const at = this.held.get(key); a._cacheIndex = at === undefined ? this.mixer._actions.length + this.made++ : at; }
  /** 지금 만들지 않는 동작의 차례를 맡아 둔다 */
  hold(key) { if (!this.held.has(key)) this.held.set(key, this.mixer._actions.length + this.made++); }

  _seats(names) {
    let S = this.seats.get(names);
    if (!S) this.seats.set(names, S = Int16Array.from(names, (n) => (this.paths.has(n) ? this.paths.get(n) : this._name(n))));
    return S;
  }

  /** 처음 보는 줄 이름: 지금 값을 처음 자세로 적어 둔다 (three 의 PropertyMixer 와 같은 자리에) */
  _name(path) {
    const size = path.endsWith('.quaternion') ? 4 : path.endsWith('.visible') ? 1 : 3, pm = { binding: new PropertyBinding(this.mixer.getRoot(), path), buffer: new Float64Array(size * 4), valueSize: size, hkSlot: undefined };
    const i = this._slot(pm); pm.binding.getValue(pm.buffer, size * 3); pm.binding = null;
    return i;
  }

  update(acts) {
    const L = this.list, mixer = this.mixer;
    // 섞는 차례는 믹서의 차례 (셋 넘게 섞을 때 값이 차례를 탄다)
    L.length = 0;
    for (let i = 0; i < acts.length; i++) {
      const a = acts[i];
      if (!(a._effectiveWeight > 0)) continue;
      let k = L.length; L.push(a);
      while (k > 0 && L[k - 1]._cacheIndex > a._cacheIndex) { L[k] = L[k - 1]; k--; }
      L[k] = a;
    }
    for (let i = 0; i < L.length; i++) if (!L[i].hkPlan) this._plan(L[i]);
    if (this.known !== mixer._nActiveBindings) { this.known = mixer._nActiveBindings; for (let i = 0; i < this.known; i++) this._slot(mixer._bindings[i]); }
    this.cum.fill(0);
    for (let i = 0; i < L.length; i++) {
      const G = L[i].hkPlan;
      TW[0] = L[i].time; TW[1] = L[i]._effectiveWeight;
      for (let g = 0; g < G.length; g++) this._sample(G[g]);
    }
    this._write();
  }

  /** 모은 값을 뼈에 */
  _write() {
    const slots = this.slots, val = this.val, cum = this.cum, N = slots.length;
    for (let i = 0; i < N; i++) {
      const s = slots[i], o = i * 4, w = cum[i], v = s.v;
      if (w < 0.999999999) {                              // 모자란 무게는 처음 자세가 채운다 (1 의 끝자리만 모자란 것은 그대로)
        const B = s.pm.buffer, n = s.size, b = n * 3;
        if (!(w > 0)) for (let k = 0; k < n; k++) val[o + k] = B[b + k];
        else if (s.kind === 1) { TW[2] = 1 - w; slerp(val, o, val, o, B, b); }
        else for (let k = 0; k < n; k++) val[o + k] = val[o + k] * w + B[b + k] * (1 - w);
      }
      if (s.kind === 1) { v._x = val[o]; v._y = val[o + 1]; v._z = val[o + 2]; v._w = val[o + 3]; }
      else if (s.kind === 2) s.node[s.prop] = val[o] > 0.5;
      else { v.x = val[o]; v.y = val[o + 1]; v.z = val[o + 2]; }
    }
  }

  /** 클립 하나(시각 TW[0], 무게 TW[1])를 val 에 섞어 넣는다. 가까운 두 회전의 급수는 몫(k, m)에만 달린 계수를 한 번 셈해 두고 줄마다 쓴다 */
  _sample(P) {
    const g = P.g, T = g.times, n = T.length, S = P.slot, F = P.off, D = g.data, val = this.val, cum = this.cum, Q = this.kind, t = TW[0], w = TW[1];
    // 자리: T[i-1] <= t < T[i]. 앞뒤 끝이면 그 끝의 값
    let i = P.at, k = 0;
    if (n === 1 || t < T[0]) i = 0;
    else if (!(t < T[n - 1])) i = n;
    else {
      if (i < 1 || i >= n || !(T[i - 1] <= t)) i = 1;
      while (!(t < T[i])) i++;
      k = (t - T[i - 1]) / (T[i] - T[i - 1]);
    }
    P.at = i;
    const a0 = (i === 0 ? 0 : i - 1) * g.step, a1 = i === 0 || i === n ? a0 : a0 + g.step;
    const s = 1 - k, p = s * s, q = k * k, s1 = s * (p - 1) / 3, s2 = s1 * (p - 4) / 10, s3 = s2 * (p - 9) / 21, t1 = k * (q - 1) / 3, t2 = t1 * (q - 4) / 10, t3 = t2 * (q - 9) / 21;
    let mc = -1, m = 0, m0 = 0, m1 = 0, m2 = 0, m3 = 0, n1 = 0, n2 = 0, n3 = 0;                                  // 앞서 섞인 무게 mc 일 때의 몫과 계수
    for (let j = 0; j < S.length; j++) {
      const e = S[j], o = e * 4, c = cum[e], a = a0 + F[j], b = a1 + F[j], kind = Q[e];
      cum[e] = c + w;
      if (kind === 2) {                                   // 예 · 아니오: 앞 열쇠의 값, 섞는 몫이 절반을 넘으면 새 것
        if (c === 0 || w / (c + w) >= 0.5) val[o] = D[a];
        continue;
      }
      if (c !== 0 && c !== mc) {
        mc = c; m = w / (c + w); m0 = 1 - m;
        const u = m0 * m0, v = m * m;
        m1 = m0 * (u - 1) / 3; m2 = m1 * (u - 4) / 10; m3 = m2 * (u - 9) / 21; n1 = m * (v - 1) / 3; n2 = n1 * (v - 4) / 10; n3 = n2 * (v - 9) / 21;
      }
      let x = D[a], y = D[a + 1], z = D[a + 2];
      if (kind !== 1) {
        x = x * s + D[b] * k; y = y * s + D[b + 1] * k; z = z * s + D[b + 2] * k;
        if (c === 0) { val[o] = x; val[o + 1] = y; val[o + 2] = z; }
        else { val[o] = val[o] * m0 + x * m; val[o + 1] = val[o + 1] * m0 + y * m; val[o + 2] = val[o + 2] * m0 + z * m; }
        continue;
      }
      let r = D[a + 3];
      const x1 = D[b], y1 = D[b + 1], z1 = D[b + 2], r1 = D[b + 3];
      if (x !== x1 || y !== y1 || z !== z1 || r !== r1) {      // 두 열쇠가 같으면(멈춘 뼈) 그대로
        const dot = x * x1 + y * y1 + z * z1 + r * r1;
        if (dot > 0.99 || dot < -0.99) {
          const h = (dot < 0 ? -dot : dot) - 1, A = s + h * (s1 + h * (s2 + h * s3)), E = k + h * (t1 + h * (t2 + h * t3)), B = dot < 0 ? -E : E;
          x = x * A + x1 * B; y = y * A + y1 * B; z = z * A + z1 * B; r = r * A + r1 * B;
        } else { TW[2] = k; slerp(V, 0, D, a, D, b); x = V[0]; y = V[1]; z = V[2]; r = V[3]; }
      }
      if (c === 0) { val[o] = x; val[o + 1] = y; val[o + 2] = z; val[o + 3] = r; continue; }
      const x0 = val[o], y0 = val[o + 1], z0 = val[o + 2], r0 = val[o + 3], dot = x0 * x + y0 * y + z0 * z + r0 * r;
      if (dot > 0.99 || dot < -0.99) {
        const h = (dot < 0 ? -dot : dot) - 1, A = m0 + h * (m1 + h * (m2 + h * m3)), E = m + h * (n1 + h * (n2 + h * n3)), B = dot < 0 ? -E : E;
        val[o] = x0 * A + x * B; val[o + 1] = y0 * A + y * B; val[o + 2] = z0 * A + z * B; val[o + 3] = r0 * A + r * B;
      } else { V[0] = x; V[1] = y; V[2] = z; V[3] = r; TW[2] = m; slerp(val, o, val, o, V, 0); }
    }
  }
}
