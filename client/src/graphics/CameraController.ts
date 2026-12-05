import * as T from 'three';
export type View = 'follow' | 'overhead' | 'pov' | 'orbit';

export class CameraController {
  camera = new T.PerspectiveCamera(43, 1, .025, 45);
  view: View = 'follow';
  orbit = .11;
  orbitHeight = .78;
  private target = new T.Vector3();
  private position = new T.Vector3();
  private center = new T.Vector3();

  constructor() {
    this.camera.position.set(.24, 2.6, 2.5);
  }

  update(cue: T.Vector3, aim: number, moving: boolean, action: T.Vector3, delta: number) {
    const scale = Math.max(1, 1.22 / this.camera.aspect);
    this.target.set(0, -.16, 0);
    if (this.view === 'pov') {
      this.position.set(cue.x - Math.cos(aim) * .72, .27, cue.z - Math.sin(aim) * .72);
      this.target.set(cue.x + Math.cos(aim) * .62, .02, cue.z + Math.sin(aim) * .62);
    } else if (this.view === 'overhead') {
      this.position.set(0, 3.35 * scale, .006);
    } else if (this.view === 'orbit') {
      const distance = 3.46 * scale;
      this.position.set(Math.sin(this.orbit) * Math.cos(this.orbitHeight) * distance, Math.sin(this.orbitHeight) * distance, Math.cos(this.orbit) * Math.cos(this.orbitHeight) * distance);
    } else {
      const influence = moving ? .24 : 0;
      this.target.x = action.x * influence;
      this.target.z = action.z * influence;
      this.position.set(.2 * scale + this.target.x, 2.45 * scale, 2.12 * scale + this.target.z);
    }
    const ease = 1 - Math.exp(-delta * 7);
    this.camera.position.lerp(this.position, ease);
    this.center.lerp(this.target, ease);
    this.camera.lookAt(this.center);
  }
}
