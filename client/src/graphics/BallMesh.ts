import * as T from 'three';
import { radius } from '../../../shared/physics/TableConfig.js';

export const ballColors = ['#fff8e8', '#f4c42d', '#2773cf', '#e94441', '#824caf', '#f68a32', '#3a9565', '#96383c', '#151821'];

function texture(id: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const color = ballColors[id > 8 ? id - 8 : id];
  ctx.fillStyle = id > 8 ? '#fff5db' : color;
  ctx.fillRect(0, 0, 512, 256);
  if (id > 8) {
    ctx.fillStyle = color;
    ctx.fillRect(0, 73, 512, 110);
  }
  for (const x of [128, 384]) {
    ctx.fillStyle = id ? '#fff6e4' : '#b95142';
    ctx.beginPath();
    ctx.arc(x, 128, id ? 27 : 6, 0, Math.PI * 2);
    ctx.fill();
    if (!id) continue;
    ctx.fillStyle = '#161319';
    ctx.font = 'bold 34px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(id), x, 129);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

const geometry = new T.SphereGeometry(radius, 32, 24);
export class BallMesh extends T.Mesh {
  constructor(id: number) {
    super(geometry, new T.MeshPhysicalMaterial({
      map: texture(id), roughness: .08, metalness: 0, clearcoat: 1, clearcoatRoughness: .13, envMapIntensity: .75,
    }));
    this.castShadow = true;
    this.rotation.x = -Math.PI / 2;
  }

  move(x: number, y: number, z: number, roll: boolean) {
    const dx = x - this.position.x, dz = z - this.position.z;
    const distance = Math.hypot(dx, dz);
    if (roll && this.visible && distance > .00001 && distance < .24) {
      this.rotateOnWorldAxis(new T.Vector3(dz / distance, 0, -dx / distance), distance / radius);
    }
    this.position.set(x, y + radius, z);
  }
}
