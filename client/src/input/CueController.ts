import type { Aim } from '../../../shared/protocol/SocketEvents.js';
import { depth, headString, radius, width } from '../../../shared/physics/TableConfig.js';
import type { Shot } from '../../../shared/physics/BilliardPhysics.js';
import { element } from '../ui/HUD.js';
import type { SceneManager } from '../graphics/SceneManager.js';

export const rackAimAngle = .023;

export class CueController {
  private angle = rackAimAngle;
  private fine = 0;
  private elevation = 0;
  private spin = { x: 0, y: 0 };
  private pullback = 0;
  private power = .68;

  constructor(private scene: SceneManager, private hooks: {
    allowed: () => boolean;
    placing: () => boolean;
    behindHeadString: () => boolean;
    place: (x: number, z: number) => void;
    shoot: (shot: Shot) => void;
    unlock: () => void;
  }) {
    const surface = scene.renderer.domElement;
    const fine = element<HTMLInputElement>('fine');
    fine.addEventListener('input', () => { this.fine = Number(fine.value) * .001; });
    this.bindElevation();
    document.querySelectorAll<HTMLButtonElement>('[data-cue-move]').forEach(button => {
      button.addEventListener('click', () => this.nudge(button.dataset.cueMove ?? ''));
    });
    this.updatePower();
    element('shoot').addEventListener('click', () => this.shoot(this.power));
    surface.addEventListener('contextmenu', event => event.preventDefault());
    surface.addEventListener('wheel', event => {
      if (!this.hooks.allowed() || this.hooks.placing()) return;
      event.preventDefault();
      this.angle -= Math.sign(event.deltaY) * .003;
    }, { passive: false });

    let drag: { id: number; startX: number; x: number; y: number; orbit: boolean } | undefined;
    surface.addEventListener('pointerdown', event => {
      hooks.unlock();
      if (drag || (event.button !== 0 && (event.button !== 2 || scene.camera.view !== 'orbit'))) return;
      if (event.button === 0 && hooks.placing()) {
        const point = scene.point(event.clientX, event.clientY);
        if (point) hooks.place(point.x, point.z);
        return;
      }
      const orbit = scene.camera.view === 'orbit' && (event.button === 2 || event.altKey || event.pointerType === 'touch');
      if (!hooks.allowed() && !orbit) return;
      drag = { id: event.pointerId, startX: event.clientX, x: event.clientX, y: event.clientY, orbit };
      surface.setPointerCapture(event.pointerId);
    });
    surface.addEventListener('pointermove', event => {
      if (!drag || drag.id !== event.pointerId) return;
      const dx = event.clientX - drag.x;
      if (drag.orbit) {
        scene.camera.orbit -= dx * .009;
        scene.camera.orbitHeight = Math.min(1.53, Math.max(.17, scene.camera.orbitHeight + (event.clientY - drag.y) * .008));
      } else if (hooks.allowed() && !hooks.placing()) {
        this.angle -= dx * (event.shiftKey ? .00075 : .007);
      }
      drag.x = event.clientX;
      drag.y = event.clientY;
    });
    surface.addEventListener('pointerup', event => {
      if (drag?.id !== event.pointerId) return;
      if (!drag.orbit && Math.abs(drag.startX - event.clientX) < 3 && event.button === 0 && !hooks.placing()) {
        const point = scene.point(event.clientX, event.clientY);
        const cue = scene.balls[0].position;
        if (point && Math.hypot(point.x - cue.x, point.z - cue.z) > .05) this.angle = Math.atan2(point.z - cue.z, point.x - cue.x);
      }
      drag = undefined;
    });
    surface.addEventListener('lostpointercapture', () => { drag = undefined; });
    surface.addEventListener('keydown', event => {
      const direction = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Enter: 'center' }[event.key];
      if (direction) { event.preventDefault(); this.nudge(direction, event.shiftKey); }
      if (event.code === 'Space') { event.preventDefault(); this.shoot(this.power); }
    });
    this.bindSpin();
    this.bindStroke(element('stroke'));
    this.bindStroke(surface, () => scene.camera.view !== 'orbit');
  }

  get aim(): Aim {
    return { aimAngle: this.angle + this.fine, elevation: this.elevation, spinOffset: this.spin, pullback: this.pullback };
  }

  reset() {
    this.angle = rackAimAngle;
    this.fine = this.pullback = 0;
    this.setElevation(0);
    this.scene.placementPoint = undefined;
    this.power = .68;
    this.setSpin(0, 0);
    element<HTMLInputElement>('fine').value = '0';
    this.updatePower();
    element('stroke').style.setProperty('--pull', '0');
  }

  updatePlacement() {
    if (this.hooks.placing()) this.scene.placementPoint ??= { x: -.68, z: 0 };
    else this.scene.placementPoint = undefined;
  }

  private nudge(direction: string, precision = false) {
    if (!this.hooks.allowed()) return;
    if (this.hooks.placing()) {
      this.updatePlacement();
      const point = this.scene.placementPoint!;
      const distance = precision ? .015 : .045;
      if (direction === 'center') { this.hooks.place(point.x, point.z); return; }
      if (direction === 'left' || direction === 'right') {
        const limit = this.hooks.behindHeadString() ? headString : width / 2 - radius;
        point.x = Math.max(radius - width / 2, Math.min(limit, point.x + (direction === 'left' ? -distance : distance)));
      }
      if (direction === 'up' || direction === 'down') {
        point.z = Math.max(radius - depth / 2, Math.min(depth / 2 - radius, point.z + (direction === 'up' ? -distance : distance)));
      }
    } else if (direction === 'left' || direction === 'right') {
      this.angle += (direction === 'left' ? -1 : 1) * (precision ? .001 : .005);
    } else if (direction === 'up' || direction === 'down') {
      this.power = Math.min(1, Math.max(.035, this.power + (direction === 'up' ? .055 : -.055)));
      this.updatePower();
    }
  }

  private updatePower(power = this.power) {
    element('fine-gauge').style.setProperty('--power', String(power));
    const shoot = element('shoot');
    const label = `Shoot at ${Math.round(this.power * 100)}% power`;
    shoot.title = label;
    shoot.setAttribute('aria-label', label);
  }

  private setElevation(value: number) {
    this.elevation = Math.round(Math.max(0, Math.min(45, value)));
    element('elevation').setAttribute('aria-valuenow', String(this.elevation));
    element('degrees').textContent = `${this.elevation}°`;
    document.getElementById('elevation-needle')?.setAttribute('transform', `rotate(${-2 * this.elevation} 13 75)`);
  }

  private bindElevation() {
    const arc = element('elevation');
    const available = () => this.hooks.allowed() && !this.hooks.placing();
    const drag = (event: PointerEvent) => {
      const rect = arc.getBoundingClientRect();
      const x = (event.clientX - rect.x) * 90 / rect.width - 13;
      const y = 75 - (event.clientY - rect.y) * 86 / rect.height;
      this.setElevation(Math.atan2(Math.max(0, y), Math.max(0, x)) * 90 / Math.PI);
    };
    arc.addEventListener('pointerdown', event => {
      if (!available() || event.button !== 0) return;
      arc.setPointerCapture(event.pointerId);
      drag(event);
    });
    arc.addEventListener('pointermove', event => {
      if (available() && arc.hasPointerCapture(event.pointerId)) drag(event);
    });
    arc.addEventListener('keydown', event => {
      if (!available()) return;
      const value = {
        ArrowUp: this.elevation + 1, ArrowRight: this.elevation + 1,
        ArrowDown: this.elevation - 1, ArrowLeft: this.elevation - 1,
        Home: 0, End: 45,
      }[event.key];
      if (value === undefined) return;
      event.preventDefault();
      this.setElevation(value);
    });
  }

  private shoot(power: number) {
    if (!this.hooks.allowed() || this.hooks.placing()) return;
    this.hooks.unlock();
    const { aimAngle, elevation, spinOffset } = this.aim;
    this.hooks.shoot({ aimAngle, elevation, spinOffset, power });
  }

  private setSpin(x: number, y: number) {
    const scale = Math.min(1, .845 / (Math.hypot(x, y) || 1));
    this.spin = { x: x * scale, y: y * scale };
    const tip = element('tip');
    tip.style.left = `${50 + this.spin.x * 50}%`;
    tip.style.top = `${50 - this.spin.y * 50}%`;
    const text = [this.spin.x > .15 ? 'Right' : this.spin.x < -.15 ? 'Left' : '', this.spin.y > .15 ? 'Follow' : this.spin.y < -.15 ? 'Draw' : ''].filter(Boolean);
    const label = `Cue ball English: ${text.join(', ') || 'center tip'}`;
    const pad = element('spin');
    pad.setAttribute('aria-label', label);
    pad.title = label;
  }

  private bindSpin() {
    const pad = element('spin');
    const position = (event: PointerEvent) => {
      const rect = pad.getBoundingClientRect();
      this.setSpin((event.clientX - rect.x) / rect.width * 2 - 1, 1 - (event.clientY - rect.y) / rect.height * 2);
    };
    pad.addEventListener('pointerdown', event => { pad.setPointerCapture(event.pointerId); position(event); });
    pad.addEventListener('pointermove', event => { if (pad.hasPointerCapture(event.pointerId)) position(event); });
    pad.addEventListener('keydown', event => {
      const offset = { ArrowLeft: [-.1, 0], ArrowRight: [.1, 0], ArrowDown: [0, -.1], ArrowUp: [0, .1] }[event.key];
      if (!offset && event.key !== 'Home') return;
      event.preventDefault();
      if (offset) this.setSpin(this.spin.x + offset[0], this.spin.y + offset[1]);
      else this.setSpin(0, 0);
    });
  }

  private bindStroke(zone: HTMLElement, mouseStroke?: () => boolean) {
    const meter = element('stroke');
    let stroke: { id: number; origin: number; peak: number; previous: number; time: number; velocity: number } | undefined;
    zone.addEventListener('pointerdown', event => {
      if (stroke || !this.hooks.allowed() || this.hooks.placing() || (mouseStroke ? event.button !== 2 || !mouseStroke() : event.button !== 0)) return;
      stroke = { id: event.pointerId, origin: event.clientY, previous: event.clientY, peak: 0, time: event.timeStamp, velocity: 0 };
      zone.setPointerCapture(event.pointerId);
      this.hooks.unlock();
    });
    const reset = () => {
      stroke = undefined;
      this.pullback = 0;
      meter.style.setProperty('--pull', '0');
      this.updatePower();
    };
    zone.addEventListener('pointermove', event => {
      if (!stroke || event.pointerId !== stroke.id) return;
      const range = Math.max(25, meter.clientHeight * .64);
      const offset = event.clientY - stroke.origin;
      stroke.peak = Math.max(stroke.peak, offset);
      const velocity = (stroke.previous - event.clientY) / Math.max(1, event.timeStamp - stroke.time);
      stroke.velocity = Math.max(velocity, stroke.velocity * .65);
      stroke.previous = event.clientY;
      stroke.time = event.timeStamp;
      this.pullback = Math.min(1, Math.max(0, offset / range));
      meter.style.setProperty('--pull', String(this.pullback));
      this.updatePower(Math.min(1, stroke.peak / range));
      if (offset <= 2 && stroke.peak >= 10 && stroke.velocity > .05) {
        this.power = Math.min(1, Math.max(.035, stroke.peak / range * (.29 + Math.min(stroke.velocity, 2.8) * .38)));
        this.shoot(this.power);
        reset();
      }
    });
    zone.addEventListener('lostpointercapture', event => { if (stroke?.id === event.pointerId) reset(); });
  }
}
