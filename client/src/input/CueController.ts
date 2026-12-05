import type { Aim } from '../../../shared/protocol/SocketEvents.js';
import type { Shot } from '../../../shared/physics/BilliardPhysics.js';
import { element } from '../ui/HUD.js';
import type { SceneManager } from '../graphics/SceneManager.js';

export class CueController {
  private angle = 0;
  private fine = 0;
  private elevation = 0;
  private spin = { x: 0, y: 0 };
  private pullback = 0;
  private power = .68;

  constructor(scene: SceneManager, private hooks: {
    allowed: () => boolean;
    placing: () => boolean;
    place: (x: number, z: number) => void;
    shoot: (shot: Shot) => void;
    unlock: () => void;
  }) {
    const surface = scene.renderer.domElement;
    const fine = element<HTMLInputElement>('fine');
    fine.addEventListener('input', () => { this.fine = Number(fine.value) * .001; });
    element<HTMLInputElement>('elevation').addEventListener('input', event => {
      this.elevation = Number((event.target as HTMLInputElement).value);
      element('degrees').textContent = `${this.elevation}°`;
    });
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
      if (hooks.placing()) return;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        this.angle += (event.key === 'ArrowLeft' ? 1 : -1) * (event.shiftKey ? .003 : .03);
      }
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
    this.angle = this.fine = this.elevation = this.pullback = 0;
    this.power = .68;
    this.setSpin(0, 0);
    element<HTMLInputElement>('fine').value = '0';
    element<HTMLInputElement>('elevation').value = '0';
    element('degrees').textContent = '0°';
    element('stroke').style.setProperty('--pull', '0');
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
    element('spin-status').textContent = text.join(' · ') || 'Center tip';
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
      if (offset <= 2 && stroke.peak >= 10 && stroke.velocity > .05) {
        this.power = Math.min(1, Math.max(.035, stroke.peak / range * (.29 + Math.min(stroke.velocity, 2.8) * .38)));
        this.shoot(this.power);
        reset();
      }
    });
    zone.addEventListener('lostpointercapture', reset);
  }
}
