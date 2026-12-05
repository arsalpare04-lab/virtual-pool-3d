import { BilliardPhysics, type Ball, type Shot } from '../shared/physics/BilliardPhysics.js';
import { headString } from '../shared/physics/TableConfig.js';
import type { Snapshot } from '../shared/protocol/SocketEvents.js';
import { onEight } from '../shared/rules/EightBallRules.js';
import { defaultMatch, type MatchOptions } from '../shared/rules/MatchOptions.js';
import { newMatch, nextRack, resolveShot, type MatchState } from '../shared/rules/MatchRules.js';

export class GameSession {
  physics: BilliardPhysics;
  match: MatchState;
  private before: Ball[] = [];
  calledPocket?: number;

  constructor(private practice = false, options: MatchOptions = defaultMatch, private callRequired = true) {
    this.match = newMatch(practice ? { ...options, race: 1 } : options);
    this.physics = new BilliardPhysics(options.format);
  }

  snapshot(): Snapshot {
    const moving = this.physics.moving;
    return { frame: this.physics.frame(), match: this.match, moving, calledPocket: moving ? this.calledPocket : undefined };
  }

  shoot(seat: number, shot: Shot) {
    if (seat !== this.match.turn || this.match.winner !== null || this.match.rackWinner !== null || this.match.ballInHand) return false;
    const shootingEight = !this.practice && onEight(this.match, id => this.physics.balls[id].active);
    if (shootingEight && this.callRequired && shot.calledPocket === undefined) return false;
    if (!this.physics.shoot(shot)) return false;
    this.calledPocket = shootingEight ? shot.calledPocket : undefined;
    this.before = this.physics.balls.map(ball => ({ ...ball }));
    return true;
  }

  place(seat: number, x: number, z: number) {
    if (seat !== this.match.turn || !this.match.ballInHand || this.match.winner !== null) return false;
    if ((this.match.behindHeadString && x > headString) || !this.physics.place(x, z)) return false;
    this.match = { ...this.match, ballInHand: false, behindHeadString: false, message: 'Cue ball placed' };
    return true;
  }

  startNextRack(rack: number) {
    if (this.match.rack !== rack || this.match.rackWinner === null || this.match.winner !== null || this.physics.moving) return false;
    this.match = nextRack(this.match);
    this.physics = new BilliardPhysics(this.match.options.format);
    return true;
  }

  advance(steps: number) {
    if (!this.physics.moving) return false;
    for (let i = 0; i < steps && this.physics.moving; i++) this.physics.advance();
    if (this.physics.moving) return false;
    const report = this.physics.report;
    if (this.practice) {
      const scratch = report.pocketed.includes(0);
      this.match = { ...this.match, breaking: false, ballInHand: scratch, behindHeadString: false, message: scratch ? 'Scratch · place the cue ball' : 'Practice shot' };
    } else if (this.match.winner === null) {
      const result = resolveShot(this.match, report, this.before, this.calledPocket, this.callRequired);
      if (result.spot !== undefined) this.physics.spot(result.spot);
      this.match = result.match;
    }
    return true;
  }

  forfeit(seat: number) {
    if (this.match.winner !== null) return;
    this.match = { ...this.match, winner: 1 - seat, ballInHand: false, behindHeadString: false, message: 'Opponent left the match' };
  }
}
