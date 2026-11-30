import * as T from 'three';

// Original frontal artwork supplies the surface color. Sculpt the muzzle,
// bridge and cheeks into the head so they keep depth as the actor turns.
export function portraitHead(texture, kind) {
  const panda = kind === 'panda';
  const geometry = new T.SphereGeometry(1, 96, 72);
  const positions = geometry.attributes.position;
  const blend = [];
  const gaussian = (x, y, width, height) => Math.exp(-((x / width) ** 2 + (y / height) ** 2));
  for (let i = 0; i < positions.count; ++i) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    const front = T.MathUtils.smoothstep(z, .06, .55);
    const bridge = gaussian(x, y + .10, panda ? .32 : .14, .42);
    const tip = gaussian(x, y + .32, panda ? .43 : .21, .21);
    const cheeks = gaussian(Math.abs(x) - .48, y + .15, .34, .32);
    const orbit = gaussian(Math.abs(x) - .35, y - .08, .19, .12);
    positions.setXYZ(i, x * (1 + (panda ? .06 : -.10) * Math.max(0, -y)), y,
      z + front * (.19 * bridge + .29 * tip + .07 * cheeks - .06 * orbit));
    // Use the original public cover directly. Its 540×960 frame contains
    // the head within this rectangle (pixel coordinates, top-left origin).
    if (panda) geometry.attributes.uv.setXY(i,.50 + x*.47,.50 + y*.49);
    else geometry.attributes.uv.setXY(i, (249+99*x)/540, 1-(309-145*y)/960);
    const avoidPrintedEars = panda ? 1 - T.MathUtils.smoothstep(Math.abs(x) + y * .93, 1.02, 1.24) : 1;
    blend.push(front * avoidPrintedEars);
  }
  geometry.computeVertexNormals();
  geometry.setAttribute('frontBlend', new T.Float32BufferAttribute(blend, 1));
  const mat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: panda ? .94 : .79, map: texture });
  const blink = { value: 0 };
  mat.onBeforeCompile = shader => {
    shader.uniforms.eyeClosure = blink;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float frontBlend; varying float vFrontBlend; varying float headY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFrontBlend = frontBlend; headY = position.y;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFrontBlend; varying float headY; uniform float eyeClosure;')
      .replace('#include <map_fragment>', `
        vec2 portraitUV = vMapUv;
        ${panda ? `float dx = (abs(portraitUV.x - .5) - .178) / .047;
          float eye = exp(-dx * dx) * (1.0 - smoothstep(.002,.053,abs(portraitUV.y-.526)));
          portraitUV.y += .053 * eye * eyeClosure;` : ''}
        vec3 portrait = texture2D(map, portraitUV).rgb;
        vec3 base = ${panda ? 'texture2D(map, vec2(.50,.76) + .09 * vMapUv).rgb' : 'mix(vec3(.205,.084,.060), vec3(.016,.013,.013), smoothstep(-.15,.47,headY))'};
        diffuseColor.rgb *= mix(base, portrait, vFrontBlend);
      `);
  };
  mat.customProgramCacheKey = () => 'portrait-' + kind;
  const head = new T.Mesh(geometry, mat);
  head.castShadow = head.receiveShadow = true;
  return { head, blink };
}

// Mirror a small forehead swatch so body fur follows each limb without a seam.
export function coatTexture(image) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const c = canvas.getContext('2d');
  for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
    c.save(); c.translate(x ? 256 : 0, y ? 256 : 0); c.scale(x ? -1 : 1, y ? -1 : 1);
    c.drawImage(image, image.width * .42, image.height * .13, image.width * .13, image.height * .13, 0, 0, 128, 128);
    c.restore();
  }
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(5, 3);
  return tex;
}
