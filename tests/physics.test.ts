import { describe, expect, it } from 'vitest';
import { BilliardPhysics } from '../shared/physics/BilliardPhysics.js';
import { depth, maxSimulationSeconds, pocketNames, radius, step } from '../shared/physics/TableConfig.js';

const shot = { aimAngle: 0, power: 1, elevation: 0, spinOffset: { x: 0, y: 0 } };

function finish(game: BilliardPhysics) {
  for (let i = 0; game.moving && i <= maxSimulationSeconds / step; i++) game.advance();
}

describe('BilliardPhysics', () => {
  it('produces repeatable breaks and finite resting positions', () => {
    const first = new BilliardPhysics(), second = new BilliardPhysics();
    expect(first.shoot(shot)).toBe(true);
    expect(second.shoot(shot)).toBe(true);
    finish(first);
    finish(second);
    expect(first.report.first).toBe(1);
    expect(first.report).toEqual(second.report);
    expect(first.frame()).toEqual(second.frame());
    expect(first.frame().every(Number.isFinite)).toBe(true);
    expect(first.moving).toBe(false);
    expect(first.ticks).toBeLessThanOrEqual(4800);
  });

  it('rejects invalid shots and prevents overlapping or off-table placement', () => {
    const game = new BilliardPhysics();
    expect(game.shoot({ ...shot, power: NaN })).toBe(false);
    expect(game.shoot({ ...shot, calledPocket: 6 })).toBe(false);
    expect(game.shoot({ ...shot, spinOffset: { x: 1, y: 1 } })).toBe(false);
    expect(game.place(.52, 0)).toBe(false);
    expect(game.place(-.6, Infinity)).toBe(false);
    expect(game.place(-.6, depth / 2)).toBe(false);
    expect(game.place(-.6, .3)).toBe(true);
    expect(game.balls[0].z).toBe(.3);
  });

  it('records a side-pocket scratch and respots the cue ball', () => {
    const game = new BilliardPhysics();
    expect(game.place(0, depth / 2 - 4 * radius)).toBe(true);
    game.shoot({ ...shot, aimAngle: Math.PI / 2, power: .42 });
    finish(game);
    expect(game.report.pocketed).toContain(0);
    expect(pocketNames[game.report.pocketByBall[0]!]).toBe('Side right');
    expect(game.frame()[0]).toBe(32767);
    expect(game.place(-.6, 0)).toBe(true);
    expect(game.frame()[0]).toBe(-6000);
  });

  it('uses elevation and sidespin and recovers corrupted velocity', () => {
    const game = new BilliardPhysics();
    game.shoot({ ...shot, elevation: 30, spinOffset: { x: .5, y: .4 } });
    game.advance();
    expect(game.balls[0].y).toBeGreaterThan(0);
    expect(game.balls[0].z).not.toBe(0);
    game.balls[0].vx = Infinity;
    finish(game);
    expect(game.frame().every(Number.isFinite)).toBe(true);
  });
});
