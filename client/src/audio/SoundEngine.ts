import type { Impact } from '../../../shared/physics/BilliardPhysics.js';

type Sound = Impact['kind'] | 'strike';
const voices = {
  strike: { frequency: 970, duration: .069, snap: .55 },
  ball: { frequency: 2050, duration: .055, snap: .31 },
  rail: { frequency: 176, duration: .092, snap: .28 },
  pocket: { frequency: 112, duration: .19, snap: .36 },
} satisfies Record<Sound, { frequency: number; duration: number; snap: number }>;

export class SoundEngine {
  private context?: AudioContext;
  private noise?: AudioBuffer;
  muted = false;

  unlock() {
    if (this.muted) return;
    this.context ??= new AudioContext();
    if (this.context.state !== 'running') void this.context.resume().catch(() => {});
  }

  strike(power: number) {
    this.play('strike', power * 4);
  }

  impacts(events: Impact[]) {
    for (const event of events.slice(0, 10)) this.play(event.kind, event.speed);
  }

  private play(kind: Sound, speed: number) {
    const audio = this.context;
    if (!audio || audio.state !== 'running' || this.muted) return;
    const voice = voices[kind];
    const strength = Math.min(1, Math.max(.012, speed / 4));
    const frequency = voice.frequency * (.93 + strength * .12);
    const volume = Math.min(.24, .22 * Math.sqrt(strength));
    const now = audio.currentTime;
    const tone = audio.createOscillator();
    const gain = audio.createGain();
    tone.type = kind === 'ball' ? 'triangle' : 'sine';
    tone.frequency.setValueAtTime(frequency, now);
    tone.frequency.exponentialRampToValueAtTime(frequency * .52, now + voice.duration);
    gain.gain.setValueAtTime(volume * (1 - voice.snap), now);
    gain.gain.exponentialRampToValueAtTime(.001, now + voice.duration);
    tone.connect(gain).connect(audio.destination);
    tone.start(now);
    tone.stop(now + voice.duration);

    this.noise ??= this.makeNoise(audio);
    const texture = audio.createBufferSource();
    texture.buffer = this.noise;
    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = kind === 'rail' || kind === 'pocket' ? 330 : 1470;
    const envelope = audio.createGain();
    const tail = kind === 'pocket' ? .084 : .028;
    envelope.gain.setValueAtTime(volume * voice.snap, now);
    envelope.gain.exponentialRampToValueAtTime(.001, now + tail);
    texture.connect(filter).connect(envelope).connect(audio.destination);
    texture.start(now);
    texture.stop(now + tail);
  }

  private makeNoise(audio: AudioContext) {
    const sample = audio.createBuffer(1, Math.ceil(audio.sampleRate * .1), audio.sampleRate);
    const data = sample.getChannelData(0);
    let seed = 863;
    for (let i = 0; i < data.length; i++) {
      seed = (1664525 * seed + 1013904223) >>> 0;
      data[i] = seed / 2147483648 - 1;
    }
    return sample;
  }
}
