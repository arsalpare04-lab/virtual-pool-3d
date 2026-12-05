import type { CameraController, View } from '../graphics/CameraController.js';
import type { Guide, SceneManager } from '../graphics/SceneManager.js';
import type { SoundEngine } from '../audio/SoundEngine.js';
import { element } from './HUD.js';

export function bindTableControls(scene: SceneManager, camera: CameraController, audio: SoundEngine, reset: () => void) {
  element<HTMLSelectElement>('camera').addEventListener('change', event => {
    camera.view = (event.target as HTMLSelectElement).value as View;
  });
  element('sound').addEventListener('click', () => {
    audio.muted = !audio.muted;
    const button = element('sound');
    button.setAttribute('aria-pressed', String(audio.muted));
    button.setAttribute('aria-label', audio.muted ? 'Unmute sound' : 'Mute sound');
    if (!audio.muted) audio.unlock();
  });
  const guides: Guide[] = ['Long', 'Short', 'Off'];
  element('guide').addEventListener('click', () => {
    scene.guide = guides[(guides.indexOf(scene.guide) + 1) % guides.length];
    element('guide-label').textContent = scene.guide;
  });
  let green = false;
  element('felt').addEventListener('click', () => {
    green = !green;
    scene.table.setFelt(green);
    element('felt-label').textContent = green ? 'Tournament green' : 'Tournament blue';
    element('felt').classList.toggle('green', green);
  });
  element('reset').addEventListener('click', reset);
}
