import * as T from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {v,box,ellipsoid as ball,material,contactShadow,mix} from '../studio.mjs';
import {character,group,cord as line,applyTextiles} from './model.mjs';
import {home,street,kitchen} from './sets.mjs';
import {orderSlip,flightRotation} from './slip.mjs';
import {createSoundtrack} from '../soundtrack.mjs';

import {checkCounter} from './clearance.mjs';

export const duration=18.4;
const capture=new URLSearchParams(location.search).has('capture');
await new FontFace('Gilroy','url(/fonts/Gilroy-Bold.ttf)').load().then(f=>document.fonts.add(f));
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:capture,powerPreference:'high-performance'});
renderer.setPixelRatio(capture?1:Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.00;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
document.body.append(renderer.domElement);
const cam=new T.PerspectiveCamera(36,innerWidth/innerHeight,.04,65);
const pmrem=new T.PMREMGenerator(renderer),lighting=new RoomEnvironment(),env=pmrem.fromScene(lighting,.045);
pmrem.dispose();lighting.dispose();
function stage(bg,key,ambient=1){
  const sc=new T.Scene();sc.background=new T.Color(bg);
  sc.environment=env.texture;sc.environmentIntensity=.25;
  const keyLight=new T.DirectionalLight('#ffdfac',2.48);keyLight.position.set(...key);
  keyLight.castShadow=true;keyLight.shadow.mapSize.set(2048,2048);
  Object.assign(keyLight.shadow.camera,{left:-4.5,right:4.5,top:4.2,bottom:-3.0,near:.2,far:17});
  keyLight.shadow.normalBias=.010;keyLight.shadow.bias=-.00016;keyLight.shadow.radius=2.5;
  sc.add(keyLight,new T.HemisphereLight('#eff4f1','#b7a18a',ambient*.78));
  const fill=new T.DirectionalLight('#e5eeee',.46);fill.position.set(4,4,2.0);sc.add(fill);
  const rim=new T.DirectionalLight('#ffcb8a',1.36);rim.position.set(2,4,-3);sc.add(rim);
  return sc;
}
const house=stage('#c4d8c9',[-3,5,3]),town=stage('#b9d7d3',[-3,6,4]),shop=stage('#ead4ac',[-4,5,3.6],.9);
const [cart,wall,streetArt,felt,mascot,lead,stove,garnish,homeArt]=await Promise.all(['android-cart.png','puppet-galley-wall.webp','puppet-street.webp','puppet-felt.webp','puppet-panda.webp','puppet-lead.webp','puppet-stove.webp','puppet-garnish.webp','stylized-home.webp'].map(async name=>{
  const tex=await new T.TextureLoader().loadAsync('/assets/'+name);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;return tex;
}));
applyTextiles(felt);
const houseSet=home(house,cart,homeArt);street(town,streetArt);const galley=kitchen(shop,wall);
const homeSheet=orderSlip(),streetSheet=orderSlip(),slip=orderSlip();
house.add(homeSheet.paper);town.add(streetSheet.paper);shop.add(slip.paper);
const panda=character(shop,'panda',mascot),chef=character(shop,'head',lead),cook=character(shop,'stove',stove),garde=character(shop,'garnish',garnish);
const shadows=[panda,chef,cook,garde].map((_,i)=>contactShadow(shop,0,0,i===0?.84:.80,i===0?.55:.54,.34));
const spoon=group(shop),wood=material('#956039');ball(spoon,wood,[0,.0,0],[.044,.066,.014]);
line(spoon,wood,[[0,.015,0],[0,.18,0],[0,.34,0]],.014);
const sprig=group(shop),leaf=material('#557b49');
line(sprig,leaf,[[0,0,0],[.010,.022,0],[.018,.056,0]],.003);
for(const s of [-1,1]){const l=ball(sprig,leaf,[s*.015,.031,0],[.015,.026,.007]);l.rotation.z=-s*.70;}
const steamMat=new T.MeshBasicMaterial({color:'#fff1ce',transparent:true,opacity:.20,depthWrite:false});
const steam=Array.from({length:5},()=>line(shop,steamMat.clone(),[[0,0,0],[-.026,.06,0],[.025,.13,0],[0,.21,0]],.005));
const target=new T.WebGLRenderTarget(innerWidth,innerHeight,{type:T.HalfFloatType,samples:4});
const finish=new EffectComposer(renderer,target);
finish.addPass(new RenderPass(shop,cam));
class KitchenAO extends GTAOPass {
  render(...args){
    steam.forEach(s=>s.visible=false);
    try{super.render(...args);}finally{steam.forEach(s=>s.visible=true);}
  }
}
const occlusion=new KitchenAO(shop,cam,innerWidth,innerHeight,undefined,
  {radius:.15,thickness:.17,distanceFallOff:.93,scale:.8,samples:16},{samples:12,radius:4});
occlusion.blendIntensity=.43;finish.addPass(occlusion);finish.addPass(new OutputPass());
const E=(t,a,b)=>{const x=T.MathUtils.clamp((t-a)/(b-a),0,1);return x*x*x*(x*(6*x-15)+10);};
const peak=(t,c,w)=>1-E(Math.abs(t-c),0,w);
const pulse=(t,a,b)=>Math.sin(Math.PI*T.MathUtils.clamp((t-a)/(b-a),0,1));
const quat=(pitch,yaw,roll)=>new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,roll,'YXZ'));
function aim(position,target,fov){
  cam.position.copy(position);cam.fov=fov;cam.aspect=innerWidth/innerHeight;
  cam.lookAt(target);cam.updateProjectionMatrix();cam.updateMatrixWorld();
}
const homeStart=houseSet.send;
const homeRoute=new T.CatmullRomCurve3([homeStart,homeStart.clone().add(v(.12,.13,.12)),v(.37,1.39,.48),v(.87,1.61,-.02),v(1.69,1.80,-1.86),v(1.88,1.78,-2.28)]);
const streetRoute=new T.CatmullRomCurve3([v(-2.13,1.68,1.69),v(-1.56,1.78,1.34),v(-.57,1.43,1.13),v(.20,1.23,.89),v(1.10,.99,.49),v(1.57,1.035,-.47)]);
const arrival=new T.CatmullRomCurve3([v(-3.18,1.57,1.29),v(-2.94,1.44,1.12),v(-2.65,1.21,.94),v(-2.30,.99,.84),v(-2.01,.88,.82)]);
function opening(t){
  const inside=t<2.72, sheet=inside?homeSheet:streetSheet;
  if(inside){
    const touch=E(t,.48,1.03)*(1-E(t,1.24,1.71));
    houseSet.tap.position.copy(houseSet.button).add(v(.31*(1-touch),-.39*(1-touch),.32*(1-touch)+.005));
    const drift=E(t,1.30,2.64);
    aim(v(-.16+.99*drift,1.16+.18*drift,1.98+.42*drift),v(-.24+1.58*drift,1.04+.53*drift,.22-.65*drift),mix(36,43,drift));
    const u=E(t,1.13,2.78), fold=E(t,1.25,1.79);
    sheet.paper.visible=t>1.09;sheet.paper.position.copy(homeRoute.getPointAt(u));sheet.paper.scale.setScalar(.30+.66*E(t,1.09,1.43));
    sheet.paper.quaternion.copy(quat(-.06,-.06,-.04)).slerp(flightRotation(homeRoute.getTangentAt(u),.30),fold);
    sheet.shape(fold,.01);
  }else{
    const u=E(t,2.63,4.80),p=streetRoute.getPointAt(u);
    aim(v(-.12+.38*u,1.35+.08*Math.sin(u*Math.PI),5.17-.43*u),v(-.09+.25*u,1.32-.04*u,-.40),38);
    sheet.paper.position.copy(p);sheet.paper.quaternion.copy(flightRotation(streetRoute.getTangentAt(u),.34+.60*Math.sin(u*6.8)));
    sheet.paper.scale.setScalar(1.27-.45*u);sheet.shape(1,0);
  }
  return inside?house:town;
}

const startX=-1.90;
const strides=[.24,.28,.30,.28,.25];
function walk(t){
  const feet=[startX-.118,startX+.118];
  let x=startX;
  const lift=[0,0];
  strides.forEach((dist,i)=>{
    const phase=E(t,8.02+i*.47,8.02+(i+1)*.47);
    x+=dist*phase;
    const leading=i%2?0:1;
    // Each paw stays on its own floor mark through the opposite swing.
    const previous=i===0?0:strides[i-1];
    feet[leading]+=(dist+previous)*phase;
    lift[leading]+=.083*pulse(t,8.02+i*.47,8.02+(i+1)*.47);
  });
  const close=E(t,10.37,10.75);feet[0]+=strides.at(-1)*close;lift[0]+=.055*pulse(t,10.37,10.75);
  return {x,feet,lift};
}
const offer=v(.075,.934,.79),offerQ=quat(-.12,-.09,.085);
const sharedStart=11.54,release=12.02;
function cookAction(t){
  const notice=E(t,13.91,14.46)*(1-E(t,14.75,15.30));
  const stir=.84*t+2.35*Math.max(0,t-15.06);
  cook.body({x:2.07,z:-.82,yaw:.06-.31*notice,turn:-.41*notice+.06*Math.sin(stir),pitch:.16-.21*notice+.10*pulse(t,14.42,14.93),tilt:.020*Math.sin(stir),breath:.008*Math.sin(t*2.0),blink:peak(t,14.49,.088),gazeX:-notice,gazeY:-.68+.65*notice});
  const scoop=v(2.12+.095*Math.cos(stir),1.183+.013*Math.cos(stir+.6),-.10+.068*Math.sin(stir));
  const wrist=v(2.29+.103*Math.cos(stir),1.488+.033*Math.sin(stir)+.047*notice,-.39+.069*Math.sin(stir));
  const cookPaws=cook.hands([v(1.825,1.183,-.213),wrist],[.9,.96],[quat(-.11,.12,.28),quat(-.32,.28,-.33)]);
  const shaft=cookPaws[1].clone().sub(scoop);spoon.position.copy(scoop);spoon.quaternion.setFromUnitVectors(v(0,1,0),shaft.clone().normalize());spoon.scale.y=shaft.length()/.34;
  const prep=E(t,14.95,15.52),down=E(t,15.59,16.35),retract=E(t,16.56,17.47);
  const look=E(t,14.14,14.57)*(1-E(t,14.90,15.41));
  garde.body({x:3.41,z:-.81,yaw:-.11-.22*look,turn:-.52*look-.09,pitch:.16+.10*down-.23*look,tilt:.033*prep,breath:.008*Math.sin(t*2.15+.4),blink:peak(t,14.75,.092),gazeX:-.1-look*.7,gazeY:-.62+.61*look});
  const garnishStart=garde.point(-.27,1.16,.29),hover=v(3.40,1.38,-.20),drop=galley.plate.clone().add(v(0,.017,0));
  const place=garnishStart.clone().lerp(hover,prep).lerp(drop,down).lerp(garde.point(-.28,1.16,.26),retract);
  place.y+=.115*pulse(t,16.55,17.47);
  const plateHand=garde.hands([place,garde.point(.210,1.17,.375)],[1-E(t,16.30,16.57),.54],[quat(-.41,.02,.30),quat(-.21,-.32,-.22)]);
  sprig.position.copy(t<16.37?plateHand[0]:drop);sprig.rotation.set(.25,-.44,.41);
  steam.forEach((strand,i)=>{const f=(t*.72+i/5)%1;strand.position.set(2.1+Math.sin(f*5+i)*.067,1.229+f*.32,-.08+.047*Math.cos(i*2));strand.scale.setScalar(.39+.48*f);strand.material.opacity=.20*Math.sin(f*Math.PI);});
  return (t>=16.30&&t<16.37)?plateHand[0].distanceTo(drop):null;
}
function kitchenShot(t){
  const walkState=walk(t),w=E(t,7.66,8.33),walkPhase=E(t,8.0,10.54);
  const incoming=E(t,4.70,5.40), greeting=pulse(t,6.65,7.38);
  const hop=.083*greeting, leanCatch=pulse(t,5.75,6.57), offerAmount=E(t,10.05,11.52);
  const direct=.04-.44*incoming+.45*E(t,6.13,7.03)+.99*w-.31*E(t,10.33,11.72);
  const footOffsets=walkState.feet.map((fx,i)=>{
    const dx=fx-walkState.x; const z=(i?-.06:.06)*walkPhase;
    return v(Math.cos(direct)*dx-Math.sin(direct)*z,.077,Math.sin(direct)*dx+Math.cos(direct)*z+.035);
  });
  panda.body({x:walkState.x,z:.54,y:hop,yaw:direct,roll:.105*greeting-.045*leanCatch+.034*Math.sin(walkPhase*15),turn:-.21*leanCatch-.13*w+.28*offerAmount,
    pitch:-.17*incoming+.24*E(t,5.61,6.42)-.14*greeting-.19*offerAmount+.08*pulse(t,12.5,12.96),
    lean:.075*leanCatch-.052*greeting+.042*offerAmount,tilt:.032*Math.sin(walkPhase*23)*pulse(t,7.94,10.72),
    breath:.008*Math.sin(t*2.8)+.014*Math.max(...walkState.lift)/.084,blink:Math.max(peak(t,6.95,.117),peak(t,10.51,.092),peak(t,14.08,.090)),gazeX:-leanCatch+.48*offerAmount,gazeY:.65*incoming-.87*E(t,6.18,6.52)+.54*offerAmount,footOffsets,lift:walkState.lift});
  const notice=E(t,8.48,9.52),reach=E(t,10.52,11.54),draw=E(t,12.07,13.05),scan=pulse(t,12.70,13.85),calls=E(t,13.58,14.63),settle=E(t,15.20,16.12);
  chef.body({x:.65,z:.40,yaw:-.18-.36*notice+.96*calls,turn:-.26*notice+.58*calls+.08*settle,pitch:.09+.14*reach+.16*scan-.19*calls+.096*pulse(t,14.63,15.21),
    lean:.101*reach-.096*draw,tilt:.048*reach-.069*draw+.040*calls,breath:.009*Math.sin(t*2.35),blink:Math.max(peak(t,10.02,.08),peak(t,13.49,.10),peak(t,16.27,.09)),gazeX:-.65*notice+.98*calls,gazeY:-.88*reach+.76*calls});
  const catchT=6.25,unfold=E(t,6.26,7.11),fold=1-unfold;
  slip.shape(fold,.008+.012*Math.sin(walkPhase*Math.PI*9)*(1-offerAmount)-.028*scan);
  const deliveryQ=quat(-.21+offerAmount*.09,-.15+offerAmount*.06,.13-offerAmount*.045);
  const settleQ=quat(-.38-.48*scan,.09+1.03*scan+.18*draw,.02+.08*calls);
  const safeCarry=panda.point(0,.638,.354);
  const arrivePose=flightRotation(arrival.getTangentAt(1),.27),travel=E(t,4.65,catchT);
  const catchAt=panda.point(-.17,.824,.353);
  const center=safeCarry.clone().lerp(offer,offerAmount);
  if(t<catchT){
    slip.paper.quaternion.copy(flightRotation(arrival.getTangentAt(travel),.30+.15*Math.sin(travel*5)));
    slip.paper.position.copy(arrival.getPointAt(travel));
    const before=slip.paper.position.clone();slip.attach('left',catchAt);
    slip.paper.position.lerp(before,1-E(t,5.82,catchT));
  }else if(t<7.15){
    slip.paper.quaternion.copy(arrivePose).slerp(deliveryQ,unfold);
    slip.attach('left',catchAt);slip.paper.position.lerp(center,E(t,6.48,7.15));
  }else{
    slip.paper.quaternion.copy(deliveryQ);slip.paper.position.copy(center);
  }
  if(t>=release){
    slip.paper.position.copy(offer);slip.paper.quaternion.copy(offerQ);const start=slip.anchor('right');
    const readAt=chef.point(-.199,1.234+.030*scan,.365);
    slip.paper.quaternion.slerp(settleQ,draw);
    slip.attach('right',start.lerp(readAt,draw));
  }
  slip.paper.updateMatrixWorld();
  const L=slip.anchor('left'),R=slip.anchor('right'),low=slip.anchor('low');
  const pRestL=panda.point(-.276,.51,.179),pRestR=panda.point(.267,.514,.177);
  const passInPaws=E(t,9.25,9.73);
  const catchGrip=E(t,5.45,catchT)*(1-E(t,9.73,10.22));
  const nearGrip=E(t,6.19,6.89)*(1-E(t,release,12.59));
  const friendly=pulse(t,13.04,14.09);
  pRestR.y+=.24*friendly;pRestR.x+=.075*Math.sin(t*13)*friendly;
  const pandaHands=panda.hands([pRestL.lerp(L,catchGrip),pRestR.lerp(R.clone().lerp(low,passInPaws),nearGrip)],
    [catchGrip,nearGrip],[quat(-.24,direct+.12,-.22),quat(-.23,direct-.22,.22)]);
  const cRest=chef.point(-.315,.857,.200),teamCue=E(t,13.67,14.57)*(1-.81*settle);
  const cR=chef.point(.285,.926,.22).lerp(v(1.36,1.38,.37),teamCue);
  const hands=chef.hands([cRest.lerp(R,reach),cR],[E(t,11.27,11.67),1-teamCue],[quat(-.24,-.38,.36),quat(-.33,.74,.42+teamCue*.62)]);
  const garnishGap=cookAction(t);
  [panda,chef,cook,garde].forEach((a,i)=>{shadows[i].position.x=a.root.position.x;shadows[i].position.z=a.root.position.z;});
  if(t<7.65){
    const push=E(t,4.66,6.40);
    aim(v(-1.60-.18*push,1.39-.16*push,3.65-.59*push),v(-2.01+.15*push,.89+.025*push,.62),mix(37,34,push));
  }else if(t<13.74){
    const a=E(t,7.65,11.27),b=E(t,11.60,13.72);
    aim(v(-.86+.96*a+.17*b,1.42+.15*a,4.02-.58*a),v(-1.27+1.34*a+.11*b,.94+.17*a+.04*b,.46),38.5-1.1*a);
  }else{
    const a=E(t,13.74,18.4);
    aim(v(1.79+.18*a,1.62+.16*a,4.12+.37*a),v(1.97+.06*a,1.19+.04*a,-.10),36);
  }
  return {phase:t<catchT?'ARRIVAL':t<8.02?'CATCH':t<sharedStart?'CARRY':t<release?'SHARED':t<13.74?'READ':'COOK',
    pandaGap:t>=catchT&&t<=release?(t<9.73?pandaHands[0].distanceTo(L):pandaHands[1].distanceTo(low)):null,chefGap:t>=sharedStart?hands[0].distanceTo(R):null,
    garnishGap,
    receipt:slip.paper.position.toArray(),handoffVisible:[L,R].every(p=>{const ndc=p.clone().project(cam);return Math.abs(ndc.x)<.95&&Math.abs(ndc.y)<.92;})};
}

const caption=document.createElement('div');caption.id='caption';document.body.append(caption);
window.renderFrame=(time,draw=true)=>{
  const t=T.MathUtils.clamp(time,0,duration);let scene,meta;
  if(t<4.70){scene=opening(t);meta={phase:t<1.10?'PHONE':t<2.72?'FOLD':'FLIGHT'};}
  else{scene=shop;meta=kitchenShot(t);}
  caption.textContent=t<1.12?'':t<4.7?'Sargydyňyz iberildi':t<6.45?'':t<13.74?'Sargydyňyz kabul edildi':'Aşhanada taýýarlanylýar';
  if(draw){if(scene===shop)finish.render(0);else renderer.render(scene,cam);}
  return {time:t,...meta};
};
if(capture)window.counterProof=fps=>checkCounter({actors:{panda:panda.root,chef:chef.root,stove:cook.root,garnish:garde.root},
  box:galley.counter,seek:window.renderFrame,start:4.70,end:duration,fps});
window.sceneMetrics={chefs:3,handset:[cart.image.width,cart.image.height],duration};
window.renderFrame(0);window.sceneReady=true;
addEventListener('resize',()=>{renderer.setSize(innerWidth,innerHeight);finish.setSize(innerWidth,innerHeight);});
if(!capture){
  const button=document.createElement('button');button.className='sound';button.textContent='Sesi aç';document.body.append(button);
  const timer=new T.Timer();timer.connect(document);let audio,url,offset=0,time=0;
  button.onclick=async()=>{button.disabled=true;try{
    if(!audio){url=URL.createObjectURL(new Blob([createSoundtrack(duration)],{type:'audio/wav'}));audio=new Audio(url);audio.loop=true;}
    if(audio.paused){audio.currentTime=time;await audio.play();button.textContent='Sesi öçür';}
    else{offset=audio.currentTime-timer.getElapsed();audio.pause();button.textContent='Sesi aç';}
  }finally{button.disabled=false;}};
  renderer.setAnimationLoop(()=>{timer.update();time=audio&&!audio.paused?audio.currentTime:(timer.getElapsed()+offset+duration)%duration;window.renderFrame(time);});
  addEventListener('pagehide',()=>{audio?.pause();if(url)URL.revokeObjectURL(url);renderer.setAnimationLoop(null);},{once:true});
}
