# texturen bakken: fijn spierrelief (helling per texel), aders, spierkaart met vezelrichting
from fijn import *; from scipy.spatial import cKDTree
z=np.load('spier.npz'); P,N,sid,c=[z[k] for k in('P','N','sid','c')]; r=np.load('relief.npz'); nm=json.load(open('spier.json')); n=len(P); R_=2048
# hoekpunten met eigen uv
key=np.round(np.concatenate([T2.reshape(-1,1),UV2.reshape(-1,2)*1e5],1)).astype(np.int64); uq,inv=np.unique(key,axis=0,return_inverse=True); Tc2=inv.reshape(-1,3); vi=uq[:,0]; uvv=uq[:,1:]/1e5; print('uv-punten',len(vi))
XY=np.stack([uvv[:,0]*R_,(1-uvv[:,1])*R_],1); tid,bc,zb=buf(XY,np.zeros(len(XY)),Tc2,R_,R_); mk=tid>=0; f=Tc2[tid[mk]]; b=bc[mk]; w=np.stack([1-b.sum(1),b[:,0],b[:,1]],1); print('gevuld',mk.mean().round(3))
at=lambda v: (v[vi[f]]*(w if v.ndim==1 else w[...,None])).sum(1)
def helling(h):  # per uv-punt gemiddelde dh/dx, dh/dy (texels, y omlaag)
    A,B,C_=[XY[Tc2[:,i]] for i in range(3)]; a,b_,c_=[h[vi[Tc2[:,i]]] for i in range(3)]; e1=B-A;e2=C_-A; dt=e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0]; ok=np.abs(dt)>1e-6; dt=np.where(ok,dt,1); d1=b_-a;d2=c_-a
    gx=(d1*e2[:,1]-d2*e1[:,1])/dt; gy=(e1[:,0]*d2-e2[:,0]*d1)/dt; ww=np.abs(dt)*ok; G2=np.zeros((len(XY),2)); s_=np.zeros(len(XY))
    for i in range(3): np.add.at(G2,Tc2[:,i],np.stack([gx,gy],1)*ww[:,None]); np.add.at(s_,Tc2[:,i],ww)
    G2/=np.maximum(s_,1e-9)[:,None]; return (G2[f]*w[...,None]).sum(1)
def vul(im,k=10): # rand van de kaart uitvloeien
    im=im.astype(np.float32); m=mk.astype(np.float32); o=im*m[...,None] if im.ndim==3 else im*m
    for _ in range(k):
        a=cv2.blur(o,(3,3)); s_=cv2.blur(m,(3,3)); nw=(m<.5)&(s_>0); q=a/np.maximum(s_,1e-6)[...,None] if im.ndim==3 else a/np.maximum(s_,1e-6); o[nw]=q[nw]; m[nw]=1
    return o,m
Pt=at(P); 
# --- aders: vaatmodel uit BodyParts3D, op de huid geprojecteerd
d4=json.load(open('/home/claude/atlas/hat/public/models/atlas.json')); V_=[]
for p in d4['parts']:
    if p['chunk'] in(7,8) and re.search(r'saphenous vein|cephalic vein|basilic vein|cubital vein|antebrachial vein|dorsal venous arch of|dorsal metacarpal vein|superficial epigastric vein|dorsal digital veins',p['name'],re.I):
        b_=open(f"/home/claude/atlas/hat/public/models/body-{p['chunk']}.bin",'rb').read(); V_.append(np.frombuffer(b_,'<f4',p['vertexCount']*3,p['positions']).reshape(-1,3)+[0,0,.0207])
V_=np.concatenate(V_).astype(float); t1=cKDTree(P); dd,ii=t1.query(V_); ok=dd<.016; print('aderpunten',len(V_),ok.sum())
VP=P[ii[ok]]; VP=np.unique(np.round(VP,4),axis=0); rng=np.random.default_rng(4)
def ruis(p,fr,sd):  # zachte 3D-ruis (som van sinussen)
    q=np.random.default_rng(sd); s_=0
    for _ in range(7): k=q.normal(size=3); k/=np.linalg.norm(k); s_=s_+np.sin(p@k*fr*q.uniform(.6,1.6)*2*np.pi+q.uniform(0,6.28))
    return s_/3
# zijtakken: kruipende paden vanaf de hoofdaders over de huid
vk=[]; vkw=[]; buur=G_.indptr,G_.indices
start=ii[ok]; been=P[:,1]<.80; armz=np.abs(P[:,0])>.18
for q in rng.choice(start,150):
    if not(been[q] or armz[q]) or P[q,1]<.05: continue
    ri=rng.normal(size=3); ri[1]*=1.4; ri-=N[q]*(ri@N[q]); ri/=np.linalg.norm(ri); L_=rng.uniform(.03,.10); s_=0; p=P[q].copy(); g=.8
    while s_<L_:
        ri=ri+rng.normal(size=3)*.24; j=t1.query(p)[1]; ri-=N[j]*(ri@N[j]); ri/=np.linalg.norm(ri); p=P[j]*.4+(p)*.6+ri*.0016; s_+=.0016; vk.append(p.copy()); vkw.append(g*(1-.6*s_/L_))
vk=np.array(vk); Pw=Pt+np.stack([ruis(Pt,22,k) for k in(1,2,3)],1)*.0022
a=cKDTree(VP).query(Pw,distance_upper_bound=.012)[0]; a2,i2=cKDTree(vk).query(Pw,distance_upper_bound=.012); i2=np.minimum(i2,len(vk)-1); ho=np.exp(-(np.maximum(a-.0004,0)/.0017)**2); hz=np.array(vkw)[i2]*np.exp(-(a2/.0014)**2)*.75
va=np.maximum(ho*(.75+.25*ruis(Pt,9,7).clip(-1,1)),hz)*at(r['m']); ader=np.zeros((R_,R_),np.float32); ader[mk]=va; ader,_=vul(ader); ader=cv2.GaussianBlur(ader,(0,0),.9)
# --- fijn relief
g=helling(r['fijn']); im=np.zeros((R_,R_,2),np.float32); im[mk]=g; print('helling p1/99 mm/texel',np.round(np.percentile(g,[.5,99.5]),3)); im,_=vul(im)
gx=cv2.Sobel(ader,cv2.CV_32F,1,0,ksize=3)/8; gy=cv2.Sobel(ader,cv2.CV_32F,0,1,ksize=3)/8
S1=.8; q8=lambda x,s: np.clip(np.round(127.5+x/s*127.5),0,255).astype(np.uint8)
uit=np.dstack([q8(im[...,0],S1),q8(im[...,1],S1),np.clip(ader*255,0,255).astype(np.uint8)]); cv2.imwrite('relief.png',uit[...,::-1]); np.save('ader.npy',ader)
# --- spierkaart: kleur uit de atlas, vezels langs de spier
naam=[m_[0] for m_ in nm]; weef=np.array([m_[3] for m_ in nm]+['spier']); st=np.zeros(len(Pt)); vn=vi[f][np.arange(len(f)),w.argmax(1)]; sd=sid[vn]; EC={i:e for i,e in enumerate([e for e in ecorche() if not re.search(r"eye|cornea|sclera|tooth|iliotibial",e['weefsel']+e['naam'])])}
FO=[('pectoralis major',(.175,1.33,.03)),('latissimus',(.165,1.34,-.02)),('trapezius',(.165,1.44,-.03)),('deltoid',(.185,1.27,.0)),('gluteus maximus',(.155,.78,-.03)),('gluteus medius',(.15,.90,-.01)),('serratus',(.08,1.25,-.12)),('temporalis',(.055,1.60,.06))]
Rn=np.random.default_rng(1); tab=Rn.random((512,512)).astype(np.float32); tab=cv2.GaussianBlur(np.tile(tab,(3,3)),(0,0),.8)[512:1024,512:1024]; tab=(tab-tab.mean())/tab.std()
def rs(a,b):
    a=np.asarray(a)%511;b=np.asarray(b)%511;i=a.astype(int);j=b.astype(int);u=a-i;v=b-j;return tab[j,i]*(1-u)*(1-v)+tab[j,i+1]*u*(1-v)+tab[j+1,i]*(1-u)*v+tab[j+1,i+1]*u*v
for k in np.unique(sd):
    if k<0 or weef[k]!='spier': continue
    s_=np.where(sd==k)[0]; p=Pt[s_]; sg=-1 if 'Right' in naam[k] or 'right' in naam[k] else 1; fo=next((np.array(v)*[sg,1,1] for q,v in FO if q in naam[k]),None)
    Vm=EC[k]['P']; _,_,vh=np.linalg.svd((Vm-Vm.mean(0))[::max(1,len(Vm)//2000)],full_matrices=False)
    if fo is None: q=p-Vm.mean(0); a=q@vh[1]*1e3; b_=q@vh[2]*1e3; l=q@vh[0]*1e3; t=np.arctan2(b_,a)*max(8,np.std(np.hypot(a,b_))+8)*1.0; st[s_]=.6*rs(t*1.1+a*.8,l*.035+k*7)+.4*rs(t*2.3+b_*1.1,l*.06+k*3)
    else:
        q=p-fo; rr=np.linalg.norm(q,axis=1); nr=N[vn[s_]].mean(0); nr/=np.linalg.norm(nr); e1=np.cross(nr,[0,1,.01]); e1/=np.linalg.norm(e1); e2=np.cross(nr,e1); an=np.arctan2(q@e2,q@e1); st[s_]=.6*rs(an*150,rr*35+k)+.4*rs(an*290,rr*60+k)
kl=at(c); pees=np.clip((kl.min(1)-.42)/.3,0,1)[:,None]; bot_=(weef[sd]!='spier')[:,None]
rood=np.array([.44,.085,.065]); basis=rood*(1+.30*np.clip(st,-2,2))[:,None]*np.clip(kl.max(1)/.58,.6,1.15)[:,None]; wit=np.array([.78,.72,.62])*(1+.07*np.clip(st,-2,2))[:,None]; kl2=np.where(bot_,np.array([.80,.74,.62]),basis*(1-pees)+wit*pees); kl2=np.where((sd<0)[:,None],[.62,.42,.33],kl2)
ec=np.zeros((R_,R_,3),np.float32); ec[mk]=np.clip(kl2,0,1); ec,_=vul(ec); cv2.imwrite('ecorche.png',(np.clip(ec,0,1)**(1/2.2)*255).astype(np.uint8)[...,::-1])
np.savez('bak.npz',mk=mk,tid=tid,Pt=Pt.astype(np.float32)); cv2.imwrite('/tmp/v.png',cv2.resize(np.hstack([uit[...,::-1],(np.clip(ec,0,1)**(1/2.2)*255).astype(np.uint8)[...,::-1]]),(2000,1000),interpolation=cv2.INTER_AREA))
