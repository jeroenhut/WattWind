import numpy as np, json, os, glob
R='/home/claude/mh/repo/makehuman/data/'
V=[];G={};g=None
for l in open(R+'3dobjs/base.obj'):
    if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('g '): g=l.split()[1]
    elif l.startswith('f '): G.setdefault(g,[]).append([int(x.split('/')[0])-1 for x in l.split()[1:]])
V=np.array(V)
def tgt(p):
    D=np.zeros_like(V)
    for l in open(R+'targets/macrodetails/'+p+'.target'):
        if l[0]=='#' or not l.strip(): continue
        a=l.split(); D[int(a[0])]=[float(x) for x in a[1:4]]
    return D
def shape(g,wt,mu,ht):
    # wt,ht in -1..1, mu 0..1 (avg->max)
    D=sum(tgt(f'{r}-{g}-young') for r in ['caucasian','african','asian'])/3
    wn={'averageweight':1-abs(wt),'minweight':max(0,-wt),'maxweight':max(0,wt)}
    mn={'averagemuscle':1-abs(mu),'maxmuscle':max(mu,0),'minmuscle':max(-mu,0)}
    for w,a in wn.items():
        for m,b in mn.items():
            if a*b==0: continue
            D=D+a*b*tgt(f'universal-{g}-young-{m}-{w}')
            if ht!=0:
                D=D+a*b*abs(ht)*tgt(f"height/{g}-young-{m}-{w}-{'maxheight' if ht>0 else 'minheight'}")
            D=D+0.6*a*b*tgt(f'proportions/{g}-young-{m}-{w}-idealproportions')
    return V+D
def vol(P,faces):
    t=[]
    for f in faces:
        t.append(f[:3]); 
        if len(f)==4: t.append([f[0],f[2],f[3]])
    t=np.array(t); a,b,c=P[t[:,0]],P[t[:,1]],P[t[:,2]]
    return np.einsum('ij,ij->i',a,np.cross(b,c)).sum()/6
if __name__=='__main__':
    B=G['body']; ids=np.arange(13380)
    for g in ['male','female']:
        for wt in [-1,0,1]:
            for ht in [-1,0,1]:
                P=shape(g,wt,.5,ht); b=P[ids]; H=b[:,1].max()-b[:,1].min()
                print(g,wt,ht,'H',round(H*10,1),'kg',round(vol(P,B)*1.0,1),'kg@scaled178',round(vol(P,B)*(17.8/H)**3,1))
