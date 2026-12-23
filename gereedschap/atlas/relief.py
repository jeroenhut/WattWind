# relief in twee banden, vetpatronen, aders; schrijft tussenresultaat
from fijn import *
z=np.load('spier.npz'); P,N,d,sid,c=[z[k] for k in('P','N','d','sid','c')]; nm=json.load(open('spier.json')); n=len(P)
naam=np.array([m[0] for m in nm]+['-']); NW=naam[sid]
Wf=Sub@(U@WM); gb=lambda r: Wf[:,[i for i,b in enumerate(bones) if re.match(r,b)]].sum(1)
ving=gb('finger'); hand=gb('wrist'); kop=gb('head'); nekb=gb('neck'); voet=gb('foot')
y=P[:,1]; m=np.ones(n); m*=1-np.clip(kop*1.6,0,1); m*=1-.66*np.clip(nekb*1.3,0,1); m*=1-.45*np.exp(-(((P-[0,1.46,.06])/[.07,.05,.05])**2).sum(1)); m*=1-ving; m*=1-.45*hand; m*=1-.55*np.clip(voet,0,1); m*=np.interp(y,[0,.035,.07],[0,.4,1])
kruis=np.exp(-(((P-[0,.845,.09])/[.045,.05,.09])**2).sum(1)); spleet=np.exp(-(((P-[0,.86,-.10])/[.02,.10,.06])**2).sum(1)); m*=1-np.clip(1.3*kruis,0,1); m*=1-np.clip(spleet,0,1)
oksel=np.exp(-(((np.abs(P)*[1,0,0]+P*[0,1,1]-[.165,1.30,-.01])/[.035,.05,.06])**2).sum(1)); m*=1-.8*np.clip(oksel,0,1)
m=glad(m,60)
h=-d*1000; h=np.clip(h,-45,12); hb=glad(h,1500); 
hs=h
def zacht(r,op,neer): return np.where(r>0,op*np.tanh(r/op),neer*np.tanh(r/neer))
l0=zacht(glad(h,3)-hb,7,8); l1=glad(l0,14); l2=glad(l0,110)*1.15       # sigma ongeveer 4 en 12 mm
ver=np.ones(n)
for p,v in (('rectus abdominis|Linea alba',2.7),('external oblique',1.7),('serratus anterior',1.8),('pectoralis',1.25),('vastus|rectus femoris|sartorius',1.35),('gastrocnemius|soleus|calcaneal',1.35),('deltoid|biceps brachii|triceps',1.25),('thoracolumbar|trapezius|latissimus',.8)): ver[np.array([bool(re.search(p,a)) for a in NW])]=v
ver=glad(ver,80); fijn_=(l1-l2)*m*ver; grof=np.clip(l2*m*ver,-7.9,7.9)
print('grof mm',np.round(np.percentile(grof,[1,50,99]),1),'fijn',np.round(np.percentile(fijn_,[1,50,99]),1))
# --- onderhuids vet: ijkplekken (mm), harmonisch over de huid verdeeld
el,sh,po=A_el,A_sh,A_po=[np.array(v) for v in((.209,1.12,-.01),(.160,1.395,-.001),(.25,.884,.036))]
PL={ # plek: (x,y,z), (nx,ny,nz) globale kijkrichting, man, vrouw
 'borst':((.115,1.315,.10),(0,0,1),7,9),'borstbeen':((0,1.30,.10),(0,0,1),3.5,4),'sleutelbeen':((.09,1.42,.06),(0,.6,.8),3,3.5),'oksellijn':((.15,1.22,.0),(1,0,0),8,8),'bovenbuik':((.045,1.13,.10),(0,0,1),12,11),
 'navel':((.045,1.02,.09),(0,0,1),17,17),'onderbuik':((.045,.95,.09),(0,0,1),18,21),'bekkenkam':((.12,1.02,.05),(.8,0,.6),13,12),'flank':((.125,1.03,-.04),(.8,0,-.6),14,14),'onderrug':((.045,1.05,-.11),(0,0,-1),10,12),'wervel':((0,1.12,-.10),(0,0,-1),4,5),
 'onderschouderblad':((.085,1.20,-.12),(0,0,-1),8.5,9),'bovenrug':((.07,1.36,-.13),(0,0,-1),7,7),'nek':((.0,1.49,-.08),(0,0,-1),6,6),'hals':((.045,1.49,.02),(.7,0,.7),3,3.5),
 'schouder':((.19,1.38,.0),(1,.2,0),4,6),'triceps':(tuple((sh+el)/2+[0,0,-.05]),(0,0,-1),7,12),'biceps':(tuple((sh+el)/2+[0,0,.05]),(0,0,1),3,6),'elleboog':(tuple(el+[0,0,-.03]),(0,0,-1),2,3),'onderarm':(tuple(el*.6+po*.4+[.02,0,.03]),(.5,0,.8),2.6,4),'onderarmbuiten':(tuple(el*.6+po*.4+[.02,0,-.03]),(.5,0,-.8),2.8,4.2),'pols':(tuple(po+[0,0,.02]),(0,0,1),1.5,2),
 'bil':((.085,.87,-.13),(0,0,-1),18,28),'bilonder':((.085,.80,-.11),(0,-.3,-1),16,27),'heup':((.17,.88,-.01),(1,0,0),11,23),'dijvoor':((.10,.68,.08),(0,0,1),8,16),'dijbinnen':((.03,.74,.0),(-1,0,0),11,20),'dijachter':((.09,.66,-.09),(0,0,-1),9,17),'dijbuiten':((.16,.66,-.0),(1,0,0),8,16),'dijlaag':((.09,.53,.06),(0,0,1),5,10),
 'knieschijf':((.08,.475,.06),(0,0,1),2.5,4),'kniebinnen':((.03,.47,.0),(-1,0,0),5,9),'knieholte':((.08,.46,-.05),(0,0,-1),5,7),'kuitbinnen':((.03,.34,-.03),(-.8,0,-.5),5.5,10),'kuitbuiten':((.12,.33,-.03),(.9,0,-.4),4.5,8),'scheen':((.075,.28,.04),(0,0,1),2,3),'enkel':((.075,.10,.02),(0,0,1),1.8,2.5),
 'schedel':((0,1.70,.0),(0,1,0),2.5,2.5),'wang':((.045,1.565,.10),(.6,0,.8),6,7.5),'kin':((.0,1.50,.075),(0,-.6,.8),6,5.5),'voorhoofd':((.0,1.66,.12),(0,0,1),2,2)}
from scipy.spatial import cKDTree
vast=np.zeros(n,bool); w=np.zeros((n,2)); kaart={}
for k,(p,r,a,b) in PL.items():
    for sg in((1,-1) if abs(p[0])>.001 else (1,)):
        q=np.array(p)*[sg,1,1]; r_=np.array(r,float)*[sg,1,1]; r_/=np.linalg.norm(r_); ds=np.linalg.norm(P-q,axis=1)+np.where(N@r_>.45,0,9); i=int(ds.argmin()); 
        if ds[i]>.09: print('ver weg',k,round(ds[i],3))
        kaart[k+('' if sg==1 else '_r')]=i; nb_=np.linalg.norm(P-P[i],axis=1)<.012; nb_&=N@N[i]>.3; vast|=nb_; w[nb_]=(a,b)
vast|=ving>.6; w[ving>.6]=(1.2,1.6); vv=(voet>.6)&(y<.06); vast|=vv; w[vv]=(2.5,3)
# grof net eerst oplossen (basisnet NB), dan fijn
At=G_; from scipy.sparse.linalg import cg,LinearOperator
L_=sp.eye(n)-G_; vr=~vast; Lff=L_[vr][:,vr]; Lfv=L_[vr][:,vast]; import scipy.sparse.linalg as sla
vet=w.copy(); lu=sla.splu(Lff.tocsc()); 
for k in(0,1): vet[vr,k]=lu.solve(-(Lfv@w[vast,k]))
vet=glad(vet,60)
opp=np.linalg.norm(np.cross(P[T2[:,1]]-P[T2[:,0]],P[T2[:,2]]-P[T2[:,0]]),axis=1)/2; vg=[(opp*vet[T2,k].mean(1)).sum()/opp.sum() for k in(0,1)]; print('oppervlak',opp.sum().round(3),'gemiddeld vet mm',np.round(vg,2))
np.savez('relief.npz',fijn=fijn_,grof=grof,vet=vet,m=m,opp=opp.sum(),vg=vg); json.dump(kaart,open('plekken.json','w'))
import matplotlib.cm as cm
kl=lambda v: cm.inferno(np.clip(v/28,0,1))[:,:3]
Q1=P+N*((grof+fijn_)*.001)[:,None]; g=[beeld(Q1,T2,k,mid=(0,.86,0),maat=1.8,H=900,W=560) for k in ((0,0,1),(0,0,-1))]+[beeld(P,T2,k,mid=(0,.86,0),maat=1.8,H=900,W=560,kleur=kl(vet[:,s])) for s in(0,1) for k in((0,0,1),(0,0,-1))]; cv2.imwrite('/tmp/v.png',cv2.resize(np.hstack(g),None,fx=.75,fy=.75,interpolation=cv2.INTER_AREA))
