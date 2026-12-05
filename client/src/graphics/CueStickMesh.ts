import * as T from 'three';
import { depth, radius, width } from '../../../shared/physics/TableConfig.js';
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
    const dx = Math.cos(aim.aimAngle), dz = Math.sin(aim.aimAngle);
    const distance = radius + .019 + aim.pullback * .31;
    const contactHeight = Math.max(.016, cue.y + aim.spinOffset.y * radius);
    const railX = Math.abs(dx) < 1e-6 ? Infinity : (width / 2 + Math.sign(dx) * cue.x) / Math.abs(dx);
    const railZ = Math.abs(dz) < 1e-6 ? Infinity : (depth / 2 + Math.sign(dz) * cue.z) / Math.abs(dz);
    const railClearance = Math.min(.55, Math.atan2(.063 - contactHeight, Math.min(railX, railZ)));
    const elevation = Math.max(aim.elevation * Math.PI / 180, railClearance);
    const planDistance = distance * Math.cos(elevation);
    this.position.set(
      cue.x - dx * planDistance - dz * aim.spinOffset.x * radius,
      contactHeight + distance * Math.sin(elevation),
      cue.z - dz * planDistance + dx * aim.spinOffset.x * radius,
    );
    this.quaternion.setFromUnitVectors(new T.Vector3(1, 0, 0), new T.Vector3(dx * Math.cos(elevation), -Math.sin(elevation), dz * Math.cos(elevation)));
  }
}
