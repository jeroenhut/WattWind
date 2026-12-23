# huidkleur op volle resolutie, gezichts- en handdetail uit de foto, porienpatroon, tricotpatroon en plooien
import numpy as np, cv2, re, os, json, base64; T='/home/claude/mh/tex/'; U='/home/claude/app/assets/'; R=2048
z=np.load('bak.npz'); mk=z['mk']; Pt=np.zeros((R,R,3),np.float32); Pt[mk]=z['Pt']; X,Y,Z=Pt[...,0],Pt[...,1],Pt[...,2]
rng=np.random.default_rng(3)
def ruis(s,sd,n=R):
    r=np.random.default_rng(sd).normal(size=(max(4,int(n/s)),)*2).astype(np.float32); return cv2.resize(r,(n,n),interpolation=cv2.INTER_CUBIC)
det=np.zeros((R,R),np.float32); src=open('/home/claude/build/lijf/tex.py').read()
kop=mk&(Y>1.45); handv=mk&(np.abs(X)>.225)&(Y<.90); voet=mk&(Y<.10)
sm=lambda m,s: cv2.GaussianBlur(m.astype(np.float32),(0,0),s)
for g in ('male','female'):
    a=cv2.imread(T+f'young_lightskinned_{g}_diffuse.png'); h=R
    def zacht(x,y,r,s):
        x,y,r=int(x*h),int(y*h),int(r*h); y0,y1,x0,x1=max(0,y-3*r),y+3*r,max(0,x-3*r),x+3*r; d=a[y0:y1,x0:x1]; f=cv2.GaussianBlur(cv2.medianBlur(d,239),(0,0),r*.4); yy,xx=np.mgrid[y0:y1,x0:x1]; m=np.clip(1.6-np.hypot(xx-x,yy-y)/r,0,1)[...,None]; a[y0:y1,x0:x1]=(d*(1-m)+f*m).astype(np.uint8)
    m=re.search(r"zacht\(kr|for x,y,r,s in|zacht\(\.",src)
    # kruis en (bij de vrouw) borsten egaal maken
    glad=cv2.GaussianBlur(cv2.medianBlur(a,101),(0,0),18); w=sm(mk&(np.abs(X)<.055)&(Y>.80)&(Y<.93)&(Z>.0),14)[...,None]; a=(a*(1-w)+glad*w).astype(np.uint8)
    if g=='female':
        for x in ((925-700)/700,(1007-700)/700): zacht(x,208/700,.022,2.2)
    f=a.astype(np.float32); L=cv2.cvtColor(a,cv2.COLOR_BGR2GRAY).astype(np.float32)
    hp=cv2.GaussianBlur(L,(0,0),1.0)-cv2.GaussianBlur(L,(0,0),7); det+=.5*np.clip(hp,-22,14)
    # doorbloeding en pigment: rood op ellebogen, knieen, wangen en neus, vlekkerig; enkele moedervlekken en sproeten
    vl=ruis(90,1)*.5+ruis(38,2)*.35+ruis(14,5)*.25; f[...,2]+=vl*2.6; f[...,1]-=vl*1.2; f[...,0]-=vl*1.6; pg=ruis(200,9)*.6+ruis(5,11)*.35; f*=(1+pg*.012)[...,None]
    kn=np.exp(-(((np.abs(X)-.08)/.045)**2+((Y-.475)/.05)**2+((Z-.05)/.05)**2)); eb=np.exp(-(((np.abs(X)-.21)/.04)**2+((Y-1.12)/.04)**2+((Z+.04)/.04)**2)); wang=np.exp(-(((np.abs(X)-.045)/.022)**2+((Y-1.575)/.02)**2+((Z-.10)/.05)**2)); neus=np.exp(-((X/.014)**2+((Y-1.585)/.014)**2+((Z-.155)/.03)**2))
    f[...,1]+=kn*mk*7; f[...,0]+=kn*mk*6; f[...,2]-=kn*mk*3; ro=(kn*.0+eb*.6+wang*.75+neus*.8)*mk; f[...,2]+=ro*7; f[...,1]-=ro*9; f[...,0]-=ro*8
    ys,xs=np.where(mk&~kop); k=rng.choice(len(ys),34)
    for i in k: r_=rng.uniform(.8,1.9); cv2.circle(f,(int(xs[i]*8),int(ys[i]*8)),int(r_*8),tuple(float(v)*rng.uniform(.55,.8) for v in f[ys[i],xs[i]]),-1,cv2.LINE_AA,3)
    if g=='male': # stoppels
        baard=np.clip(1.25*np.exp(-(((Y-1.535)/.042)**4))*(Z>.035)*np.clip((.165-Z)*40+.4,.0,1),0,1)*kop; neusw=np.exp(-(((np.abs(X)-.012)/.03)**4+((Y-1.572)/.011)**4))*(Z>.09)*kop; b=sm(np.maximum(baard,neusw*.9),9); lip=cv2.GaussianBlur(((a[...,2].astype(int)-a[...,1])>78).astype(np.float32),(0,0),4)*kop; b*=1-np.clip(lip*2,0,1)
        st=(rng.random((R,R))>.90).astype(np.float32); st=cv2.GaussianBlur(st,(0,0),.75)*2.2; q=(b*(.075+.17*st))[...,None]; f=f*(1-q)+np.array([58,62,70],np.float32)*q
    # wenkbrauwen: losse haren op de huid getekend, langs de wenkbrauwboog
    hk=json.load(open('/home/claude/build/helm/kop.json'))['m' if g=='male' else 'v']; lm_=json.load(open('/home/claude/app/assets/lichaam.json')); bb=base64.b64decode(open('/home/claude/app/assets/lichaam.bin.txt').read()); vn=np.frombuffer(bb,'<u2',lm_['van'][1],lm_['van'][0]); uvb=np.frombuffer(bb,'<u2',lm_['uv'][1],lm_['uv'][0]).reshape(-1,2)/65535
    hp=np.array(hk['P']); nr={v:i for i,v in enumerate(hk['I'])}; so=np.array([i for i,v in enumerate(vn) if v in nr]); q=hp[[nr[vn[i]] for i in so]]; uvq=uvb[so]*[R,-R]+[0,R]; oy=hk['oog'][0][1]; man=g=='male'; rg_=np.random.default_rng(5)
    dk=np.zeros((R*2,R*2),np.float32); from scipy.interpolate import RBFInterpolator
    for sg in(1,-1):
        mm_=(q[:,2]*sg>.002)&(q[:,2]*sg<.068)&(q[:,1]>oy+.006)&(q[:,1]<oy+.045)&(q[:,0]>.05); kk=np.where(mm_)[0]; kk=np.array([i for i in kk if not((np.hypot(q[kk,2]-q[i,2],q[kk,1]-q[i,1])<.004)&(q[kk,0]>q[i,0]+.0025)).any()]); mm_=kk; ip=RBFInterpolator(np.c_[q[mm_,2],q[mm_,1]]*100,uvq[mm_],neighbors=18,smoothing=.05,kernel='linear')
        n_=950 if man else 620; t=rg_.beta(1.05,1.15,n_); zb_=.0125+.044*t; mid=oy+.0160+.0065*np.sin(np.clip(t/.72,0,1.2)*np.pi*.5)-.0075*np.clip((t-.66)/.34,0,1)**1.4; dik=(.0034 if man else .0021)*np.clip(1.15-t*.95,.16,1)*np.clip(t/.06+.35,0,1); yb_=mid+rg_.normal(size=n_)*dik*.55; hoek=np.interp(t,[0,.15,.5,1],[1.25,.85,.35,-.25])+rg_.normal(size=n_)*.22; L_=(.0062 if man else .0050)*rg_.uniform(.6,1.1,n_)
        a_=ip(np.c_[zb_*sg,yb_]*100); b_=ip(np.c_[(zb_+np.cos(hoek)*L_)*sg,yb_+np.sin(hoek)*L_]*100)
        for u_,v_ in zip(a_*2,b_*2): cv2.line(dk,(int(u_[0]*16),int(u_[1]*16)),(int(v_[0]*16),int(v_[1]*16)),float(rg_.uniform(.5,1.)),1,cv2.LINE_AA,4)
    dk=cv2.resize(dk,(R,R),interpolation=cv2.INTER_AREA); dk=np.clip(dk*1.15+cv2.GaussianBlur(dk,(0,0),2.5)*.40,0,.80)[...,None]; f=f*(1-dk)+np.array([34,48,66],np.float32)*dk
    f=cv2.GaussianBlur(f,(0,0),.35); f=np.where(mk[...,None],f,cv2.GaussianBlur(f,(0,0),6))
    # buiten de kaart de randkleur uitsmeren
    m=mk.astype(np.float32); o=f*m[...,None]; mm=m.copy()
    for _ in range(12):
        A=cv2.blur(o,(3,3)); s=cv2.blur(mm,(3,3)); nw=(mm<.5)&(s>0); o[nw]=A[nw]/s[nw][:,None]; mm[nw]=1
    gem=f[mk].mean(0); o[mm<.5]=gem
    cv2.imwrite(U+f'huid_{g}.webp',np.clip(o,0,255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,88])
# foto-detail als relief op gezicht, handen en voeten
w=sm(kop&(Z>-.02),12)*1.0+sm(handv,8)*.8+sm(voet,8)*.6; w*=1-sm(kop&(Y>1.665),10); dh=det*w*.030; dh*=mk
gx=cv2.Sobel(dh,cv2.CV_32F,1,0,ksize=3)/8; gy=cv2.Sobel(dh,cv2.CV_32F,0,1,ksize=3)/8; rel=cv2.imread('relief.png').astype(np.float32); rel[...,2]+=gx/.8*127.5; rel[...,1]+=gy/.8*127.5
from PIL import Image; Image.fromarray(np.clip(np.round(rel),0,255).astype(np.uint8)[...,::-1]).save(U+'relief.webp',lossless=True,quality=80,method=5,exact=True)
# --- porien: tegelbaar microrelief (voronoi-groeven + porien), 512
n=512
def tegel(f): return np.pad(f,64,mode='wrap')
yy,xx=np.mgrid[0:n,0:n].astype(np.float32); pts=rng.random((3400,2))*n; from scipy.spatial import cKDTree
tl=np.concatenate([pts+[i*n,j*n] for i in(-1,0,1) for j in(-1,0,1)]); wx=cv2.GaussianBlur(tegel(rng.normal(size=(n,n)).astype(np.float32)),(0,0),9)[64:-64,64:-64]*70; wy=cv2.GaussianBlur(tegel(rng.normal(size=(n,n)).astype(np.float32)),(0,0),9)[64:-64,64:-64]*70
d,_=cKDTree(tl).query(np.stack([(xx+wx).ravel(),(yy+wy).ravel()],1),k=2); d=d.reshape(n,n,2); groef=np.clip((d[...,1]-d[...,0])/2.6,0,1)**.7; bol=1-d[...,0]/8
po=rng.random((900,2))*n; tp=np.concatenate([po+[i*n,j*n] for i in(-1,0,1) for j in(-1,0,1)]); dp,_=cKDTree(tp).query(np.stack([xx.ravel(),yy.ravel()],1)); porie=np.exp(-(dp.reshape(n,n)/2.1)**2)
grof=cv2.GaussianBlur(tegel(rng.normal(size=(n,n)).astype(np.float32)),(0,0),6)[64:-64,64:-64]*9
hh=groef*.8+bol*.35-porie*1.3+grof*.5; hh=cv2.GaussianBlur(tegel(hh.astype(np.float32)),(0,0),.8)[64:-64,64:-64]; hw=np.pad(hh,1,mode='wrap'); gx=(hw[1:-1,2:]-hw[1:-1,:-2])/2; gy=(hw[2:,1:-1]-hw[:-2,1:-1])/2; s=np.percentile(np.abs(np.r_[gx.ravel(),gy.ravel()]),99.5); hc=(hh-hh.min())/np.ptp(hh)
Image.fromarray(np.dstack([np.clip(127.5+gx/s*127.5,0,255),np.clip(127.5+gy/s*127.5,0,255),hc*255]).astype(np.uint8)).save(U+'porie.webp',quality=92,method=6)
# --- tricot: gebreide lussen, tegelbaar 256
n=256; yy,xx=np.mgrid[0:n,0:n]/n*2*np.pi; k=24; h=np.abs(np.sin(k*xx/2+.9*np.sin(k*yy)))**.6+.35*np.cos(k*yy*2+k*xx); h=h.astype(np.float32); hw=np.pad(h,1,mode='wrap'); gx=(hw[1:-1,2:]-hw[1:-1,:-2])/2; gy=(hw[2:,1:-1]-hw[:-2,1:-1])/2; s=np.abs(np.r_[gx,gy]).max(); Image.fromarray(np.dstack([127.5+gx/s*127,127.5+gy/s*127,(h-h.min())/np.ptp(h)*255]).astype(np.uint8)).save(U+'tricot.webp',quality=90)
# --- plooien in de kleding (mm), 1024: buik, liezen, oksels, onderrug
n=R; pl=np.zeros((R,R),np.float32); A=lambda c,s:np.exp(-((((np.abs(X) if c[0] else X)-c[0])/s[0])**2+((Y-c[1])/s[1])**2+((Z-c[2])/s[2])**2))
def richel(v,fr,sd,kr):  # golven langs veld v met wisselende fase
    r=np.random.default_rng(sd); f=0
    for i in range(3): kv=r.normal(size=3)*[1,.5,1]; f=f+np.sin((X*kv[0]+Y*kv[1]+Z*kv[2])*34*(i+1)*.6+r.uniform(0,6))/(i+1)
    s=np.sin(v*fr*2*np.pi+f*kr); return np.sign(s)*np.abs(s)**.7*(.55+.45*np.sin(f*2.1+1))
pl+=A((0,1.06,.10),(.13,.075,.09))*richel(Y,30,1,1.5)*1.3+A((0,.965,.08),(.14,.04,.08))*richel(Y+.25*np.abs(X),36,2,1.2)*1.2
pl+=A((.085,.875,.07),(.05,.05,.07))*richel(Y-.75*np.abs(X),34,3,.9)*1.7+A((.145,1.31,.03),(.035,.06,.07))*richel(np.abs(X)*1.0+.5*Y,40,4,1.1)*1.4
pl+=A((.0,1.09,-.09),(.12,.07,.06))*richel(Y,24,5,1.3)*.7+A((.11,.72,.0),(.08,.05,.12))*richel(Y+.1*Z,30,6,1.2)*.45+A((.19,1.30,.0),(.03,.05,.06))*richel(Y,40,7,1.2)*.8
pl*=mk; pl=cv2.GaussianBlur(pl,(0,0),2.2); gx=cv2.Sobel(pl,cv2.CV_32F,1,0,ksize=3)/8; gy=cv2.Sobel(pl,cv2.CV_32F,0,1,ksize=3)/8; print('plooi helling p99.8',np.percentile(np.abs(gx),99.8)); im=np.dstack([np.clip(127.5+gx/.4*127.5,0,255),np.clip(127.5+gy/.4*127.5,0,255),np.clip(127.5+pl*50,0,255)]).astype(np.uint8); Image.fromarray(cv2.resize(im,(1024,1024),interpolation=cv2.INTER_AREA)).save(U+'plooi.webp',quality=90,method=6)
print({f:os.path.getsize(U+f)//1000 for f in('huid_male.webp','huid_female.webp','relief.webp','porie.webp','tricot.webp','plooi.webp')})
a=cv2.imread(U+'huid_male.webp'); cv2.imwrite('/tmp/v.png',np.hstack([a[700:1500,1500:2048],cv2.resize(cv2.imread(U+'porie.webp'),(400,400))[:400].repeat(2,0)[:800],cv2.resize(cv2.imread(U+'plooi.webp'),(800,800))]))
