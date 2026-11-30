import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createPanda } from './characters.mjs';
import { orderChef, kitchenCook, finishingChef } from './performers.mjs';
import { createRestaurant } from './restaurant.mjs';
import { createJourney, createOrderPlane, faceReader, pointAlong, restaurantCut, streetCut, orderSent } from './paper-flight.mjs';
import { v, mix, progress, ease, material, mesh, box, ellipsoid, cylinder, line, rng, contactShadow } from './studio.mjs';

export const duration = 16.8;
const capture = new URLSearchParams(location.search).has('capture');
await new FontFace('Gilroy', 'url(/fonts/Gilroy-Bold.ttf)').load().then(f => document.fonts.add(f));
RectAreaLightUniformsLib.init();
const scene = new T.Scene();
scene.fog = new T.Fog('#49615b', 26, 65);
const sky = document.createElement('canvas'); sky.width = 64; sky.height = 1024;
const skyContext = sky.getContext('2d'), skyGradient = skyContext.createLinearGradient(0, 0, 0, 1024);
skyGradient.addColorStop(0, '#8ea297'); skyGradient.addColorStop(0.5, '#49665d'); skyGradient.addColorStop(1, '#173630');
skyContext.fillStyle = skyGradient; skyContext.fillRect(0, 0, 64, 1024);
const skyTexture = new T.CanvasTexture(sky); skyTexture.colorSpace = T.SRGBColorSpace; scene.background = skyTexture;
const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: capture, powerPreference: 'high-performance' });
renderer.setPixelRatio(capture ? 1 : Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.06;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
document.body.append(renderer.domElement);
const studioLights = new RoomEnvironment();
const pmrem = new T.PMREMGenerator(renderer), environment = pmrem.fromScene(studioLights,.04);
scene.environment = environment.texture; scene.environmentIntensity = .40;
studioLights.dispose();
pmrem.dispose();
const camera = new T.PerspectiveCamera(41, innerWidth / innerHeight, 0.1, 90);
camera.position.set(8, 6.8, 13.8); camera.lookAt(-0.5, 1.4, 0);
const sun = new T.DirectionalLight('#ffdeb0', 1.5); sun.position.set(-6, 10, 7); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 4;
sun.shadow.bias = -0.00002; sun.shadow.normalBias = 0.04;
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 8, bottom: -8, near: 0.2, far: 28 });
sun.target.position.set(0, 0.8, 0); scene.add(sun, sun.target);
scene.add(new T.HemisphereLight('#b9d6d8', '#45503a', 0.50));
const softbox = new T.RectAreaLight('#fff0da', 1.8, 7, 4); softbox.position.set(-1, 5.4, 3.5); softbox.lookAt(0, 1.0, 0); scene.add(softbox);
const kitchenLight = new T.RectAreaLight('#fff2de', 2.3, 3.8, 1.8); kitchenLight.position.set(3, 3.1, 0); kitchenLight.lookAt(3, 0.5, -1.5); scene.add(kitchenLight);
const rim = new T.DirectionalLight('#c6e5df', .7); rim.position.set(3, 6, -5); scene.add(rim);

// Catch shadows beyond the set while keeping the studio backdrop continuous.
const ground = mesh(scene, new T.PlaneGeometry(100, 100), new T.ShadowMaterial({ opacity: .22 }), [0, -.42, 0]); ground.rotation.x = -Math.PI / 2; ground.castShadow = false;
const loader = new T.TextureLoader();
const [interior, chefReceiving, chefReading, chefRelaying, stoveCook, finishing, pandaClap, pandaCarry, cart, home, street, hand] = await Promise.all([
  'stylized-kitchen.webp','chef-receive.webp','chef-read.webp','chef-relay.webp','stove-cook.webp',
  'finishing-chef.webp','panda-clap.webp','panda-carry.webp','android-cart.png','stylized-home.webp','stylized-street.webp','stylized-hand.webp'
].map(async name => {
  const texture = await loader.loadAsync('/assets/' + name);
  texture.colorSpace = T.SRGBColorSpace; texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return texture;
}));
const journey = createJourney({home,street,hand,cart});
const room = createRestaurant(scene,interior), ticket = createOrderPlane(), receipt = ticket.root;
scene.add(receipt);
const panda = createPanda(pandaClap,pandaCarry); scene.add(panda.root);
const chef=orderChef(chefReceiving,chefReading,chefRelaying), cook=kitchenCook(stoveCook), finisher=finishingChef(finishing);
scene.add(chef.root,cook.root,finisher.root);
const pandaShadow = contactShadow(scene, -1.4, -0.1, .98, .59, 0.46);
const orderPath = new T.CubicBezierCurve3(v(-5.85,2.02,2.30), v(-3.97,2.5,1.5), v(-2.43,1.67,.50), v(-1.48,.94,1.28));
const check = new T.Group(); scene.add(check);
const checkMat = new T.MeshStandardMaterial({ color: '#3b8864', roughness: 0.38, emissive: '#16442d', emissiveIntensity: 0.25 });
const disk = cylinder(check, checkMat, [0, 0, 0], 0.24, 0.24, 0.055); disk.rotation.x = Math.PI / 2;
line(check, [[-0.12, 0, 0.04], [-0.03, -0.08, 0.04], [0.12, 0.1, 0.04]], material('#ffffff'), 0.027);
const walkPath = new T.CatmullRomCurve3([v(-1.04,0,1.44), v(-.55,0,1.39), v(.26,0,1.27), v(.92,0,1.26)], false, 'centripetal');
const walkLength = walkPath.getLength();
const steamCanvas = document.createElement('canvas'); steamCanvas.width = steamCanvas.height = 128;
const sc = steamCanvas.getContext('2d'), gradient = sc.createRadialGradient(64, 64, 0, 64, 64, 64);
gradient.addColorStop(0, 'rgba(245,242,222,.6)'); gradient.addColorStop(1, 'rgba(245,242,222,0)'); sc.fillStyle = gradient; sc.fillRect(0, 0, 128, 128);
const steamTexture = new T.CanvasTexture(steamCanvas);
const steam = Array.from({ length: 18 }, () => { const s = new T.Sprite(new T.SpriteMaterial({ map: steamTexture, transparent: true, opacity: 0.1, depthWrite: false })); scene.add(s); return s; });

const renderTarget = new T.WebGLRenderTarget(innerWidth, innerHeight, { type: T.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, renderTarget);
composer.addPass(new RenderPass(scene, camera));
// Transparent steam quads must not write opaque rectangles to the AO
// normal buffer. The preceding color pass already includes the steam.
class KitchenOcclusion extends GTAOPass {
  render(...args) {
    for (const puff of steam) puff.visible = false;
    chef.root.visible = cook.root.visible = finisher.root.visible = panda.root.visible = false;
    try { super.render(...args); }
    finally { chef.root.visible = cook.root.visible = finisher.root.visible = panda.root.visible = true; for (const puff of steam) puff.visible = true; }
  }
}
const ao = new KitchenOcclusion(scene, camera, innerWidth, innerHeight, undefined, { radius: 0.22, thickness: 0.35, distanceFallOff: 1, scale: 0.8, samples: 24 }, { samples: 16, radius: 5 });
ao.blendIntensity = .43; composer.addPass(ao);
composer.addPass(new UnrealBloomPass(new T.Vector2(innerWidth, innerHeight), 0.05, 0.4, 3.5));
composer.addPass(new ShaderPass({
  uniforms: { tDiffuse: { value: null } },
  vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
    void main(){ vec3 c=texture2D(tDiffuse,vUv).rgb;
      float edge=smoothstep(.3,.85,length((vUv-.5)*vec2(1.0,.85)));
      c*=vec3(1.018,1.0,.968)*(1.0-edge*.14);
      gl_FragColor=vec4(c,1.0); }`,
}));
composer.addPass(new OutputPass());
const caption = document.createElement('div'); caption.id = 'caption'; document.body.append(caption);
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); });

window.renderFrame = function renderFrame(time, draw=true) {
  const clockTime = T.MathUtils.clamp(time,0,duration);
  if (clockTime < restaurantCut) {
    const phase = journey.render(renderer,clockTime);
    caption.innerHTML = clockTime < orderSent ? '' : clockTime < streetCut ? '<strong>Sargydyňyz iberildi</strong>' : '<strong>Sargydyňyz restorana barýar</strong>';
    return {time:clockTime,duration,phase};
  }
  const t = clockTime - restaurantCut + 1.10;
  const shot=t<8.23?'receive':t<9.50?'read':'team', closeShot=shot==='team';
  room.focusOnChef(shot!=='receive');
  const travel = ease(progress(t,4.25,7.10));
  const walking = ease(progress(t,4.25,4.65))*(1-ease(progress(t,6.75,7.10)));
  const position=walkPath.getPointAt(travel), handoff=ease(progress(t,7.40,8.15));
  if (closeShot) {
    const finish=ease(progress(t,9.50,12.50));
    camera.position.set(mix(2.72,2.89,finish),mix(2.09,2.13,finish),mix(3.81,3.64,finish));
    camera.lookAt(mix(2.67,2.75,finish),1.82,-.03);
  } else if(shot==='read') {
    const focus=ease(progress(t,8.23,9.50));
    camera.position.set(1.48+.10*focus,2.10,1.94-.07*focus);
    camera.lookAt(1.75,1.90,-.43);
  } else if(t>=2.55 && t<4.53) {
    const push=ease(progress(t,2.55,4.5));
    camera.position.set(-1.02+.10*push,1.38,4.37-.19*push);
    camera.lookAt(-1.05,.89+.045*push,1.42);
  } else if(t>=4.53) {
    camera.position.set(position.x+1.07,2.18,5.57);
    camera.lookAt(position.x+.21,1.18,.74);
  } else {
    camera.position.set(.25,2.65,7.25);
    camera.lookAt(-1.24,1.43,.38);
  }
  panda.root.position.copy(position);
  panda.root.position.x-=.84*ease(progress(t,8.15,8.65));
  panda.root.rotation.y=Math.atan2(camera.position.x-position.x,camera.position.z-position.z)*.72;
  const mascot=panda.pose({time:t,distance:travel*walkLength,strideWeight:walking,handoff,carrying:t>=4.53});
  pandaShadow.position.x=panda.root.position.x; pandaShadow.position.z=position.z;
  pandaShadow.scale.setScalar(1-.12*mascot.hop);
  const flight=ease(progress(t,1.05,2.67));
  const handReceipt=mascot.hand.clone();
  handReceipt.y+=.68*ease(progress(t,6.98,7.64));
  handReceipt.z+=.055;
  const receiver=chef.pose(t,shot);
  const sheetScale=mix(.43,.120,ease(progress(t,2.12,2.91)));
  const edgeOfSlip=v(.78,-.035,-.64);
  const heldRotation=faceReader(receiver.yaw,receiver.tilt);
  const heldCenter=receiver.grip.clone().sub(edgeOfSlip.clone().multiplyScalar(sheetScale).applyQuaternion(heldRotation));
  const paperYaw=mix(.24,-.21,ease(progress(t,4.15,4.53)));
  const unfold=ease(progress(t,2.12,2.91));
  receipt.position.copy(orderPath.getPoint(flight)).lerp(handReceipt,ease(progress(t,3.95,4.55))).lerp(heldCenter,handoff);
  receipt.position.y+=.16*Math.sin(Math.PI*handoff);
  ticket.fold(1-unfold);
  receipt.quaternion.copy(pointAlong(orderPath.getTangent(flight),.68+.29*Math.sin(flight*5)))
    .slerp(faceReader(paperYaw,-.22*travel),unfold).slerp(heldRotation,handoff);
  receipt.scale.setScalar(sheetScale);
  const gripError=handoff===1 ? receipt.localToWorld(edgeOfSlip).distanceTo(receiver.grip) : null;
  const accepted = ease(progress(t, 3.30, 3.65)) * (1 - ease(progress(t, 4.4, 4.75)));
  check.position.set(-.37,1.60+Math.sin(t*2)*.025,1.34); check.lookAt(camera.position); check.scale.setScalar(Math.max(.0001,.59*accepted));
  room.tabletCheck.visible = t >= 3.3; room.tabletScreen.material.emissiveIntensity = t >= 3.3 ? .6 : .18;
  const stir=t*2.0+Math.max(0,t-10.58)*1.50;
  const cookGrip=cook.pose(t,stir);
  room.dressPlate(finisher.pose(t),t);
  const bowl=v(3.65+.109*Math.cos(stir+.3),1.60+.018*Math.sin(stir),-1.45+.089*Math.sin(stir+.3));
  const handle=cookGrip.clone().sub(bowl);
  room.spoon.quaternion.setFromUnitVectors(v(0,1,0),handle.clone().normalize());
  room.spoon.scale.y=handle.length()/.40;
  room.spoon.position.copy(bowl).addScaledVector(handle,.20);
  steam.forEach((s, i) => { const p = (t * .27 + i / steam.length) % 1; s.position.set(3.65 + Math.sin(p * 5 + i) * .12 * p, 1.73 + p * 1.15, -1.45 + Math.cos(p * 4 + i) * .10); s.scale.setScalar(.19 + p * .46); s.material.opacity = Math.sin(p * Math.PI) * .10; });
  caption.innerHTML = t < 3.3 ? '<strong>Sargydyňyz restorana geldi</strong>' : t < 9.50 ? '<small>A7-TAGAM</small><strong>Sargydyňyz kabul edildi</strong>' : '<small>SARGYDYŇYZ KABUL EDILDI</small><strong>Aşhana habar berildi</strong>';
  if(draw) composer.render(0);
  else camera.updateMatrixWorld();
  const teamFrame=closeShot ? [chef,cook,finisher].map((actor,i)=>{
    const point=actor.root.localToWorld(v(0,i===2?2.15:2.10,0)).project(camera);
    return [point.x,point.y];
  }) : [];
  return { time: clockTime, duration, phase: t < 3.3 ? 'RESTAURANT_ARRIVAL' : t < 9.50 ? 'ACCEPTED' : 'KITCHEN_NOTIFIED', pandaPosition: panda.root.position.toArray(), joy:mascot.hop, clap:mascot.clap, teamFrame, receiptPosition: receipt.position.toArray(), gripError, counterClearance: t >= 8.15 ? receipt.position.y - receipt.scale.y - 1.315 : null };
};
if(capture) window.checkChefClearance=async fps=>{
  const {checkKitchenFrames}=await import('./kitchen-clearance.mjs');
  return checkKitchenFrames({fps,start:restaurantCut,end:duration,seek:window.renderFrame,
    actors:{headChef:chef,stoveCook:cook,finishingChef:finisher,receipt:{root:receipt}},solids:room.solids});
};
window.renderFrame(restaurantCut);
const pandaBounds = new T.Box3();
panda.root.traverseVisible(o=>{if(o.isMesh) pandaBounds.expandByObject(o,true);});
const officeBounds = new T.Box3().setFromObject(room.room);

const gl = renderer.getContext(), debug = gl.getExtension('WEBGL_debug_renderer_info');
window.sceneMetrics = { pandaHeight: pandaBounds.max.y - pandaBounds.min.y, chefHeight: chef.standingHeight, chefs: [chef,cook,finisher].length, officeHeight: officeBounds.max.y - officeBounds.min.y, renderer: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : 'WebGL2', seed: 9183, story: ['HOME_ORDER','PAPER_FOLDS','STREET_FLIGHT','RESTAURANT_ARRIVAL','ACCEPTED','KITCHEN_NOTIFIED'], ambientOcclusion: 'GTAO', shadows: '2048 PCF', msaa: 4, background: 'Stylized kitchen, studio environment', handset: [cart.image.width, cart.image.height] };
window.renderFrame(0);
window.sceneReady = true;
if (!capture) {
  const timer=new T.Timer(); timer.connect(document);
  const button=document.createElement('button');
  button.className='sound'; button.textContent='Sesi aç'; document.body.append(button);
  let audio, clipUrl, current=0, offset=0;
  button.onclick=async()=>{
    button.disabled=true;
    try {
      if(!audio) {
        const {createSoundtrack}=await import('./soundtrack.mjs');
        clipUrl=URL.createObjectURL(new Blob([createSoundtrack(duration)],{type:'audio/wav'}));
        audio=new Audio(clipUrl); audio.loop=true;
      }
      if(audio.paused){
        audio.currentTime=current; await audio.play(); button.textContent='Sesi öçür';
      }else{
        offset=audio.currentTime-timer.getElapsed(); audio.pause(); button.textContent='Sesi aç';
      }
    } finally { button.disabled=false; }
  };
  renderer.setAnimationLoop(()=>{
    timer.update();
    current=audio && !audio.paused?audio.currentTime:(timer.getElapsed()+offset+duration)%duration;
    window.renderFrame(current);
  });
  addEventListener('pagehide',()=>{audio?.pause();if(clipUrl) URL.revokeObjectURL(clipUrl);},{once:true});
}
addEventListener('pagehide', () => { renderer.setAnimationLoop(null); scene.traverse(o => { o.geometry?.dispose(); for (const m of Array.isArray(o.material) ? o.material : [o.material]) { m?.map?.dispose(); m?.dispose(); } }); composer.dispose(); environment.dispose(); renderer.dispose(); });
