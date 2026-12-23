import sys,json,math,os; sys.path.insert(0,'/home/claude/build/frames'); from sdf import *; from vormen import T,V
A='/home/claude/app/'; UIT=A+'assets/frame/'; os.makedirs(UIT,exist_ok=True)
def punten(m,R):
    ha,sa=math.radians(m['hoekBalhoofd']),math.radians(m['hoekZitbuis']); top=np.array([m['reach'],m['stack']])/1e3; h=np.array([math.cos(ha),-math.sin(ha)]); on=top+h*m['balhoofd']/1e3
    d,c=m['bbDrop']/1e3,m['liggend']/1e3; ax=np.array([-math.sqrt(c*c-d*d),d]); z=np.array([-math.cos(sa),math.sin(sa)]); return dict(top=top,h=h,on=on,ax=ax,vx=ax+[m['wielbasis']/1e3,0],z=z,zt=z*m['zitbuis']/1e3)
def maat(f): # maat waarop de vorm wordt gemaakt: de maat voor een lengte van 178 cm, de meest gebruikte
    return min(f['maten'],key=lambda k:abs(sum(f['maten'][k]['lengte'])/2-178))
def bouw(f):
    soort,over,verf=V[f['id']]; o=dict(T[soort],**over); mk=maat(f); R=f.get('wielstraal') or .341; p=punten(f['maten'][mk],R); bw=f.get('bandbreedte',30)/1e3; staal=soort=='staal'; schijf=f.get('rem')!='velg' and not staal
    top,h,on,ax,vx,z,zt=(p[k] for k in ('top','h','on','ax','vx','z','zt')); hn=np.array([h[1],-h[0]]); hn=hn if hn[0]<0 else -hn; zn=np.array([z[1],-z[0]]); zn=zn if zn[0]>0 else -zn # hn naar achter, zn naar voren
    mm=lambda *q:[v/2000 for v in q]; r=o['r']; kam=o['kam']; Lh=np.linalg.norm(on-top); Lz=np.linalg.norm(zt); P=lambda q,zz,a,b,rr=r,k=0.:[q[0],q[1],zz,a,b,rr,k]
    db,bb,zb,bh,sv,lv,vk,pen=(mm(*o[k]) for k in ('db','bb','zb','bh','sv','lv','vk','pen'))
    # balhoofd: neus voor de stuuras, buik erachter
    n=.0215 if not staal else .016
    H=[P(top+h*(-.001)+hn*(bh[0]-n)*1.,0,bh[0],bh[2],r,-kam*.5),P(top+h*Lh*.5+hn*(min(bh[0],bh[1])*.96-n),0,min(bh[0],bh[1])*.96,bh[2]*.93,r,-kam*.5),P(on+hn*(bh[1]-n)*1.,0,bh[1],bh[2]*1.04,r,-kam*.5)]
    # teken van k: u-as staat loodrecht op de looprichting; hier zo gekozen dat het profiel naar achter smaller wordt
    s0=on-h*(db[0]*1.02+(.004 if not staal else .012))+hn*.012; d=-s0/np.linalg.norm(s0); dn=np.array([-d[1],d[0]]); dn=dn if dn[1]>0 else -dn
    D=[P(s0,0,db[0],db[3],r,0),P(s0*.5+dn*(-.002),0,db[1],db[3]*(1.0),r,0),P(np.array([.004,.004]),0,db[2],db[3]*1.12,r,0)]
    t0=top+h*(bb[0]+(.0035 if not staal else .016))+hn*.010; t1=zt-z*(bb[1]+(.004+o['mast']/1e3)); tm=(t0+t1)/2+np.array([0,o['boog']/1e3]); B=[P(t0,0,bb[0],bb[2],r,0),P(tm,0,(bb[0]+bb[1])/2*.97,bb[2]*.95,r,0),P(t1,0,bb[1],bb[2]*.86,r,0)]
    # zitbuis: onderaan naar voren zodat het achterwiel erachter past
    vr=max(0,zb[0]-.019)
    Zb=[P(z*.0+zn*.002,0,zb[0]*1.02,max(db[3]*.92,zb[2]) if not staal else zb[2],r,0),P(z*Lz*.30+zn*vr*.75,0,zb[0],zb[2],r,kam),P(z*Lz*.62+zn*vr*.12,0,(zb[0]+zb[1])/2,zb[2],r,kam),P(zt,0,max(zb[1],pen[0]+.0035),max(zb[2]*.9,pen[1]+.0035),r if pen[0]!=pen[1] else 1,kam*.6)]
    tubes=[(H,0),(D,.030 if not staal else .004),(Zb,.024 if not staal else .004),(B,.026 if not staal else .004)]
    ia=.0685 if schijf else .0640; bi=zb[1]*.45; kn=o['knik']/1e3; ab=o['ab'] # aansluiting nooit in de ruimte van de achterband
    while not staal and np.linalg.norm(z*Lz*ab-zn*(bi+.012+kn*.6)-ax)<R+.0075+sv[0]*1.6+.004: ab+=.004
    J=z*Lz*ab; js=J-zn*bi; wig=max(.0165,bw/2+.0125) # binnenruimte voor de band
    # staande achtervork
    e=ax-js; e/=np.linalg.norm(e); q1=js-zn*(.012+kn)+np.array([0,-.004]); rij=np.linalg.norm(ax-q1); q2=q1+(ax-q1)*.30; q3=ax+(q1-ax)/rij*.045
    if staal: S=[P(js+zn*.004,.013,sv[0]*.8,sv[1]*.8,1),P(q2,.026,sv[0],sv[1],1),P(q3,ia-.006,sv[0]*.8,sv[1]*.8,1),P(ax+[.004,.012],ia,.007,.0035,1)]
    else: S=[P(js+zn*.004,.007,sv[0]*1.15,max(sv[1],.008),.9),P(q1,min(.017,wig*.8)+sv[1]*.5,sv[0]*1.05,sv[1]*1.05,.9),P(q2,wig+sv[1]+.004,sv[0],sv[1],.9),P(q1+(ax-q1)*.66,.050,sv[0]*.92,sv[1]*.95,.9),P(ax+(q1-ax)/rij*.012,ia-.001,.011,.0055,.9)]
    tubes.append((S,.016 if not staal else .003))
    c=lambda t:ax*t
    if staal: L=[P(np.array([-.004,.0]),.016,lv[0],lv[1],1),P(np.array([-.05,.004]),.026,lv[0],lv[1],1),P(c(.35),.033,lv[0]*.95,lv[1],1),P(c(.75),.054,lv[0]*.7,.006,1),P(ax,ia,.006,.0035,1)]
    else: L=[P(np.array([.004,.000]),.012,min(lv[0],.0215),.018,.8),P(np.array([-.030,.001]),.024,lv[0],.0125,.8),P(c(.22)-[0,.002],max(.030,wig+.0105),lv[0]*.92,.0095,.8),P(c(.48)-[0,.004],.0475,(lv[0]+lv[1])*.48,.0085,.8),P(c(.78)-[0,.002],.0625,lv[1]*1.02,.0072,.8),P(c(.985),ia,.0125,.0055,.8)]
    tubes.append((L,.014 if not staal else .003))
    cil=[(0,0,.0235 if not staal else .020,-.001,.0425 if not staal else .034,0,.012 if not staal else .003)]
    if schijf: cil+=[(ax[0],ax[1],.0135,ia-.0062,ia+.0052,0,.006),(ax[0],ax[1],.0062,ia-.02,ia+.02,1,.0008)]
    if not schijf: cil+=[(ax[0],ax[1],.0145,ia-.0028,ia+.0028,0,.004)]
    cil+=[(ax[0],ax[1],R+.0075,-1,bw/2+.0062,1,.006),(vx[0],vx[1],R+.011,-1,.05,1,.008)]
    fr=maak(tubes,cil,doel=14000,v=.0014)
    # voorvork
    fw=max(.0178,bw/2+.0072); u=(vx-on); l=np.linalg.norm(u); k1=on+h*.012; k2=on+h*.075; k3=on+u*.62+np.array([.003,0]); fa=.0535
    if staal: G=[P(on+h*.020,.024,.012,.011,1),P(on+h*.06,.030,vk[0]*.95,.0095,1),P(on+u*.6-np.array([.006,0]),.040,.0105,.0085,1),P(on+u*.88-np.array([.006,0]),.047,.0078,.007,1),P(vx+[-.002,.012],.0505,.006,.004,1)]; K=[P(on+h*.004,0,.0165,.016,1),P(on+h*.030,0,.0135,.020,.9)]; kr=[(K,.0),([P(on+h*.020,0,.013,.022,.9),P(on+h*.024,.026,.013,.010,.9)],.004)]
    else:
        G=[P(k1+hn*(vk[0]*.75-.021),.010,vk[0]*1.05,.017,.9,0),P(on+h*.050+hn*(vk[0]*.62-.018),fw+.0055,vk[0]*.98,.0105,.9,kam*.6),P(on+h*.105+(u-h*np.dot(u,h))*.10+hn*(vk[0]*.5-.015),fw+.0125,vk[0]*.90,.0085,.9,kam*.7),P(k3+hn*(.004),.0435,(vk[0]+vk[1])*.46,.0072,.9,kam*.7),P(vx-u/l*.045,.0515,vk[1]*1.0,.0066,.9,kam*.4),P(vx-u/l*.004,fa,.0125,.0055,.9)]
        kr=[([P(on+hn*(bh[1]-n)*.86+h*.0012,0,bh[1]*.88,bh[2]*.98,r,-kam*.5),P(k1+h*.016+hn*(vk[0]*.75-.021),0,vk[0]*1.02,bh[2]*1.02,r,0)],0)]
    fc=[(vx[0],vx[1],R+.0065,-1,fw,1,.007)]
    if not schijf: fc+=[(vx[0],vx[1],.0115,.0478,.0528,0,.004)]
    if schijf: fc=[(vx[0],vx[1],.0130,fa-.006,fa+.005,0,.006)]+fc+[(vx[0],vx[1],.0062,fa-.02,fa+.02,1,.0008)]
    fr_top=(on-h*0.0)
    vo=maak(kr+[(G,.014 if not staal else .003)],fc,doel=6400,v=.0012)
    # zadelpen met kop
    kh=.735 if Lz<.60 else Lz+.16; terug=dict(endur=.0,agree=.008,aero=.008,licht=.008,gravel=.014,staal=.014,tijd=.004)[soort]; kp=z*kh-zn*terug; ss=z*(kh-.030)
    aer=pen[0]!=pen[1]; rr=.95 if aer else 1
    Pn=[P(z*(kh-.33),0,pen[0],pen[1],rr,kam),P(z*(kh-.075),0,pen[0],pen[1],rr,kam),P(z*(kh-.045)-zn*terug*.18,0,pen[0]*.93,pen[1]*.97,rr,kam*.6),P(z*(kh-.020)-zn*terug*.72,0,(pen[0]*.6+.0135*.4),.0120,rr,0),P(kp-z*.009,0,.0145,.0115,1,0)]
    kg=lambda q,zz,x:P(kp+z*q+zn*x,zz,.0042,.0050,.7)
    pe=maak([(Pn,0)],[(kp[0]-z[0]*.007,kp[1]-z[1]*.007,.0078,-.001,.0205,0,.004)],doel=3400,v=.0011)
    # kleurvlakken als halfvlak in het zijaanzicht: a*x+b*y>c
    vl=[]
    for so,kl,zt_ in verf.get('vlakken',[]):
        if so=='achter': N=-zn; c0=zb[1]*1.0+.012 if zt_<20 else .02; q=z*Lz*.4
        elif so=='boven': dd=(t0-t1)/np.linalg.norm(t0-t1); N=np.array([-dd[1],dd[0]]); c0=-bb[0]-.006; q=t0
        elif so=='voor': N=-d; c0=-.16; q=s0
        else: N=-dn; c0=-db[1]*.1; q=s0*.5
        N=N/np.linalg.norm(N); vl.append([round(float(N[0]),5),round(float(N[1]),5),round(float(np.dot(N,q)+c0),5),round(zt_/1e3,4),kl])
    bt=[(s0*(1-t)+dn*db[1],math.degrees(math.atan2(dn[1],dn[0]))) for t in (.52,.52+.064/np.linalg.norm(s0))]; bz=[(z*q+zn*(vr*.45+zb[0]*.98),math.degrees(math.atan2(zn[1],zn[0]))) for q in (.170,.234)]
    pak(UIT+f['id']+'.txt',dict(frame=fr,vork=vo,pen=pe),dict(maat=mk,geometrie={a:b for a,b in f['maten'][mk].items() if a!='lengte'},R=R,klem=[round(float(v),5) for v in kp],vlakken=vl,bidon=[[round(float(a[0]),4),round(float(a[1]),4),round(g,2)] for a,g in bt+bz]))
    return len(fr[1]),len(vo[1]),len(pe[1]),os.path.getsize(UIT+f['id']+'.txt')
if __name__=='__main__':
    import time; F=json.load(open(A+'data/fietsen.json')); w=sys.argv[1:]
    for f in F:
        if w and not any(q in f['id'] for q in w): continue
        t=time.time(); print(f['id'],maat(f),bouw(f),round(time.time()-t,1),flush=True)
