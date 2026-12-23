def lint(pad,br,nrm):  # vlak lint langs een pad; nrm = buitenrichting per punt
    pad=np.asarray(pad); t=np.gradient(pad,axis=0); t/=np.linalg.norm(t,axis=1,keepdims=True); n=nrm-(nrm*t).sum(1,keepdims=True)*t; n/=np.linalg.norm(n,axis=1,keepdims=True); b=np.cross(t,n); h=.0008; L=len(pad); br=np.broadcast_to(br,(L,))[:,None]/2
    Q=np.stack([pad-b*br+n*h,pad+b*br+n*h,pad+b*br-n*h,pad-b*br-n*h],1); P_=[];N_=[];F_=[];o=0
    for a,c,nn in ((0,1,n),(1,2,b),(2,3,-n),(3,0,-b)):
        P_.append(np.stack([Q[:,a],Q[:,c]],1).reshape(-1,3)); N_.append(np.repeat(nn,2,0)); i=np.arange(L-1)*2+o; F_+=[np.stack([i,i+1,i+2],1),np.stack([i+1,i+3,i+2],1)]; o+=2*L
    return np.concatenate(P_),np.concatenate(N_),np.concatenate(F_)
HN=normalen(H,np.array(d['m']['T']))
def zvlak(x,y): # buitenkant van het hoofd (zonder oorschelp) op (x,y)
    m=(H[:,2]>.045)&(HN[:,2]>.35)&~((H[:,2]>.079)&(H[:,1]<.05)&(np.abs(H[:,0]+.012)<.05)); q=H[m]; dd=np.hypot(q[:,0]-x,q[:,1]-y); w=np.exp(-(dd/.007)**2)+1e-9*np.exp(-(dd/.03)**2); return (q[:,2]*w).sum()/w.sum()+.0026
def riemen(rand_v,rand_a):
    from scipy.spatial import ConvexHull
    J=np.array([.004,-.034]); D_=[]
    for a in (rand_v,rand_a):
        t=np.linspace(0,1,14)[:,None]; q=np.array(a)*(1-t)+J*t; z=np.array([zvlak(*p) for p in q])
        for _ in range(3): z[1:-1]=np.maximum(z[1:-1],.5*(z[:-2]+z[2:]))
        D_.append(np.c_[q,z])
    zj=D_[0][-1,2]; D_[1][-1]=D_[0][-1]
    m=(np.abs(H[:,2])<.012)&(np.abs(H[:,0]-.052)<.006)&(H[:,1]<-.05)&(H[:,1]>-.105); yk=H[m][:,1].min(); r_=np.array([.052-J[0],yk-J[1],0]); ln=np.linalg.norm(r_); e=r_/ln; nv=np.cross(e,[0,0,1.]); q=H-np.array([J[0],J[1],0]); m=(np.abs(q@nv)<.005)&(q@e>-.002)&(q@e<ln+.004); pt=np.c_[q[m]@e,np.abs(q[m][:,2])]; pt=np.r_[pt,[[0,zj]],pt*[1,-1]]
    h=pt[ConvexHull(pt).vertices]; h=h[(h[:,1]>=-1e-6)&(h[:,0]>.004)]; h=h[np.argsort(-np.arctan2(h[:,1],h[:,0]))]; k=np.r_[[[0,zj]],h,[[h[:,0].max(),0]]]; s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(k,axis=0),axis=1))]; _,iu=np.unique(s,return_index=True); k=np.stack([np.interp(np.linspace(0,s[-1],26),s[iu],k[iu,i]) for i in(0,1)],1)
    for _ in range(4): k[1:-1]=.25*k[:-2]+.5*k[1:-1]+.25*k[2:]
    z3=lambda v: np.c_[np.zeros((len(v),2)),v]; kin=np.array([J[0],J[1],0])+k[:,:1]*e+z3(k[:,1]); kn=k-[.03,0]; kin_n=kn[:,:1]*e+z3(kn[:,1]); kin_n[-1]=e; kin_n/=np.linalg.norm(kin_n,axis=1,keepdims=True); kin+=kin_n*.0022; D_[0][-1]=D_[1][-1]=kin[0]
    PP=[];NN=[];FF=[];o=0
    for pad,nr in ((D_[0],np.tile([.1,0,1.],(14,1))),(D_[1],np.tile([-.35,0,1.],(14,1))),(kin,kin_n)):
        p,n,f=lint(pad,.0125,nr)
        for sg in (1,-1): PP.append(p*[1,1,sg]);NN.append(n*[1,1,sg]);FF.append((f if sg>0 else f[:,::-1])+o);o+=len(p)
    def doos(c,ax,h,o):
        ax=np.array(ax,float); q=[];nn=[];f=[]
        for i in range(3):
            for s in (1,-1):
                a,b=ax[(i+1)%3],ax[(i+2)%3]; k=len(q)
                for u,v in ((-1,-1),(1,-1),(1,1),(-1,1)): q.append(c+s*ax[i]*h[i]+u*a*h[(i+1)%3]+v*b*h[(i+2)%3]); nn.append(s*ax[i])
                f+=[[k,k+1,k+2],[k,k+2,k+3]] if s>0 else [[k,k+2,k+1],[k,k+3,k+2]]
        PP.append(np.array(q));NN.append(np.array(nn));FF.append(np.array(f)+o); return o+len(q)
    for sg in (1,-1): o=doos(D_[0][-1]*[1,1,sg]+[0,.002,.001*sg],[[1,0,0],[0,1,0],[0,0,1]],[.0095,.006,.0022],o) # verdeelklem onder het oor
    i=16; tt=kin[i+1]-kin[i]; tt/=np.linalg.norm(tt); n=kin_n[i]-tt*(kin_n[i]@tt); n/=np.linalg.norm(n); o=doos(kin[i]+n*.0022,[tt,np.cross(n,tt),n],[.014,.0085,.0036],o)
    return np.concatenate(PP),np.concatenate(NN),np.concatenate(FF)
def wieg(): # achterhoofdband met draaiknop
    A=np.radians(np.linspace(98,262,70)); yb=lambda f: np.interp(np.minimum(f,360-f),[98,115,135,155,180],[.052,.040,.016,.002,-.001]); p=[];n=[]
    for a in A:
        y_=yb(np.degrees(a)); rr=.08
        for _ in range(12): q=np.array([C[0]+rr*np.cos(a),y_,rr*np.sin(a)]); R0,t0,l0=hoeken(q); rr=rr*float(schedel(np.array([t0]),np.array([l0]))[0])/R0
        p.append([C[0]+(rr+.0035)*np.cos(a),y_,(rr+.0035)*np.sin(a)]); n.append([np.cos(a),0,np.sin(a)])
    p=np.array(p); P_,N_,F_=lint(p,np.interp(np.abs(np.degrees(A)-180),[0,25,82],[.017,.011,.008]),np.array(n)); m=p[len(p)//2]; k=28; an=np.arange(k)/k*2*np.pi; r1=.0125*(1+.06*np.cos(an*14)); c0=np.c_[np.full(k,m[0]-.001),m[1]+r1*np.sin(an),r1*np.cos(an)]; c1=c0-[.0075,0,0]; nr=np.c_[np.zeros(k),np.sin(an),np.cos(an)]; o=len(P_); i=np.arange(k); j=(i+1)%k
    Pk=np.concatenate([c0,c1,c1,[m-[.0088,0,0]]]); Nk=np.concatenate([nr,nr,np.tile([-1.,0,0],(k+1,1))]); Fk=np.concatenate([np.stack([i,j,i+k],1),np.stack([j,j+k,i+k],1),np.stack([i+2*k,j+2*k,np.full(k,3*k)],1)])+o
    return np.concatenate([P_,Pk]),np.concatenate([N_,Nk]),np.concatenate([F_,Fk])
def main():
    ims=[]; T_=np.array(d['m']['T']); wp,wn,wf=wieg(); blobs=[];st_=[0];meta={}
    def bl(a): b=np.ascontiguousarray(a).tobytes(); b+=b'\0'*(-len(b)%4); o=st_[0]; blobs.append(b); st_[0]+=len(b); return [o,int(a.size)]
    trk=cKDTree(H); I_=np.array(d['m']['I']); q5=lambda a: np.round(a*1e5).astype(np.int16)
    for s in ('race','aero','tt'):
        vs,Fs,N,K,vv=helm(s); rp,rn,rf=riemen(*{'race':((.050,.064),(-.052,.040)),'aero':((.050,.060),(-.052,.036)),'tt':((.030,-.012),(-.022,-.018))}[s])
        meta[s]=dict(p=bl(q5(np.clip(vs,-.327,.327))),n=bl(np.round(N*127).astype(np.int8)),d=bl(np.clip(np.round(K[:,0]*1e4),0,255).astype(np.uint8)),i=bl(Fs.astype(np.uint16).ravel()))
        dd,ii=trk.query(rp,k=5); w=1/(dd+.002); w/=w.sum(1,keepdims=True); meta[s]['riem']=dict(p=bl(q5(rp)),i=bl(rf.astype(np.uint16).ravel()),k=bl(I_[ii].astype(np.uint16).ravel()),w=bl(np.round(w*255).astype(np.uint8).ravel()),r=bl(q5(H[ii]).ravel()))
        A=[H,vs,rp]+([wp] if s!='tt' else []);B_=[T_,Fs,rf]+([wf] if s!='tt' else []);n_=[normalen(H,T_),N,rn]+([wn] if s!='tt' else []);k_=[np.tile([.75,.52,.42],(len(H),1)),np.where((K[:,0]<.0022)[:,None],[.9,.9,.88],[.06,.06,.07]),np.tile([.08,.08,.09],(len(rp),1))]+([np.tile([.12,.12,.13],(len(wp),1))] if s!='tt' else []); o=np.cumsum([0]+[len(a) for a in A])
        ims.append(np.hstack([beeld(np.concatenate(A),np.concatenate([f+o[i] for i,f in enumerate(B_)]),k,maat=.40,H=430,W=460,mid=(-.02,.04,0),kleur=np.concatenate(k_),N=np.concatenate(n_)) for k in((1,0,0),(0,0,1),(.75,.35,.65),(-.8,.35,.5))]))
    meta['wieg']=dict(p=bl(q5(wp)),n=bl(np.round(wn*127).astype(np.int8)),i=bl(wf.astype(np.uint16).ravel()))
    up=H[H[:,1]>.085]; meta['ref']=dict(lang=float(np.ptp(up[:,0])),breed=float(np.ptp(up[:,2])),midden=float((up[:,0].max()+up[:,0].min())/2),kruin=float(H[:,1].max()),oog=d['m']['oog'][0]); json.dump(meta,open('/home/claude/app/assets/helm.json','w'),separators=(',',':')); b=b''.join(blobs); open('/home/claude/app/assets/helm.bin.txt','w').write(base64.b64encode(b).decode()); print('helm.bin',len(b)*4//3000,'kB',meta['ref']); cv2.imwrite('/tmp/v.png',np.vstack(ims))
main()
