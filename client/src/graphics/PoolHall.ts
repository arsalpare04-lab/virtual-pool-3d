import * as T from 'three';
import { grain } from './TableMesh.js';

function masonry() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const context = canvas.getContext('2d')!;
  const pixels = context.createImageData(256, 256);
  let seed = 264;
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    seed = (1664525 * seed + 1013904223) >>> 0;
    const row = Math.floor(y / 32);
    const mortar = y % 32 < 2 || (x + (row % 2) * 32) % 64 < 2;
    const noise = seed / 4294967296;
    const shade = mortar ? 62 + 12 * noise : 96 + 12 * Math.sin(row * 7.1 + x * .035) + 12 * Math.sin(x * .11 + y * .065) + noise * 22;
    pixels.data.set([shade * .96, shade, shade * .98, 255], (y * 256 + x) * 4);
  }
  context.putImageData(pixels, 0, 0);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.repeat.set(3, 1.6);
  return texture;
}

export class PoolHall extends T.Group {
  constructor() {
    super();
    const wall = new T.MeshStandardMaterial({ map: masonry(), color: 0x80938a, roughness: .96 });
    const wood = new T.MeshStandardMaterial({ map: grain('wood'), color: 0xc79871, roughness: .58 });
    const floor = new T.MeshStandardMaterial({ color: 0x363736, roughness: .94 });
    const metal = new T.MeshStandardMaterial({ color: 0x252c29, metalness: .45, roughness: .52 });
    const brass = new T.MeshStandardMaterial({ color: 0xa98657, metalness: .6, roughness: .47 });
    const ceramic = new T.MeshStandardMaterial({ color: 0x9aaba0, roughness: .4 });
    const burgundy = new T.MeshStandardMaterial({ color: 0x5c3431, roughness: .56 });
    const bulb = new T.MeshBasicMaterial({ color: 0xffe1ad });
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, material: T.Material) => {
      const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), material);
      mesh.position.set(x, y, z);
      mesh.receiveShadow = true;
      this.add(mesh);
      return mesh;
    };
    const cylinder = (top: number, bottom: number, h: number, x: number, y: number, z: number, material: T.Material) => {
      const mesh = new T.Mesh(new T.CylinderGeometry(top, bottom, h, 14), material);
      mesh.position.set(x, y, z);
      mesh.receiveShadow = true;
      this.add(mesh);
      return mesh;
    };

    box(8.5, .14, 7.7, 0, -.862, 0, floor);
    for (const x of [-4.26, 4.26]) {
      box(.14, 3.16, 7.8, x, .79, 0, wall);
      box(.055, .16, 7.63, x * .98, -.71, 0, wood);
      for (const z of [-3.55, -1.73, 1.73, 3.55]) box(.15, 3.16, .13, x * .98, .79, z, wood);
    }
    for (const z of [-3.85, 3.85]) {
      box(8.5, 3.16, .14, 0, .79, z, wall);
      box(8.4, .16, .055, 0, -.71, z * .978, wood);
      for (const x of [-3.5, -1.75, 1.75, 3.5]) box(.13, 3.16, .15, x, .79, z * .978, wood);
    }

    // Cabinets, shelves, stool legs, and loose objects along the back wall.
    box(.59, .92, 5.07, 3.67, -.33, 0, wood);
    box(.75, .08, 5.18, 3.64, .17, 0, wood);
    box(.54, .055, 5.01, 3.64, -.71, 0, metal);
    for (let i = 0; i < 10; i++) {
      const z = (i - 4.5) * .5;
      box(.034, .57, .465, 3.357, -.326, z, i % 2 ? wood : metal);
      box(.033, .022, .14, 3.322, -.106, z, brass);
    }
    for (const y of [.48, .87]) {
      box(.38, .045, 3.26, 3.97, y, -.62, wood);
      for (const z of [-2.16, -.72, .88]) box(.19, .135, .052, 4.01, y - .076, z, metal);
      for (let i = 0; i < 12; i++) {
        const z = -2.12 + i * .25;
        const height = .07 + (i % 4) * .046;
        const material = [ceramic, metal, burgundy, brass][(i + Math.round(y * 10)) % 4];
        cylinder(.032, .036, height, 3.96 + (i % 2) * .065, y + .023 + height / 2, z, material);
        cylinder(.02, .023, .017, 3.96 + (i % 2) * .065, y + .025 + height, z, metal);
      }
    }
    for (const z of [-1.65, -.35, 1.15]) {
      cylinder(.17, .169, .07, 2.92, -.23, z, burgundy);
      cylinder(.028, .038, .52, 2.92, -.51, z, metal);
      cylinder(.145, .155, .025, 2.92, -.77, z, metal);
    }
    cylinder(.045, .033, .12, 3.46, .27, .42, ceramic);
    cylinder(.058, .049, .13, 3.53, .275, -1.71, metal);
    box(.29, .055, .25, 3.61, .238, .98, burgundy);
    box(.19, .045, .17, 3.59, .285, .93, metal);

    // Wall-mounted cue racks on both sides give the other shooting angles a backdrop.
    for (const sign of [-1, 1]) {
      const z = sign * 3.72;
      box(1.18, .82, .06, .62, .59, z, metal);
      for (const y of [.22, .96]) box(1.23, .056, .11, .62, y, z - sign * .04, wood);
      for (let i = 0; i < 6; i++) {
        const x = .18 + i * .17;
        cylinder(.008, .016, .71, x, .59, z - sign * .082, brass);
        cylinder(.016, .016, .15, x, .31, z - sign * .082, wood);
      }
    }
    box(.55, 1.53, .07, -4.15, .03, .24, metal);
    box(.065, .033, .044, -4.05, .09, .41, brass);

    for (const z of [-1.5, 1.5]) {
      cylinder(.07, .205, .14, 3.51, 1.37, z, metal);
      cylinder(.169, .169, .01, 3.51, 1.297, z, bulb);
      cylinder(.009, .009, .8, 3.51, 1.84, z, metal);
      const glow = new T.PointLight(0xffc681, 13, 4, 2);
      glow.position.set(3.46, 1.25, z);
      this.add(glow);
    }
    for (const x of [-.68, .68]) {
      cylinder(.08, .29, .19, x, 1.89, 0, metal);
      cylinder(.25, .25, .012, x, 1.793, 0, bulb);
      cylinder(.012, .012, .53, x, 2.24, 0, metal);
    }
  }
}
