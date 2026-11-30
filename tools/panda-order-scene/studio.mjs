import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const mix = T.MathUtils.lerp;
export const clamp = T.MathUtils.clamp;
export const progress = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
export const ease = x => x * x * x * (x * (x * 6 - 15) + 10);
export function rng(seed = 9183) {
  return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
}
export const material = (color, roughness = 0.6, metalness = 0) => new T.MeshStandardMaterial({ color, roughness, metalness });
export function mesh(parent, geometry, mat, position = [0, 0, 0]) {
  const o = new T.Mesh(geometry, mat);
  o.position.set(...position);
  o.castShadow = o.receiveShadow = true;
  parent.add(o);
  return o;
}
export function box(parent, mat, p, size, radius = 0.035) {
  return mesh(parent, new RoundedBoxGeometry(...size, 3, radius), mat, p);
}
const sphere = new T.SphereGeometry(1, 40, 24);
export function ellipsoid(parent, mat, p, size) {
  const o = mesh(parent, sphere, mat, p); o.scale.set(...size); return o;
}
export function cylinder(parent, mat, p, top, bottom, height, sides = 40) {
  return mesh(parent, new T.CylinderGeometry(top, bottom, height, sides), mat, p);
}
export function line(parent, points, mat, radius = 0.015) {
  return mesh(parent, new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p => Array.isArray(p) ? v(...p) : p)), 28, radius, 7), mat);
}
export function segment(o, a, b, radius) {
  o.position.copy(a).lerp(b, 0.5);
  o.quaternion.setFromUnitVectors(v(0, 1, 0), b.clone().sub(a).normalize());
  o.scale.set(radius, a.distanceTo(b) * 0.5 + radius * 0.5, radius);
}
export function label(parent, text, p, width, height, { color = '#fff6df', fontSize = 100, background, align = 'center' } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = Math.round(1024 * height / width);
  const c = canvas.getContext('2d');
  if (background) { c.fillStyle = background; c.fillRect(0, 0, canvas.width, canvas.height); }
  c.font = `700 ${fontSize}px Gilroy, sans-serif`;
  c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = color;
  c.fillText(text, align === 'center' ? 512 : 32, canvas.height / 2);
  const texture = new T.CanvasTexture(canvas); texture.colorSpace = T.SRGBColorSpace;
  const mat = new T.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false });
  return mesh(parent, new T.PlaneGeometry(width, height), mat, p);
}
export function surfaceTexture(kind = 'stone', seed = 123) {
  const r = rng(seed), c = document.createElement('canvas'); c.width = c.height = 1024;
  const x = c.getContext('2d');
  x.fillStyle = kind === 'wood' ? '#876442' : kind === 'tile' ? '#bcb7a9' : '#a9a69c'; x.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 95000; i++) {
    const gray = 65 + Math.floor(r() * 140);
    x.strokeStyle = kind === 'wood' ? `rgba(${gray + 30},${gray},${gray - 20},.13)` : `rgba(${gray},${gray},${gray},.2)`;
    const px = r() * 1024, py = r() * 1024;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + (kind === 'wood' ? 5 + r() * 70 : r() * 3), py + r() * 3); x.stroke();
  }
  if (kind === 'tile') {
    x.strokeStyle = '#7c7d76'; x.lineWidth = 3;
    for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 256, 0); x.lineTo(i * 256, 1024); x.moveTo(0, i * 256); x.lineTo(1024, i * 256); x.stroke(); }
  }
  const texture = new T.CanvasTexture(c); texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}
export function textured(color, kind, repeat = 1) {
  const mat = material(color, kind === 'wood' ? 0.48 : 0.86);
  mat.map = surfaceTexture(kind); mat.map.repeat.set(repeat, repeat);
  mat.bumpMap = mat.map; mat.bumpScale = 0.018;
  return mat;
}
export function contactShadow(parent, x, z, width, depth, opacity = 0.25) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d'), g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, `rgba(15,20,18,${opacity})`); g.addColorStop(1, 'rgba(15,20,18,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  const o = mesh(parent, new T.PlaneGeometry(width, depth), new T.MeshBasicMaterial({ map: new T.CanvasTexture(canvas), transparent: true, depthWrite: false }), [x, 0.021, z]);
  o.rotation.x = -Math.PI / 2; o.castShadow = o.receiveShadow = false; return o;
}
