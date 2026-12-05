import * as T from 'three';
import { depth, pockets, width } from '../../../shared/physics/TableConfig.js';

export function grain(kind: 'felt' | 'wood') {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const context = canvas.getContext('2d')!;
  const pixels = context.createImageData(256, 256);
  let seed = 108;
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      seed = (1664525 * seed + 1013904223) >>> 0;
      const random = seed / 4294967296;
      const band = Math.sin(y * .26 + Math.sin(x * .028) * 2.2) * 12 + Math.sin(y * .81 + x * .013) * 8;
      const level = kind === 'felt' ? 197 + random * 50 + (x + y) % 2 * 11 : 64 + band + random * 13;
      const i = (y * 256 + x) * 4;
      pixels.data.set([level, kind === 'wood' ? level * .62 : level, kind === 'wood' ? level * .41 : level, 255], i);
    }
  }
  context.putImageData(pixels, 0, 0);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  if (kind === 'felt') texture.repeat.set(6, 3);
  return texture;
}

export class TableMesh extends T.Group {
  private felt = new T.MeshStandardMaterial({ color: 0x12452e, map: grain('felt'), roughness: .93 });
  private cushion = new T.MeshStandardMaterial({ color: 0x133a28, roughness: .85 });

  constructor() {
    super();
    const wood = new T.MeshPhysicalMaterial({ map: grain('wood'), roughness: .39, clearcoat: .3 });
    const frame = new T.MeshStandardMaterial({ color: 0x241c1b, roughness: .66 });
    const brass = new T.MeshStandardMaterial({ color: 0xaf8953, roughness: .34, metalness: .65 });
    const dark = new T.MeshStandardMaterial({ color: 0x120e0d, roughness: .96 });
    const chrome = new T.MeshStandardMaterial({ color: 0xb8c1c2, roughness: .27, metalness: .83 });
    const leather = new T.MeshStandardMaterial({ color: 0x45302a, roughness: .64 });

    const box = (w: number, h: number, d: number, x: number, y: number, z: number, material: T.Material) => {
      const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), material);
      mesh.position.set(x, y, z);
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      this.add(mesh);
      return mesh;
    };

    // The bed and rails are cut around all six pocket mouths.
    const bed = new T.Shape();
    const corner = .074;
    const side = .068;
    const halfX = width / 2, halfZ = depth / 2;
    bed.moveTo(-halfX + corner, -halfZ);
    bed.lineTo(-side, -halfZ);
    bed.quadraticCurveTo(0, -halfZ + side * 1.75, side, -halfZ);
    bed.lineTo(halfX - corner, -halfZ);
    bed.quadraticCurveTo(halfX - corner, -halfZ + corner, halfX, -halfZ + corner);
    bed.lineTo(halfX, halfZ - corner);
    bed.quadraticCurveTo(halfX - corner, halfZ - corner, halfX - corner, halfZ);
    bed.lineTo(side, halfZ);
    bed.quadraticCurveTo(0, halfZ - side * 1.75, -side, halfZ);
    bed.lineTo(-halfX + corner, halfZ);
    bed.quadraticCurveTo(-halfX + corner, halfZ - corner, -halfX, halfZ - corner);
    bed.lineTo(-halfX, -halfZ + corner);
    bed.quadraticCurveTo(-halfX + corner, -halfZ + corner, -halfX + corner, -halfZ);
    const geometry = new T.ShapeGeometry(bed, 18);
    const uv = geometry.getAttribute('uv');
    const positions = geometry.getAttribute('position');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, positions.getX(i) / width + .5, positions.getY(i) / depth + .5);
    const surface = new T.Mesh(geometry, this.felt);
    surface.rotation.x = -Math.PI / 2;
    surface.receiveShadow = true;
    this.add(surface);
    box(width + .16, .17, depth + .16, 0, -.15, 0, frame);
    box(width + .13, .013, depth + .17, 0, -.142, 0, brass);
    box(width + .10, .075, depth + .12, 0, -.233, 0, wood);
    for (const x of [-1.07, 1.07]) for (const z of [-.48, .48]) {
      box(.165, .58, .16, x, -.48, z, wood);
      box(.18, .033, .175, x, -.768, z, brass);
    }
    const rail = (length: number, x: number, z: number, rotation: number, diamonds: number) => {
      const segment = new T.Group();
      segment.position.set(x, 0, z);
      segment.rotation.y = rotation;
      this.add(segment);
      segment.add(box(length, .093, .107, 0, .009, .059, wood));
      segment.add(box(length, .018, .008, 0, .046, .112, brass));
      const section = new T.Shape();
      section.moveTo(-.02, .008);
      section.lineTo(.013, .007);
      section.lineTo(.022, .043);
      section.lineTo(-.006, .036);
      section.closePath();
      const rubber = new T.Mesh(new T.ExtrudeGeometry(section, { depth: length - .025, bevelEnabled: true, bevelThickness: .008, bevelSize: .006, bevelSegments: 2 }), this.cushion);
      rubber.rotation.y = -Math.PI / 2;
      rubber.position.x = (length - .025) / 2;
      rubber.receiveShadow = true;
      segment.add(rubber);
      for (let i = 1; i <= diamonds; i++) {
        const sight = box(.012, .003, .012, length * (i / (diamonds + 1) - .5), .057, .063, brass);
        sight.rotation.y = Math.PI / 4;
        segment.add(sight);
      }
    };
    for (const sign of [-1, 1]) {
      for (const x of [-halfX / 2, halfX / 2]) rail(halfX - .148, x, sign * halfZ, sign < 0 ? Math.PI : 0, 3);
      rail(depth - .152, sign * halfX, 0, sign * Math.PI / 2, 3);
    }
    for (const { x, z } of pockets) {
      const rim = new T.Mesh(new T.TorusGeometry(x === 0 ? .067 : .073, .009, 12, 36), leather);
      rim.rotation.x = -Math.PI / 2;
      rim.position.set(x, .012, z);
      this.add(rim);
      const lip = new T.Mesh(new T.TorusGeometry(x === 0 ? .071 : .077, .0035, 8, 36), chrome);
      lip.rotation.x = rim.rotation.x;
      lip.position.set(x, .018, z);
      this.add(lip);
      const cup = new T.Mesh(new T.CylinderGeometry(x === 0 ? .063 : .069, .046, .04, 32), dark);
      cup.position.set(x, -.023, z);
      this.add(cup);
    }
    const spot = new T.Mesh(new T.CircleGeometry(.008, 16), new T.MeshBasicMaterial({ color: 0xc0dce2, transparent: true, opacity: .44 }));
    spot.rotation.x = -Math.PI / 2;
    spot.position.set(.52, .0004, 0);
    this.add(spot);
  }

  setFelt(green: boolean) {
    this.felt.color.setHex(green ? 0x12452e : 0x317e9c);
    this.cushion.color.setHex(green ? 0x133a28 : 0x214e64);
  }
}
