import sys,base64,json,numpy as np,cv2; sys.path.insert(0,'/home/claude/build/atlas'); from ras import beeld
def lees(id):
    b=base64.b64decode(open(f'/home/claude/app/assets/frame/{id}.txt').read()); n=int(np.frombuffer(b[:4],np.uint32)[0]); k=json.loads(b[4:4+n]); d=b[4+n:]; o={}
    for m,e in k['delen'].items():
        P=np.frombuffer(d,np.uint16,e['n']*4,e['p']).reshape(-1,4)[:,:3]*np.array(e['s'])+e['lo']; N=np.frombuffer(d,np.int8,e['n']*4,e['q']).reshape(-1,4)[:,:3]/127.; F=np.frombuffer(d,np.uint16 if e['w']==2 else np.uint32,e['t']*3,e['i']).reshape(-1,3).astype(int); o[m]=(P,F,N)
    return k,o
def samen(o): 
    P=[];F=[];N=[];c=0
    for p,f,n in o.values(): P.append(p);F.append(f+c);N.append(n);c+=len(p)
    return map(np.concatenate,(P,F,N))
if __name__=='__main__':
    R=[]; wijze=sys.argv[1]
    if wijze=='dicht':
        R=[]
        for i in sys.argv[2:]:
            k,o=lees(i); P,F,N=samen(o); q=np.array(k['klem']); 
            R.append(np.hstack([beeld(P,F,(-.6,.35,.7),maat=.24,H=560,N=N,mid=(-.02,.03,0)),beeld(P,F,(.8,.2,.55),maat=.26,H=560,N=N,mid=(.41,.45,0)),beeld(P,F,(-.3,.4,.8),maat=.13,H=560,N=N,mid=(q[0],q[1]-.03,0))]))
        cv2.imwrite('/tmp/v.png',np.vstack(R)); sys.exit()
    for i in sys.argv[2:]:
        k,o=lees(i); P,F,N=samen(o)
        if wijze=='zij': im=beeld(P,F,(0,0,1),maat=.95,H=520,W=620,N=N,mid=(.1,.36,0))
        elif wijze=='4': im=np.hstack([beeld(P,F,(0,0,1),maat=.95,H=640,W=760,N=N,mid=(.1,.36,0)),beeld(P,F,(-.8,.45,.7),maat=.95,H=640,W=640,N=N,mid=(.0,.36,0)),beeld(P,F,(.9,.25,.5),maat=.95,H=640,W=560,N=N,mid=(.1,.36,0))])
        im=im.copy(); cv2.putText(im,i,(8,22),0,.6,(80,200,255),1); R.append(im)
    n=1 if wijze=='4' else 3
    while len(R)%n: R.append(R[0]*0)
    cv2.imwrite('/tmp/v.png',np.vstack([np.hstack(R[j:j+n]) for j in range(0,len(R),n)]))
