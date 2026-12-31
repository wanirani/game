// src/gfx/chars/kicks.js — 땅의 공을 어떻게 차는가: 가는 쪽 · 거리 · 세기 · 걸음 · 센 발로 차는 법을 고른다 (그림 전용). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
// 들어온 틱에 한 번 골라 memo 에 적고 그 동작 내내 지킨다 (프레임마다 무작위로 바꾸지 않는다). 닿는 틱 · 공의 길은 sim 의 것이고 여기서 바꾸지 않는다.
// 몸통을 비틀어 엉뚱한 쪽으로 차던 것 대신: 앞 = 인사이드 · 발등, 비스듬히 = 먼 발 안쪽으로 몸 앞을 가로질러, 옆 = 몸을 돌리며 감아, 뒤 = 뒤꿈치.
// 각은 모두 몸이 보는 쪽에서 잰 rad (+ 왼쪽). 클립은 오른발로 지었고 왼발은 거울이다.

import { BALANCE as B } from '../../data/index.js';

const PI = Math.PI, D2R = PI / 180;
const wrap = (a) => a - 2 * PI * Math.floor((a + PI) / (2 * PI));

/** 차는 법: 클립 · 닿는 면 · phi = 오른발 클립에서 공이 나가는 쪽 · 디딤발 */
const K = (c, surf, phi, more) => Object.freeze({ r: c, l: c + '_l', surf, phi: phi * D2R, plant: 1, cMax: 0.26, cIn: 4, cOut: 5, fall: 0, ...more });
export const KICKS = Object.freeze({
  // 패스
  pass: K('k_pass', 'inside', 0), firm: K('k_pass_b', 'inside', 0), in45: K('k_in45', 'inside', 45), in90: K('k_in90', 'inside', 90), out60: K('k_out60', 'outside', -60), heel: K('k_heel', 'heel', 180, { cMax: 0.3 }),
  long: K('k_long', 'instep', 12), cross: K('k_cross', 'insideFront', 50), clear: K('k_clear', 'instep', 0),
  // 슛
  drive: K('k_drive', 'instep', 0), run: K('k_drive_b', 'instep', 0), power: K('k_power', 'instep', 0), place: K('k_place', 'inside', 0), hook: K('k_hook', 'instep', 40),
  curl: K('k_curl_in', 'insideFront', 0), curlOut: K('k_curl_out', 'outside', 0), chip: K('k_chip', 'toe', 0), knuckle: K('k_knuckle', 'instep', 0),
  punt: K('k_punt', 'instep', 0, { cMax: 0.24, cOut: 4, fall: 0.4 }),      // fall: 손에서 놓은 공이 발까지 떨어지는 m (그림)
  vol: K('k_vol', 'inside', 0, { plant: 0, cMax: 0.3 }), volUp: K('k_punt', 'instep', 0, { plant: 0, cMax: 0.3 }),      // 무릎 · 배 높이에 뜬 공
});
/** 경기 전에 구워 둘 이름 */
export const KICK_CLIPS = Object.freeze([...new Set(Object.values(KICKS).flatMap((k) => [k.r, k.l]))]);

const PASSES = new Set(['ground', 'firm', 'through', 'lob']);
const TURN = 65 * D2R, TURN_TICK = 24 * D2R;      // 준비하는 동안 몸을 더 돌려도 되는 각 (모두 · 틱마다)
const HIGH = 0.5;      // 공의 가운데가 이보다 높으면 땅볼의 차기가 아니다 (m)
const FRONT = 24 * D2R, SIDE = 78 * D2R, ROUND = 138 * D2R;      // 앞 | 비스듬히 | 옆 | 뒤

/** 센 발: 1 오른발 · −1 왼발 · 0 모름(양발) */
function mainFoot(p) { const F = p.d && p.d.foot; return F && !F.both ? (F.main === 'L' ? -1 : 1) : 0; }
/** 앞으로 나오는 다리 (걸음 위상), 서 있으면 0 */
function gaitFoot(view) { return view.gaitW > 0.6 ? (view.phi < 0.25 || view.phi >= 0.75 ? 1 : -1) : 0; }

/** 받는 이가 달리는 만큼 앞에 준다: sim 의 releasePass 와 같은 셈의 어림 → LEAD.x · z (경기장 자리) */
const LEAD = { x: 0.5, z: 0.5 };
function leadOf(p, a, sub, match) {
  LEAD.x = a.tx; LEAD.z = a.tz;
  const q = a.to >= 0 && match && match.players ? match.players[a.to] : null, PS = B.pass;
  if (a.cross && match) {      // 크로스는 차는 틱에 자리를 고른다: 받는 이의 조금 앞, 없으면 떨어질 구역
    if (q) { LEAD.x = q.x + q.vx * 0.3; LEAD.z = q.z + q.vz * 0.3; }
    else { const C = PS.cross, t = C.targets[a.zone] || C.boxCentre; LEAD.x = t.x * match.teams[p.team].dir; LEAD.z = t.z * (p.z >= 0 ? 1 : -1); }
    return LEAD;
  }
  if (!q || sub === 'clear') return LEAD;
  const b = match.ball, d = Math.sqrt((q.x - b.x) ** 2 + (q.z - b.z) ** 2), thr = sub === 'through', G = PS.ground;
  const v = sub === 'lob' ? 0 : (thr ? PS.through.arriveSpeed : sub === 'firm' ? G.firmArriveSpeed : G.arriveSpeed) * (a.oneTouch ? 1.32 : 1.2), T = v ? d / v : 0.45 + d * 0.035;
  LEAD.x = q.x + q.vx * T; LEAD.z = q.z + q.vz * T;
  if (thr && p.d) {
    const dir = match.teams[p.team].dir, sp = Math.sqrt(q.vx * q.vx + q.vz * q.vz), run = sp > PS.through.runMinSpeed && (q.vx * dir) / sp >= PS.through.runMinDot, l = p.d.throughLead || 5;
    LEAD.x += run ? (q.vx / sp) * l : dir * l; LEAD.z += run ? (q.vz / sp) * l : 0;
  }
  return LEAD;
}

/** 이 차기를 어떻게 차는가 → memo.kick(줄) · memo.kickFoot('L' | 'R') · memo.turn(rad) · memo.go(공이 갈 세계 각) */
function choose(p, a, view, match) {
  const memo = view.memo, sub = p.sub, t = a.contact === undefined ? 3 : a.contact, sp = Math.sqrt((p.vx || 0) ** 2 + (p.vz || 0) ** 2);
  let ux = 0, uz = 0;
  if (a.tx !== undefined && a.tz !== undefined && sub !== 'clear') {
    const l = PASSES.has(sub) ? leadOf(p, a, sub, match) : null, b = match && match.ball, own = b && PASSES.has(sub);      // 패스의 길은 공에서 잰다
    ux = (l ? l.x : a.tx) - (own ? b.x : p.x); uz = (l ? l.z : a.tz) - (own ? b.z : p.z);
  }
  else if (a.ax !== undefined && sub !== 'clear') { ux = a.ax; uz = a.az; }
  const far = Math.sqrt(ux * ux + uz * uz), yaw = view.yaw0 === view.yaw0 ? view.yaw0 : p.yaw;
  const th = far > 0.3 ? wrap(Math.atan2(ux, uz) - yaw) : 0, ab = Math.abs(th), left = th > 0;
  const wound = t <= 1 && match && match.tick - view.pfAt < 5 ? view.pf : 0;      // 원터치를 준비하며 벌써 뒤로 뺀 발 (앞으로 찰 때는 그 발 그대로)
  const main = mainFoot(p), easy = wound || main || gaitFoot(view) || (left ? -1 : 1), across = left ? 1 : -1;      // across: 먼 발 (왼쪽으로 갈 공은 오른발 안쪽)
  let k = KICKS.pass, f = easy;
  switch (sub) {
    case 'gkPunt': k = KICKS.punt; f = main || 1; break;
    case 'clear': k = KICKS.clear; f = main || gaitFoot(view) || 1; break;
    case 'lob': case 'cross':
      if (a.cross || ab > 40 * D2R) { k = KICKS.cross; f = across; } else k = KICKS.long;
      if (a.cross && ab < 12 * D2R) { k = KICKS.long; f = easy; }
      break;
    case 'chip': k = KICKS.chip; if (ab > FRONT) f = across; break;
    case 'shot': case 'curl': case 'shotCurl': case 'knuckle': case 'shotKnuckle': {
      if (a.style === 'curl' || a.curl || sub === 'curl' || sub === 'shotCurl') {      // 휘는 쪽은 겨눈 골문 쪽이 정한다 (sim 의 releaseShot 과 같은 식)
        const dir = match && match.teams && match.teams[p.team] ? match.teams[p.team].dir : 1, bend = (a.tz || 0) * dir >= 0 ? 1 : -1;      // +1 왼쪽으로 휨 = 오른발 안쪽 · 왼발 바깥쪽
        if (main && main !== bend) { k = KICKS.curlOut; f = main; } else { k = KICKS.curl; f = bend; }
        break;
      }
      const G = B.shot && B.shot.knuckle, gx = (match ? match.teams[p.team].dir : 1) * B.field.halfLength - p.x, dist = Math.sqrt(gx * gx + p.z * p.z);
      if (ab > FRONT) f = across;
      if (ab > SIDE) k = KICKS.hook;
      else if (a.knuckle || a.style === 'knuckle' || sub === 'knuckle' || sub === 'shotKnuckle' || (a.band === 'perfect' && G && dist >= G.minDist)) k = KICKS.knuckle;
      else if (a.band === 'perfect' || a.perfect) k = KICKS.power;
      else if (sp < 5 && (a.band === 'tap' || (a.band === 'half' && dist < 12 && sp < 4))) k = KICKS.place;
      else k = sp > 4.6 ? KICKS.run : KICKS.drive;
      break;
    }
    default: {
      if (ab <= FRONT) k = sub === 'firm' || sub === 'through' || sp > 4.2 ? KICKS.firm : KICKS.pass;
      else if (ab <= SIDE) {
        // 달리며 비스듬히: 그쪽 발이 막 나오는 중이면 바깥발로 툭, 아니면 먼 발 안쪽
        if (t > 1 && sp > 3.4 && ab > 34 * D2R && gaitFoot(view) === -across && main !== across) { k = KICKS.out60; f = -across; } else { k = KICKS.in45; f = across; }
      } else if (ab <= ROUND) { k = KICKS.in90; f = across; }
      else { k = KICKS.heel; f = main || gaitFoot(view) || across; }
    }
  }
  const by = match && match.ball && sub !== 'gkPunt' ? match.ball.y : 0, sc = (view.ct && view.ct.mo.actor.root.scale.y) || 1;      // 떠 있는 공은 무릎을 들어 찬다: 너무 높으면 그려지는 공이 발로 내려온다
  memo.fall = k.fall;
  if (by > HIGH && view.has('k_vol') && !k.r.startsWith('k_heel')) { k = PASSES.has(sub) && sub !== 'lob' && k.surf !== 'instep' ? KICKS.vol : KICKS.volUp; if (ab > FRONT) f = across; memo.fall = Math.min(0.55, Math.max(0, by - 0.62 * sc)); }
  const lim = Math.min(TURN, TURN_TICK * Math.max(1, t));
  // 한 번에 차기: 몸이 돌 틈이 없다 — 가장 가까운 각의 법으로
  if (t <= 1 && ab > lim + FRONT && (k === KICKS.drive || k === KICKS.run || k === KICKS.place || k === KICKS.power || k === KICKS.knuckle)) { k = KICKS.hook; f = across; }
  const d = wrap(th - k.phi * f);
  memo.turn = d > lim ? lim : d < -lim ? -lim : d;
  memo.go = yaw + th;
  memo.kick = k; memo.kickFoot = f < 0 ? 'L' : 'R';
}

/** 원터치를 미리 눌러 둔 선수에게 공이 오기까지 남은 틱 (PRIME 안에 들 때만, 아니면 0) */
const PRIME = 8;
function comeTicks(p, match) {
  const pl = match && match.core && match.core.pl ? match.core.pl[p.id] : null, b = match ? match.ball : null;
  if (!pl || !(pl.otA > 0 || pl.otB > 0) || b.mode !== 'free' || b.y > B.trap.footMaxY || b.y + b.vy / 12 > B.trap.footMaxY + 0.2) return 0;
  const R = b.pass && b.pass.to === p.id ? B.trap.radiusTarget : B.trap.radius, x = b.x - p.x, z = b.z - p.z, u = b.vx - p.vx, w = b.vz - p.vz;
  const a = u * u + w * w, h = x * u + z * w, c = x * x + z * z - R * R; if (c <= 0) return 1;
  const q = h * h - a * c; if (a < 1 || h >= 0 || q <= 0) return 0;
  const n = Math.ceil(((-h - Math.sqrt(q)) / a) * 60); return n >= 1 && n <= PRIME ? n : 0;
}

/** 원터치의 준비: 공이 닿기 몇 틱 앞부터 다리를 뒤로 빼고 디딤발을 놓는다 — 접촉까지 1틱뿐이라 그 안에는 휘두를 틈이 없다 */
export function primeRow(o, p, match, view) {
  const n = comeTicks(p, match); if (!n || !view.has('k_drive')) return false;
  const memo = view.memo;
  if (memo.prime === undefined) {
    const shot = match.core.pl[p.id].otB > 0; memo.prime = shot ? KICKS.drive : KICKS.pass; memo.primeFoot = (mainFoot(p) || gaitFoot(view) || 1) < 0 ? 'L' : 'R';
  }
  const k = memo.prime, L = memo.primeFoot === 'L'; view.pf = L ? -1 : 1; view.pfAt = match.tick;
  o.clip = L ? k.l : k.r; o.mode = 'hold'; o.cat = 'kick'; o.fade = 0.09; o.ev = 'contact';
  o.at = Math.max(0, view.tOf(o.clip, 'contact') - (2.5 * (n + 1)) / 60);
  o.surf = k.surf; o.modFoot = L ? -1 : 1; o.turn = 0; o.go = 9; o.plant = 1; o.cIn = k.cIn; o.cOut = k.cOut; o.cMax = k.cMax; o.pre = n;
  return true;
}

/** 킥의 줄을 채운다 (animmap 의 kickRow). 이 묶음의 클립이 없으면 false — 옛 줄로 */
export function kickPlan(o, p, a, view, match) {
  const memo = view.memo;
  if (memo.kick === undefined) { if (!view.has('k_drive')) return false; choose(p, a, view, match); }
  const k = memo.kick, L = memo.kickFoot === 'L';
  o.clip = L ? k.l : k.r; o.surf = k.surf; o.modFoot = L ? -1 : 1; o.turn = memo.turn; o.go = memo.go; o.plant = k.plant; o.cIn = k.cIn; o.cOut = k.cOut; o.cMax = k.cMax; o.fall = memo.fall;
  return true;
}
