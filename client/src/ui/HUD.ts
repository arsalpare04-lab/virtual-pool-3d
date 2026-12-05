import type { Snapshot } from '../../../shared/protocol/SocketEvents.js';
import { ballColors } from '../graphics/BallMesh.js';

export function element<T extends HTMLElement = HTMLElement>(id: string) {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing element: ${id}`);
  return node as T;
}

const icons = {
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  table: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M12 5v2m0 10v2"/><circle cx="8" cy="12" r="1"/><circle cx="16" cy="12" r="1"/>',
  arrow: '<path d="m8 14 4-4 4 4"/>',
  fullscreen: '<path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"/>',
  shoot: '<path d="M4 19 17 6m-2 0h3v3"/><circle cx="19" cy="5" r="2"/>',
};
const icon = (name: keyof typeof icons) => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
export type Mode = 'solo' | 'local' | 'online';
const modeLabel = { solo: 'Solo practice', local: 'Pass & Play', online: 'Online 1v1' };

export function markup() {
  return `
    <main aria-label="Virtual Pool 3D">
      <div id="scene"></div>
      <section class="match-hud" aria-label="Match status">
        <div class="scoreboard">
          <div class="player active" id="player-0"><span class="seat">1</span><strong id="name-0">Player 1</strong><small id="group-0">Practice</small><output id="score-0" aria-label="Player 1 pocketed balls">0</output></div>
          <div class="player" id="player-1" hidden><span class="seat">2</span><strong id="name-1">Player 2</strong><small id="group-1">Open table</small><output id="score-1" aria-label="Player 2 pocketed balls">0</output></div>
        </div>
        <div class="ball-tray" id="ball-tray" aria-label="Object balls"></div>
        <div class="match-line">
          <span id="mode-label" class="badge">Solo practice</span>
          <span id="status" role="status">Break shot</span>
          <button id="room-chip" class="badge" type="button" aria-label="Open room invitation" hidden></button>
        </div>
      </section>

      <aside class="stroke-hud" aria-label="Cue controls">
        <div id="fine-gauge" class="fine-gauge" title="Fine aim and shot power">
          <span class="power-fill"></span><span class="power-scale"></span>
          <input id="fine" type="range" min="-100" max="100" value="0" aria-label="Fine aim">
          <span class="rail-label" aria-hidden="true">AIM</span>
        </div>
        <button id="stroke" class="stroke" aria-label="Manual stroke: pull down, then push up" type="button">
          <span class="stroke-rule"></span><span class="stroke-cue"></span>
          <span class="rail-label" aria-hidden="true">CUE</span>
        </button>
      </aside>

      <nav class="left-hud" aria-label="Table controls">
        <button id="modes" class="hud-button" type="button" aria-label="Menu" title="Menu">${icon('menu')}</button>
        <button id="camera-toggle" class="hud-button" type="button" aria-label="Overhead camera" title="Overhead camera" aria-pressed="false">${icon('table')}</button>
        <div class="dpad" role="group" aria-label="Cue ball position and fine aim">
          <button class="north" data-cue-move="up" title="Increase power or move cue ball up" aria-label="Up">${icon('arrow')}</button>
          <button class="west" data-cue-move="left" title="Fine aim left or move cue ball left" aria-label="Left">${icon('arrow')}</button>
          <button class="dpad-center" data-cue-move="center" title="Place cue ball" aria-label="Place cue ball"><span></span></button>
          <button class="east" data-cue-move="right" title="Fine aim right or move cue ball right" aria-label="Right">${icon('arrow')}</button>
          <button class="south" data-cue-move="down" title="Decrease power or move cue ball down" aria-label="Down">${icon('arrow')}</button>
        </div>
      </nav>
      <p id="hint" class="hint">Drag to aim · Pull down, then push up</p>
      <div class="right-hud" aria-label="Shot controls">
        <button id="shoot" class="hud-button quick-shot" type="button" aria-label="Shoot at selected power" title="Shoot at selected power">${icon('shoot')}</button>
        <div id="elevation" class="elevation" role="slider" tabindex="0" aria-label="Cue elevation" aria-valuemin="0" aria-valuemax="45" aria-valuenow="0">
          <svg viewBox="0 0 90 86" aria-hidden="true">
            <path class="arc-face" d="M13 75V10a65 65 0 0 1 65 65Z"/>
            <path class="arc-mark" d="M13 10a65 65 0 0 1 65 65M13 27a48 48 0 0 1 48 48M13 45a30 30 0 0 1 30 30M13 75l33-57m-33 57 56-33"/>
            <g id="elevation-needle"><path d="M13 75h62"/><circle cx="75" cy="75" r="5"/></g>
            <circle class="arc-pivot" cx="13" cy="75" r="6"/>
          </svg>
          <output id="degrees">0°</output>
        </div>
        <button id="spin" class="spin" aria-label="Cue ball English: center tip" title="Cue ball English" type="button"><span id="tip"></span></button>
      </div>
      <p id="rotate-hint" hidden>Rotate your device for a wider table view</p>
      <p id="graphics-error" class="graphics-error" role="alert" hidden></p>
    </main>
    <dialog id="lobby" aria-labelledby="lobby-title">
      <button id="close-lobby" class="close-lobby" aria-label="Close menu">×</button>
      <h1 id="lobby-title">Virtual Pool 3D</h1>
      <div class="menu-grid">
        <div>
          <section aria-labelledby="modes-title">
            <h2 id="modes-title">Game modes</h2>
            <div class="mode-options">
              <button data-mode="solo"><strong>Solo practice</strong></button>
              <button data-mode="local"><strong>Local 1v1</strong><small>Pass &amp; Play</small></button>
            </div>
          </section>
          <section class="private-room">
            <h2>Online 1v1 <small>Private room</small></h2>
            <div id="room-actions">
              <button id="create-room" class="accent">Create room</button>
              <form id="join-form"><input id="join-code" aria-label="Room code" autocomplete="off" maxlength="6" placeholder="ROOM CODE" required><button type="submit">Join</button></form>
            </div>
            <div id="share-room" hidden><p>Room code <strong id="invite-code"></strong></p><div class="room-actions"><button id="copy-invite" class="accent">Copy invite link</button><button id="leave-room">Leave room</button></div></div>
            <p id="lobby-status" role="status"></p>
          </section>
        </div>
        <section class="settings" aria-label="Settings">
          <h2>Settings</h2>
          <label>Camera<select id="camera"><option value="pov">Cue view</option><option value="overhead">Overhead</option><option value="follow">Shot follow</option><option value="orbit">Free orbit</option></select></label>
          <button id="guide"><span>Aim guide</span><small id="guide-label">Long</small></button>
          <button id="felt"><span>Table felt</span><small id="felt-label">Green</small></button>
          <button id="sound" aria-pressed="false"><span>Sound</span><small id="sound-label">On</small></button>
          <button id="fullscreen"><span>Fullscreen</span>${icon('fullscreen')}</button>
          <button id="reset"><span>Reset rack</span></button>
        </section>
      </div>
    </dialog>
    <div id="toast" role="status" hidden></div>`;
}

export class HUD {
  private last = '';
  private toastTimer?: ReturnType<typeof setTimeout>;
  private balls = Array.from({ length: 15 }, (_, index) => {
    const id = index + 1;
    const ball = document.createElement('span');
    ball.className = id > 8 ? 'tray-ball striped' : 'tray-ball';
    ball.style.setProperty('--ball-color', ballColors[id > 8 ? id - 8 : id]);
    const number = document.createElement('b');
    number.textContent = String(id);
    ball.append(number);
    return ball;
  });

  constructor() {
    element('ball-tray').append(...this.balls);
  }

  update(game: Snapshot, mode: Mode, seat: number, ready: boolean, paused: boolean, code: string) {
    const pocketed = this.balls.map((_, index) => game.frame[(index + 1) * 3] === 32767);
    const key = JSON.stringify([game.match, pocketed, game.moving, mode, seat, ready, paused, code]);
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
    for (const id of ['shoot', 'stroke', 'fine', 'spin']) {
      element<HTMLButtonElement>(id).disabled = !cueAllowed || match.ballInHand;
    }
    const elevation = element('elevation');
    elevation.setAttribute('aria-disabled', String(!cueAllowed || match.ballInHand));
    elevation.tabIndex = cueAllowed && !match.ballInHand ? 0 : -1;
    document.querySelectorAll<HTMLButtonElement>('[data-cue-move]').forEach(button => {
      button.disabled = !cueAllowed || (button.dataset.cueMove === 'center' && !match.ballInHand);
    });
    element<HTMLButtonElement>('reset').disabled = mode === 'online';
    element('hint').textContent = cueAllowed
      ? (match.ballInHand ? 'Tap the felt, or move with the pad and confirm' : 'Drag to aim · Pull down, then push up')
      : game.moving ? '' : match.winner !== null ? match.message : !ready ? 'Invite a friend to start' : paused ? 'Waiting for connection' : 'Opponent’s turn';
    element('room-chip').hidden = !code;
    element('room-chip').textContent = code && `Room ${code}`;
    this.balls.forEach((ball, index) => {
      ball.classList.toggle('pocketed', pocketed[index]);
      ball.title = `Ball ${index + 1}, ${pocketed[index] ? 'pocketed' : 'on table'}`;
      ball.setAttribute('aria-label', ball.title);
    });
    for (const i of [0, 1]) {
      element(`player-${i}`).classList.toggle('active', match.winner === null && match.turn === i);
      element(`player-${i}`).hidden = mode === 'solo' && i === 1;
      element(`name-${i}`).textContent = mode === 'online' ? (seat === i ? 'You' : 'Friend') : `Player ${i + 1}`;
      const group = match.groups[i];
      element(`group-${i}`).textContent = group ?? (mode === 'solo' ? 'Practice' : 'Open');
      const score = pocketed.filter((down, index) => down && (mode === 'solo' || (group === 'solids' && index < 7) || (group === 'stripes' && index > 7))).length;
      element(`score-${i}`).textContent = String(score);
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
