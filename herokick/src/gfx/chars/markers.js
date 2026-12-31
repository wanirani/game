// src/gfx/chars/markers.js — 경기장 위 표시 (ARCHITECTURE 12.3절, GDD 17.1). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
// 발밑 고리(조종 선수는 굵게) · 기력 칸 · 머리 위 화살표 · 패스 받을 선수의 갈매기 · 슛 충전 막대 · 이름표 · 넉다운의 별 셋 ·
// 기력이 찬 순간의 고리 번쩍임 · 크로스의 낙하지점 고리(찬 틱부터 닿을 때까지 줄어든다)와 받을 선수의 표시. 모두 stage.groups.markers 에 붙고 세계 좌표로 움직인다 (배우의 크기를 따르지 않는다).
// PLAY3 2.9 (사람 팀만. 대상 · 진하기의 셈과 색은 ui/cuelook_hud.js 가 ctx.cueHud 로 넣어 준다 — gfx 는 ui 를 들여오지 않는다): 조종 선수의 고리는 화면에서 3 px 이상이고 조종이 바뀌면 12틱 커졌다 줄어든다 ·
// 패스를 누르면 갈 동료의 파란 고리(공을 가진 동안 늘) · 받기 도움이 이끄는 자리의 점선 고리 · 태클이 닿는 상대 발밑의 붉은 반원.
// 머리 위의 px 크기 표시(받을 동료 · 헤딩 창 · 단추 이름)는 ui/hudhelp.js 가 DOM 으로 그린다.

import * as THREE from '../three.js';
import { flatMat, paint, alike } from '../flat.js';
import { canvasTexture, disposeObject } from '../gltf.js';
import { BALANCE } from '../../data/index.js';
import { ArcBatch, ArrowBatch, TAU } from './markbatch.js';
import { hyp2, hyp3 } from '../../core/math.js';

const RING = BALANCE.hud.controlRing;           // { radius, width, arrowY }
const CHEVRON_Y = BALANCE.hud.passTargetChevronY;
const NAME_TICKS = 90;
const GOLD = new THREE.Color('#FFD23F'), WHITE = new THREE.Color(1, 1, 1);
const DIM = new THREE.Color(0x30323a);
// 조종 선수: 발밑 고리(화면에서 px 이상) + 머리 위 삼각표. 조종이 바뀌면 popTicks 동안 커졌다 줄어든다
const CTRL = Object.freeze({ ringPx: 3.4, ringMin: 0.1, ringMax: 0.3, popTicks: 12, popScale: 0.6, arrowPx: Object.freeze([19, 14]), arrowLift: 0.3 });
// 다른 선수의 가는 고리 (팀 색이 어두운 테에 묻혀 갈색으로 보이지 않게)
// 어두운 테는 얼음 위의 하늘색 팀에게 꼭 있어야 한다 (0.02 · 0.34 에서는 고리가 얼음에 묻혔다)
const THIN = Object.freeze({ width: 0.075, back: 0.045, backOpacity: 0.62, opacity: 0.95 });
const INK = new THREE.Color(0x0b0d14);
const ARROW_EDGE = 0.17;                // 삼각표의 흰 테두리 (폭의 몫)
const REF_H = BALANCE.hud.refHeight;
const TAG_MIN_PX = 11;                  // 이름표의 글자가 이보다 작게 보이면 읽을 수 없다 → 그리지 않는다 (카드가 이름을 보인다)
const TAG_EM = 36 / 64;                 // 이름표 그림에서 글자의 높이 몫
/** 이름표: 팀 색 띠(아래) · 팀 색 막대(왼쪽) 의 두께 (px, 256×64 그림) */
const TAG = Object.freeze({ stripe: 9, bar: 12 });

/** 사람 팀의 번호 (없으면 −1) */
function humanTeam(m) {
  for (let i = 0; i < m.teams.length; i++) if (m.teams[i] && m.teams[i].human >= 0) return i;
  return -1;
}

/** 조종이 바뀐 뒤 age 틱의 크기: 커졌다 줄어든다 */
function popScale(age) { return age >= 0 && age < CTRL.popTicks ? 1 + CTRL.popScale * Math.sin((Math.PI * (age + 1)) / (CTRL.popTicks + 1)) : 1; }

function overlayMat(color, opacity = 1) {
  // 앞면만: 바닥의 고리는 위를, 머리 위의 표시는 카메라를 본다 (두 면이면 셰이더 프로그램이 따로 든다)
  return flatMat({ color, opacity });
}

/** 갈매기 (∨ 모양) */
function chevronGeo(w) {
  const t = w * 0.28, h = w * 0.55;
  const shape = new THREE.Shape();
  shape.moveTo(-w, h); shape.lineTo(0, 0); shape.lineTo(w, h); shape.lineTo(w, h - t); shape.lineTo(0, -t); shape.lineTo(-w, h - t); shape.closePath();
  return new THREE.ShapeGeometry(shape);
}

function starGeo(r) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2, rr = i % 2 === 0 ? r : r * 0.45;
    const x = Math.cos(a) * rr, y = -Math.sin(a) * rr;
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  shape.closePath();
  return new THREE.ShapeGeometry(shape);
}

// 상대의 별: 고리 밖을 천천히 도는 금색 별 다섯 점 (TOP_SPEC 6.5). 색만으로 가르지 않게 모양이 별이고, 어두운 테가 밝은 잔디와 눈 위에서도 모양을 지킨다
const STAR5 = Object.freeze({ out: 0.27, r: 0.2, edge: 1.5, y: 0.027, spin: 0.7 });
/** 메시 하나: 바닥에 누운 별 다섯과 그 밑의 테 (색은 꼭짓점에: 다른 표시들과 같은 셰이더 프로그램을 쓴다) */
function starRingGeo() {
  const pos = [], col = [], idx = [], R = RING.radius + STAR5.out;
  for (const [k, c, y] of [[STAR5.edge, INK, 0], [1, GOLD, 0.003]]) for (let n = 0; n < 5; n++) {
    const at = (n / 5) * TAU, o = pos.length / 3, cx = Math.sin(at) * R, cz = Math.cos(at) * R;
    pos.push(cx, y, cz); col.push(c.r, c.g, c.b, paint(1));
    for (let i = 0; i < 10; i++) { const a = at + (i / 10) * TAU, q = STAR5.r * (i % 2 ? 0.48 + (k - 1) * 0.44 : 1 + (k - 1) * 0.5); pos.push(cx + Math.sin(a) * q, y, cz + Math.cos(a) * q); col.push(c.r, c.g, c.b, paint(1)); idx.push(o, o + 1 + i, o + 1 + ((i + 1) % 10)); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('hkCol', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx);
  return alike(g);
}

function nameTexture(text, color) {
  const w = 256, h = 64;
  return canvasTexture(w, h, (g) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(12,14,22,0.78)';
    const r = 14;
    g.beginPath();
    g.moveTo(r, 4); g.lineTo(w - r, 4); g.quadraticCurveTo(w - 4, 4, w - 4, r); g.lineTo(w - 4, h - r); g.quadraticCurveTo(w - 4, h - 4, w - r, h - 4);
    g.lineTo(r, h - 4); g.quadraticCurveTo(4, h - 4, 4, h - r); g.lineTo(4, r); g.quadraticCurveTo(4, 4, r, 4); g.closePath();
    g.fill();
    g.fillStyle = color;
    g.fillRect(4, h - 4 - TAG.stripe, w - 8, TAG.stripe);
    g.fillRect(4, 10, TAG.bar, h - 14 - TAG.stripe);
    g.font = '400 36px "HK UI", "Noto Sans KR", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#ffffff';
    g.fillText(text, w / 2, h / 2 - 3);
  }, { flipY: true, mips: false, aniso: 1 });
}

// 도전 모드의 내 선수: 하얀 판에 별을 단 이름표(늘 보인다 — 높이 px)와 발밑의 금빛 바깥 고리(두께 px).
// 화면 위 topPx(720 기준: 점수판 자리) 안으로 들어가면 발밑으로 옮기고, 거기서 backPx 만큼 더 내려와야 머리 위로 되돌린다 (깜박이지 않게)
const MARK = Object.freeze({ y: 2.35, px: 21 });      // 받을 동료 표시의 자리와 높이: ui/cuelook_hud.js 의 markY · markStrong 과 같게
const ME = Object.freeze({ tagPx: 30, ringPx: 3, ringOut: 0.2, lift: 0.34, overBall: 0.25, topPx: 78, backPx: 26, sidePx: 8 });
/** 금색 고리와 헷갈리는 유니폼 (노랑 · 주황). 두 팀 가운데 하나라도 이러면 내 선수의 바깥 고리는 흰색이다 */
const yellowish = (css) => { const h = new THREE.Color(css).getHSL({}); return h.s > 0.5 && h.l > 0.35 && h.h > 0.085 && h.h < 0.18; };

function meTexture(text) {
  const w = 256, h = 64, gold = '#FFC21A', ink = '#0b0c10';
  let half = 0.5;
  const map = canvasTexture(w, h, (g) => {
    g.font = '400 38px "HK UI", "Noto Sans KR", sans-serif';
    const tw = Math.min(168, g.measureText(text).width), top = 6, box = h - 12, all = box + tw + 24, x0 = (w - all) / 2;
    half = all / 2 / w;
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#ffffff';
    g.fillRect(x0, top, all, box);
    g.fillStyle = ink;
    g.fillRect(x0, top, box, box);
    g.fillStyle = gold;
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = (i / 5 - 0.5) * Math.PI, r = i % 2 ? 7.5 : 17; g.lineTo(x0 + box / 2 + Math.cos(a) * r, h / 2 + 1 + Math.sin(a) * r); }
    g.fill();
    g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = ink;
    g.fillText(text, x0 + box + 12, h / 2 + 2, 168);
  }, { flipY: true, mips: false, aniso: 1 });
  map.userData = { half };        // 판의 반폭 (그림 폭의 몫)
  return map;
}

/** 공용 지오메트리와 재질 (모든 선수가 나눠 쓴다) */
function sharedGeos() { return { chevron: chevronGeo(0.2), star: starGeo(0.09) }; }
function sharedMats() { return { chevron: overlayMat(0xffffff, 1), star: overlayMat(GOLD, 1) }; }

/** 바닥의 표시 하나: 보이는가 · 진하기 (그리는 것은 markbatch.js 의 한 묶음) */
class Mark { constructor(op = 1) { this.visible = false; this.op = op; } }

/** 선수 한 명의 표시 묶음. 고리 · 기력 칸 · 삼각표는 값만 들고, 갈매기 · 별 · 이름표만 물체다 (드물게 보인다) */
class PlayerMarker {
  constructor(geos, mats, team, name, colorHex, me = false, meHex = GOLD) {
    this.color = new THREE.Color(colorHex);
    this.me = me;
    this.tagUp = 0; this.tagX = 0;
    this.far = 0;
    this.group = new THREE.Group();
    this.group.name = 'marker';
    this.ring = new Mark(THIN.opacity);        // 가는 고리와 그 밑의 어두운 테
    this.thick = new Mark(1);                  // 조종 선수의 굵은 고리와 흰 테: 안 반지름 · 두께 · 커짐
    this.thick.r = 0; this.thick.w = 0; this.thick.k = 1;
    this.flashRing = new Mark(0);
    this.pips = [0, 1, 2].map((i) => { const a = Math.PI + (i - 1) * 0.32, m = new Mark(0.9); m.x = Math.sin(a) * (RING.radius + 0.14); m.z = Math.cos(a) * (RING.radius + 0.14); m.on = false; return m; });
    // 조종 선수의 삼각표: 흰 테두리 위에 팀 색. 앞의 선수에게 가려도 보이게 깊이를 보지 않는다
    this.arrow = { visible: false, position: new THREE.Vector3(0, RING.arrowY, 0), scale: new THREE.Vector3(1, 1, 1) };
    this.head = new THREE.Group();     // 머리 위 (카메라를 본다)
    this.chevron = new THREE.Mesh(geos.chevron, mats.chevron);
    this.head.add(this.chevron);
    this.group.add(this.head);
    this.nameTex = me ? meTexture(name) : nameTexture(name, '#' + this.color.getHexString());
    this.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.nameTex, transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));
    this.tag.scale.set(1.1, 0.275, 1);
    this.tag.renderOrder = 10;
    this.group.add(this.tag);
    this.tagHalf = me ? this.nameTex.userData.half : 0.5;
    if (me) { this.meRing = new Mark(1); this.meRing.r = 0; this.meRing.w = 0; this.meColor = new THREE.Color(meHex); }
    this.stars = [];
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Mesh(geos.star, mats.star);
      this.stars.push(s);
      this.group.add(s);
    }
    this.flashT = 0;
    this.team = team;
  }

  dispose() {
    this.tag.material.dispose();
    if (this.nameTex) this.nameTex.dispose();
    if (this.group.parent) this.group.parent.remove(this.group);
  }
}

/** 선수 열 명의 표시 */
export class Markers {
  constructor(ctx) {
    this.ctx = ctx;
    this.geos = null; this.mats = null;
    this.list = []; this.order = []; this.star5 = null;
    this.arcs = new ArcBatch(); this.arrows = new ArrowBatch(4, ARROW_EDGE);
    this.root = new THREE.Group();
    this.root.name = 'player_markers';
    this.root.userData.prewarm = true;        // stage.js 가 미리 짠다
    this.root.add(this.arcs.mesh, this.arrows.mesh);
    this.nameUntil = new Map();      // id → 이 match.tick 까지 이름표
    this.time = 0;
    this._q = new THREE.Quaternion();
    this._cam = new THREE.Vector3(); this._back = new THREE.Vector3(); this._v1 = new THREE.Vector3(); this._v2 = new THREE.Vector3();
    // 사람의 안내 (PLAY3 2.9)
    this.cue = { pass: { to: -1, strong: false }, tackle: { to: -1, level: 0, by: '' }, glide: null, ctrl: -1, popT0: -1e9, tick: -1, meetA: 0, tackA: 0, passA: 0, mx: 0.001, mz: 0.001 };
    this.cues = null;
    this.cross = null;                        // 크로스의 고리 (fx/flightpath.js CrossMark — 경기에서만 받는다, Chars 가 넣는다)
  }

  setCross(mark) { this.cross = mark; }

  /** 사람의 안내 셋: 받을 동료의 고리 · 만날 자리 · 태클 반원 (어두운 테 + 색) */
  _buildCues(L) {
    const C = L.color;
    this.cue.glide = new this.ctx.cueHud.Glide(L.pass.moveTicks);
    const make = (list, color) => ({ visible: false, x: 0, z: 0, rot: 0, scale: 1, r: 0, w: 0, far: 0.1, face: 1, back: 0.5, list, color: new THREE.Color(color) });
    this.cueInk = new THREE.Color(C.ink);
    const n = L.meet.dashes, dash = Array.from({ length: n }, (_, i) => [((i + 0.2) / n) * TAU, (0.6 / n) * TAU]);
    this.cues = { pass: make([[0, TAU]], C.pass), meet: make(dash, C.meet), tackle: make([[-Math.PI / 2, Math.PI]], C.tackle), order: null };
    this.cues.order = [this.cues.pass, this.cues.meet, this.cues.tackle];
  }

  /** 그 자리에서 1 m 가 화면의 몇 px 인가, 바닥이 눌려 보이는 몫 (위에서 볼수록 1) */
  _ppm(x, z, out) {
    const st = this.ctx.stage, cam = st && st.camera;
    const H = (st && ((st.box && st.box.h) || (st.size && st.size.h))) || REF_H;      // 재 둔 높이: 프레임마다 화면에 묻지 않는다 (gfx/stage.js)
    out.H = H; out.ppm = 34; out.tilt = 0.66;
    if (!cam || !cam.isPerspectiveCamera) return out;
    const dx = this._cam.x - x, dy = this._cam.y, dz = this._cam.z - z;
    const d = Math.max(1, hyp3(dx, dy, dz));
    out.ppm = H / (2 * d * Math.tan((cam.fov * Math.PI) / 360));
    out.tilt = Math.min(1, Math.max(0.25, Math.abs(dy) / d));
    return out;
  }

  /** (x, y, z) 에 뜬 폭 w · 높이 h px 의 표시가 화면에서 공을 덮는가 */
  _overBall(cam, S, x, y, z, w, h, ball) {
    const a = this._v1, b = this._v2;
    a.set(x, y, z).project(cam);
    b.set(ball.x, ball.y, ball.z).project(cam);
    if (b.z > 1) return false;
    const r = Math.max(5, 0.16 * S.ppm);
    return Math.abs(a.x - b.x) * 0.5 * S.H * (cam.aspect || 1.6) < w / 2 + r && Math.abs(a.y - b.y) * 0.5 * S.H < h + r;
  }

  /** 화면에서 px(720 기준, 작은 화면에서도 그만큼) 두께로 보이는 바닥 고리의 두께 (m) */
  _width(px, S) { return Math.min(CTRL.ringMax, Math.max(CTRL.ringMin, (px * Math.max(1, S.H / REF_H)) / (S.ppm * S.tilt))); }

  _arc(c, r, w) { c.r = r; c.w = w; }

  /** 받을 동료 · 만날 자리 · 태클 반원을 match 의 hint 에서 (사람 팀이 없으면 모두 숨긴다) */
  _syncCues(match, pos) {
    const U = this.cue, S = this._s || (this._s = {});
    const tick = match.tick | 0;
    const dt = U.tick < 0 ? 1 : Math.min(8, Math.max(0, tick - U.tick));
    U.tick = tick;
    const ht = humanTeam(match);
    const T = ht >= 0 ? match.teams[ht] : null;
    const h = T && T.hint && match.phase === 'play' && !match.cine ? T.hint : null;
    const me = T && T.ctrl >= 0 ? match.players[T.ctrl] : null;
    if (T && T.ctrl !== U.ctrl) { if (U.ctrl >= 0 && T.ctrl >= 0) U.popT0 = tick; U.ctrl = T.ctrl; }
    const F = this.ctx.cueHud, L = F && F.CUE_HUD;
    if (!L) return;                              // HUD 를 받지 않은 장면 (도감 · 자세 시험)
    if (!this.cues) this._buildCues(L);
    const Q = this.cues;
    // 받을 동료 (조종이 이미 넘어간 선수에게는 굵은 고리가 있으므로 겹쳐 그리지 않는다)
    F.passCue(match, U.pass);
    const to = U.pass.to, at = to >= 0 ? pos(to) : null;
    U.glide.step(tick, to, at ? at.x : 0, at ? at.z : 0);
    const showP = !!at && !(T && T.ctrl === to);
    Q.pass.visible = showP;
    if (showP) {
      this._ppm(U.glide.x, U.glide.z, S);
      const P = L.pass, strong = U.pass.strong;
      const beat = strong ? 1 + 0.05 * Math.sin(this.time * 14) : 1;
      this._arc(Q.pass, P.radius, this._width(strong ? P.ringPx * 1.5 : P.ringPx, S));
      Q.pass.x = U.glide.x; Q.pass.z = U.glide.z;
      Q.pass.scale = beat;
      Q.pass.face = strong ? 1 : P.faint;
      Q.pass.back = Q.pass.face * 0.5;
    }
    // 만날 자리: 크로스의 낙하지점 고리가 바로 옆에 있으면 그것으로 넉넉하다
    const M = L.meet;
    let on = !!(h && h.rv);
    if (on) { U.mx = h.rvX; U.mz = h.rvZ; }
    if (on && this.cross && this.cross.on && hyp2(this.cross.group.position.x - h.rvX, this.cross.group.position.z - h.rvZ) < M.nearCross) on = false;
    U.meetA = Math.min(1, Math.max(0, U.meetA + ((on ? 1 : -1) * dt) / M.fadeTicks));
    Q.meet.visible = U.meetA > 0.01;
    if (Q.meet.visible) {
      this._ppm(U.mx, U.mz, S);
      this._arc(Q.meet, M.radius, this._width(M.px, S));
      Q.meet.x = U.mx; Q.meet.z = U.mz;
      Q.meet.rot = this.time * M.spin;
      Q.meet.face = U.meetA;
      Q.meet.back = U.meetA * 0.45;
    }
    // 태클 반원: 상대의 발밑, 트인 쪽이 아니라 내가 선 쪽
    const K = L.tackle;
    F.tackleCue(match, U.tackle);
    const q = U.tackle.to >= 0 ? pos(U.tackle.to) : null;
    const want = q ? (U.tackle.level === 2 ? 1 : K.faint) : 0;
    const step = dt / K.fadeTicks;
    U.tackA += Math.min(step, Math.max(-step, want - U.tackA));
    if (q && me) {
      const mp = pos(me.id);
      Q.tackle.x = q.x; Q.tackle.z = q.z;
      Q.tackle.rot = Math.atan2(mp.x - q.x, mp.z - q.z);
      this._ppm(q.x, q.z, S);
      this._arc(Q.tackle, K.radius, this._width(K.px, S));
      Q.tackle.scale = U.tackle.level === 2 ? 1 + 0.06 * Math.sin(this.time * 18) : 1;
    }
    Q.tackle.visible = U.tackA > 0.01;
    Q.tackle.face = U.tackA;
    Q.tackle.back = U.tackA * U.tackA * 0.5;       // 옅을 때 어두운 테가 붉은색을 갈색으로 만들지 않게
  }

  /** crossAim 사건: 떨어질 자리의 고리와 받을 선수의 표시를 찬 틱부터 */
  crossAim(ev, match) {
    const p = match.players[ev.by], t = p && match.teams[p.team];
    if (this.cross) this.cross.start(ev, (t && t.colors && t.colors.primary) || '#FFFFFF');
  }

  crossStop() { if (this.cross) this.cross.stop(); }

  /** 경기 시작: 선수마다 묶음을 만든다. names[i], colors[i] */
  begin(match, names) {
    this.end();
    if (!this.geos) { this.geos = sharedGeos(); this.mats = sharedMats(); }
    const meHex = match.teams.some((t) => yellowish((t.colors && t.colors.primary) || '#ffffff')) ? 0xffffff : GOLD;
    for (let pI = 0, pS = match.players; pI < pS.length; pI++) { const p = pS[pI];
      const t = match.teams[p.team];
      const who = this.ctx.data && this.ctx.data.whoOf ? this.ctx.data.whoOf(match, p) : null;
      const m = new PlayerMarker(this.geos, this.mats, p.team, names[p.id] || p.heroId, (t.colors && t.colors.primary) || '#ffffff', !!who && who.kind === 'custom', meHex);
      this.list.push(m);
      this.root.add(m.group);
    }
    this.order = this.list.slice();
    this._star(match);
    const parent = this.ctx.stage && this.ctx.stage.groups ? this.ctx.stage.groups.markers : null;
    if (parent && this.root.parent !== parent) parent.add(this.root);
    this.nameUntil.clear();
    if (this.cross) this.cross.clear();
    const U = this.cue;
    U.ctrl = -1; U.popT0 = -1e9; U.tick = -1; U.meetA = 0; U.tackA = 0; if (U.glide) U.glide.reset();
  }

  /** 별이 있는 경기에서만: 상대의 별(5 ~ 9번)의 고리에 별 다섯 점. 불러오는 동안 한 번 만든다 */
  _star(match) {
    const c = this.ctx.stage && this.ctx.stage.context, id = c && c.mode === 'career' && c.career ? c.career.star : undefined;
    if (!Number.isInteger(id) || !match.players[id]) return;
    const mesh = new THREE.Mesh(starRingGeo(), overlayMat(0xffffff, 1));
    mesh.name = 'star_ring'; mesh.renderOrder = 1;
    this.star5 = { id, mesh };
    this.root.add(mesh);
  }

  end() {
    if (this.star5) { const q = this.star5.mesh; this.star5 = null; this.root.remove(q); q.geometry.dispose(); q.material.dispose(); }
    for (const m of this.list) m.dispose();
    this.list.length = 0; this.order.length = 0;
    if (this.cross) this.cross.clear();
    this.arcs.begin(); this.arcs.end(); this.arrows.n = 0; this.arrows.end();
  }

  showName(id, match) { this.nameUntil.set(id, match.tick + NAME_TICKS); }

  gaugeFlash(id) { const m = this.list[id]; if (m) m.flashT = 0.45; }

  /** 프레임마다: pos(id) → 배우 뿌리의 세계 자리, headY(id) → 머리 꼭대기 높이 */
  sync(match, frame, pos, headTop) {
    if (!this.list.length) return;
    const cam = this.ctx.stage && this.ctx.stage.camera;
    if (cam) { cam.getWorldQuaternion(this._q); cam.getWorldPosition(this._cam); }
    const back = this._back.set(0, 0, 1).applyQuaternion(this._q);
    const phaseAll = match.phase === 'intro' || match.phase === 'kickoff';
    const ball = match.ball;
    const show = match.phase !== 'ended';
    this.root.visible = show;
    if (this.cross) this.cross.sync((frame.worldDt ?? frame.dt) * 60, frame.dt * 60);
    const tp = this.ctx.ui && this.ctx.ui.touch, pad = tp && tp.visible && typeof tp.corner === 'function' ? tp.corner() : null;      // 터치 단추 묶음의 왼쪽 위 (화면의 몫)
    const crossTo = this.cross && this.cross.on ? this.cross.to : -1;
    this._syncCues(match, pos);
    const mine = humanTeam(match), U = this.cue, S = this._s;
    const pop = popScale((match.tick | 0) - U.popT0);
    const hd = mine >= 0 && match.teams[mine].hint ? match.teams[mine].hint.hd : -1;
    for (let pI = 0, pS = match.players; pI < pS.length; pI++) { const p = pS[pI];
      const m = this.list[p.id];
      if (!m) continue;
      const team = match.teams[p.team];
      const at = pos(p.id);
      m.group.position.set(at.x, 0, at.z);
      const out = p.state === 'out';
      const ctrl = team.ctrl === p.id;
      const visible = !out && p.state !== 'emote' && !match.goalScene;      // 골 장면(gfx/goalview.js)에서는 달려오는 사람의 고리도 걷는다
      m.ring.visible = visible && !ctrl;
      m.thick.visible = visible && ctrl;
      this._ppm(at.x, at.z, S);
      if (m.thick.visible) { m.thick.w = this._width(CTRL.ringPx, S); m.thick.r = RING.radius + 0.06; m.thick.k = p.team === mine ? pop : 1; }
      // 궁극기를 쓸 수 있는 주장: 고리가 숨쉰다
      const ultReady = p.isCaptain && team.hint && team.hint.ult;
      m.thick.op = ultReady ? 0.7 + 0.3 * Math.sin(this.time * 10) : 1;
      // 기력 칸
      const ki = Math.floor(p.ki + 1e-6), noKi = !!this.ctx.cueHud && this.ctx.cueHud.plainTeam(match, p.team);
      for (let i = 0; i < 3; i++) {
        m.pips[i].visible = visible && !noKi && (ctrl || ki > 0);
        m.pips[i].on = i < ki;
      }
      // 번쩍임
      if (m.flashT > 0) { m.flashT = Math.max(0, m.flashT - frame.dt); }
      const wait = crossTo === p.id && visible;                  // 크로스를 받을 선수: 발밑의 둘째 고리가 숨쉰다
      const flash = m.flashT > 0 && visible && !noKi;            // 기력이 찬 번쩍임: 골 장면과 기력 칸이 없는 경기(도전 모드)에는 없다
      m.flashRing.op = flash ? (m.flashT / 0.45) * 0.9 : wait ? 0.55 + 0.35 * Math.sin(this.time * 14) : 0;
      m.flashRing.visible = flash || wait;
      // 화살표
      // (머리 위에 게이지 · 헤딩 창 · 받을 동료 표시가 서는 동안은 숨긴다 — 같은 자리에 둘을 겹치지 않는다)
      const top = headTop(p.id);
      const busy = p.team === mine && ((p.state === 'charge' && p.sub === 'shot') || hd >= 0 || U.pass.to === p.id);
      m.arrow.visible = visible && ctrl && match.phase === 'play' && !match.cine && !busy;
      if (m.arrow.visible) {
        const u = (Math.max(1, S.H / REF_H) / S.ppm) * (p.team === mine ? pop : 1), A = CTRL.arrowPx;
        m.arrow.position.y = Math.max(RING.arrowY - 0.25, top + CTRL.arrowLift - 0.1) + 0.05 * Math.sin(this.time * 5);
        m.arrow.scale.set(A[0] * u, A[1] * u, 1);
        if (cam && ball && !ball.hidden && this._overBall(cam, S, at.x, m.arrow.position.y, at.z, A[0] * (S.H / REF_H), A[1] * (S.H / REF_H), ball)) m.arrow.visible = false;      // 공을 가리는 동안은 비운다
      }
      // 머리 위 묶음
      m.head.position.y = 0;
      if (cam) m.head.quaternion.copy(this._q);
      // 갈매기는 상대 팀(과 관전)의 받을 선수에게만: 사람 팀은 파란 고리와 머리 위 표시가 맡는다
      const receiver = ((ball.pass && ball.pass.to === p.id) || wait) && match.phase === 'play' && p.team !== mine;
      m.chevron.visible = !!receiver && !match.goalScene;
      m.chevron.position.set(0, Math.max(CHEVRON_Y, top + 0.2) + 0.05 * Math.sin(this.time * 8), 0);
      // FOOTBALL2 4.5 (S5): 슛 게이지는 HUD 막대(ui/hudhelp.js) 하나만 (발밑 고리는 그대로)
      // 이름표 (삼각표가 선 조종 선수는 그 위의 흰 판이 이름을 말한다: 어두운 판을 겹치지 않는다)
      const nameOn = phaseAll || (!match.goalScene && (this.nameUntil.get(p.id) ?? -1) > match.tick);
      m.tag.visible = nameOn && !out && !m.arrow.visible && S.ppm * m.tag.scale.y * TAG_EM >= TAG_MIN_PX * Math.max(1, S.H / REF_H);
      m.tag.position.set(0, top + (m.arrow.visible ? 0.85 : 0.42), 0);
      if (m.tag.visible && pad && cam) {
        const v = this._v1.set(at.x, m.tag.position.y, at.z).project(cam), w = (m.tag.scale.x * S.ppm) / S.H / cam.aspect;      // 터치 단추 밑에 걸치는 이름은 읽히지 않고 단추의 글자만 어지럽힌다
        if ((v.x + 1 + w) / 2 > pad.x && (1 - v.y) / 2 > pad.y - 0.02) m.tag.visible = false;
      }
      if (m.me) {
        const px = Math.max(1, S.H / REF_H), s = (ME.tagPx * px) / S.ppm, on = !out && match.phase !== 'goal' && match.phase !== 'halftime' && !match.goalScene && !match.cine;
        m.tag.visible = on && !(this.ctx.ui && this.ctx.ui.drill && this.ctx.ui.drill.yard);      // 훈련장: 내 이름은 과녁을 가리지 않는다
        m.meRing.visible = on && visible;
        if (on) {
          m.tag.scale.set(s * 4, s, 1);
          m.tag.center.x = 0.5;
          const low = m.arrow.visible ? m.arrow.position.y + (CTRL.arrowPx[1] * px) / S.ppm + s * 0.6 : top + ME.lift + s * 0.5;
          m.tagUp += ((U.pass.to === p.id && !m.arrow.visible ? 1 : 0) - m.tagUp) * Math.min(1, frame.dt * 14);      // 받을 동료의 파란 표시(ui/hudhelp.js) 위로 비켜 선다
          m.tag.position.y = low + Math.max(0, MARK.y + (MARK.px * px) / S.ppm + s * 0.6 - low) * m.tagUp;
          if (cam) {
            const v = this._v1.set(at.x, m.tag.position.y + s / 2, at.z).project(cam);
            m.tagLow = (1 - v.y) * 0.5 * S.H < (ME.topPx + (m.tagLow ? ME.backPx : 0)) * px;
            if (m.tagLow && (p.state === 'charge' || p.state === 'kick')) m.tag.visible = false;      // 발밑의 슛 막대가 그 자리를 쓰는 동안은 비킨다
            if (m.tagLow) m.tag.position.y = -((RING.radius + ME.ringOut) * S.tilt + s * 0.6) / Math.max(0.35, Math.sqrt(1 - S.tilt * S.tilt));
            // 화면 옆 끝에 선 동안에도 이름이 다 보이게 안쪽으로 민다 (선수가 화면 밖이면 그대로 따라 나간다)
            const W = S.H * (cam.aspect || 1.6), x = (v.x + 1) * 0.5 * W, half = m.tagHalf * s * 4 * S.ppm, room = half + ME.sidePx * px;
            const cx = x < -half || x > W + half ? x : Math.min(Math.max(x, room), W - room);
            m.tag.center.x = 0.5 - (cx - x) / (s * 4 * S.ppm);
            m.tagX = cx - x;                                    // ui/hudhelp.js 의 _meBox 도 이만큼 옮겨 잰다
            // 의성어('뻥!')가 이름 위에 뜨는 동안은 비켜 준다
            const fx = this.ctx.fx && this.ctx.fx.screen, y = (1 - v.set(at.x, m.tag.position.y, at.z).project(cam).y) * 0.5 * S.H, hh = s * S.ppm * 0.5;
            if (fx && fx.wordTop && fx.wordTop(cx - half, cx + half, y - hh, y + hh) < Infinity) m.tag.visible = false;
          }
          m.tag.material.opacity = cam && ball && !ball.hidden && this._overBall(cam, S, at.x, m.tag.position.y - s / 2, at.z, 110 * px, ME.tagPx * px, ball) ? ME.overBall : 1;
          m.meRing.r = RING.radius + ME.ringOut; m.meRing.w = this._width(ME.ringPx, S);
        }
      }
      if (this.star5 && this.star5.id === p.id) {                // 상대의 별: 다른 고리와 함께 숨고 함께 나온다
        const q = this.star5.mesh;
        q.visible = visible;
        if (visible) { q.position.set(at.x, STAR5.y, at.z); q.rotation.y = this.time * STAR5.spin; }
      }
      // 넉다운의 별
      const down = p.state === 'down';
      for (let i = 0; i < 3; i++) {
        const s = m.stars[i];
        s.visible = down;
        if (!down) continue;
        const a = this.time * 4 + (i * Math.PI * 2) / 3;
        s.position.set(Math.cos(a) * 0.35, 0.45 + 0.05 * Math.sin(a * 2), Math.sin(a) * 0.35);
        if (cam) s.quaternion.copy(this._q);
      }
      m.group.visible = m.tag.visible || m.chevron.visible || down;      // 보일 것이 없으면 three 가 들르지 않는다
      m.far = -(at.x * back.x + at.z * back.z);      // 카메라가 보는 쪽으로의 거리 (three 가 겹친 것을 세우는 차례와 같다)
    }
    this._draw();
  }

  /** 바닥의 고리와 머리 위 삼각표를 두 묶음에 담는다: 어두운 테 → 고리 → 굵은 고리 · 기력 칸 → 안내의 테 → 안내, 한 겹 안에서는 먼 것부터 */
  _draw() {
    const A = this.arcs, V = this.arrows, L = this.order, R = RING.radius, X = this.cross;
    for (let i = 1; i < L.length; i++) { const m = L[i]; let j = i - 1; while (j >= 0 && L[j].far < m.far) { L[j + 1] = L[j]; j -= 1; } L[j + 1] = m; }
    const at = X ? X.group.position : null, far = at ? -(at.x * this._back.x + at.z * this._back.z) : -Infinity;
    let x = 0;                                                 // 낙하지점의 고리를 이 겹까지 담았다
    A.begin(); V.begin(this._q);
    for (let mI = 0, mS = L; mI < mS.length; mI++) { const m = mS[mI];
      if (x < 1 && far > m.far) { X.draw(A, 1); x = 1; }
      if (m.ring.visible) { const g = m.group.position; A.arc(g.x, 0.018, g.z, R - THIN.width - THIN.back, R + THIN.back, 0, TAU, INK, THIN.backOpacity); }
    }
    if (X && x < 1) { X.draw(A, 1); x = 1; }
    for (let mI = 0, mS = L; mI < mS.length; mI++) { const m = mS[mI];
      const g = m.group.position, T = m.thick;
      if (x < 2 && far > m.far) { X.draw(A, 2); x = 2; }
      if (m.ring.visible) A.arc(g.x, 0.02, g.z, R - THIN.width, R, 0, TAU, m.color, THIN.opacity);
      if (m.flashRing.visible) A.arc(g.x, 0.02, g.z, R + 0.04, R + 0.2, 0, TAU, WHITE, m.flashRing.op);
      if (T.visible) A.arc(g.x, 0.021, g.z, (T.r - T.w * 1.3) * T.k, (T.r + T.w * 0.3) * T.k, 0, TAU, WHITE, 1);
    }
    if (X && x < 2) { X.draw(A, 2); x = 2; }
    for (let mI = 0, mS = L; mI < mS.length; mI++) { const m = mS[mI];
      const g = m.group.position, T = m.thick, E = m.meRing;
      if (x < 3 && far > m.far) { X.draw(A, 3); x = 3; }
      if (T.visible) A.arc(g.x, 0.024, g.z, (T.r - T.w) * T.k, T.r * T.k, 0, TAU, m.color, T.op);
      for (let i = 0; i < 3; i++) { const q = m.pips[i]; if (q.visible) A.arc(g.x + q.x, 0.025, g.z + q.z, 0, 0.055, 0, TAU, q.on ? m.color : DIM, q.on ? 1 : 0.55); }
      if (E && E.visible) A.arc(g.x, 0.026, g.z, E.r - E.w, E.r, 0, TAU, m.meColor, 1);
      if (m.arrow.visible) V.put(g.x, m.arrow.position.y, g.z, m.arrow.scale.x, m.arrow.scale.y, WHITE, m.color);
    }
    if (X && x < 3) X.draw(A, 3);
    if (this.cues) {
      const C = this.cues.order, z = this._back;
      for (const c of C) c.far = -(c.x * z.x + c.z * z.z);
      for (let i = 1; i < C.length; i++) { const c = C[i]; let j = i - 1; while (j >= 0 && C[j].far < c.far) { C[j + 1] = C[j]; j -= 1; } C[j + 1] = c; }
      for (const c of C) this._cue(c, false);                  // 세 안내가 겹쳐도 색은 모든 테의 위에
      for (const c of C) this._cue(c, true);
    }
    A.end(); V.end();
  }
  _cue(c, face) {
    if (!c.visible) return;
    const A = this.arcs, k = c.scale, r = c.r, w = c.w;
    if (face) for (const [a, span] of c.list) A.arc(c.x, 0.034, c.z, (r - w) * k, r * k, a + c.rot, span, c.color, c.face);
    else for (const [a, span] of c.list) A.arc(c.x, 0.03, c.z, (r - w * 1.35) * k, (r + w * 0.35) * k, a + c.rot, span, this.cueInk, c.back);
  }

  update(dt) { this.time += dt; }

  dispose() {
    this.end();
    if (this.cross) this.cross.dispose();
    this.cues = null;
    if (this.root.parent) this.root.parent.remove(this.root);
    if (this.geos) { for (const g of [...Object.values(this.geos), ...Object.values(this.mats)]) g.dispose(); this.geos = this.mats = null; }
    this.arcs.dispose(); this.arrows.dispose();
    disposeObject(this.root);
  }
}
