// simp.cpp — 모서리 접기(점을 새로 만들지 않는다). 본디 겉의 표본마다 '지금의 겉까지의 거리'가 모든 자세(K)에서 한도 안에 있을 때만 접는다.
//   simp <in.bin> <out.bin> e1 e2 …   in: int n,t,K · float pos[K][n][3] · nor[n][3] · uvm[n][2](그림의 자리를 m 로) · line[n](외곽선 굵기 m) · weight[t](0 = 안 보이는 세모) · int idx[t][3]
//        이어서 (머리카락만) int w,h · float 1 의 uv 가 몇 m 인가 · float 밝기[n] · 그림 w×h
//   out: 한도마다 int 세모 수, 색인
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <vector>
#include <map>
#include <set>
#include <queue>
#include <algorithm>
#include <cstring>
#include <array>
using namespace std; typedef array<float,3> V3;
static inline V3 sub(const V3&a,const V3&b){return {a[0]-b[0],a[1]-b[1],a[2]-b[2]};} static inline float dot(const V3&a,const V3&b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];}
static inline V3 cross(const V3&a,const V3&b){return {a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]};}
static float ptTri(const V3&p,const V3&a,const V3&b,const V3&c,float*u){ V3 ab=sub(b,a),ac=sub(c,a),ap=sub(p,a); float d1=dot(ab,ap),d2=dot(ac,ap); float v=0,w=0;
  if(d1<=0&&d2<=0){} else { V3 bp=sub(p,b); float d3=dot(ab,bp),d4=dot(ac,bp); if(d3>=0&&d4<=d3){v=1;} else { float vc=d1*d4-d3*d2; if(vc<=0&&d1>=0&&d3<=0){v=d1/max(d1-d3,1e-30f);} else { V3 cp=sub(p,c); float d5=dot(ab,cp),d6=dot(ac,cp); if(d6>=0&&d5<=d6){w=1;} else { float vb=d5*d2-d1*d6; if(vb<=0&&d2>=0&&d6<=0){w=d2/max(d2-d6,1e-30f);} else { float va=d3*d6-d5*d4; if(va<=0&&d4-d3>=0&&d5-d6>=0){w=(d4-d3)/max((d4-d3)+(d5-d6),1e-30f);v=1-w;} else { float s=va+vb+vc; if(fabsf(s)<1e-30f){v=w=0;} else {v=vb/s;w=vc/s;} } } } } } }
  if(u){u[0]=1-v-w;u[1]=v;u[2]=w;} V3 q={a[0]+ab[0]*v+ac[0]*w,a[1]+ab[1]*v+ac[1]*w,a[2]+ab[2]*v+ac[2]*w}; V3 d=sub(p,q); return dot(d,d); }
int n,T,K; vector<vector<V3>> P; vector<V3> N; vector<array<float,2>> UV; vector<float> LN,WT; vector<array<int,3>> F; // 지금의 세모 (점 번호)
vector<char> alive; vector<int> grp; vector<vector<int>> wed; vector<vector<int>> vt; // 점 → 살아 있는 세모
struct S { vector<V3> p; V3 n,sn; array<float,2> uv; float c; float ln; int owner; float w; }; vector<S> smp; vector<vector<int>> ts; // 세모 → 표본들
vector<array<int,3>> OF; // 본디 세모
static vector<vector<float>> TX; static int TW0=0,TH0=0; static float TL0=2.5f, TK=0.008f, UVM=1; static vector<int> chart; static int SM=0; static float FL=0.2f, FK=-0.2f;
static float texel(int l,int x,int y){ int w=max(1,TW0>>l),h=max(1,TH0>>l); x=min(max(x,0),w-1); y=min(max(y,0),h-1); return TX[l][y*w+x]; }
static float bil(int l,float u,float v){ int w=max(1,TW0>>l),h=max(1,TH0>>l); float x=u*w-.5f,y=v*h-.5f; int a=floorf(x),b=floorf(y); float fx=x-a,fy=y-b; return (texel(l,a,b)*(1-fx)+texel(l,a+1,b)*fx)*(1-fy)+(texel(l,a,b+1)*(1-fx)+texel(l,a+1,b+1)*fx)*fy; }
static float tex(float u,float v,float L){ int m=TX.size()-1; L=min(max(L,0.f),(float)m); int a=min((int)L,m-1); if(m==0) return bil(0,u,v); float f=L-a; return bil(a,u,v)*(1-f)+bil(a+1,u,v)*f; }
static float UVK=1.0f, NCOS=0.35f, UVLIM=1.6f, NK=0; // NK: 이은 법선이 어긋난 몫(길이)이 m 로 얼마인가. 0 = 보지 않는다. 0.026 이면 4.5 mm 의 한도에서 10도
struct Res { float cost; vector<pair<int,array<int,3>>> chg; vector<int> dead; vector<pair<int,int>> asg; bool ok; };
static V3 triN(int k,const array<int,3>&f){ V3 c=cross(sub(P[k][f[1]],P[k][f[0]]),sub(P[k][f[2]],P[k][f[0]])); float l=sqrtf(dot(c,c)); if(l<1e-12f) return {0,0,0}; return {c[0]/l,c[1]/l,c[2]/l}; }
static float lim=0.01f;
// 표본 s 를 세모 f 에 붙였을 때의 값 (제곱하지 않은 m), 한도를 넘으면 큰 값
static vector<float> CV; static float lvOf(const array<int,3>&f){ V3 c=cross(sub(P[0][f[1]],P[0][f[0]]),sub(P[0][f[2]],P[0][f[0]])); float a=sqrtf(dot(c,c)); float x1=UV[f[1]][0]-UV[f[0]][0],y1=UV[f[1]][1]-UV[f[0]][1],x2=UV[f[2]][0]-UV[f[0]][0],y2=UV[f[2]][1]-UV[f[0]][1]; float l=max(max(hypotf(x1,y1),hypotf(x2,y2)),hypotf(x1-x2,y1-y2)); V3 d1=sub(P[0][f[1]],P[0][f[0]]),d2=sub(P[0][f[2]],P[0][f[0]]),d3=sub(d1,d2); float m=sqrtf(max(max(dot(d1,d1),dot(d2,d2)),dot(d3,d3))); (void)a; return TL0+max(0.f,log2f(max(1e-3f,l/max(m,1e-5f)))-0.7f); }
static float fit(const S&s,const array<int,3>&f,const V3&fn,float best){ if(dot(fn,s.n)<NCOS) return 1e9; float u[3]; float d=ptTri(s.p[0],P[0][f[0]],P[0][f[1]],P[0][f[2]],u); float b2=best*best; if(d>=b2) return 1e9; 
  float du=0,dl=0; { float a=0,b=0,l=0; for(int c=0;c<3;c++){a+=u[c]*UV[f[c]][0];b+=u[c]*UV[f[c]][1];l+=u[c]*LN[f[c]];} if(TW0){ float cv=0; for(int c=0;c<3;c++) cv+=u[c]*CV[f[c]]; du=fabsf(tex(a/UVM,b/UVM,lvOf(f))*cv-s.c)*TK*UVLIM; } else {a-=s.uv[0];b-=s.uv[1]; du=sqrtf(a*a+b*b);} dl=fabsf(l-s.ln); if(NK>0){ V3 q={0,0,0}; for(int c=0;c<3;c++) for(int x=0;x<3;x++) q[x]+=u[c]*N[f[c]][x]; float g=sqrtf(dot(q,q)); if(g<1e-6f) return 1e9; for(int x=0;x<3;x++) q[x]=q[x]/g-s.sn[x]; dl=max(dl,NK*sqrtf(dot(q,q))); } } float m=max(du/UVLIM,dl); if(m>=best) return 1e9; float g=d;
  for(int k=1;k<K;k++){ float e=ptTri(s.p[k],P[k][f[0]],P[k][f[1]],P[k][f[2]],nullptr); if(e>g){g=e; if(g>=b2) return 1e9;} }
  return max(m,sqrtf(g)); }
static int WHY=0;
static void eval(int gu,int gv,Res&R){ R.ok=false; R.cost=1e9; R.chg.clear();R.dead.clear();R.asg.clear();
  map<int,int> to; vector<int> star; for(int u:wed[gu]) { if(vt[u].empty()) continue; map<int,int> cnt; for(int t:vt[u]) { star.push_back(t); for(int c=0;c<3;c++) if(grp[F[t][c]]==gv) cnt[F[t][c]]++; } int b=-1,bn=0; for(auto&x:cnt) if(x.second>bn){bn=x.second;b=x.first;} 
      if(b<0){ float q=1e9; for(int v:wed[gv]){ if(vt[v].empty()) continue; float e=hypotf(UV[v][0]-UV[u][0],UV[v][1]-UV[u][1])+0.02f*(1-dot(N[v],N[u])); if(e<q){q=e;b=v;} } } if(b<0) {WHY=1;return;} to[u]=b; }
  sort(star.begin(),star.end()); star.erase(unique(star.begin(),star.end()),star.end());
  vector<int> todo; vector<pair<array<int,3>,int>> cand; map<array<int,3>,vector<V3>> seen; auto twin=[&](const array<int,3>&g,const V3&a){ auto it=seen.find(g); if(it!=seen.end()) for(auto&b:it->second) if(dot(a,b)>0) return true; return false; };
  for(int t:star){ array<int,3> f=F[t]; for(int c=0;c<3;c++){auto it=to.find(f[c]); if(it!=to.end()) f[c]=it->second;} int a=grp[f[0]],b=grp[f[1]],c=grp[f[2]]; for(int s:ts[t]) todo.push_back(s); if(TW0&&a!=b&&b!=c&&a!=c&&!(chart[f[0]]==chart[f[1]]&&chart[f[1]]==chart[f[2]])){ bool got=false; for(int pass=0;pass<4&&!got;pass++){ vector<int> cs; if(pass<3) cs.push_back(chart[F[t][pass]]); else for(int w:wed[a]) cs.push_back(chart[w]); for(int ch:cs){ array<int,3> g; bool ok=true; for(int c2=0;c2<3&&ok;c2++){ int bw=-1; float bd=-2; for(int w:wed[grp[f[c2]]]) if(chart[w]==ch){ float q=dot(N[w],N[F[t][c2]]); if(q>bd){bd=q;bw=w;} } if(bw<0) ok=false; else g[c2]=bw; } if(ok){ V3 nn=triN(0,g); (void)nn; f=g; got=true; break; } } } } if(a==b||b==c||a==c){R.dead.push_back(t);continue;}
    V3 n1=triN(0,f); if(dot(n1,n1)<0.5f) {WHY=2;return;} V3 n0=triN(0,F[t]); if(SM){ V3 m={0,0,0}; for(int q=0;q<3;q++) for(int x=0;x<3;x++) m[x]+=N[f[q]][x]; if(dot(m,n1)<0.1f) {WHY=3;return;} } else if(dot(n0,n0)>0.5f&&dot(n0,n1)<FL) {WHY=3;return;} for(int k=1;k<K;k++){V3 a1=triN(k,f),a0=triN(k,F[t]); if(dot(a1,a0)<FK) {WHY=4;return;}}
    R.chg.push_back({t,f}); cand.push_back({f,t}); array<int,3> g={a,b,c}; sort(g.begin(),g.end()); if(twin(g,n1)) {WHY=5;return;} seen[g].push_back(n1); }
  // 이웃: gv 의 둘레와 star 의 다른 두 점의 둘레
  set<int> ring; for(int t:star) for(int c=0;c<3;c++){int g=grp[F[t][c]]; if(g!=gu) for(int v:wed[g]) for(int q:vt[v]) ring.insert(q);} for(int t:star) ring.erase(t);
  for(int t:ring){ array<int,3> g={grp[F[t][0]],grp[F[t][1]],grp[F[t][2]]}; sort(g.begin(),g.end()); if(twin(g,triN(0,F[t]))) {WHY=6;return;} cand.push_back({F[t],t}); }
  vector<V3> cn(cand.size()); for(size_t i=0;i<cand.size();i++) cn[i]=triN(0,cand[i].first);
  float worst=0; int hint=0; for(int si:todo){ const S&s=smp[si]; float b=lim; int bi=-1; if(s.w<=0) b=lim*4; for(size_t j=0;j<cand.size();j++){ size_t i=(j+hint)%cand.size(); float e=fit(s,cand[i].first,cn[i],b); if(e<b){b=e;bi=i;} }
    if(bi<0){ // 가까운 다른 겉 (묻히는 토막)
      for(int t=0;t<T;t++) if(alive[t]&&!ring.count(t)&&!binary_search(star.begin(),star.end(),t)){ const V3&a=P[0][F[t][0]]; V3 d=sub(a,s.p[0]); if(dot(d,d)>0.0036f) continue; float e=fit(s,F[t],triN(0,F[t]),b); if(e<b){b=e;bi=-2-t;} } if(bi==-1){ if(s.w<=0){ R.asg.push_back({si,cand.empty()?-1:cand[0].second}); continue;} {WHY=7;return;} } R.asg.push_back({si,-2-bi}); }
    else { R.asg.push_back({si,cand[bi].second}); hint=bi; } if(s.w>0) worst=max(worst,b); }
  // 거꾸로: 새 세모의 점들이 본디 겉에서 멀지 않은가
  set<int> own; for(int si:todo) own.insert(smp[si].owner); for(int t:ring) for(int si:ts[t]) own.insert(smp[si].owner); vector<int> O(own.begin(),own.end()); static const float B[16][3]={{1/3.f,1/3.f,1/3.f},{.5f,.5f,0},{0,.5f,.5f},{.5f,0,.5f},{.6f,.2f,.2f},{.2f,.6f,.2f},{.2f,.2f,.6f},{.75f,.25f,0},{.25f,.75f,0},{0,.75f,.25f},{0,.25f,.75f},{.25f,0,.75f},{.75f,0,.25f},{.4f,.4f,.2f},{.2f,.4f,.4f},{.4f,.2f,.4f}};
  for(auto&c:R.chg){ auto&f=c.second; bool vis=false; for(int q=0;q<3;q++) if(WT[f[q]]>0) vis=true; for(auto&b:B) for(int k=0;k<K;k+=(k?1:1)){ V3 p; for(int x=0;x<3;x++) p[x]=b[0]*P[k][f[0]][x]+b[1]*P[k][f[1]][x]+b[2]*P[k][f[2]][x]; float d=lim*lim*(vis?1:16); bool in=false; float bd=1e9; for(int o:O){ float e=ptTri(p,P[k][OF[o][0]],P[k][OF[o][1]],P[k][OF[o][2]],nullptr); if(e<bd){bd=e; if(bd<=worst*worst) break;} } in=bd<d; if(!in) {WHY=8;return;} if(vis) worst=max(worst,sqrtf(bd)); } }
  // 작은 덤: 긴 세모를 덜 좋아한다
  WHY=0; R.cost=worst; R.ok=true; }
int main(int ac,char**av){ FILE*f=fopen(av[1],"rb"); int h[3]; if(fread(h,4,3,f)!=3) return 1; n=h[0];T=h[1];K=h[2]; P.assign(K,vector<V3>(n)); for(auto&p:P) if(fread(p.data(),12,n,f)!=(size_t)n) return 1; N.resize(n);UV.resize(n);LN.resize(n);WT.assign(n,0);vector<float> TWt(T);F.resize(T); size_t r=fread(N.data(),12,n,f); r+=fread(UV.data(),8,n,f); r+=fread(LN.data(),4,n,f); r+=fread(TWt.data(),4,T,f); r+=fread(F.data(),12,T,f); { int th[2]={0,0}; if(fread(th,4,2,f)==2&&th[0]>0){ TW0=th[0];TH0=th[1]; float q[1]; r+=fread(q,4,1,f); UVM=q[0]; CV.resize(n); r+=fread(CV.data(),4,n,f); vector<unsigned char> b(TW0*TH0); r+=fread(b.data(),1,b.size(),f); TX.push_back(vector<float>(b.size())); for(size_t i=0;i<b.size();i++) TX[0][i]=b[i]/255.f; for(int l=1;(TW0>>l)>=1&&(TH0>>l)>=1;l++){ int w=TW0>>l,h=TH0>>l; TX.push_back(vector<float>(w*h)); for(int y=0;y<h;y++) for(int x=0;x<w;x++) TX[l][y*w+x]=(texel(l-1,x*2,y*2)+texel(l-1,x*2+1,y*2)+texel(l-1,x*2,y*2+1)+texel(l-1,x*2+1,y*2+1))/4; } } } fclose(f); chart.resize(n); { for(int i=0;i<n;i++) chart[i]=i; auto fnd=[&](int x){while(chart[x]!=x) x=chart[x]=chart[chart[x]]; return x;}; for(auto&q:F){int a=fnd(q[0]);chart[fnd(q[1])]=a;chart[fnd(q[2])]=a;} for(int i=0;i<n;i++) chart[i]=fnd(i); } OF=F;
  if(getenv("NCOS")) NCOS=atof(getenv("NCOS")); if(getenv("UVLIM")) UVLIM=atof(getenv("UVLIM")); if(getenv("NK")) NK=atof(getenv("NK")); if(getenv("SM")) SM=atoi(getenv("SM")); if(getenv("FL")) FL=atof(getenv("FL")); if(getenv("FK")) FK=atof(getenv("FK")); if(getenv("TK")) TK=atof(getenv("TK")); if(getenv("TL0")) TL0=atof(getenv("TL0"));
  vector<float> E; for(int i=3;i<ac;i++) E.push_back(atof(av[i])); lim=E.back()*1.0001f;
  // 같은 자리의 점들 (모든 자세에서)
  { map<array<int,6>,int> m; grp.resize(n); for(int i=0;i<n;i++){ array<int,6> k; for(int c=0;c<3;c++){k[c]=lroundf(P[0][i][c]*2e4f);k[3+c]=lroundf(P[K-1][i][c]*4e3f);} auto it=m.find(k); if(it==m.end()){m[k]=wed.size();grp[i]=wed.size();wed.push_back({i});} else {grp[i]=it->second;wed[it->second].push_back(i);} } }
  for(int t=0;t<T;t++) if(TWt[t]>0) for(int c=0;c<3;c++) WT[F[t][c]]=1;
  alive.assign(T,1); vt.assign(n,{}); ts.assign(T,{}); for(int t=0;t<T;t++){ int a=grp[F[t][0]],b=grp[F[t][1]],c=grp[F[t][2]]; if(a==b||b==c||a==c){alive[t]=0;continue;} for(int c=0;c<3;c++) vt[F[t][c]].push_back(t); }
  for(int t=0;t<T;t++){ if(!alive[t]) continue; auto&q=F[t]; float L=0; for(int c=0;c<3;c++){V3 d=sub(P[0][q[c]],P[0][q[(c+1)%3]]);L=max(L,sqrtf(dot(d,d)));} int m=max(2,min(6,(int)ceilf(L/0.008f))); V3 tn=triN(0,q); for(int i=0;i<=m;i++) for(int j=0;i+j<=m;j++){ float b[3]={i/(float)m,j/(float)m,0}; b[2]=1-b[0]-b[1]; S s; s.p.resize(K); for(int k=0;k<K;k++) for(int x=0;x<3;x++) s.p[k][x]=b[0]*P[k][q[0]][x]+b[1]*P[k][q[1]][x]+b[2]*P[k][q[2]][x]; s.n=tn; { V3 m={0,0,0}; for(int a=0;a<3;a++) for(int x=0;x<3;x++) m[x]+=b[a]*N[q[a]][x]; float l=sqrtf(dot(m,m)); s.sn=tn; if(l>1e-6f) s.sn={m[0]/l,m[1]/l,m[2]/l}; } if(SM){ s.n=s.sn; } s.uv={b[0]*UV[q[0]][0]+b[1]*UV[q[1]][0]+b[2]*UV[q[2]][0],b[0]*UV[q[0]][1]+b[1]*UV[q[1]][1]+b[2]*UV[q[2]][1]}; if(TW0) s.c=tex(s.uv[0]/UVM,s.uv[1]/UVM,TL0)*(b[0]*CV[q[0]]+b[1]*CV[q[1]]+b[2]*CV[q[2]]); s.ln=b[0]*LN[q[0]]+b[1]*LN[q[1]]+b[2]*LN[q[2]]; s.w=TWt[t]>0?1:0; s.owner=t; ts[t].push_back(smp.size()); smp.push_back(s);} }
  int G=wed.size(); map<pair<int,int>,int> ver; typedef tuple<float,int,int,int> Q; priority_queue<Q,vector<Q>,greater<Q>> pq; Res R; int live=0; for(int t=0;t<T;t++) live+=alive[t]; const int L0=live;
  auto nb=[&](int g){ set<int> s; for(int v:wed[g]) for(int t:vt[v]) for(int c=0;c<3;c++) if(grp[F[t][c]]!=g) s.insert(grp[F[t][c]]); return s; };
  auto push=[&](int a,int b){ int&v=ver[{a,b}]; v++; eval(a,b,R); if(R.ok){ float l=0; {V3 d=sub(P[0][wed[a][0]],P[0][wed[b][0]]); l=sqrtf(dot(d,d));} pq.push({R.cost+l*0.004f,a,b,v}); } };
  for(int g=0;g<G;g++) for(int b:nb(g)) push(g,b);
  FILE*o=fopen(av[2],"wb"); size_t li=0; auto dump=[&](){ int c=0; for(int t=0;t<T;t++) c+=alive[t]; fwrite(&c,4,1,o); for(int t=0;t<T;t++) if(alive[t]) fwrite(F[t].data(),12,1,o); fprintf(stderr," %.1fmm:%d",E[li]*1000,c); li++; };
  while(!pq.empty()){ auto [c,a,b,v]=pq.top(); pq.pop(); if(ver[{a,b}]!=v) continue; while(li<E.size()&&c>E[li]) dump(); if(li>=E.size()) break; eval(a,b,R); if(!R.ok) continue; { float l; V3 d=sub(P[0][wed[a][0]],P[0][wed[b][0]]); l=sqrtf(dot(d,d))*0.004f; if(R.cost+l>c+1e-6f){ pq.push({R.cost+l,a,b,v}); continue; } }
    set<int> touch; for(int w:wed[a]) for(int t:vt[w]) for(int x=0;x<3;x++) touch.insert(grp[F[t][x]]); for(int t:R.dead){ alive[t]=0; live--; ts[t].clear(); for(int x=0;x<3;x++){auto&l=vt[F[t][x]]; l.erase(remove(l.begin(),l.end(),t),l.end());} } for(auto&q:R.chg){ int t=q.first; ts[t].clear(); for(int x=0;x<3;x++) if(F[t][x]!=q.second[x]){auto&l=vt[F[t][x]]; l.erase(remove(l.begin(),l.end(),t),l.end()); vt[q.second[x]].push_back(t);} F[t]=q.second; }
    for(auto&q:R.asg) if(q.second>=0) ts[q.second].push_back(q.first); touch.insert(b); touch.erase(a); for(int x:nb(b)) touch.insert(x); set<pair<int,int>> todo; for(int g:touch) for(int x:nb(g)) { todo.insert({g,x}); if(touch.count(x)||g==b) todo.insert({x,g}); } for(int x:nb(a)) ver[{a,x}]++; for(auto&e:todo) push(e.first,e.second); }
  while(li<E.size()) dump(); fclose(o); if(getenv("WHYS")){ map<int,int> w; for(int g=0;g<G;g++) for(int b:nb(g)){ eval(g,b,R); w[R.ok?0:WHY]++; } for(auto&x:w) fprintf(stderr," [%d]=%d",x.first,x.second); int gl=0,cl=0; for(int g=0;g<G;g++) if(!nb(g).empty()) gl++; fprintf(stderr," 자리 %d",gl); } fprintf(stderr,"  (처음 %d)\n",L0); return 0; }
