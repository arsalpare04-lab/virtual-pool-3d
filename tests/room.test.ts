import { createServer } from 'node:http';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { Server } from 'socket.io';
import { io, type Socket } from 'socket.io-client';
import { expect, it, vi } from 'vitest';
import { depth } from '../shared/physics/TableConfig.js';
import type { Aim, ClientEvents, RoomState, ServerEvents, Snapshot } from '../shared/protocol/SocketEvents.js';
import { GameSession } from '../server/GameSession.js';
import { RoomManager } from '../server/RoomManager.js';

type Peer = Socket<ServerEvents, ClientEvents>;
const roomState = (peer: Peer) => new Promise<RoomState>(resolve => peer.once('room_state', resolve));

it.each(['legacy', '6-ball', '9-ball'] as const)('%s room syncs rules, validates shots, streams state and resumes a seat', async format => {
  const http = createServer();
  const server = new Server<ClientEvents, ServerEvents>(http);
  const rooms = new RoomManager(server);
  http.listen(0, '127.0.0.1');
  await once(http, 'listening');
  const url = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;
  const clients: Peer[] = [];
  const connect = async () => {
    const client: Peer = io(url, { transports: ['websocket'], reconnection: false });
    clients.push(client);
    await new Promise<void>(resolve => client.once('connect', resolve));
    return client;
  };
  try {
    const host = await connect();
    const guest = await connect();
    const created = roomState(host);
    const options = { format: format === 'legacy' ? '8-ball' : format, race: format === 'legacy' ? 1 : 5, kitchenOnScratch: true } as const;
    if (format === 'legacy') {
      expect(await host.timeout(1000).emitWithAck('create_room')).toEqual({ ok: true });
    } else {
      const invalid = { ...options, race: 2 } as unknown as typeof options;
      expect(await host.timeout(1000).emitWithAck('create_match', invalid)).toMatchObject({ ok: false });
      expect(await host.timeout(1000).emitWithAck('create_match', options)).toEqual({ ok: true });
    }
    const room = await created;
    expect(room.code).toMatch(/^[A-Z2-9]{6}$/);
    expect(room.ready).toBe(false);
    const joined = roomState(guest);
    expect(await guest.timeout(1000).emitWithAck('join_room', room.code)).toEqual({ ok: true });
    const details = await joined;
    expect(details).toMatchObject({ seat: 1, ready: true, paused: false, game: { match: { options, score: [0, 0], rack: 1 } } });
    const objectBalls = details.game.frame.filter((x, index) => index > 0 && index % 3 === 0 && x !== 32767);
    expect(objectBalls.length).toBe(format === 'legacy' ? 15 : format === '6-ball' ? 6 : 9);
    expect(await host.timeout(1000).emitWithAck('next_rack', 1)).toMatchObject({ ok: false });
    const aim = { aimAngle: 0, elevation: 0, spinOffset: { x: 0, y: 0 }, pullback: .3 };
    const mirrored = new Promise<Aim>(resolve => guest.once('aim_update', resolve));
    host.emit('aim_update', aim);
    expect(await mirrored).toEqual(aim);
    const shot = { ...aim, power: .1, aimAngle: Math.PI };
    expect(await guest.timeout(1000).emitWithAck('take_shot', shot)).toMatchObject({ ok: false });
    const frame = new Promise<ArrayBuffer>(resolve => guest.once('ball_state', resolve));
    const settled = new Promise<Snapshot>(resolve => guest.once('turn_ended', resolve));
    expect(await host.timeout(1000).emitWithAck('take_shot', shot)).toEqual({ ok: true });
    expect(await frame).toHaveLength(96);
    expect(await settled).toMatchObject({ moving: false, match: { turn: 1, ballInHand: true } });
    expect(await guest.timeout(1000).emitWithAck('place_cue', { x: .52, z: 0 })).toMatchObject({ ok: false });
    expect(await guest.timeout(1000).emitWithAck('place_cue', { x: -.6, z: .12 })).toEqual({ ok: true });
    const paused = roomState(host);
    guest.disconnect();
    expect(await paused).toMatchObject({ paused: true });
    const resumed = await connect();
    expect(await resumed.timeout(1000).emitWithAck('resume_room', room.code, 'incorrect')).toMatchObject({ ok: false });
    const active = roomState(resumed);
    expect(await resumed.timeout(1000).emitWithAck('resume_room', room.code, details.token)).toEqual({ ok: true });
    expect(await active).toMatchObject({ seat: 1, paused: false, game: { match: { ballInHand: false, options, score: [0, 0], rack: 1 }, frame: expect.arrayContaining([-6000]) } });
  } finally {
    clients.forEach(client => client.disconnect());
    rooms.close();
    await server.close();
  }
});

it.each([['6-ball', 6], ['8-ball', 8]] as const)('%s broadcasts rack results and authoritatively starts the next break', async (format, gameBall) => {
  const http = createServer();
  const server = new Server<ClientEvents, ServerEvents>(http);
  const rooms = new RoomManager(server);
  http.listen(0, '127.0.0.1');
  await once(http, 'listening');
  const url = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;
  const host: Peer = io(url, { transports: ['websocket'], reconnection: false });
  const guest: Peer = io(url, { transports: ['websocket'], reconnection: false });
  const shoot = GameSession.prototype.shoot;
  // Put an almost-cleared rack in a reproducible position and let the real shot finish it.
  const setupShot = vi.spyOn(GameSession.prototype, 'shoot').mockImplementation(function (this: GameSession, seat, shot) {
    this.match = { ...this.match, breaking: false, groups: format === '8-ball' ? ['solids', 'stripes'] : [null, null] };
    this.physics.balls.forEach(ball => {
      ball.active = ball.id === 0 || ball.id === gameBall;
      if (ball.active) {
        ball.x = 0;
        ball.z = depth / 2 - (ball.id === 0 ? .33 : .16);
      }
    });
    return shoot.call(this, seat, shot);
  });
  try {
    await Promise.all([host, guest].map(peer => new Promise<void>(resolve => peer.once('connect', resolve))));
    const created = roomState(host);
    expect(await host.timeout(1000).emitWithAck('create_match', { format, race: 3, kitchenOnScratch: true })).toEqual({ ok: true });
    const room = await created;
    expect(await guest.timeout(1000).emitWithAck('join_room', room.code)).toEqual({ ok: true });
    const finished = [host, guest].map(peer => new Promise<Snapshot>(resolve => peer.once('turn_ended', resolve)));
    const shot = { aimAngle: Math.PI / 2, power: .14, elevation: 0, spinOffset: { x: 0, y: 0 } };
    const started = new Promise<number | undefined>(resolve => guest.once('shot_started', (_speed, pocket) => resolve(pocket)));
    const calledPocket = format === '8-ball' ? 3 : undefined;
    if (format === '8-ball') expect(await host.timeout(1000).emitWithAck('take_shot', shot)).toMatchObject({ ok: false });
    expect(await host.timeout(1000).emitWithAck('take_shot', { ...shot, calledPocket })).toEqual({ ok: true });
    expect(await started).toBe(calledPocket);
    for (const state of await Promise.all(finished)) {
      expect(state).toMatchObject({ moving: false, match: { rack: 1, rackWinner: 0, winner: null, score: [1, 0] } });
    }
    const next = [roomState(host), roomState(guest)];
    expect(await guest.timeout(1000).emitWithAck('next_rack', 1)).toEqual({ ok: true });
    for (const state of await Promise.all(next)) {
      expect(state.game.match).toMatchObject({ rack: 2, rackWinner: null, turn: 1, breaking: true, score: [1, 0] });
      expect(state.game.frame[3 * gameBall]).not.toBe(32767);
    }
    expect(await host.timeout(1000).emitWithAck('next_rack', 1)).toMatchObject({ ok: false });
  } finally {
    setupShot.mockRestore();
    host.disconnect();
    guest.disconnect();
    rooms.close();
    await server.close();
  }
});
