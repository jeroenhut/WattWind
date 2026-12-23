from fijn import *
P=glad(P,10); N=normalen(P,T2); N=glad(N,12); N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9)
E_=ecorche(); sk=[e for e in E_ if not re.search(r"eye|cornea|sclera|tooth|iliotibial",e['weefsel']+e['naam'])]
VV=[];FF=[];ID=[];CC=[];o=0
for i,e in enumerate(sk): VV.append(e['P']);FF.append(e['F']+o);ID.append(np.full(len(e['F']),i));CC.append(e['C'][:,:3]/255.);o+=len(e['P'])
VV=np.concatenate(VV).astype(np.float32);FF=np.concatenate(FF).astype(np.int32);ID=np.concatenate(ID);CC=np.concatenate(CC)
so=ctypes.CDLL('./straal.so'); f=ctypes.POINTER(ctypes.c_float); q=ctypes.POINTER(ctypes.c_int)
def schiet(O,D,mx):
    O=O.astype(np.float32);D=D.astype(np.float32); O=np.ascontiguousarray(O);D=np.ascontiguousarray(D);T=np.zeros(len(O),np.float32);H=np.zeros(len(O),np.int32); so.schiet(O.ctypes.data_as(f),D.ctypes.data_as(f),len(O),ctypes.c_float(mx),T.ctypes.data_as(f),H.ctypes.data_as(q)); return T,H
so.laad(VV.ctypes.data_as(f),FF.ctypes.data_as(q),len(FF)); off=.012
T,H=schiet(P+N*off,-N,off+.07); d=T-off; raak=H>=0; print('raak %.3f'%raak.mean(),'diepte mm p5/50/95',np.round(np.percentile(d[raak],[5,50,95])*1000,1))
sid=np.where(raak,ID[np.maximum(H,0)],-1); d[~raak]=np.nan
# gaten vullen
w=raak.astype(float); x=np.where(raak,d,0.)
for _ in range(60): w2=G_@w; x2=G_@x; m=~raak; x[m]=x2[m]; w[m]=w2[m]
d=np.where(raak,d,x/np.maximum(w,1e-6))
hf=FF[np.maximum(H,0)]; c=CC[hf].mean(1); c[~raak]=[.7,.6,.55]
np.savez('spier.npz',P=P,N=N,d=d,sid=sid,c=c,H=H); json.dump([[e['naam'],e['laag'],e['kant'],e['weefsel']] for e in sk],open('spier.json','w'))
h=-d; hb=glad(h,1200); hs=glad(h,2); rel=hs-hb; print('relief mm p1/50/99',np.round(np.percentile(rel,[1,50,99])*1000,1))
Q=P+N*np.clip(rel,-.006,.008)[:,None]; g=[beeld(Q,T2,k,mid=(0,.86,0),maat=1.8,H=900,W=560) for k in ((0,0,1),(0,0,-1),(1,0,.3))]; g+=[beeld(P,T2,k,mid=(0,.86,0),maat=1.8,H=900,W=560,kleur=c) for k in ((0,0,1),)]; cv2.imwrite('/tmp/v.png',np.hstack(g))
