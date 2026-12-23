# extra fietsen: geometrie uit de open dataset van geometrics.mtb-news.de (MIT), maatadvies uit een regressie op de fietsen met een lengtetabel
import csv, collections, numpy as np
_r=collections.defaultdict(list)
for x in csv.DictReader(open('/home/claude/atlas/geo/data/geometrics.mtb-news.de.csv',errors='replace'),delimiter=';'): _r[(x['Brand'],x['Model'],x['Year'])].append(x)
_X=[];_Y=[]
for f in F:
    if f['soort'] in('Tijdrit',): continue
    for m in f['maten'].values(): _X.append([1,m['stack'],m['reach'],m['zitbuis'],f['soort']=='Endurance' or f['soort']=='Gravel']); _Y.append(sum(m['lengte'])/2)
_c=np.linalg.lstsq(np.array(_X,float),np.array(_Y),rcond=None)[0]; _e=np.array(_X,float)@_c-np.array(_Y); print('maatadvies: fout sd %.1f cm'%_e.std())
def G_(merk,model,jaar,soort,off=0):
    L=_r[(merk,model,str(jaar))]; v=lambda x,k: float(x[k]) if x[k] else None; rij={}
    for x in L:
        s=v(x,'Stack');r=v(x,'Reach');h=v(x,'Head Tube Angle')
        if not(s and r and h) or x['Frame Size'].replace(' cm','') in rij: continue
        rij[x['Frame Size'].replace(' cm','')]=dict(s=s,r=r,h=h,sa=v(x,'Seat Tube Angle Effective') or v(x,'Seat Tube Angle Real') or 73.5,ht=v(x,'Head Tube Length'),st=v(x,'Seat Tube Length') or s-60,cs=v(x,'Chainstay Length') or 412,wb=v(x,'Wheelbase'),dr=abs(v(x,'Bottom Bracket Offset') or (70 if s>560 else 72)))
    q=sorted(rij.items(),key=lambda k:(k[1]['s'],k[1]['r'])); n=[a for a,_ in q]; g=[b for _,b in q]; mid=[float(_c@[1,b['s'],b['r'],b['st'],soort in('Endurance','Gravel')])+off for b in g]; mid=np.maximum.accumulate(mid); 
    gr=[(mid[i]+mid[i+1])/2 for i in range(len(mid)-1)]; lo=[mid[0]-6]+gr; hi=gr+[mid[-1]+6]; len_=[[round(a-1),round(b+1)] for a,b in zip(lo,hi)]
    for b in g: # tikfouten in de wielbasis opvangen
        w=b['r']+(b['s']-b['dr'])/math.tan(math.radians(b['h']))+47/math.sin(math.radians(b['h']))+math.sqrt(b['cs']**2-b['dr']**2)
        if b['wb'] and abs(b['wb']-w)>32: b['wb']=None
    k_=dict(stem=[70]*len(n)) if soort=='Tijdrit' else {}
    return maten(n,[b['s'] for b in g],[b['r'] for b in g],[b['ht'] or round((b['s']-375-(20 if b['s']>560 else 10))*.95) for b in g],[b['h'] for b in g],[b['sa'] for b in g],[round(b['st']) for b in g],6,[b['cs'] for b in g],[b['dr'] for b in g],len_,wb=[b['wb'] for b in g],off=47,**k_)
DS='Geometrie: geometrics.mtb-news.de (modeljaar {}); de aanbevolen lengte per maat is daaruit geschat.'
def B_(id,merk,naam,jaar,soort,model,kleur,lak,gew,groep,wielen,fr,pg,sl,type=None,lucht=SCH,band=None,**k):
    band=band or('gravel-45' if soort=='Gravel' else 'conti-gp5000-s-tr-30'); 
    if soort=='Gravel': k={**dict(wang='#a9714f',stuur=440,wielstraal=.351,bandbreedte=40),**k}
    fiets(id,merk,naam,jaar,type or {'Allround':'Allround','Licht':'Lichte racefiets','Tijdrit':'Tijdrit en triatlon'}.get(soort,soort),soort,model,kleur,lak,gew,groep,wielen,band,fr,pg,lucht,G_(*sl,soort,k.pop('off',0)),geo=DS.format(sl[2]),**k)
sh='Shimano Dura-Ace Di2'; ul='Shimano Ultegra Di2'; sr='SRAM Red AXS'; fo='SRAM Force AXS'; r105='Shimano 105 Di2'; grx='Shimano GRX'
A5='newmen-advanced-a50'; D5='dt-arc-1100-50'; R5='newmen-evolution-sl-r35'; 
if 1:
    B_('merida-reacto-2021','Merida','Reacto',2021,'Aero','aerorace','#1f2a44','glans',7.6,ul,A5,.0350,-.00036,('Merida','Reacto Disc','2021'),lucht=TOUR(208).replace('(2026)','(model voor de Reacto One)'))
    B_('ridley-noah-2022','Ridley','Noah Fast Disc',2022,'Aero','aerorace','#b7322c','glans',7.6,ul,D5,.0345,-.00036,('Ridley','Noah Disc','2022'))
    B_('orbea-orca-aero-2022','Orbea','Orca Aero',2022,'Aero','aerorace','#3b3f45','prisma',7.5,ul,A5,.0348,-.00034,('Orbea','Orca Aero','2022'))
    B_('bmc-timemachine-road-2022','BMC','Timemachine Road',2022,'Aero','aerorace','#e8e8e4','satijn',7.9,ul,D5,.0352,-.00034,('BMC','Timemachine Road','2022'))
    B_('factor-ostro-vam-2022','Factor','Ostro VAM',2022,'Aero','aerorace','#8fa7a0','satijn',7.0,sh,A5,.0342,-.00034,('Factor','Ostro Vam','2022'))
    B_('wilier-filante-slr-2021','Wilier','Filante SLR',2021,'Aero','aerorace','#7a1f2b','glans',7.1,sh,A5,.0350,-.00032,('Wilier','Filante SLR','2021'))
    B_('trek-madone-slr-gen7-2023','Trek','Madone SLR Gen 7',2023,'Aero','aerorace','#28333f','prisma',7.4,sh,A5,.0336,-.00038,('Trek','Madone SLR','2023'))
    B_('3t-strada-2023','3T','Strada',2023,'Aero','aerorace','#d8b24a','glans',7.8,fo,A5,.0355,-.00030,('3T','Strada','2023'))
    B_('specialized-allez-sprint-2022','Specialized','Allez Sprint',2022,'Aero','agree','#c8452f','glans',8.2,'SRAM Rival AXS',R5,.0385,-.00022,('Specialized','Allez Sprint Disc','2022'),type='Aero, aluminium')
    B_('enve-melee-2023','ENVE','Melee',2023,'Allround','agree','#4d5a57','satijn',7.1,sh,A5,.0370,-.00026,('Enve','Melee','2023'))
    B_('colnago-v4rs-2023','Colnago','V4Rs',2023,'Allround','agree','#2456a8','glans',7.2,sh,A5,.0372,-.00026,('Colnago','V4Rs','2023'))
    B_('cervelo-soloist-2023','Cervélo','Soloist',2023,'Allround','agree','#b9c4c0','satijn',7.9,ul,R5,.0378,-.00026,('Cervelo','Soloist','2023'))
    B_('bmc-teammachine-sl-2021','BMC','Teammachine SLR',2021,'Allround','agree','#c23a2c','glans',7.1,sh,A5,.0385,-.00020,('BMC','Teammachine SL','2021'))
    B_('specialized-tarmac-sl7-2021','Specialized','Tarmac SL7',2021,'Allround','agree','#6d7fa0','prisma',6.9,sh,A5,.0370,-.00026,('Specialized','Tarmac SL7','2021'))
    B_('merida-scultura-2022','Merida','Scultura',2022,'Licht','klim','#2c8a8f','glans',7.0,ul,R5,.0405,-.00016,('Merida','Scultura','2022'))
    B_('orbea-orca-2024','Orbea','Orca',2024,'Licht','klim','#7d4a9c','prisma',6.9,ul,R5,.0410,-.00014,('Orbea','Orca','2024'))
    B_('scott-addict-rc-2022','Scott','Addict RC',2022,'Licht','klim','#38423d','satijn',6.9,ul,A5,.0402,-.00016,('Scott','Addict RC','2022'))
    B_('specialized-aethos-2021','Specialized','Aethos',2020,'Licht','klim','#a9763b','glans',6.2,sh,R5,.0435,-.00004,('Specialized','Aethos','2020'))
    B_('rose-xlite-2022','ROSE','X-LITE SIX',2022,'Licht','klim','#d2d6d8','satijn',6.8,ul,A5,.0405,-.00016,('Rose','X-LITE SIX DISC','2022'))
    B_('bianchi-specialissima-2021','Bianchi','Specialissima',2021,'Licht','klim','#8fd6c4','glans',6.8,sh,R5,.0425,-.00008,('Bianchi','Specialissima','2021'))
    B_('cervelo-r5-2022','Cervélo','R5',2022,'Licht','klim','#1f3c36','satijn',6.8,sh,A5,.0408,-.00014,('Cervelo','R5','2022'))
    B_('trek-domane-slr-2023','Trek','Domane SLR',2023,'Endurance','attain','#365c45','glans',7.9,ul,R5,.0425,-.00012,('Trek','Domane SLR / SL','2023'))
    B_('specialized-roubaix-2019','Specialized','Roubaix',2019,'Endurance','attain','#d6632d','satijn',8.2,ul,R5,.0430,-.00010,('Specialized','Roubaix','2019'))
    B_('giant-defy-advanced-pro-2023','Giant','Defy Advanced Pro',2023,'Endurance','attain','#4b6ea8','glans',7.8,ul,R5,.0422,-.00012,('Giant','Defy Advanced Pro','2023'))
    B_('cannondale-synapse-carbon-2022','Cannondale','Synapse Carbon',2022,'Endurance','attain','#8d2f35','satijn',8.3,r105,R5,.0425,-.00012,('Cannondale','Synapse','2022'))
    B_('van-rysel-ncr-cf-2023','Van Rysel','NCR CF',2023,'Endurance','attain','#5a6b7a','satijn',8.6,'SRAM Rival AXS',R5,.0432,-.00010,('Van Rysel','NCR CF','2023'))
    B_('focus-paralane-2021','Focus','Paralane',2021,'Endurance','attain','#25282b','satijn',8.4,ul,R5,.0435,-.00008,('Focus','Paralane','2021'))
    B_('ridley-fenix-2023','Ridley','Fenix Disc',2023,'Endurance','attain','#c3c7c4','glans',8.4,r105,R5,.0432,-.00010,('Ridley','Fenix Disc','2023'))
    B_('canyon-grizl-2021','Canyon','Grizl CF',2021,'Gravel','gravel','#6f7f5c','satijn',9.0,grx,'gravel-25',.0505,.0003,('Canyon','Grizl','2021'))
    B_('specialized-crux-2022','Specialized','Crux',2022,'Gravel','gravel','#b98f5a','glans',7.6,fo,'gravel-25',.0480,.0002,('Specialized','Crux','2022'))
    B_('specialized-diverge-2021','Specialized','Diverge',2021,'Gravel','gravel','#4e6b72','satijn',8.8,grx,'gravel-25',.0505,.0003,('Specialized','Diverge','2021'))
    B_('trek-checkpoint-2022','Trek','Checkpoint SL',2022,'Gravel','gravel','#8c3b34','satijn',9.3,grx,'gravel-25',.0508,.0003,('Trek','Checkpoint','2022'))
    B_('cervelo-aspero-2021','Cervélo','Áspero',2021,'Gravel','gravel','#d9c9a5','glans',8.4,grx,'gravel-25',.0470,.0001,('Cervelo','Aspero','2021'),trefwoorden=['aspero'])
    B_('giant-revolt-2022','Giant','Revolt Advanced',2022,'Gravel','gravel','#2f4f7a','satijn',8.9,grx,'gravel-25',.0505,.0003,('Giant','Revolt','2022'))
    B_('bmc-kaius-2023','BMC','Kaius 01',2023,'Gravel','gravel','#dadbd6','glans',7.9,fo,'newmen-advanced-g34',.0445,-.0001,('BMC','Kaius','2023'),type='Gravelrace')
    B_('ridley-kanzo-adventure-2022','Ridley','Kanzo Adventure',2022,'Gravel','gravel','#5b5148','satijn',9.8,grx,'gravel-25',.0515,.0003,('Ridley','Kanzo Adventure','2022'))
    B_('3t-exploro-race-2021','3T','Exploro RaceMax',2021,'Gravel','gravel','#1f2225','prisma',8.4,grx,'gravel-25',.0440,-.0001,('3T','Exploro Race','2021'),type='Gravelrace')
    B_('giant-trinity-2023','Giant','Trinity Advanced Pro',2023,'Tijdrit','tijdrit','#3f6fd0','glans',9.2,sh,'tijdrit-80-dicht',.0275,-.0007,('Giant','Trinity Advanced Pro','2023'),off=0)
    B_('ridley-dean-fast-2023','Ridley','Dean Fast',2023,'Tijdrit','tijdrit','#c7362e','glans',9.1,sh,'tijdrit-80-dicht',.0272,-.0007,('Ridley','Dean Fast','2023'),off=0)
# CUBE Nuroad C:62 Pro FE 2027: Nuroad-frame met spatborden, drager, verlichting en standaard
_n=next(f for f in F if f['id']=='cube-nuroad-c62-2026')
F.append({**_n,'id':'cube-nuroad-c62-pro-fe-2027','naam':'Nuroad C:62 Pro FE','jaar':2027,'type':'Gravel, volledig uitgerust','kleur':'#4f5a47','lak':'satijn','gewicht':10.2,'groep':'Shimano GRX RX820, 2x12 (48/31, 11-36)','wielen':'newmen-advanced-g34','band':'g-one-overland-45','wangkleur':'#17181a','accessoires':['spatborden','drager','verlichting','standaard'],'trefwoorden':['fully equipped','spatborden','bagagedrager','woon-werk'],'cda':dict(frameset=.0585,perGraad=.0008),
 'bron':'Geometrie: tabel van de fabrikant (maat XS tot XL). Uitvoering volgens CUBE en Rabe Bike: kleur cedar n stone, 10,2 kg, Newmen Advanced G.34, banden 45-622, vaste spatborden, ACID-drager, verlichting en standaard. Luchtweerstand: schatting; spatborden, drager, lampen en standaard zijn samen op 0,0085 m² gezet, zonder openbare meetwaarde. De 3D-vorm is voor deze fiets apart gemaakt: maten uit de tabel, buisvorm en kleur naar productfoto\'s; een benadering, zonder logo\'s.'})
W+=[dict(id='newmen-advanced-g34',naam='Newmen Advanced G.34',soort='Carbon',voor=34,achter=34,breedte=32,spaken=21,gewicht=1390,kleur='#15171a',ruwheid=.45,bron='Hoogte en spaakaantal: CUBE en Newmen. Gewicht: richtwaarde. Luchtweerstand geschat uit de velghoogte.')]
