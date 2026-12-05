import './style.css';
import { GameSession } from '../../server/GameSession.js';
import { step } from '../../shared/physics/TableConfig.js';
import { onEight } from '../../shared/rules/EightBallRules.js';
import type { MatchOptions } from '../../shared/rules/MatchOptions.js';
import type { Aim, Snapshot } from '../../shared/protocol/SocketEvents.js';
import { SoundEngine } from './audio/SoundEngine.js';
import { SceneManager } from './graphics/SceneManager.js';
import { CueController, rackAimAngle } from './input/CueController.js';
import { NetworkClient } from './network/NetworkClient.js';
import { HUD, element, markup, type Mode } from './ui/HUD.js';
import { LobbyModal } from './ui/LobbyModal.js';
import { bindTableControls } from './ui/TouchControls.js';

element('app').innerHTML = markup();

function graphicsStatus(message: string) {
  const error = element('graphics-error');
  error.hidden = !message;
  error.textContent = message;
}

function start() {
  const scene = new SceneManager(element('scene'), lost => graphicsStatus(lost ? 'Graphics paused. Waiting for WebGL to recover…' : ''));
  const audio = new SoundEngine();
  const hud = new HUD();
  let mode: Mode = 'solo';
  let local = new GameSession(true);
  let game = local.snapshot();
  let seat = 0;
  let ready = true;
  let paused = false;
  let code = '';
  const defaultAim = (): Aim => ({ aimAngle: rackAimAngle, elevation: 0, spinOffset: { x: 0, y: 0 }, pullback: 0 });
  let remoteAim = defaultAim();
  let accumulator = 0;
  let calledPocket: number | undefined;

  function apply(snapshot: Snapshot, rolling = false) {
    game = snapshot;
    scene.setFrame(snapshot.frame, rolling);
  }

  function switchLocal(next: Exclude<Mode, 'online'>, options: MatchOptions = local.match.options) {
    network.leave();
    mode = next;
    ready = true;
    paused = false;
    code = '';
    seat = 0;
    local = new GameSession(next === 'solo', options);
    calledPocket = undefined;
    aim.reset();
    apply(local.snapshot());
    lobby.room('');
    lobby.status('');
    if (new URLSearchParams(location.search).has('room')) history.replaceState(null, '', location.pathname);
  }

  const lobby = new LobbyModal({
    local: switchLocal,
    create: options => { lobby.status('Creating room…'); network.enter(undefined, options); },
    join: roomCode => { lobby.status('Joining room…'); network.enter(roomCode); },
    leave: () => switchLocal('solo'),
  });

  const network = new NetworkClient({
    room: state => {
      const changed = mode !== 'online' || code !== state.code || game.match.rack !== state.game.match.rack;
      mode = 'online';
      seat = state.seat;
      ready = state.ready;
      paused = state.paused;
      code = state.code;
      apply(state.game);
      if (changed) {
        calledPocket = undefined;
        aim.reset();
        remoteAim = defaultAim();
      }
      lobby.room(code);
      lobby.status(ready ? '' : 'Waiting for a friend to join');
      if (ready && !paused) lobby.close();
    },
    connected: connected => { if (!connected) paused = true; },
    error: message => { lobby.status(message); hud.message(message); },
    expired: message => { switchLocal('solo'); lobby.status(message); hud.message(message); },
    aim: value => { remoteAim = value; },
    started: (power, pocket) => {
      calledPocket = undefined;
      game = { ...game, moving: true, calledPocket: pocket };
      audio.strike(power);
    },
    frame: (buffer, impacts) => {
      if (!(buffer instanceof ArrayBuffer) || buffer.byteLength !== 96) return;
      apply({ ...game, frame: Array.from(new Int16Array(buffer)), moving: true }, true);
      audio.impacts(impacts);
    },
    ended: snapshot => {
      const switched = snapshot.match.turn !== game.match.turn;
      apply(snapshot, true);
      if (switched) { aim.reset(); remoteAim = defaultAim(); }
    },
  });

  const allowed = () => ready && !paused && !game.moving && game.match.winner === null && game.match.rackWinner === null && (mode !== 'online' || game.match.turn === seat);
  const canCall = () => allowed() && mode !== 'solo' && !game.match.ballInHand
    && onEight(game.match, id => game.frame[3 * id] !== 32767);
  const aim = new CueController(scene, {
    allowed,
    placing: () => allowed() && game.match.ballInHand,
    behindHeadString: () => game.match.behindHeadString,
    place: (x, z) => {
      if (mode === 'online') network.place(x, z);
      else if (local.place(game.match.turn, x, z)) apply(local.snapshot());
      else hud.message(game.match.behindHeadString ? 'Choose a clear spot behind the head string' : 'Choose a clear spot on the felt');
    },
    shoot: shot => {
      if (canCall() && calledPocket === undefined) {
        hud.showPockets(true);
        return;
      }
      if (canCall()) shot.calledPocket = calledPocket;
      if (mode === 'online') network.shot(shot);
      else if (local.shoot(game.match.turn, shot)) {
        calledPocket = undefined;
        audio.strike(shot.power);
        apply(local.snapshot());
      }
    },
    unlock: () => audio.unlock(),
  });
  element('call-pocket').addEventListener('click', () => {
    if (canCall()) hud.showPockets(element('pocket-picker').hidden);
  });
  element('pocket-picker').querySelectorAll<HTMLButtonElement>('[data-pocket]').forEach(button => {
    button.addEventListener('click', () => {
      if (!canCall()) return;
      calledPocket = Number(button.dataset.pocket);
      hud.showPockets(false);
      element('call-pocket').focus();
    });
  });
  element('next-rack').addEventListener('click', () => {
    if (mode === 'online') network.nextRack(game.match.rack);
    else if (local.startNextRack(game.match.rack)) {
      aim.reset();
      calledPocket = undefined;
      apply(local.snapshot());
    }
  });
  document.addEventListener('pointerdown', () => audio.unlock(), { once: true });
  bindTableControls(scene, scene.camera, audio, () => {
    if (mode !== 'online') { switchLocal(mode); lobby.close(); }
  });
  apply(game);

  const invited = new URLSearchParams(location.search).get('room');
  if (!network.restore(invited) && invited) {
    lobby.open(invited);
    if (/^[A-Z2-9]{6}$/i.test(invited)) {
      lobby.status('Joining your friend…');
      network.enter(invited.toUpperCase());
    } else lobby.status('Enter a valid six-character room code');
  }
  let previous = performance.now();
  function update(now: number) {
    const delta = Math.max(0, Math.min(.16, (now - previous) / 1000));
    previous = now;
    if (mode !== 'online' && local.physics.moving) {
      accumulator += delta;
      const steps = Math.floor(accumulator / step);
      accumulator -= steps * step;
      const previousTurn = game.match.turn;
      const ended = local.advance(steps);
      if (steps > 0) apply(local.snapshot(), true);
      audio.impacts(local.physics.impacts.splice(0));
      if (ended && previousTurn !== game.match.turn) aim.reset();
    } else accumulator = 0;
    const myTurn = mode !== 'online' || game.match.turn === seat;
    scene.aim = myTurn ? aim.aim : remoteAim;
    scene.showCue = !game.match.ballInHand && game.match.winner === null && game.match.rackWinner === null && !paused;
    scene.moving = game.moving;
    const calling = canCall();
    scene.calledPocket = game.moving ? game.calledPocket : calling ? calledPocket : undefined;
    scene.showKitchen = allowed() && game.match.ballInHand && game.match.behindHeadString;
    if (mode === 'online' && allowed() && !game.match.ballInHand) network.aim(scene.aim);
    aim.updatePlacement();
    scene.render(delta);
    hud.update(game, mode, seat, ready, paused, code, calling, scene.calledPocket);
    requestAnimationFrame(update);
  }
  requestAnimationFrame(update);
}

try { start(); } catch (error) {
  graphicsStatus('The 3D table could not start. Check that WebGL is available and reload.');
  console.error(error);
}
