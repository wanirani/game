// src/gfx/chars/markers.js — 경기장 위 표시 (ARCHITECTURE 12.3절, GDD 17.1). 담당 gfx-chars.
// 발밑 고리(조종 선수는 굵게) · 기력 칸 · 머리 위 화살표 · 패스 받을 선수의 갈매기 · 슛 충전 막대 · 이름표 · 넉다운의 별 셋 ·
// 기력이 찬 순간의 고리 번쩍임 · 크로스의 낙하지점 고리(찬 틱부터 닿을 때까지 줄어든다)와 받을 선수의 표시. 모두 stage.groups.markers 에 붙고 세계 좌표로 움직인다 (배우의 크기를 따르지 않는다).
// PLAY3 2.9 (사람 팀만. 대상 · 진하기의 셈과 색은 ui/cuelook_hud.js 가 ctx.cueHud 로 넣어 준다 — gfx 는 ui 를 들여오지 않는다): 조종 선수의 고리는 화면에서 3 px 이상이고 조종이 바뀌면 12틱 커졌다 줄어든다 ·
// 패스를 누르면 갈 동료의 파란 고리(공을 가진 동안 늘) · 받기 도움이 이끄는 자리의 점선 고리 · 태클이 닿는 상대 발밑의 붉은 반원.
// 머리 위의 px 크기 표시(받을 동료 · 헤딩 창 · 단추 이름)는 ui/hudhelp.js 가 DOM 으로 그린다.

import * as THREE from '../three.js';
import { canvasTexture, disposeObject } from '../gltf.js';
import { BALANCE } from '../../data/index.js';

const RING = BALANCE.hud.controlRing;           // { radius, width, arrowY }
const CHEVRON_Y = BALANCE.hud.passTargetChevronY;
const BAR = BALANCE.hud.chargeBar;              // { width, height, offsetY }
const NAME_TICKS = 90;
const GOLD = new THREE.Color('#FFD23F');
const DIM = new THREE.Color(0x30323a);
// 조종 선수: 발밑 고리(화면에서 px 이상) + 머리 위 삼각표. 조종이 바뀌면 popTicks 동안 커졌다 줄어든다
const CTRL = Object.freeze({ ringPx: 3.4, ringMin: 0.1, ringMax: 0.3, popTicks: 12, popScale: 0.6, arrowPx: Object.freeze([19, 14]), arrowLift: 0.3 });
// 다른 선수의 가는 고리 (팀 색이 어두운 테에 묻혀 갈색으로 보이지 않게)
// 어두운 테는 얼음 위의 하늘색 팀에게 꼭 있어야 한다 (0.02 · 0.34 에서는 고리가 얼음에 묻혔다)
const THIN = Object.freeze({ width: 0.075, back: 0.045, backOpacity: 0.62, opacity: 0.95 });
const RING_BACK = Object.freeze({ color: 0x0b0d14, opacity: 0.42 });
const REF_H = BALANCE.hud.refHeight;
const TAG_MIN_PX = 11;                  // 이름표의 글자가 이보다 작게 보이면 읽을 수 없다 → 그리지 않는다 (카드가 이름을 보인다)
const TAG_EM = 36 / 64;                 // 이름표 그림에서 글자의 높이 몫
/** 이름표: 팀 색 띠(아래) · 팀 색 막대(왼쪽) 의 두께 (px, 256×64 그림) */
const TAG = Object.freeze({ stripe: 9, bar: 12 });

function flatRing(r0, r1, seg = 40) {
  const g = new THREE.RingGeometry(r0, r1, seg, 1);
  g.rotateX(-Math.PI / 2);
  return g;
}

/** 바닥의 호 묶음: list = [[a0, a1], …] (라디안, 0 = +Z). 안 · 밖 반지름은 setArcs 로 바꾼다 — 두께를 화면의 px 에 맞춘다 */
function arcGeo(list, segPer) {
  const ang = [];
  for (const [a0, a1] of list) for (let i = 0; i < segPer; i++) ang.push(a0 + ((a1 - a0) * i) / segPer, a0 + ((a1 - a0) * (i + 1)) / segPer);
  const quads = ang.length / 2;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(quads * 12), 3));
  const idx = [];
  for (let i = 0; i < quads; i++) { const k = i * 4; idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
  g.setIndex(idx);
  const up = new Float32Array(quads * 12);
  for (let i = 1; i < up.length; i += 3) up[i] = 1;
  g.setAttribute('normal', new THREE.Float32BufferAttribute(up, 3));     // 법선이 없으면 다른 셰이더 변형이 된다
  g.userData = { ang, r0: 0, r1: 0 };
  return g;
}

function setArcs(g, r0, r1) {
  const u = g.userData;
  if (Math.abs(u.r0 - r0) < 0.003 && Math.abs(u.r1 - r1) < 0.003) return;
  u.r0 = r0; u.r1 = r1;
  const at = g.attributes.position, a = at.array;
  for (let i = 0, k = 0; i < u.ang.length; i++) {
    const s = Math.sin(u.ang[i]), c = Math.cos(u.ang[i]);
    a[k++] = s * r0; a[k++] = 0; a[k++] = c * r0;
    a[k++] = s * r1; a[k++] = 0; a[k++] = c * r1;
  }
  at.needsUpdate = true;
}

/** 사람 팀의 번호 (없으면 −1) */
function humanTeam(m) {
  for (let i = 0; i < m.teams.length; i++) if (m.teams[i] && m.teams[i].human >= 0) return i;
  return -1;
}

/** 조종이 바뀐 뒤 age 틱의 크기: 커졌다 줄어든다 */
function popScale(age) { return age >= 0 && age < CTRL.popTicks ? 1 + CTRL.popScale * Math.sin((Math.PI * (age + 1)) / (CTRL.popTicks + 1)) : 1; }

const FULL = Object.freeze([[0, Math.PI * 2]]);
const dashList = (n) => Array.from({ length: n }, (_, i) => [((i + 0.2) / n) * Math.PI * 2, ((i + 0.8) / n) * Math.PI * 2]);

function arcMesh(geo, color, order, y) {
  const m = new THREE.Mesh(geo, overlayMat(color, 1));
  m.frustumCulled = false;               // 반지름이 프레임마다 바뀐다
  m.renderOrder = order;
  m.position.y = y;
  return m;
}

function overlayMat(color, opacity = 1) {
  // 앞면만: 바닥의 고리는 위를, 머리 위의 표시는 카메라를 본다 (두 면이면 셰이더 프로그램이 따로 든다)
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, depthTest: true, toneMapped: false });
}

/** 아래를 가리키는 삼각표: 폭 1 · 높이 1, 꼭짓점이 원점 (카메라를 보는 머리 묶음에 붙는다). grow 만큼 사방으로 넓힌 것은 테두리 */
function arrowGeo(grow) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5 - grow, 1 + grow * 0.7, 0, 0, -grow * 1.5, 0, 0.5 + grow, 1 + grow * 0.7, 0], 3));
  g.computeVertexNormals();
  return g;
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

/** 공용 지오메트리 (모든 선수가 나눠 쓴다) */
function sharedGeos() {
  return {
    ringThin: flatRing(RING.radius - THIN.width, RING.radius),
    ringThick: arcGeo(FULL, 48),
    ringThickBack: arcGeo(FULL, 48),
    ringFlash: flatRing(RING.radius + 0.04, RING.radius + 0.2),
    // 팀 고리 밑의 어두운 테: 흰색 · 노랑 같은 밝은 팀 색도 밝은 바닥(얼음 · 모래)에서 또렷하게
    ringBack: flatRing(RING.radius - THIN.width - THIN.back, RING.radius + THIN.back),
    pip: new THREE.CircleGeometry(0.055, 10).rotateX(-Math.PI / 2),
    arrow: arrowGeo(0),
    arrowBack: arrowGeo(0.17),
    chevron: chevronGeo(0.2),
    star: starGeo(0.09),
    bar: new THREE.PlaneGeometry(1, 1),
  };
}

/** 선수 한 명의 표시 묶음 */
class PlayerMarker {
  constructor(geos, team, name, colorHex, me = false, meHex = GOLD) {
    this.color = new THREE.Color(colorHex);
    this.me = me;
    this.tagUp = 0; this.tagX = 0;
    this.group = new THREE.Group();
    this.group.name = 'marker';
    this.ring = new THREE.Mesh(geos.ringThin, overlayMat(this.color, THIN.opacity));
    this.ringThick = arcMesh(geos.ringThick, this.color, 3, 0.024);
    this.ringThickBack = arcMesh(geos.ringThickBack, 0xffffff, 2, 0.021);
    this.flashRing = new THREE.Mesh(geos.ringFlash, overlayMat(0xffffff, 0));
    this.ringBack = new THREE.Mesh(geos.ringBack, overlayMat(RING_BACK.color, THIN.backOpacity));
    this.ringBack.position.y = 0.018;
    this.ringBack.renderOrder = 1;
    this.group.add(this.ringBack, this.ringThickBack, this.ringThick);
    for (const m of [this.ring, this.flashRing]) { m.position.y = 0.02; m.renderOrder = 2; this.group.add(m); }
    this.pips = [];
    for (let i = 0; i < 3; i++) {
      const pip = new THREE.Mesh(geos.pip, overlayMat(0xffffff, 0.9));
      const a = Math.PI + (i - 1) * 0.32;
      pip.position.set(Math.sin(a) * (RING.radius + 0.14), 0.025, Math.cos(a) * (RING.radius + 0.14));
      pip.renderOrder = 3;
      this.pips.push(pip);
      this.group.add(pip);
    }
    this.head = new THREE.Group();     // 머리 위 (카메라를 본다)
    this.group.add(this.head);
    // 조종 선수의 삼각표: 흰 테두리 위에 팀 색. 앞의 선수에게 가려도 보이게 깊이를 보지 않는다
    this.arrow = new THREE.Group();
    const back = new THREE.Mesh(geos.arrowBack, overlayMat(0xffffff, 1)), face = new THREE.Mesh(geos.arrow, overlayMat(this.color, 1));
    for (const [m, o] of [[back, 8], [face, 9]]) { m.material.depthTest = false; m.renderOrder = o; this.arrow.add(m); }
    face.position.z = 0.002;
    this.arrow.position.y = RING.arrowY;
    this.group.add(this.arrow);
    this.chevron = new THREE.Mesh(geos.chevron, overlayMat(0xffffff, 1));
    this.head.add(this.chevron);
    this.barBg = new THREE.Mesh(geos.bar, overlayMat(0x0b0d14, 0.75));
    this.barPerfect = new THREE.Mesh(geos.bar, overlayMat(GOLD, 0.55));
    this.barFill = new THREE.Mesh(geos.bar, overlayMat(0xffffff, 1));
    const bw = (BAR.width / 64) * 0.7, bh = (BAR.height / 8) * 0.09;
    this.barW = bw;
    this.barBg.scale.set(bw + 0.03, bh + 0.03, 1);
    this.barFill.scale.set(bw, bh, 1);
    this.barPerfect.scale.set(bw, bh, 1);
    this.barFill.position.z = 0.002;
    this.barPerfect.position.z = 0.001;
    this.bar = new THREE.Group();
    this.bar.add(this.barBg, this.barPerfect, this.barFill);
    this.head.add(this.bar);
    this.nameTex = me ? meTexture(name) : nameTexture(name, '#' + this.color.getHexString());
    this.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.nameTex, transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));
    this.tag.scale.set(1.1, 0.275, 1);
    this.tag.renderOrder = 10;
    this.group.add(this.tag);
    this.tagHalf = me ? this.nameTex.userData.half : 0.5;
    if (me) { this.meGeo = arcGeo(FULL, 48); this.meRing = arcMesh(this.meGeo, meHex, 3, 0.026); this.group.add(this.meRing); }
    this.stars = [];
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Mesh(geos.star, overlayMat(GOLD, 1));
      this.stars.push(s);
      this.group.add(s);
    }
    this.flashT = 0;
    this.team = team;
  }

  dispose() {
    this.group.traverse((o) => { if (o.material) { o.material.dispose(); } });
    if (this.nameTex) this.nameTex.dispose();
    if (this.meGeo) this.meGeo.dispose();
    if (this.group.parent) this.group.parent.remove(this.group);
  }
}

/** 선수 열 명의 표시 */
export class Markers {
  constructor(ctx) {
    this.ctx = ctx;
    this.geos = null;
    this.list = [];
    this.root = new THREE.Group();
    this.root.name = 'player_markers';
    this.root.userData.prewarm = true;        // stage.js 가 미리 짠다
    this.nameUntil = new Map();      // id → 이 match.tick 까지 이름표
    this.time = 0;
    this._q = new THREE.Quaternion();
    this._cam = new THREE.Vector3();
    // 사람의 안내 (PLAY3 2.9)
    this.cue = { pass: { to: -1, strong: false }, tackle: { to: -1, level: 0, by: '' }, glide: null, ctrl: -1, popT0: -1e9, tick: -1, meetA: 0, tackA: 0, passA: 0 };
    this.cues = null;
    this.cross = null;                        // 크로스의 고리 (fx/flightpath.js CrossMark — 경기에서만 받는다, Chars 가 넣는다)
  }

  setCross(mark) { this.cross = mark; this.root.add(mark.group); }

  /** 사람의 안내 셋: 받을 동료의 고리 · 만날 자리 · 태클 반원 (어두운 테 + 색) */
  _buildCues(L) {
    const C = L.color;
    this.cue.glide = new this.ctx.cueHud.Glide(L.pass.moveTicks);
    const half = [[-Math.PI / 2, Math.PI / 2]];
    const make = (list, seg, color) => {
      const g = new THREE.Group();
      const back = arcMesh(arcGeo(list, seg), C.ink, 4, 0.03), face = arcMesh(arcGeo(list, seg), color, 5, 0.034);
      g.add(back, face);
      g.visible = false;
      this.root.add(g);
      return { g, back, face };
    };
    this.cues = { pass: make(FULL, 44, C.pass), meet: make(dashList(L.meet.dashes), 5, C.meet), tackle: make(half, 26, C.tackle) };
  }

  /** 그 자리에서 1 m 가 화면의 몇 px 인가, 바닥이 눌려 보이는 몫 (위에서 볼수록 1) */
  _ppm(x, z, out) {
    const st = this.ctx.stage, cam = st && st.camera;
    const H = (st && ((st.box && st.box.h) || (st.size && st.size.h))) || REF_H;      // 재 둔 높이: 프레임마다 화면에 묻지 않는다 (gfx/stage.js)
    out.H = H; out.ppm = 34; out.tilt = 0.66;
    if (!cam || !cam.isPerspectiveCamera) return out;
    const dx = this._cam.x - x, dy = this._cam.y, dz = this._cam.z - z;
    const d = Math.max(1, Math.hypot(dx, dy, dz));
    out.ppm = H / (2 * d * Math.tan((cam.fov * Math.PI) / 360));
    out.tilt = Math.min(1, Math.max(0.25, Math.abs(dy) / d));
    return out;
  }

  /** (x, y, z) 에 뜬 폭 w · 높이 h px 의 표시가 화면에서 공을 덮는가 */
  _overBall(cam, S, x, y, z, w, h, ball) {
    const a = this._v1 || (this._v1 = new THREE.Vector3()), b = this._v2 || (this._v2 = new THREE.Vector3());
    a.set(x, y, z).project(cam);
    b.set(ball.x, ball.y, ball.z).project(cam);
    if (b.z > 1) return false;
    const r = Math.max(5, 0.16 * S.ppm);
    return Math.abs(a.x - b.x) * 0.5 * S.H * (cam.aspect || 1.6) < w / 2 + r && Math.abs(a.y - b.y) * 0.5 * S.H < h + r;
  }

  /** 화면에서 px(720 기준, 작은 화면에서도 그만큼) 두께로 보이는 바닥 고리의 두께 (m) */
  _width(px, S) { return Math.min(CTRL.ringMax, Math.max(CTRL.ringMin, (px * Math.max(1, S.H / REF_H)) / (S.ppm * S.tilt))); }

  _arc(c, r, w) {
    setArcs(c.face.geometry, r - w, r);
    setArcs(c.back.geometry, r - w * 1.35, r + w * 0.35);
  }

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
    Q.pass.g.visible = showP;
    if (showP) {
      this._ppm(U.glide.x, U.glide.z, S);
      const P = L.pass, strong = U.pass.strong;
      const beat = strong ? 1 + 0.05 * Math.sin(this.time * 14) : 1;
      this._arc(Q.pass, P.radius, this._width(strong ? P.ringPx * 1.5 : P.ringPx, S));
      Q.pass.g.position.set(U.glide.x, 0, U.glide.z);
      Q.pass.g.scale.setScalar(beat);
      const a = strong ? 1 : P.faint;
      Q.pass.face.material.opacity = a;
      Q.pass.back.material.opacity = a * 0.5;
    }
    // 만날 자리: 크로스의 낙하지점 고리가 바로 옆에 있으면 그것으로 넉넉하다
    const M = L.meet;
    let on = !!(h && h.rv);
    if (on) { U.mx = h.rvX; U.mz = h.rvZ; }
    if (on && this.cross && this.cross.on && Math.hypot(this.cross.group.position.x - h.rvX, this.cross.group.position.z - h.rvZ) < M.nearCross) on = false;
    U.meetA = Math.min(1, Math.max(0, U.meetA + ((on ? 1 : -1) * dt) / M.fadeTicks));
    Q.meet.g.visible = U.meetA > 0.01;
    if (Q.meet.g.visible) {
      this._ppm(U.mx, U.mz, S);
      this._arc(Q.meet, M.radius, this._width(M.px, S));
      Q.meet.g.position.set(U.mx, 0, U.mz);
      Q.meet.g.rotation.y = this.time * M.spin;
      Q.meet.face.material.opacity = U.meetA;
      Q.meet.back.material.opacity = U.meetA * 0.45;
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
      Q.tackle.g.position.set(q.x, 0, q.z);
      Q.tackle.g.rotation.y = Math.atan2(mp.x - q.x, mp.z - q.z);
      this._ppm(q.x, q.z, S);
      this._arc(Q.tackle, K.radius, this._width(K.px, S));
      Q.tackle.g.scale.setScalar(U.tackle.level === 2 ? 1 + 0.06 * Math.sin(this.time * 18) : 1);
    }
    Q.tackle.g.visible = U.tackA > 0.01;
    Q.tackle.face.material.opacity = U.tackA;
    Q.tackle.back.material.opacity = U.tackA * U.tackA * 0.5;       // 옅을 때 어두운 테가 붉은색을 갈색으로 만들지 않게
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
    if (!this.geos) this.geos = sharedGeos();
    const meHex = match.teams.some((t) => yellowish((t.colors && t.colors.primary) || '#ffffff')) ? 0xffffff : GOLD;
    for (const p of match.players) {
      const t = match.teams[p.team];
      const who = this.ctx.data && this.ctx.data.whoOf ? this.ctx.data.whoOf(match, p) : null;
      const m = new PlayerMarker(this.geos, p.team, names[p.id] || p.heroId, (t.colors && t.colors.primary) || '#ffffff', !!who && who.kind === 'custom', meHex);
      this.list.push(m);
      this.root.add(m.group);
    }
    const parent = this.ctx.stage && this.ctx.stage.groups ? this.ctx.stage.groups.markers : null;
    if (parent && this.root.parent !== parent) parent.add(this.root);
    this.nameUntil.clear();
    if (this.cross) this.cross.clear();
    const U = this.cue;
    U.ctrl = -1; U.popT0 = -1e9; U.tick = -1; U.meetA = 0; U.tackA = 0; if (U.glide) U.glide.reset();
  }

  end() {
    for (const m of this.list) m.dispose();
    this.list.length = 0;
    if (this.cross) this.cross.clear();
  }

  showName(id, match) { this.nameUntil.set(id, match.tick + NAME_TICKS); }

  gaugeFlash(id) { const m = this.list[id]; if (m) m.flashT = 0.45; }

  /** 프레임마다: pos(id) → 배우 뿌리의 세계 자리, headY(id) → 머리 꼭대기 높이 */
  sync(match, frame, pos, headTop) {
    if (!this.list.length) return;
    const cam = this.ctx.stage && this.ctx.stage.camera;
    if (cam) { cam.getWorldQuaternion(this._q); cam.getWorldPosition(this._cam); }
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
    for (const p of match.players) {
      const m = this.list[p.id];
      if (!m) continue;
      const team = match.teams[p.team];
      const at = pos(p.id);
      m.group.position.set(at.x, 0, at.z);
      const out = p.state === 'out';
      const ctrl = team.ctrl === p.id;
      const visible = !out && p.state !== 'emote' && !match.goalScene;      // 골 장면(gfx/goalview.js)에서는 달려오는 사람의 고리도 걷는다
      m.ring.visible = visible && !ctrl;
      m.ringThick.visible = m.ringThickBack.visible = visible && ctrl;
      m.ringBack.visible = visible && !ctrl;
      this._ppm(at.x, at.z, S);
      if (m.ringThick.visible) {
        const w = this._width(CTRL.ringPx, S), r = RING.radius + 0.06, k = p.team === mine ? pop : 1;
        setArcs(this.geos.ringThick, r - w, r);
        setArcs(this.geos.ringThickBack, r - w * 1.3, r + w * 0.3);
        m.ringThick.scale.setScalar(k); m.ringThickBack.scale.setScalar(k);
      }
      // 궁극기를 쓸 수 있는 주장: 고리가 숨쉰다
      const ultReady = p.isCaptain && team.hint && team.hint.ult;
      m.ringThick.material.opacity = ultReady ? 0.7 + 0.3 * Math.sin(this.time * 10) : 1;
      // 기력 칸
      const ki = Math.floor(p.ki + 1e-6), noKi = !!this.ctx.cueHud && this.ctx.cueHud.plainTeam(match, p.team);
      for (let i = 0; i < 3; i++) {
        m.pips[i].visible = visible && !noKi && (ctrl || ki > 0);
        m.pips[i].material.color.copy(i < ki ? m.color : DIM);
        m.pips[i].material.opacity = i < ki ? 1 : 0.55;
      }
      // 번쩍임
      if (m.flashT > 0) { m.flashT = Math.max(0, m.flashT - frame.dt); }
      const wait = crossTo === p.id && visible;                  // 크로스를 받을 선수: 발밑의 둘째 고리가 숨쉰다
      const flash = m.flashT > 0 && visible && !noKi;            // 기력이 찬 번쩍임: 골 장면과 기력 칸이 없는 경기(도전 모드)에는 없다
      m.flashRing.material.opacity = flash ? (m.flashT / 0.45) * 0.9 : wait ? 0.55 + 0.35 * Math.sin(this.time * 14) : 0;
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
        if (cam) m.arrow.quaternion.copy(this._q);
        if (cam && ball && !ball.hidden && this._overBall(cam, S, at.x, m.arrow.position.y, at.z, A[0] * (S.H / REF_H), A[1] * (S.H / REF_H), ball)) m.arrow.visible = false;      // 공을 가리는 동안은 비운다
      }
      // 머리 위 묶음
      m.head.position.y = 0;
      if (cam) m.head.quaternion.copy(this._q);
      // 갈매기는 상대 팀(과 관전)의 받을 선수에게만: 사람 팀은 파란 고리와 머리 위 표시가 맡는다
      const receiver = ((ball.pass && ball.pass.to === p.id) || wait) && match.phase === 'play' && p.team !== mine;
      m.chevron.visible = !!receiver && !match.goalScene;
      m.chevron.position.set(0, Math.max(CHEVRON_Y, top + 0.2) + 0.05 * Math.sin(this.time * 8), 0);
      // FOOTBALL2 4.5 (S5): 슛 게이지는 HUD 막대(ui/hudhelp.js) 하나만 — 겹쳐 그리던 이 3D 막대는 끈다 (발밑 고리는 그대로)
      const charging = false;
      m.bar.visible = false;
      if (charging) {
        const a = p.act, max = Math.max(1, a.max || 60), k = Math.min(1, p.stateTick / max);
        m.bar.position.set(0, Math.max(BAR.offsetY, top + 0.35), 0);
        m.barFill.scale.x = Math.max(0.001, m.barW * k);
        m.barFill.position.x = -m.barW / 2 + (m.barW * k) / 2;
        const pf = (a.perfectFrom ?? max * 0.7) / max, pt = (a.perfectTo ?? max * 0.85) / max;
        m.barPerfect.scale.x = Math.max(0.001, m.barW * (pt - pf));
        m.barPerfect.position.x = -m.barW / 2 + m.barW * (pf + pt) / 2;
        const inPerfect = p.stateTick >= (a.perfectFrom ?? Infinity) && p.stateTick <= (a.perfectTo ?? -Infinity);
        m.barFill.material.color.set(inPerfect ? GOLD : 0xffffff);
      }
      // 이름표 (삼각표가 선 조종 선수는 그 위의 흰 판이 이름을 말한다: 어두운 판을 겹치지 않는다)
      const nameOn = phaseAll || (!match.goalScene && (this.nameUntil.get(p.id) ?? -1) > match.tick);
      m.tag.visible = nameOn && !out && !m.arrow.visible && S.ppm * m.tag.scale.y * TAG_EM >= TAG_MIN_PX * Math.max(1, S.H / REF_H);
      m.tag.position.set(0, top + (m.arrow.visible ? 0.85 : 0.42), 0);
      if (m.tag.visible && pad && cam) {
        const v = (this._v1 || (this._v1 = new THREE.Vector3())).set(at.x, m.tag.position.y, at.z).project(cam), w = (m.tag.scale.x * S.ppm) / S.H / cam.aspect;      // 터치 단추 밑에 걸치는 이름은 읽히지 않고 단추의 글자만 어지럽힌다
        if ((v.x + 1 + w) / 2 > pad.x && (1 - v.y) / 2 > pad.y - 0.02) m.tag.visible = false;
      }
      if (m.me) {
        const px = Math.max(1, S.H / REF_H), s = (ME.tagPx * px) / S.ppm, on = !out && match.phase !== 'goal' && match.phase !== 'halftime' && !match.goalScene && !match.cine;
        m.tag.visible = on;
        m.meRing.visible = on && visible;
        if (on) {
          m.tag.scale.set(s * 4, s, 1);
          m.tag.center.x = 0.5;
          const low = m.arrow.visible ? m.arrow.position.y + (CTRL.arrowPx[1] * px) / S.ppm + s * 0.6 : top + ME.lift + s * 0.5;
          m.tagUp += ((U.pass.to === p.id && !m.arrow.visible ? 1 : 0) - m.tagUp) * Math.min(1, frame.dt * 14);      // 받을 동료의 파란 표시(ui/hudhelp.js) 위로 비켜 선다
          m.tag.position.y = low + Math.max(0, MARK.y + (MARK.px * px) / S.ppm + s * 0.6 - low) * m.tagUp;
          if (cam) {
            const v = (this._v1 || (this._v1 = new THREE.Vector3())).set(at.x, m.tag.position.y + s / 2, at.z).project(cam);
            m.tagLow = (1 - v.y) * 0.5 * S.H < (ME.topPx + (m.tagLow ? ME.backPx : 0)) * px;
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
          const r = RING.radius + ME.ringOut;
          setArcs(m.meGeo, r - this._width(ME.ringPx, S), r);
        }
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
    }
  }

  update(dt) { this.time += dt; }

  dispose() {
    this.end();
    if (this.cross) this.cross.dispose();
    if (this.cues) { for (const c of Object.values(this.cues)) for (const m of [c.back, c.face]) { m.geometry.dispose(); m.material.dispose(); } this.cues = null; }
    if (this.root.parent) this.root.parent.remove(this.root);
    if (this.geos) { for (const g of Object.values(this.geos)) g.dispose(); this.geos = null; }
    disposeObject(this.root);
  }
}
