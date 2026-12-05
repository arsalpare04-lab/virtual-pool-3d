import type { Frame, Impact, Shot } from '../physics/BilliardPhysics.js';
import type { MatchState } from '../rules/MatchRules.js';

import type { MatchOptions } from '../rules/MatchOptions.js';

export type Aim = Omit<Shot, 'power' | 'calledPocket'> & { pullback: number };
export interface Snapshot {
  frame: Frame;
  match: MatchState;
  moving: boolean;
  calledPocket?: number;
}
export interface RoomState {
  code: string;
  seat: number;
  token: string;
  ready: boolean;
  paused: boolean;
  game: Snapshot;
}
export type Ack = (result: { ok: boolean; error?: string }) => void;
export interface ClientEvents {
  create_room: (ack: Ack) => void;
  create_match: (options: MatchOptions, ack: Ack) => void;
  next_rack: (rack: number, ack: Ack) => void;
  join_room: (code: string, ack: Ack) => void;
  resume_room: (code: string, token: string, ack: Ack) => void;
  leave_room: () => void;
  aim_update: (aim: Aim) => void;
  take_shot: (shot: Shot, ack: Ack) => void;
  place_cue: (point: { x: number; z: number }, ack: Ack) => void;
}
export interface ServerEvents {
  room_state: (state: RoomState) => void;
  aim_update: (aim: Aim) => void;
  shot_started: (speed: number, calledPocket?: number) => void;
  ball_state: (frame: ArrayBuffer, impacts: Impact[]) => void;
  turn_ended: (state: Snapshot) => void;
}
