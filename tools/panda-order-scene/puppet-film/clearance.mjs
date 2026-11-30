import {Box3, Triangle} from 'three';

// Only meshes touching the broad-phase box need a triangle-level worktop test.
export function checkCounter({actors,box,seek,start,end,fps}){
  const bounds=new Box3(), tri=new Triangle(), collisions=[], examples={};
  let frames=0;
  for(let frame=Math.ceil(start*fps);frame<Math.round(end*fps);frame++){
    seek(frame/fps,false);frames++;
    for(const [name,root] of Object.entries(actors)){
      root.updateWorldMatrix(true,true);
      let part=0;root.traverseVisible(node=>{
        part++;
        if(!node.isMesh)return;
        const geo=node.geometry,pos=geo.attributes.position;
        if(!geo.boundingBox)geo.computeBoundingBox();
        bounds.copy(geo.boundingBox).applyMatrix4(node.matrixWorld);
        if(!bounds.intersectsBox(box))return;
        const indices=geo.index,count=indices?.count??pos.count;
        const at=(v,j)=>v.fromBufferAttribute(pos,indices?indices.getX(j):j).applyMatrix4(node.matrixWorld);
        for(let j=0;j<count;j+=3){
          at(tri.a,j);at(tri.b,j+1);at(tri.c,j+2);
          if(box.intersectsTriangle(tri)){collisions.push({frame,name});examples[name+'/'+part]??={frame,box:[bounds.min.toArray(),bounds.max.toArray()]};break;}
        }
      });
    }
  }
  return {frames,intersections:collisions.length,first:collisions[0]??null,examples};
}
