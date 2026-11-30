import * as T from 'three';
import { ease, progress, v } from './studio.mjs';

// Landmarks are normalized from the top-left of each rendered pose.
// The camera only sees the actors above the pass. Give the cloth, head, arms
// and fingertips different depths and bind their movement to those landmarks.
const receive = {
  center: .51, width: 1.40, top: 2.33, height: 1.42,
  neck: [.49,.325], shoulder: [.27,.35], elbow: [.20,.56], hand: [.095,.525],
  grip: [.060,.508], index: [.046,.477], thumb: [.100,.553],
  freeElbow: [.844,.60], freeHand: [.69,.775], eyes: [[.405,.212],[.490,.198]]
};
const relay = {
  center: .46, width: 1.40, top: 2.33, height: 1.42,
  neck: [.422,.317], shoulder: [.185,.339], elbow: [.14,.60], hand: [.29,.44],
  grip: [.331,.402], index: [.327,.380], thumb: [.337,.420],
  freeElbow: [.74,.57], freeHand: [.89,.485], eyes: [[.396,.174],[.468,.149]]
};
const readSlip = {
  center:.46,width:1.39,top:2.33,height:1.42,
  neck:[.417,.335],shoulder:[.176,.353],elbow:[.15,.615],hand:[.274,.453],
  grip:[.342,.403],index:[.330,.390],thumb:[.340,.413],
  freeElbow:[.742,.604],freeHand:[.885,.490],eyes:[]
};
const stove = {
  center: .48, width: .99, top: 2.46, height: 1.49, neck: [.417,.216],
  shoulder: [.521,.280], elbow: [.727,.503], hand: [.929,.481],
  grip: [.952,.486], index: [.950,.468], thumb: [.951,.50],
  freeElbow: [.085,.530], freeHand: [.602,.618], eyes: []
};
const smooth = T.MathUtils.smoothstep;
function oval(u,y,point,rx,ry) {
  const r = Math.hypot((u-point[0])/rx,(y-point[1])/ry);
  return 1-smooth(r,.52,1.45);
}
function limbWeight(u,y,a,b,width) {
  const dx=b[0]-a[0], dy=b[1]-a[1];
  const along=T.MathUtils.clamp(((u-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy),0,1);
  return oval(u,y,[a[0]+along*dx,a[1]+along*dy],width,width*.75);
}
function bind(u,y,s) {
  const headWeight=(1-smooth(y,s.neck[1]-.115,s.neck[1]+.080)) *
    (1-smooth(Math.abs(u-s.neck[0]),.24,.37));
  const hand=oval(u,y,s.hand,.12,.072);
  const forearm=limbWeight(u,y,s.elbow,s.hand,.106);
  const elbow=oval(u,y,s.elbow,.146,.102);
  const upper=limbWeight(u,y,s.shoulder,s.elbow,.13);
  const wrist=Math.max(hand,oval(u,y,s.grip,.084,.067),forearm*.81,elbow*.39,upper*.15);
  const free=Math.max(oval(u,y,s.freeHand,.137,.094),
    limbWeight(u,y,s.freeElbow,s.freeHand,.112)*.79,oval(u,y,s.freeElbow,.14,.095)*.46);
  const chest=(1-smooth(y,.66,.96)) * smooth(y,.16,.41);
  const index=oval(u,y,s.index,.052,.026), thumb=oval(u,y,s.thumb,.052,.027);
  const faceForward=s===stove ? -.040 : .033;
  const fingertipDepth=s===stove ? 0 : .086*oval(u,y,s.grip,.090,.065);
  const depth=fingertipDepth+.046*Math.cos((u-s.center)*Math.PI*1.4) +
    headWeight*(faceForward+.029*Math.exp(-((u-s.neck[0])**2/.026))) +
    (s===stove ? -.44 : .19)*wrist+.082*free+.010*index;
  return {
    x:(u-s.center)*s.width,y:s.top-y*s.height,z:depth,
    headWeight,wrist,free,chest,index,thumb,
    shoulder:Math.max(upper*.34,chest*.1),
    tip: Math.max(index,thumb,hand*.55)
  };
}
function deform(out,b,s,m) {
  const nx=(s.neck[0]-s.center)*s.width, ny=s.top-s.neck[1]*s.height;
  const hx=b.x-nx, hy=b.y-ny, hz=b.z-.025;
  // Rotate around the neck and keep the back and apron planted.
  const turnedX=hx*m.cy+hz*m.sy, turnedZ=hz*m.cy-hx*m.sy;
  const headY=hy*m.cp-turnedZ*m.sp, headZ=hy*m.sp+turnedZ*m.cp;
  const w=b.headWeight, upperBody=Math.max(w,b.chest*.93,b.shoulder,b.wrist*.68,b.free*.68);
  return out.set(
    b.x + w*(turnedX*m.cr-headY*m.sr-hx) + upperBody*m.leanX + b.wrist*m.reachX + b.free*m.cueX,
    b.y + w*(turnedX*m.sr+headY*m.cr-hy) + upperBody*m.lift + b.wrist*m.reachY + b.free*m.cueY
      + (b.thumb-b.index)*m.pinch + b.shoulder*m.shoulderLift,
    b.z + w*(headZ-hz) + upperBody*m.leanZ + b.wrist*m.reachZ + b.free*m.cueZ + b.tip*m.rollHand
  );
}
function motion(yaw,pitch,roll,offsets) {
  return {cy:Math.cos(yaw),sy:Math.sin(yaw),cp:Math.cos(pitch),sp:Math.sin(pitch),
    cr:Math.cos(roll),sr:Math.sin(roll),...offsets};
}
function actor(texture,s) {
  const group=new T.Group();
  const geo=new T.PlaneGeometry(1,1,76,104);
  const xyz=geo.attributes.position, uv=geo.attributes.uv;
  const bindings=Array.from({length:xyz.count},(_,i)=>bind(uv.getX(i),1-uv.getY(i),s));
  const blink={value:0};
  // The artwork already contains key and fill. Use it directly so a moving
  // shoulder does not create an extra dark crease in the baked coat fabric.
  const mat=new T.MeshBasicMaterial({map:texture,alphaTest:.42,side:T.DoubleSide});
  if(s.eyes.length){
    const [l,r]=s.eyes.map(([x,y])=>'vec2('+x+', '+(1-y)+')');
    mat.onBeforeCompile=shader=>{
      shader.uniforms.blinkClosure=blink;
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>',
        '#include <common>\nuniform float blinkClosure;')
        .replace('#include <map_fragment>', `
          vec2 sourceUv=vMapUv;
          vec2 eyeDelta=sourceUv-(sourceUv.x<${(s.eyes[0][0]+s.eyes[1][0])/2}?${l}:${r});
          float eyelid=1.0-smoothstep(.42,1.0,length(eyeDelta/vec2(.034,.012)));
          sourceUv.y+=.011*eyelid*blinkClosure;
          diffuseColor*=texture2D(map,sourceUv);
        `);
    };
    mat.customProgramCacheKey=()=>s===receive?'receiving-eyes':'relay-eyes';
  }
  const mesh=new T.Mesh(geo,mat);
  mesh.castShadow=true;mesh.receiveShadow=false;mesh.frustumCulled=false;
  group.add(mesh);
  const gripBind=bind(...s.grip,s), working=v(), grip=v();
  function pose(m,closure) {
    for(let i=0;i<bindings.length;i++){
      deform(working,bindings[i],s,m);xyz.setXYZ(i,working.x,working.y,working.z);
    }
    xyz.needsUpdate=true;
    blink.value=closure;
    deform(grip,gripBind,s,m);
    group.updateWorldMatrix(true,false);
    return group.localToWorld(grip);
  }
  return {group,pose};
}

export function orderChef(receivingImage,readingImage,relayingImage) {
  const root=new T.Group(), receiving=actor(receivingImage,receive),
    reading=actor(readingImage,readSlip), relaying=actor(relayingImage,relay);
  root.add(receiving.group,reading.group,relaying.group);
  root.position.set(1.75,0,-.49);
  function pose(t,shot) {
    const readingShot=shot==='read', cueShot=shot==='team';
    const active=readingShot?reading:cueShot?relaying:receiving;
    for(const take of [receiving,reading,relaying]) take.group.visible=take===active;
    const reach=ease(progress(t,6.10,7.50));
    const gather=ease(progress(t,7.62,8.73));
    const scan=Math.sin(progress(t,8.18,9.44)*Math.PI);
    const eyeTurn=ease(progress(t,9.08,9.82)), shoulders=ease(progress(t,9.38,10.24));
    const signal=ease(progress(t,9.59,10.53))*(1-.68*ease(progress(t,10.75,11.83)));
    const nod=Math.sin(progress(t,10.77,11.58)*Math.PI);
    const breathe=Math.sin(t*2.54+.35), extent=reach*(1-gather);
    root.rotation.y=.12-.24*reach+.18*gather+.36*shoulders;
    const m=motion(-.13*extent+.25*eyeTurn,.026*breathe+.19*scan+.102*nod,
      .014*breathe+.065*extent-.065*signal,{
        leanX:-.071*extent+.061*shoulders, leanZ:.081*extent+.031*scan,
        lift:.010*breathe-.065*extent-.025*scan+.024*shoulders,
        shoulderLift:.022*extent+.025*signal,
        reachX:-.11*extent+.043*gather-.023*scan,
        reachY:-.041*extent+.030*gather-.046*scan-.024*shoulders,
        reachZ:.33*extent+.10*gather+.035*scan,
        pinch:.008*ease(progress(t,7.48,7.85)),rollHand:.020*scan,
        cueX:cueShot?-.095+.24*signal:.022*extent,
        cueY:cueShot?-.07+.208*signal:.024*scan,
        cueZ:.095*signal
      });
    const grip=active.pose(m,0);
    return {grip,yaw:.035-.13*scan-.12*shoulders,tilt:-.07-.20*scan+.05*shoulders};
  }
  return {root,pose,standingHeight:2.30};
}

export function kitchenCook(image) {
  const body=actor(image,stove),root=body.group;
  root.position.set(3.09,0,-.72);
  function pose(t,stir) {
    const listen=ease(progress(t,9.48,10.04))*(1-ease(progress(t,10.28,10.83)));
    const response=Math.sin(progress(t,10.02,10.72)*Math.PI);
    const backAtWork=ease(progress(t,10.58,11.34));
    const radius=1-.76*listen+.19*backAtWork;
    root.rotation.y=-.035-.26*listen;
    return body.pose(motion(-.27*listen,.058*Math.cos(stir)+.105*response,.042*Math.sin(stir),{
      leanX:.029*Math.sin(stir)*radius-.047*listen,leanZ:-.037+.027*Math.cos(stir),
      lift:.018*Math.sin(stir-.33)+.015*listen,shoulderLift:.026*Math.sin(stir-.46),
      reachX:.132*Math.cos(stir)*radius,reachY:.038*Math.cos(stir+.7)+.051*listen,
      reachZ:.098*Math.sin(stir)*radius-.027*backAtWork,
      cueX:.02*Math.sin(stir+.5),cueY:.014*Math.cos(stir),cueZ:0,pinch:0,rollHand:.014*Math.cos(stir)
    }),0);
  }
  return {root,pose};
}

const garnishPose = {
  center:.51, width:.97, top:2.50, height:1.46, neck:[.53,.35],
  shoulder:[.30,.40], elbow:[.17,.607], hand:[.112,.480],
  grip:[.139,.54], index:[.115,.519], thumb:[.148,.51],
  freeElbow:[.84,.67], freeHand:[.76,.78], eyes:[]
};
export function finishingChef(image) {
  const body=actor(image,garnishPose), root=body.group;
  root.position.set(4.05,0,-.44);
  function pose(t) {
    const notice=ease(progress(t,9.48,10.04))*(1-ease(progress(t,10.18,10.83)));
    const present=ease(progress(t,10.15,10.72))*(1-ease(progress(t,11.85,12.40)));
    const shake=Math.sin((t-10.70)*16)*ease(progress(t,10.65,10.77))*(1-ease(progress(t,11.34,11.54)));
    root.rotation.y=-.11-.16*notice+.085*present;
    return body.pose(motion(-.17*notice,.034+.095*present,.022*Math.sin(t*2)-.032*notice,{
      leanX:-.032*present,leanZ:.045*present,lift:.009*Math.sin(t*2.3)-.027*present,
      shoulderLift:.023*notice+.014*shake,
      reachX:.025*shake+.037*present,reachY:-.116*present+.030*shake,reachZ:.17*present,
      cueX:.040*present,cueY:.036*present,cueZ:.025*present,pinch:.006*shake,rollHand:.012*shake
    }),0);
  }
  return {root,pose};
}
