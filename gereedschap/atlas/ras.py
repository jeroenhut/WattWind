import numpy as np, numba as nb, cv2
@nb.njit(cache=True,fastmath=True)
def raster(XY,Z,F,W,H,tid,bc,zb):
    for f in range(len(F)):
        a,b,c=F[f]; x0,y0=XY[a]; x1,y1=XY[b]; x2,y2=XY[c]
        d=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0)
        if abs(d)<1e-12: continue
        xa=max(0,int(np.floor(min(x0,x1,x2)))); xb=min(W-1,int(np.ceil(max(x0,x1,x2)))); ya=max(0,int(np.floor(min(y0,y1,y2)))); yb=min(H-1,int(np.ceil(max(y0,y1,y2))))
        for y in range(ya,yb+1):
            for x in range(xa,xb+1):
                px=x+.5; py=y+.5
                w1=((px-x0)*(y2-y0)-(x2-x0)*(py-y0))/d; w2=((x1-x0)*(py-y0)-(px-x0)*(y1-y0))/d; w0=1-w1-w2
                if w0<-1e-5 or w1<-1e-5 or w2<-1e-5: continue
                z=w0*Z[a]+w1*Z[b]+w2*Z[c]
                if z>zb[y,x]: zb[y,x]=z; tid[y,x]=f; bc[y,x,0]=w1; bc[y,x,1]=w2
def buf(XY,Z,F,W,H):
    tid=np.full((H,W),-1,np.int32); bc=np.zeros((H,W,2)); zb=np.full((H,W),-1e30); raster(XY.astype(float),Z.astype(float),F.astype(np.int64),W,H,tid,bc,zb); return tid,bc,zb
def normalen(P,F):
    n=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]); N=np.zeros_like(P)
    for i in range(3): np.add.at(N,F[:,i],n)
    return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12)
def beeld(P,F,kijk,op=(0,1,0),mid=None,maat=1.8,H=900,W=None,kleur=None,N=None,licht=(.4,.7,.6)):
    # orthografisch; kijk = richting van object naar camera
    k=np.array(kijk,float); k/=np.linalg.norm(k); r=np.cross(op,k); r/=np.linalg.norm(r); u=np.cross(k,r); W=W or H
    mid=np.array(mid if mid is not None else (P.max(0)+P.min(0))/2); Q=P-mid; s=H/maat
    XY=np.stack([W/2+Q@r*s,H/2-Q@u*s],1); tid,bc,zb=buf(XY,Q@k,F,W,H); N=normalen(P,F) if N is None else N
    m=tid>=0; f=F[tid[m]]; b=bc[m]; w=np.stack([1-b.sum(1),b[:,0],b[:,1]],1); n=(N[f]*w[...,None]).sum(1); n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)
    L=np.array(licht[0]*r+licht[1]*u+licht[2]*k); L/=np.linalg.norm(L); sh=.18+.82*np.clip(n@L,0,1); 
    c=np.full((len(f),3),.8) if kleur is None else (kleur[f]*w[...,None]).sum(1)
    im=np.full((H,W,3),.12); im[m]=c*sh[:,None]; return (np.clip(im,0,1)**(1/2.2)*255).astype(np.uint8)[...,::-1]
