import * as T from 'three';
import {v,mix} from '../studio.mjs';

function print(){
  const canvas=document.createElement('canvas');canvas.width=384;canvas.height=512;
  const g=canvas.getContext('2d');g.fillStyle='#fff2d6';g.fillRect(0,0,384,512);
  g.fillStyle='#a95032';g.fillRect(28,28,328,9);g.fillStyle='#25473d';
  g.font='700 55px Gilroy';g.fillText('A7-tagam',27,103);g.font='700 26px Gilroy';g.fillText('SARGYT',30,144);
  g.fillRect(30,165,324,2);
  for(const [i,[item,sum]] of [['Menemen','30'],['Towuk lüle','30'],['Eltip bermek','35'],['Jemi','95 TMT']].entries()){
    g.font=(i===3?'700 28px':'700 25px')+' Gilroy';g.fillStyle=i===3?'#a95032':'#3d4941';
    g.textAlign='left';g.fillText(item,30,220+i*48);g.textAlign='right';g.fillText(sum,354,220+i*48);
  }
  g.fillStyle='#30453c';for(let i=0;i<39;i++)g.fillRect(45+i*7.5,420,1+(i*17%4),39);
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;return tex;
}
const grips={left:[-.89,.72],right:[.89,.78],low:[-.84,.35]};
export function orderSlip(){
  const geom=new T.PlaneGeometry(1,1,12,20),xyz=geom.attributes.position,uv=geom.attributes.uv;
  const paper=new T.Mesh(geom,new T.MeshStandardMaterial({map:print(),side:T.DoubleSide,roughness:.92}));
  paper.castShadow=true;paper.receiveShadow=true;paper.frustumCulled=false;
  let fold=0,curl=0;
  function local(u,y){
    const a=Math.abs(u),h=(y-.50)*.39;
    const flat=v(u*.143,h,.028*(1-y)**2+curl*(1-y)**2*(1+.20*u));
    // Nose is the top centre. Both wings hinge around the same spine;
    // creases are at a mesh column, so the caught point stays on the sheet.
    const z=a<.334?-.056+.21*a:.014+.030*(a-.334);
    return flat.lerp(v(u*.171*(1-y*.99),h*1.18-.027*a,z*(1-y*.90)),fold);
  }
  function shape(k,bend){
    fold=k;curl=bend;
    for(let i=0;i<xyz.count;i++){const p=local(uv.getX(i)*2-1,uv.getY(i));xyz.setXYZ(i,p.x,p.y,p.z);}
    xyz.needsUpdate=true;geom.computeVertexNormals();geom.computeBoundingSphere();
  }
  function anchor(which){return paper.localToWorld(local(...grips[which]));}
  function attach(which,target){
    const offset=local(...grips[which]).multiply(paper.scale).applyQuaternion(paper.quaternion);
    paper.position.copy(target).sub(offset);paper.updateMatrixWorld();
  }
  shape(0,0);return {paper,shape,attach,anchor};
}
export function flightRotation(direction,bank){
  const forward=direction.clone().normalize(),wing=v().crossVectors(forward,v(0,1,0)).normalize();
  const top=v().crossVectors(wing,forward).normalize();
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(wing,forward,top))
    .multiply(new T.Quaternion().setFromAxisAngle(v(0,1,0),bank));
}
