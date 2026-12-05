import { randomBytes, randomInt } from 'node:crypto';
import type { Server, Socket } from 'socket.io';
import { validShot } from '../shared/physics/BilliardPhysics.js';
import { step } from '../shared/physics/TableConfig.js';
import type { Ack, Aim, ClientEvents, ServerEvents } from '../shared/protocol/SocketEvents.js';
import { defaultMatch, validMatchOptions, type MatchOptions } from '../shared/rules/MatchOptions.js';
import { GameSession } from './GameSession.js';

type Peer = Socket<ClientEvents, ServerEvents>;
interface Player { token: string; socket?: Peer; deadline: number; lastAim: number }
interface Room { code: string; players: Player[]; game: GameSession; touched: number }
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const reconnectMs = 30_000;
const broadcastInterval = 1 / 60;

export class RoomManager {
  private rooms = new Map<string, Room>();
  private membership = new Map<string, { room: Room; seat: number }>();
  private timer: ReturnType<typeof setInterval>;
  private lastTick = performance.now();
  private accumulator = 0;
  private broadcastAccumulator = 0;

  constructor(io: Server<ClientEvents, ServerEvents>) {
    io.on('connection', socket => this.bind(socket));
    this.timer = setInterval(() => this.tick(), 1000 / 60);
  }

  close() {
    clearInterval(this.timer);
  }

  private notify(room: Room) {
    room.players.forEach((player, seat) => player.socket?.emit('room_state', {
      code: room.code, seat, token: player.token, ready: room.players.length === 2,
      paused: room.game.match.winner === null && room.players.some(p => !p.socket), game: room.game.snapshot(),
    }));
  }

  private disconnect(socket: Peer, leave: boolean) {
    const entry = this.membership.get(socket.id);
    if (!entry) return;
    const { room, seat } = entry;
    this.membership.delete(socket.id);
    const player = room.players[seat];
    player.socket = undefined;
    player.deadline = Date.now() + reconnectMs;
    if (leave && room.players.length === 1) this.rooms.delete(room.code);
    else {
      if (leave) { player.deadline = 0; room.game.forfeit(seat); }
      this.notify(room);
    }
  }

  private bind(socket: Peer) {
    const ack = (cb: Ack, ok: boolean, error?: string) => {
      if (typeof cb === 'function') cb({ ok, error });
    };
    const enter = (room: Room, seat: number, cb: Ack) => {
      const player = room.players[seat];
      if (player.socket === socket) {
        this.notify(room);
        return ack(cb, true);
      }
      this.disconnect(socket, true);
      if (player.socket) this.membership.delete(player.socket.id);
      player.socket = socket;
      player.deadline = 0;
      player.lastAim = -Infinity;
      room.touched = Date.now();
      this.membership.set(socket.id, { room, seat });
      this.notify(room);
      ack(cb, true);
    };
    const lookup = (code: unknown) => typeof code === 'string' && /^[A-Z2-9]{6}$/i.test(code) ? this.rooms.get(code.toUpperCase()) : undefined;
    const create = (options: MatchOptions, cb: Ack, callRequired: boolean) => {
      if (this.rooms.size >= 1000) return ack(cb, false, 'Room capacity reached');
      let code: string;
      do { code = Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join(''); }
      while (this.rooms.has(code));
      const room = { code, players: [this.player()], game: new GameSession(false, options, callRequired), touched: Date.now() };
      this.rooms.set(code, room);
      enter(room, 0, cb);
    };
    socket.on('create_room', cb => create(defaultMatch, cb, false));
    socket.on('create_match', (options, cb) => {
      if (!validMatchOptions(options)) return ack(cb, false, 'Choose a valid match format and race length');
      create(options, cb, true);
    });
    socket.on('next_rack', (rack, cb) => {
      const room = this.membership.get(socket.id)?.room;
      if (!room || room.players.length !== 2 || !room.players.every(p => p.socket) || !room.game.startNextRack(rack)) {
        return ack(cb, false, 'Next rack unavailable');
      }
      room.touched = Date.now();
      this.notify(room);
      ack(cb, true);
    });
    socket.on('join_room', (code, cb) => {
      const room = lookup(code);
      if (!room) return ack(cb, false, 'Room not found');
      if (this.membership.get(socket.id)?.room === room) return ack(cb, false, 'You are already in this room');
      if (room.players.length === 2) return ack(cb, false, 'Room is full');
      if (!room.players[0].socket) return ack(cb, false, 'Host is reconnecting');
      room.players.push(this.player());
      enter(room, 1, cb);
    });
    socket.on('resume_room', (code, token, cb) => {
      const room = lookup(code);
      const seat = room?.players.findIndex(player => player.token === token && (player.socket || player.deadline > Date.now())) ?? -1;
      if (!room || seat < 0) return ack(cb, false, 'Reconnect window expired');
      enter(room, seat, cb);
    });
    socket.on('leave_room', () => this.disconnect(socket, true));
    socket.on('disconnect', () => this.disconnect(socket, false));

    const playable = () => {
      const entry = this.membership.get(socket.id);
      if (!entry) return;
      const { room, seat } = entry;
      if (room.players.length === 2 && room.players.every(player => player.socket)
        && room.game.match.turn === seat && room.game.match.winner === null && room.game.match.rackWinner === null && !room.game.physics.moving) return entry;
    };

    socket.on('aim_update', (aim: Aim) => {
      const entry = playable();
      if (!entry || !aim || !validShot({ ...aim, power: 1 }) || !Number.isFinite(aim.pullback) || aim.pullback < 0 || aim.pullback > 1
        || entry.room.game.match.ballInHand) return;
      const player = entry.room.players[entry.seat];
      const now = performance.now();
      if (now - player.lastAim < 48) return;
      player.lastAim = now;
      entry.room.players[1 - entry.seat].socket?.volatile.emit('aim_update', {
        aimAngle: aim.aimAngle, elevation: aim.elevation, spinOffset: aim.spinOffset, pullback: aim.pullback,
      });
    });
    socket.on('take_shot', (shot, cb) => {
      const entry = playable();
      if (!entry || !validShot(shot) || !entry.room.game.shoot(entry.seat, shot)) return ack(cb, false, 'Shot unavailable');
      entry.room.touched = Date.now();
      const pocket = entry.room.game.calledPocket;
      entry.room.players.forEach(player => {
        if (pocket === undefined) player.socket?.emit('shot_started', shot.power);
        else player.socket?.emit('shot_started', shot.power, pocket);
      });
      ack(cb, true);
    });
    socket.on('place_cue', (point, cb) => {
      const entry = playable();
      if (!entry || !point || !entry.room.game.place(entry.seat, point.x, point.z)) return ack(cb, false, entry?.room.game.match.behindHeadString ? 'Choose a clear spot behind the head string' : 'Choose a clear spot on the felt');
      this.notify(entry.room);
      ack(cb, true);
    });
  }

  private player(): Player {
    return { token: randomBytes(24).toString('base64url'), deadline: 0, lastAim: -Infinity };
  }

  private tick() {
    const now = performance.now();
    const elapsed = Math.min((now - this.lastTick) / 1000, .1);
    this.accumulator += elapsed;
    this.broadcastAccumulator += elapsed;
    const broadcast = this.broadcastAccumulator >= broadcastInterval;
    if (broadcast) this.broadcastAccumulator %= broadcastInterval;
    this.lastTick = now;
    const steps = Math.floor(this.accumulator / step);
    this.accumulator -= steps * step;
    const wall = Date.now();
    for (const room of this.rooms.values()) {
      const expired = room.players.findIndex(player => !player.socket && player.deadline > 0 && player.deadline <= wall);
      if (expired >= 0) {
        if (room.players.every(player => !player.socket && player.deadline <= wall)) {
          this.rooms.delete(room.code);
          continue;
        }
        room.players[expired].deadline = 0;
        room.game.forfeit(expired);
        this.notify(room);
      }
      if (wall - room.touched > 3_600_000 || (room.players.every(player => !player.socket && player.deadline <= wall))) {
        room.players.forEach(player => { if (player.socket) player.socket.disconnect(); });
        this.rooms.delete(room.code);
        continue;
      }
      if (!room.game.physics.moving || !steps) continue;
      const ended = room.game.advance(steps);
      if (!broadcast && !ended) continue;
      const impacts = room.game.physics.impacts.splice(0);
      const frame = new Int16Array(room.game.physics.frame()).buffer;
      for (const player of room.players) {
        player.socket?.volatile.emit('ball_state', frame, impacts);
        if (ended) player.socket?.emit('turn_ended', room.game.snapshot());
      }
    }
  }
}
