import sys,math; sys.path.insert(0,'.'); from sdf import *
A='/home/claude/app/'
P=lambda x,y,z,a,b,r=.8,k=0:[x,y,z,a,b,r,k]
# crank: brede rechterarm met schouder, vier dunne spinarmen (ongelijk verdeeld), linkerarm
L=.1725; pol=lambda r,g:(r*math.cos(math.radians(g)),r*math.sin(math.radians(g)))
def arm(s): # s=1 rechts
    z=lambda q:s*q
    return [P(0,0,z(.0585),.0195,.0085,.75),P(s*.030,0,z(.0595),.0172,.0080,.7),P(s*.085,0,z(.0625),.0142,.0068,.7),P(s*.145,0,z(.0660),.0128,.0062,.75),P(s*L,0,z(.0672),.0135,.0062,.9)]
tub=[(arm(1),0)]; bout=[]
for g in (38,142,218,322):
    a,b,c=pol(.012,g),pol(.034,g),pol(.0560,g); tub.append(([P(*a,.0560,.0125,.0065,.7),P(*b,.0540,.0088,.0048,.7),P(*c,.0528,.0072,.0036,.9)],.010))
r=maak(tub,[(0,0,.0190,.045,.0668,0,.004),(0,0,.0110,.0650,.09,1,.0008),(L,0,.0125,.0600,.0742,0,.003),(L,0,.0048,.0725,.09,1,.0006)],v=.0010,doel=9000,spiegel=False)
l=maak([(arm(-1),0)],[(0,0,.0165,-.0668,-.0430,0,.003),(0,0,.0105,-.09,-.0655,1,.0008),(-L,0,.0125,-.0742,-.0600,0,.003),(-L,0,.0048,-.09,-.0725,1,.0006),(-.030,0,.0016,-.09,-.03,1,.0004)],v=.0010,doel=5000,spiegel=False)
V=np.concatenate([r[0],l[0]]); F=np.concatenate([r[1],l[1]+len(r[0])]); N=np.concatenate([r[2],l[2]])
pak(A+'assets/onderdelen.txt',dict(crank=(V,F,N)),{}); print(len(V),len(F))
import sys; sys.path.insert(0,'/home/claude/build/atlas'); from ras import beeld; import cv2
cv2.imwrite('/tmp/v.png',np.hstack([beeld(V,F,d,maat=.36,H=520,W=760,N=N) for d in [(0,0,1),(.3,.5,.8)]]))
