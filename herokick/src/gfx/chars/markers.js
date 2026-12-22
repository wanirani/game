// src/gfx/chars/markers.js — 경기장 위 표시 (ARCHITECTURE 12.3절, GDD 17.1). 담당 gfx-chars.
// 발밑 고리(조종 선수는 굵게) · 기력 칸 · 머리 위 화살표 · 패스 받을 선수의 갈매기 · 슛 충전 막대 · 이름표 · 넉다운의 별 셋 ·
// 기력이 찬 순간의 고리 번쩍임 · 크로스의 낙하지점 고리(찬 틱부터 닿을 때까지 줄어든다)와 받을 선수의 표시. 모두 stage.groups.markers 에 붙고 세계 좌표로 움직인다 (배우의 크기를 따르지 않는다).

import * as THREE from '../three.js';
import { canvasTexture, disposeObject } from '../gltf.js';
import { BALANCE } from '../../data/index.js';

const RING = BALANCE.hud.controlRing;           // { radius, width, arrowY }
const CHEVRON_Y = BALANCE.hud.passTargetChevronY;
const BAR = BALANCE.hud.chargeBar;              // { width, height, offsetY }
const NAME_TICKS = 90;
const GOLD = new THREE.Color('#FFD23F');
const DIM = new THREE.Color(0x30323a);
const RING_BACK = Object.freeze({ color: 0x0b0d14, opacity: 0.42 });
/** 이름표: 팀 색 띠(아래) · 팀 색 막대(왼쪽) 의 두께 (px, 256×64 그림) */
const TAG = Object.freeze({ stripe: 9, bar: 12 });

function flatRing(r0, r1, seg = 40) {
  const g = new THREE.RingGeometry(r0, r1, seg, 1);
  g.rotateX(-Math.PI / 2);
  return g;
}

function overlayMat(color, opacity = 1) {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, depthTest: true, toneMapped: false });
}

/** 아래를 가리키는 화살표 (평면 삼각형 두 장을 엇갈려 어느 각도에서도 보인다) */
function arrowGeo(size) {
  const s = size;
  const g = new THREE.BufferGeometry();
  const v = [-s, s, 0, s, s, 0, 0, -s * 0.2, 0, 0, s, -s, 0, s, s, 0, -s * 0.2, 0];
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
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

/** 공용 지오메트리 (모든 선수가 나눠 쓴다) */
function sharedGeos() {
  return {
    ringThin: flatRing(RING.radius - RING.width * 0.35, RING.radius),
    ringThick: flatRing(RING.radius - RING.width, RING.radius + RING.width * 0.15),
    ringFlash: flatRing(RING.radius + 0.04, RING.radius + 0.2),
    // 팀 고리 밑의 어두운 테: 흰색 · 노랑 같은 밝은 팀 색도 밝은 바닥(얼음 · 모래)에서 또렷하게
    ringBack: flatRing(RING.radius - RING.width * 1.2, RING.radius + RING.width * 0.45),
    pip: new THREE.CircleGeometry(0.055, 10).rotateX(-Math.PI / 2),
    arrow: arrowGeo(0.18),
    chevron: chevronGeo(0.2),
    star: starGeo(0.09),
    bar: new THREE.PlaneGeometry(1, 1),
  };
}

/** 선수 한 명의 표시 묶음 */
class PlayerMarker {
  constructor(geos, team, name, colorHex) {
    this.color = new THREE.Color(colorHex);
    this.group = new THREE.Group();
    this.group.name = 'marker';
    this.ring = new THREE.Mesh(geos.ringThin, overlayMat(this.color, 0.85));
    this.ringThick = new THREE.Mesh(geos.ringThick, overlayMat(this.color, 1));
    this.flashRing = new THREE.Mesh(geos.ringFlash, overlayMat(0xffffff, 0));
    this.ringBack = new THREE.Mesh(geos.ringBack, overlayMat(RING_BACK.color, RING_BACK.opacity));
    this.ringBack.position.y = 0.018;
    this.ringBack.renderOrder = 1;
    this.group.add(this.ringBack);
    for (const m of [this.ring, this.ringThick, this.flashRing]) { m.position.y = 0.02; m.renderOrder = 2; this.group.add(m); }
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
    this.arrow = new THREE.Mesh(geos.arrow, overlayMat(this.color, 1));
    this.arrow.material.side = THREE.DoubleSide;
    this.arrow.position.y = RING.arrowY;
    this.group.add(this.arrow);
    this.chevron = new THREE.Mesh(geos.chevron, overlayMat(0xffffff, 1));
    this.chevron.material.side = THREE.DoubleSide;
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
    this.nameTex = nameTexture(name, '#' + this.color.getHexString());
    this.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.nameTex, transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));
    this.tag.scale.set(1.1, 0.275, 1);
    this.tag.renderOrder = 10;
    this.group.add(this.tag);
    this.stars = [];
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Mesh(geos.star, overlayMat(GOLD, 1));
      s.material.side = THREE.DoubleSide;
      this.stars.push(s);
      this.group.add(s);
    }
    this.flashT = 0;
    this.team = team;
  }

  dispose() {
    this.group.traverse((o) => { if (o.material) { o.material.dispose(); } });
    if (this.nameTex) this.nameTex.dispose();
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
    this.nameUntil = new Map();      // id → 이 match.tick 까지 이름표
    this.time = 0;
    this._q = new THREE.Quaternion();
    this.cross = null;                        // 크로스의 고리 (fx/flightpath.js CrossMark — 경기에서만 받는다, Chars 가 넣는다)
  }

  setCross(mark) { this.cross = mark; this.root.add(mark.group); }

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
    for (const p of match.players) {
      const t = match.teams[p.team];
      const m = new PlayerMarker(this.geos, p.team, names[p.id] || p.heroId, (t.colors && t.colors.primary) || '#ffffff');
      this.list.push(m);
      this.root.add(m.group);
    }
    const parent = this.ctx.stage && this.ctx.stage.groups ? this.ctx.stage.groups.markers : null;
    if (parent && this.root.parent !== parent) parent.add(this.root);
    this.nameUntil.clear();
    if (this.cross) this.cross.clear();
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
    if (cam) cam.getWorldQuaternion(this._q);
    const phaseAll = match.phase === 'intro' || match.phase === 'kickoff';
    const ball = match.ball;
    const show = match.phase !== 'ended';
    this.root.visible = show;
    if (this.cross) this.cross.sync((frame.worldDt ?? frame.dt) * 60, frame.dt * 60);
    const crossTo = this.cross && this.cross.on ? this.cross.to : -1;
    for (const p of match.players) {
      const m = this.list[p.id];
      if (!m) continue;
      const team = match.teams[p.team];
      const at = pos(p.id);
      m.group.position.set(at.x, 0, at.z);
      const out = p.state === 'out';
      const ctrl = team.ctrl === p.id;
      const visible = !out && p.state !== 'emote';
      m.ring.visible = visible && !ctrl;
      m.ringThick.visible = visible && ctrl;
      m.ringBack.visible = visible;
      // 궁극기를 쓸 수 있는 주장: 고리가 숨쉰다
      const ultReady = p.isCaptain && team.hint && team.hint.ult;
      m.ringThick.material.opacity = ultReady ? 0.7 + 0.3 * Math.sin(this.time * 10) : 1;
      // 기력 칸
      const ki = Math.floor(p.ki + 1e-6);
      for (let i = 0; i < 3; i++) {
        m.pips[i].visible = visible && (ctrl || ki > 0);
        m.pips[i].material.color.copy(i < ki ? m.color : DIM);
        m.pips[i].material.opacity = i < ki ? 1 : 0.55;
      }
      // 번쩍임
      if (m.flashT > 0) { m.flashT = Math.max(0, m.flashT - frame.dt); }
      const wait = crossTo === p.id && visible;                  // 크로스를 받을 선수: 발밑의 둘째 고리가 숨쉰다
      m.flashRing.material.opacity = m.flashT > 0 ? (m.flashT / 0.45) * 0.9 : wait ? 0.55 + 0.35 * Math.sin(this.time * 14) : 0;
      m.flashRing.visible = m.flashT > 0 || wait;
      // 화살표
      m.arrow.visible = visible && ctrl && match.phase === 'play';
      m.arrow.position.y = RING.arrowY + 0.06 * Math.sin(this.time * 5);
      m.arrow.rotation.y = this.time * 1.5;
      // 머리 위 묶음
      const top = headTop(p.id);
      m.head.position.y = 0;
      if (cam) m.head.quaternion.copy(this._q);
      const receiver = ((ball.pass && ball.pass.to === p.id) || wait) && match.phase === 'play';
      m.chevron.visible = !!receiver;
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
      // 이름표
      const nameOn = phaseAll || (this.nameUntil.get(p.id) ?? -1) > match.tick;
      m.tag.visible = nameOn && !out;
      m.tag.position.set(0, top + 0.42, 0);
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
    if (this.root.parent) this.root.parent.remove(this.root);
    if (this.geos) { for (const g of Object.values(this.geos)) g.dispose(); this.geos = null; }
    disposeObject(this.root);
  }
}
