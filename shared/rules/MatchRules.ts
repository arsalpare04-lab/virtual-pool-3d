import type { Ball, ShotReport } from '../physics/BilliardPhysics.js';
import { group, legalFirstEight, resolveEightBall, type Group } from './EightBallRules.js';
import { defaultMatch, type MatchOptions } from './MatchOptions.js';

export interface MatchState {
  options: MatchOptions;
  turn: number;
  groups: [Group | null, Group | null];
  breaking: boolean;
  ballInHand: boolean;
  behindHeadString: boolean;
  score: [number, number];
  rack: number;
  rackWinner: number | null;
  winner: number | null;
  message: string;
}

export function newMatch(options: MatchOptions = defaultMatch): MatchState {
  return {
    options: { ...options }, turn: 0, groups: [null, null], breaking: true,
    ballInHand: false, behindHeadString: false, score: [0, 0], rack: 1,
    rackWinner: null, winner: null, message: 'Break shot',
  };
}

export function nextRack(state: MatchState): MatchState {
  return { ...newMatch(state.options), score: [...state.score], rack: state.rack + 1, turn: state.rack % 2 };
}

export function resolveShot(state: MatchState, report: ShotReport, before: Ball[], calledPocket?: number, callRequired = true) {
  const eight = state.options.format === '8-ball';
  const moneyBall = eight ? 8 : state.options.format === '9-ball' ? 9 : 6;
  const made = report.pocketed.filter(id => id !== 0);
  const scratch = report.pocketed.includes(0);
  const lowest = before.find(ball => ball.active && ball.id > 0)?.id;
  const first = report.first;
  let foul = '';
  if (scratch) foul = 'Scratch';
  else if (first === null) foul = 'No ball contacted';
  else if (eight ? !legalFirstEight(state, before, first) : first !== lowest) foul = 'Wrong ball first';
  else if (state.breaking && !made.length && new Set(report.breakRails.filter(id => id !== 0)).size < 4) foul = 'Illegal break';
  else if (!made.length && !report.rails.length) foul = 'No rail after contact';

  const match: MatchState = { ...state, groups: [...state.groups], breaking: false, ballInHand: false, behindHeadString: false };
  const result = eight
    ? resolveEightBall(state, report, before, foul, calledPocket, callRequired)
    : made.includes(moneyBall) && !foul && !state.breaking
      ? { winner: state.turn, message: `${moneyBall}-ball cleared` }
      : null;
  if (result) {
    match.score = [...state.score];
    match.score[result.winner]++;
    match.rackWinner = result.winner;
    match.winner = match.score[result.winner] >= state.options.race ? result.winner : null;
    match.message = result.message;
    return { match };
  }
  const spot = made.includes(moneyBall) && (state.breaking || (!eight && !!foul)) ? moneyBall : undefined;
  const assigned = made.map(group).find(value => value !== null);
  if (eight && !foul && !state.breaking && !match.groups[state.turn] && assigned) {
    match.groups[state.turn] = assigned;
    match.groups[1 - state.turn] = assigned === 'solids' ? 'stripes' : 'solids';
  }
  const continues = !foul && made.some(id => state.breaking || !eight || group(id) === match.groups[state.turn]);
  match.turn = continues ? state.turn : 1 - state.turn;
  match.ballInHand = !!foul;
  match.behindHeadString = state.breaking && scratch && state.options.kitchenOnScratch;
  match.message = foul || (spot !== undefined ? `${spot}-ball spotted` : continues ? 'Shoot again' : 'Turn passed');
  return { match, spot };
}
