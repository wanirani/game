#include <math.h>
#include <stdlib.h>
#include <string.h>
// 세모 칠하기: P (n,3) 픽셀 x y 와 깊이 z(클수록 앞), T (m,3) → id(-1), 무게중심 둘, z
void raster(const double*P,const int*T,long m,int W,int H,int cull,int*id,float*bu,float*bv,float*zb){
  for(long i=0;i<(long)W*H;i++){id[i]=-1;zb[i]=-1e9f;}
  for(long t=0;t<m;t++){const double*a=P+3*T[3*t],*b=P+3*T[3*t+1],*c=P+3*T[3*t+2];
    double d=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]); if(fabs(d)<1e-12)continue; if(cull&&d>0)continue;   // 픽셀의 y 는 아래로: 앞면은 d<0
    int x0=(int)ceil(fmin(a[0],fmin(b[0],c[0]))-.5),x1=(int)floor(fmax(a[0],fmax(b[0],c[0]))-.5),y0=(int)ceil(fmin(a[1],fmin(b[1],c[1]))-.5),y1=(int)floor(fmax(a[1],fmax(b[1],c[1]))-.5);
    if(x0<0)x0=0; if(y0<0)y0=0; if(x1>=W)x1=W-1; if(y1>=H)y1=H-1;
    for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){double px=x+.5-a[0],py=y+.5-a[1];double u=(px*(c[1]-a[1])-(c[0]-a[0])*py)/d,v=((b[0]-a[0])*py-px*(b[1]-a[1]))/d; if(u<-1e-9||v<-1e-9||u+v>1+1e-9)continue;
      float z=(float)(a[2]+u*(b[2]-a[2])+v*(c[2]-a[2])); long i=(long)y*W+x; if(z>zb[i]){zb[i]=z;id[i]=(int)t;bu[i]=(float)u;bv[i]=(float)v;}}}}
// 이웃 평균을 되풀이: fix 가 1 인 점은 그대로
void relax(double*X,const double*D,const unsigned char*fix,const int*off,const int*nb,long n,int dim,int rounds,double keep){double*Y=malloc(sizeof(double)*n*dim);
  for(int r=0;r<rounds;r++){for(long i=0;i<n;i++){if(fix[i]){memcpy(Y+i*dim,D+i*dim,sizeof(double)*dim);continue;}int a=off[i],b=off[i+1];for(int k=0;k<dim;k++){double s=0;for(int j=a;j<b;j++)s+=X[(long)nb[j]*dim+k];Y[i*dim+k]=b>a?s/(b-a)*keep:X[i*dim+k];}}memcpy(X,Y,sizeof(double)*n*dim);}free(Y);}
// 가장 가까운 점 (격자). 물음 Q (nq,3), 점 V (n,3) → 번호, 거리
typedef struct{int*head,*next;int g[3];double lo[3],c;}Grid;
void nearest(const double*V,long n,const double*Q,long nq,double cell,double maxd,int*out,double*dist){double lo[3]={1e9,1e9,1e9},hi[3]={-1e9,-1e9,-1e9};for(long i=0;i<n;i++)for(int k=0;k<3;k++){double v=V[3*i+k];if(v<lo[k])lo[k]=v;if(v>hi[k])hi[k]=v;}
  int g[3];for(int k=0;k<3;k++)g[k]=(int)((hi[k]-lo[k])/cell)+1; long G=(long)g[0]*g[1]*g[2];int*head=malloc(sizeof(int)*G),*next=malloc(sizeof(int)*n);for(long i=0;i<G;i++)head[i]=-1;
  for(long i=0;i<n;i++){int c[3];for(int k=0;k<3;k++)c[k]=(int)((V[3*i+k]-lo[k])/cell);long h=((long)c[2]*g[1]+c[1])*g[0]+c[0];next[i]=head[h];head[h]=(int)i;}
  int R=(int)(maxd/cell)+2;
  for(long q=0;q<nq;q++){double best=maxd*maxd;int bi=-1;int c[3];for(int k=0;k<3;k++)c[k]=(int)floor((Q[3*q+k]-lo[k])/cell);
    for(int r=0;r<=R;r++){if(r>0&&(r-1)*cell*(r-1)*cell>best)break;
      for(int z=c[2]-r;z<=c[2]+r;z++){if(z<0||z>=g[2])continue;for(int y=c[1]-r;y<=c[1]+r;y++){if(y<0||y>=g[1])continue;int edge=(abs(z-c[2])==r||abs(y-c[1])==r);for(int x=c[0]-r;x<=c[0]+r;x+=(edge||r==0)?1:2*r){if(x<0||x>=g[0])continue;for(int i=head[((long)z*g[1]+y)*g[0]+x];i>=0;i=next[i]){double a=V[3*i]-Q[3*q],b=V[3*i+1]-Q[3*q+1],d=V[3*i+2]-Q[3*q+2],e=a*a+b*b+d*d;if(e<best){best=e;bi=i;}}}}}}
    out[q]=bi;dist[q]=bi<0?1e9:sqrt(best);}free(head);free(next);}
