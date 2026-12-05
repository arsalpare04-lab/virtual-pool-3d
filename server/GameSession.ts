import { BilliardPhysics, type Ball, type Shot } from '../shared/physics/BilliardPhysics.js';
import type { Snapshot } from '../shared/protocol/SocketEvents.js';
import { newMatch, resolveShot, spotEight } from '../shared/rules/EightBallRules.js';

export class GameSession {
  physics = new BilliardPhysics();
  match = newMatch();
  private before: Ball[] = [];

  constructor(private practice = false) {}

  snapshot(): Snapshot {
    return { frame: this.physics.frame(), match: this.match, moving: this.physics.moving };
  }

  shoot(seat: number, shot: Shot) {
    if (seat !== this.match.turn || this.match.winner !== null || this.match.ballInHand) return false;
    if (!this.physics.shoot(shot)) return false;
    this.before = this.physics.balls.map(ball => ({ ...ball }));
    return true;
  }

  place(seat: number, x: number, z: number) {
    if (seat !== this.match.turn || !this.match.ballInHand || this.match.winner !== null || !this.physics.place(x, z)) return false;
    this.match = { ...this.match, ballInHand: false, message: 'Cue ball placed' };
    return true;
  }

  advance(steps: number) {
    if (!this.physics.moving) return false;
    for (let i = 0; i < steps && this.physics.moving; i++) this.physics.advance();
    if (this.physics.moving) return false;
    const report = this.physics.report;
    if (this.practice) {
      this.match = { ...this.match, breaking: false, ballInHand: report.pocketed.includes(0), message: report.pocketed.includes(0) ? 'Scratch · place the cue ball' : 'Practice shot' };
    } else if (this.match.winner === null) {
      if (this.match.breaking && report.pocketed.includes(8)) spotEight(this.physics.balls);
      this.match = resolveShot(this.match, report, this.before);
    }
    return true;
  }

  forfeit(seat: number) {
    if (this.match.winner !== null) return;
    this.match = { ...this.match, winner: 1 - seat, ballInHand: false, message: 'Opponent left the match' };
  }
}
