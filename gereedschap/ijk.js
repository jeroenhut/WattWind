const doel={tops:.368,hoods:.330,drops:.307,aerohoods:.272,dropslaag:.282,opzet:.264};w.S.vet=0;const uit={A:{},cd:{},tabel:[]};
w.wijzig({fiets:'cube-attain-c62-slx-2025',wielen:'',maat:'56',geslacht:'m',lengte:178,gewicht:75,helm:'race',kleding:'race'});
const wd=.0480,ww=.0256;
for(const k in doel){w.S.houding=k;w.S.elleboog=0;w.S.hoofd=0;await w.opbouw();const m=w.meet();uit.A[k]=+m.renner.toFixed(4);uit['romp_'+k]=+(90-w.renner.romphoek).toFixed(1);const r=doel[k]-wd-ww-(k=='opzet'?.002:0);uit.cd[k]=+(r/m.renner).toFixed(4);}
uit.H={};for(const h of ['hoods','drops','opzet']){for(const he of ['race','aero','tt']){Object.assign(w.S,{geslacht:'m',lengte:178,gewicht:75,houding:h,helm:he,maat:'56'});await w.opbouw();uit.H[h+'_'+he]=+w.meet().renner.toFixed(4);}}w.S.helm='race';const M=[];for(const [g,l,kg] of [['m',178,65],['m',178,85],['m',190,85],['m',165,60],['v',168,55],['v',168,62],['v',175,68],['m',178,100]]){w.S.geslacht=g;w.S.lengte=l;w.S.gewicht=kg;w.S.houding='hoods';w.S.maat='auto';await w.opbouw();M.push([g,l,kg,+w.meet().renner.toFixed(4),0,+(90-w.renner.romphoek).toFixed(1),+w.fiets.zadelH.toFixed(3)]);}
uit.M=M;return uit;
