from body import *
import scipy.sparse as sp, struct
sk=json.load(open(R+'rigs/default.mhskel')); W=json.load(open(R+'rigs/default_weights.mhw'))['weights']
# --- bones reduce
keep=['root','spine05','spine04','spine03','spine02','spine01','neck01','neck02','neck03','head']
side=['pelvis','clavicle','shoulder01','upperarm01','upperarm02','lowerarm01','lowerarm02','wrist','upperleg01','upperleg02','lowerleg01','lowerleg02','foot']
fing=[f'finger{i}-{j}' for i in range(1,6) for j in range(1,4)]
bones=keep+[f'{b}.{s}' for s in 'LR' for b in side+fing]
par=sk['bones']
def up(n):
    while n not in bones:
        n=par[n]['parent']
        if n is None: return 'root'
    return n
bi={b:i for i,b in enumerate(bones)}
WM=np.zeros((len(V),len(bones)))
for n,l in W.items():
    j=bi[up(n)]
    for v,w in l: WM[v,j]+=w
s=WM.sum(1); print('unweighted', (s[:13380]==0).sum(), 'tights unweighted',(s[15328:18002]==0).sum())
# tights weights from nearest body vertices if missing
from scipy.spatial import cKDTree
t=cKDTree(V[:13380]); d,ix=t.query(V[15328:18002],k=6)
ww=1/(d+1e-3); 
TW=(WM[ix]*ww[...,None]).sum(1)/ww.sum(1)[:,None]
WM[15328:18002]=np.where(s[15328:18002,None]>0,WM[15328:18002],TW)
WM/=np.maximum(WM.sum(1,keepdims=True),1e-9)
parent=[-1 if b=='root' else bi[up(par[b]['parent'])] for b in bones]
def jidx(b,e): return sk['joints'][par[b][e]]
J=sp.lil_matrix((len(bones)*2,len(V)))
for i,b in enumerate(bones):
    for k,e in enumerate(['head','tail']):
        for v in jidx(b,e): J[i*2+k,v]+=1/len(jidx(b,e))
J=J.tocsr()
# --- catmull clark
def cc(faces,n0):
    vs=sorted({v for f in faces for v in f}); m={v:i for i,v in enumerate(vs)}
    F=[[m[v] for v in f] for f in faces]; n=len(vs); E={}; ef={}
    for fi,f in enumerate(F):
        for a,b in zip(f,f[1:]+f[:1]):
            k=(min(a,b),max(a,b)); ef.setdefault(k,[]).append(fi)
    ek={k:i for i,k in enumerate(ef)}; nF=len(F);nE=len(ek); N=n+nE+nF
    S=sp.lil_matrix((N,n)); FP=sp.lil_matrix((nF,n))
    for i,f in enumerate(F):
        for v in f: FP[i,v]+=1/len(f)
    FP=FP.tocsr()
    rows=[]
    EP=sp.lil_matrix((nE,n))
    for k,i in ek.items():
        fs=ef[k]
        if len(fs)==2: EP[i]=FP[fs[0]]*.25+FP[fs[1]]*.25; EP[i,k[0]]+=.25;EP[i,k[1]]+=.25
        else: EP[i,k[0]]+=.5;EP[i,k[1]]+=.5
    vf=[[] for _ in range(n)]; ve=[[] for _ in range(n)]
    for i,f in enumerate(F):
        for v in f: vf[v].append(i)
    for k in ek: ve[k[0]].append(k); ve[k[1]].append(k)
    VP=sp.lil_matrix((n,n))
    for v in range(n):
        b=[k for k in ve[v] if len(ef[k])==1]
        if b:
            VP[v,v]+=.75
            for k in b: VP[v,k[0] if k[1]==v else k[1]]+=.25/len(b)
        else:
            q=len(vf[v]); 
            r=sum((FP[i] for i in vf[v]),sp.csr_matrix((1,n)))/q/q
            VP[v]=r; 
            for k in ve[v]:
                VP[v,k[0]]+=1/q/q; VP[v,k[1]]+=1/q/q
            VP[v,v]+=(q-3)/q
    S=sp.vstack([VP.tocsr(),EP.tocsr(),FP]); Q=[]
    for i,f in enumerate(F):
        q=len(f)
        for j in range(q):
            a,b,c=f[j],f[(j+1)%q],f[j-1]
            Q.append([a,n+ek[(min(a,b),max(a,b))],n+nE+i,n+ek[(min(a,c),max(a,c))]])
    P=sp.csr_matrix((np.ones(n),(range(n),vs)),shape=(n,n0))
    return S@P,Q
Ssuit,Qs=cc(G['helper-tights'],len(V))
# head + hands from body
base=shape('male',0,.6,0)
wh=WM[:, [bi[b] for b in ['head','neck03','neck02','neck01']]].sum(1)+.6*WM[:,bi['spine01']]*(V[:,1]>5.55)
hand=WM[:, [bi[f'{b}.{s}'] for s in 'LR' for b in ['wrist']+fing]].sum(1)
hf=[f for f in G['body'] if all(wh[v]>.5 for v in f)]
gf=[f for f in G['body'] if all(hand[v]>.35 for v in f)]
# drop mouth interior: faces facing inside deep in head handled by helmet/skin; keep
def sel(fs):
    vs=sorted({v for f in fs for v in f}); m={v:i for i,v in enumerate(vs)}
    return sp.csr_matrix((np.ones(len(vs)),(range(len(vs)),vs)),shape=(len(vs),len(V))),[[m[v] for v in f] for f in fs]
Sh,Qh=sel(hf); Sg,Qg=sel(gf)
M=sp.vstack([Ssuit,Sh,Sg]).tocsr(); n1,n2,n3=Ssuit.shape[0],Sh.shape[0],Sg.shape[0]
part=np.r_[np.zeros(n1),np.ones(n2),np.full(n3,2)]
idx=[]
for q,o in [(Qs,0),(Qh,n1),(Qg,n1+n2)]:
    for f in q:
        idx+=[f[0]+o,f[1]+o,f[2]+o]
        if len(f)==4: idx+=[f[0]+o,f[2]+o,f[3]+o]
idx=np.array(idx,np.uint32)
print('verts',n1,n2,n3,'tris',len(idx)//3)
MW=M@WM; o=np.argsort(-MW,1)[:,:4]; w=np.take_along_axis(MW,o,1); w/=w.sum(1,keepdims=True)
w8=np.round(w*255).astype(int); w8[:,0]+=255-w8.sum(1)
# region coordinates in reference pose
def jp(P,b,e=0): return (J@P)[bi[b]*2+e]
ref=M@base
armT=np.zeros(len(ref)); legT=np.zeros(len(ref))
armW=MW[:,[bi[f'{b}.{s}'] for s in 'LR' for b in ['upperarm01','upperarm02','lowerarm01','lowerarm02','wrist']+fing]].sum(1)
for s,sg in [('L',1),('R',-1)]:
    m=(ref[:,0]*sg>0)
    a,b,c=jp(base,f'upperarm01.{s}'),jp(base,f'lowerarm01.{s}'),jp(base,f'wrist.{s}')
    d1=b-a;d2=c-b
    t1=((ref-a)@d1)/(d1@d1); t2=((ref-b)@d2)/(d2@d2)
    t=np.where(t1<1,t1,1+np.maximum(t2,0))
    armT[m]=t[m]
armT=np.where(armW>.35,armT,np.minimum(armT,.02)*0-0.2+0.2*armW/.35)
h,k,a=jp(base,'upperleg01.L'),jp(base,'lowerleg01.L'),jp(base,'foot.L')
y=ref[:,1]; legT=np.where(y>k[1],(h[1]-y)/(h[1]-k[1]),1+(k[1]-y)/(k[1]-a[1]))
reg=np.stack([armT,legT],1).astype(np.float32)
hj=jp(base,'head'); hm=slice(n1,n1+n2)
reg[hm,0]=(ref[hm,2]-hj[2]); reg[hm,1]=(ref[hm,1]-hj[1])
# shapes
conv=lambda P: np.stack([P[:,2],P[:,1],-P[:,0]],1)*0.1   # app axes, metres
out={'genders':{}}
blobs=[]; 
def add(name,a):
    b=a.tobytes(); 
    while len(b)%4: b+=b'\0'
    off=sum(len(x) for x in blobs); blobs.append(b); return [off,a.size]
Q=1/12000.
meta={'q':Q,'nv':int(len(ref)),'parts':[n1,n2,n3],'bones':bones,'parent':parent,'shapes':{},'joints':{}}
meta['index']=add('i',idx.astype(np.uint16) if len(ref)<65536 else idx); assert len(ref)<65536
meta['bi']=add('bi',o.astype(np.uint8)); meta['bw']=add('bw',w8.astype(np.uint8))
meta['reg']=add('reg',np.clip(np.round(reg*4000),-32767,32767).astype(np.int16))
body_vol={}
for g in ['male','female']:
    sh={k:shape(g,*a) for k,a in dict(base=(0,.6,0),wmin=(-1,.6,0),lean=(-1,-.7,0),wmax=(1,.6,0),hmin=(0,.6,-1),hmax=(0,.6,1)).items()}
    gy=sh['base'][:13380,1].min()
    meta['shapes'][g]={};meta['joints'][g]={}
    top={}
    for k,P in sh.items():
        A=conv(M@P); Jt=conv(J@P)
        if k=='base': A0,J0=A,Jt; D,DJ=A,Jt
        else: D,DJ=A-A0,Jt-J0
        assert abs(D).max()/Q<32767, (k,abs(D).max())
        meta['shapes'][g][k]=add(k,np.round(D/Q).astype(np.int16))
        meta['joints'][g][k]=[round(float(x),5) for x in DJ.flatten()]
        b=P[:13380]; top[k]=float((b[:,1].max()-b[:,1].min())*.1)
    B0=sh['base']; d={k:sh[k]-B0 for k in sh}
    def Pw(w):
        if w>=0: return B0+w*d['wmax']
        if w>=-1: return B0-w*d['wmin']
        return B0+d['wmin']+(-1-w)*(d['lean']-d['wmin'])
    tw=[-2,-1.5,-1,-.5,0,.5,1,1.5,2,2.5]; tv=[round(float(vol(Pw(w),G['body'])),2) for w in tw]
    th=[-.5,-.25,0,.25,.5]; Ph=[B0+(t*d['hmax'] if t>=0 else -t*d['hmin']) for t in th]
    meta['size']=meta.get('size',{}); meta['size'][g]=dict(H=top,w=tw,vw=tv,h=th,vh=[round(float(vol(P,G['body'])),2) for P in Ph],Hh=[round(float(P[:13380,1].max()-P[:13380,1].min())*.1,4) for P in Ph]); print(g,meta['size'][g])
open('/home/claude/app/assets/rider.bin','wb').write(b''.join(blobs)); json.dump(meta,open('/home/claude/app/assets/rider.json','w'),separators=(',',':'))
print(os.path.getsize('/home/claude/app/assets/rider.bin'),os.path.getsize('/home/claude/app/assets/rider.json'))
