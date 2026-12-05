import { describe, expect, it } from 'vitest';
import { BilliardPhysics, type ShotReport } from '../shared/physics/BilliardPhysics.js';
import { headString } from '../shared/physics/TableConfig.js';
import { defaultMatch } from '../shared/rules/MatchOptions.js';
import { newMatch, resolveShot, type MatchState } from '../shared/rules/MatchRules.js';
import { GameSession } from '../server/GameSession.js';

const report = (first: number | null, pocketed: number[] = [], rails: number[] = [], pocketByBall: ShotReport['pocketByBall'] = {}): ShotReport =>
  ({ first, pocketed, rails, breakRails: rails, pocketByBall });

describe('8-ball', () => {
  const balls = new BilliardPhysics().balls;
  const open = { ...newMatch(), breaking: false };
  const resolve = (state: MatchState, shot: ShotReport) => resolveShot(state, shot, balls).match;

  it('counts distinct object balls driven to rails and spots the eight on the break', () => {
    expect(resolve(newMatch(), report(1, [], [1, 2, 3, 4])).ballInHand).toBe(false);
    expect(resolve(newMatch(), report(1, [], [1, 1, 2, 3, 0])).message).toBe('Illegal break');
    expect(resolveShot(newMatch(), report(1, [8]), balls)).toMatchObject({ match: { winner: null }, spot: 8 });
  });

  it('assigns groups only on a legal shot after the break', () => {
    expect(resolve(newMatch(), report(1, [9])).groups).toEqual([null, null]);
    const assigned = resolve(open, report(1, [9]));
    expect(assigned.groups).toEqual(['stripes', 'solids']);
    expect(assigned.turn).toBe(0);
  });

  it('awards ball in hand on misses, scratches, wrong first contact, and soft touches', () => {
    const assigned = resolve(open, report(1, [1]));
    for (const shot of [report(null), report(1, [0, 2]), report(9, [], [9]), report(1)]) {
      expect(resolve(assigned, shot)).toMatchObject({ turn: 1, ballInHand: true, behindHeadString: false });
    }
  });

  it('resolves called, wrong-pocket, early, and scratched eight-ball shots', () => {
    const assigned = resolve(open, report(1, [1]));
    const cleared = balls.map(ball => ({ ...ball, active: ball.id < 1 || ball.id > 7 }));
    const eight = report(8, [8], [], { 8: 4 });
    expect(resolveShot(assigned, eight, cleared, 4).match.winner).toBe(0);
    expect(resolveShot(assigned, eight, cleared, 1).match.winner).toBe(1);
    expect(resolveShot(assigned, eight, cleared).match.winner).toBe(1);
    expect(resolve(assigned, report(1, [8])).winner).toBe(1);
    expect(resolveShot(assigned, report(8, [8, 0], [], { 8: 4 }), cleared, 4).match.winner).toBe(1);
  });

  it('enforces the configured kitchen boundary on a break scratch', () => {
    const session = new GameSession();
    session.match = resolve(session.match, report(1, [0]));
    expect(session.match.behindHeadString).toBe(true);
    expect(session.place(1, headString + .01, 0)).toBe(false);
    expect(session.place(0, headString, 0)).toBe(false);
    expect(session.place(1, headString, 0)).toBe(true);
    expect(session.match.behindHeadString).toBe(false);
    expect(resolve(newMatch({ ...defaultMatch, kitchenOnScratch: false }), report(1, [0])).behindHeadString).toBe(false);
  });
});

describe.each([['6-ball', 6], ['9-ball', 9]] as const)('%s rotation', (format, gameBall) => {
  const options = { ...defaultMatch, format, race: 3 } as const;
  const balls = new BilliardPhysics(format).balls;
  const open = { ...newMatch(options), breaking: false };

  it('racks only the numbered rotation balls with the one at the apex', () => {
    expect(balls.filter(ball => ball.active).map(ball => ball.id)).toEqual(Array.from({ length: gameBall + 1 }, (_, id) => id));
    expect(balls[1].x).toBe(.52);
    expect(balls[1].z).toBe(0);
    if (format === '9-ball') expect(balls[9].z).toBe(0);
  });

  it('requires lowest first, recognizes a legal combination, and spots the game ball on a break or foul', () => {
    expect(resolveShot(newMatch(options), report(2, [2]), balls).match.message).toBe('Wrong ball first');
    expect(resolveShot(newMatch(options), report(1, [gameBall]), balls)).toMatchObject({ match: { rackWinner: null }, spot: gameBall });
    expect(resolveShot(open, report(2, [gameBall]), balls)).toMatchObject({ match: { ballInHand: true }, spot: gameBall });
    expect(resolveShot(open, report(1, [0, gameBall]), balls)).toMatchObject({ match: { ballInHand: true }, spot: gameBall });
    const withoutOne = balls.map(ball => ({ ...ball, active: ball.id !== 1 && ball.active }));
    expect(resolveShot(open, report(2, [gameBall]), withoutOne)).toMatchObject({ match: { score: [1, 0], rackWinner: 0, winner: null } });
  });

  it('keeps scores and alternates breaks, then stops at the race target', () => {
    const session = new GameSession(false, options);
    session.match = resolveShot(open, report(1, [gameBall]), balls).match;
    expect(session.startNextRack(1)).toBe(true);
    expect(session.match).toMatchObject({ rack: 2, turn: 1, score: [1, 0], breaking: true });
    expect(session.startNextRack(1)).toBe(false);
    const almost = { ...open, score: [2, 1] } satisfies MatchState;
    session.match = resolveShot(almost, report(1, [gameBall]), balls).match;
    expect(session.match).toMatchObject({ score: [3, 1], winner: 0 });
    expect(session.startNextRack(session.match.rack)).toBe(false);
  });
});
