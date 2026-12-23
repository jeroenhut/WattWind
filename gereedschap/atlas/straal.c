// eenvoudige BVH-straalzoeker: eerste treffer langs een straal, met driehoeknummer
#include <stdlib.h>
#include <math.h>
#include <float.h>
typedef struct{float lo[3],hi[3];int l,r,a,n;}Nd; static Nd*N;static int nn;static int*ix;static float*C;static const float*V;static const int*F;
static int cmpas;static int cmp(const void*a,const void*b){float x=C[*(int*)a*3+cmpas],y=C[*(int*)b*3+cmpas];return x<y?-1:x>y;}
static int bouw(int a,int n){int k=nn++;Nd*d=N+k;for(int i=0;i<3;i++){d->lo[i]=FLT_MAX;d->hi[i]=-FLT_MAX;}float cl[3]={1e9,1e9,1e9},ch[3]={-1e9,-1e9,-1e9};
 for(int i=a;i<a+n;i++){int f=ix[i];for(int j=0;j<3;j++){const float*v=V+3*F[f*3+j];for(int c=0;c<3;c++){if(v[c]<d->lo[c])d->lo[c]=v[c];if(v[c]>d->hi[c])d->hi[c]=v[c];}}for(int c=0;c<3;c++){float x=C[f*3+c];if(x<cl[c])cl[c]=x;if(x>ch[c])ch[c]=x;}}
 d->a=a;d->n=n;d->l=d->r=-1;if(n<=6)return k;int as=0;for(int c=1;c<3;c++)if(ch[c]-cl[c]>ch[as]-cl[as])as=c;float m=(cl[as]+ch[as])/2;int i=a,j=a+n-1;while(i<=j){if(C[ix[i]*3+as]<m)i++;else{int t=ix[i];ix[i]=ix[j];ix[j]=t;j--;}}int nl=i-a;if(nl==0||nl==n){cmpas=as;qsort(ix+a,n,4,cmp);nl=n/2;}
 int l=bouw(a,nl);int r=bouw(a+nl,n-nl);N[k].l=l;N[k].r=r;return k;}
void laad(const float*v,const int*f,int nf){V=v;F=f;free(N);free(ix);free(C);N=malloc(sizeof(Nd)*(2*nf+8));ix=malloc(4*nf);C=malloc(12*nf);nn=0;for(int i=0;i<nf;i++){ix[i]=i;for(int c=0;c<3;c++)C[i*3+c]=(v[f[i*3]*3+c]+v[f[i*3+1]*3+c]+v[f[i*3+2]*3+c])/3;}bouw(0,nf);}
void schiet(const float*O,const float*D,int n,float mx,float*T,int*H){for(int q=0;q<n;q++){const float*o=O+q*3,*d=D+q*3;float iv[3]={1/(d[0]+1e-12f),1/(d[1]+1e-12f),1/(d[2]+1e-12f)};float best=mx;int hit=-1;int st[96],sp=0;st[sp++]=0;
 while(sp){Nd*k=N+st[--sp];float t0=0,t1=best;for(int c=0;c<3;c++){float a=(k->lo[c]-o[c])*iv[c],b=(k->hi[c]-o[c])*iv[c];if(a>b){float t=a;a=b;b=t;}if(a>t0)t0=a;if(b<t1)t1=b;}if(t0>t1)continue;
  if(k->l>=0){st[sp++]=k->l;st[sp++]=k->r;continue;}
  for(int i=k->a;i<k->a+k->n;i++){const float*a=V+3*F[ix[i]*3],*b=V+3*F[ix[i]*3+1],*c=V+3*F[ix[i]*3+2];float e1[3]={b[0]-a[0],b[1]-a[1],b[2]-a[2]},e2[3]={c[0]-a[0],c[1]-a[1],c[2]-a[2]};float p[3]={d[1]*e2[2]-d[2]*e2[1],d[2]*e2[0]-d[0]*e2[2],d[0]*e2[1]-d[1]*e2[0]};float dt=e1[0]*p[0]+e1[1]*p[1]+e1[2]*p[2];if(fabsf(dt)<1e-14f)continue;float id=1/dt,s[3]={o[0]-a[0],o[1]-a[1],o[2]-a[2]};float u=(s[0]*p[0]+s[1]*p[1]+s[2]*p[2])*id;if(u<0||u>1)continue;float r[3]={s[1]*e1[2]-s[2]*e1[1],s[2]*e1[0]-s[0]*e1[2],s[0]*e1[1]-s[1]*e1[0]};float w=(d[0]*r[0]+d[1]*r[1]+d[2]*r[2])*id;if(w<0||u+w>1)continue;float t=(e2[0]*r[0]+e2[1]*r[1]+e2[2]*r[2])*id;if(t>1e-6f&&t<best){best=t;hit=ix[i];}}}
 T[q]=best;H[q]=hit;}}
