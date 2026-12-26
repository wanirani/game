// src/gfx/chars/posemix.js — 클립의 자세를 뼈에 쓴다 (ARCHITECTURE 17.7절). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
// three 의 AnimationMixer.update 가 하던 셈과 값이 같다 (차 < 1e-6). 다른 것은 일의 양: 무게가 있는 action 만 보고(믹서는 배우마다 쉰 개가 넘는 action 을
// 모두 돈다), 클립의 줄들이 같은 시각표를 쓰므로 자리를 한 번만 찾고, 뼈에 곧바로 적는다(회전을 적을 때마다 오일러 각을 다시 셈하던 것이 빠진다).
//   const mix = new PoseMixer(animator.mixer);  mix.update(acts)   acts = 이번 그림에 무게를 받은 action 들
// 클립의 값은 줄(뼈)마다가 아니라 자세(시각)마다 이어 담아 둔다: 한 자세가 400 바이트로 붙어 있어, 그림마다 뼈 스물넷의 배열을 따로 찾아 읽던 것이 두 군데를 읽는 일이 된다.
// 값이 지난 그림과 같아도 언제나 쓴다: 믹서 뒤의 덧입힘이 같은 뼈에 프레임마다 쌓이지 않게.
// 줄에는 예 · 아니오도 있다 (손에 드는 찻잔 · 사진기의 visible: procparty.js 의 dress). three 와 같이 사이를 섞지 않고 앞 열쇠의 값을 쓰며, 무게가 절반을 넘을 때만 켠다.
// 이 뼈들의 bone.rotation 은 따라오지 않는다 (읽는 곳은 rotation.setFromQuaternion 을 먼저 부른다: portrait.js).

const mute = () => {};
const same = (a, b) => { if (a === b) return true; if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };

const V = new Float64Array(4);

/**
 * 사원수 섞기: dst[d…] = A[a…] 에서 B[b…] 쪽으로 t. 두 회전이 가까우면(거의 언제나 그렇다) sin(tθ)/sin θ 를 cos θ − 1 의 급수로 셈한다
 * (여섯 항, 차 < 1e-7). 멀면 three 의 식 그대로다. 수를 하나씩 넘기지 않고 배열과 자리를 넘긴다: 넘기는 수마다 상자가 하나씩 생겨 그림마다 40 KB 를 버렸다
 */
function slerp(dst, d, A, a, B, b, t) {
  const x0 = A[a], y0 = A[a + 1], z0 = A[a + 2], w0 = A[a + 3];
  let x1 = B[b], y1 = B[b + 1], z1 = B[b + 2], w1 = B[b + 3];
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
const PACKS = new WeakMap();
function pack(clip) {
  let out = PACKS.get(clip);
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
  PACKS.set(clip, out);
  return out;
}

export class PoseMixer {
  constructor(mixer) {
    this.mixer = mixer;
    this.slots = [];                                      // { pm, v, node, prop, kind, size } — 움직이는 값 하나 (뼈의 회전 · 골반의 자리 · 찻잔이 보이는가 …)
    this.val = new Float64Array(0); this.cum = new Float64Array(0); this.kind = new Uint8Array(0);           // kind: 0 수 셋 · 1 사원수 · 2 예 · 아니오
    this.known = 0;                                       // 믹서가 지금 쓰는 값의 수 (클립이 늘면 다시 본다)
    this.list = [];
  }

  /** 값 하나의 칸 번호 */
  _slot(pm) {
    if (pm.hkSlot !== undefined) return pm.hkSlot;
    const b = pm.binding; b.getValue(V, 0);               // 이름을 뼈에 잇는다 (three 는 처음 쓸 때 잇는다)
    const node = b.targetObject || b.node, prop = b.parsedPath.propertyName, own = node ? node[prop] : null, kind = prop === 'quaternion' ? 1 : typeof own === 'boolean' ? 2 : 0, i = pm.hkSlot = this.slots.length;
    if (kind === 0 && node && !(own && 'x' in own)) console.warn('[hk:chars] PoseMixer: 쓸 줄 모르는 값', node.name, prop);
    if (node && kind === 1) node.quaternion._onChange(mute);
    else if (node) { node.hkLoose = true; if (node.hkRig) node.hkRig.loose[node.hkAt] = 1; }      // 자리 · 크기가 움직이는 뼈 (rigfast.js 는 나머지 뼈의 것을 외워 둔다)
    this.slots.push({ pm, v: kind !== 2 && own ? own : {}, node, prop, kind, size: pm.valueSize });
    if (this.cum.length <= i) {
      const val = new Float64Array((i + 32) * 4), cum = new Float64Array(i + 32), kinds = new Uint8Array(i + 32);
      val.set(this.val); cum.set(this.cum); kinds.set(this.kind); this.val = val; this.cum = cum; this.kind = kinds;
    }
    this.kind[i] = kind;
    return i;
  }

  /** action 의 줄마다의 칸: [{ g 이어 담은 값, at 지난 자리, slot[] }] */
  _plan(a) { return a.hkPlan = pack(a.getClip()).map((g) => ({ g, at: 0, slot: Int16Array.from(g.list, (j) => this._slot(a._propertyBindings[j])), off: Int16Array.from(g.off) })); }

  update(acts) {
    const L = this.list, mixer = this.mixer;
    // 섞는 차례는 믹서의 차례 (셋 넘게 섞을 때 값이 차례를 탄다)
    L.length = 0;
    for (let i = 0; i < acts.length; i++) {
      const a = acts[i];
      if (!(a.getEffectiveWeight() > 0)) continue;
      let k = L.length; L.push(a);
      while (k > 0 && L[k - 1]._cacheIndex > a._cacheIndex) { L[k] = L[k - 1]; k--; }
      L[k] = a;
    }
    for (let i = 0; i < L.length; i++) if (!L[i].hkPlan) this._plan(L[i]);
    if (this.known !== mixer._nActiveBindings) { this.known = mixer._nActiveBindings; for (let i = 0; i < this.known; i++) this._slot(mixer._bindings[i]); }
    const slots = this.slots, val = this.val, cum = this.cum, N = slots.length;
    cum.fill(0);
    for (let i = 0; i < L.length; i++) {
      const w = L[i].getEffectiveWeight(), t = L[i].time, G = L[i].hkPlan;
      for (let g = 0; g < G.length; g++) this._sample(G[g], t, w);
    }
    for (let i = 0; i < N; i++) {
      const s = slots[i], o = i * 4, w = cum[i], v = s.v;
      if (w < 1) {                                        // 모자란 무게는 처음 자세가 채운다
        const B = s.pm.buffer, n = s.size, b = n * 3;
        if (!(w > 0)) for (let k = 0; k < n; k++) val[o + k] = B[b + k];
        else if (s.kind === 1) slerp(val, o, val, o, B, b, 1 - w);
        else for (let k = 0; k < n; k++) val[o + k] = val[o + k] * w + B[b + k] * (1 - w);
      }
      if (s.kind === 1) { v._x = val[o]; v._y = val[o + 1]; v._z = val[o + 2]; v._w = val[o + 3]; }
      else if (s.kind === 2) s.node[s.prop] = val[o] > 0.5;
      else { v.x = val[o]; v.y = val[o + 1]; v.z = val[o + 2]; }
    }
  }

  _sample(P, t, w) {
    const g = P.g, T = g.times, n = T.length, S = P.slot, F = P.off, D = g.data, val = this.val, cum = this.cum, Q = this.kind;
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
    for (let q = 0; q < S.length; q++) {
      const s = S[q], o = s * 4, c = cum[s], a = a0 + F[q], b = a1 + F[q], quat = Q[s] === 1, first = c === 0, to = first ? val : V, d = first ? o : 0;
      if (Q[s] === 2) {                                   // 예 · 아니오: 앞 열쇠의 값, 섞는 몫이 절반을 넘으면 새 것
        cum[s] = c + w;
        if (first || w / (c + w) >= 0.5) val[o] = D[a];
        continue;
      }
      if (quat) slerp(to, d, D, a, D, b, k);
      else { to[d] = D[a] * (1 - k) + D[b] * k; to[d + 1] = D[a + 1] * (1 - k) + D[b + 1] * k; to[d + 2] = D[a + 2] * (1 - k) + D[b + 2] * k; }
      cum[s] = c + w;
      if (first) continue;
      const m = w / (c + w);
      if (quat) slerp(val, o, val, o, V, 0, m);
      else { val[o] = val[o] * (1 - m) + V[0] * m; val[o + 1] = val[o + 1] * (1 - m) + V[1] * m; val[o + 2] = val[o + 2] * (1 - m) + V[2] * m; }
    }
  }
}
