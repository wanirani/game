// src/scenes/shapes.js — 그림 · HUD · 소리의 물건에서 소수가 될 칸 (core/math.js 의 real). 담당 core.
//# allFunctionsCalledOnLoad
// match.js 가 막 뒤에서 부른다. 경기 규칙의 물건은 sim/match.js 가 스스로 굳힌다. 표에 없는 칸이 경기 중에 정수 → 소수로 바뀌어도 틀리지는 않는다: 그때 한 번 느릴 뿐이다.

import { realAll } from '../core/math.js';
import { primeShells } from '../gfx/shell.js';

const SPEC = 'at rate fade ovW ov2W yawOffset lift liftV s upperAt upperRate upperW cutT hand rideS rideW kMax phase0';
const XY = 'x y', BOX = 'x0 y0 x1 y1';

const CHARS = {
  '': 'time _stop',
  'actors.*': 'flashAlpha topY ghost rimBase',
  'actors.*.animator': 'fadeT fadeLen clock tau layerW lift yawOffset phaseV',
  'actors.*.animator.align': 'x y z yaw tilt ax az rx ryaw rtilt',
  'actors.*.animator.cur': 'tau', 'actors.*.animator.prev': 'tau',
  'actors.*.animator.spec': SPEC, 'actors.*.animator.lastSpec': SPEC, 'actors.*.animator.cur.spec': SPEC, 'actors.*.animator.prev.spec': SPEC, 'actors.*.animator.view.out': SPEC,
  'actors.*.animator.view': 's phi gaitW ballY',
  'actors.*.animator.stride': 'a b',
  'actors.*.animator.entry': 'lastStateTick',
  'actors.*.animator.mo': 'liftP liftP2 iT it pdt iTl iTL lDl liftMin offT is0 isP tcS legM phi vS vG vGv mWv ballW lx lz moveW yawSpd wd yawV yawVel yawT yawTick yawE0 yawSEv svx svz sax saz pitch roll leanW actF gnd flailW ikDt ox oz pfx pfz odx odz lockW bsW ffR ctW ctE ctT posScale dU cad wM dgB dgW',
  'actors.*.animator.mo.sl.*': 'D cyc t0 r tau lo mPhi mFor', 'actors.*.animator.mo.sl.*.cal': 'k',
  'actors.*.animator.mo.fb': 'cu cw jw fw fu', 'actors.*.animator.mo.up': 'tau w', 'actors.*.animator.mo.lk': 'yaw pitch vy vp w', 'actors.*.animator.mo.fl': 'p vp r vr', 'actors.*.animator.mo.feet.*': 'w',
  'ballView': 'flashAlpha squashK k base speed time alpha', 'ballView.landAt': 'x z t', 'ballView.trail': 'wtime lastT phase strength', 'ballView.trail.samples.*': 'x y z t s ph',
  'markers': 'time', 'markers.cue': 'meetA tackA passA mx mz', 'markers.cross': 't out r k a', 'markers.list.*': 'far flashT tagUp tagX', 'markers.list.*.thick': 'r w k', 'markers.list.*.flashRing': 'op',
  'path': 'now rid', 'path.rib': 'cx cy cz k maxHw', 'path.paths.*': 'trailPx lineA',
};
const CAMERA = {
  '': '_stickYaw _fovBase _fovPrev _time _goalOut _mPerPx', '_follow.look': 'x z', '_follow.aim': 'x z hx ly dist s t ix iz iw', '_follow.cur': 'x z hx dist', '_follow.eff': 'dist',
  _shakeOut: 'x y roll amp px', _pose: 'fov roll', _want: 'fov roll', _from: 'fov roll', _blend: 't dur lead', _pull: 'x z k t dur', _ck: 'px sx sy t x y', _fb: 'from t dur', _scr: XY, '_zooms.*': 'deg from inSec hold outSec t out',
};
const FX = {
  '': 'alpha time wtime', _o: 'scale dx dz', ballFx: 'boostUntil', 'ballFx.st': 'x y z vx vy vz wdt acc t2 ang', 'glow.flipbooks': 'clock', 'glow.brush': 'life lifeJitter r g b a drag grav s0', 'dust.brush': 'life lifeJitter r g b a drag grav s0',
  'screen.fl': 'alpha t dur', 'screen.sl': 'k x y acc', 'screen.st': 't', 'screen.sw': 't', 'screen.jd': 't', 'screen._scr': XY, 'screen.ball': 'x y z sx sy vx vy', 'screen.onos.*': 't life x y z rot', 'screen._placed.*': 'x y w h',
  entViews: 'time dt splitU', defense: 't', replay: 'wt _k', 'replay.mark': 'speed', 'replay.out': 'alpha', 'replay.plan': 'netW', 'replay.path': 'len', 'replay.so': 'sx sz ex ez fx fz lx lz D wKick side h back endBack',
  'replay.sa': 'sx sz fx fz lx lz wKick', 'replay.sb': 'side bz cz', 'replay.fade': 'from', 'replay.goalView.out': 'alpha', 'replay.endView': 'seenAt', 'replay.ghostTime': 'scale vis',
};
const HUD = {
  '': 'radarAcc', scr: XY, banners: 't life', combo: 't life', 'notices.boxes.*': BOX, help: 'tagEm scale', 'help.sp': 'dist', 'help.ballBox': BOX, 'help._pr': BOX, 'help._tb': BOX, 'help._mb': BOX, 'help.cue.glide': 'x z fx fz', 'help.gauge': 't lift relT',
};
for (const k of ['_nt', '_mc', '_mu', '_bs', '_gs', '_f', '_b', '_h', '_p', '_pf', '_r', '_e', '_es', '_e2', '_es2', '_hd', '_tk', '_tf', '_dn', '_s', '_t0', '_t1']) HUD['help.' + k] = XY;
const STAGE = {
  lighting: 'sunIntensity ambientIntensity rimIntensity', 'rig.mod': 'strobe dimH dimS flash',
  'active.crowdMood': 'tension tensionRaw excite hype0 hype1 stand0 stand1 standN lean0 lean1 celebrate0 celebrate1 despair0 despair1 armsUp0 armsUp1 clap0 clap1 flash gasp0x gasp0z gasp0t gasp0a gasp1x gasp1z gasp1t gasp1a goalT chant beat t phones wavePos waveK',
};
const AUDIO = { '': '_lineUntil _vis _bigUntil _heartAt', mix: '_vis', 'mix._duck': 'until', 'mix._hush': 'until', crowd: 'tension _beatAt _sparseAt _lastSet level', _crowdEv: 'level', voice: '_busyUntil', stands: 'gloom joAt' };

/** 경기가 시작되기 앞에 (막 뒤에서) */
export function settleShapes(ctx, match) {
  realAll(ctx.chars, CHARS); realAll(ctx.camera, CAMERA); realAll(ctx.fx, FX); realAll(ctx.ui && ctx.ui.hud, HUD); realAll(ctx.stage, STAGE); realAll(ctx.audio, AUDIO);
  if (ctx.ui && ctx.ui.touch) realAll(ctx.ui.touch, { state: 'mx mz', stick: 'x0 y0 r' });
  if (match && match.players) primeShells(match);
}
