# Afstandsvelden voor frames: buizen met verlopende doorsnede langs een kromme, vloeiend samengevoegd.
import numpy as np, base64, json
from numba import njit, prange
from skimage.measure import marching_cubes
from scipy.ndimage import map_coordinates, gaussian_filter
import fast_simplification as fs
INF=1e3
def kromme(P,n=20):
    """Catmull-Rom door de punten [x,y,z,a,b,r,k]: a=halve diepte in het zijvlak, b=halve breedte, r=afronding 0..1, k=toeloop naar achter"""
    P=np.array(P,float); m=len(P)
    if m==2: t=np.linspace(0,1,n)[:,None]; return P[0]*(1-t)+P[1]*t
    from scipy.interpolate import PchipInterpolator, CubicSpline
    s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P[:,:3],axis=0),axis=1))]; u=np.linspace(0,s[-1],n)
    return np.c_[CubicSpline(s,P[:,:3],bc_type='natural')(u),PchipInterpolator(s,P[:,3:])(u)]
@njit(fastmath=True,cache=True)
def buis(x,y,z,Q):
    best=1e9; bi=0; bt=0.
    for i in range(len(Q)-1):
        ax,ay,az=Q[i,0],Q[i,1],Q[i,2]; dx,dy,dz=Q[i+1,0]-ax,Q[i+1,1]-ay,Q[i+1,2]-az
        t=((x-ax)*dx+(y-ay)*dy+(z-az)*dz)/(dx*dx+dy*dy+dz*dz+1e-18); t=0. if t<0 else 1. if t>1 else t
        ex,ey,ez=x-ax-dx*t,y-ay-dy*t,z-az-dz*t; d=ex*ex+ey*ey+ez*ez
        if d<best: best=d; bi=i; bt=t
    i=bi; t=bt; q0=Q[i]; q1=Q[i+1]; dx,dy,dz=q1[0]-q0[0],q1[1]-q0[1],q1[2]-q0[2]; l=(dx*dx+dy*dy+dz*dz)**.5; dx/=l; dy/=l; dz/=l
    ex,ey,ez=x-(q0[0]+(q1[0]-q0[0])*t),y-(q0[1]+(q1[1]-q0[1])*t),z-(q0[2]+(q1[2]-q0[2])*t)
    h=(dx*dx+dy*dy)**.5+1e-12; nx,ny=-dy/h,dx/h; u=ex*nx+ey*ny
    bx,by,bz=-dz*ny,dz*nx,dx*ny-dy*nx; w=ex*bx+ey*by+ez*bz; s=ex*dx+ey*dy+ez*dz
    a=q0[3]+(q1[3]-q0[3])*t; b=q0[4]+(q1[4]-q0[4])*t; r=(q0[5]+(q1[5]-q0[5])*t)*min(a,b); k=q0[6]+(q1[6]-q0[6])*t
    if k!=0.: # druppelprofiel: naar een kant smaller
        v=min(1.,max(-1.,u/a)); f=1-abs(k)*max(0.,(v if k>0 else -v)+.25)/1.25; b=b*f; r=min(r,b*.98)
    qx,qy=abs(u)-(a-r),abs(w)-(b-r); d=min(max(qx,qy),0.)+(max(qx,0.)**2+max(qy,0.)**2)**.5-r
    kop=(i==0 and t<=0.) or (i==len(Q)-2 and t>=1.) # alleen echte uiteinden krijgen een vlakke kop, naden in de kromme niet
    if kop: d=(d*d+s*s)**.5 if d>0 else max(abs(s),d) if abs(s)>1e-7 else d
    return d
@njit(fastmath=True,cache=True)
def smin(a,b,k):
    if k<=0: return min(a,b)
    h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25
@njit(fastmath=True,cache=True)
def veld(x,y,z,Q,ofs,K,cil,CK):
    D=1e3
    for j in range(len(ofs)-1): D=smin(D,buis(x,y,z,Q[ofs[j]:ofs[j+1]]),K[j]) if D<900 else buis(x,y,z,Q[ofs[j]:ofs[j+1]])
    for j in range(len(cil)): # cilinder langs z: x,y,R,z0,z1,teken (1=weg, 0=erbij)
        c=cil[j]; q=((x-c[0])**2+(y-c[1])**2)**.5-c[2]; e=max(c[3]-z,z-c[4]); d=min(max(q,e),0.)+(max(q,0.)**2+max(e,0.)**2)**.5
        D=-smin(-D,d,CK[j]) if c[5]>0 else smin(D,d,CK[j])
    return D
@njit(parallel=True,fastmath=True,cache=True)
def raster(lo,n,v,Q,ofs,K,cil,CK):
    B=8; G=np.full((n[0],n[1],n[2]),1.,np.float32)
    for bi in prange((n[0]+B-1)//B):
        for bj in range((n[1]+B-1)//B):
            for bk in range((n[2]+B-1)//B):
                i0,j0,k0=bi*B,bj*B,bk*B; c=veld(lo[0]+(i0+3.5)*v,lo[1]+(j0+3.5)*v,lo[2]+(k0+3.5)*v,Q,ofs,K,cil,CK)
                i1,j1,k1=min(i0+B,n[0]),min(j0+B,n[1]),min(k0+B,n[2])
                if abs(c)>v*B*1.5: G[i0:i1,j0:j1,k0:k1]=c; continue
                for i in range(i0,i1):
                    for j in range(j0,j1):
                        for k in range(k0,k1): G[i,j,k]=veld(lo[0]+i*v,lo[1]+j*v,lo[2]+k*v,Q,ofs,K,cil,CK)
    return G
def maak(tubes,cils,v=.0016,doel=16000,spiegel=True,marge=.012):
    """tubes: [(punten,k)], cils: [(x,y,R,z0,z1,teken,k)] -> punten, driehoeken, normalen"""
    T=[(kromme(p,2 if len(p)==2 else 14*(len(p)-1)),k) for p,k in tubes]; Q=np.concatenate([t[0] for t in T]); ofs=np.r_[0,np.cumsum([len(t[0]) for t in T])]; K=np.array([t[1] for t in T],float)
    cil=np.array([c[:6] for c in cils],float).reshape(-1,6); CK=np.array([c[6] for c in cils],float)
    r=Q[:,3:5].max(1)[:,None]+marge; lo=(Q[:,:3]-r).min(0); hi=(Q[:,:3]+r).max(0)
    for c in cil:
        if c[5]<=0: lo=np.minimum(lo,[c[0]-c[2]-marge,c[1]-c[2]-marge,c[3]-marge]); hi=np.maximum(hi,[c[0]+c[2]+marge,c[1]+c[2]+marge,c[4]+marge])
    if spiegel: lo[2]=0.
    n=np.ceil((hi-lo)/v).astype(np.int64)+1; G=raster(lo,n,v,Q,ofs,K,cil,CK)
    if spiegel: G=np.concatenate([G[:,:,:0:-1],G],2); lo=lo.copy(); lo[2]=-(n[2]-1)*v
    goed=None
    for lv in (1.7e-5,-2.3e-5,4.1e-5,-6.7e-5,9e-5): # zelden loopt het uitdunnen vast; dan opnieuw met een haar ander niveau
        V,F,_,_=marching_cubes(G,lv,spacing=(v,)*3); V=V+lo; vs,Fs=V.astype(np.float32),F.astype(np.int32)
        for ag in (3,4,5,6):
            if len(Fs)>doel*1.08: vs,Fs=fs.simplify(vs,Fs,target_count=doel,agg=ag)
        fout=max(np.abs(vs.max(0)-V.max(0)).max(),np.abs(vs.min(0)-V.min(0)).max())+max(0,len(Fs)/doel-1.08)*.01
        if goed is None or fout<goed[0]: goed=(fout,vs,Fs)
        if fout<.0012: break
    fout,vs,Fs=goed
    if fout>.0025: print('  let op: afwijking',round(float(fout)*1e3,1),'mm',len(Fs))
    ix=((vs-lo)/v).T; g=gaussian_filter(np.clip(G,-.02,.02),1.3 if v>.0013 else .8); e=.75; N=np.stack([map_coordinates(g,ix+np.eye(3)[i][:,None]*e,order=1,mode='nearest')-map_coordinates(g,ix-np.eye(3)[i][:,None]*e,order=1,mode='nearest') for i in range(3)],1); N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
    nf=np.cross(vs[Fs[:,1]]-vs[Fs[:,0]],vs[Fs[:,2]]-vs[Fs[:,0]])
    if np.sign((nf*N[Fs[:,0]]).sum(1)).mean()<0: Fs=Fs[:,::-1]
    return vs,Fs,N
def pak(pad,delen,extra):
    """binair: uint32 koplengte, JSON, daarna per deel int16 punten, int8 normalen (4 bytes), uint16/32 driehoeken; als base64-tekst"""
    kop=dict(extra,delen={}); buf=b''
    for naam,(V,F,N) in delen.items():
        lo=V.min(0); s=(V.max(0)-lo)/65535; s[s==0]=1e-9; p=np.round((V-lo)/s).astype(np.uint16); q=np.zeros((len(V),4),np.int8); q[:,:3]=np.round(N*127); i=F.astype(np.uint16 if len(V)<65536 else np.uint32).ravel()
        A=[]
        for a in (np.c_[p,np.zeros(len(p),np.uint16)],q,i): buf+=b'\0'*(-len(buf)%4); A.append(len(buf)); buf+=a.tobytes()
        kop['delen'][naam]=dict(n=len(V),t=len(F),lo=[round(float(x),6) for x in lo],s=[float('%.6g'%x) for x in s],p=A[0],q=A[1],i=A[2],w=i.itemsize)
    k=json.dumps(kop,separators=(',',':')).encode(); k+=b' '*(-len(k)%4); open(pad,'w').write(base64.b64encode(np.uint32(len(k)).tobytes()+k+buf).decode())
