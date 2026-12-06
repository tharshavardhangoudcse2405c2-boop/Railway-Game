import { LocoDriveType } from '../types/railway';

class RailwayAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private motorOsc1: OscillatorNode | null = null;
  private motorOsc2: OscillatorNode | null = null;
  private motorGain: GainNode | null = null;
  private hornOscA: OscillatorNode | null = null;
  private hornOscB: OscillatorNode | null = null;
  private hornGain: GainNode | null = null;
  private muted = false;
  private clackAccumulator = 0;
  private isHornPlaying = false;
  private vcdBeepCooldown = 0;

  public init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.42;
    this.masterGain.connect(this.ctx.destination);

    // Continuous Traction Motor / Diesel Prime Mover rig
    this.motorGain = this.ctx.createGain();
    this.motorGain.gain.value = 0;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    this.motorGain.connect(filter);
    filter.connect(this.masterGain);

    this.motorOsc1 = this.ctx.createOscillator();
    this.motorOsc1.type = 'sawtooth';
    this.motorOsc1.frequency.value = 55;
    this.motorOsc1.connect(this.motorGain);
    this.motorOsc1.start();

    this.motorOsc2 = this.ctx.createOscillator();
    this.motorOsc2.type = 'triangle';
    this.motorOsc2.frequency.value = 110;
    this.motorOsc2.connect(this.motorGain);
    this.motorOsc2.start();
  }

  public setMuted(mute: boolean) {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.42, this.ctx.currentTime, 0.05);
    }
  }

  public isMuted() {
    return this.muted;
  }

  public setHorn(active: boolean, driveType: LocoDriveType) {
    if (!this.ctx || !this.masterGain) {
      if (active) this.init();
      else return;
    }
    if (!this.ctx || !this.masterGain) return;

    if (active && !this.isHornPlaying) {
      this.isHornPlaying = true;
      const now = this.ctx.currentTime;
      this.hornGain = this.ctx.createGain();
      this.hornGain.gain.setValueAtTime(0.001, now);
      this.hornGain.gain.exponentialRampToValueAtTime(0.32, now + 0.06);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1250;
      this.hornGain.connect(lp);
      lp.connect(this.masterGain);

      // Authentic Indian Railways dual-tone chord (WAP-7 vs EMD/ALCO)
      const f1 = driveType === 'DIESEL' ? 233 : 277;
      const f2 = driveType === 'DIESEL' ? 311 : 349;

      this.hornOscA = this.ctx.createOscillator();
      this.hornOscA.type = 'sawtooth';
      this.hornOscA.frequency.setValueAtTime(f1, now);
      this.hornOscA.connect(this.hornGain);
      this.hornOscA.start(now);

      this.hornOscB = this.ctx.createOscillator();
      this.hornOscB.type = 'sawtooth';
      this.hornOscB.frequency.setValueAtTime(f2, now);
      this.hornOscB.connect(this.hornGain);
      this.hornOscB.start(now);
    } else if (!active && this.isHornPlaying) {
      this.isHornPlaying = false;
      const now = this.ctx.currentTime;
      if (this.hornGain) {
        this.hornGain.gain.setTargetAtTime(0.0001, now, 0.06);
      }
      const oscA = this.hornOscA;
      const oscB = this.hornOscB;
      setTimeout(() => {
        try {
          oscA?.stop();
          oscB?.stop();
          oscA?.disconnect();
          oscB?.disconnect();
        } catch {
          // ignore
        }
      }, 220);
      this.hornOscA = null;
      this.hornOscB = null;
    }
  }

  public playBrakeHiss(intensity = 0.6) {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const duration = 0.25 + intensity * 0.35;
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.4));
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2600;
    bp.Q.value = 1.1;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.14 * intensity;

    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.masterGain);
    src.start();
  }

  public playRadioSquelch() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1480, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.06);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playTrackJointClack() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const playThud = (offset: number, freq: number) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(38, now + offset + 0.045);
      g.gain.setValueAtTime(0.09, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.05);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.055);
    };
    playThud(0, 125);
    playThud(0.075, 110);
  }

  public updateFrame(
    dt: number,
    speedKmh: number,
    throttleNotch: number,
    driveType: LocoDriveType,
    energized: boolean,
    vcdWarning: boolean
  ) {
    if (!this.ctx || !this.motorGain || !this.motorOsc1 || !this.motorOsc2) return;
    const now = this.ctx.currentTime;

    if (!energized || this.muted) {
      this.motorGain.gain.setTargetAtTime(0, now, 0.1);
    } else {
      const absNotch = Math.abs(throttleNotch);
      const speedNorm = Math.min(speedKmh / 140, 1);
      if (driveType === 'DIESEL') {
        this.motorOsc1.type = 'sawtooth';
        this.motorOsc1.frequency.setTargetAtTime(28 + absNotch * 7.5, now, 0.12);
        this.motorOsc2.frequency.setTargetAtTime(56 + absNotch * 14, now, 0.12);
        this.motorGain.gain.setTargetAtTime(0.04 + absNotch * 0.009, now, 0.1);
      } else {
        // 3-phase IGBT GTO whine rises smoothly with speed & notch
        this.motorOsc1.type = 'sine';
        this.motorOsc1.frequency.setTargetAtTime(95 + speedNorm * 320 + absNotch * 12, now, 0.08);
        this.motorOsc2.frequency.setTargetAtTime(190 + speedNorm * 580, now, 0.08);
        this.motorGain.gain.setTargetAtTime(
          speedKmh > 1 || absNotch > 0 ? 0.02 + absNotch * 0.005 + speedNorm * 0.03 : 0.008,
          now,
          0.1
        );
      }
    }

    // Rail-joint clickety-clack every ~13 meters
    if (speedKmh > 4) {
      const metersPerSec = speedKmh / 3.6;
      this.clackAccumulator += metersPerSec * dt;
      if (this.clackAccumulator >= 13.0) {
        this.clackAccumulator %= 13.0;
        this.playTrackJointClack();
      }
    }

    // VCD Alert Beep
    if (vcdWarning && !this.muted) {
      this.vcdBeepCooldown -= dt;
      if (this.vcdBeepCooldown <= 0) {
        this.vcdBeepCooldown = 0.85;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(1850, now);
        g.gain.setValueAtTime(0.08, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.connect(g);
        g.connect(this.masterGain!);
        osc.start(now);
        osc.stop(now + 0.15);
      }
    } else {
      this.vcdBeepCooldown = 0;
    }
  }

  public playStationAnnouncement(
    trainNumber: string,
    trainName: string,
    stationName: string,
    platform: number | string = 1
  ) {
    if (this.muted) return;
    if (!this.ctx || !this.masterGain) {
      this.init();
    }
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      const notes = [523.25, 659.25, 783.99]; // C5 - E5 - G5 Indian Railways PA chime
      notes.forEach((freq, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.22);
        g.gain.setValueAtTime(0.001, now + idx * 0.22);
        g.gain.linearRampToValueAtTime(0.14, now + idx * 0.22 + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.22 + 0.35);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now + idx * 0.22);
        osc.stop(now + idx * 0.22 + 0.36);
      });
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const spacedDigits = trainNumber.split('').join(' ');
        const utter = new SpeechSynthesisUtterance(
          `May I have your attention please. Train number ${spacedDigits}, ${trainName}, is arriving at ${stationName}, platform number ${platform}.`
        );
        utter.rate = 0.96;
        utter.pitch = 1.02;
        utter.volume = 0.8;
        window.setTimeout(() => {
          try {
            window.speechSynthesis.speak(utter);
          } catch {
            // ignore
          }
        }, 720);
      } catch {
        // ignore speech synthesis restrictions
      }
    }
  }

  public speakRadio(text: string, enabled: boolean) {
    if (!enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 1.04;
      utter.pitch = 0.95;
      utter.volume = 0.75;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore speech synthesis errors on restricted browsers
    }
  }

  public dispose() {
    this.setHorn(false, 'ELECTRIC');
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const railwayAudio = new RailwayAudioEngine();
