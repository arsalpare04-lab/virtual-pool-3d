import { createServer } from 'node:http';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { Server } from 'socket.io';
import { io, type Socket } from 'socket.io-client';
import { expect, it } from 'vitest';
import type { Aim, ClientEvents, RoomState, ServerEvents, Snapshot } from '../shared/protocol/SocketEvents.js';
import { RoomManager } from '../server/RoomManager.js';

type Peer = Socket<ServerEvents, ClientEvents>;
const roomState = (peer: Peer) => new Promise<RoomState>(resolve => peer.once('room_state', resolve));

it('creates, joins, checks shot authority, streams state and resumes a seat', async () => {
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
    expect(await host.timeout(1000).emitWithAck('create_room')).toEqual({ ok: true });
    const room = await created;
    expect(room.code).toMatch(/^[A-Z2-9]{6}$/);
    expect(room.ready).toBe(false);
    const joined = roomState(guest);
    expect(await guest.timeout(1000).emitWithAck('join_room', room.code)).toEqual({ ok: true });
    const details = await joined;
    expect(details).toMatchObject({ seat: 1, ready: true, paused: false });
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
    expect(await active).toMatchObject({ seat: 1, paused: false, game: { match: { ballInHand: false }, frame: expect.arrayContaining([-6000]) } });
  } finally {
    clients.forEach(client => client.disconnect());
    rooms.close();
    await server.close();
  }
});
