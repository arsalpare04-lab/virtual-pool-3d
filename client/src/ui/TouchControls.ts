import { Capacitor } from '@capacitor/core';
import type { CameraController, View } from '../graphics/CameraController.js';
import type { Guide, SceneManager } from '../graphics/SceneManager.js';
import type { SoundEngine } from '../audio/SoundEngine.js';
import { element } from './HUD.js';

export function bindTableControls(scene: SceneManager, camera: CameraController, audio: SoundEngine, reset: () => void) {
  const select = element<HTMLSelectElement>('camera');
  const toggle = element('camera-toggle');
  let lastView: View = 'pov';
  function view(next: View) {
    const overhead = next === 'overhead' || next === 'overhead2d';
    if (!overhead) lastView = next;
    camera.view = next;
    select.value = next;
    toggle.setAttribute('aria-pressed', String(overhead));
    toggle.setAttribute('aria-label', overhead ? 'Return to cue camera' : 'Overhead camera');
    toggle.title = overhead ? 'Return to cue camera' : 'Overhead camera';
  }
  select.addEventListener('change', () => view(select.value as View));
  toggle.addEventListener('click', () => view(toggle.getAttribute('aria-pressed') === 'true' ? lastView : 'overhead2d'));
  element('sound').addEventListener('click', () => {
    audio.muted = !audio.muted;
    element('sound').setAttribute('aria-pressed', String(audio.muted));
    element('sound-label').textContent = audio.muted ? 'Off' : 'On';
    if (!audio.muted) audio.unlock();
  });
  const guides: Guide[] = ['Long', 'Short', 'Off'];
  element('guide').addEventListener('click', () => {
    scene.guide = guides[(guides.indexOf(scene.guide) + 1) % guides.length];
    element('guide-label').textContent = scene.guide;
  });
  let green = true;
  element('felt').addEventListener('click', () => {
    green = !green;
    scene.table.setFelt(green);
    element('felt-label').textContent = green ? 'Green' : 'Blue';
  });
  element('reset').addEventListener('click', reset);

  const fullscreen = element('fullscreen');
  fullscreen.hidden = Capacitor.isNativePlatform() || !document.fullscreenEnabled;
  fullscreen.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) { await document.exitFullscreen(); return; }
      await document.documentElement.requestFullscreen();
      const orientation = screen.orientation as ScreenOrientation & { lock?: (mode: 'landscape') => Promise<void> };
      await orientation.lock?.('landscape');
    } catch {
      // Browsers may restrict fullscreen or orientation locking to installed apps.
    }
  });
  const rotate = matchMedia('(orientation: portrait) and (pointer: coarse)');
  const orientationHint = () => { element('rotate-hint').hidden = !rotate.matches || Capacitor.isNativePlatform(); };
  rotate.addEventListener('change', orientationHint);
  orientationHint();
}
