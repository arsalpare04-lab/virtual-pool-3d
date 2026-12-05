import type { Snapshot } from '../../../shared/protocol/SocketEvents.js';
import { ballColors } from '../graphics/BallMesh.js';

export function element<T extends HTMLElement = HTMLElement>(id: string) {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing element: ${id}`);
  return node as T;
}

const icons = {
  camera: '<path d="M5 7h3l2-3h4l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="3"/>',
  volume: '<path d="M3 9h4l5-4v14l-5-4H3zM16 9a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/>',
  users: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2m2-15a3 3 0 0 1 0 6m4 9v-2a4 4 0 0 0-3-4"/>',
  reset: '<path d="M4 11a8 8 0 1 1 2 7M4 5v6h6"/>',
  arrow: '<path d="M8 10l4 4 4-4"/>',
  ball: '<circle cx="12" cy="12" r="8"/><path d="M10 9a2 2 0 0 1 4 0c0 3-4 3-4 0Zm0 5a2 2 0 0 1 4 0c0 3-4 3-4 0Z"/>',
};
export const icon = (name: keyof typeof icons) => `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
export type Mode = 'solo' | 'local' | 'online';
const modeLabel = { solo: 'Solo Practice', local: 'Pass & Play', online: 'Online 1v1' };

export function markup() {
  return `
    <header class="topbar">
      <a class="brand" href="/" aria-label="Virtual Pool home"><span class="brand-ball">8</span><span>VIRTUAL POOL<small>3D BILLIARDS</small></span></a>
      <button id="modes" class="room-button">${icon('users')} <span>Game modes</span></button>
    </header>
    <main>
      <section class="matchbar" aria-label="Match status">
        <div class="player active" id="player-0">
          <span class="avatar amber">1</span><div><strong id="name-0">Player 1</strong><small id="group-0">Open table</small><div class="ball-row" id="balls-0"></div></div>
        </div>
        <div class="match-center"><span class="match-type"><i></i><span id="mode-label">Solo Practice</span></span><strong id="status" role="status">Break shot</strong></div>
        <div class="player opponent" id="player-1">
          <span class="avatar steel">2</span><div><strong id="name-1">Player 2</strong><small id="group-1">Open table</small><div class="ball-row" id="balls-1"></div></div>
        </div>
      </section>
      <div class="play-area">
        <section class="stage" aria-label="Pool table">
          <div id="scene"></div>
          <div class="stage-top">
            <label class="select-shell">${icon('camera')}<select id="camera" aria-label="Camera view"><option value="follow">Shot Follow</option><option value="overhead">Overhead</option><option value="pov">Player POV</option><option value="orbit">Free Orbit</option></select>${icon('arrow')}</label>
            <button id="sound" class="icon-button" aria-label="Mute sound" aria-pressed="false">${icon('volume')}</button>
          </div>
          <div class="stage-bottom"><span id="hint">Drag table to aim</span><span id="room-chip" hidden></span></div>
          <p id="graphics-error" class="graphics-error" role="status" hidden></p>
        </section>
        <aside class="controls" aria-label="Cue controls">
          <div class="control-heading"><span>CUE STROKE</span></div>
          <div class="vertical-controls">
            <div class="fine-control"><label for="fine">Fine aim</label><input id="fine" type="range" min="-100" max="100" value="0" step="1"></div>
            <button id="stroke" class="stroke" aria-label="Manual stroke. Pull down, then push up."><span class="stroke-rule"></span><span class="stroke-thumb"></span></button>
          </div>
          <small class="stroke-instructions">Pull down, push up</small>
          <button id="shoot" class="shoot" type="button">Shoot</button>
        </aside>
      </div>
      <section class="tools" aria-label="Table settings">
        <div class="tool tip-tool"><button id="spin" class="spin" aria-label="Cue ball spin pad"><span id="tip"></span></button><div><strong>English</strong><small id="spin-status">Center tip</small></div></div>
        <div class="tool elevation-tool"><div><label for="elevation">Elevation</label><output id="degrees" for="elevation">0°</output></div><input type="range" id="elevation" min="0" max="45" value="0"></div>
        <button id="guide" class="tool tool-button">${icon('target')}<span><strong>Aim guide</strong><small id="guide-label">Long</small></span></button>
        <button id="felt" class="tool tool-button"><span class="felt-sample"></span><span><strong>Table felt</strong><small id="felt-label">Tournament blue</small></span></button>
        <button id="reset" class="tool tool-button">${icon('reset')}<span><strong>Reset rack</strong><small>New game</small></span></button>
      </section>
    </main>
    <dialog id="lobby" aria-labelledby="lobby-title">
      <button id="close-lobby" class="close-lobby" aria-label="Close game modes">×</button>
      <h1 id="lobby-title">Choose game mode</h1>
      <div class="mode-options">
        <button data-mode="solo"><strong>Solo Practice</strong><small>Work on your shots</small></button>
        <button data-mode="local"><strong>Local 1v1</strong><small>Pass &amp; Play</small></button>
      </div>
      <section class="private-room">
        <h2>Online 1v1 <small>Private room</small></h2>
        <div id="room-actions">
          <button id="create-room" class="accent">Create room</button>
          <form id="join-form"><input id="join-code" aria-label="Room code" autocomplete="off" maxlength="6" placeholder="ROOM CODE" required><button type="submit">Join</button></form>
        </div>
        <div id="share-room" hidden><p>Your room code <strong id="invite-code"></strong></p><div class="room-actions"><button id="copy-invite" class="accent">Copy invite link</button><button id="leave-room">Leave room</button></div></div>
        <p id="lobby-status" role="status"></p>
      </section>
    </dialog>
    <div id="toast" role="status" hidden></div>`;
}

export class HUD {
  private last = '';
  private toastTimer?: ReturnType<typeof setTimeout>;

  update(game: Snapshot, mode: Mode, seat: number, ready: boolean, paused: boolean, code: string) {
    const key = JSON.stringify([game.match, game.frame.filter((_, i) => i % 3 === 0).map(x => x === 32767), game.moving, mode, seat, ready, paused, code]);
    if (this.last === key) return;
    this.last = key;
    const { match } = game;
    element('mode-label').textContent = modeLabel[mode];
    const text = match.winner !== null ? (mode === 'online' ? (match.winner === seat ? 'You win' : 'Friend wins') : `Player ${match.winner + 1} wins`)
      : paused ? 'Reconnecting…'
        : !ready ? 'Waiting for friend'
          : game.moving ? 'Shot in play'
            : match.ballInHand ? `${match.message} · Ball in hand` : match.message;
    element('status').textContent = text;
    const cueAllowed = match.winner === null && ready && !paused && !game.moving && (mode !== 'online' || seat === match.turn);
    for (const id of ['shoot', 'stroke', 'fine', 'elevation', 'spin']) {
      element<HTMLButtonElement>(id).disabled = !cueAllowed || match.ballInHand;
    }
    element<HTMLButtonElement>('reset').disabled = mode === 'online';
    element('hint').textContent = cueAllowed
      ? (match.ballInHand ? 'Tap the felt to place the cue ball' : 'Drag table to aim')
      : game.moving ? 'Shot in progress' : match.winner !== null ? match.message : !ready ? 'Invite a friend to start' : paused ? 'Waiting for connection' : 'Opponent’s turn';
    element('room-chip').hidden = !code;
    element('room-chip').textContent = code && `Room ${code}`;
    for (const i of [0, 1]) {
      element(`player-${i}`).classList.toggle('active', match.winner === null && match.turn === i);
      element(`player-${i}`).hidden = mode === 'solo' && i === 1;
      element(`name-${i}`).textContent = mode === 'online' ? (seat === i ? 'You' : 'Friend') : `Player ${i + 1}`;
      element(`group-${i}`).textContent = match.groups[i] ?? (mode === 'solo' ? 'Practice table' : 'Open table');
      const ids = match.groups[i] === 'stripes' ? [9, 10, 11, 12, 13, 14, 15] : [1, 2, 3, 4, 5, 6, 7];
      element(`balls-${i}`).hidden = !match.groups[i];
      element(`balls-${i}`).replaceChildren(...ids.map(id => {
        const ball = document.createElement('span');
        ball.style.backgroundColor = ballColors[id > 8 ? id - 8 : id];
        ball.classList.toggle('pocketed', game.frame[id * 3] === 32767);
        ball.textContent = String(id);
        return ball;
      }));
    }
  }

  message(text: string) {
    const toast = element('toast');
    toast.hidden = false;
    toast.textContent = text;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => { toast.hidden = true; }, 3000);
  }
}
