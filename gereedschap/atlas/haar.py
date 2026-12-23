# dichtheid van het hoofdhaar per punt, uit de huidfoto (stoppels) en de haargrens
from fijn import *; import base64
def dicht(g):
    a=cv2.imread(f'/home/claude/mh/tex/young_lightskinned_{g}_diffuse.png'); L=cv2.GaussianBlur(cv2.cvtColor(a,cv2.COLOR_BGR2GRAY).astype(np.float32),(0,0),9); uvx=np.array(uv); px=np.clip((uvx[:,0]*2048).astype(int),0,2047); py=np.clip(((1-uvx[:,1])*2048).astype(int),0,2047); v=L[py,px]; l=np.zeros(nu); c=np.zeros(nu); np.add.at(l,pi,v); np.add.at(c,pi,1); l/=np.maximum(c,1)
    r=np.load('reg.npz'); Pn=U@np.vstack([r['Y'],np.zeros((nV-NB,3))]); X,Y_,Z=np.abs(Pn[:,0]),Pn[:,1],Pn[:,2]; W_=(U@WM)[:,[bi['head'],bi['neck03'],bi['neck02']]].sum(1)
    k=(W_>.5)&(Y_>1.50); hoog=np.median(l[k&(Z>.07)&(Y_>1.60)&(Y_<1.66)]); laag=np.percentile(l[k&(Y_>1.66)],25); d_=np.clip((hoog-l)/(hoog-laag+1e-6)*1.35-.18,0,1)*k; print(g,'licht/donker',hoog,laag)
    oor=(X>.077)&(Y_<1.625)&(Y_>1.54); d_[oor]=0; d_[(Z>.045)&(Y_<1.662)]=0; d_[(Z>.012)&(Y_<1.585)]=0; d_[(Y_<1.535)]*=np.clip((Y_[Y_<1.535]-1.515)/.02,0,1); d_[Y_>1.672]=np.maximum(d_[Y_>1.672],np.clip((.115-Z[Y_>1.672])/.03,0,1))
    Gc=graaf(T0,nu)
    for _ in range(3): d_=.5*d_+.5*(Gc@d_)
    return np.clip(np.round(d_*255),0,255).astype(np.uint8),Pn
b=b''; ims=[]
for g in('male','female'):
    d_,Pn=dicht(g); b+=d_.tobytes(); ims+=[beeld(Pn,T0,k,maat=.36,H=420,W=380,mid=(0,1.60,.02),kleur=np.outer(1-d_/255*.8,[.8,.6,.5])) for k in((0,.1,1),(1,0,0),(-.3,.2,-1))]
open('/home/claude/app/assets/haardicht.bin.txt','w').write(base64.b64encode(b).decode()); cv2.imwrite('/tmp/v.png',np.hstack(ims))
