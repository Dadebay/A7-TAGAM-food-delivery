import * as T from 'three';
import { v, box, mesh, ellipsoid, cylinder, line, label, material, textured, contactShadow, rng } from './studio.mjs';

export function createRestaurant(scene, interior) {
  const room = new T.Group(); scene.add(room);
  const navy = material('#14383f', 0.63), brass = material('#b79152', 0.29, 0.7), ivory = material('#eee8d8', 0.7);
  const steel = material('#9caaa9', 0.23, 0.82), dark = material('#182225', 0.45), wood = textured('#e9dac0', 'wood', 1.5);
  const tile = textured('#ede5d4', 'tile', 7);
  const floor = mesh(room, new T.PlaneGeometry(48, 38), tile, [0, -.004, 5.5]);
  floor.rotation.x = -Math.PI / 2;
  // A continuous period of real-scale architecture stays behind the actors
  // throughout the dolly. Remove the floor strip from the kitchen elevation.
  interior.offset.y = .146; interior.repeat.y = .854;
  const backdrop = new T.MeshStandardMaterial({ color: 0xffffff, map: interior, roughness: .92,
    emissive: 0xffffff, emissiveMap: interior, emissiveIntensity: .22 });
  // Separate focus settings for the wide and close camera positions.
  const canvas=document.createElement('canvas');
  canvas.width=interior.image.width;canvas.height=interior.image.height;
  const ctx=canvas.getContext('2d');ctx.filter='blur(2px)';
  ctx.drawImage(interior.image,-6,-6,canvas.width+12,canvas.height+12);
  const softWall=new T.CanvasTexture(canvas);softWall.colorSpace=T.SRGBColorSpace;
  softWall.repeat.copy(interior.repeat);softWall.offset.copy(interior.offset);
  function focusOnChef(close) { backdrop.map=backdrop.emissiveMap=close?softWall:interior; }
  mesh(room, new T.PlaneGeometry(14.7, 5.32), backdrop, [-1.35,2.66,-2.74]);
  box(room, navy, [-1.35,2.66,-2.88], [14.78,5.32,.22], .025);
  box(room, wood, [-1.35,5.33,-2.65], [14.8,.12,.46], .025);
  for (const side of [-8.68,5.98]) {
    box(room, navy, [side,2.66,-.92], [.14,5.32,3.7], .022);
    for (let i=0; i<15; i++) box(room, wood, [side,1.95,-2.53+i*.23], [.18,3.9,.035], .009);
  }
  // Reception desk with an inset light ribbon and a real tablet terminal.
  const desk = new T.Group(); room.add(desk);
  desk.scale.set(1,.75,.85); desk.position.set(0,0,.10);
  box(desk, navy, [-2.05, 0.55, 0.72], [2.85, 1.1, 0.94], 0.06);
  box(desk, wood, [-2.05, 0.55, 1.21], [2.61, 0.86, 0.035], 0.02);
  box(desk, ivory, [-2.05, 1.14, 0.72], [3.04, 0.13, 1.07], 0.045);
  box(desk, brass, [-2.05, 1.07, 1.22], [2.72, 0.025, 0.025], 0.008);
  label(desk, 'A7-tagam', [-2.05, .59, 1.24], 1.43, .32, {color:'#fff1d6',fontSize:196});
  contactShadow(desk, -2.05, 0.72, 3.8, 1.9, 0.3);
  const terminal = new T.Group(); terminal.position.set(-1.68,1.42,.32); terminal.scale.setScalar(.76); terminal.rotation.set(-0.14, 0.25, 0); desk.add(terminal);
  box(terminal, steel, [0, -0.19, -0.13], [0.09, 0.44, 0.09], 0.025);
  box(terminal, dark, [0, -0.28, -0.04], [0.62, 0.055, 0.37], 0.025);
  box(terminal, dark, [0, 0.12, 0], [0.85, 0.66, 0.075], 0.045);
  const idleScreen = material('#d2dbc8', 0.35); idleScreen.emissive = new T.Color('#5b8c78'); idleScreen.emissiveIntensity = 0.15;
  const tabletScreen = box(terminal, idleScreen, [0, 0.12, 0.045], [0.75, 0.55, 0.015], 0.02);
  label(terminal, 'A7', [0, 0.19, 0.059], 0.38, 0.16, { color: '#163d38', fontSize: 250 });
  const tabletCheck = label(terminal, '✓', [0, -0.03, 0.063], 0.22, 0.12, { color: '#185d3e', fontSize: 280 });
  tabletCheck.visible = false;
  // Receipt printer beside the panda's acceptance position.
  box(desk, dark, [-1.68, 1.32, 0.83], [0.50, 0.30, 0.38], 0.045);
  box(desk, steel, [-1.68, 1.49, 0.83], [0.44, 0.035, 0.30], 0.015);
  box(desk, material('#080d0f'), [-1.68, 1.40, 1.029], [0.32, 0.035, 0.015], 0.006);
  // Open kitchen pass: the order is handed OVER the counter.
  box(room, navy, [3.00, 0.59, 0.46], [3.72, 1.18, 0.94], 0.04);
  box(room, wood, [3.0, 0.58, 0.945], [3.48, 0.95, 0.035], 0.02);
  for (let i = 0; i < 26; i++) box(room, brass, [1.35 + i * 0.13, 0.58, 0.974], [0.012, 0.89, 0.012], 0.004);
  const passTop=box(room, ivory, [3.00, 1.24, 0.46], [3.94, 0.15, 1.08], 0.035);
  box(room, brass, [3, 1.15, 1.015], [3.7, 0.025, 0.025], 0.006);
  contactShadow(room, 3, 0.5, 4.8, 1.9, 0.3);
  // Stove, burners, pot handles, vegetables and preparation tools.
  box(room, steel, [3.5, 0.61, -1.67], [2.65, 1.22, 1.15], 0.045);
  const stoveTop=box(room, dark, [3.5, 1.25, -1.67], [2.68, 0.065, 1.20], 0.025);
  for (const x of [2.8, 3.65, 4.25]) {
    cylinder(room, dark, [x, 1.30, -1.4], 0.26, 0.26, 0.035);
    cylinder(room, steel, [x, 1.33, -1.4], 0.18, 0.18, 0.035);
  }
  const pot = cylinder(room, steel, [3.65, 1.49, -1.45], 0.27, 0.23, 0.32);
  cylinder(room, material('#955d2f', 0.35), [3.65, 1.66, -1.45], 0.245, 0.245, 0.012);
  for (const s of [-1, 1]) line(room, [[3.65 + s * 0.23, 1.57, -1.45], [3.65 + s * 0.37, 1.57, -1.45], [3.65 + s * 0.37, 1.42, -1.45], [3.65 + s * 0.23, 1.42, -1.45]], steel, 0.027);
  const spoon = new T.Group(); room.add(spoon);
  box(spoon, wood, [0, 0.15, 0], [0.035, 0.40, 0.035], 0.015);
  ellipsoid(spoon, wood, [0, -0.08, 0], [0.07, 0.105, 0.035]);
  cylinder(room, steel, [2.8, 1.43, -1.4], 0.23, 0.18, 0.21);
  const lid = cylinder(room, steel, [2.8, 1.55, -1.4], 0.245, 0.245, 0.035);
  ellipsoid(room, dark, [2.8, 1.60, -1.4], [0.065, 0.035, 0.05]);
  for (let i = 0; i < 3; i++) cylinder(room, ivory, [4.15, 1.34 + i * 0.05, 0.45], 0.25, 0.22, 0.035);
  box(room, wood, [2.8, 1.34, 0.43], [0.62, 0.05, 0.42], 0.045);
  const red = material('#a84028'), green = material('#547447');
  for (let i = 0; i < 3; i++) ellipsoid(room, red, [2.62 + i * 0.13, 1.40, 0.40], [0.065, 0.057, 0.065]);
  line(room, [[2.95, 1.39, 0.30], [3.15, 1.39, 0.34], [3.18, 1.39, 0.49]], green, 0.04);
  box(room, steel, [4.5, 1.53, -2.39], [0.34, 0.5, 0.2], 0.025);
  for (let i = 0; i < 5; i++) cylinder(room, wood, [4.38 + i * 0.06, 1.93, -2.39], 0.018, 0.018, 0.34, 10);
  // Three pendants and visible luminous diffusers give the light a source.
  const lampGlow = new T.MeshStandardMaterial({ color: '#ffdaa1', emissive: '#ffc77a', emissiveIntensity: 3 });
  for (const x of [-2.65, 0.4, 3.4]) {
    cylinder(room, brass, [x, 4.38, -0.7], 0.015, 0.015, 1.45, 12);
    const shade = mesh(room, new T.SphereGeometry(0.32, 36, 20, 0, Math.PI * 2, 0, Math.PI / 2), navy, [x, 3.63, -0.7]);
    cylinder(room, lampGlow, [x, 3.625, -0.7], 0.29, 0.29, 0.025);
    const lamp = new T.PointLight('#ffd39d', 4, 6, 2); lamp.position.set(x, 3.55, -0.7); room.add(lamp);
  }
  function plant(x, z, scale = 1) {
    const p = new T.Group(); p.position.set(x, 0, z); p.scale.setScalar(scale); room.add(p);
    cylinder(p, textured('#e7dcc4', 'stone'), [0, 0.27, 0], 0.27, 0.21, 0.54);
    cylinder(p, material('#36332a'), [0, 0.55, 0], 0.23, 0.23, 0.02);
    const r = rng(99);
    for (let i = 0; i < 11; i++) {
      const a = i * 2.399, h = 0.65 + r() * 0.75, radial = 0.18 + r() * 0.15;
      line(p, [[0, 0.55, 0], [Math.cos(a) * radial * 0.5, h * 0.7, Math.sin(a) * radial * 0.5], [Math.cos(a) * radial, h, Math.sin(a) * radial]], green, 0.012);
      const ribs = [], tris = [];
      for (let j=0; j<=12; j++) {
        const u=j/12, w=.108*Math.sin(Math.PI*u)**.80, curve=.11*Math.sin(Math.PI*u);
        ribs.push(-w,u*.48,curve-w*.30, 0,u*.48,curve+.01, w,u*.48,curve-w*.3);
        if (j<12) for (let k=0; k<2; k++) { const n=j*3+k; tris.push(n,n+1,n+3,n+1,n+4,n+3); }
      }
      const geo = new T.BufferGeometry(); geo.setAttribute('position',new T.Float32BufferAttribute(ribs,3)); geo.setIndex(tris); geo.computeVertexNormals();
      const leafMat = material(i%2 ? '#35563c' : '#577643',.55); leafMat.side=T.DoubleSide;
      const leaf = mesh(p,geo,leafMat,[Math.cos(a)*radial,h-.06,Math.sin(a)*radial]);
      leaf.rotation.set(Math.cos(a)*.75,a,Math.sin(a)*.60);

    }
    contactShadow(room, x, z, 1.1 * scale, 0.9 * scale, 0.2);
  }
  plant(-4.1, 1.70, 1.0); plant(4.65, 1.75, 0.72);
  const servingX=3.70, servingZ=.18;
  cylinder(room,ivory,[servingX,1.34,servingZ],.22,.186,.045,48);
  const sauce=material('#bf692b',.7), parsley=material('#45764a',.87);
  for (let i=0;i<7;i++) {
    const a=i*2.4, r=.033*Math.sqrt(i);
    const bite=ellipsoid(room,sauce,[servingX+r*Math.cos(a),1.38,servingZ+r*Math.sin(a)],[.068,.042,.050]);
    bite.rotation.y=a;
  }
  const herb=Array.from({length:8},(_,i)=>ellipsoid(room,parsley,[0,0,0],[.012,.005,.008]));
  function dressPlate(grip,t) {
    herb.forEach((leaf,i)=>{
      const u=(t-10.71-i*.077)/.40;
      leaf.visible=u>=0;
      if(!leaf.visible) return;
      const fall=Math.min(1,u);
      leaf.position.copy(grip).lerp(v(servingX+.074*Math.sin(i*2.4),1.421,servingZ+.055*Math.cos(i*2.4)),fall*fall);
      leaf.rotation.y=i+fall*2;
    });
  }
  const solids=[[passTop,'pass'],[stoveTop,'stove']].map(([node,name])=>{
    const box=new T.Box3().setFromObject(node);
    box.min.y=0;
    return {name,box};
  });
  return { room, solids, dressPlate, focusOnChef, terminal, tabletScreen, tabletCheck, spoon, pot, lampGlow };
}
