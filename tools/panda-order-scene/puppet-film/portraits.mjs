// Profile sections follow the photographed sculpt from crown to chin. Each section
// is swept all the way around, with local relief at the nose, cheeks and eye sockets.
import * as T from 'three';

const profiles = {
  panda: [[.07,.01],[.11,.12],[.15,.21],[.24,.30],[.36,.385],[.48,.43],[.61,.464],[.70,.46],[.79,.41],[.88,.30],[.935,.17],[.96,.014]],
  head: [[.015,.01],[.035,.11],[.09,.20],[.17,.265],[.26,.299],[.38,.307],[.48,.291],[.59,.287],[.7,.274],[.80,.25],[.89,.18],[.955,.091],[.972,.01]],
  stove: [[.038,.01],[.061,.12],[.12,.242],[.21,.325],[.34,.351],[.46,.352],[.57,.348],[.68,.333],[.78,.303],[.88,.23],[.955,.104],[.972,.01]],
  garnish: [[.027,.01],[.065,.14],[.13,.228],[.24,.319],[.35,.359],[.47,.36],[.58,.346],[.70,.302],[.80,.248],[.89,.171],[.955,.089],[.972,.01]]
};
const features = {
  panda:{center:.503, eye:[.341,.513,.100,.091], eye2:.660, nose:.566, scale:.83, height:.67, bottom:-.303, depth:.292, skin:'#eee0ca'},
  head:{center:.502,eye:[.389,.486,.066,.031],eye2:.630,nose:.615,scale:.728,height:.56,bottom:-.138,depth:.195,skin:'#c48157'},
  stove:{center:.511,eye:[.370,.444,.078,.037],eye2:.656,nose:.557,scale:.64,height:.52,bottom:-.12,depth:.187,skin:'#b47648'},
  garnish:{center:.507,eye:[.357,.492,.073,.042],eye2:.640,nose:.634,scale:.64,height:.52,bottom:-.12,depth:.18,skin:'#ca8d60'}
};
const g = (x,y,dx,dy) => Math.exp(-x*x/(2*dx*dx)-y*y/(2*dy*dy));
export function portrait(parent, role, texture){
  const f=features[role], panda=role==='panda', profile=profiles[role];
  const top=profile[0][0],end=profile.at(-1)[0], sections=70, sides=100;
  const curve=new T.SplineCurve(profile.map(([row,r])=>new T.Vector2(r,row)));
  const pos=[],uv=[],normalAngle=[],indices=[];
  for(let i=0;i<=sections;i++){
    const point=curve.getPoint(1-i/sections),row=point.y;
    const depth=Math.pow(Math.max(.0001,Math.sin(Math.PI*(row-top)/(end-top))),.45)*f.depth;
    for(let j=0;j<=sides;j++){
      const angle=2*Math.PI*j/sides,front=Math.cos(angle),x=point.x*Math.sin(angle),u=f.center+x;
      const cheek=g(u-f.eye[0],row-.64,.084,.085)+g(u-f.eye2,row-.64,.084,.085);
      const eye=g(u-f.eye[0],row-f.eye[1],.068,.042)+g(u-f.eye2,row-f.eye[1],.068,.042);
      const bridge=g(u-f.center,row-f.nose+.105,.033,.12),nose=g(u-f.center,row-f.nose,panda?.108:.047,panda?.081:.05);
      const chin=g(u-f.center,row-.78,.127,.091);
      const relief=Math.max(0,front)**2*(nose*(panda?.071:.058)+bridge*.019+cheek*.020-eye*.017+chin*.016);
      pos.push(x*f.scale,f.bottom+(end-row)/(end-top)*f.height,depth*front+relief);
      uv.push(u,1-row);normalAngle.push(front);
      if(i<sections&&j<sides){const a=i*(sides+1)+j;indices.push(a,a+1,a+sides+1,a+1,a+sides+2,a+sides+1);}
    }
  }
  const geo=new T.BufferGeometry();geo.setIndex(indices);
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setAttribute('frontAmount',new T.Float32BufferAttribute(normalAngle,1));geo.computeVertexNormals();
  const mat=new T.MeshStandardMaterial({map:texture,roughness:.92,envMapIntensity:.2});
  const lid={value:0};
  mat.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,{lid,skinBase:{value:new T.Color(f.skin)},eyeL:{value:new T.Vector2(f.eye[0],1-f.eye[1])},eyeR:{value:new T.Vector2(f.eye2,1-f.eye[1])},eyeRadii:{value:new T.Vector2(f.eye[2],f.eye[3])}});
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float frontAmount; varying float facing;').replace('#include <begin_vertex>','#include <begin_vertex>\nfacing=frontAmount;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
      varying float facing; uniform float lid; uniform vec3 skinBase; uniform vec2 eyeL,eyeR,eyeRadii;
      vec2 blinkUV(vec2 p,vec2 c){
        vec2 delta=(p-c)/eyeRadii;
        float span=sqrt(max(0.,1.-delta.x*delta.x));
        float top=span*.98, bottom=-span*.98, line=top-(top-bottom)*lid;
        if(abs(delta.x)>=1. || delta.y>=top || delta.y<=bottom) return p;
        float shift=delta.y>line ? mix(top,top+.16,(delta.y-line)/max(top-line,.001)) :
          mix(bottom,top,(delta.y-bottom)/max(line-bottom,.001));
        return mix(p,vec2(p.x,c.y+shift*eyeRadii.y),smoothstep(.0,.18,span));
      }`)
      .replace('#include <map_fragment>',`
        vec2 portraitUV=vMapUv;
        if(lid>.001){portraitUV=blinkUV(portraitUV,eyeL);portraitUV=blinkUV(portraitUV,eyeR);}
        vec4 painted=texture2D(map,portraitUV);
        float hairline=mix(.49,.76,smoothstep(-.92,.32,facing));
        vec3 back=${panda?'skinBase':'mix(skinBase,vec3(.033,.019,.015),smoothstep(hairline-.06,hairline+.04,vMapUv.y))'};
        diffuseColor.rgb*=mix(back,painted.rgb,smoothstep(-.31,.35,facing)*painted.a);
      `);
  };
  mat.customProgramCacheKey=()=>role+'-sculpt';
  const face=new T.Mesh(geo,mat);face.castShadow=face.receiveShadow=true;parent.add(face);
  return blink=>{lid.value=blink*.985;};
}
