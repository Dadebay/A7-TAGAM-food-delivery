import * as T from 'three';
import {portrait} from './portraits.mjs';
import {v, material, mesh, ellipsoid, line, box, rng} from '../studio.mjs';

export const group=(parent,p=[0,0,0])=>{const g=new T.Group(); parent.add(g);g.position.set(...p);return g;};
export const ball=ellipsoid;
export const skin=material('#cb875e',.78), dark=material('#34282b',.92);
export const cream=material('#f5e8cc',.9), gold=material('#e7a348',.58);
const rose=material('#da927b',.9);
const webbing=material('#685357',.96), fur=material('#f7ead8',.95);
const coal=material('#39313a',.96);
const apron=material('#315851',.89);
const saffron=material('#d3863d',.88), linen=material('#e7e0c9',.93), green=material('#8da786',.92);
const oxblood=material('#a84e37',.92);
function grain() {
  const c=document.createElement('canvas');c.width=c.height=192;
  const g=c.getContext('2d'),data=g.createImageData(192,192),r=rng(124);
  for(let i=0;i<data.data.length;i+=4){const k=85+Math.round(85*r());data.data.set([k,k,k,255],i);}
  g.putImageData(data,0,0);const tex=new T.CanvasTexture(c);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(3,2);return tex;
}
const nap=grain();
for(const m of [skin,cream,fur,coal,apron,saffron,linen,green,oxblood]){m.bumpMap=nap;m.bumpScale=m===skin?.0007:.0016;}
export function applyTextiles(felt) {
  felt.wrapS=felt.wrapT=T.RepeatWrapping;felt.repeat.set(2,1);
  for(const m of [fur,coal,webbing,cream,apron,saffron,linen,green,oxblood]){
    m.map=felt;m.bumpMap=felt;m.bumpScale=(m===fur||m===coal)?.012:.004;
  }
}
// Smooth closed sections, with separate breadth and depth for each sculpted ring.
export function form(parent,mat,p,rings) {
  const path=new T.CatmullRomCurve3(rings.map(([y,x,z])=>v(x,y,z)),false,'centripetal');
  const vertices=[],uv=[],idx=[],sides=48,rows=(rings.length-1)*4;
  for(let i=0;i<=rows;i++){
    const k=path.getPoint(i/rows);
    for(let j=0;j<=sides;j++){
      const a=j/sides*Math.PI*2;
      vertices.push(Math.max(.0004,k.x)*Math.sin(a),k.y,Math.max(.0004,k.z)*Math.cos(a));uv.push(j/sides,i/rows);
      if(i<rows&&j<sides){const n=i*(sides+1)+j;idx.push(n,n+1,n+sides+1,n+1,n+sides+2,n+sides+1);}
    }
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();
  return mesh(parent,geo,mat,p);
}
export function cord(parent,mat,pts,r){return line(parent,pts,mat,r);}
function patch(parent,mat,points,depth=.012){
  const sh=new T.Shape();sh.moveTo(...points[0]);
  for(const p of points.slice(1)) sh.bezierCurveTo(...p);
  const geo=new T.ExtrudeGeometry(sh,{depth,bevelEnabled:true,bevelThickness:.006,bevelSize:.006,bevelSegments:3,curveSegments:14});
  return mesh(parent,geo,mat);
}
// The animated skulls carry a complete sculpt, including the side and back.
function buildHead(parent,role,coat,texture){
  const panda=role==='panda',h=group(parent,panda?[0,1.075,.006]:[0,1.48,0]);
  const eyes=[portrait(h,role,texture)],ears=[];
  if(panda){
    for(const s of [-1,1]){
      const ear=group(h,[s*.265,.258,-.012]);ears.push(ear);
      const pinna=ball(ear,coal,[s*.022,.017,0],[.113,.114,.075]);pinna.rotation.z=-s*.28;
      ball(ear,webbing,[s*.024,.024,.052],[.067,.071,.026]);
    }
  }else{
    const shade=role==='stove'?material('#b47750'):skin;
    ball(h,shade,[0,-.13,0],[.094,.13,.098]);
    for(const s of [-1,1]){
      const ear=ball(h,shade,[s*.218,.092,.002],[.037,.059,.027]);ear.rotation.z=-s*.15;
      ball(h,rose,[s*.226,.093,.021],[.018,.032,.009]);
    }
    if(role!=='head'){
      const hat=group(h,[0,.326,-.011]);hat.rotation.z=role==='garnish'?.095:-.045;
      form(hat,role==='garnish'?cream:coat,[0,0,0],[[-.034,.223,.18],[.001,.241,.201],[.06,.247,.205],[.114,.197,.168],[.135,.001,.001]]);
      if(role==='garnish')for(let j=0;j<9;j++){
        const a=j*Math.PI*2/9;ball(hat,cream,[.147*Math.cos(a),.108,.117*Math.sin(a)],[.104,.092,.092]);
      }
    }
  }
  return {h,eyes,ears};
}
const up=v(0,1,0);
function axisPiece(parent,mat,r0,rm,r1){
  return form(parent,mat,[0,0,0],[[0,.002,.002],[.065,r0,r0],[.38,rm,rm],[.83,r1,r1],[.94,r1*.83,r1*.83],[1,.002,.002]]);
}
function pointBone(bone,a,b){
  const delta=b.clone().sub(a);
  bone.position.copy(a);bone.quaternion.setFromUnitVectors(up,delta.clone().normalize());bone.scale.y=delta.length();
}
// Solve in shoulder space with a two-link arm and a distinct grip marker.
function arm(parent,s,panda,coat){
  const anchor=v(s*(panda?.255:.23),panda?.705:1.307,.012);
  const l1=panda?.262:.374,l2=panda?.256:.355, thickness=panda?.108:.108;
  ball(parent,panda?coal:coat,anchor.toArray(),[thickness*.83,thickness*.83,thickness*.87]);
  const upper=axisPiece(parent,panda?coal:coat,thickness,thickness*1.0,thickness*.87);
  const lower=axisPiece(parent,panda?coal:skin,thickness*.83,thickness*.85,thickness*.51);
  const fold=ball(parent,panda?coal:coat,[0,0,0],[thickness*.88,thickness*.82,thickness*.91]);
  const hand=group(parent);const rad=panda?.082:.061;
  ball(hand,panda?coal:skin,[0,-.008,0],[rad,rad*.77,rad*.85]);
  for(let i=0;i<(panda?3:4);i++){
    const f=ball(hand,panda?coal:skin,[(i-(panda?1:1.5))*rad*.44,-.015,rad*.55],[rad*.265,rad*.35,rad*.53]);f.rotation.x=-.16;
  }
  const thumb=ball(hand,panda?webbing:skin,[-s*rad*.42,.009,rad*.48],[rad*.36,rad*.36,rad*.53]);
  const grip=group(hand,[0,.009,rad*.99]);
  const defaultQ=new T.Quaternion();
  function solve(targetWorld,poleWorld,close=1,orientation=defaultQ){
    parent.updateWorldMatrix(true,false);
    const inv=parent.getWorldQuaternion(new T.Quaternion()).invert();
    hand.quaternion.copy(inv).multiply(orientation);
    const tip=grip.position.clone().applyQuaternion(hand.quaternion);
    const wanted=parent.worldToLocal(targetWorld.clone()).sub(tip);
    const axis=wanted.clone().sub(anchor), dist=T.MathUtils.clamp(axis.length(),.085,l1+l2-.001);
    axis.normalize();const wrist=anchor.clone().addScaledVector(axis,dist);
    const pole=parent.worldToLocal(poleWorld.clone()).sub(anchor);pole.addScaledVector(axis,-pole.dot(axis)).normalize();
    const proj=(l1*l1-l2*l2+dist*dist)/(2*dist);
    const elbow=anchor.clone().addScaledVector(axis,proj).addScaledVector(pole,Math.sqrt(Math.max(0,l1*l1-proj*proj)));
    pointBone(upper,anchor,elbow);pointBone(lower,elbow,wrist);fold.position.copy(elbow);
    hand.position.copy(wrist);thumb.position.y=rad*(.11+(1-close)*.19);hand.updateWorldMatrix(true,true);
    return grip.getWorldPosition(v());
  }
  return {solve};
}
export function character(scene,role,texture){
  const panda=role==='panda';const root=group(scene), torso=group(root);
  const coat=role==='head'?saffron:role==='stove'?linen:green;
  if(panda){
    form(torso,fur,[0,0,0],[[.18,.04,.06],[.22,.209,.17],[.39,.307,.233],[.58,.318,.236],[.72,.254,.192],[.86,.125,.12]]);
    ball(torso,coal,[0,.735,-.008],[.289,.148,.187]);
    const scarf=form(torso,oxblood,[0,0,0],[[.757,.201,.164],[.80,.219,.174],[.849,.18,.148]]);
    const kerchief=patch(torso,oxblood,[[-.126,.083],[-.09,.01,-.025,-.057,.015,-.112],[.07,-.067,.123,.030,.154,.081],[.049,.055,-.057,.055,-.126,.083]]);
    kerchief.position.set(.012,.725,.181);kerchief.rotation.x=-.10;
    ball(torso,gold,[.062,.712,.210],[.020,.020,.008]);
    ball(torso,fur,[0,.324,-.22],[.083,.080,.072]);
  }else{
    const jacket=form(torso,coat,[0,0,0],[[.61,.183,.129],[.66,.231,.155],[.87,.252,.176],[1.13,.274,.170],[1.30,.307,.157],[1.37,.247,.14],[1.409,.11,.103]]);
    form(torso,role==='head'?dark:apron,[0,0,0],[[.43,.207,.151],[.47,.237,.164],[.70,.256,.182],[.86,.265,.190],[.902,.26,.181],[.915,.251,.177]]);
    for(const s of [-1,1]){
      if(role!=='head')cord(torso,apron,[[s*.083,1.39,.083],[s*.108,1.30,.149],[s*.119,1.144,.166],[s*.135,.96,.176]],.018);
      else for(let j=0;j<3;j++)ball(torso,dark,[s*.085,1.28-j*.105,.165],[.012,.012,.006]);
    }
    const flap=patch(torso,apron,[[-.14,.20],[-.144,.04,-.162,-.09,-.178,-.213],[-.081,-.237,.086,-.237,.178,-.213],[.16,-.08,.144,.07,.14,.2],[.075,.188,-.076,.188,-.14,.20]]);
    flap.position.set(0,1.032,.165);flap.rotation.x=-.075;flap.visible=role!=='head';
    if(role==='head'){
      const frontPanel=coat.clone();
      frontPanel.onBeforeCompile=sh=>{
        sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 cut;')
          .replace('#include <begin_vertex>','#include <begin_vertex>\ncut=position;');
        sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 cut;')
          .replace('#include <color_fragment>', `#include <color_fragment>
          float panel=(1.-smoothstep(-.066,-.061,cut.x+.028*(cut.y-1.0)))*smoothstep(-.02,.06,cut.z);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.049,.062,.060),panel);`);
      };
      jacket.material=frontPanel;
      cord(torso,dark,[[-.091,1.393,.088],[-.026,1.353,.148],[-.053,1.28,.170],[-.052,1.16,.175]],.009);
      cord(torso,dark,[[.112,1.393,.083],[.073,1.342,.148],[.020,1.355,.157]],.012);
    }
  }
  const head=buildHead(torso,role,coat,texture);
  const arms=[arm(torso,-1,panda,coat),arm(torso,1,panda,coat)];
  const feet=[-1,1].map(s=>{
    const hip=v(s*(panda?.15:.13),panda?.327:.74,-.013);
    const leg=axisPiece(root,panda?coal:dark,panda?.112:.109,panda?.116:.108,panda?.093:.076);
    const foot=ball(root,panda?coal:dark,[0,0,0],panda?[.130,.085,.167]:[.095,.071,.162]);
    return {s,hip,leg,foot};
  });
  function body({x,z,y=0,yaw=0,lean=0,tilt=0,pitch=0,turn=0,roll=0,blink=0,gazeX=0,gazeY=0,breath=0,steps=[0,0],lift=[0,0],footOffsets}){
    root.position.set(x,y,z);root.rotation.y=yaw;
    torso.position.y=breath;torso.rotation.set(lean,0,tilt);
    head.h.rotation.set(pitch,turn,roll);
    head.eyes.forEach(eye=>eye(blink,gazeX,gazeY));head.ears.forEach((e,i)=>e.rotation.z=(i?1:-1)*roll*.43);
    feet.forEach(({s,hip,foot,leg},i)=>{
      const f=footOffsets?footOffsets[i].clone():v(hip.x,panda?.079:.066,steps[i]+.043);
      f.y+=lift[i];foot.position.copy(f);foot.rotation.x=-lift[i]*1.45;
      const top=hip.clone();top.y+=breath;pointBone(leg,top,f);
    });
    root.updateWorldMatrix(true,true);
  }
  function point(x,y,z){return torso.localToWorld(v(x,y,z));}
  function hands(targets,grips=[1,1],rotations=[]){
    return arms.map((arm,i)=>arm.solve(targets[i],point((i?1:-1)*.59,panda?.31:role==='head'?.84:1.18,-.20),grips[i],rotations[i]));
  }
  return {root,torso,body,point,hands};
}
