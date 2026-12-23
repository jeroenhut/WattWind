// Oppervlakken van de fiets: lak met kleurvlakken en metaalvlokken, bandprofiel en fijne korrel op lint en rubber.
import * as T from 'three';
const BULT = `
  vec3 bult(vec3 n, float h, float sterk){ vec3 p=-vViewPosition, dx=dFdx(p), dy=dFdy(p); vec3 r1=cross(dy,n), r2=cross(n,dx); float d=dot(dx,r1); vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(d)*n-g*sterk); }
  float ruis3(vec3 p){ p=fract(p*.3183099+vec3(.71,.113,.419)); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }\n`;
const punt = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nout vec3 vOp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOp=position;'); };

export function lakSchil(U) {
  return s => {
    Object.assign(s.uniforms, U); punt(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nin vec2 rust; out vec2 vRust;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRust=rust;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nin vec3 vOp; in vec2 vRust; uniform vec4 uVlak[3]; uniform vec3 uVk[3]; uniform int uVn; uniform float uVlok;' + BULT)
      .replace('#include <color_fragment>', `#include <color_fragment>
        for(int i=0;i<3;i++){ if(i>=uVn) break; float d=dot(vRust,uVlak[i].xy)-uVlak[i].z, w=max(uVlak[i].w*.5,fwidth(d)*.7); float t=smoothstep(-w,w,d); if(uVlak[i].w>.02) t=clamp(t+(ruis3(floor(vOp*1400.))-.5)*.10*t*(1.-t)*4.,0.,1.); diffuseColor.rgb=mix(diffuseColor.rgb,uVk[i],t); if(uVlak[i].w<.005){ float l=1.-smoothstep(.0007,.0007+fwidth(d),abs(d+.0035)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.64,.66),l*.8); } }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float f=1.-smoothstep(.0002,.0011,length(fwidth(vOp))); if(uVlok>0.&&f>0.){ vec3 c=floor(vOp*3600.); vec3 v=vec3(ruis3(c),ruis3(c+17.),ruis3(c+41.))-.5; normal=normalize(normal+v*uVlok*f); } }`);
  };
}
lakSchil.uniforms = () => ({ uVlak: { value: [new T.Vector4(), new T.Vector4(), new T.Vector4()] }, uVk: { value: [new T.Color(), new T.Color(), new T.Color()] }, uVn: { value: 0 }, uVlok: { value: 0 } });
lakSchil.zet = (U, vlakken, lak) => { U.uVn.value = Math.min(3, vlakken.length); vlakken.slice(0, 3).forEach((v, i) => { U.uVlak.value[i].set(v[0], v[1], v[2], v[3]); U.uVk.value[i].set(v[4]); }); U.uVlok.value = lak === 'prisma' ? .16 : lak === 'glans' ? .05 : .03; };

// Band: raceband met glad loopvlak en fijne groeven op de schouder, of noppen (uNop) voor gravel. Lokale as = z.
export function bandProfiel(U) {
  return s => {
    Object.assign(s.uniforms, U); punt(s);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nin vec3 vOp; uniform float uNop,uBandR;' + BULT)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float r=length(vOp.xy), th=atan(vOp.y,vOp.x)*.34, z=vOp.z/uBandR, f=1.-smoothstep(.0005,.0022,length(fwidth(vOp))); float buiten=smoothstep(.3118+uBandR*1.02,.3118+uBandR*1.25,r), h=0.;
          if(uNop>.5){ float a=fract(th/.0088+.5*floor(vOp.z/.0072)), b=fract(vOp.z/.0072); h=smoothstep(.10,.22,a)*smoothstep(.90,.78,a)*smoothstep(.10,.24,b)*smoothstep(.90,.76,b)*.0016; }
          else { float g=abs(fract(th/.0062+abs(z)*1.25)-.5); h=-(1.-smoothstep(.07,.15,g))*smoothstep(.34,.42,abs(z))*(1.-smoothstep(.72,.80,abs(z)))*.0006; }
          normal=bult(normal,h*buiten*f,1.);
          float zij=abs(r-(.3118+uBandR*.30)); normal=bult(normal,(1.-smoothstep(.0003,.0009,zij))*.0005*f,1.); }`);
  };
}
export function korrel(maat, hoogte) {
  return s => { punt(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nin vec3 vOp;' + BULT).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    { float f=1.-smoothstep(${(maat * .12).toFixed(6)},${(maat * .5).toFixed(6)},length(fwidth(vOp))); vec3 q=vOp*${(6.2832 / maat).toFixed(1)}; float h=(sin(q.x+q.y)*sin(q.y-q.x)+sin(q.z*1.2+q.x)*.6)*${hoogte.toFixed(6)}; normal=bult(normal,h*f,1.); }`); };
}
