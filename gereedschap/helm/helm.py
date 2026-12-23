# Drie helmen als afstandsveld rond de schedel van het lichaamsmodel: pasvorm (rand, dikte, bedekking) volgt uit de hoofdmaten.
import numpy as np, json, sys, os, base64; sys.path.insert(0,'/home/claude/build/atlas'); from ras import *; from skimage.measure import marching_cubes; import fast_simplification as fs
from scipy.ndimage import gaussian_filter, map_coordinates; from scipy.interpolate import PchipInterpolator
d=json.load(open('kop.json')); H=np.array(d['m']['P']); C=np.array([.004,.052,0.])
# --- schedel als straal per richting (theta = in het zijvlak van voor (0) over de kruin (90) naar achter (180), lam = zijwaarts)
def hoeken(P): q=P-C; r=np.linalg.norm(q,axis=-1); lam=np.arcsin(np.clip(q[...,2]/np.maximum(r,1e-6),-1,1)); th=np.arctan2(q[...,1],q[...,0]); th=np.where(th<-np.pi/2,th+2*np.pi,th); return r,th,lam
r,th,lm=hoeken(H); oor=(np.abs(H[:,2])>.066)&(H[:,1]<.047); neus=(H[:,0]>.112)|((H[:,1]<.05)&(H[:,0]>.04)); binnen=np.zeros(len(H),bool)
nt,nl=180,120; TH=np.linspace(-np.pi/2,1.5*np.pi,nt); LM=np.linspace(-np.pi/2,np.pi/2,nl); ok=~oor&~neus&(r>.06)&(H[:,1]>-.045)
from scipy.spatial import cKDTree
def eenh(t,l): return np.stack([np.cos(l)*np.cos(t),np.cos(l)*np.sin(t),np.sin(l)],-1)
Hs=np.concatenate([H[ok],H[ok]*[1,1,-1]]); rs,ts,ls=hoeken(Hs); tr=cKDTree(eenh(ts,ls)); G=eenh(*np.meshgrid(TH,LM,indexing='ij')); dd,ii=tr.query(G.reshape(-1,3),k=24); w=np.exp(-(dd/.07)**2)+1e-9; RS=((rs[ii]*w).sum(1)/w.sum(1)).reshape(nt,nl); RS=gaussian_filter(RS,5,mode='nearest')
def schedel(t,l): return map_coordinates(RS,[(t+np.pi/2)/(2*np.pi)*(nt-1),(l+np.pi/2)/np.pi*(nl-1)],order=1,mode='nearest')
st=lambda a,b,x: (lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def smax(a,b,k): h=np.clip(.5+.5*(a-b)/k,0,1); return b*(1-h)+a*h+k*h*(1-h)
def smin(a,b,k): return -smax(-a,-b,k)
g2=np.pi/180
def helm(soort):
    v=.0016 if soort!='tt' else .0019
    lo=np.array([-.185 if soort!='tt' else -.285,-.075,-.128]); hi=np.array([.165,.205,.128]); n=np.ceil((hi-lo)/v).astype(int); ax=[lo[i]+np.arange(n[i])*v for i in range(3)]; P=np.stack(np.meshgrid(*ax,indexing='ij'),-1).astype(np.float32)
    r,t,l=hoeken(P); sk=schedel(t,l).astype(np.float32); fi=np.degrees(np.arctan2(np.abs(P[...,2]),P[...,0]-C[0])) # azimut 0 = voor
    y=P[...,1]; ta=t/g2; la=np.abs(l)/g2; x=P[...,0]
    I=sk+.0045
    voor=np.exp(-((ta-18)/30)**2); achter=st(120,175,ta); 
    if soort=='race':
        dik=.0245+.002*voor+.005*achter*np.cos(l)**2+.0015*np.cos(la*g2*8.0)*st(20,40,ta)*(1-st(150,170,ta)); tail=.012*np.exp(-((ta-166)/17)**2)*np.exp(-(la/34)**2); rand=PchipInterpolator([0,25,50,72,92,112,135,160,180],[.0860,.0840,.0730,.0595,.0520,.0430,.0220,.0130,.0160])(fi)
    elif soort=='aero':
        dik=.0240+.001*voor+.004*achter; tail=.030*np.exp(-((ta-163)/22)**2)*np.exp(-(la/40)**2); rand=PchipInterpolator([0,25,50,72,92,112,135,160,180],[.0840,.0815,.0690,.0545,.0470,.0380,.0170,.0090,.0110])(fi)
    else:
        dik=.0225+.0*voor; tail=.0; rand=PchipInterpolator([0,20,40,58,75,95,115,135,160,180],[.0820,.0790,.0560,.0060,-.0260,-.0330,-.0200,.0040,.0160,.0180])(fi)
    O=I+dik+tail
    buiten=(r-O)*.92; bin=(I-r)
    if soort=='tt': # druppelstaart: naar achter toelopend, vlak op de rug
        s=np.clip((-.02-x)/.215,0,1); hw=.098*np.sqrt(np.clip(1-s**1.9,0,1))*(1-.18*s)+.004; yc=.062+.004*s-.030*s**1.6; hh=.107*np.sqrt(np.clip(1-s**1.75,0,1))*(1-.12*s)+.004
        q=np.where(x<-.02,np.sqrt((P[...,2]/hw)**2+((y-yc)/hh)**2),np.sqrt((P[...,2]/.099)**2+((y-.062)/.108)**2+((x+.02)/.095)**2)); st_=(q-1)*np.where(x<-.02,np.minimum(hw,hh),.095)*.85; st_=smax(st_,-(x+.232),.012); st_=smax(st_,.020-y,.012); buiten=smin(buiten,st_,.018)
    D=smax(buiten,bin,.0035); D=smax(D,(rand-y)*.93,.0075 if soort!='tt' else .006)
    diepte=-buiten # afstand onder het buitenoppervlak
    # --- openingen: sleuven langs de lengterichting
    def sleuf(l0,l1,t0,t1,b0,b1=None,sch=0): # lengtehoek t0..t1, zijhoek l0 -> l1, halve breedte in mm
        b1=b0 if b1 is None else b1; m=np.clip((ta-t0)/(t1-t0),0,1); lc=l0+(l1-l0)*m; R_=.112; hb=(b0+(b1-b0)*m)*1e-3*(.75+.25*np.sin(np.pi*np.clip(m*.98+.01,0,1))**.5); a=(la-lc)*g2*R_ if l0 or l1 else l/g2*g2*R_; u=np.maximum(np.maximum(t0-ta,ta-t1),0)*g2*R_*np.cos(np.minimum(la,80)*g2); return np.hypot(a,u)-hb
    if soort=='race': V=[sleuf(0,0,40,72,7.4,8.2),sleuf(0,0,86,122,7.2,6.6),sleuf(0,0,137,158,6.8,6.2),sleuf(19,17,37,64,6.6,7.2),sleuf(17.5,16.5,77,112,7.0,6.6),sleuf(17,18,126,156,6.6,6.2),sleuf(37,34,42,66,5.8,6.6),sleuf(34,33,80,114,6.6,6.2),sleuf(33,34,128,160,6.4,5.8),sleuf(53,51,62,86,4.6,5.4),sleuf(51,50,100,138,5.2,5.0)]
    elif soort=='aero': V=[sleuf(0,0,44,58,5.6,4.6),sleuf(21,19,40,57,5.2,4.4),sleuf(42,38,46,62,4.4,3.6),sleuf(0,0,162,174,8.5,8.5),sleuf(24,22,158,172,6.2,6.0),sleuf(44,42,150,166,4.8,4.4)]
    else: V=[sleuf(0,0,40,45,4.2,3.6)]
    vd=np.min(V,axis=0); D=smax(D,-(vd-.0022*np.clip(1-diepte/.006,0,1)),.005)
    if soort=='race': # ribben naast de sleuven iets hol
        pass
    verts,F,_,_=marching_cubes(D.astype(np.float32),0,spacing=(v,)*3); verts+=lo
    doel=26000 if soort!='tt' else 20000; vs,Fs=fs.simplify(verts.astype(np.float32),F.astype(np.int32),target_count=doel); 
    gr=np.stack(np.gradient(gaussian_filter(D,.8),v),-1); ix=((vs-lo)/v).T; N=np.stack([map_coordinates(gr[...,i],ix,order=1) for i in range(3)],1); N/=np.linalg.norm(N,axis=1,keepdims=True); dp=map_coordinates(diepte,ix,order=1); vv=map_coordinates(vd.astype(np.float32),ix,order=1)
    nf=np.cross(vs[Fs[:,1]]-vs[Fs[:,0]],vs[Fs[:,2]]-vs[Fs[:,0]]); s=np.sign((nf*N[Fs[:,0]]).sum(1)).mean(); Fs=Fs if s>0 else Fs[:,::-1]
    rr,tt_,ll=hoeken(vs); print(soort,len(vs),len(Fs),'maten cm',np.round(np.ptp(vs,axis=0)*100,1),'voorrand y',vs[(vs[:,0]>.08)][:,1].min().round(4))
    return vs,Fs,N,np.stack([dp,tt_,ll],1),vv
exec(open('extra.py').read())
