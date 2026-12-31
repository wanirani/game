// vis.cpp — 세모마다: 어느 자세 · 어느 쪽에서 보든 가장 많이 보인 화소의 수.  vis <in> <out> <방향 수> <m/화소>   in: n,T,K · pos[K][n][3] · idx[T][3]
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <vector>
#include <algorithm>
#include <cstring>
using namespace std;
int main(int c,char**v){ FILE*f=fopen(v[1],"rb"); int h[3]; if(fread(h,4,3,f)!=3) return 1; int n=h[0],T=h[1],K=h[2],D=atoi(v[3]); float px=atof(v[4]); vector<float> P((size_t)n*3*K); vector<int> I(T*3); size_t r=fread(P.data(),4,P.size(),f); r+=fread(I.data(),4,I.size(),f); fclose(f); const bool FL=getenv("FLIP")!=nullptr; vector<int> best(T,0),cnt(T); vector<float> S(n*3),Z; vector<int> id;
  for(int k=0;k<K;k++) for(int d=0;d<D;d++){ float y=1-2*(d+.5f)/D,a=d*2.39996323f+k*0.7f,q=sqrtf(1-y*y); float w[3]={q*cosf(a),y,q*sinf(a)},u[3]={-sinf(a),0,cosf(a)},t[3]={u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]}; // w = 보는 이 쪽
    float x0=1e9,x1=-1e9,y0=1e9,y1=-1e9; const float*p=&P[(size_t)k*n*3]; for(int i=0;i<n;i++){ float X=(p[i*3]*u[0]+p[i*3+1]*u[1]+p[i*3+2]*u[2])/px,Y=(p[i*3]*t[0]+p[i*3+1]*t[1]+p[i*3+2]*t[2])/px; S[i*3]=X;S[i*3+1]=Y;S[i*3+2]=p[i*3]*w[0]+p[i*3+1]*w[1]+p[i*3+2]*w[2]; x0=min(x0,X);x1=max(x1,X);y0=min(y0,Y);y1=max(y1,Y);} int W=min(6000,(int)(x1-x0)+3),H=min(6000,(int)(y1-y0)+3); Z.assign(W*H,-1e9); id.assign(W*H,-1);
    for(int j=0;j<T;j++){ const float*A=&S[I[j*3]*3],*B=&S[I[j*3+1]*3],*C=&S[I[j*3+2]*3]; float ax=A[0]-x0+1,ay=A[1]-y0+1,bx=B[0]-x0+1,by=B[1]-y0+1,cx=C[0]-x0+1,cy=C[1]-y0+1; float ar=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay); // u × t = -w ? 부호는 아래에서
      ar=-ar; if(FL) ar=-ar; if(ar<=1e-9f) continue; int X0=max(0,(int)floorf(min({ax,bx,cx}))),X1=min(W-1,(int)ceilf(max({ax,bx,cx}))),Y0=max(0,(int)floorf(min({ay,by,cy}))),Y1=min(H-1,(int)ceilf(max({ay,by,cy}))); float s=-1/ar; 
      for(int Y=Y0;Y<=Y1;Y++) for(int X=X0;X<=X1;X++){ float gx=X+.5f,gy=Y+.5f; float wa=((bx-gx)*(cy-gy)-(cx-gx)*(by-gy))*s,wb=((cx-gx)*(ay-gy)-(ax-gx)*(cy-gy))*s,wc=1-wa-wb; if(FL){wa=-wa;wb=-wb;wc=1-wa-wb;} if(wa<0||wb<0||wc<0) continue; float z=wa*A[2]+wb*B[2]+wc*C[2]; int o=Y*W+X; if(z>Z[o]){Z[o]=z;id[o]=j;} } }
    fill(cnt.begin(),cnt.end(),0); for(int o:id) if(o>=0) cnt[o]++; for(int j=0;j<T;j++) best[j]=max(best[j],cnt[j]); }
  f=fopen(v[2],"wb"); fwrite(best.data(),4,T,f); fclose(f); return 0; }
