import * as T from 'three';
import { v, mix, ease, progress } from './studio.mjs';

const flatOrientation = new T.Quaternion().setFromRotationMatrix(
  new T.Matrix4().makeBasis(v(0,1,0), v(0,0,1), v(1,0,0))
);
export function faceReader(yaw = 0, tilt = 0) {
  return new T.Quaternion().setFromEuler(new T.Euler(tilt,yaw,0,'YXZ')).multiply(flatOrientation);
}

function orderPrint() {
  const c=document.createElement('canvas'); c.width=384; c.height=512;
  const g=c.getContext('2d'); g.fillStyle='#fff9eb'; g.fillRect(0,0,c.width,c.height);
  g.fillStyle='#ce6d2f'; g.fillRect(0,25,384,9);
  g.fillStyle='#183e37'; g.textAlign='center'; g.font='700 53px Gilroy'; g.fillText('A7-tagam',192,111);
  g.font='700 24px Gilroy'; g.fillText('SARGYT',192,160);
  g.fillStyle='#364842'; g.font='700 24px Gilroy';
  const rows=[['1 × Menemen','30 TMT'],['1 × Towuk lüle','30 TMT'],['Eltip bermek','35 TMT'],['Jemi','95 TMT']];
  rows.forEach(([item,amount],index)=>{
    const y=217+index*42;
    g.textAlign='left'; g.fillText(item,32,y);
    g.textAlign='right'; g.fillText(amount,352,y);
  });
  for(let i=0;i<44;i++) g.fillRect(60+i*6,387,(i%3)+1,44);
  const texture=new T.CanvasTexture(c); texture.colorSpace=T.SRGBColorSpace; return texture;
}

// The two halves of the same printed sheet stay joined along their spine.
// Each flat panel gets a separate normal so the folded wings catch the light.
export function createOrderPlane() {
  const root = new T.Group(), texture=orderPrint();
  const panels=[[0,1,2],[0,2,4],[2,3,4],[0,4,5]];
  const flat=[], folded=[], uvs=[], colors=[];
  for (const side of [-1,1]) {
    const a=[[1,0,0],[-1,0,0],[-1,0,.17],[-1,0,.71],[.07,0,.71],[1,0,.71]];
    const b=[[1.07,.025,0],[-.87,-.24,0],[-.91,.055,.12],[-1.12,.22,.78],[-.05,.112,.425],[1.015,.035,.018]];
    for (let j=0;j<panels.length;j++) for (const i of panels[j]) {
      flat.push(a[i][0],0,side*a[i][2]); folded.push(b[i][0],b[i][1],side*b[i][2]);
      uvs.push(.5+side*a[i][2]/1.42, .5+a[i][0]/2);
      colors.push(1,1,1);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(flat,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const mat=new T.MeshStandardMaterial({map:texture,side:T.DoubleSide,roughness:.89,vertexColors:true});
  const paper=new T.Mesh(geo,mat); paper.castShadow=paper.receiveShadow=true;
  root.add(paper); let lastFold;
  function fold(value) {
    if(value===lastFold) return;
    lastFold=value;
    const pos=geo.attributes.position;
    for(let i=0;i<pos.count;i++){
      const j=i*3, corner=Math.abs(flat[j+2])>.6 && flat[j]>.9;
      const k=ease(progress(value,corner ? 0 : .12,corner ? .78 : 1));
      pos.setXYZ(i,mix(flat[j],folded[j],k),mix(flat[j+1],folded[j+1],k)+
        (corner ? .34*Math.sin(k*Math.PI) : 0),mix(flat[j+2],folded[j+2],k));
    }
    pos.needsUpdate=true; geo.computeVertexNormals(); geo.computeBoundingSphere();
  }
  fold(0); return {root,fold};
}

export function pointAlong(tangent, bank) {
  const forward=tangent.clone().normalize();
  const across=new T.Vector3().crossVectors(forward,v(0,1,0)).normalize();
  const up=new T.Vector3().crossVectors(across,forward);
  const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(forward,up,across));
  return q.multiply(new T.Quaternion().setFromAxisAngle(v(1,0,0),bank));
}

export const orderSent=1.46, streetCut=2.83, restaurantCut=5.33;
const frameWidth=1586, frameHeight=992;
const px=(x,y,z=0)=>v(x-frameWidth/2,frameHeight/2-y,z);
function imagePlane(parent,texture,x,y,w,h,z,transparent=false) {
  const mat=new T.MeshBasicMaterial({map:texture,toneMapped:false,transparent,depthWrite:!transparent});
  const node=new T.Mesh(new T.PlaneGeometry(w,h),mat);
  node.position.copy(px(x,y,z)); parent.add(node); return node;
}

// Clip the Android capture to the handset aperture at its native aspect ratio.
function handsetDisplay(capture) {
  const source=capture.image;
  const frame=document.createElement('canvas');
  frame.width=source.width;
  frame.height=Math.round(source.width*572/271);
  const g=frame.getContext('2d');
  g.beginPath();
  g.roundRect(0,0,frame.width,frame.height,frame.width*.087);
  g.clip();
  g.drawImage(source,0,0);
  const tex=new T.CanvasTexture(frame);
  tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=capture.anisotropy;
  return tex;
}

export function createJourney({home,street,hand,cart}) {
  const set = new T.Scene(), camera = new T.OrthographicCamera(-793,793,496,-496,.1,4000);
  camera.position.z=1500;
  const homeSet=new T.Group(), streetSet=new T.Group(); set.add(homeSet,streetSet);
  imagePlane(homeSet,home,793,496,1586,992,0);
  imagePlane(streetSet,street,793,496,1586,992,0);
  imagePlane(homeSet,handsetDisplay(cart),608,519,271,572,1,true);
  const finger=imagePlane(homeSet,hand,0,0,630,486,6,true); finger.renderOrder=2;
  const sun=new T.DirectionalLight('#ffecd1',2.1); sun.position.set(-250,400,550);
  set.add(sun,new T.HemisphereLight('#f2f6ff','#997558',1.70));
  const flight=createOrderPlane(); set.add(flight.root); flight.root.renderOrder=3;
  const departure=new T.CatmullRomCurve3([
    px(610,513,32),px(698,440,42),px(863,398,58),px(1050,334,65),px(1325,323,56),px(1440,294,46)
  ]);
  const approach=new T.CatmullRomCurve3([
    px(-160,608,84),px(214,447,108),px(558,423,102),px(867,495,64),
    px(1040,524,49),px(1188,535,30)
  ]);
  function render(renderer, time) {
    const atHome=time<streetCut;
    homeSet.visible=atHome; streetSet.visible=!atHome;
    const aspect=innerWidth/innerHeight;
    camera.top=Math.min(frameHeight/2,frameWidth/(2*aspect)); camera.bottom=-camera.top;
    camera.right=camera.top*aspect; camera.left=-camera.right;
    const travel=progress(time,streetCut,restaurantCut);
    const zoom=atHome ? .31*(1-ease(progress(time,1.26,2.73))) : .018 + ease(travel)*.12;
    camera.zoom=1+zoom; camera.position.x=atHome ? -zoom*460 : zoom*410;
    camera.updateProjectionMatrix();
    const touch=ease(progress(time,.70,1.37))*(1-ease(progress(time,1.48,1.91)));
    const fingertip=px(mix(805,607,touch),mix(1048,743,touch),6);
    finger.position.copy(fingertip).add(v(315-25,-243+9,0));
    const phase=atHome ? progress(time,orderSent,streetCut) : travel;
    const curve=atHome ? departure : approach;
    const along=atHome ? phase*phase : 1-(1-phase)**1.36;
    const folding=atHome ? ease(progress(phase,.04,.47)) : 1;
    const paper=flight.root;
    paper.visible=time>=orderSent;
    paper.position.copy(curve.getPointAt(along));
    const bank=atHome ? .56+.15*Math.sin(phase*5) : .43+.47*Math.sin(phase*7+.4);
    const attitude=pointAlong(curve.getTangentAt(along), bank);
    paper.quaternion.copy(faceReader()).slerp(attitude,folding);
    const size=atHome ? mix(14,111,ease(progress(phase,0,.30)))*mix(1,.22,ease(progress(phase,.45,1))) :
      mix(136,17,ease(phase));
    paper.scale.setScalar(size);
    flight.fold(folding);
    renderer.render(set,camera);
    return atHome ? (time<orderSent ? 'HOME_ORDER' : 'PAPER_FOLDS') : 'STREET_FLIGHT';
  }
  return {render};
}
