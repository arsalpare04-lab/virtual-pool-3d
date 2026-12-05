import type { Format } from '../rules/MatchOptions.js';
import { depth, jawRadius, maxSimulationSeconds, pocketJaws, pockets, radius, step, width } from './TableConfig.js';
import { clamp } from './Vector3.js';

export interface Shot { aimAngle: number; power: number; elevation: number; spinOffset: { x: number; y: number }; calledPocket?: number }
export interface Ball { id: number; x: number; z: number; y: number; active: boolean; vx: number; vz: number; vy: number; side: number; roll: number }
export interface ShotReport { first: number | null; pocketed: number[]; rails: number[]; breakRails: number[]; pocketByBall: Partial<Record<number, number>> }
export interface Impact { kind: 'ball' | 'rail' | 'pocket'; speed: number }
export type Frame = number[];

export function validShot(value: unknown): value is Shot {
  if (!value || typeof value !== 'object') return false;
  const shot = value as Shot;
  return Number.isFinite(shot.aimAngle) && Number.isFinite(shot.power) && shot.power >= .02 && shot.power <= 1
    && Number.isFinite(shot.elevation) && shot.elevation >= 0 && shot.elevation <= 45
    && !!shot.spinOffset && Number.isFinite(shot.spinOffset.x) && Number.isFinite(shot.spinOffset.y)
    && Math.hypot(shot.spinOffset.x, shot.spinOffset.y) <= .85
    && (shot.calledPocket === undefined || (Number.isInteger(shot.calledPocket) && shot.calledPocket >= 0 && shot.calledPocket < pockets.length));
}

function makeBall(id: number, x: number, z: number): Ball {
  return { id, x, z, y: 0, active: true, vx: 0, vz: 0, vy: 0, side: 0, roll: 0 };
}

const racks = {
  '8-ball': [[1], [10, 3], [4, 8, 12], [14, 6, 13, 9], [7, 2, 11, 5, 15]],
  '9-ball': [[1], [2, 3], [4, 9, 5], [6, 7], [8]],
  '6-ball': [[1], [4, 6], [3, 2, 5]],
} satisfies Record<Format, number[][]>;

export class BilliardPhysics {
  balls = [makeBall(0, -.68, 0)];
  report: ShotReport = { first: null, pocketed: [], rails: [], breakRails: [], pocketByBall: {} };
  impacts: Impact[] = [];
  moving = false;
  ticks = 0;
  constructor(format: Format = '8-ball') {
    this.balls = Array.from({ length: 16 }, (_, id) => ({ ...makeBall(id, 0, 0), active: false }));
    this.balls[0] = makeBall(0, -.68, 0);
    racks[format].forEach((row, i) => {
      row.forEach((id, column) => {
        this.balls[id] = makeBall(id, .52 + i * radius * 1.75, (2 * column - row.length + 1) * radius * 1.01);
      });
    });
  }

  spot(id: number) {
    const others = this.balls.filter(ball => ball.active && ball.id !== id);
    const clear = (x: number, z: number) => others.every(ball => Math.hypot(ball.x - x, ball.z - z) >= 2 * radius)
      && pockets.every(pocket => Math.hypot(x - pocket.x, z - pocket.z) >= .08);
    const spot = .52;
    for (let x = spot; x <= width / 2 - radius; x += .008) {
      if (clear(x, 0)) { this.balls[id] = makeBall(id, x, 0); return; }
    }
    for (let x = spot - .008; x >= radius - width / 2; x -= .008) {
      if (clear(x, 0)) { this.balls[id] = makeBall(id, x, 0); return; }
    }
  }

  frame(): Frame {
    return this.balls.flatMap(b => [b.active ? Math.round(b.x * 10000) : 32767, Math.round(b.z * 10000), Math.round(b.y * 10000)]);
  }
  place(x: number, z: number) {
    if (this.moving || !Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x) > width / 2 - radius || Math.abs(z) > depth / 2 - radius) return false;
    if (this.balls.some(b => b.id && b.active && Math.hypot(b.x - x, b.z - z) < 2 * radius)) return false;
    if (pockets.some(p => Math.hypot(p.x - x, p.z - z) < .06)) return false;
    this.balls[0] = makeBall(0, x, z);
    return true;
  }
  shoot(shot: Shot) {
    const cue = this.balls[0];
    if (this.moving || !cue.active || !validShot(shot)) return false;
    const angle = shot.aimAngle - shot.spinOffset.x * shot.power * .045;
    const speed = shot.power * 5.6;
    const elevation = shot.elevation * Math.PI / 180;
    cue.vx = Math.cos(angle) * speed * Math.cos(elevation);
    cue.vz = Math.sin(angle) * speed * Math.cos(elevation);
    cue.vy = speed * Math.sin(elevation) * .43;
    cue.side = shot.spinOffset.x * speed * (.2 + elevation * 2);
    cue.roll = shot.spinOffset.y * speed;
    this.report = { first: null, pocketed: [], rails: [], breakRails: [], pocketByBall: {} };
    this.ticks = 0;
    this.moving = true;
    return true;
  }
  advance() {
    if (!this.moving) return;
    this.ticks++;
    for (const b of this.balls) {
      if (!b.active) continue;
      b.vx = clamp(b.vx, -8, 8);
      b.vz = clamp(b.vz, -8, 8);
      b.vy = clamp(b.vy, -8, 8);
      b.side = clamp(b.side, -8, 8);
      b.roll = clamp(b.roll, -8, 8);
      b.x = clamp(b.x, -width, width) + b.vx * step;
      b.z = clamp(b.z, -depth, depth) + b.vz * step;
      b.y = Math.max(0, clamp(b.y, 0, 2) + b.vy * step);
      if (b.y > 0) b.vy -= 9.81 * step;
      else b.vy = 0;
      const pocket = b.y >= radius ? -1 : pockets.findIndex(p => Math.hypot(b.x - p.x, b.z - p.z) < (p.x === 0 ? .065 : .077));
      if (pocket >= 0) {
        b.active = false;
        this.report.pocketed.push(b.id);
        this.report.pocketByBall[b.id] = pocket;
        this.impacts.push({kind: 'pocket', speed: Math.hypot(b.vx, b.vz)});
        continue;
      }
      for (const jaw of pocketJaws) {
        const dx = jaw.x - b.x, dz = jaw.z - b.z;
        const distance = Math.hypot(dx, dz);
        if (distance < .00001 || distance >= radius + jawRadius || b.y >= .044) continue;
        const nx = dx / distance, nz = dz / distance;
        const overlap = radius + jawRadius - distance;
        this.cushion(b, nx, nz, overlap);
      }
      if (Math.abs(b.x) > width / 2 - radius) this.cushion(b, Math.sign(b.x), 0, Math.abs(b.x) - width / 2 + radius);
      if (Math.abs(b.z) > depth / 2 - radius) this.cushion(b, 0, Math.sign(b.z), Math.abs(b.z) - depth / 2 + radius);
      const speed = Math.hypot(b.vx, b.vz);
      if (b.y === 0 && speed > 0) {
        const curve = b.side * step * .13;
        const vx = b.vx - b.vz * curve;
        const vz = b.vz + b.vx * curve;
        const slip = speed - b.roll;
        const sliding = Math.abs(slip) > .055;
        const drag = sliding ? .46 : .215;
        const factor = Math.max(0, 1 - drag * step / speed);
        b.vx = vx * factor;
        b.vz = vz * factor;
        b.roll += sliding ? clamp(slip, -5 * step, 5 * step) : Math.hypot(b.vx, b.vz) - b.roll;
      }
      b.side *= .996;
    }
    for (let i = 0; i < this.balls.length; i++) {
      const a = this.balls[i];
      if (!a.active) continue;
      for (let j = i + 1; j < this.balls.length; j++) {
        const b = this.balls[j];
        if (!b.active || Math.abs(a.y - b.y) > radius) continue;
        const dx = b.x - a.x, dz = b.z - a.z;
        const distance = Math.hypot(dx, dz);
        if (distance >= radius * 2) continue;
        const nx = distance ? dx / distance : 1, nz = distance ? dz / distance : 0;
        const overlap = (radius * 2 - distance) / 2;
        a.x -= nx * overlap; a.z -= nz * overlap;
        b.x += nx * overlap; b.z += nz * overlap;
        const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
        if (closing <= 0) continue;
        if (i === 0 && this.report.first === null) this.report.first = b.id;
        const impulse = closing * .96;
        const throwSpeed = clamp(((a.vx - b.vx) * -nz + (a.vz - b.vz) * nx + a.side) * .035, -.14, .14);
        const ix = nx * impulse - nz * throwSpeed;
        const iz = nz * impulse + nx * throwSpeed;
        const follow = i === 0 ? clamp((a.roll - closing) * .075, -.22, .16) : 0;
        a.vx -= ix - nx * follow; a.vz -= iz - nz * follow;
        b.vx += ix; b.vz += iz;
        if (closing > .05) this.impacts.push({kind: 'ball', speed: closing});
      }
    }
    if (this.ticks >= maxSimulationSeconds / step || this.balls.every(b => !b.active || (b.y === 0 && b.vy === 0 && Math.hypot(b.vx, b.vz) < .014))) {
      this.moving = false;
      for (const b of this.balls) b.vx = b.vy = b.vz = b.y = b.side = b.roll = 0;
    }
  }

  private cushion(ball: Ball, nx: number, nz: number, overlap: number) {
    const incoming = ball.vx * nx + ball.vz * nz;
    const compression = clamp(incoming * .0016, 0, .006);
    const correction = overlap - Math.min(overlap, compression);
    ball.x -= nx * correction;
    ball.z -= nz * correction;
    if (incoming <= 0) return;
    const rebound = incoming * (1.84 - compression * 13);
    const english = ball.side * .09;
    ball.vx -= nx * rebound + nz * english;
    ball.vz -= nz * rebound - nx * english;
    ball.side *= .62;
    if (this.report.first !== null) {
      this.report.rails.push(ball.id);
      if (ball.id && !this.report.breakRails.includes(ball.id)) this.report.breakRails.push(ball.id);
    }
    this.impacts.push({ kind: 'rail', speed: incoming });
  }

}
