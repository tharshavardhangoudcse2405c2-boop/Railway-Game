import { LocoDriveType, LocomotiveSpec, StaffVoiceRole, WeatherMode } from '../types/railway';

type SoundProfile = NonNullable<LocomotiveSpec['soundProfile']>;

const ROLE_VOICE_PROFILES: Record<StaffVoiceRole, { pitch: number; rate: number }> = {
  STATION_MASTER: { pitch: 0.92, rate: 0.97 },
  CONTROL_ROOM: { pitch: 0.82, rate: 1.02 },
  ADJACENT_SM: { pitch: 0.98, rate: 0.96 },
  LOCO_PILOT: { pitch: 0.88, rate: 1.0 },
  ASSISTANT_LOCO_PILOT: { pitch: 1.06, rate: 1.03 },
  GUARD: { pitch: 1.03, rate: 0.99 },
  MAINTENANCE: { pitch: 0.84, rate: 0.94 },
  AI_SYSTEM: { pitch: 0.94, rate: 1.0 },
};

class RailwayAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private motorOsc1: OscillatorNode | null = null;
  private motorOsc2: OscillatorNode | null = null;
  private motorGain: GainNode | null = null;
  private weatherNoiseGain: GainNode | null = null;
  private weatherNoiseFilter: BiquadFilterNode | null = null;
  private hornOscA: OscillatorNode | null = null;
  private hornOscB: OscillatorNode | null = null;
  private hornGain: GainNode | null = null;
  private muted = false;
  private clackAccumulator = 0;
  private isHornPlaying = false;
  private vcdBeepCooldown = 0;
  private crossingBellCooldown = 0;
  private subtitleListener: ((text: string | null) => void) | null = null;
  private subtitleTimeout: number | null = null;

  public init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.42;
    this.masterGain.connect(this.ctx.destination);

    // Subtle background oscillator nodes kept available for ambient horn / station soundscapes
    this.motorGain = this.ctx.createGain();
    this.motorGain.gain.value = 0;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 460;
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

    // Continuous looping filtered white-noise generator for Rain & Station Breeze
    const bufLen = this.ctx.sampleRate * 2;
    const noiseBuf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.loop = true;

    this.weatherNoiseFilter = this.ctx.createBiquadFilter();
    this.weatherNoiseFilter.type = 'bandpass';
    this.weatherNoiseFilter.frequency.value = 900;
    this.weatherNoiseFilter.Q.value = 0.7;

    this.weatherNoiseGain = this.ctx.createGain();
    this.weatherNoiseGain.gain.value = 0;

    noiseSrc.connect(this.weatherNoiseFilter);
    this.weatherNoiseFilter.connect(this.weatherNoiseGain);
    this.weatherNoiseGain.connect(this.masterGain);
    noiseSrc.start();
  }

  public setSubtitleListener(cb: ((text: string | null) => void) | null) {
    this.subtitleListener = cb;
  }

  public setMuted(mute: boolean) {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.42, this.ctx.currentTime, 0.05);
    }
    if (mute && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  public isMuted() {
    return this.muted;
  }

  public updateStationAmbience(weather: WeatherMode) {
    if (!this.ctx || !this.weatherNoiseGain || !this.weatherNoiseFilter) return;
    const now = this.ctx.currentTime;
    if (this.muted) {
      this.weatherNoiseGain.gain.setTargetAtTime(0, now, 0.15);
      return;
    }
    const rainGain =
      weather === 'THUNDERSTORM'
        ? 0.085
        : weather === 'MONSOON'
        ? 0.065
        : weather === 'LIGHT_RAIN'
        ? 0.032
        : 0.004;
    this.weatherNoiseFilter.frequency.setTargetAtTime(
      rainGain > 0.01 ? 1350 : 520,
      now,
      0.2
    );
    this.weatherNoiseGain.gain.setTargetAtTime(rainGain, now, 0.2);
  }

  public playRelayClick() {
    if (this.muted) return;
    if (!this.ctx || !this.masterGain) this.init();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.035);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  public playTrainHornOnce(isVandeBharat = false, isDiesel = false) {
    if (this.muted) return;
    if (!this.ctx || !this.masterGain) this.init();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.08);
    gain.gain.setValueAtTime(0.14, now + 0.55);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1150;
    gain.connect(lp);
    lp.connect(this.masterGain);

    const f1 = isVandeBharat ? 311 : isDiesel ? 220 : 277;
    const f2 = isVandeBharat ? 392 : isDiesel ? 293 : 349;

    [f1, f2].forEach((freq) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.connect(gain);
      osc.start(now);
      osc.stop(now + 0.88);
    });
  }

  public setHorn(active: boolean, driveType: LocoDriveType, locoId?: string) {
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
      this.hornGain.gain.exponentialRampToValueAtTime(0.28, now + 0.06);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1280;
      this.hornGain.connect(lp);
      lp.connect(this.masterGain);

      const isVandeBharat = locoId === 'VB-TRAIN18';
      const isAlco = locoId === 'WDM-2' || locoId === 'WDM-3A';
      const f1 = isVandeBharat ? 311 : isAlco ? 220 : driveType === 'DIESEL' ? 246 : 277;
      const f2 = isVandeBharat ? 392 : isAlco ? 293 : driveType === 'DIESEL' ? 329 : 349;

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

  public playRadioSquelch(withStatic = true) {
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

    if (withStatic) {
      const length = Math.floor(this.ctx.sampleRate * 0.12);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * 0.45;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1900;
      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.06, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      src.connect(bp);
      bp.connect(sg);
      sg.connect(this.masterGain);
      src.start(now);
    }
  }

  public playCrossingBell() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [0, 0.28].forEach((offset) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1320, now + offset);
      g.gain.setValueAtTime(0.11, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.22);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.24);
    });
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
    vcdWarning: boolean,
    soundProfile?: SoundProfile,
    weather: WeatherMode = 'CLEAR',
    nearLevelCrossing = false
  ) {
    if (!this.ctx || !this.motorGain || !this.motorOsc1 || !this.motorOsc2) return;
    const now = this.ctx.currentTime;
    const profile: SoundProfile =
      soundProfile ||
      (driveType === 'DIESEL'
        ? 'EMD_DIESEL'
        : driveType === 'EMU'
        ? 'EMU_3PHASE'
        : 'IGBT_3PHASE');

    if (!energized || this.muted) {
      this.motorGain.gain.setTargetAtTime(0, now, 0.1);
    } else {
      const absNotch = Math.abs(throttleNotch);
      const speedNorm = Math.min(speedKmh / 150, 1);

      if (profile === 'ALCO_DIESEL') {
        this.motorOsc1.type = 'sawtooth';
        this.motorOsc1.frequency.setTargetAtTime(24 + absNotch * 6.5, now, 0.14);
        this.motorOsc2.frequency.setTargetAtTime(48 + absNotch * 13, now, 0.14);
        this.motorGain.gain.setTargetAtTime(0.045 + absNotch * 0.01, now, 0.1);
      } else if (profile === 'EMD_DIESEL' || profile === 'GE_DIESEL' || profile === 'DEMU_DIESEL') {
        this.motorOsc1.type = 'sawtooth';
        this.motorOsc1.frequency.setTargetAtTime(34 + absNotch * 8.2, now, 0.1);
        this.motorOsc2.frequency.setTargetAtTime(68 + speedNorm * 140 + absNotch * 14, now, 0.1);
        this.motorGain.gain.setTargetAtTime(0.038 + absNotch * 0.0085, now, 0.1);
      } else if (profile === 'TAP_CHANGER') {
        this.motorOsc1.type = 'triangle';
        this.motorOsc1.frequency.setTargetAtTime(75 + absNotch * 16 + speedNorm * 160, now, 0.1);
        this.motorOsc2.frequency.setTargetAtTime(150 + speedNorm * 240, now, 0.1);
        this.motorGain.gain.setTargetAtTime(0.028 + absNotch * 0.007, now, 0.1);
      } else {
        this.motorOsc1.type = 'sine';
        this.motorOsc1.frequency.setTargetAtTime(95 + speedNorm * 340 + absNotch * 12, now, 0.08);
        this.motorOsc2.frequency.setTargetAtTime(190 + speedNorm * 620, now, 0.08);
        this.motorGain.gain.setTargetAtTime(
          speedKmh > 1 || absNotch > 0 ? 0.02 + absNotch * 0.005 + speedNorm * 0.03 : 0.008,
          now,
          0.1
        );
      }
    }

    if (this.weatherNoiseGain && this.weatherNoiseFilter) {
      if (this.muted) {
        this.weatherNoiseGain.gain.setTargetAtTime(0, now, 0.12);
      } else {
        const rainGain =
          weather === 'THUNDERSTORM'
            ? 0.095
            : weather === 'MONSOON'
            ? 0.075
            : weather === 'LIGHT_RAIN'
            ? 0.04
            : 0;
        const windGain = Math.min(0.05, (speedKmh / 160) * 0.045);
        this.weatherNoiseFilter.frequency.setTargetAtTime(
          rainGain > 0 ? 1450 : 620 + speedKmh * 3.5,
          now,
          0.15
        );
        this.weatherNoiseGain.gain.setTargetAtTime(rainGain + windGain, now, 0.15);
      }
    }

    if (nearLevelCrossing && !this.muted) {
      this.crossingBellCooldown -= dt;
      if (this.crossingBellCooldown <= 0) {
        this.crossingBellCooldown = 0.8;
        this.playCrossingBell();
      }
    } else {
      this.crossingBellCooldown = 0;
    }

    if (speedKmh > 4) {
      const metersPerSec = speedKmh / 3.6;
      this.clackAccumulator += metersPerSec * dt;
      if (this.clackAccumulator >= 13.0) {
        this.clackAccumulator %= 13.0;
        this.playTrackJointClack();
      }
    }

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
    platform: number | string = 1,
    kind: 'ARRIVAL' | 'DEPARTURE' = 'ARRIVAL'
  ) {
    if (this.muted) return;
    if (!this.ctx || !this.masterGain) {
      this.init();
    }
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      const notes = [523.25, 659.25, 783.99];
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

    const cleanPf = String(platform).replace(/^PF-/, '');
    const spacedDigits = trainNumber.split('').join(' ');
    const text =
      kind === 'DEPARTURE'
        ? `Attention passengers. Train number ${spacedDigits}, ${trainName}, is departing from ${stationName}, platform number ${cleanPf}.`
        : `May I have your attention please. Train number ${spacedDigits}, ${trainName}, is arriving at ${stationName}, platform number ${cleanPf}.`;
    this.emitSubtitle(`PA Announcement: ${text}`, 6500);

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        const voices = window.speechSynthesis.getVoices();
        const inVoice = voices.find((v) => v.lang.toLowerCase().includes('en-in'));
        if (inVoice) utter.voice = inVoice;
        utter.lang = 'en-IN';
        utter.rate = 0.94;
        utter.pitch = 1.04;
        utter.volume = 0.82;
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

  private emitSubtitle(text: string, durationMs = 5200) {
    if (this.subtitleTimeout) {
      window.clearTimeout(this.subtitleTimeout);
    }
    this.subtitleListener?.(text);
    this.subtitleTimeout = window.setTimeout(() => {
      this.subtitleListener?.(null);
    }, durationMs);
  }

  public speakRadio(
    text: string,
    enabled: boolean,
    role: StaffVoiceRole = 'AI_SYSTEM',
    senderLabel?: string,
    voiceSeed = 0
  ) {
    if (senderLabel) {
      this.emitSubtitle(`${senderLabel}: ${text}`, 5800);
    }
    if (!enabled || this.muted || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      const voices = window.speechSynthesis.getVoices();
      const indianVoices = voices.filter((v) => v.lang.toLowerCase().includes('en-in'));
      const engVoices =
        indianVoices.length > 0 ? indianVoices : voices.filter((v) => v.lang.startsWith('en'));

      const roleOrder: StaffVoiceRole[] = [
        'STATION_MASTER',
        'CONTROL_ROOM',
        'LOCO_PILOT',
        'ASSISTANT_LOCO_PILOT',
        'GUARD',
        'ADJACENT_SM',
        'MAINTENANCE',
        'AI_SYSTEM',
      ];
      const roleOffset = Math.max(0, roleOrder.indexOf(role));

      if (engVoices.length > 0) {
        const idx = (roleOffset + Math.abs(voiceSeed)) % engVoices.length;
        utter.voice = engVoices[idx];
      }

      const profile = ROLE_VOICE_PROFILES[role] || ROLE_VOICE_PROFILES.AI_SYSTEM;
      // Deterministic per-train pitch/rate offset so each train sounds distinct & consistent
      const seedDelta = ((Math.abs(voiceSeed) % 7) - 3) * 0.038;
      utter.lang = 'en-IN';
      utter.rate = Math.max(0.88, Math.min(1.12, profile.rate + (voiceSeed % 3 - 1) * 0.025));
      utter.pitch = Math.max(0.76, Math.min(1.22, profile.pitch + seedDelta));
      utter.volume = 0.8;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore speech synthesis errors on restricted browsers
    }
  }

  public dispose() {
    this.setHorn(false, 'ELECTRIC');
    if (this.subtitleTimeout) {
      window.clearTimeout(this.subtitleTimeout);
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const railwayAudio = new RailwayAudioEngine();
