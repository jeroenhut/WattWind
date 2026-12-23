from fijn import *; from PIL import Image; import base64
z=np.load('spier.npz'); r=np.load('relief.npz'); nm=json.load(open('spier.json')); UIT='/home/claude/app/assets/'
NL=[('rectus abdominis|linea alba','Rechte buikspier'),('external oblique|internal oblique|transversus abd','Schuine buikspieren'),('pectoralis','Grote borstspier'),('serratus anterior','Voorste zaagspier'),('trapezius','Monnikskapspier'),('latissimus','Brede rugspier'),('teres|infraspinatus|supraspinatus|subscap','Rotatorenmanchet en ronde armspieren'),('rhomboid|levator scap','Ruitvormige spier'),('thoracolumbar|iliocostalis|longissimus|spinalis|multifidus|quadratus lumb|semispinalis|serratus post','Rugstrekkers'),
('deltoid','Deltaspier'),('biceps brachii|coracobr','Biceps'),('brachialis','Diepe armbuiger'),('triceps brachii|anconeus','Triceps'),('brachioradialis','Bovenarm-spaakbeenspier'),('flexor carpi|flexor digitorum sup|flexor digitorum prof|palmaris|pronator|flexor pollicis longus|flexor retin','Onderarmbuigers'),('extensor carpi|extensor digitorum$|extensor digitorum \\(|extensor digiti|extensor pollicis|abductor pollicis longus|extensor indicis|supinator','Onderarmstrekkers'),
('gluteus maximus','Grote bilspier'),('gluteus medius|gluteus minimus|piriformis|gemell|obturator|quadratus fem','Middelste bilspier'),('tensor fasciae','Peesplaatspanner'),('rectus femoris','Rechte dijspier'),('vastus lateralis','Buitenste dijspier'),('vastus medialis','Binnenste dijspier'),('vastus inter','Middelste dijspier'),('sartorius','Kleermakersspier'),('adductor|gracilis|pectineus','Aanvoerders (adductoren)'),('biceps femoris','Tweehoofdige dijspier (hamstring)'),('semitend|semimemb','Halfpees- en halfvliezige spier (hamstrings)'),('iliacus|psoas','Heupbuiger'),
('gastrocnemius','Kuitspier'),('soleus','Scholspier'),('calcaneal','Achillespees'),('tibialis ant','Voorste scheenbeenspier'),('fibularis','Kuitbeenspieren'),('extensor digitorum longus|extensor hallucis','Teenstrekkers'),('sternocleido','Schuine halsspier'),('scalen|splenius|hyoid|omohy','Hals- en nekspieren'),('patella','Knieschijf'),('tibia$','Scheenbeen'),('clavicle','Sleutelbeen'),('sternum|manubrium|xiphoid','Borstbeen'),('hip bone','Bekkenkam'),('rib|costal','Ribben'),('frontal|temporal|masseter|orbic|zygom|nasal|risor|mentalis|levator lab|depressor|procerus','Gezichts- en kauwspieren')]
naam=[q[0] for q in nm]; grp=[next((i+1 for i,(p,_) in enumerate(NL) if re.search(p,a,re.I)),0) for a in naam]; sid=z['sid'][:nu]; g=np.array([0 if s<0 else grp[s] for s in sid],np.uint8)
# losse punten opruimen: meerderheid van de buren
Gc=graaf(T0,nu)
for _ in range(2):
    best=np.zeros(nu);s=np.full(nu,-1.); 
    for k in range(len(NL)+1): v=Gc@(g==k).astype(float)+.8*(g==k); m_=v>s; s[m_]=v[m_]; best[m_]=k
    g=best.astype(np.uint8)
gr=np.clip(np.round(r['grof'][:nu]/8*127),-127,127).astype(np.int8); vt=np.clip(np.round(r['vet'][:nu]/32*255),0,255).astype(np.uint8); mm=np.clip(np.round(r['m'][:nu]*255),0,255).astype(np.uint8)
b=gr.tobytes()+vt[:,0].tobytes()+vt[:,1].tobytes()+g.tobytes()+mm.tobytes(); open(UIT+'spier.bin.txt','w').write(base64.b64encode(b).decode())
pl=json.load(open('plekken.json')); P=z['P']; near=lambda i: int(np.linalg.norm(P[:nu]-P[i],axis=1).argmin())
json.dump(dict(nu=nu,grof=8,vet=32,oppervlak=float(r['opp']),lengte=1.7195,gem=[float(v) for v in r['vg']],namen=['']+[a for _,a in NL],plekken={k:near(i) for k,i in pl.items() if not k.endswith('_r')}),open(UIT+'spier.json','w'),separators=(',',':'),ensure_ascii=False)
a=Image.open('relief.png').convert('RGB'); 
for q in ('lossless',): a.save(UIT+'relief.webp',lossless=True,quality=90,method=6,exact=True)
Image.open('ecorche.png').convert('RGB').save(UIT+'ecorche.webp',quality=86,method=6)
print({f:os.path.getsize(UIT+f)//1000 for f in('spier.bin.txt','spier.json','relief.webp','ecorche.webp')},'groepen gebruikt',len(np.unique(g)))
