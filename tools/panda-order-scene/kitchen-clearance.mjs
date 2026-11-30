import { Box3, Vector3 } from 'three';

// Check the entire deformed mesh, including the transparent margin around
// the costume. A positive separating-axis gap proves the triangle clears
// the solid. Using triangle bounds makes the measurement conservative.
export function checkKitchenFrames({fps,start,end,seek,actors,solids}) {
  const measured = {};
  let frames=0, minGap=Infinity;
  const vector=new Vector3(), tri=new Box3(), points=new Map();
  for(let frame=Math.ceil(start*fps);frame<Math.round(end*fps);frame++) {
    const time=frame/fps; seek(time,false); frames++;
    for(const [name,actor] of Object.entries(actors)) {
      actor.root.updateWorldMatrix(true,true);
      actor.root.traverseVisible(mesh=>{
        if(!mesh.isMesh) return;
        const geometry=mesh.geometry, xyz=geometry.attributes.position, indices=geometry.index?.array, vertexCount=indices?.length??xyz.count;
        let world=points.get(mesh);
        if(!world) { world=Array.from({length:xyz.count},()=>new Vector3()); points.set(mesh,world); }
        for(let i=0;i<xyz.count;i++) world[i].copy(vector.fromBufferAttribute(xyz,i)).applyMatrix4(mesh.matrixWorld);
        for(let i=0;i<vertexCount;i+=3){
          tri.makeEmpty().expandByPoint(world[indices?indices[i]:i]).expandByPoint(world[indices?indices[i+1]:i+1]).expandByPoint(world[indices?indices[i+2]:i+2]);
          for(const solid of solids){
            const b=solid.box;
            const gap=Math.max(b.min.x-tri.max.x,tri.min.x-b.max.x,b.min.y-tri.max.y,tri.min.y-b.max.y,b.min.z-tri.max.z,tri.min.z-b.max.z);
            const key=name+' / '+solid.name;
            if(!measured[key] || gap<measured[key].gap) measured[key]={gap,frame};
            minGap=Math.min(minGap,gap);
          }
        }
      });
    }
  }
  return {frames,minGap,measured};
}
