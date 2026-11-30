import * as T from 'three';
import {v,material,mesh,box,cylinder,label,surfaceTexture} from '../studio.mjs';
import {group,ball,form,cord as line} from './model.mjs';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const teal=material('#34625d'),lightTeal=material('#9cbcac'), cream=material('#f4e7cb'),brass=material('#bd8951',.38,.34);
const timber=material('#a66c44'),walnut=material('#7b4f37'),tomato=material('#b64e35'),deep=material('#293d3d');
const porcelain=material('#f3dfb9',.37),sage=material('#71875b'),herb=material('#4b7653'),copper=material('#b87747',.44,.44), steel=material('#939e95',.36,.55);
const shadow=material('#584c42'), flour=material('#e8c38a');
const colors=['#d6b083','#d8ad7e','#e1b98b','#d4a97c'].map(c=>material(c));
const woodgrain=surfaceTexture('wood');
for(const m of colors){m.map=woodgrain;m.bumpMap=woodgrain;m.bumpScale=.0025;}
export function batch(root){
  root.updateWorldMatrix(true,true);
  const buckets=new Map(),inverse=root.matrixWorld.clone().invert();
  root.traverse(o=>{
    if(!o.isMesh||Array.isArray(o.material)||o.material.transparent)return;
    const key=o.material.uuid+o.castShadow+o.receiveShadow;
    if(!buckets.has(key))buckets.set(key,[]);
    buckets.get(key).push(o);
  });
  for(const entries of buckets.values()){
    if(entries.length<3)continue;
    const parts=entries.map(o=>{
      const geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
      for(const k of Object.keys(geo.attributes))if(!['position','normal','uv'].includes(k))geo.deleteAttribute(k);
      return geo.applyMatrix4(inverse.clone().multiply(o.matrixWorld));
    });
    const geo=mergeGeometries(parts);parts.forEach(p=>p.dispose());
    if(!geo)continue;const m=new T.Mesh(geo,entries[0].material);m.castShadow=entries[0].castShadow;m.receiveShadow=entries[0].receiveShadow;
    root.add(m);entries.forEach(o=>o.removeFromParent());
  }
}
function plaque(parent,title,x,y,z,w,h,base=teal,ink='#fff3cc'){
  box(parent,base,[x,y,z],[w,h,.066],.036);
  return label(parent,title,[x,y,z+.038],w*.87,h*.70,{color:ink,fontSize:Math.round(1024/w*h*.51)});
}
function potplant(p,x,y,z,h){
  const g=group(p,[x,y,z]);g.scale.setScalar(h);
  form(g,copper,[0,0,0],[[0,.09,.09],[.012,.12,.12],[.24,.15,.15],[.255,.156,.156]]);
  for(let i=0;i<8;i++){
    const a=i*2.4,up=.33+(i%3)*.074;
    line(g,herb,[[0,.22,0],[Math.sin(a)*.09,up,Math.cos(a)*.09],[Math.sin(a)*.18,up+.09,Math.cos(a)*.18]],.009);
    const leaf=ball(g,i%2?sage:herb,[Math.sin(a)*.15,up+.09,Math.cos(a)*.15],[.05,.12,.026]);leaf.rotation.set(.5*Math.cos(a),a,-.57*Math.sin(a));
  }
}
function windowFrame(p,x,y,z,w,h){
  for(const s of [-1,1]){
    box(p,timber,[x+s*w/2,y,z],[.085,h+.14,.15],.012);
    box(p,timber,[x,y+s*h/2,z],[w+.16,.091,.16],.015);
  }
  box(p,timber,[x,y,z],[.052,h,.06],.008);box(p,timber,[x,y+h*.10,z],[w,.046,.06],.008);
  box(p,cream,[x,y-h/2-.04,z+.065],[w+.28,.11,.30],.021);
}
function lamp(p,x,y,z,r){
  cylinder(p,walnut,[x,y+.63,z],.009,.009,1.22);
  form(p,copper,[x,y,z],[[-.105,r*.97,r*.97],[-.095,r,r],[-.07,r*.99,r*.99],[.064,r*.55,r*.55],[.112,r*.21,r*.21]]);
  cylinder(p,cream,[x,y-.104,z],r*.92,r*.92,.013);
}
function floor(p,length=10,back=-3){
  box(p,timber,[0,-.092,1],[length,.14,8],.015);
  for(let z=0;z<10;z++)for(let x=0;x<14;x++){
    box(p,colors[(x+z*3)%4],[-5.8+x*.88+(z%2)*.44,-.013,back+z*.81],[.87,.024,.80],.008);
  }
}
function stripeTowel(p,x,y,z){
  const t=group(p,[x,y,z]);box(t,cream,[0,0,0],[.30,.32,.034],.020);
  for(const pos of [-.068,-.044,.081])box(t,teal,[pos,0,.019],[.013,.30,.006],.002);
}
export function kitchen(scene,wall){
  const set=group(scene);floor(set);
  const wallFace=new T.Mesh(new T.PlaneGeometry(10.85,4.02),new T.MeshBasicMaterial({map:wall,toneMapped:false}));
  wallFace.position.set(.07,2.00,-2.50);set.add(wallFace);
  plaque(set,'A7-tagam',-.72,2.39,-2.41,1.58,.40,teal);
  box(set,timber,[0,.054,-2.37],[10.9,.11,.122],.012);
  // A real service rail supplies parallax between the painted wall and the puppets.
  for (const x of [.96,2.99]) box(set,brass,[x,1.645,-2.29],[.026,.20,.12],.01);
  line(set,brass,[[.91,1.64,-2.225],[1.99,1.64,-2.225],[3.05,1.64,-2.225]],.012);
  for(const [j,x] of [1.20,1.54,1.91].entries()){
    box(set,walnut,[x,1.52,-2.22],[.024,.215,.026],.006);
    ball(set,j%2?copper:steel,[x,1.363,-2.22],[.091,.098,.025]);
  }
  // Service aisle is open for the paper exchange. Both cooks work behind this island.
  box(set,teal,[2.78,.447,-.07],[2.67,.894,.66],.038);
  box(set,material('#e3c490'),[2.78,.928,-.08],[2.75,.086,.80],.032);
  for(const x of [1.96,2.75,3.55]){
    box(set,lightTeal,[x,.474,.271],[.68,.646,.028],.023);box(set,brass,[x,.702,.296],[.199,.027,.026],.01);
  }
  stripeTowel(set,3.86,.77,.296);
  box(set,deep,[2.12,.987,-.103],[.83,.043,.55],.03);
  const panPos=v(2.10,1.041,-.09);
  form(set,copper,panPos.toArray(),[[0,.178,.178],[.019,.217,.217],[.178,.249,.249],[.194,.253,.253]]);
  cylinder(set,material('#af6a37',.43),[panPos.x,1.221,panPos.z],.238,.238,.015);
  for(const s of [-1,1])line(set,brass,[[panPos.x+s*.218,1.16,-.09],[panPos.x+s*.303,1.16,-.09],[panPos.x+s*.309,1.115,-.09],[panPos.x+s*.218,1.106,-.09]],.014);
  const board=v(3.34,.989,-.10);box(set,timber,board.toArray(),[.79,.037,.50],.046);
  cylinder(set,porcelain,[3.39,1.022,-.088],.202,.157,.036);
  const roast=material('#a7633f',.67), char=material('#75432d',.88);
  for(const offset of [-.066,.061]){
    const kebab=group(set,[3.37,1.058,-.088+offset]);kebab.rotation.y=-.23;
    ball(kebab,roast,[0,.018,0],[.147,.034,.040]);
    for(let j=0;j<4;j++){const mark=ball(kebab,char,[-.081+j*.054,.047,0],[.007,.004,.026]);mark.rotation.y=-.30;}
  }
  for(const s of [-1,1]){
    const wedge=ball(set,tomato,[3.5,1.058,-.10+s*.029],[.045,.027,.027]);wedge.rotation.y=s*.46;
    ball(set,flour,[3.50,1.077,-.098+s*.029],[.018,.005,.008]);
  }
  const yolk=material('#d99c39');
  for(let i=0;i<12;i++){const a=i*2.40,r=.040*Math.sqrt(i);
    ball(set,i%3?tomato:yolk,[2.10+r*Math.cos(a),1.225,-.09+r*Math.sin(a)],[.034,.010,.021]);}
  for(let j=0;j<4;j++)cylinder(set,porcelain,[3.86,1.003+j*.024,-.13],.137,.116,.029);
  potplant(set,4.55,0,-1.17,1.37);
  batch(set);return {pan:panPos,plate:v(3.39,1.122,-.08),counter:new T.Box3(v(1.405,0,-.48),v(4.155,.971,.32))};
}
function couch(p,x,y,z){
  const fabric=material('#76978f',.96);box(p,fabric,[x,y,z],[1.57,.43,.60],.15);
  box(p,fabric,[x,y+.30,z-.24],[1.51,.62,.23],.12);
  for(const s of [-1,1])box(p,fabric,[x+s*.74,y+.14,z],[.16,.40,.59],.08);
  const pillow=box(p,material('#dca76c'),[x-.37,y+.31,z*.98],[.38,.36,.13],.065);pillow.rotation.z=.17;
}
function wallArt(root,source,region,p,w,h) {
  const tex=source.clone();
  const [left,top,right,bottom]=region;
  tex.repeat.set(right-left,bottom-top);tex.offset.set(left,1-bottom);tex.needsUpdate=true;
  const art=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,toneMapped:false}));
  root.add(art);art.position.set(...p);return art;
}
export function home(scene,capture,art){
  const g=group(scene);
  floor(g);box(g,material('#e4c49e'),[-2,1.65,-1.9],[5.4,3.5,.16],.01);
  box(g,cream,[2.30,.47,-1.9],[3.25,.93,.16],.01);
  box(g,cream,[2.30,3.02,-1.9],[3.25,.91,.16],.01);
  box(g,cream,[3.65,1.71,-1.9],[.65,1.91,.16],.01);
  wallArt(g,art,[.81,.005,.98,.44],[2.03,1.75,-2.82],5.2,2.5);
  windowFrame(g,2.00,1.73,-1.8,2.63,1.58);
  couch(g,-.65,.35,-1.19);lamp(g,-2.15,2.34,-.90,.28);
  for(const [i,x] of [-1.75,-1.17].entries()){
    box(g,timber,[x,1.78,-1.79],[.48,.62,.055],.02);
    box(g,cream,[x,1.78,-1.75],[.414,.55,.025],.011);
    wallArt(g,art,i?[.30,.007,.435,.15]:[.29,.014,.433,.185],[x,1.78,-1.730],.373,.495);
  }
  const runner=wallArt(g,art,[.30,.006,.436,.162],[.01,.008,.32],2.7,1.60);runner.rotation.x=-Math.PI/2;
  box(g,timber,[-.10,.469,.08],[2.06,.078,.89],.091);
  for(const x of [-.86,.66])for(const z of [-.24,.41])box(g,walnut,[x,.23,z],[.066,.46,.062],.016);
  potplant(g,.60,.509,-.09,.67);
  const cup=group(g,[-.74,.515,.13]);form(cup,cream,[0,0,0],[[0,.060,.060],[.018,.078,.078],[.126,.096,.096],[.14,.098,.098]]);
  cylinder(cup,walnut,[0,.134,0],.091,.091,.007);
  const handle=new T.Mesh(new T.TorusGeometry(.044,.012,12,30),cream);handle.position.set(-.092,.079,0);cup.add(handle);
  const phone=group(g,[-.25,1.034,.25]);phone.rotation.set(-.068,-.07,-.040);
  const h=.916,w=h*capture.image.width/capture.image.height;
  box(phone,deep,[0,0,0],[w+.034,h+.035,.047],.032);
  const canvas=document.createElement('canvas');canvas.width=capture.image.width;canvas.height=capture.image.height;
  const ctx=canvas.getContext('2d');ctx.beginPath();ctx.roundRect(0,0,canvas.width,canvas.height,75);ctx.clip();ctx.drawImage(capture.image,0,0);
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
  const display=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,transparent:true,toneMapped:false}));display.position.z=.025;phone.add(display);
  const flesh=material('#c88764',.79),sleeve=material('#617e67');
  const hand=group(phone,[-.13,-.26,-.057]);ball(hand,flesh,[-.018,.045,0],[.14,.20,.070]);
  const thumb=ball(hand,flesh,[-.109,.14,.047],[.052,.129,.047]);thumb.rotation.z=-.22;
  for(let i=0;i<3;i++)ball(hand,flesh,[.328,.035+i*.076,.018],[.030,.050,.038]);
  const cuff=ball(hand,sleeve,[-.22,-.35,-.14],[.124,.40,.09]);cuff.rotation.z=-.52;
  ball(hand,flesh,[-.119,-.160,-.07],[.092,.115,.063]);
  const tap=group(scene);const palm=ball(tap,flesh,[.122,-.129,.024],[.094,.117,.056]);palm.rotation.z=.57;
  const index=ball(tap,flesh,[.035,-.041,0],[.029,.082,.029]);index.rotation.z=.68;
  for(let j=0;j<3;j++){const finger=ball(tap,flesh,[.096+j*.029,-.047-j*.015,.017],[.025,.055,.035]);finger.rotation.z=.31;}
  const sleeveEnd=ball(tap,sleeve,[.220,-.253,.023],[.096,.16,.081]);sleeveEnd.rotation.z=.60;
  batch(g);return {tap,button:phone.localToWorld(v(0,-.34,.031)),send:phone.localToWorld(v(0,.012,.069))};
}
// A full street miniature is projected on the distant set wall; the airplane
// travels through a separate foreground camera volume toward the open door.
export function street(scene,texture) {
  const backdrop=new T.Mesh(new T.PlaneGeometry(6.55,4.10),new T.MeshBasicMaterial({map:texture,toneMapped:false}));
  backdrop.position.set(0,1.30,-.50);scene.add(backdrop);
}
