import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { Frame } from '../../../shared/physics/BilliardPhysics.js';
import { depth, headString, pockets, radius, width } from '../../../shared/physics/TableConfig.js';
import type { Aim } from '../../../shared/protocol/SocketEvents.js';
import { BallMesh } from './BallMesh.js';
import { TableMesh } from './TableMesh.js';
import { CueStickMesh } from './CueStickMesh.js';
import { PoolHall } from './PoolHall.js';
import { CameraController } from './CameraController.js';
export type Guide = 'Long' | 'Short' | 'Off';

export class SceneManager {
  renderer: T.WebGLRenderer;
  scene = new T.Scene();
  table = new TableMesh();
  balls = Array.from({ length: 16 }, (_, id) => new BallMesh(id));
  cue = new CueStickMesh();
  camera = new CameraController();
  aim: Aim = { aimAngle: 0, elevation: 0, spinOffset: { x: 0, y: 0 }, pullback: 0 };
  guide: Guide = 'Long';
  showCue = true;
  moving = false;
  showKitchen = false;
  calledPocket: number | undefined;
  placementPoint: { x: number; z: number } | undefined;
  private lost = false;
  private ray = new T.Raycaster();
  private plane = new T.Plane(new T.Vector3(0, 1, 0), 0);
  private lines = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ color: 0xf5ffe9, transparent: true, opacity: .88, side: T.DoubleSide }));
  private placementMarker = new T.Mesh(new T.RingGeometry(radius, radius + .006, 40), new T.MeshBasicMaterial({ color: 0xffdea0, side: T.DoubleSide }));
  private ghost = new T.Mesh(new T.RingGeometry(radius - .0015, radius, 42), new T.MeshBasicMaterial({ color: 0xe6fbf4, transparent: true, opacity: .8, side: T.DoubleSide }));
  private callMarker = new T.Mesh(new T.RingGeometry(.074, .084, 40), new T.MeshBasicMaterial({ color: 0xffda8b, side: T.DoubleSide }));
  private kitchenLine = new T.Mesh(new T.PlaneGeometry(.008, depth - .045), new T.MeshBasicMaterial({ color: 0xffd28b, transparent: true, opacity: .85, side: T.DoubleSide }));
  private focus = new T.Vector3();
  private environment?: T.WebGLRenderTarget;
  private guideKey = '';

  constructor(readonly host: HTMLElement, onContext: (lost: boolean) => void) {
    this.renderer = new T.WebGLRenderer({ antialias: true, alpha: false, failIfMajorPerformanceCaveat: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFShadowMap;
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.domElement.tabIndex = 0;
    this.renderer.domElement.setAttribute('aria-label', '3D billiards table');
    this.renderer.domElement.addEventListener('webglcontextlost', event => { event.preventDefault(); this.lost = true; onContext(true); });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.makeEnvironment();
      this.lost = false;
      onContext(false);
    });
    host.append(this.renderer.domElement);
    const resize = () => {
      const { clientWidth: w, clientHeight: h } = host;
      if (!w || !h) return;
      this.camera.resize(w, h);
      this.renderer.setSize(w, h);
    };
    new ResizeObserver(resize).observe(host);
    resize();
    this.scene.background = new T.Color(0x161c1b);
    this.scene.fog = new T.FogExp2(0x161c1b, .105);
    this.makeEnvironment();
    this.scene.add(new T.HemisphereLight(0xbad5d5, 0x542e22, .83));
    for (const x of [-.68, .68]) {
      const light = new T.SpotLight(0xffead0, 20, 6, .73, .59, 2);
      light.position.set(x, 1.78, 0);
      light.target.position.set(x * .66, 0, 0);
      light.castShadow = x < 0;
      light.shadow.mapSize.set(1024, 1024);
      light.shadow.bias = -.00008;
      light.shadow.normalBias = .006;
      this.scene.add(light, light.target);
    }
    this.scene.add(new PoolHall(), this.table, ...this.balls, this.cue, this.lines, this.ghost, this.placementMarker, this.callMarker, this.kitchenLine);
    this.placementMarker.rotation.x = -Math.PI / 2;
    this.placementMarker.visible = false;
    this.callMarker.rotation.x = -Math.PI / 2;
    this.callMarker.visible = false;
    this.kitchenLine.rotation.x = -Math.PI / 2;
    this.kitchenLine.position.set(headString, .004, 0);
    this.kitchenLine.visible = false;
    this.ghost.rotation.x = -Math.PI / 2;
  }

  private makeEnvironment() {
    this.environment?.dispose();
    const pmrem = new T.PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    this.environment = pmrem.fromScene(room, .04);
    this.scene.environment = this.environment.texture;
    this.scene.environmentIntensity = .5;
    room.dispose();
    pmrem.dispose();
  }

  setFrame(frame: Frame, roll: boolean) {
    this.guideKey = '';
    let best = 0;
    this.balls.forEach((ball, i) => {
      const x = frame[3 * i] / 10000, z = frame[3 * i + 1] / 10000, y = frame[3 * i + 2] / 10000;
      if (frame[3 * i] === 32767) { ball.visible = false; return; }
      const distance = Math.hypot(x - ball.position.x, z - ball.position.z);
      if (roll && distance > best) {
        best = distance;
        this.focus.set(x, y, z);
      }
      ball.move(x, y, z, roll);
      ball.visible = true;
    });
  }

  point(clientX: number, clientY: number) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.ray.setFromCamera(new T.Vector2((clientX - rect.x) / rect.width * 2 - 1, 1 - (clientY - rect.y) / rect.height * 2), this.camera.camera);
    return this.ray.ray.intersectPlane(this.plane, new T.Vector3());
  }

  render(delta: number) {
    if (this.lost) return;
    const cue = this.balls[0];
    this.cue.visible = cue.visible && this.showCue && !this.moving;
    if (this.cue.visible) this.cue.point(cue.position, this.aim);
    this.lines.visible = this.ghost.visible = false;
    if (this.cue.visible && this.guide !== 'Off') this.updateGuide(cue.position);
    this.placementMarker.visible = this.placementPoint !== undefined;
    if (this.placementPoint) this.placementMarker.position.set(this.placementPoint.x, .006, this.placementPoint.z);
    const pocket = this.calledPocket === undefined ? undefined : pockets[this.calledPocket];
    this.callMarker.visible = !!pocket;
    if (pocket) this.callMarker.position.set(pocket.x, .028, pocket.z);
    this.kitchenLine.visible = this.showKitchen;
    this.camera.placement = !!this.placementPoint;
    this.camera.update(cue.position, this.aim.aimAngle, this.moving, this.focus, delta);
    this.renderer.render(this.scene, this.camera.camera);
  }

  private updateGuide(start: T.Vector3) {
    const angle = this.aim.aimAngle;
    const key = `${start.x},${start.z},${angle},${this.guide}`;
    if (key === this.guideKey) {
      this.lines.visible = this.ghost.visible = true;
      return;
    }
    this.guideKey = key;
    const dx = Math.cos(angle), dz = Math.sin(angle);
    const railX = (Math.sign(dx) * (width / 2 - radius) - start.x) / dx;
    const railZ = (Math.sign(dz) * (depth / 2 - radius) - start.z) / dz;
    const endDist = Math.min(this.guide === 'Short' ? .52 : 4, Math.abs(dx) < 1e-6 ? Infinity : railX, Math.abs(dz) < 1e-6 ? Infinity : railZ);
    let hit: BallMesh | undefined;
    let distance = endDist;
    for (const ball of this.balls.slice(1)) {
      if (!ball.visible) continue;
      const x = ball.position.x - start.x, z = ball.position.z - start.z;
      const along = x * dx + z * dz;
      const offset = x * dz - z * dx;
      if (along <= 0 || Math.abs(offset) > radius * 2) continue;
      const entry = along - Math.sqrt(4 * radius * radius - offset * offset);
      if (entry < 0 || entry >= distance) continue;
      hit = ball;
      distance = entry;
    }
    const y = .005;
    const x = start.x + dx * distance, z = start.z + dz * distance;
    const vertices: number[] = [];
    const line = (ax: number, az: number, bx: number, bz: number, halfWidth: number) => {
      const length = Math.hypot(bx - ax, bz - az);
      if (length < .001) return;
      const nx = (bz - az) / length * halfWidth, nz = (ax - bx) / length * halfWidth;
      vertices.push(
        ax + nx, y, az + nz, ax - nx, y, az - nz, bx + nx, y, bz + nz,
        bx + nx, y, bz + nz, ax - nx, y, az - nz, bx - nx, y, bz - nz,
      );
    };
    line(start.x, start.z, x, z, .0038);
    this.ghost.position.set(x, y, z);
    this.ghost.visible = true;
    if (hit) {
      const normal = new T.Vector3(hit.position.x - x, 0, hit.position.z - z).normalize();
      line(hit.position.x, hit.position.z, hit.position.x + normal.x * .43, hit.position.z + normal.z * .43, .0034);
      const tangent = new T.Vector3(dx, 0, dz).addScaledVector(normal, -(dx * normal.x + dz * normal.z));
      line(x, z, x + tangent.x * .28, z + tangent.z * .28, .0024);
    }
    this.lines.geometry.dispose();
    this.lines.geometry = new T.BufferGeometry();
    this.lines.geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    this.lines.visible = true;
  }
}
