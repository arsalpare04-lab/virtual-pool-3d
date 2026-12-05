import * as T from 'three';
import { radius } from '../../../shared/physics/TableConfig.js';
import type { Aim } from '../../../shared/protocol/SocketEvents.js';

export class CueStickMesh extends T.Group {
  constructor() {
    super();
    const section = (length: number, tip: number, butt: number, center: number, color: number) => {
      const mesh = new T.Mesh(new T.CylinderGeometry(tip, butt, length, 16), new T.MeshStandardMaterial({ color, roughness: .44 }));
      mesh.rotation.z = -Math.PI / 2;
      mesh.position.x = -center;
      mesh.castShadow = true;
      this.add(mesh);
    };
    section(.010, .006, .006, .005, 0x5bacba);
    section(.025, .006, .0068, .0225, 0xf3dcb1);
    section(.69, .0068, .0115, .38, 0xc69b64);
    section(.19, .0115, .0145, .82, 0x8d422b);
    section(.39, .0145, .015, 1.11, 0x231c24);
    section(.025, .015, .015, 1.318, 0x9d7749);
  }

  point(cue: T.Vector3, aim: Aim) {
    const angle = aim.aimAngle;
    const distance = radius + .035 + aim.pullback * .31;
    const elevation = aim.elevation * Math.PI / 180;
    this.position.set(cue.x - Math.cos(angle) * distance, Math.max(.016, cue.y + aim.spinOffset.y * radius + distance * Math.sin(elevation)), cue.z - Math.sin(angle) * distance);
    this.position.x -= Math.sin(angle) * aim.spinOffset.x * radius;
    this.position.z += Math.cos(angle) * aim.spinOffset.x * radius;
    this.quaternion.setFromUnitVectors(new T.Vector3(1, 0, 0), new T.Vector3(Math.cos(angle) * Math.cos(elevation), -Math.sin(elevation), Math.sin(angle) * Math.cos(elevation)));
  }
}
