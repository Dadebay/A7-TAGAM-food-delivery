import * as T from 'three';
import { v, ease, progress } from './studio.mjs';

const size = 1.56;
const front = {
  neck:[.48,.48],
  leftPaw:[.445,.580], rightPaw:[.740,.578], leftFoot:[.407,.931], rightFoot:[.581,.933], grip:[.60,.606]
};
const side = {
  neck:[.47,.478],
  leftPaw:[.678,.595], rightPaw:[.810,.540], leftFoot:[.302,.924], rightFoot:[.688,.866], grip:[.765,.567]
};
const pulse=(x,center,width)=>1-ease(Math.min(1,Math.abs(x-center)/width));
function oval(u,y,[cx,cy],rx,ry) {
  return 1-T.MathUtils.smoothstep(Math.hypot((u-cx)/rx,(y-cy)/ry),.57,1.5);
}

// Each illustrated pose is draped over a shallow mesh. The hips and neck
// rotate about different pivots, while the paws and feet have local weights.
function puppet(texture, pose) {
  const geometry=new T.PlaneGeometry(1,1,88,96), uv=geometry.attributes.uv;
  const coords=geometry.attributes.position;
  function bind(u,y) {
    const chest=Math.sin(Math.PI*T.MathUtils.clamp(1-y,0,1));
    const paws=[pose.leftPaw,pose.rightPaw].map(p=>oval(u,y,p,.105,.085));
    const feet=[pose.leftFoot,pose.rightFoot].map(p=>oval(u,y,p,.130,.095));
    const head=1-T.MathUtils.smoothstep(y,.42,.542);
    const dome=Math.sqrt(Math.max(0,1-((u-.49)/.55)**2));
    return {x:(u-.49)*size, y:(.985-y)*size, z:.09*dome*chest+.055*head+.09*Math.max(...paws),
      head,paws,feet,chest,scarf:oval(u,y,[.262,.54],.09,.10)};
  }
  const weights=Array.from({length:uv.count},(_,i)=>bind(uv.getX(i),1-uv.getY(i)));
  const hand=bind(...pose.grip), out=v(), grip=v();
  const mat=new T.MeshStandardMaterial({map:texture,alphaTest:.39,color:'#cdc6be',
    emissiveMap:texture,emissive:0xffffff,emissiveIntensity:.42,roughness:1,side:T.DoubleSide});
  const mesh=new T.Mesh(geometry,mat);
  mesh.castShadow=true;mesh.frustumCulled=false;
  const neckX=(pose.neck[0]-.49)*size, neckY=(.985-pose.neck[1])*size;
  function deform(p,w,m) {
    const dx=w.x-neckX,dy=w.y-neckY;
    const pawX=(w.paws[0]-w.paws[1])*m.clap*.163;
    const pawY=Math.max(...w.paws)*m.reach;
    p.set(w.x+w.head*(dx*(m.cos-1)-dy*m.sin)+pawX+(w.feet[0]-w.feet[1])*m.stepX+
        w.chest*m.sway+w.scarf*m.scarf,
      w.y+w.head*(dx*m.sin+dy*(m.cos-1))+pawY+
        w.feet[0]*m.liftLeft+w.feet[1]*m.liftRight,
      w.z+w.head*m.nod*dy+w.paws[0]*.018*m.clap);
    return p;
  }
  function update(m) {
    for(let i=0;i<weights.length;i++){
      deform(out,weights[i],m); coords.setXYZ(i,out.x,out.y,out.z);
    }
    coords.needsUpdate=true;geometry.computeVertexNormals();
    return mesh.localToWorld(deform(grip,hand,m));
  }
  return {mesh,update};
}

export function createPanda(clapImage, carryImage) {
  const root=new T.Group(), body=new T.Group();
  const greeting=puppet(clapImage,front), walking=puppet(carryImage,side);
  root.add(body); body.add(greeting.mesh,walking.mesh);
  function pose({time:t, distance, strideWeight, handoff, carrying}) {
    const hop=Math.sin(Math.PI*progress(t,3.66,4.11));
    const crouch=pulse(t,3.63,.13)+.67*pulse(t,4.14,.11);
    const clap=pulse(t,3.61,.16)+pulse(t,3.89,.16);
    const step=distance/.82*Math.PI*2;
    root.position.y=.185*hop+.027*Math.abs(Math.sin(step))*strideWeight;
    body.scale.set(1+.056*crouch-.024*hop,1-.083*crouch+.040*hop,1);
    const tilt=.027*Math.sin(t*2.4)+.112*Math.sin((t-3.37)*10.4)*pulse(t,3.86,.56);
    body.rotation.z=.026*Math.sin(step)*strideWeight;
    const motion={
      sin:Math.sin(tilt), cos:Math.cos(tilt), nod:.075*Math.sin(t*2.7)+.10*clap,
      clap:carrying?0:clap,reach:.023*Math.cos(t*3)+.078*clap+.11*handoff,
      stepX:.077*Math.sin(step)*strideWeight,
      liftLeft:.078*Math.max(0,Math.sin(step))*strideWeight,
      liftRight:.078*Math.max(0,-Math.sin(step))*strideWeight,
      sway:.014*Math.sin(t*2.8),scarf:.017*Math.sin(t*7.4)*(.25+strideWeight+hop)
    };
    greeting.mesh.visible=!carrying;walking.mesh.visible=carrying;
    const hand=(carrying?walking:greeting).update(motion);
    return {hand,hop,clap};
  }
  return {root,pose};
}
