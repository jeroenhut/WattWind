from mh import *; sys.path.insert(0,'/home/claude/build/atlas'); from laad import ecorche; from ras import *
from scipy.spatial import cKDTree; import scipy.sparse.linalg as sla
z=np.load('huid4.npz'); SP=z['P']+[0,0,.0207]; SF=z['F']; SN=normalen(SP,SF); E={e['naam']:e for e in ecorche()}
lm=Lijf('male'); x=np.zeros(len(lm.n)); x[0]=.2; P0=lm.vorm(x); y0=P0[:NB,1].min(); s=1.7195/np.ptp(P0[:NB,1]); P0=(P0-[0,y0,0])*s
J=JM@P0; j=lambda b,e=0: J[bi[b]*2+e]; B=P0[:NB]
Fq=[f for f in F]; TR=np.array([[f[0],f[k],f[k+1]] for f in F for k in range(1,len(f)-1)])
V_=lambda n: E[n]['P']
def eind(P,as_,lo,f):  # zwaartepunt van een uiteinde
    t=P@as_; r=np.ptp(t); m=t<t.min()+f*r if lo else t>t.max()-f*r; return P[m].mean(0)
yy=np.array([0,1.,0]); A={}
hum=V_('Left humerus'); fem=V_('Left femur'); rad=V_('Left radius'); ul=V_('Left ulna')
A['sch']=eind(hum,yy,0,.13)+[-.004,0,0]; A['elb']=eind(hum,yy,1,.07); A['pol']=(eind(rad,yy,1,.05)+eind(ul,yy,1,.05))/2+[0,-.006,0]
ft=fem[fem[:,1]>fem[:,1].max()-.07]; A['heup']=ft[ft[:,0]<ft[:,0].min()+.035].mean(0)+[.006,0,0]; A['knie']=eind(fem,yy,1,.06); A['enk']=V_('Left talus').mean(0)
mc=[V_(f'Left {n} metacarpal bone') for n in ('second','third','fifth')]; A['mc2'],A['mc3'],A['mc5']=[eind(m,yy,1,.15) for m in mc]
mt=V_('Left second metatarsal bone'); A['mt']=mt[mt[:,2]>mt[:,2].max()-.01].mean(0)
print(np.round(A['heup'],3))
def frame(d,h):
    d=d/np.linalg.norm(d); h=h-d*(h@d); h/=np.linalg.norm(h); return np.stack([d,h,np.cross(d,h)],1)
# per bot: affiene afbeelding MH -> atlas (links; rechts = spiegel)
def aff(a,b,h,a2,b2,h2,dw=1.):
    Q=frame(b-a,h); R=frame(b2-a2,h2); k=np.linalg.norm(b2-a2)/np.linalg.norm(b-a); return R@np.diag([k,dw,dw])@Q.T,a,a2
L={}
sx=lambda n,e=0: j(n+'.L',e)
sh,el,wr,hi,kn,an=sx('upperarm01'),sx('lowerarm01'),sx('wrist'),sx('upperleg01'),sx('lowerleg01'),sx('foot')
f3=sx('finger3-1'); f2=sx('finger2-1'); f5=sx('finger5-1'); 
kn_h=np.array([0,0,1.])
# elleboog-as: uit epicondylen (atlas) en uit de buiging (MH)
epi=hum[hum[:,1]<hum[:,1].min()+.03]; ax=epi[epi[:,0].argmax()]-epi[epi[:,0].argmin()]
el_voor=np.cross(sh-el,ax); el_voor*=np.sign(el_voor[2]) if abs(el_voor[2])>1e-4 else 1
bu=(wr-el)/np.linalg.norm(wr-el)-(el-sh)/np.linalg.norm(el-sh); print('MH elleboogbuiging',np.round(bu,3),'atlas voorkant',np.round(el_voor/np.linalg.norm(el_voor),3))
L['boven']=aff(sh,el,bu,A['sch'],A['elb'],A['pol']-A['elb']+0*bu if False else el_voor)
hs=np.cross(f3-wr,f2-f5); hs2=np.cross(A['mc3']-A['pol'],A['mc2']-A['mc5'])
L['onder0']=aff(el,wr,bu,A['elb'],A['pol'],el_voor); L['onder1']=aff(el,wr,hs,A['elb'],A['pol'],hs2)
L['hand']=aff(wr,f3,hs,A['pol'],A['mc3'],hs2)
L['dij']=aff(hi,kn,kn_h,A['heup'],A['knie'],kn_h); L['scheen']=aff(kn,an,kn_h,A['knie'],A['enk'],kn_h)
fa=sx('foot'); L['voet']=aff(fa,sx('foot',1),yy,A['enk'],A['mt'],yy)
tm=np.array([0,hi[1],hi[2]]); ta=np.array([0,A['heup'][1],A['heup'][2]]); 
def M(P,key):
    R,a,b=L[key]; return (P-a)@R.T+b
# romp: verticaal schalen tussen heup, schouder en kruin; diepte verschuiven
def romp(P):
    ys=[hi[1]-.25,hi[1],sh[1],P0[:NB,1].max()]; yt=[A['heup'][1]-.25,A['heup'][1],A['sch'][1],1.7195]
    Q=P.copy(); Q[:,1]=np.interp(P[:,1],ys,yt); Q[:,0]*=np.interp(P[:,1],[hi[1],sh[1]],[A['heup'][0]/hi[0],A['sch'][0]/sh[0]]); 
    Q[:,2]+=np.interp(P[:,1],[hi[1],sh[1]],[A['heup'][2]-hi[2],A['sch'][2]-sh[2]]); return Q
W=WM[:NB]; R=np.zeros((NB,3)); 
for sg,sd in ((1,'L'),(-1,'R')):
    m=B[:,0]*sg>=0; Q=B[m]*[sg,1,1]; w=W[m]; g=lambda r:w[:,[i for i,b in enumerate(bones) if re.match(r,b) and b.endswith('.'+sd)]].sum(1)
    t=np.clip(((Q-el)@(wr-el))/((wr-el)@(wr-el)),0,1)[:,None]; on=M(Q,'onder0')*(1-t)+M(Q,'onder1')*t
    # draaiing tussen beide uitersten niet door het midden laten zakken: straal herstellen
    d2=(A['pol']-A['elb'])/np.linalg.norm(A['pol']-A['elb']); c=A['elb']+((on-A['elb'])@d2)[:,None]*d2; r0=np.linalg.norm(M(Q,'onder0')-(A['elb']+((M(Q,'onder0')-A['elb'])@d2)[:,None]*d2),axis=1); r1=np.linalg.norm(on-c,axis=1); on=c+(on-c)*(r0/np.maximum(r1,1e-6))[:,None]
    ws={'boven':g('upperarm'),'on':g('lowerarm'),'hand':g('(wrist|finger)'),'dij':g('upperleg'),'scheen':g('lowerleg'),'voet':g('foot')}; rest=1-sum(ws.values())
    q=romp(Q)*rest[:,None]
    for k,v in ws.items(): q+=(on if k=='on' else M(Q,k))*v[:,None]
    R[m]=q*[sg,1,1]
# --- niet-starre aanpassing op de atlashuid
hand=W[:,[i for i,b in enumerate(bones) if re.match('(wrist|finger)',b)]].sum(1)>.5; kop=W[:,[bi['head']]].sum(1)>.6
nab=B[:, :]; 
EL=np.array(list(ef)); m=len(EL); D=sp.csr_matrix((np.r_[np.ones(m),-np.ones(m)],(np.r_[np.arange(m),np.arange(m)],np.r_[EL[:,0],EL[:,1]])),shape=(m,NB)); el0=np.linalg.norm(R[EL[:,0]]-R[EL[:,1]],axis=1)
gebruikt=np.unique(EL); Dw=sp.diags(np.sqrt(.012/np.maximum(el0,.002)))@D
tree=cKDTree(np.c_[SP,SN*.05]); LL=Dw.T@Dw; Lp=sp.eye(NB)-Ln; L2=Lp.T@Lp
S0=R.copy(); U_=np.zeros((NB,3)); 
buiten=np.ones(NB); buiten[hand]=.02; buiten[kop]=.35
# binnenkant mond/ogen/neus niet aantrekken
for it,(lam,mu,dm) in enumerate([(60,30,.10)]*4+[(20,12,.07)]*5+[(6,5,.05)]*6+[(2,2,.04)]*6+[(.8,1.0,.03)]*6):
    Y=S0+U_; N=normalen(Y,TR); d,i=tree.query(np.c_[Y,N*.05],k=1); c=SP[i]; n=SN[i]; dv=c-Y; ok=(np.einsum('ij,ij->i',N,n)>.6)&(np.linalg.norm(dv,axis=1)<dm)
    w=buiten*ok; # punt-op-vlak + zwakke punt-op-punt
    e=np.einsum('ij,ij->i',dv,n); doel=Y+n*e[:,None]*.95+dv*.05
    H=sp.diags(w+1e-6)+lam*LL*.02+mu*L2*.05; T=(w+1e-6)[:,None]*(doel-S0); lu=sla.splu(H.tocsc()); U_=np.stack([lu.solve(T[:,k]) for k in range(3)],1)
Y=S0+U_; N=normalen(Y,TR); d,i=tree.query(np.c_[Y,N*.05]); e=np.abs(np.einsum('ij,ij->i',SP[i]-Y,SN[i])); mk=buiten==1; print('restfout mm: gem %.2f p95 %.2f'%(e[mk].mean()*1000,np.percentile(e[mk],95)*1000))
np.savez('reg.npz',Y=Y,S0=S0,B=B,TR=TR,s=s)
nv=lambda n: None
a=np.hstack([beeld(q,f,k,mid=(0,.86,0),maat=1.8,H=800,W=520) for q,f in ((S0,TR),(Y,TR),(SP,SF)) for k in ((0,0,1),(0,0,-1))]); cv2.imwrite('/tmp/v.png',a)
