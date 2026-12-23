import numpy as np, json, base64, sys; sys.path.insert(0,'/home/claude/build/atlas'); from ras import *; from scipy.interpolate import PchipInterpolator
d=json.load(open('kop.json')); m=json.load(open('/home/claude/app/assets/lichaam.json')); nu=m['nu']; b=b''; ims=[]
for g,yb in (('m',[.106,.107,.098,.076,.055,.018,.012,.030,.050,.050,.022,-.004,-.022,-.026]),('v',[.102,.103,.095,.070,.048,.028,.022,.034,.047,.047,.020,-.006,-.022,-.026])):
    P=np.array(d[g]['P']);T=np.array(d[g]['T']);I=np.array(d[g]['I']); s=d[g]['max'][1]/.1464; Q=P/s; fi=np.degrees(np.arctan2(np.abs(Q[:,2]),Q[:,0]-.004)); y=PchipInterpolator([0,20,38,52,62,72,79,85,90,112,120,135,160,180],yb)(fi)
    r=np.hypot(Q[:,0]-.004,Q[:,2]); v=np.clip((Q[:,1]-y)/.014+.15,0,1); v=v*v*(3-2*v); v[(np.abs(Q[:,2])>.0785)&(Q[:,1]<.050)]=0; v[(Q[:,1]<.045)&(r<.055)&(Q[:,1]>-.01)&(Q[:,0]>-.05)]=0
    o=np.zeros(nu); o[I]=v; b+=np.round(o*255).astype(np.uint8).tobytes(); ims+=[beeld(P,T,k,maat=.36,H=380,W=340,mid=(0,.05,0),kleur=np.outer(1-v*.85,[.8,.6,.5])) for k in((1,.1,0),(0,0,1),(-1,.2,-.3))]
open('/home/claude/app/assets/haardicht.bin.txt','w').write(base64.b64encode(b).decode()); cv2.imwrite('/tmp/v.png',np.hstack(ims)); print(len(b))
