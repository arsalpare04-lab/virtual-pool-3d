import { defaultMatch, type MatchOptions } from '../../../shared/rules/MatchOptions.js';
import { Capacitor } from '@capacitor/core';
import { io, type Socket } from 'socket.io-client';
import type { Aim, ClientEvents, RoomState, ServerEvents } from '../../../shared/protocol/SocketEvents.js';
import type { Shot } from '../../../shared/physics/BilliardPhysics.js';

const androidServer = 'https://virtual-pool-3d-production.up.railway.app/';
export const serverOrigin = new URL(
  import.meta.env.VITE_SERVER_URL?.trim() || (Capacitor.isNativePlatform() ? androidServer : window.location.origin),
  window.location.origin,
).origin;
const storage = 'pool-private-room';

export class NetworkClient {
  private socket: Socket<ServerEvents, ClientEvents> = io(serverOrigin, { autoConnect: false, reconnectionDelayMax: 1800 });
  private lastAim = -Infinity;
  private active?: { code: string; token: string };
  private pending?: () => void;

  constructor(private hooks: {
    room: (state: RoomState) => void;
    connected: (connected: boolean) => void;
    error: (message: string) => void;
    expired: (message: string) => void;
    aim: ServerEvents['aim_update'];
    started: ServerEvents['shot_started'];
    frame: ServerEvents['ball_state'];
    ended: ServerEvents['turn_ended'];
  }) {
    this.socket.on('connect', () => {
      const pending = this.pending;
      this.pending = undefined;
      if (pending) pending();
      else if (this.active) {
        this.socket.timeout(4000).emit('resume_room', this.active.code, this.active.token, (error, result) => {
          if (error) {
            if (this.active) this.hooks.error('Could not confirm reconnection');
          } else if (!result.ok) {
            this.leave();
            this.hooks.expired(result.error ?? 'Room expired');
          }
        });
      }
    });
    this.socket.on('disconnect', () => { if (this.active) this.hooks.connected(false); });
    this.socket.on('connect_error', () => this.hooks.error('Connecting to the room service…'));
    this.socket.on('room_state', state => {
      this.active = { code: state.code, token: state.token };
      this.persist();
      this.hooks.room(state);
      this.hooks.connected(true);
    });
    this.socket.on('aim_update', hooks.aim);
    this.socket.on('shot_started', hooks.started);
    this.socket.on('ball_state', hooks.frame);
    this.socket.on('turn_ended', hooks.ended);
  }

  private persist() {
    try {
      if (this.active) sessionStorage.setItem(storage, JSON.stringify(this.active));
      else sessionStorage.removeItem(storage);
    } catch { /* Private browsing may restrict storage. */ }
  }

  restore(code: string | null) {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storage) ?? 'null') as typeof this.active;
      if (saved && typeof saved.code === 'string' && typeof saved.token === 'string' && (!code || code === saved.code)) {
        this.active = saved;
        this.socket.connect();
        return true;
      }
    } catch { /* Treat invalid storage as a new session. */ }
    return false;
  }

  enter(code?: string, options: MatchOptions = defaultMatch) {
    if (this.pending) return;
    const request = () => {
      const result = (error: Error | null, reply: { ok: boolean; error?: string }) => {
        if (error || !reply.ok) this.hooks.error(error ? 'Room service timed out' : (reply.error ?? 'Room unavailable'));
      };
      if (code) this.socket.timeout(4000).emit('join_room', code, result);
      else this.socket.timeout(4000).emit('create_match', options, result);
    };
    if (this.socket.connected) request();
    else { this.pending = request; this.socket.connect(); }
  }

  leave() {
    this.pending = undefined;
    if (this.socket.connected) this.socket.emit('leave_room');
    this.active = undefined;
    this.persist();
    this.socket.disconnect();
  }

  aim(aim: Aim) {
    const now = performance.now();
    if (!this.socket.connected || now - this.lastAim < 50) return;
    this.lastAim = now;
    this.socket.volatile.emit('aim_update', aim);
  }

  nextRack(rack: number) {
    if (!this.socket.connected) return;
    this.socket.timeout(4000).emit('next_rack', rack, (error, reply) => {
      if (error || !reply.ok) this.hooks.error(error ? 'Next rack request timed out' : (reply.error ?? 'Next rack unavailable'));
    });
  }

  shot(shot: Shot) {
    if (!this.socket.connected) return;
    this.socket.timeout(4000).emit('take_shot', shot, (error, reply) => {
      if (error || !reply.ok) this.hooks.error(error ? 'Shot request timed out' : (reply.error ?? 'Shot rejected'));
    });
  }

  place(x: number, z: number) {
    if (!this.socket.connected) return;
    this.socket.timeout(4000).emit('place_cue', { x, z }, (error, reply) => {
      if (error || !reply.ok) this.hooks.error(error ? 'Placement timed out' : (reply.error ?? 'Placement rejected'));
    });
  }
}
