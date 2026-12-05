import type { Ball, ShotReport } from '../physics/BilliardPhysics.js';

export type Group = 'solids' | 'stripes';
export const group = (id: number): Group | null => id > 0 && id < 8 ? 'solids' : id > 8 && id <= 15 ? 'stripes' : null;
export interface MatchState {
  turn: number;
  groups: [Group | null, Group | null];
  breaking: boolean;
  ballInHand: boolean;
  winner: number | null;
  message: string;
}

export const newMatch = (): MatchState => ({ turn: 0, groups: [null, null], breaking: true, ballInHand: false, winner: null, message: 'Break shot' });

export function resolveShot(state: MatchState, report: ShotReport, before: Ball[]) {
  const next: MatchState = { ...state, groups: [...state.groups], breaking: false, ballInHand: false };
  const own = state.groups[state.turn];
  const cleared = !!own && !before.some(ball => ball.active && group(ball.id) === own);
  const objectPockets = report.pocketed.filter(id => id !== 0);
  let foul = '';
  if (report.pocketed.includes(0)) foul = 'Scratch';
  else if (report.first === null) foul = 'No ball contacted';
  else if (state.breaking && !objectPockets.length && report.breakRails.length < 4) foul = 'Illegal break';
  else if (!state.breaking && (cleared ? report.first !== 8 : report.first === 8 || (!!own && group(report.first) !== own))) foul = 'Wrong ball first';
  else if (!objectPockets.length && !report.rails.length) foul = 'No rail after contact';

  if (objectPockets.includes(8) && !state.breaking) {
    next.winner = cleared && !foul ? state.turn : 1 - state.turn;
    next.message = next.winner === state.turn ? '8-ball cleared' : (foul || 'Early 8-ball');
    return next;
  }
  const assigned = objectPockets.map(group).find(value => value !== null);
  if (!foul && !state.breaking && !own && assigned) {
    next.groups[state.turn] = assigned;
    next.groups[1 - state.turn] = assigned === 'solids' ? 'stripes' : 'solids';
  }
  const continues = !foul && objectPockets.some(id => state.breaking || group(id) === next.groups[state.turn]);
  next.turn = continues ? state.turn : 1 - state.turn;
  next.ballInHand = !!foul;
  next.message = foul || (continues ? 'Shoot again' : 'Turn passed');
  return next;
}

export function spotEight(balls: Ball[]) {
  const eight = balls[8];
  for (let x = .52; x < 1.23; x += .03) {
    if (balls.every(ball => ball === eight || !ball.active || Math.hypot(ball.x - x, ball.z) >= .058)) {
      Object.assign(eight, { active: true, x, z: 0, y: 0 });
      return;
    }
  }
}
