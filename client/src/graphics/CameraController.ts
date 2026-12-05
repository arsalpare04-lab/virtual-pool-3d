import * as T from 'three';
export type View = 'follow' | 'overhead' | 'pov' | 'orbit';

export class CameraController {
  camera = new T.PerspectiveCamera(48, 1, .025, 30);
  view: View = 'pov';
  placement = false;
  orbit = .11;
  orbitHeight = .78;
  private target = new T.Vector3();
  private position = new T.Vector3();
  private center = new T.Vector3();
  private initialized = false;

  update(cue: T.Vector3, aim: number, moving: boolean, action: T.Vector3, delta: number) {
    const scale = Math.max(1, 1.35 / this.camera.aspect);
    this.target.set(0, -.16, 0);
    if (this.placement || this.view === 'overhead') {
      this.position.set(0, 3.15 * Math.max(1, 1.16 / this.camera.aspect), .006);
      this.target.set(0, 0, 0);
    } else if (this.view === 'pov' && !moving) {
      const dx = Math.cos(aim), dz = Math.sin(aim);
      const setback = 1.69 + Math.min(.55, (scale - 1) * .85);
      this.position.set(cue.x - dx * setback, .345, cue.z - dz * setback);
      this.target.set(cue.x + dx * 1.24, .19, cue.z + dz * 1.24);
    } else if (this.view === 'orbit') {
      const distance = 3.25 * Math.min(1.4, scale);
      this.position.set(Math.sin(this.orbit) * Math.cos(this.orbitHeight) * distance, Math.sin(this.orbitHeight) * distance, Math.cos(this.orbit) * Math.cos(this.orbitHeight) * distance);
    } else {
      const influence = moving ? .21 : 0;
      this.target.x = action.x * influence;
      this.target.z = action.z * influence;
      this.position.set(.2 * scale + this.target.x, 2.4 * scale, 1.99 * scale + this.target.z);
    }
    const ease = this.initialized ? 1 - Math.exp(-delta * 9) : 1;
    this.camera.position.lerp(this.position, ease);
    this.center.lerp(this.target, ease);
    this.camera.lookAt(this.center);
    this.initialized = true;
  }
}
