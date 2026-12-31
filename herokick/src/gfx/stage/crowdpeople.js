// src/gfx/stage/crowdpeople.js — how a spectator is drawn (look v2, 2026-12-23). Owner gfx-stage; used by crowd.js only.
//# allFunctionsCalledOnLoad
// A fan = one instance of three upright quads that turn to the camera: body (7 bodies in civil clothes × 19 frames), head (26 heads × 4
// views, looks at the ball on its own) and one thing in the hand (phone, flag, drum, lettered cloth, mosaic card). 6 triangles, one
// program, one mesh per chunk. The pictures come from assets/tex/crowd/fans.webp, rendered from our own player body by tools/crowd/*.py;
// a texel holds "how much skin | shirt | trim | dark" × painted light, so skin, hair, clothes and team colours are free per person.
// Every choice (sit, clap, hands on the head, jump …) is made in the vertex shader from the mood of crowdmood.js plus two random numbers
// per seat: nothing is updated per fan on the CPU and no two people keep the same beat.

import * as THREE from '../three.js';
import { breathe } from '../../core/slice.js';
import { ATLAS, FRAME, CELL, FR } from './crowdatlas.js';

export const ATLAS_FILE = 'tex/crowd/fans.webp';
/** things in the hand (aLook.w & 15) */
export const PROP = Object.freeze({ none: 0, phone: 1, flag: 2, bigFlag: 3, drum: 4, cloth: 5, banner: 6, camera: 7 });
/** aLook.w bits above the prop: never sits · owns a scarf to hold high · works here (bench, stewards, photographers: no songs, no waves) · stands by choice, but does not sing with the block */
export const STANDS = 16, SCARF = 32, STAFF = 64, LOOSE = 128;

const F = (name) => String(FR[name]);
const NB = ATLAS.bodies * ATLAS.frames, HEAD0 = NB, CLOTH0 = NB + ATLAS.heads * ATLAS.views;

const VERT_HEAD = /* glsl */`
uniform highp sampler2D uMeta;
uniform float uCT;
uniform vec4 uA[3], uB[3], uG[2], uW, uBall, uMo;
uniform vec3 uSC[6];
attribute vec4 aSeat, aLook, aCol, aTrim, aCard;
varying vec3 vT;            // uv, height above the floor
flat varying float vSh;     // shade under the roof
flat varying vec4 vC0, vC1, vC2, vC3;   // skin + kind · shirt + lowest v · trim + phase · dark + spare
float hR, hP, hBias;
float rnd(float k) { return fract(sin(hR * 91.73 + k * 12.9898 + hP * 37.71) * 43758.5453); }
vec3 skinCol(float k) { vec3 c = k < .5 ? vec3(.97,.76,.61) : k < 1.5 ? vec3(.93,.68,.50) : k < 2.5 ? vec3(1.,.82,.69) : k < 3.5 ? vec3(.80,.55,.37) : k < 4.5 ? vec3(.89,.62,.44) : k < 5.5 ? vec3(.56,.36,.24) : vec3(.40,.25,.17); return c * c * vec3(1.14, .98, .84); }
vec3 hairCol(float k) { return k < 3.5 ? vec3(.020,.017,.018) : k < 5.5 ? vec3(.050,.028,.017) : k < 6.5 ? vec3(.13,.065,.030) : k < 7.5 ? vec3(.34,.19,.07) : k < 8.5 ? vec3(.24,.055,.020) : k < 9.5 ? vec3(.30,.29,.29) : vec3(.58,.57,.56); }
vec3 legCol(float k) { return k < 1.5 ? vec3(.050,.085,.17) : k < 2.5 ? vec3(.10,.17,.30) : k < 4.5 ? vec3(.036,.036,.044) : k < 5.5 ? vec3(.085,.085,.095) : k < 6.5 ? vec3(.33,.26,.17) : vec3(.11,.11,.065); }
`;

const VERT = /* glsl */`#include <beginnormal_vertex>
vec3 W = instanceMatrix[3].xyz;
float size = length(instanceMatrix[1].xyz);
int sd = int(aSeat.y + .5);
vec4 A = uA[sd], B = uB[sd];
hR = aSeat.z; hP = aSeat.w;
float ct = uCT, r2 = rnd(1.), r3 = rnd(2.);
int bits = int(aLook.w + .5), prop = bits & 15; bool pocket = false;
bool stands = (bits & 16) != 0, scarf = (bits & 32) != 0, staff = (bits & 64) != 0, ultra = stands && !staff && (bits & 128) == 0, cool = staff && sd == 2;

// ── what happens around this seat ──
float gasp = 0., miss = 0., kick = 0.;
for (int i = 0; i < 2; i++) {
  vec4 g = uG[i];
  float k = step(2., g.w), d = length(W.xz - g.xy), t = ct - g.z - d / 90. - .22 * hR, hold = mix(.50, 1.5, k) + .5 * r2;
  float e = (g.w - 2. * k) * clamp(1.15 - d / 70., .35, 1.) * smoothstep(0., .1, t) * (1. - smoothstep(hold, hold + .45, t));
  if (k > .5) miss = max(miss, e); else gasp = max(gasp, e);
  // the blow itself runs through the stand as a ring: everybody it passes leaves the seat for a moment
  float tk = (ct - g.z - d / 48. - .07 * hR) / mix(.46, .60, k);
  kick = max(kick, step(0., tk) * step(tk, 1.) * sin(3.14159 * tk) * (g.w - 2. * k) * clamp(1.25 - d / 80., .45, 1.) * mix(1., .55, k));
}
float wd = mod(aSeat.x - uW.x + uW.z * .5, uW.z) - uW.z * .5;
float wave = staff ? 0. : uW.y * exp(-wd * wd / 3.06);
float since = ct - uMo.w;                                                    // seconds since the last goal
float desp = A.w * (.75 + .25 * r2), cel = A.z * step(.30 * hR, since);
if (!staff && prop == 0 && cel > .3 && sd < 2 && r3 < .30 && since > .35 + .8 * hR) { prop = ${PROP.flag}; pocket = true; }   // little flags come out when their team has scored
float sink = smoothstep(.7 + 2.4 * hR, 1.0 + 2.4 * hR, since) * step(.30, r2);   // heads in hands first, then they sit down one by one
float want = max(max(A.y, wave), max(step(r3, gasp * 1.7), step(r3, .35 + miss) * step(.2, miss)));
float show = smoothstep(.06 + .4 * hR, .22 + .4 * hR, uMo.z);                      // a special: phones and flags
want = max(want, step(.35, hR) * show);
float up = smoothstep(.22 + .5 * hR, .40 + .5 * hR, want);
if (stands || (hR < .035 && !staff)) up = 1.;
if (miss > .2 && r2 < .86) up = 1.; else if (desp > .3) up = !stands && r3 < .13 ? 0. : 1. - sink;      // a few never get up
float card = smoothstep(0., 1., 1.6 * uW.w - .6 * aCard.w);
float beat = abs(sin(3.14159 * (uMo.y + .22 * hP)));
float T = ct * (.86 + .28 * r2) + hP * 7.;

// ── which picture ──
float per = 3.2 + 4.5 * r3, slot = floor(ct / per + hP * 9.), q = rnd(slot + 3.), q2 = rnd(slot + 40.);
float hz = 3.1 + 1.5 * r2;
bool tick2 = fract(T * hz) < .5, slow2 = fract(T * (1.5 + .7 * r3)) < .55;
int f; float jump = 0., shout = 0., down = 0.;
if (card > .5) f = ${F('up_v')};
else if (cool) { up = stands ? 1. : 0.; desp = miss = cel = 0.; f = prop == ${PROP.camera} ? ${F('sit_cam')} : stands ? (q < .8 ? ${F('up_rest')} : ${F('up_shout')}) : ${F('sit_rest')}; }
else if (up < .30) {
  if (desp > .3) { f = q < .62 ? ${F('sit_sad')} : q < .82 ? ${F('sit_lean')} : ${F('sit_fold')}; down = step(q2, .75); }
  else if ((B.y > .25 && r2 < B.y + .1) || q > .93) f = tick2 ? ${F('sit_clap0')} : ${F('sit_clap1')};
  else { float le = .22 + .62 * A.x, k = (q - le) / (1. - le); f = k < 0. ? ${F('sit_lean')} : k < .46 ? ${F('sit_rest')} : k < .78 ? ${F('sit_fold')} : ${F('sit_talk')}; }
} else if (up < .72) f = ${F('rise')};
else if (desp > .3 && miss < .2) { float k = since < 1.6 ? r2 : q2; f = k < .50 ? ${F('up_head')} : k < .76 ? ${F('up_what')} : ${F('up_rest')}; down = step(.42, r3); }
else if (miss > .2 && r2 < .86) { f = r2 < .64 ? ${F('up_head')} : ${F('up_what')}; shout = step(.5, r3); }
else if (prop == ${PROP.phone} && show > .4) f = ${F('up_phone')};
else if (prop == ${PROP.drum}) f = fract(uMo.y * 2. + .5) < .5 ? ${F('up_pump')} : ${F('up_fist')};
else if (prop == ${PROP.flag} || prop == ${PROP.bigFlag}) f = max(max(cel, show), B.w) > .25 || q < .45 ? (slow2 ? ${F('up_fist')} : ${F('up_pump')}) : ${F('up_rest')};
else if (wave > .5) f = ${F('up_v')};
else if (cel > .25 || max(B.x, B.w * .8) > .30 + .5 * r3 || (ultra && uMo.x > .35)) {
  float k = scarf ? q * .7 : q;                                               // scarf high · arms · fists · clapping overhead
  shout = step(.25, fract(T * 1.7 + r3)); jump = max(cel, .35 * B.x);
  f = scarf && k < .34 ? ${F('up_scarf')} : k < .56 ? (slow2 ? ${F('up_v')} : ${F('up_y')}) : k < .80 ? (tick2 ? ${F('up_fist')} : ${F('up_pump')}) : (tick2 ? ${F('up_clap0')} : ${F('up_clap1')});
  if (prop == ${PROP.cloth}) f = ${F('up_scarf')};
} else if (B.y > .25 || q > .86) f = tick2 ? ${F('up_clap0')} : ${F('up_clap1')};
else if (gasp > .1) { f = q < .4 ? ${F('up_shout')} : q < .75 ? ${F('up_what')} : ${F('up_fist')}; shout = 1.; }
else { f = q < .64 ? ${F('up_rest')} : q < .76 ? ${F('up_shout')} : q < .84 ? ${F('up_what')} : ${F('up_rest')}; shout = step(.64, q) * step(q, .84); }

vec4 fa = texelFetch(uMeta, ivec2(f, 2), 0), fb = texelFetch(uMeta, ivec2(f, 3), 0);

// ── the card: turned to the camera, tilted half way back when it looks down steeply ──
vec3 cam = (cameraPosition - W) * mat3(instanceMatrix) / (size * size);
float camD = distance(cameraPosition.xz, W.xz);   // things held up fold away close to the camera (a conceded goal is seen from over the front rows) and when the other side has scored
float ch = length(cam.xz); vec2 ld = cam.xz / max(ch, 1e-3);
float tilt = clamp((atan(cam.y, ch) - .30) * .5, 0., .45);
vec3 right = vec3(ld.y, 0., -ld.x), upv = vec3(-ld.x * sin(tilt), cos(tilt), -ld.y * sin(tilt));
float ba = atan(ld.x, ld.y);                                                  // where the camera stands, seen from the fan
float mir = ba + .35 * (r2 - .5) > 0. ? -1. : 1.;
// the whole figure: breath, sway, jump, song
float first = clamp((since - .30 * hR) / .62, 0., 1.), wild = exp(-max(since, 0.) * .55);
float hop = jump * (.26 + .26 * wild * cel) * pow(abs(sin(6.2832 * ((.95 + .35 * r2) * ct + hP))), .75) + (ultra ? .17 * uMo.x * beat : 0.);
hop = max(hop, cel * .62 * sin(3.14159 * first));                              // the goal: one side goes up as one
if (!cool && prop != ${PROP.banner}) hop += .40 * kick * (.65 + .35 * r2);
if (staff) hop *= .3;                                                         // the bench has a roof over its head
hop += (f == ${F('sit_clap1')} || f == ${F('up_clap1')} ? .012 : 0.) + .5 * wave * .2;
float sway = (.020 + .030 * uMo.x * float(ultra) + .02 * jump) * sin(6.2832 * (.23 + .12 * r3) * ct + 40. * hP);
float br = 1. + .006 * sin(T * 1.7);
int part = int(position.z + .5);
vec2 c01 = position.xy, P = vec2(0.); vec2 uv = vec2(0.); float lowV = 9., kind = 0., y;
vec4 ce, bx; hBias = .32 + .08 * hR;
bool front = aTrim.w > .5;                                                     // front row: legs stay behind the parapet
if (part == 0) {
  int cell = int(aLook.x + .5) * ${ATLAS.frames} + f;
  ce = texelFetch(uMeta, ivec2(cell, 0), 0); bx = texelFetch(uMeta, ivec2(cell, 1), 0);
  float y0 = min(bx.z, .02), k = (bx.w - y0) / (bx.w - bx.z);
  P.x = mir > 0. ? mix(bx.x, bx.y, c01.x) : mix(-bx.y, -bx.x, c01.x); P.y = mix(y0, bx.w, c01.y);
  uv = vec2(mir > 0. ? mix(ce.x, ce.z, c01.x) : mix(ce.z, ce.x, c01.x), mix(ce.y + (ce.w - ce.y) * k, ce.y, c01.y)); lowV = ce.w;
} else if (part == 1) {
  // head: turns to the ball, now and then to a neighbour; nods
  vec3 lb = (vec3(uBall.x, 0., uBall.y) - W) * mat3(instanceMatrix);
  float lam = clamp(.8 * atan(lb.x, max(lb.z, 1.)), -.85, .85) + (rnd(slot + 70.) < .14 ? (r3 > .5 ? .7 : -.7) : .16 * sin(T * .6));
  float psi = lam - ba, m = psi < 0. ? -1. : 1.; int v = shout > .5 ? 2 : abs(psi) > .43 ? 1 : 0;
  if (down > .5) v = 3;
  if (f == ${F('up_phone')}) v = 0;
  int cell = ${HEAD0} + v * ${ATLAS.heads} + int(aLook.y + .5);
  ce = texelFetch(uMeta, ivec2(cell, 0), 0); bx = texelFetch(uMeta, ivec2(cell, 1), 0);
  float hk = mix(1.20, 1., smoothstep(.70, .90, size)) * (.97 + .06 * r3);
  vec2 h = vec2(m > 0. ? mix(bx.x, bx.y, c01.x) : mix(-bx.y, -bx.x, c01.x), mix(bx.z, bx.w, c01.y)) * hk;
  float a = radians(fa.z) * mir + .05 * sin(T * 1.3 + 3. * r3) + .10 * sway * 5. - .10 * jump * sin(T * 9.), cs = cos(a), sn = sin(a);
  P = vec2(fa.x * mir, fa.y - .006 + .008 * sin(T * 2.1)) + vec2(cs * h.x - sn * h.y, sn * h.x + cs * h.y);
  uv = vec2(m > 0. ? mix(ce.x, ce.z, c01.x) : mix(ce.z, ce.x, c01.x), mix(ce.w, ce.y, c01.y));
  hBias += fa.w > .5 ? -.02 : .02;
} else {
  vec2 hand = vec2(fb.x * mir, fb.y), sz = vec2(0.), at = hand; float ang = 0.; hBias += .05; kind = -1.;
  if (card > .02) { kind = 1.; sz = vec2(.52, .44) * card; at = vec2(0., fa.y + .42); hBias += .03; }
  else if (prop == ${PROP.phone} && f == ${F('up_phone')}) { kind = 2.; sz = vec2(.15, .26) * (1. + .55 * show); at = hand + vec2(0., .10); }
  else if (prop == ${PROP.flag} || prop == ${PROP.bigFlag}) {
    float big = float(prop - 2), wv = max(max(cel, show), .35 + .65 * B.w);
    kind = 3.; sz = mix(vec2(.62, .74), vec2(1.55, 1.95), big) * smoothstep(5. + 5. * big, 8. + 5. * big, camD) * (1. - smoothstep(.35, .75, desp));
    if (up < .3) hand = vec2(.24 * mir, .75);
    ang = (.12 + .50 * wv * mix(1., .75, big)) * sin(6.2832 * mix(.95, .42, big) * (.9 + .2 * r2) * ct + 9. * hP) + .1 * (r3 - .5);
    vec2 g = vec2(c01.x - .04, c01.y - .06) * sz; at = hand + vec2(cos(ang) * g.x - sin(ang) * g.y, sin(ang) * g.x + cos(ang) * g.y); sz = vec2(0.); P = at;
  } else if (prop == ${PROP.drum}) { kind = 4.; sz = vec2(.60, .50); at = vec2(0., 1.02 + .012 * step(.8, beat)); }
  else if (prop == ${PROP.cloth} && f == ${F('up_scarf')}) { kind = 5.; sz = vec2(1.36, .30); at = vec2(0., fb.y + .01); ang = .03 * sin(T * 2.); }
  else if (prop == ${PROP.banner}) { kind = 5.; sz = vec2(3.2, .62); at = vec2(0., .80); hBias = .55; hop = 0.; sway = 0.; }
  else if (prop == ${PROP.camera}) { kind = 6.; sz = vec2(.40, 1.36); at = vec2(.03 * mir, .70); }
  else if (f == ${F('sit_talk')} && r2 < .6) { kind = 7.; sz = vec2(.105, .15); at = hand + vec2(.01 * mir, .085); }
  if (kind < 0.) P = vec2(0.);
  else if (sz.x > 0.) { vec2 g = (c01 - .5) * sz; P = at + vec2(cos(ang) * g.x - sin(ang) * g.y, sin(ang) * g.x + cos(ang) * g.y); }
  uv = vec2(c01.x, c01.y);
  if (kind > 4.5 && kind < 5.5) { int cell = ${CLOTH0} + int(mod(floor(r2 * 97.) + (prop == ${PROP.banner} ? 0. : 2.), 2.)) + (prop == ${PROP.banner} ? 0 : 2); ce = texelFetch(uMeta, ivec2(cell, 0), 0); uv = vec2(mix(ce.x, ce.z, c01.x), mix(ce.w, ce.y, c01.y)); }
}
y = P.y;
P.y = P.y * br + hop; P.x += sway * max(P.y - .5, 0.);
vec3 hkP = right * P.x + upv * P.y + vec3(0., -.45, 0.);
if (front) hBias = .20 + .03 * float(part) + (part == 2 && prop == ${PROP.banner} ? .5 : 0.);
if (part == 2 && kind > 4.5 && prop == ${PROP.banner}) hkP = vec3(P.x, P.y - .45, .42);   // a long cloth hangs along the row, it does not turn
objectNormal = normalize(vec3(ld.x, 0., ld.y) + right * (c01.x - .5) * (part == 2 ? .2 : 1.1) + vec3(0., 1.05, 0.));
vT = vec3(uv, y);
float lk = aLook.z, sk = mod(lk, 8.), hr = mod(floor(lk / 8.), 16.), lg = floor(lk / 128.);
vC0 = vec4(skinCol(sk), kind); vC1 = vec4(aCol.rgb, lowV); vC2 = vec4(aTrim.rgb, hP); vT.z = min(y, 3.);
vSh = aCol.w * (1. + .16 * cel - .26 * desp * (1. - cel));                      // the mood in the light: one side glows, the other goes grey
vC3 = vec4(part == 1 ? hairCol(hr) : legCol(lg), aTrim.w);
if (part == 1 && r3 < .5) vC2.rgb = r3 < .22 && sd < 2 ? uSC[sd] : vC1.rgb;       // not every hat in the second colour
if (kind == 1.) vC1.rgb = uBall.w > .5 ? (mod(floor(aCard.w * 9.) + floor(aSeat.w * 3.), 2.) < .5 ? vec3(1., .55, .08) : vec3(.9)) : aCard.rgb;
if (kind > 2.5) { vC1.rgb = uSC[sd]; vC2.rgb = uSC[sd + 3]; }
if (kind > 5.5) vSh = min(vSh, 1.);`;

const FRAG_HEAD = /* glsl */`
uniform sampler2D uAtlas;
uniform vec4 uBall;
uniform float uCT;
varying vec3 vT;
flat varying float vSh;
flat varying vec4 vC0, vC1, vC2, vC3;
vec3 hkGlow;
`;

const FRAG = /* glsl */`
hkGlow = vec3(0.);
float kind = vC0.w, lum = 1., cov = 1.; vec3 col;
if (kind < .5 || (kind > 4.5 && kind < 5.5)) {
  vec4 t = texture2D(uAtlas, vec2(vT.x, min(vT.y, vC1.w - ${(0.8 / ATLAS.h).toFixed(6)})), -.4);
  float s = t.r + t.g + t.b + t.a;
  cov = smoothstep(.20, .34, s);
  if (s < .25) discard;
  col = (t.r * vC0.rgb + t.g * vC1.rgb + t.b * vC2.rgb + t.a * vC3.rgb) / s;
  lum = pow(clamp((s - ${ATLAS.lift.toFixed(3)}) / ${(1 - ATLAS.lift).toFixed(3)}, 0., 1.), ${ATLAS.gamma.toFixed(2)});
} else {
  vec2 p = vT.xy;
  if (kind < 1.5) { col = vC1.rgb; lum = .72 + .2 * p.y; }
  else if (kind < 2.5) {                                                       // phone: dark body, lit screen edge, lamp
    vec2 d = abs(p - .5); float lamp = smoothstep(.50, .10, length((p - vec2(.5, .74)) * vec2(1., 1.75)));
    if (max(d.x - .31, d.y - .46) > 0. && lamp < .35) discard;
    col = vec3(.03); lum = .9; hkGlow = vec3(3.4, 3.5, 3.8) * lamp * (.35 + .65 * lamp) + vec3(.06, .08, .12) * step(d.x, .24) * step(d.y, .40);
  } else if (kind < 3.5) {                                                     // cloth on a stick
    float ph = vC2.w * 6.2832, a = p.x * 7.5 - uCT * 7.0 + ph, w = .045 * p.x * sin(a), yy = (p.y + w - .42) / .54;
    if (p.x < .045) { if (p.y > .985) discard; col = vec3(.35, .24, .14); lum = .8; }
    else {
      if (yy < 0. || yy > 1. || p.x > .985 - .012 * sin(a * .5 + yy * 5.)) discard;
      float k = mod(floor(vC2.w * 13.), 4.);                                   // quarters · halves · sash · diamond: no stripes that a country flies
      float m = k < .5 ? abs(step(.5, yy) - step(.5, p.x)) : k < 1.5 ? step(p.x * .9 + .03, yy) : k < 2.5 ? step(abs(yy - .9 * p.x - .05), .19) : step(abs(yy - .5) * .8 + abs(p.x - .52), .30);
      col = mix(vC1.rgb, vC2.rgb, m); lum = .66 + .26 * cos(a + 1.1) * smoothstep(0., .3, p.x) - .10 * (1. - yy);
    }
  } else if (kind > 6.5) {                                                      // paper cup
    float w = .30 + .16 * p.y; if (abs(p.x - .5) > w) discard;
    col = p.y > .30 && p.y < .62 ? vC1.rgb : vec3(.88, .86, .82); lum = p.y > .93 ? .25 : .95 - .5 * abs(p.x - .42);
  } else if (kind > 5.5) {                                                      // photographer: body, long pale lens towards the pitch, one leg
    vec2 m = vec2((p.x - .5) * .40, p.y * 1.36); vec2 l = m - vec2(0., 1.17); float rr = length(l);
    bool cb = abs(m.x + .015) < .095 && m.y > 1.10 && m.y < 1.265, hump = abs(m.x + .015) < .045 && m.y > 1.2 && m.y < 1.305;
    if (rr < .082) { col = rr > .066 ? vec3(.74, .73, .70) : rr > .054 ? vec3(.03) : mix(vec3(.02, .03, .06), vec3(.16, .22, .36), smoothstep(.05, -.04, l.y + l.x)); lum = rr > .066 ? .80 + 2. * l.y : .8; if (length(l - vec2(-.018, .022)) < .011) lum = 2.2; }
    else if (cb || hump) { col = vec3(.022); lum = .8; }
    else if (abs(m.x) < .012 && m.y < 1.1) { col = vec3(.03); lum = .7; }
    else discard;
  } else {                                                                     // drum on the belly
    vec2 d = (p - .5) * 2.; float el = length(d * vec2(1., 2.6) - vec2(0., 1.25)), side = step(abs(d.x), 1.) * step(-.62 - .36 * sqrt(max(0., 1. - d.x * d.x)), d.y) * step(d.y, .5);
    if (el > 1. && side < .5) discard;
    col = el < .88 ? vec3(.86, .82, .74) : el < 1. ? vC2.rgb : abs(d.y + .42 + .3 * sqrt(max(0., 1. - d.x * d.x))) < .1 ? vC2.rgb : vC1.rgb;
    lum = el < 1. ? .92 : .35 + .55 * sqrt(max(0., 1. - d.x * d.x));
  }
}
// warm light, cool shade, darker towards the feet
lum *= mix(.55, 1., smoothstep(-.05, .75, vT.z)) * vSh;
col = max(mix(vec3(dot(col, vec3(.21, .72, .07))), col, 1.18), 0.);
col *= 1. - .30 * (max(col.r, max(col.g, col.b)) - min(col.r, min(col.g, col.b)));     // strong colours a little deeper: team red stays red in full sun
col *= mix(vec3(.96, .94, 1.12), vec3(1.05, 1.0, .94), smoothstep(.05, .6, lum)) * (.16 + 1.10 * lum);
col /= 1. + .42 * dot(col, vec3(.3, .5, .2)) * max(col.r, max(col.g, col.b));     // white hats must not glow in the bloom
diffuseColor.rgb *= col; diffuseColor.a = cov;`;

const DESAT = `#include <opaque_fragment>
gl_FragColor.rgb += hkGlow;
gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(dot(gl_FragColor.rgb, vec3(.3, .59, .11))), uBall.z);`;

/** One material for every person (Lambert: rig dims, strobes, night and fog reach them) */
export function peopleMaterial(uniforms) {
  const m = new THREE.MeshLambertMaterial({ side: THREE.FrontSide, alphaToCoverage: true });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = 'attribute float aChunk;\nuniform float uShow[16];\n' + VERT_HEAD + sh.vertexShader
      .replace('#include <beginnormal_vertex>', 'if (uShow[int(aChunk + .5)] < .5) { gl_Position = vec4(2., 2., 2., 1.); return; }\n' + VERT)      // a section out of sight costs one line
      .replace('#include <begin_vertex>', 'vec3 transformed = hkP;')
      // a flat picture stands in the middle of the seat: pull its depth forward to where knees and hands would be
      .replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 q = projectionMatrix * vec4(mvPosition.xyz * (1. - hBias / max(-mvPosition.z, 1.)), 1.); gl_Position.z = q.z / q.w * gl_Position.w; }');
    sh.fragmentShader = FRAG_HEAD + sh.fragmentShader
      .replace('#include <color_fragment>', FRAG)
      .replace('#include <opaque_fragment>', DESAT);
  };
  m.uniforms = uniforms;                                   // three.js ignores it here; stage.js counts texture memory by it
  m.customProgramCacheKey = () => 'hk-crowd-people';
  return m;
}

/** three upright unit quads: x −, y 0…1, z = part (0 body, 1 head, 2 thing in the hand) */
export function peopleGeometry() {
  const P = [], I = [];
  for (let k = 0; k < 3; k++) { P.push(0, 0, k, 1, 0, k, 1, 1, k, 0, 1, k); const b = k * 4; I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(P.length), 3));
  g.setIndex(I);
  return g;
}

// ── atlas ──────────────────────────────────────────────────────────────────

let metaTex = null;
/** places of the pictures: row 0 uv, row 1 size in metres, rows 2–3 per frame (head place, tilt, order · right hand) */
export function metaTexture() {
  if (metaTex) return metaTex;
  const n = CELL.length / 8, w = 256, d = new Float32Array(w * 4 * 4);
  for (let i = 0; i < n; i++) {
    const c = i * 8, o = i * 4;
    d[o] = CELL[c] / ATLAS.w; d[o + 1] = CELL[c + 1] / ATLAS.h; d[o + 2] = (CELL[c] + CELL[c + 2]) / ATLAS.w; d[o + 3] = (CELL[c + 1] + CELL[c + 3]) / ATLAS.h;
    for (let k = 0; k < 4; k++) d[w * 4 + o + k] = CELL[c + 4 + k];
  }
  FRAME.forEach((f, i) => { d.set([f[0], f[1], f[2], f[3]], (w * 2 + i) * 4); d.set([f[4], f[5], 0, 0], (w * 3 + i) * 4); });
  metaTex = new THREE.DataTexture(d, w, 4, THREE.RGBAFormat, THREE.FloatType);
  metaTex.needsUpdate = true;                                                 // 16 KB, shared by every arena, never freed
  return metaTex;
}

/** the four grey planes of the file → one RGBA texture (k = 1 or 1/2 size). In strips with a breath between them: in one piece it stops the loading picture */
const STRIP = 128;
async function unpack(im, k) {
  const w = ATLAS.w * k, h = ATLAS.h * k, out = new Uint8Array(w * h * 4), all = new Uint32Array(out.buffer);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = STRIP;
  const g = cv.getContext('2d', { willReadFrequently: true });
  for (let p = 0; p < 4; p++) for (let y = 0; y < h; y += STRIP) {
    const n = Math.min(STRIP, h - y), up = p * 8, at = y * w;
    g.clearRect(0, 0, w, STRIP);
    g.drawImage(im, (p & 1) * ATLAS.w, (p >> 1) * ATLAS.h + y / k, ATLAS.w, n / k, 0, 0, w, n);
    const a = new Uint32Array(g.getImageData(0, 0, w, n).data.buffer);   // whole pixels at a time (little-endian, like every device that runs this)
    for (let i = 0, m = w * n; i < m; i++) all[at + i] |= (a[i] & 255) << up;
    await breathe();
  }
  return { out, w, h };
}

/** no picture file (no assets, broken download): plain painted figures in the same places, so nothing else has to know */
function stub() {
  const k = 0.25, w = ATLAS.w * k, h = ATLAS.h * k, out = new Uint8Array(w * h * 4);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d', { willReadFrequently: true });
  for (let p = 0; p < 4; p++) {
    g.clearRect(0, 0, w, h); g.fillStyle = '#d8d8d8';
    for (let i = 0; i < CELL.length / 8; i++) {
      const [x, y, cw, ch, x0, x1, y0, y1] = CELL.slice(i * 8, i * 8 + 8).map((v, j) => (j < 4 ? v * k : v)), sx = cw / (x1 - x0), X = (m) => x + (m - x0) * sx, Y = (m) => y + (y1 - m) * ch / (y1 - y0);
      if (i < NB) {
        const f = FRAME[i % ATLAS.frames], ny = f[1], hip = ny - 0.52;
        if (p === 1) { g.beginPath(); g.ellipse(X(f[0]), Y((ny + hip) / 2 - 0.02), 0.21 * sx, 0.30 * sx, 0, 0, 7); g.fill(); }
        if (p === 3) for (const s of [-0.1, 0.1]) g.fillRect(X(f[0] + s - 0.07), Y(hip + 0.06), 0.14 * sx, Y(y0) - Y(hip + 0.06));
        if (p === 0) { g.beginPath(); g.arc(X(f[4]), Y(f[5]), 0.05 * sx, 0, 7); g.fill(); }
        if (p === 1) { g.lineWidth = 0.09 * sx; g.strokeStyle = '#c8c8c8'; g.beginPath(); g.moveTo(X(f[0] - 0.17), Y(ny - 0.12)); g.lineTo(X(f[4]), Y(f[5])); g.stroke(); }
      } else if (i < CLOTH0) {
        if (p === 0) { g.beginPath(); g.ellipse(X(0.01), Y(0.11), 0.09 * sx, 0.13 * sx, 0, 0, 7); g.fill(); }
        if (p === 3) { g.beginPath(); g.ellipse(X(0), Y(0.17), 0.10 * sx, 0.09 * sx, 0, 3.1, 6.3); g.fill(); }
      } else if (p === 1) g.fillRect(x, y, cw, ch);
    }
    const a = g.getImageData(0, 0, w, h).data;
    for (let i = 0, n = w * h; i < n; i++) out[i * 4 + p] = a[i * 4] * (a[i * 4 + 3] / 255);
  }
  for (let i = 0; i < out.length; i += 4) { const s = out[i] + out[i + 1] + out[i + 2] + out[i + 3]; if (s > 230) for (let p = 0; p < 4; p++) out[i + p] = out[i + p] * 230 / s; }
  return { out, w, h };
}

/** the picture for unpack(). An <img> is decoded once more, in one piece, on the main thread when a canvas first draws it (159 ms on a slow machine); a bitmap made from the bytes is decoded on another thread. The pixels are the same to the byte */
async function atlasPicture(assets) {
  if (!assets || !assets.has || assets.has(ATLAS_FILE) !== true) return null;
  if (typeof createImageBitmap === 'function' && assets.buffer && assets.stow) {
    try {
      const raw = await assets.buffer(ATLAS_FILE);
      if (raw) { const bits = await createImageBitmap(new Blob([raw], { type: 'image/webp' })); assets.stow(ATLAS_FILE); return bits; }
    } catch { /* the <img> below */ }
  }
  return assets.image(ATLAS_FILE);
}

const shared = new Map();   // size → { p: Promise<{ tex, art }>, refs }: one atlas for every arena of that quality, the last dispose() frees it
export function acquireAtlas(assets, half) {
  const key = half ? 1 : 2;
  let e = shared.get(key);
  if (!e) {
    e = { refs: 0, p: (async () => {
      let im = null;
      try { im = await atlasPicture(assets); } catch { im = null; }
      const art = !!(im && im.width === ATLAS.w * 2), { out, w, h } = art ? await unpack(im, half ? 0.5 : 1) : stub();
      if (im && im.close) im.close();
      const tex = new THREE.DataTexture(out, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
      tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true; tex.anisotropy = 2;
      tex.needsUpdate = true;
      return { tex, art };
    })() };
    shared.set(key, e);
  }
  e.refs++;
  return e;
}
export function releaseAtlas(half, e) {
  if (!e || --e.refs > 0) return;
  const key = half ? 1 : 2;
  if (shared.get(key) === e) shared.delete(key);
  e.p.then((a) => a.tex.dispose(), () => {});
}
