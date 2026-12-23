# fijn net (nu -> 2x onderverdeeld), stralen naar de spieren, relief en spierkaart per punt
from mh import *; sys.path.insert(0,'/home/claude/build/atlas'); from laad import *; from ras import *; import ctypes
os.chdir('/home/claude/build/lijf'); src=open('net.py').read(); exec(src) if 'MB' not in globals() else None; os.chdir('/home/claude/build/atlas')
r=np.load('reg.npz'); Y=np.zeros((nV,3)); Y[:NB]=r['Y']; U=MB; nu,ns=U.shape[0],len(pi); Yf=U@Y; T0=pi[tri] if tri.ndim==2 else pi[np.array(tri).reshape(-1,3)]; Tc=np.array(tri).reshape(-1,3); UV=np.array(uv)
def deel(T,Tc,UVc,n):  # onderverdelen: posities als gewichtenmatrix, uv per hoek
    e=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]); k=np.sort(e,1); u,i=np.unique(k,axis=0,return_inverse=True); i=i.reshape(3,-1)+n
    m=len(u); ei=np.concatenate([i[0],i[1],i[2]])-n; op=np.concatenate([T[:,2],T[:,0],T[:,1]]); ct=np.bincount(ei,minlength=m); bin_=ct==2  # Loop-onderverdeling
    r_=np.arange(m)+n; so_=sp.csr_matrix((np.full(len(ei),.125)*bin_[ei],(ei+n,op)),shape=(n+m,n)); wa=np.where(bin_,.375,.5); Me=sp.csr_matrix((np.r_[wa,wa],(np.r_[r_,r_],np.r_[u[:,0],u[:,1]])),shape=(n+m,n))+so_
    ns_=np.where(bin_,1.,0.); Ad_=sp.csr_matrix((np.ones(2*m),(np.r_[u[:,0],u[:,1]],np.r_[u[:,1],u[:,0]])),shape=(n,n)); va=np.asarray(Ad_.sum(1)).ravel(); rand=np.zeros(n,bool); rand[u[~bin_].ravel()]=True; be=np.where(va==3,3/16,3/(8*np.maximum(va,1))); be=np.where(rand|(va<3),0,be)
    Mv=sp.vstack([sp.diags(1-va*be)+sp.diags(be)@Ad_,sp.csr_matrix((m,n))]).tocsr(); M=(Me+Mv).tocsr()
    f=lambda a,b,c,d,e_,g: np.concatenate([np.stack([a,d,g],1),np.stack([d,b,e_],1),np.stack([g,e_,c],1),np.stack([d,e_,g],1)])
    T2=f(T[:,0],T[:,1],T[:,2],i[0],i[1],i[2]); a,b,c=UVc[:,0],UVc[:,1],UVc[:,2]; U2=f(a,b,c,(a+b)/2,(b+c)/2,(c+a)/2); return M,T2,U2,n+len(u)
UVc=UV[Tc]; n=nu; M1,T1,UV1,n=deel(T0,None,UVc,n); M2,T2,UV2,n=deel(T1,None,UV1,n); Sub=(M2@M1).tocsr(); print('fijne punten',n,'driehoeken',len(T2))
P=Sub@Yf
def graaf(T,n):
    e=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]); A_=sp.csr_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(n,n)); A_.data[:]=1; d=np.asarray(A_.sum(1)).ravel(); return sp.diags(1/np.maximum(d,1))@A_
G_=graaf(T2,n)
def glad(x,k,w=.5):
    x=np.asarray(x,float).copy()
    for _ in range(k): x=x*(1-w)+w*(G_@x)
    return x
