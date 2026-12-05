import type { Ball, ShotReport } from '../physics/BilliardPhysics.js';
import type { MatchState } from './MatchRules.js';

export type Group = 'solids' | 'stripes';
export const group = (id: number): Group | null => id > 0 && id < 8 ? 'solids' : id > 8 && id <= 15 ? 'stripes' : null;

export function onEight(state: MatchState, active: (id: number) => boolean) {
  const own = state.groups[state.turn];
  if (state.options.format !== '8-ball' || state.breaking || !own) return false;
  for (let id = 1; id <= 15; id++) {
    if (group(id) === own && active(id)) return false;
  }
  return true;
}

export function legalFirstEight(state: MatchState, balls: Ball[], first: number) {
  if (state.breaking) return true;
  const own = state.groups[state.turn];
  if (onEight(state, id => balls[id].active)) return first === 8;
  return first !== 8 && (!own || group(first) === own);
}

export function resolveEightBall(state: MatchState, report: ShotReport, before: Ball[], foul: string, calledPocket: number | undefined, callRequired: boolean) {
  if (state.breaking || !report.pocketed.includes(8)) return null;
  if (foul) return { winner: 1 - state.turn, message: foul + ' on the 8-ball' };
  if (!onEight(state, id => before[id].active)) return { winner: 1 - state.turn, message: 'Early 8-ball' };
  if (callRequired && (calledPocket === undefined || calledPocket !== report.pocketByBall[8])) {
    return { winner: 1 - state.turn, message: '8-ball in an uncalled pocket' };
  }
  return { winner: state.turn, message: '8-ball cleared' };
}
