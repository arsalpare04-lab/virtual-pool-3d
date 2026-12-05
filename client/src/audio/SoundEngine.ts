import type { Impact } from '../../../shared/physics/BilliardPhysics.js';

export class SoundEngine {
  private context?: AudioContext;
  muted = false;

  unlock() {
    if (this.muted) return;
    this.context ??= new AudioContext();
    if (this.context.state !== 'running') void this.context.resume().catch(() => {});
  }

  strike(speed: number) {
    this.play('strike', speed * 4);
  }

  impacts(events: Impact[]) {
    for (const event of events.slice(0, 10)) this.play(event.kind, event.speed);
  }

  private play(kind: Impact['kind'] | 'strike', speed: number) {
    const audio = this.context;
    if (!audio || audio.state !== 'running' || this.muted) return;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const now = audio.currentTime;
    const frequency = { ball: 1750, rail: 170, pocket: 112, strike: 690 }[kind];
    const duration = kind === 'pocket' ? .23 : .075;
    oscillator.type = kind === 'ball' ? 'triangle' : 'sine';
    oscillator.frequency.setValueAtTime(frequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(frequency * .45, now + duration);
    gain.gain.setValueAtTime(Math.max(.003, Math.min(.25, speed * .12)), now);
    gain.gain.exponentialRampToValueAtTime(.001, now + duration);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(now);
    oscillator.stop(now + duration);
  }
}
