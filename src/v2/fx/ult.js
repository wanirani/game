// The great blow 「만월의 종」 (ULT): its own looks - what no preset of this engine can give. docs/v2/FX.md 19
//   under(...)  is drawn after the world and its shadows and BEFORE the bodies: the dark of the night over the whole world (a multiply, on every tier - no post pass needed), the full moon
//               behind the hero, the dial of twelve moons on the ground, the ground cracked in lines of light. So the hero and everybody he reaches stand bright in front of all of it.
//   over(...)   is drawn after the bodies: the bell of light, the lash that whirls out wide (a sheet with one bright line in it), the ring in the air, the lances of moonlight (depth tested: they fall BEHIND a face).
// One draw call each (at most 8 at a time), one texture of 256 x 256 (the moon, painted by the GPU while the area loads), five small programs, all of it built at load. Nothing is allocated per frame.
// The state is plain numbers in this.S, written once per picture by src/v2/game/ultshow.js. Colours are premultiplied; alpha 0 = light that is added.
import { program } from './engine.js';

// sq(): a square is never written pow(x, 2.) here. GLSL leaves pow undefined for x < 0: a desktop compiler makes x*x of it, a phone's may answer NaN - a black dial, a torn moon
const H = '#version 300 es\nprecision highp float;\nfloat sq(float x){ return x*x; }\n';
const NOISE = `
float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=p*2.03+17.1; a*=.5; } return s; }`;

const FULL_VS = H + 'out vec2 v; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); v=p; gl_Position=vec4(p,0.,1.); }';
// the night over the world: a multiply. uP = where the hero stands on the picture (his pool of moonlight), and how wide it is
const VEIL_FS = H + `in vec2 v; out vec4 o; uniform vec4 uC; uniform vec4 uP;
void main(){ vec2 q=(v-uP.xy)*uP.zw; float pool=exp(-dot(q,q)), k=uC.w*(1.-.42*pool); float e=.92+.08*exp(-dot(v,v)*.6); o=vec4(mix(vec3(1.),uC.rgb*e,k),1.); }`;
// the face of the moon: the dark seas where they really lie, five ages of craters, the bright rays of the three young ones
const BAKE_FS = H + NOISE + `
in vec2 v; out vec4 o;
float sea(vec2 p,vec2 c,float r){ vec2 d=p-c; return (1.-smoothstep(r*.72,r*1.16,length(d))); }
float crat(vec2 p,float n,float seed,float den){ vec2 g=p*n,i=floor(g); float s=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 c=i+vec2(x,y); float a=h1(c+seed); if(a>den) continue; vec2 q=c+.5+(vec2(h1(c+seed+3.1),h1(c+seed+7.7))-.5)*.7; float r=.16+.26*h1(c+seed+5.3); vec2 d=g-q; float l=length(d)/r;
  float rim=exp(-sq((l-1.)*4.5)), lit=dot(d/(length(d)+1e-4),vec2(-.7,.7)); s+=rim*(.45+.55*lit)-(l<1.?(.38*(1.-l*l*.6)-.25*lit*l):0.); } return s; }
float rays(vec2 p,vec2 c,float n,float len,float sd){ vec2 d=p-c; float l=length(d),a=atan(d.y,d.x)*n; float f=pow(vn(vec2(a,sd)),2.2)*1.7; return f*exp(-l/len)*smoothstep(.03,.07,l)+exp(-sq(l/.045))*.9; }
void main(){ vec2 p=v; float r=length(p); vec2 w=p+(vec2(fb(p*4.1+3.),fb(p*4.1+9.))-.5)*.22; float m=0.;
  m=max(m,sea(w,vec2(-.22,.50),.30)); m=max(m,sea(w,vec2(.21,.45),.19)); m=max(m,sea(w,vec2(.41,.14),.22)); m=max(m,sea(p+(w-p)*.4,vec2(.74,.29),.105)*.95); m=max(m,sea(w,vec2(.68,-.10),.16)*.85); m=max(m,sea(w,vec2(.50,-.27),.10)*.8);
  m=max(m,sea(w,vec2(-.62,.24),.28)*.92); m=max(m,sea(w,vec2(-.55,-.07),.23)*.9); m=max(m,sea(w,vec2(-.32,.10),.17)*.7); m=max(m,sea(w,vec2(-.20,-.35),.20)*.8); m=max(m,sea(w,vec2(-.52,-.40),.12)*.9); m=max(m,sea(w*vec2(.35,1.6),vec2(0.,1.31),.14)*.6); m=max(m,sea(w,vec2(.05,.22),.08)*.6);
  vec2 s=p/(.55+.45*sqrt(max(0.,1.-r*r)));   // (a ball: what lies near the edge is seen from the side)
  float c=crat(s,3.2,1.,.38)*.55+crat(s,6.5,21.,.5)*.5+crat(s,13.,43.,.6)*.42+crat(s,27.,67.,.6)*.3;
  float a=.80+.16*(fb(s*7.)-.5)-m*(.44+.14*(fb(s*9.+5.)-.5)); a+=c*(.30-.17*m);
  a+=(rays(p,vec2(-.10,-.67),9.,.42,1.7)*.30+rays(p,vec2(-.33,.15),7.,.15,5.2)*.26+rays(p,vec2(-.60,.13),6.,.10,8.4)*.22+rays(p,vec2(-.68,.40),5.,.06,3.3)*.2);
  o=vec4(vec3(clamp(a,.06,1.)),1.); }`;
const MOON_VS = H + `layout(location=0) in vec4 aP; layout(location=1) in vec2 aQ; uniform mat4 uVP; uniform vec4 uM; uniform vec3 uRt,uUp,uFw; uniform float uB; uniform vec2 uZ; out vec2 v; out vec3 w; out float g; out vec3 e;   // uZ = how far toward the eye its depth is taken (it hangs BEFORE the wall behind him, whatever juts out of it), the ground's height
void main(){ vec2 p=aP.xy,c=aP.zw; float s=aQ.x; w=vec3(aQ.y,1.,s); int q3=gl_VertexID%3; e=vec3(q3==0,q3==1,q3==2); v=p; vec3 P;
 if(aQ.y<.5){ float b=uB,k=b*(.35+s*.9); vec2 l=p-c; l.x*=mix(1.,cos(b*(3.+s*8.)),min(1.,b*4.)); float a=b*(s-.5)*8.; l=mat2(cos(a),sin(a),-sin(a),cos(a))*l*(1.-.5*b); c*=1.+k*1.25; c.y+=b*.25*s-b*b*.8*(.4+s); w.y=1.-smoothstep(.25+.45*s,.62+.38*s,b); w.z=mix(1.,.30+1.15*pow(abs(cos(b*(3.+s*8.)+s*2.)),1.6),min(1.,b*7.)); P=uM.xyz+(uRt*(c.x+l.x)+uUp*(c.y+l.y))*uM.w-uFw*k*uM.w*.25; }
 else { P=uM.xyz+(uRt*p.x+uUp*p.y)*uM.w+uFw*6.; w.y=1.-min(1.,uB*1.6); }
 gl_Position=uVP*vec4(P,1.); vec4 q=uVP*vec4(P-uFw*uZ.x,1.); gl_Position.z=q.z/q.w*gl_Position.w; g=P.y-uZ.y; }`;
const MOON_FS = H + `in vec2 v; in vec3 w,e; in float g; out vec4 o; uniform sampler2D uT; uniform vec4 uK; uniform float uB;   // uK = brightness, alpha, halo, flash
void main(){ float d=length(v);
 if(w.x>.5){ float q=max(0.,d-.97), h=.42*exp(-q*4.2)+.20*exp(-q*1.25), f=(1.-smoothstep(1.7,3.,d)); if(d<.96) h*=.75*smoothstep(0.,.08,uB); h*=smoothstep(-4.,90.,g); o=vec4(vec3(.42,.58,1.)*h*f*uK.z*w.y*uK.y,0.); return; }
 float aa=fwidth(d)*1.4, m=uB>.001?(1.-smoothstep(1.,1.02,d)):1.-smoothstep(1.-aa,1.,d); m*=mix(smoothstep(-3.,16.,g),1.,min(1.,uB*20.)); if(m<.004) discard;
 float t=texture(uT,v*.492+.5).r, z=sqrt(max(0.,1.-d*d)); vec3 c=mix(vec3(.20,.27,.46),vec3(.94,.97,1.0),t); c=mix(c,c*vec3(1.02,1.,.96),smoothstep(.5,1.,t)*.6); c*=.72+.30*z; c+=vec3(.30,.42,.75)*pow(d,7.)*.45;
 c*=uK.x; if(uB>.001){ float ed=min(e.x,min(e.y,e.z)), el=1.-smoothstep(0.,max(fwidth(ed)*1.8,.02),ed), hot=exp(-uB*5.); c*=w.z; c+=vec3(.62,.82,1.35)*el*(.35+1.5*hot); c+=vec3(.5,.66,1.1)*hot*.22; } c+=vec3(.6,.7,.9)*uK.w; float A=m*w.y*uK.y; o=vec4(c*A,A); }`;
const GRID_VS = H + `layout(location=0) in vec3 aG; uniform mat4 uVP; uniform vec4 uC; uniform vec3 uE; uniform vec2 uF; out vec2 v; void main(){ float a=aG.x; vec2 d=vec2(cos(a),sin(a))*aG.y*uC.w; v=vec2(dot(d,vec2(-uF.y,uF.x)),dot(d,uF)); vec3 p=vec3(uC.x+d.x,aG.z+1.5,uC.z+d.y); p+=normalize(uE-p)*9.; gl_Position=uVP*vec4(p,1.); }`;   // v = (to the right of, along) the line of sight
// the dial: twelve moons (full behind him, new in front of him), the hand that lights them, sixty ticks, a star of twelve points; the ground that breaks
const GRID_FS = H + `in vec2 v; out vec4 o; uniform vec4 uC,uD,uS,uX; uniform sampler2D uN; uniform float uLow;   // uD = lit 0..1, alpha, pulse, time · uS = crack centre x y, reach, heat · uX = crack alpha, pool, aim x y
float ln(float d,float w){ return exp(-sq(d/w)); }
void main(){ float R=uC.w/1.06, r=length(v), u=r/R; vec3 c=vec3(0.); float al=0.; float a=atan(v.x,v.y)/6.2831853; a=a<0.?a+1.:a;   // 0 = away from the eye, clockwise
 float px=max(fwidth(r),.6), fw=max(1.5,px);
 if(uD.y>.003){ float lit=uD.x*12.4-.2, done=smoothstep(0.,.02,uD.x-a);
  float circ=ln(r-R,fw)*1.+ln(r-R*.955,fw*.7)*.55+ln(r-R*.80,fw*.7)*.6+ln(r-R*.50,fw*.6)*.4; circ*=mix(.16,1.,done);
  float t60=a*60.,tk=abs(fract(t60+.5)-.5)/60.*6.2832*r, hr=step(.5,1.-abs(sign(mod(floor(t60+.5),5.)))); float ticks=ln(tk,fw*.75)*smoothstep(.955,.965,u)*(1.-smoothstep(.99,1.,u))*mix(.35,1.,done);
  float star=0.; if(uLow<.5){ float ap=.80*R*.2588; for(int i=0;i<6;i++){ float q=float(i)*.5235988+.2617994; float e=dot(v,vec2(cos(q),sin(q))); star=max(star,ln(abs(e)-ap,fw*.55)); } star*=.15*(1.-smoothstep(.78,.80,u))*mix(.15,1.,done); }
  float j=floor(a*12.+.5), ja=j/12.*6.2831853; j=mod(j,12.); vec2 mc=vec2(sin(ja),cos(ja))*R*.875, q=(v-mc)/(R*.052); q=vec2(q.x*cos(ja)-q.y*sin(ja),q.x*sin(ja)+q.y*cos(ja)); float md=length(q), on=smoothstep(j-.1,j+.5,lit*1.), ph=j/12.;
  float disc=(1.-smoothstep(1.-fw/(R*.05),1.,md)), term=cos(ph*6.2831853)*sqrt(max(0.,1.-q.y*q.y)), sd=ph<.5?1.:-1.; float lt=smoothstep(-.09,.09,q.x*sd+term)*disc; if(j<.5) lt=disc; 
  float crater=.82+.18*texture(uN,q*.21+j*.13).r; float fresh=on*(1.-smoothstep(.8,3.2,lit-j)); float rim=ln((md-1.)*R*.052,fw*.8);
  c+=vec3(.62,.80,1.25)*(circ*.85+ticks*.8+star); c+=vec3(1.05,1.12,1.25)*lt*crater*on*.95; c+=vec3(.55,.70,1.1)*rim*(.25+.75*on); c+=vec3(1.5,1.2,.7)*fresh*(lt*.5+.55*exp(-md*1.3)); c+=vec3(.35,.5,.95)*on*exp(-md*1.6)*.35;
  float hd=(uD.x-a); hd=hd<0.?hd+1.:hd; if(uD.x<.999) c+=vec3(.7,.85,1.25)*exp(-hd*30.)*.4*smoothstep(.45,.95,u)*(1.-smoothstep(.97,1.,u))*smoothstep(.06,.3,u);
  c*=1.+uD.z*1.5; al+=disc*.35*on; c*=uD.y; al*=uD.y; }
 c+=vec3(.16,.22,.36)*uX.y*exp(-u*u*3.2);
 if(uX.x>.003){ vec2 p=v-uS.xy; float q=length(p),k=q/uS.z; if(k<1.){ float an=atan(p.y,p.x)/6.2831853; float g=0.,h=0.;
   for(int i=0;i<2;i++){ float n=i==0?11.:23., st=i==0?0.:.30; float wb=(texture(uN,vec2(q*.0016+float(i)*.37,an*2.)).r-.5)*.13+(texture(uN,vec2(q*.0052,an*3.+.4)).g-.5)*.034; float x=(an+wb*smoothstep(0.,.35,k))*n+float(i)*.31, ce=floor(x+.5), rn=fract(sin(ce*12.99+float(i)*4.1)*437.58), len=.45+.55*rn; if(i==1) len*=.85; float dd=abs(x-ce)/n*6.2831853*max(q,14.), wd=(i==0?6.4:3.4)*(1.-k/len)*(.6+.6*rn); float inr=(1.-smoothstep(len*.8,len,k))*smoothstep(st-.02,st+.05,k+.02); if(wd>0.){ g+=inr*(1.-smoothstep(wd*.35,wd+fw,dd)); h+=inr*exp(-dd/(wd*2.6+3.)); } }
   float edge=uX.x; vec3 hot=mix(vec3(.34,.52,1.15),vec3(1.5,1.35,1.05),uS.w); c+=hot*g*1.35*edge+mix(vec3(.18,.28,.62),vec3(.7,.5,.25),uS.w*.7)*h*.55*edge; c+=vec3(.95,.92,.88)*exp(-q*.026)*uS.w*edge*.5; al=max(al,min(1.,g)*.55*edge); } }
 float fa=(1.-smoothstep(1.02,1.06,u)); o=vec4(c*fa,min(1.,al)*fa); }`;
const BELL_VS = H + `layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; uniform mat4 uVP; uniform vec4 uB; uniform vec3 uRt; uniform vec2 uW; uniform vec3 uE; out vec3 n,e; out vec2 q;
void main(){ float a=aN.w>.5?uW.y:uW.x, c=cos(a),s=sin(a); vec3 fw=vec3(-uRt.z,0.,uRt.x); vec3 p=aP,m=aN.xyz; p.xy=vec2(p.x*c-p.y*s,p.x*s+p.y*c); m.xy=vec2(m.x*c-m.y*s,m.x*s+m.y*c); vec3 P=uB.xyz+(uRt*p.x+vec3(0.,1.,0.)*p.y+fw*p.z)*uB.w; n=uRt*m.x+vec3(0.,1.,0.)*m.y+fw*m.z; e=uE-P; q=vec2(aP.y,atan(aP.z,aP.x)); gl_Position=uVP*vec4(P,1.); }`;
const BELL_FS = H + `in vec3 n,e; in vec2 q; out vec4 o; uniform vec4 uK; uniform sampler2D uN;   // uK = alpha, flash, time, -
float ln(float d,float w){ return exp(-sq(d/w)); }
void main(){ vec3 N=normalize(n),V=normalize(e); float f=max(0.,1.-abs(dot(N,V))), y=-q.x; float rim=pow(f,2.4); float band=ln(y-.13,.012)+ln(y-.17,.007)+ln(y-.66,.008)+ln(y-.70,.012)+ln(y-.90,.010)+ln(y-.985,.022)*1.4; float orn=ln(abs(fract(q.y*1.9099+.5)-.5)*.52,.035)*smoothstep(.20,.24,y)*(1.-smoothstep(.58,.62,y))*.45; float sh=texture(uN,vec2(q.y*.16,y*.5-uK.z*.12)).r;
 vec3 gold=vec3(1.0,.72,.30),sil=vec3(.86,.96,1.25); vec3 c=vec3(1.0,.80,.48)*(.12+.20*sh)+sil*rim*1.15+mix(gold,sil,.45)*(band*.62+orn); float up=dot(N,vec3(0.,1.,0.)); c+=gold*.22*max(0.,-up); c+=(vec3(1.25,1.05,.72)*(.35+rim))*uK.y; float a=.56+.3*rim; o=vec4(c*uK.x,a*uK.x); }`;
const SHEET_VS = H + `layout(location=0) in vec2 aG; uniform mat4 uVP; uniform vec4 uC; uniform vec3 uA,uV; uniform vec4 uH; out vec2 v; void main(){ float r=mix(uH.z,1.,aG.y), a=uH.x-aG.x*uH.y; v=vec2(aG.x*abs(uH.y),r); vec3 p=uC.xyz+(uA*cos(a)+uV*sin(a))*r*uC.w; p.y+=uH.w*r*r; gl_Position=uVP*vec4(p,1.); }`;
// one sheet swept by the lash: v.x = radians behind its handle, v.y = 0 hand .. 1 tip. The lash itself is the bright curved line at its front; what it has passed glows on in threads
const SHEET_FS = H + `in vec2 v; out vec4 o; uniform vec4 uK,uL; uniform sampler2D uN; uniform vec3 uCa,uCb;   // uK = alpha of the sheet, of the line, mode (1 = ring in the air), time · uL = lag of the tip (rad), fall (1/rad), radius, span
void main(){ float r=max(0.,v.y); 
 if(uK.z>.5){ float x=(1.-r)*uL.z, w=exp(-sq(max(0.,x-2.)/2.6))*smoothstep(0.,1.5,x), g=exp(-x*.055)*.30, e=.75+.25*texture(uN,vec2(v.x*.9,.3)).r; o=vec4((uCa*w+uCb*g)*e*uK.x,w*.25*uK.x); return; }
 float lag=uL.x*pow(r,1.35), s=v.x-lag, px=s*r*uL.z; float line=exp(-sq(px/(2.4+1.6*(1.-r)))), glow=exp(-abs(px)/13.)*.55; float beh=s>0.?exp(-s*uL.y):0., nz=texture(uN,vec2(r*1.9,v.x*.10+uK.w*.35)).r, nz2=texture(uN,vec2(r*5.3,v.x*.06+.4)).g; float th=smoothstep(.42,.78,nz)*.8+smoothstep(.5,.85,nz2)*.7+.16; float body=pow(r,2.2)*th+exp(-sq((1.-r)*uL.z/3.4))*1.25+exp(-(1.-r)*uL.z/16.)*.4;
 float ends=(1.-smoothstep(uL.w*.8,uL.w,v.x)); vec3 c=uCb*body*beh*uK.x*ends+(uCa*line*1.7+uCb*glow*1.3)*uK.y*smoothstep(.0,.06,r); o=vec4(c,min(.6,line*uK.y*.6+beh*body*uK.x*.12*ends)); }`;
const LANCE_VS = H + `layout(location=0) in vec4 aP; layout(location=1) in vec4 aQ; uniform mat4 uVP; uniform vec3 uE; uniform vec3 uT; uniform vec3 uRt; out vec2 v; out vec3 w;   // aP = foot, birth · aQ = corner x (-1..1), corner y (0..1), seed, height · uT = now, life, width
void main(){ float t=(uT.x-aP.w)/uT.y; v=aQ.xy; w=vec3(t,aQ.z,aQ.w); if(t<0.||t>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; } float h=aQ.w, sd=fract(aQ.z), wd=uT.z*(1.+floor(aQ.z))*(.7+.6*sd)*(1.-.55*smoothstep(.1,1.,t)); vec3 lean=vec3((sd-.5)*.16,1.,.10); vec3 p=aP.xyz+lean*(aQ.y*h)+uRt*(aQ.x*wd); gl_Position=uVP*vec4(p,1.); }`;
const LANCE_FS = H + `in vec2 v; in vec3 w; out vec4 o; void main(){ float t=w.x, x=abs(v.x), y=v.y; float head=1.-smoothstep(0.,.13,t); float below=smoothstep(head-.02,head+.12,y); float core=exp(-sq(x/.13)), halo=exp(-x*4.2)*(1.-x); float top=(1.-smoothstep(.35,1.,y)); float fade=pow(max(0.,1.-t),1.7); float foot=exp(-y*w.z/26.); vec3 c=vec3(1.15,1.2,1.3)*core*(.75+.5*foot)+vec3(.30,.48,1.05)*halo*(.62+.6*foot); c+=vec3(1.1,.85,.45)*halo*foot*.5*(1.-smoothstep(0.,.5,t)); float a=below*top*fade; o=vec4(c*a,core*a*.55); }`;

const NA = 72, NR = 9, SA = 72, SR = 5, LMAX = 24;
const V4 = (g, u, a) => g.uniform4fv(u, a);   // (arrays, not numbers: a number read out of an array and handed over is a new object each time)

export class UltLook {
  /** tex = fx.tex (its noise). Everything is compiled, painted and drawn once by warm() while the area loads */
  constructor(gl, tex) {
    this.gl = gl; this.noise = tex.noise; this.draws = 0; this.low = false;
    this.pVeil = program(gl, FULL_VS, VEIL_FS, 'ult.veil'); this.pMoon = program(gl, MOON_VS, MOON_FS, 'ult.moon'); this.pGrid = program(gl, GRID_VS, GRID_FS, 'ult.dial'); this.pBell = program(gl, BELL_VS, BELL_FS, 'ult.bell'); this.pSheet = program(gl, SHEET_VS, SHEET_FS, 'ult.lash'); this.pLance = program(gl, LANCE_VS, LANCE_FS, 'ult.lance');
    this.S = {
      veil: new Float32Array(4), pool: new Float32Array(4),            // multiply colour + amount · the hero's place on the picture
      moon: new Float32Array(4), moonK: new Float32Array(4), brk: 0.001, depth: 0.5,   // place + radius · brightness, alpha, halo, flash · how far it is broken (0..1)
      grid: new Float32Array(4), dial: new Float32Array(4), crack: new Float32Array(4), gx: new Float32Array(4), fwd: new Float32Array(2),
      bell: new Float32Array(4), bellK: new Float32Array(4), swing: new Float32Array(2),
      sheet: [0, 1, 2].map(() => ({ on: false, c: new Float32Array(4), a: new Float32Array(3), v: new Float32Array(3), h: new Float32Array(4), k: new Float32Array(4), l: new Float32Array(4), ca: new Float32Array(3), cb: new Float32Array(3) })),   // the wide whirl · the line over his head / the blow itself · the ring in the air
      lance: new Float32Array(3), lances: 0,
    };
    this._build();
  }
  _vao(data, layout, dyn, idx) {
    const gl = this.gl, vao = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    let st = 0, o = 0; for (const n of layout) st += n * 4; layout.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, st, o); o += n * 4; });
    if (idx) { const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); } gl.bindVertexArray(null); return { vao, buf };
  }
  _build() {
    const gl = this.gl; let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    this.none = gl.createVertexArray();
    {   // the moon: 7 x 7 jittered cells = 98 pieces that fit each other; then the halo
      const N = 7, P = []; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const e = i === 0 || j === 0 || i === N || j === N ? 0 : 0.36; P.push([(i + (rnd() - 0.5) * 2 * e) / N * 2.06 - 1.03, (j + (rnd() - 0.5) * 2 * e) / N * 2.06 - 1.03]); }
      const D = []; const tri = (a, b, c) => { const cx = (a[0] + b[0] + c[0]) / 3, cy = (a[1] + b[1] + c[1]) / 3, s = rnd(); for (const p of [a, b, c]) D.push(p[0], p[1], cx, cy, s, 0); };
      for (const [x, y] of [[-3, -3], [3, -3], [3, 3], [-3, -3], [3, 3], [-3, 3]]) D.push(x, y, 0, 0, 0, 1);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = P[j * 8 + i], b = P[j * 8 + i + 1], c = P[j * 8 + i + 9], d = P[j * 8 + i + 8]; if (rnd() < 0.5) { tri(a, b, c); tri(a, c, d); } else { tri(a, b, d); tri(b, c, d); } }
      this.moon = this._vao(new Float32Array(D), [4, 2]); this.moonN = D.length / 6;
    }
    {   // the ground: a round grid whose heights are asked once, at the press
      this.gd = new Float32Array((NA + 1) * NR * 3); const I = []; for (let r = 0; r < NR; r++) for (let a = 0; a <= NA; a++) { const o = (r * (NA + 1) + a) * 3; this.gd[o] = a / NA * Math.PI * 2; this.gd[o + 1] = r / (NR - 1); this.gd[o + 2] = 0; }
      for (let r = 0; r < NR - 1; r++) for (let a = 0; a < NA; a++) { const p = r * (NA + 1) + a, q = p + NA + 1; I.push(p, q, p + 1, p + 1, q, q + 1); }
      this.grid = this._vao(this.gd, [3], true, new Uint16Array(I)); this.gridN = I.length;
    }
    {   // the bell: one turned profile (outside, lip, inside), its crown, the clapper
      const D = [], I = [], SEG = 36; const lathe = (pr, part) => { const base = D.length / 7; pr.forEach((p, k) => { const a = pr[Math.max(0, k - 1)], b = pr[Math.min(pr.length - 1, k + 1)], tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1, nr = -ty / l, ny = tx / l; for (let s = 0; s <= SEG; s++) { const t = s / SEG * Math.PI * 2, c = Math.cos(t), z = Math.sin(t); D.push(p[0] * c, p[1], p[0] * z, nr * c, ny, nr * z, part); } }); for (let k = 0; k < pr.length - 1; k++) for (let s = 0; s < SEG; s++) { const p = base + k * (SEG + 1) + s, q = p + SEG + 1; I.push(p, q, p + 1, p + 1, q, q + 1); } };
      lathe([[0.001, 0.0], [0.09, -0.004], [0.16, -0.02], [0.205, -0.055], [0.228, -0.11], [0.242, -0.2], [0.255, -0.32], [0.275, -0.46], [0.305, -0.6], [0.345, -0.72], [0.395, -0.82], [0.45, -0.9], [0.492, -0.955], [0.505, -0.985], [0.495, -1.0], [0.46, -0.99], [0.41, -0.9], [0.33, -0.76], [0.27, -0.58]], 0);
      const ball = (y, r, part) => { const q = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI; q.push([Math.max(0.001, Math.sin(a) * r), y + Math.cos(a) * r]); } lathe(q, part); }; ball(0.055, 0.055, 0); ball(-0.93, 0.085, 1); lathe([[0.016, -0.1], [0.016, -0.86]], 1);
      this.bell = this._vao(new Float32Array(D), [3, 4], false, new Uint16Array(I)); this.bellN = I.length;
    }
    {   // what the lash sweeps
      const D = [], I = []; for (let r = 0; r < SR; r++) for (let a = 0; a <= SA; a++) D.push(a / SA, r / (SR - 1)); for (let r = 0; r < SR - 1; r++) for (let a = 0; a < SA; a++) { const p = r * (SA + 1) + a, q = p + SA + 1; I.push(p, q, p + 1, p + 1, q, q + 1); }
      this.sheet = this._vao(new Float32Array(D), [2], false, new Uint16Array(I)); this.sheetN = I.length;
    }
    this.ld = new Float32Array(LMAX * 6 * 8); this.one = new Float32Array(48); for (let i = 3; i < this.ld.length; i += 8) this.ld[i] = -99; this.lv = this._vao(this.ld, [4, 4], true); this.li = 0;
    {   // the face of the moon, painted once
      const t = this.tex = gl.createTexture(), N = 256; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      const f = gl.createFramebuffer(), was = gl.getParameter(gl.FRAMEBUFFER_BINDING), vp = gl.getParameter(gl.VIEWPORT); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.viewport(0, 0, N, N);
      const p = program(gl, FULL_VS, BAKE_FS, 'ult.face'); gl.useProgram(p.p); gl.bindVertexArray(this.none); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null); gl.deleteProgram(p.p);
      gl.bindFramebuffer(gl.FRAMEBUFFER, was); gl.deleteFramebuffer(f); gl.viewport(vp[0], vp[1], vp[2], vp[3]); gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND);
    }
  }
  /** the ground under the dial, asked once at the press: h(x, z) -> its height. Called with the reach the dial will have */
  ground(x, z, y, reach, h) {
    const D = this.gd, G = this.S.grid; G[0] = x; G[1] = y; G[2] = z; G[3] = reach * 1.06;
    for (let i = 0; i < D.length; i += 3) { const r = D[i + 1] * G[3], g = h(x + Math.cos(D[i]) * r, z + Math.sin(D[i]) * r); D[i + 2] = g > y - 150 && g < y + 120 ? g : y; }
    const gl = this.gl; gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.grid.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D);
  }
  /** one lance of moonlight: its foot, the moment it falls (on the show's clock), how tall it may be */
  lance(x, y, z, at, seed, h) {
    const O = this.one, i = this.li; this.li = (i + 1) % LMAX;
    for (let k = 0; k < 6; k++) { const o = k * 8; O[o] = x; O[o + 1] = y; O[o + 2] = z; O[o + 3] = at; O[o + 4] = k === 0 || k === 3 || k === 5 ? -1 : 1; O[o + 5] = k < 2 || k === 3 ? 0 : 1; O[o + 6] = seed; O[o + 7] = h; }
    const gl = this.gl; gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.lv.buf); gl.bufferSubData(gl.ARRAY_BUFFER, i * 192, O); this.S.lances++;
  }
  /** everything dark again (the end, a cut, another area) */
  clear() { const S = this.S; S.veil[3] = 0; S.moonK[1] = 0; S.dial[1] = 0; S.gx[0] = 0; S.gx[1] = 0; S.bellK[0] = 0; S.lances = 0; S.brk = 0; for (const s of S.sheet) s.on = false; }
  _tex() { const gl = this.gl; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.noise); }
  /** the state every part of it is drawn in; the caller puts its own program and buffers back */
  _begin() { const gl = this.gl; this.draws = 0; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.CULL_FACE); }
  _end() { const gl = this.gl; gl.bindVertexArray(null); gl.depthMask(true); gl.activeTexture(gl.TEXTURE0); return this.draws; }
  under(vp, eye, R, U, F) {
    const gl = this.gl, S = this.S; this._begin();
    if (S.veil[3] > 0.003) { const p = this.pVeil; gl.useProgram(p.p); gl.bindVertexArray(this.none); V4(gl, p.u.uC, S.veil); V4(gl, p.u.uP, S.pool); gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.DST_COLOR, gl.ZERO); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST); this.draws++; }
    if (S.dial[1] > 0.003 || S.gx[0] > 0.003 || S.gx[1] > 0.003) { const p = this.pGrid; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uVP, false, vp); V4(gl, p.u.uC, S.grid); gl.uniform3fv(p.u.uE, eye); gl.uniform2fv(p.u.uF, S.fwd); V4(gl, p.u.uD, S.dial); V4(gl, p.u.uS, S.crack); V4(gl, p.u.uX, S.gx); gl.uniform1f(p.u.uLow, this.low ? 1 : 0); this._tex(); gl.uniform1i(p.u.uN, 0); gl.bindVertexArray(this.grid.vao); gl.drawElements(gl.TRIANGLES, this.gridN, gl.UNSIGNED_SHORT, 0); this.draws++; }   // (the dial first: the moon stands on it and covers what lies beyond, whole)
    if (S.moonK[1] > 0.003) { const p = this.pMoon; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uVP, false, vp); V4(gl, p.u.uM, S.moon); gl.uniform3fv(p.u.uRt, R); gl.uniform3fv(p.u.uUp, U); gl.uniform3fv(p.u.uFw, F); gl.uniform1f(p.u.uB, S.brk); gl.uniform2f(p.u.uZ, S.depth, S.grid[1]); V4(gl, p.u.uK, S.moonK); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.uniform1i(p.u.uT, 0); gl.bindVertexArray(this.moon.vao); gl.drawArrays(gl.TRIANGLES, 0, this.moonN); this.draws++; }
    return this._end();
  }
  over(vp, eye, R) {
    const gl = this.gl, S = this.S; this._begin();
    if (S.bellK[0] > 0.003) { const p = this.pBell; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uVP, false, vp); V4(gl, p.u.uB, S.bell); gl.uniform3f(p.u.uRt, R[0], 0, R[2]); gl.uniform2fv(p.u.uW, S.swing); gl.uniform3fv(p.u.uE, eye); V4(gl, p.u.uK, S.bellK); this._tex(); gl.uniform1i(p.u.uN, 0); gl.bindVertexArray(this.bell.vao); gl.drawElements(gl.TRIANGLES, this.bellN, gl.UNSIGNED_SHORT, 0); this.draws++; }
    for (let i = 0; i < 3; i++) { const s = S.sheet[i]; if (!s.on) continue; const p = this.pSheet; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uVP, false, vp); V4(gl, p.u.uC, s.c); gl.uniform3fv(p.u.uA, s.a); gl.uniform3fv(p.u.uV, s.v); V4(gl, p.u.uH, s.h); V4(gl, p.u.uK, s.k); V4(gl, p.u.uL, s.l); gl.uniform3fv(p.u.uCa, s.ca); gl.uniform3fv(p.u.uCb, s.cb); this._tex(); gl.uniform1i(p.u.uN, 0); gl.bindVertexArray(this.sheet.vao); gl.drawElements(gl.TRIANGLES, this.sheetN, gl.UNSIGNED_SHORT, 0); this.draws++; }
    if (S.lances > 0) { const p = this.pLance, T = S.lance; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uVP, false, vp); gl.uniform3fv(p.u.uE, eye); gl.uniform3fv(p.u.uT, T); gl.uniform3fv(p.u.uRt, R); gl.bindVertexArray(this.lv.vao); gl.drawArrays(gl.TRIANGLES, 0, LMAX * 6); this.draws++; }
    return this._end();
  }
  dispose() { const gl = this.gl; for (const p of [this.pVeil, this.pMoon, this.pGrid, this.pBell, this.pSheet, this.pLance]) gl.deleteProgram(p.p); for (const m of [this.moon, this.grid, this.bell, this.sheet, this.lv]) { gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.buf); } gl.deleteVertexArray(this.none); gl.deleteTexture(this.tex); }
}
