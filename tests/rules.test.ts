import { describe, expect, it } from 'vitest';
import { BilliardPhysics, type ShotReport } from '../shared/physics/BilliardPhysics.js';
import { newMatch, resolveShot } from '../shared/rules/EightBallRules.js';

const report = (first: number | null, pocketed: number[] = [], rails: number[] = []): ShotReport =>
  ({ first, pocketed, rails, breakRails: [...new Set(rails.filter(id => id !== 0))] });

describe('EightBallRules', () => {
  const balls = new BilliardPhysics().balls;
  const open = { ...newMatch(), breaking: false };

  it('counts distinct object balls driven to rails on a dry break', () => {
    expect(resolveShot(newMatch(), report(1, [], [1, 2, 3, 4]), balls).ballInHand).toBe(false);
    expect(resolveShot(newMatch(), report(1, [], [1, 1, 2, 3, 0]), balls).message).toBe('Illegal break');
    expect(resolveShot(newMatch(), report(1, [8]), balls).winner).toBeNull();
  });

  it('assigns groups only on a legal shot after the break', () => {
    expect(resolveShot(newMatch(), report(1, [9]), balls).groups).toEqual([null, null]);
    const assigned = resolveShot(open, report(1, [9]), balls);
    expect(assigned.groups).toEqual(['stripes', 'solids']);
    expect(assigned.turn).toBe(0);
  });

  it('awards ball in hand on misses, scratches, wrong first contact, and soft touches', () => {
    const assigned = resolveShot(open, report(1, [1]), balls);
    for (const shot of [report(null), report(1, [0, 2]), report(9, [], [9]), report(1)]) {
      expect(resolveShot(assigned, shot, balls)).toMatchObject({ turn: 1, ballInHand: true });
    }
  });

  it('resolves legal, early, and scratched eight-ball shots', () => {
    const assigned = resolveShot(open, report(1, [1]), balls);
    const cleared = balls.map(ball => ({ ...ball, active: ball.id < 1 || ball.id > 7 }));
    expect(resolveShot(assigned, report(8, [8]), cleared).winner).toBe(0);
    expect(resolveShot(assigned, report(1, [8]), balls).winner).toBe(1);
    expect(resolveShot(assigned, report(8, [8, 0]), cleared).winner).toBe(1);
  });
});
