import * as T from 'three';
export type View = 'follow' | 'overhead' | 'overhead2d' | 'pov' | 'orbit';

export class CameraController {
  private perspective = new T.PerspectiveCamera(48, 1, .025, 30);
  private orthographic = new T.OrthographicCamera(-1, 1, 1, -1, .025, 30);
  private useOrthographic = false;
  private overheadHeight = 2.5;
  view: View = 'pov';
  placement = false;
  orbit = .11;
  orbitHeight = .78;
  private target = new T.Vector3();
  private position = new T.Vector3();
  private center = new T.Vector3();
  private initialized = false;

  get camera() { return this.useOrthographic ? this.orthographic : this.perspective; }

  resize(width: number, height: number) {
    const aspect = width / height;
    this.perspective.aspect = aspect;
    this.perspective.updateProjectionMatrix();
    const halfHeight = Math.max(.93, 1.58 / aspect);
    this.orthographic.left = -halfHeight * aspect;
    this.orthographic.right = halfHeight * aspect;
    this.orthographic.bottom = -halfHeight;
    this.orthographic.top = halfHeight;
    this.orthographic.updateProjectionMatrix();
    this.overheadHeight = halfHeight / Math.tan(T.MathUtils.degToRad(this.perspective.fov) / 2);
  }

  update(cue: T.Vector3, aim: number, moving: boolean, action: T.Vector3, delta: number) {
    const scale = Math.max(1, 1.35 / this.perspective.aspect);
    const flat = this.placement || this.view === 'overhead2d';
    this.target.set(0, -.16, 0);
    if (flat) {
      this.position.set(0, this.overheadHeight, .006);
      this.target.set(0, 0, 0);
    } else if (this.view === 'overhead') {
      this.position.set(.16, 2.68 * scale, 1.19 * scale);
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
    this.perspective.position.lerp(this.position, ease);
    this.center.lerp(this.target, ease);
    this.perspective.lookAt(this.center);
    this.useOrthographic = flat && this.perspective.position.distanceTo(this.position) < .04 && this.center.length() < .025;
    if (this.useOrthographic) {
      this.orthographic.position.copy(this.perspective.position);
      this.orthographic.quaternion.copy(this.perspective.quaternion);
    }
    this.initialized = true;
  }
}
