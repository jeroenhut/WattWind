// Huid, kleding en ogen: de materialen van de renner.
// Huid: kleurfoto + spierrelief en aders uit een anatomische atlas + porien, met licht dat in de huid doordringt (rood verder dan blauw).
import * as T from 'three';

export const STOF = `
  uniform float kMouw,kStof,kVrouw,kKraag;
  float bedekt(vec2 g, vec3 r){ float z=abs(r.z);
    if(kStof>1.5){ if(kVrouw<.5) return -1.; float vo=smoothstep(-.02,.02,r.x), ra=mix(.782,.762,vo)+1.6*z*z-1.1*max(0.,z-.070); return min(max(min(ra-r.y,r.y-.668),min(.0165-abs(z-.056-.10*max(0.,r.y-.78)),r.y-.74)),(.04-g.x)*.17); } // anatomische weergave: alleen de sporttop
    if(kStof<.5){ // fietskleding: shirt, broek en sokken
      float hals=(kKraag+.55*(-r.x)) - r.y; float d=min(min((kMouw-g.x)*.17,(.80-g.y)*.24),hals);
      return max(d,min(g.y-1.60,2.12-g.y)*.24); }
    float arm=(.04-g.x)*.17, s=min(min(.42-g.y,g.y+.30)*.24,arm); // sportbroek
    if(kVrouw>.5){ float voor=smoothstep(-.02,.02,r.x), rand0=mix(.782,.762,voor)+1.6*z*z-1.1*max(0.,z-.070); // sporttop met bandjes
      float lijf=min(rand0-r.y,r.y-.668), band=min(.0165-abs(z-.056-.10*max(0.,r.y-.78)),r.y-.74); s=max(s,min(max(lijf,band),arm)); }
    return s; }`;

const DUW = `
  vec2 helling(vec2 g, vec2 uv, float n){ vec2 a=dFdx(uv)*n, b=dFdy(uv)*n; return vec2(g.x*a.x-g.y*a.y, g.x*b.x-g.y*b.y); } // g = dh/dx, dh/dy per texel (y omlaag)
  vec3 duw(vec3 vp, vec3 n, vec2 dH, float fd){ vec3 sx=dFdx(vp), sy=dFdy(vp), r1=cross(sy,n), r2=cross(n,sx); float d=dot(sx,r1)*fd; vec3 g=sign(d)*(dH.x*r1+dH.y*r2); return normalize(abs(d)*n-g); }`;
const HITTE_F = `vec3 hitte(float t){ t=clamp(t/26.,0.,1.); vec3 a=vec3(.05,.10,.22),b=vec3(.10,.42,.55),c=vec3(.42,.70,.42),d=vec3(.96,.72,.22),e=vec3(.80,.16,.08); return t<.12?mix(a,b,t/.12):t<.32?mix(b,c,(t-.12)/.20):t<.62?mix(c,d,(t-.32)/.30):mix(d,e,(t-.62)/.38); }`;
const KOP_V = '#include <common>\nattribute vec2 aReg; attribute vec3 aRef; attribute vec2 aVet; varying vec2 vReg; varying vec3 vRef; varying vec2 vVet; varying vec2 vU;';
const LIJF_V = '#include <begin_vertex>\nvReg=aReg; vRef=aRef; vVet=aVet; vU=uv;';
// Omgevingsschaduw: hoeveel van de lucht boven een punt wordt afgedekt door romp, armen, benen en hoofd (afgeronde kegels)
export const NC = 20;
const AO_F = `
  varying vec3 vL,vNl; uniform vec4 kKegel[${NC * 2}]; uniform int kKegels;
  float dek(){ vec3 n=normalize(vNl)*(gl_FrontFacing?1.:-1.); float o=1.; for(int i=0;i<${NC};i++){ if(i>=kKegels) break; vec4 a=kKegel[i*2], b=kKegel[i*2+1]; vec3 d=b.xyz-a.xyz; float t=clamp(dot(vL-a.xyz,d)/dot(d,d),0.,1.); vec3 v=a.xyz+d*t-vL; float r=mix(a.w,b.w,t), l=length(v), c=dot(n,v)/l, q=min(1.,r/l); o*=1.-.92*q*q*smoothstep(-.05,1.,c); }
    float grond=.5-.5*n.y; o*=1.-.30*grond*exp(-vL.y*.0); return o; }`;
const AO_V = '#include <project_vertex>\nvL=transformed; vNl=objectNormal;';
const AO_L = '#include <aomap_fragment>\n{ float q=dek(); reflectedLight.indirectDiffuse*=pow(vec3(q),vec3(.82,1.,1.08)); reflectedLight.indirectSpecular*=q*q; reflectedLight.directDiffuse*=.62+.38*q; reflectedLight.directSpecular*=.45+.55*q; }';
const tegel = t => { t.wrapS = t.wrapT = T.RepeatWrapping; return t; };

export function huidMateriaal(k, tex) {
  const mat = new T.MeshPhysicalMaterial({ map: tex.male, roughness: .47, ior: 1.42, clearcoat: .16, clearcoatRoughness: .33, alphaToCoverage: true });
  tegel(tex.porie);
  mat.userData.basis = s => {
    Object.assign(s.uniforms, { kMouw: k.mouw, kStof: k.stof, kVrouw: k.vrouw, kKraag: k.kraag, kBroek: k.broek, kHuid: k.huid, kSpier: k.spier, kAder: k.ader, kWeergave: k.weergave, kBlos: k.blos, kKies: k.kies, kKegel: k.kegel, kKegels: k.kegels, tRelief: { value: tex.relief }, tPorie: { value: tex.porie }, tEc: { value: tex.ecorche } });
    s.vertexShader = s.vertexShader.replace('#include <common>', KOP_V + ' varying vec3 vL,vNl; attribute float aGroep; varying float vGr; uniform float kKies;').replace('#include <begin_vertex>', LIJF_V + ' vGr=(kKies>.5&&abs(aGroep-kKies)<.5)?1.:0.;').replace('#include <project_vertex>', AO_V);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vReg; varying vec3 vRef; varying vec2 vVet; varying vec2 vU; varying float vGr; uniform vec3 kBroek,kHuid; uniform float kSpier,kAder,kWeergave,kBlos,kKies; uniform sampler2D tRelief,tPorie,tEc; float gStof; vec3 gNz; float gHol; vec3 gRel; vec3 gPor;
      ${DUW}${AO_F}
      ${HITTE_F}
      ${STOF}`)
      .replace('#include <map_fragment>', `float dk=bedekt(vReg,vRef); if(dk>.011) discard; if(kStof<.5&&vReg.y>1.94) discard;
        #include <map_fragment>
        gRel=texture2D(tRelief,vU).rgb; gPor=texture2D(tPorie,vU*31.).rgb*.62+texture2D(tPorie,vU*13.+.37).rgb*.38; gStof=0.;
        float dun=exp(-pow(vVet.x/2.7,1.4))*kAder; gHol=clamp(-vVet.y/5.,0.,1.);
        if(kWeergave<.5){
          diffuseColor.rgb*=kHuid; float ad=gRel.b*dun; diffuseColor.rgb*=mix(vec3(1.),vec3(.80,.93,.98),ad*.75);
          float zon=0.; if(kStof<.5||kStof>.5){ zon=smoothstep(kMouw-.012,kMouw+.012,vReg.x)*(1.-smoothstep(1.92,1.99,vReg.x)); zon=max(zon,smoothstep(.785,.812,vReg.y)*(1.-smoothstep(1.57,1.61,vReg.y))); } // wielrennersbruin
          diffuseColor.rgb*=mix(vec3(1.),vec3(.86,.78,.70),zon*.62); diffuseColor.rgb*=mix(vec3(1.),vec3(1.05,.88,.84),kBlos*smoothstep(.80,.93,vRef.y));
          diffuseColor.rgb*=mix(vec3(1.),vec3(.90,.76,.70),gHol*.45*exp(-vVet.x/7.)); diffuseColor.rgb*=.955+.09*gPor.b;
          if(kStof<.5){ float w=max(fwidth(vReg.x),1e-4); gStof=smoothstep(1.95-w,1.95+w,vReg.x)*(1.-smoothstep(2.46-w,2.46+w,vReg.x)); diffuseColor.rgb=mix(diffuseColor.rgb,kBroek,gStof); }
        } else if(kWeergave<1.5){ diffuseColor.rgb=texture2D(tEc,vU).rgb; diffuseColor.rgb=pow(diffuseColor.rgb,vec3(2.2)); diffuseColor.rgb*=1.-.45*gHol; if(kKies>.5) diffuseColor.rgb=mix(diffuseColor.rgb*.42+vec3(dot(diffuseColor.rgb,vec3(.3)))*.25,diffuseColor.rgb*1.5+vec3(.10,.035,.0),smoothstep(.25,.7,vGr)); }
        else { diffuseColor.rgb=hitte(vVet.x)*(.92+.08*gPor.b); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor+(.5-gPor.b)*.16-.05*gHol,.82,gStof); if(kWeergave>.5) roughnessFactor=kWeergave<1.5?.36:.7;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        gNz=normal; { float a=kWeergave<.5?kSpier*exp(-pow(vVet.x/6.4,1.5)):kWeergave<1.5?1.:.12; vec2 g=(gRel.rg-.5019608)*1.6*a*.001; vec2 dH=helling(g,vU,2048.); // fijn spierrelief in meters
          float ad=kWeergave<.5?exp(-pow(vVet.x/2.7,1.4))*kAder*.00095:0.; dH+=vec2(dFdx(gRel.b),dFdy(gRel.b))*ad;
          normal=duw(-vViewPosition,normal,dH,faceDirection); gNz=normalize(mix(gNz,normal,.55));
          float dicht=clamp(1.6-length(vViewPosition)*.42,0.,1.)*(1.-gStof); vec2 p=(gPor.rg-.5019608)*vec2(.000030)*(kWeergave<.5?1.:.6); normal=duw(-vViewPosition,normal,helling(p,vU*31.,512.)*(.25+.75*dicht),faceDirection); }`)
      .replace('#include <clearcoat_normal_fragment_begin>', '#include <clearcoat_normal_fragment_begin>\nclearcoatNormal=normalize(mix(gNz,normal,.6));')
      .replace('#include <lights_physical_pars_fragment>', T.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', `
        { vec3 L=directLight.direction, w=kWeergave<.5?vec3(.21,.09,.05)*(1.-gStof):vec3(.05); vec3 nl=vec3(dot(normalize(mix(geometryNormal,gNz,.95)),L),dot(normalize(mix(geometryNormal,gNz,.6)),L),dot(normalize(mix(geometryNormal,gNz,.35)),L));
          vec3 d=clamp((nl+w)/((1.+w)*(1.+w)),0.,1.); reflectedLight.directDiffuse+=directLight.color*d*BRDF_Lambert(material.diffuseColor); }`))
      .replace('#include <lights_fragment_begin>', T.ShaderChunk.lights_fragment_begin.replace(/directLight\.color \*= \( directLight\.visible && receiveShadow \) \? (getShadow\([^;]*\)) : 1\.0;/g, `{ float sc=(directLight.visible&&receiveShadow)?$1:1.0; float nl=dot(gNz,directLight.direction); sc=mix(sc,1.,smoothstep(.06,-.10,nl)*.5); directLight.color*=pow(vec3(sc),vec3(.88,1.,1.05)); }`))
      .replace('#include <aomap_fragment>', AO_L + '\n{ float ao=1.-.38*gHol*(kWeergave>.5&&kWeergave<1.5?1.:exp(-vVet.x/8.)); reflectedLight.indirectDiffuse*=pow(vec3(ao),vec3(.8,1.,1.1)); reflectedLight.indirectSpecular*=ao; }');
  };
  mat.onBeforeCompile = s => mat.userData.basis(s); return mat;
}

export function stofMateriaal(k, tex) {
  const mat = new T.MeshPhysicalMaterial({ roughness: .62, sheen: .45, sheenRoughness: .42, sheenColor: new T.Color('#aab4bb'), side: T.DoubleSide, alphaToCoverage: true });
  tegel(tex.tricot);
  mat.userData.basis = s => {
    Object.assign(s.uniforms, { kMouw: k.mouw, kStof: k.stof, kVrouw: k.vrouw, kKraag: k.kraag, kTrui: k.trui, kAccent: k.accent, kBroek: k.broek, kSpier: k.spier, kPlooi: k.plooi, kWeergave: k.weergave, kKegel: k.kegel, kKegels: k.kegels, tRelief: { value: tex.relief }, tTricot: { value: tex.tricot }, tPlooi: { value: tex.plooi } });
    s.vertexShader = s.vertexShader.replace('#include <common>', KOP_V + ' varying vec3 vL,vNl;').replace('#include <begin_vertex>', LIJF_V).replace('#include <project_vertex>', AO_V);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vReg; varying vec3 vRef; varying vec2 vVet; varying vec2 vU; uniform vec3 kTrui,kAccent,kBroek; uniform float kSpier,kPlooi,kWeergave; uniform sampler2D tRelief,tTricot,tPlooi; float gNaad,gRomp; vec3 gPl;
      float rand(float a,float g){ float w=max(fwidth(a),1e-4); return smoothstep(g-w,g+w,a); }
      float lijn(float a,float b){ float w=max(fwidth(a),1e-4); return 1.-smoothstep(b,b+w*1.3,abs(a)); }
      ${DUW}${AO_F}${HITTE_F}${STOF}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float d=bedekt(vReg,vRef), fw=max(fwidth(d),1e-5); diffuseColor.a=clamp(d/fw+.5,0.,1.); if(diffuseColor.a<=.01) discard; float arm=vReg.x, been=vReg.y, romp=1.-rand(arm,.0); vec3 c; gNaad=0.; gRomp=romp; gPl=texture2D(tPlooi,vU).rgb; float z=vRef.z;
        if(kStof<.5){
          float sh=(1.-rand(been,-.42)*romp); c=mix(kTrui,kBroek,1.-sh);
          c=mix(c,kAccent,(rand(vRef.y,.652)-rand(vRef.y,.690))*romp); c=mix(c,kTrui*.4,(rand(vRef.y,.697)-rand(vRef.y,.7005))*romp);
          c=mix(c,kAccent,rand(arm,kMouw-.10)); c=mix(c,kAccent,(rand(been,.68)-rand(been,.74))*step(been,1.));
          c=mix(c,kTrui,rand(been,1.2)); c=mix(c,kAccent,(rand(been,1.62)-rand(been,1.67)));
          float voor=step(0.,vRef.x), rits=lijn(z,.0022)*voor*sh*romp; // rits, zijnaden, achterzakken, broeknaden
          c=mix(c,vec3(.035),rits); gNaad=max(gNaad,lijn(z,.0062)*voor*sh*romp*.7);
          float zy=sh*romp*(1.-voor)*step(.592,vRef.y)*step(vRef.y,.690), zak=max(lijn(abs(abs(z)-.030),.0010)*zy,max(lijn(abs(z)-.088,.0010)*zy,lijn(vRef.y-.690,.0014)*step(abs(z),.088)*(1.-voor)*romp*sh)); gNaad=max(gNaad,zak); c*=1.-.35*zak;
          float bn=rand(been,.05)*(1.-rand(been,.8)); float nd=lijn(vRef.x-.012-.02*been,.0009)*bn*step(been,1.); gNaad=max(gNaad,nd); c*=1.-.3*nd;
          float mn=lijn(arm-.02,.006)*sh; c*=1.-.22*mn; gNaad=max(gNaad,mn*.8);
        } else { c=kBroek; c=mix(c,kAccent,(rand(been,-.30)-rand(been,-.255))*step(been,.0)*step(-.5,been)); }
        c*=mix(.5,1.,smoothstep(.0,.0045,d)); vec3 t=texture2D(tTricot,vU*46.).rgb; c*=.90+.18*t.b; c*=.93+.14*gPl.b; if(kWeergave>1.5) c=hitte(vVet.x)*(.90+.12*t.b); else if(kWeergave>.5) c=vec3(.045)*(.8+.4*t.b); diffuseColor.rgb=c; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+(texture2D(tTricot,vU*46.).b-.5)*.2,.3,1.);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 r=texture2D(tRelief,vU).rgb; vec2 dH=helling((r.rg-.5019608)*1.6*kSpier*.36*exp(-pow(vVet.x/6.5,1.5))*.001,vU,2048.); dH+=helling((gPl.rg-.5019608)*.8*1.5*kPlooi*.001,vU,1024.); dH+=vec2(dFdx(gNaad),dFdy(gNaad))*.0007;
          float dicht=clamp(1.5-length(vViewPosition)*.36,0.,1.); dH+=helling((texture2D(tTricot,vU*46.).rg-.5019608)*.000055*dicht,vU*46.,256.); normal=duw(-vViewPosition,normal,dH,faceDirection); }`)
      .replace('#include <aomap_fragment>', AO_L);
  };
  mat.onBeforeCompile = s => mat.userData.basis(s); return mat;
}
