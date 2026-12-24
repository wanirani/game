// THE LOOKS OF 「새벽 서약」, Bran's great blow (PIECE 4 round 4, lane DAWN; docs/v2/FX.md 21) - what no preset of this engine can give. The curves live in src/v2/game/dawnshow.js, the rules in src/v2/play/bran.js.
//   under(...)  after the world, before the bodies: the lamps die (a multiply), the floor (the gold line, the marks where they come down, the seven long shadows, the half sun his hammer opens in the stones), the half sun behind the wall
//   over(...)   after the bodies, depth tested: six men of light, each behind a shield of his own shape - real meshes, not drawn cards; and the beam each of them comes down in
// At most 5 draws, five small programs, one mesh of about 6000 triangles for all six, no texture of its own (the engine's noise). Everything is built once while the area loads; nothing is allocated per frame.
// Colours are premultiplied; alpha 0 = light that is added. No square is written pow(x, 2.) (a phone may answer NaN below zero).
import { program } from './engine.js';

const H = '#version 300 es\nprecision highp float;\nfloat sq(float x){ return x*x; }\n';
const VEIL_VS = H + 'out vec2 v; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); v=p; gl_Position=vec4(p,0.,1.); }';
const VEIL_FS = H + `in vec2 v; out vec4 o; uniform vec4 uC,uP,uS; uniform vec3 uW;   // uC = the dark, how much · uP = his pool on the picture · uS = the sun on the picture, how much · uW = its colour on the world
void main(){ vec2 q=(v-uP.xy)*uP.zw, s=v-uS.xy; float pool=exp(-dot(q,q)), k=uC.w*(1.-.34*pool), l=uS.z*exp(-dot(s,s)*uS.w); o=vec4(mix(vec3(1.),uC.rgb+uW*l,k),1.); }`;
const FLOOR_VS = H + 'layout(location=0) in vec3 aG; uniform mat4 uVP; uniform vec4 uC; uniform vec3 uE; out vec2 v; void main(){ v=aG.xy*uC.w; vec3 p=vec3(uC.x+v.x,aG.z+1.5,uC.z+v.y); p+=normalize(uE-p)*7.; gl_Position=uVP*vec4(p,1.); }';
const FLOOR_FS = H + `in vec2 v; out vec4 o; uniform sampler2D uN; uniform vec4 uC,uL,uA,uB,uM[7]; uniform vec2 uD,uO;
// v = from him, on the floor · uD = the way he looks, uO = where the sun stands (from him) · uL = half length of the line, its strength, how far the wall has gone, its light · uA = the sun's light, length of the shadows, their dark, - · uB = the blow: reach, strength, heat, alpha of the rays · uM = the seven: x z (from him), how much he stands there, the heat of his landing
float ln(float d,float w){ return exp(-sq(d/w)); }
void main(){ vec2 sd=vec2(-uD.y,uD.x); float s=dot(v,sd), f=dot(v,uD), px=max(fwidth(s)+fwidth(f),.5), r=length(v); if(max(abs(v.x),abs(v.y))>uC.w*.999) discard; vec3 c=vec3(0.); float al=0.; float nw=texture(uN,vec2(r*.004,.37)).r, nz=texture(uN,v*.0021).r;
 // the line: thin, a warm breath over the stones at both sides, brighter where it runs
 { float e=smoothstep(0.,26.,uL.x-abs(s)), fw=max(1.5,px*.8); vec3 g=vec3(1.,.68,.27)*(ln(f-8.,fw)*1.15+.34*exp(-abs(f-8.)/9.)+.13*exp(-abs(f-8.)/34.)); c+=g*e*uL.y; c+=vec3(1.,.8,.45)*exp(-length(vec2((abs(s)-uL.x)*.5,(f-8.)))/7.)*uL.w; }
 // where each of them stands: his light on the floor, and the ring of his landing
 for(int i=0;i<6;i++){ vec4 m=uM[i]; if(m.z<.01) continue; float d=length((v-m.xy)*vec2(1.,1.)); c+=vec3(1.,.56,.17)*.22*m.z*exp(-d/24.); if(m.w>.01) c+=vec3(1.,.72,.3)*m.w*(ln(d-(1.-m.w)*62.,3.+px)*.8+.5*exp(-d/15.)); }
 // the first warm light of the chapter, low over the stones, and the shadows of the seven in it
 if(uA.x>.003){ vec2 t=v-uO; float ds=length(t); vec2 a=t/max(ds,1.); float sh=0.;
  for(int i=0;i<7;i++){ vec4 m=uM[i]; if(m.z<.01) continue; vec2 w=m.xy-uO; float dw=length(w); vec2 b=w/max(dw,1.); vec2 q=v-m.xy; float u=dot(q,b)/uA.y, x=abs(dot(q,vec2(-b.y,b.x))); if(u<-.02||u>1.02) continue; float g=1.+u*.9;
   float hw=mix(19.,16.,smoothstep(0.,.45,u)); hw=mix(hw,20.,smoothstep(.55,.72,u)); hw=mix(hw,7.5,smoothstep(.76,.82,u)); hw*=1.-smoothstep(.94,1.,u); hw=max(hw,29.*step(u,.62)*(1.-smoothstep(.5,.62,u))); hw*=g*(i<6?uA.w:1.); float so=1.5+u*9.; sh=max(sh,(1.-smoothstep(hw-so,hw+so,x))*smoothstep(-.02,.0,u)*m.z*(1.-.45*u)); }
  float gl=uA.x*(exp(-ds/520.)*.9+.18)*(.72+.5*nz); vec3 sun=vec3(1.,.50,.16)*gl*.40; c=c*(1.-.35*sh)+sun*(1.-sh); al=max(al,sh*uA.z); }
 // the hammer: a half sun of light opens in the stones before him, a front of gold runs over the floor
 if(uB.w>.003){ float an=atan(s,f), k=r/max(uB.x,1.); float up=smoothstep(-.10,.12,cos(an)); float fr=ln(r-uB.x,5.+px)*1.25+.30*exp(-max(0.,uB.x-r)/40.)*step(r,uB.x)+.4*ln(r-uB.x*.82,2.5+px); c+=vec3(1.,.66,.26)*fr*uB.y;
  float ra=0.,g2=0.; if(up>0.&&k<1.15) for(int i=int(clamp(floor(an/.46+3.),0.,6.)),e=min(6,i+1);i<=e;i++){ float q=(float(i)-3.)*.46+(nw-.5)*.05*(mod(float(i),2.)*2.-1.), le=(abs(float(i)-3.)<.5||mod(float(i),2.)>.5?1.:.74), dd=abs(an-q)*max(r,10.), wd=mix(9.,1.,clamp(k/le,0.,1.))*smoothstep(.17,.24,k); float in1=1.-smoothstep(le*.93,le,k); ra+=in1*(1.-smoothstep(wd*.4,wd+px,dd))*step(.17,k); g2+=in1*exp(-dd/(wd*2.+4.))*step(.12,k); } float arc=ln(r-uB.x*.155,3.4+px)*up+ln(f,2.4+px)*step(r,uB.x*.2)*.7;
  c+=(mix(vec3(1.,.42,.10),vec3(1.,.80,.44),uB.z)*(ra+arc)*1.05+vec3(1.,.45,.12)*g2*.42)*uB.w; al=max(al,min(1.,ra)*.4*uB.w); }
 float ed=1.-smoothstep(.86,1.,max(abs(v.x),abs(v.y))/uC.w); o=vec4(c*ed,min(1.,al)*ed); }`;
const SUN_VS = H + 'uniform mat4 uVP; uniform vec4 uS,uK; uniform vec3 uRt; out vec2 v; void main(){ int i=gl_VertexID; vec2 q=vec2(i==0||i==3||i==5?-1.:1.,i==0||i==1||i==3?-1.:1.); vec2 p=vec2(q.x*2.25,q.y>0.?2.12:0.); v=vec2(p.x,p.y); vec3 P=uS.xyz+(uRt*p.x+vec3(0.,1.,0.)*p.y)*uS.w; gl_Position=uVP*vec4(P,1.); }';
const SUN_FS = H + `in vec2 v; out vec4 o; uniform vec4 uK; uniform sampler2D uN;   // uK = how high its middle stands (in radii, below 0 = under the floor), alpha, rays, time
void main(){ vec2 p=v-vec2(0.,uK.x); float d=length(p), a=atan(p.x,p.y), aa=fwidth(d)*1.5; float hz=smoothstep(0.,.03,v.y);
 float disc=1.-smoothstep(1.-aa,1.,d); vec3 c=mix(vec3(1.,.80,.42),vec3(.98,.40,.09),smoothstep(.15,1.,d)); c*=.93+.14*texture(uN,p*vec2(.11,.42)+vec2(uK.w*.02,0.)).r; c+=vec3(.12,.09,.05)*exp(-sq((1.-d)/.05)); float band=.90+.10*smoothstep(.3,.7,sin(v.y*46.+texture(uN,vec2(v.x*.2,v.y)).r*3.)); c*=mix(band,1.,smoothstep(.0,.5,v.y));
 // the rays of the order's sign: seven, broad at the root; between them the thin ones that only air makes
 float ra=0.; for(int i=0;i<7;i++){ float q=(float(i)-3.)*.449; float x=abs(a-q)*d, w=.125*(1.-clamp((d-1.10)/(i==3?.86:.52+.18*mod(float(i),2.)),0.,1.)); ra=max(ra,(1.-smoothstep(w*.55,w+.012,x))*smoothstep(1.09,1.13,d)); }
 if(hz*uK.y<.004){ o=vec4(0.); return; } float thin=texture(uN,vec2(a*.85+uK.w*.012,.31)).r*texture(uN,vec2(a*2.3-uK.w*.02,.77)).g; float halo=.46*exp(-max(0.,d-1.)*2.6)+.16*exp(-max(0.,d-1.)*.95); halo*=(.62+1.5*thin); float fo=1.-smoothstep(1.35,2.1,length(v*vec2(.92,1.)));
 vec3 g=(vec3(1.,.44,.12)*halo+vec3(1.,.60,.22)*ra*.62*uK.z)*fo*(1.-disc); float A=disc*.96; o=vec4((c*A+g)*uK.y*hz,A*uK.y*hz); }`;
const MEN_VS = H + `layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec4 aQ; uniform mat4 uVP; uniform vec4 uP[6],uQ[6]; uniform vec2 uD; uniform vec3 uE; uniform float uT,uG;
// aP = x to his right, y up, z ahead (px) · aN = normal, which of the six · aQ = part (0 cloth, 1 iron, 2 shield, 3 what he carries), edge distance or height, u, v · uP = his place, alpha · uQ = how far his shield still has to fall, how much of him is there (0..1), lean, how much has gone again
out vec3 n,e; out vec4 q; out vec3 w; flat out float al; flat out vec2 g;
void main(){ int i=int(aN.w+.5); vec4 P=uP[i], Q=uQ[i]; vec3 p=aP, m=aN.xyz; if(aQ.x<.5){ float h=1.-clamp(p.y/88.,0.,1.); p.z-=h*h*(5.+13.*Q.z)+h*2.2*sin(uT*5.+p.x*.13+aN.w*1.7); p.x+=h*1.6*sin(uT*3.7+aN.w*2.1); }
 float cl=cos(Q.z*.42), sl=sin(Q.z*.42); p.yz=vec2(p.y*cl-p.z*sl,p.z*cl+p.y*sl); m.yz=vec2(m.y*cl-m.z*sl,m.z*cl+m.y*sl); if(aQ.x>1.5&&aQ.x<2.5) p.y+=Q.x; p*=uG; vec3 R=vec3(uD.y,0.,-uD.x), F=vec3(uD.x,0.,uD.y); vec3 W=P.xyz+R*p.x+vec3(0.,p.y,0.)+F*p.z; n=R*m.x+vec3(0.,m.y,0.)+F*m.z; e=uE-W; q=aQ; w=vec3(aP.xy,(W.y-P.y)/uG); if(aQ.x>1.5&&aQ.x<2.5) W+=normalize(e)*96.*uG;   // (his shield is of light: it is seen before him from every side, though he holds it on the far side)
  al=P.w; g=vec2(aQ.x>1.5&&aQ.x<2.5?999.:Q.y*210.,Q.w*210.-1.); gl_Position=uVP*vec4(W,1.); if(P.w<.004) gl_Position=vec4(2.,2.,2.,1.); }`;
const MEN_FS = H + `in vec3 n,e; in vec4 q; in vec3 w; flat in float al; flat in vec2 g; out vec4 o; uniform vec4 uK; uniform sampler2D uN;   // uK = the sun behind them (0..1), warmth, time, - · g = he is there up to this height, gone up to this one
float ln(float d,float w){ return exp(-sq(d/w)); }
void main(){ vec3 N=normalize(n), V=normalize(e); if(dot(N,V)<0.) N=-N; float f=1.-abs(dot(N,V)), rim=pow(max(0.,f),2.1), a; vec3 c; float nz=texture(uN,vec2(w.x*.004+w.y*.0011,w.y*.0035)+uK.z*.02).r;
 // he is there from the feet up, a bright seam runs up him; he goes from the feet up
 float y=w.y+7.*(nz-.5)*2., hi=g.x-y, lo=y-g.y; if(hi<0.||lo<0.) discard; float sm=(exp(-hi/3.5)*step(g.x,205.)+exp(-lo/4.)*step(1.,g.y));
 vec3 gold=vec3(1.,.70,.30), deep=vec3(.36,.17,.05);
 if(q.x>1.5&&q.x<2.5){   // the shield: a clear rim, a clear sign, its face like horn with a lamp behind it
  float ed=q.y, aa=max(fwidth(ed),.4), rm=1.-smoothstep(4.,4.+aa,ed), in2=ln(ed-7.6,.8+aa*.5)*.7; vec2 u=q.zw; float d=length(u), an=atan(u.x,u.y); float a2=max(fwidth(d),.3);
  float sun=ln(d-9.,1.5+a2*.6)*smoothstep(-1.5,.4,u.y)+ln(u.y+.6,1.3+a2*.6)*step(abs(u.x),17.); for(int i=0;i<5;i++){ float t=(float(i)-2.)*.62; sun+=(1.-smoothstep(1.4,1.4+a2,abs(an-t)*d))*smoothstep(12.5,13.5,d)*(1.-smoothstep(21.,22.5,d)); } sun=min(1.,sun);
  float body=.13+.14*nz+.20*exp(-ed*.16); c=gold*vec3(.86,.72,.6)*body*(1.-.6*uK.x); c+=gold*.10*ln(u.x,1.6)*step(8.,ed)*(1.-uK.x); float bev=(.80+.24*smoothstep(-52.,48.,u.y)-.05*u.x*.04)*(.88+.14*smoothstep(.0,2.2,ed)); c=mix(c,gold*vec3(1.05,1.14,1.38)*bev,rm)+gold*in2*.7*(1.-rm); c+=vec3(1.,.82,.5)*sun*.95; a=max(.24+.30*uK.x,max(rm,sun*.9)); c+=gold*sm; o=vec4(min(c,vec3(1.)),a)*al; return; }
 else {   // the man: dark inside, his edge is light; what he carries is all light
  float th=.55+.6*nz; vec3 body=mix(deep*.30,deep*1.05,clamp(w.z/110.,0.,1.))*th; if(q.x>2.5) body=gold*(.62+.3*max(0.,N.y)); else if(q.x>.5) body*=1.35; c=body*(1.-.80*uK.x)+gold*rim*(q.x>.5?1.1:.85)*(1.+.25*uK.x); if(q.x<.5) c+=gold*.10*pow(abs(sin(q.z*7.+q.w)),5.)*(1.-.5*uK.x); a=(q.x>2.5?.92:.74+.25*rim)+.26*uK.x; }
 c+=gold*sm*1.1; o=vec4(c,1.)*min(1.,a)*al; }`;
const BEAM_VS = H + 'layout(location=0) in vec4 aB; uniform mat4 uVP; uniform vec4 uP[6],uB[6]; uniform vec3 uRt; out vec2 v; out float k; void main(){ int i=int(aB.z+.5); vec4 B=uB[i]; k=B.x; v=aB.xy; vec3 W=uP[i].xyz+uRt*(aB.x*B.y)+vec3(0.,aB.y*B.z,0.); gl_Position=k<.004?vec4(2.,2.,2.,1.):uVP*vec4(W,1.); }';
const BEAM_FS = H + 'in vec2 v; in float k; out vec4 o; void main(){ float x=abs(v.x), y=v.y; float core=exp(-sq(x/.10)), halo=exp(-x*4.)*(1.-x), fade=(1.-smoothstep(.25,1.,y)); vec3 c=vec3(1.,.82,.50)*core*.85+vec3(1.,.50,.16)*halo*.50; o=vec4(c*fade*k,core*.35*fade*k); }';

const GN = 26, SEG = 26;
/** THE SIX, each a little older than the one before him: what he stands behind (its outline as seen from the front, px, from its middle), what he wears on his head, what he carries. The order is the order in which they were relieved */
const SHAPE = {
  heater: (t) => { const c = Math.cos(t), s = Math.sin(t); return poly([[-29, 40], [-10, 36], [0, 41], [10, 36], [29, 40], [30, 6], [22, -24], [0, -52], [-22, -24], [-30, 6]], c, s); },
  flat: (t) => poly([[-27, 42], [27, 42], [28, 12], [19, -24], [0, -56], [-19, -24], [-28, 12]], Math.cos(t), Math.sin(t)),
  tower: (t) => poly([[-29, 50], [-14, 55], [14, 55], [29, 50], [30, -46], [18, -52], [-18, -52], [-30, -46]], Math.cos(t), Math.sin(t)),
  kite: (t) => poly([[-27, 26], [-19, 42], [0, 49], [19, 42], [27, 26], [26, 6], [17, -26], [0, -62], [-17, -26], [-26, 6]], Math.cos(t), Math.sin(t)),
  oval: (t) => { const c = Math.cos(t) / 27, s = Math.sin(t) / 51; return 1 / Math.sqrt(c * c + s * s); },
  round: () => 36,
};
function poly(P, c, s) { let best = 1e9; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], ex = b[0] - a[0], ey = b[1] - a[1], det = ex * s - ey * c; if (Math.abs(det) < 1e-9) continue; const u = (a[1] * c - a[0] * s) / det, r = (ex * a[1] - ey * a[0]) / det; if (u >= -1e-6 && u <= 1 + 1e-6 && r > 0 && r < best) best = r; } return best; }
export const MEN = [
  { shield: 'heater', y: 54, x: -2, helm: 'great', gear: 'halberd', h: 1.0 }, { shield: 'flat', y: 55, x: -2, helm: 'kettle', gear: 'blade', h: 0.97 }, { shield: 'tower', y: 55, x: -2, helm: 'visor', gear: 'none', h: 1.03 },
  { shield: 'kite', y: 62, x: -2, helm: 'nasal', gear: 'shovel', h: 0.98 }, { shield: 'oval', y: 54, x: -2, helm: 'cone', gear: 'spear', h: 1.0 }, { shield: 'round', y: 60, x: -2, helm: 'hood', gear: 'mace', h: 1.04 },
];
/** one mesh of all six: x y z · nx ny nz i · part a b c */
function build() {
  const D = [], I = []; const nv = () => D.length / 11, v = (x, y, z, nx, ny, nz, i, p, a, b, c) => { const l = Math.hypot(nx, ny, nz) || 1; D.push(x, y, z, nx / l, ny / l, nz / l, i, p, a, b, c); };
  /** a turned body: rows [radius, y, z of its middle], squeezed front to back by q, its radius bent by w(a, k) */
  const lathe = (i, part, P, seg, q, w, cx = 0) => { const b = nv(); P.forEach((p, k) => { const o = P[Math.max(0, k - 1)], u = P[Math.min(P.length - 1, k + 1)], ny = -(u[0] - o[0]), nr = u[1] - o[1]; for (let s = 0; s <= seg; s++) { const a = s / seg * Math.PI * 2, r = p[0] * (w ? w(a, p[1]) : 1); v(cx + Math.sin(a) * r, p[1], (p[2] ?? 0) + Math.cos(a) * r * q, Math.sin(a) * nr, ny, Math.cos(a) * nr / q, i, part, p[1], a / 2, i * 1.3); } }); for (let k = 0; k < P.length - 1; k++) for (let s = 0; s < seg; s++) { const p = b + k * (seg + 1) + s, n = p + seg + 1; I.push(p, n, p + 1, p + 1, n, n + 1); } };
  const ball = (i, part, x, y, z, r, ky = 1) => { const P = []; for (let k = 0; k <= 5; k++) { const a = Math.PI * (1 - k / 5); P.push([Math.max(0.01, Math.sin(a) * r), y + Math.cos(a) * r * ky, z]); } lathe(i, part, P, 9, 1, null, x); };
  /** a flat piece in the plane x-y, a little thick: its outline is a fan round its first point */
  const plate = (i, O, z, t) => { for (const s of [1, -1]) { const b = nv(); for (const p of O) v(p[0], p[1], z + s * t, 0, 0, s, i, 3, 0, 0, 0); for (let k = 1; k < O.length - 1; k++) I.push(b, b + k, b + k + 1); } };
  const pole = (i, x, z, y0, y1, r) => lathe(i, 3, [[r, y0, z], [r, y1, z]], 6, 1, null, x);
  /** a tube from a to b, ra to rb thick */
  const tube = (i, part, a, b, ra, rb) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, u = d.map((x) => x / l), s = Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], p = [u[1] * s[2] - u[2] * s[1], u[2] * s[0] - u[0] * s[2], u[0] * s[1] - u[1] * s[0]], pl = Math.hypot(...p), P = p.map((x) => x / pl), Q = [u[1] * P[2] - u[2] * P[1], u[2] * P[0] - u[0] * P[2], u[0] * P[1] - u[1] * P[0]], o = nv(); for (const [c, r] of [[a, ra], [b, rb]]) for (let k = 0; k <= 8; k++) { const t = k / 8 * Math.PI * 2, n = [0, 1, 2].map((j) => P[j] * Math.cos(t) + Q[j] * Math.sin(t)); v(c[0] + n[0] * r, c[1] + n[1] * r, c[2] + n[2] * r, n[0], n[1], n[2], i, part, c[1], 0.3, 0); } for (let k = 0; k < 8; k++) I.push(o + k, o + k + 9, o + k + 1, o + k + 1, o + k + 9, o + k + 10); };
  MEN.forEach((M, i) => {
    const h = M.h, B = i * 1.7;
    lathe(i, 0, [[29, 2, -8], [25.5, 18, -5.5], [21.5, 38, -3], [18.5, 56, -1], [19, 72, 0], [20.5, 83, 0], [16, 91, 0], [8, 95, 0]].map((p) => [p[0], p[1] * h, p[2]]), 30, 0.62, (a, y) => 1 + (0.09 * Math.sin(a * 7 + B) + 0.05 * Math.sin(a * 13 + B * 2)) * Math.max(0, 1 - y / 80));   // the long cloak
    ball(i, 1, 18.5, 86 * h, 0, 9.6, 0.74); ball(i, 1, -18.5, 86 * h, 0, 9.6, 0.74); const Y = 92 * h;
    if (M.helm === 'great') lathe(i, 1, [[8.6, Y, 1], [9.8, Y + 8, 1], [9.9, Y + 20, 1], [8.6, Y + 23.5, 1], [0.1, Y + 24, 1]], 14, 1.05);
    else if (M.helm === 'kettle') lathe(i, 1, [[7.6, Y, 1], [8.4, Y + 11, 1], [15.5, Y + 12.5, 1], [15.5, Y + 13.6, 1], [8.8, Y + 16, 1], [7.4, Y + 22, 1], [0.1, Y + 25, 1]], 14, 1.05);
    else if (M.helm === 'visor') { lathe(i, 1, [[8.6, Y, 1], [9.7, Y + 8, 1.5], [9.6, Y + 15, 1], [7, Y + 22, 0], [0.1, Y + 25, -1]], 14, 1.12); lathe(i, 1, [[1.4, Y + 21, -3], [2.4, Y + 30, -5], [3.2, Y + 34, -11], [0.1, Y + 30, -17]], 7, 1.6); }
    else if (M.helm === 'nasal') lathe(i, 1, [[7.4, Y, 1], [8.8, Y + 8, 1], [9.2, Y + 13, 1], [6.4, Y + 21, 0.5], [0.1, Y + 28, 0]], 14, 1.05);
    else if (M.helm === 'cone') lathe(i, 1, [[8, Y, 1], [9.3, Y + 12, 1], [7.4, Y + 19, 1], [3, Y + 27, 0.5], [1, Y + 34, 0], [0.1, Y + 38, 0]], 14, 1.05);
    else lathe(i, 0, [[13, Y - 3, 0], [11.5, Y + 6, 0], [11, Y + 14, 0], [8, Y + 22, -2], [0.1, Y + 26, -5]], 14, 1.1);
    const X = 33, Z = 10; { const hy = M.gear === 'mace' || M.gear === 'blade' ? 68 : 74, z = M.gear === 'blade' ? Z + 4 : M.gear === 'mace' ? Z + 3 : Z; if (M.gear !== 'none') { tube(i, 1, [20, 84 * h, 0], [29, 64, -3], 5.6, 4.6); tube(i, 1, [29, 64, -3], [X, hy, z], 4.8, 3.6); ball(i, 1, X, hy, z, 4.4); } }
    if (M.gear === 'halberd') { pole(i, X, Z, 4, 156, 1.5); plate(i, [[X, 156], [X + 1.6, 158], [X, 180], [X - 1.6, 158]], Z, 0.9); plate(i, [[X, 142], [X + 15, 137], [X + 18, 147], [X + 15, 157], [X, 152]], Z, 0.8); plate(i, [[X, 145], [X - 11, 147], [X, 150]], Z, 0.8); }
    else if (M.gear === 'blade') { plate(i, [[X - 2.2, 72], [X + 2.2, 72], [X + 2, 132], [X, 142], [X - 2, 132]], Z + 4, 0.8); plate(i, [[X - 9, 70], [X + 9, 70], [X + 9, 73], [X - 9, 73]], Z + 4, 1.4); pole(i, X, Z + 4, 58, 71, 1.4); }
    else if (M.gear === 'shovel') { pole(i, X, Z, 4, 128, 1.6); plate(i, [[X - 9, 128], [X + 9, 128], [X + 10, 146], [X + 5, 155], [X - 5, 155], [X - 10, 146]], Z, 1); }
    else if (M.gear === 'spear') { pole(i, X, Z, 2, 170, 1.4); plate(i, [[X, 168], [X + 4, 176], [X, 194], [X - 4, 176]], Z, 0.9); }
    else if (M.gear === 'mace') { pole(i, X, Z + 3, 62, 118, 1.7); ball(i, 3, X, 124, Z + 3, 4.6); for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; plate(i, [[X - 8 * Math.cos(a), 124], [X, 133], [X + 8 * Math.cos(a), 124], [X, 115]], Z + 3 + 5 * Math.sin(a), 0.7); } }
    {   // the shield, bowed over his arm: rings from the middle to the rim, so the distance to the rim is known everywhere
      const S0 = SHAPE[M.shield], S = (t) => S0(t) * 1.06, K = [0, 0.45, 0.8, 1], b = nv(), zs = 21, bow = M.shield === 'tower' ? 9 : M.shield === 'round' ? 6 : 8, zo = (x, y) => zs + (M.shield === 'round' ? bow * (1 - (x * x + y * y) / 1296) : bow * (1 - x * x / 900));
      for (let k = 0; k < K.length; k++) for (let s = 0; s <= SEG * 2; s++) { const t = s / (SEG * 2) * Math.PI * 2, R = S(t), c = Math.cos(t), y = Math.sin(t), r = R * K[k], x0 = c * r, y0 = y * r, sl = 2 * bow / 900 * x0; let ed = R * (1 - K[k]); { const dt = 0.06, r1 = S(t - dt), r2 = S(t + dt), sk = (r2 - r1) / (2 * dt) / R; ed /= Math.sqrt(1 + sk * sk); } v(M.x + x0, M.y + y0, zo(x0, y0), sl, M.shield === 'round' ? 2 * bow / 1296 * y0 : 0, 1, i, 2, ed, x0, y0 - (M.shield === 'round' ? -4 : 4)); }
      const w = SEG * 2 + 1; for (let k = 0; k < K.length - 1; k++) for (let s = 0; s < SEG * 2; s++) { const p = b + k * w + s, n = p + w; I.push(p, n, p + 1, p + 1, n, n + 1); }
    }
  });
  return { D: new Float32Array(D), I: new Uint16Array(I) };
}

export class DawnLook {
  constructor(gl, tex) {
    this.gl = gl; this.noise = tex.noise; this.draws = 0; this.low = false;
    this.pVeil = program(gl, VEIL_VS, VEIL_FS, 'dawn.dark'); this.pFloor = program(gl, FLOOR_VS, FLOOR_FS, 'dawn.floor'); this.pSun = program(gl, SUN_VS, SUN_FS, 'dawn.sun'); this.pMen = program(gl, MEN_VS, MEN_FS, 'dawn.men'); this.pBeam = program(gl, BEAM_VS, BEAM_FS, 'dawn.beam');
    this.S = {   // plain numbers, written once a picture by game/dawnshow.js
      dark: new Float32Array(4), pool: new Float32Array(4), sunP: new Float32Array(4), warm: new Float32Array(3),
      grid: new Float32Array(4), line: new Float32Array(4), light: new Float32Array(4), blow: new Float32Array(4), seven: new Float32Array(28), dir: new Float32Array(2), sunO: new Float32Array(2),
      sun: new Float32Array(4), sunK: new Float32Array(4), men: new Float32Array(24), menQ: new Float32Array(24), menK: new Float32Array(4), beam: new Float32Array(24), t: new Float32Array(1), grow: new Float32Array([1]), menOn: false, beamOn: false,
    };
    this._build();
  }
  _vao(data, layout, idx, dyn) {
    const gl = this.gl, vao = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    let st = 0, o = 0; for (const n of layout) st += n * 4; layout.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, st, o); o += n * 4; });
    let ib = null; if (idx) { ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); } gl.bindVertexArray(null); return { vao, buf, ib };
  }
  _build() {
    const gl = this.gl; this.none = gl.createVertexArray();
    { const N = GN + 1, I = []; this.gd = new Float32Array(N * N * 3); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = (j * N + i) * 3; this.gd[o] = i / GN * 2 - 1; this.gd[o + 1] = j / GN * 2 - 1; } for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { const p = j * N + i, q = p + N; I.push(p, q, p + 1, p + 1, q, q + 1); } this.floor = this._vao(this.gd, [3], new Uint16Array(I), true); this.floorN = I.length; }
    { const m = build(); this.men = this._vao(m.D, [3, 4, 4], m.I); this.menN = m.I.length; }
    { const D = []; for (let i = 0; i < 6; i++) for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) D.push(x, y, i, 0); this.beam = this._vao(new Float32Array(D), [4]); }
  }
  /** the floor round him, asked once at the press: h(x, z) -> its height */
  ground(x, z, y, reach, h) {
    const D = this.gd, G = this.S.grid; G[0] = x; G[1] = y; G[2] = z; G[3] = reach; for (let i = 0; i < D.length; i += 3) { const g = h(x + D[i] * reach, z + D[i + 1] * reach); D[i + 2] = g > y - 150 && g < y + 60 ? g : y; }
    const gl = this.gl; gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.floor.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D);
  }
  clear() { const S = this.S; S.dark[3] = 0; S.line[1] = S.line[3] = 0; S.light[0] = 0; S.blow[1] = S.blow[3] = 0; S.sunK[1] = 0; S.menOn = S.beamOn = false; S.seven.fill(0); }
  _begin() { const gl = this.gl; this.draws = 0; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.noise); }
  _end() { const gl = this.gl; gl.bindVertexArray(null); gl.depthMask(true); gl.activeTexture(gl.TEXTURE0); return this.draws; }
  under(vp, eye, R) {
    const gl = this.gl, S = this.S; this._begin();
    if (S.dark[3] > 0.003) { const p = this.pVeil; gl.useProgram(p.p); gl.bindVertexArray(this.none); gl.uniform4fv(p.u.uC, S.dark); gl.uniform4fv(p.u.uP, S.pool); gl.uniform4fv(p.u.uS, S.sunP); gl.uniform3fv(p.u.uW, S.warm); gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.DST_COLOR, gl.ZERO); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST); this.draws++; }
    if (S.sunK[1] > 0.003) { const p = this.pSun; gl.useProgram(p.p); gl.bindVertexArray(this.none); gl.uniformMatrix4fv(p.u.uVP, false, vp); gl.uniform4fv(p.u.uS, S.sun); gl.uniform4fv(p.u.uK, S.sunK); gl.uniform3fv(p.u.uRt, R); gl.uniform1i(p.u.uN, 0); gl.drawArrays(gl.TRIANGLES, 0, 6); this.draws++; }
    if (S.line[1] > 0.003 || S.line[3] > 0.003 || S.light[0] > 0.003 || S.blow[3] > 0.003 || S.menOn) { const p = this.pFloor; gl.useProgram(p.p); gl.bindVertexArray(this.floor.vao); gl.uniformMatrix4fv(p.u.uVP, false, vp); gl.uniform4fv(p.u.uC, S.grid); gl.uniform3fv(p.u.uE, eye); gl.uniform1i(p.u.uN, 0); gl.uniform4fv(p.u.uL, S.line); gl.uniform4fv(p.u.uA, S.light); gl.uniform4fv(p.u.uB, S.blow); gl.uniform4fv(p.u.uM, S.seven); gl.uniform2fv(p.u.uD, S.dir); gl.uniform2fv(p.u.uO, S.sunO); gl.drawElements(gl.TRIANGLES, this.floorN, gl.UNSIGNED_SHORT, 0); this.draws++; }
    return this._end();
  }
  over(vp, eye, R) {
    const gl = this.gl, S = this.S; this._begin();
    if (S.menOn) { const p = this.pMen; gl.useProgram(p.p); gl.bindVertexArray(this.men.vao); gl.depthMask(true); gl.uniformMatrix4fv(p.u.uVP, false, vp); gl.uniform4fv(p.u.uP, S.men); gl.uniform4fv(p.u.uQ, S.menQ); gl.uniform4fv(p.u.uK, S.menK); gl.uniform2fv(p.u.uD, S.dir); gl.uniform3fv(p.u.uE, eye); gl.uniform1fv(p.u.uT, S.t); gl.uniform1fv(p.u.uG, S.grow); gl.uniform1i(p.u.uN, 0); gl.drawElements(gl.TRIANGLES, this.menN, gl.UNSIGNED_SHORT, 0); gl.depthMask(false); this.draws++; }
    if (S.beamOn) { const p = this.pBeam; gl.useProgram(p.p); gl.bindVertexArray(this.beam.vao); gl.uniformMatrix4fv(p.u.uVP, false, vp); gl.uniform4fv(p.u.uP, S.men); gl.uniform4fv(p.u.uB, S.beam); gl.uniform3fv(p.u.uRt, R); gl.drawArrays(gl.TRIANGLES, 0, 36); this.draws++; }
    return this._end();
  }
  dispose() { const gl = this.gl; for (const p of [this.pVeil, this.pFloor, this.pSun, this.pMen, this.pBeam]) gl.deleteProgram(p.p); for (const m of [this.floor, this.men, this.beam]) { gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.buf); if (m.ib) gl.deleteBuffer(m.ib); } gl.deleteVertexArray(this.none); }
}
