/**
 * 100% Procedural Web Audio API acoustic engine for Smart Closet feedback:
 * - Soft electronic beep for remote & rotary dial detents
 * - Servo motor hum for automatic lid & seat movement
 * - Pressurized warm water stream for bidet nozzle
 * - Cyclone water vortex for auto flush
 * - Warm air blower hum for air dryer
 * - Foot kick IR chime
 */

class SmartClosetSoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private activeBidetNodes: { stop: () => void } | null = null;
  private activeDryerNodes: { stop: () => void } | null = null;

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) {
      this.stopBidetLoop();
      this.stopDryerLoop();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public playBeep(freq = 1180, duration = 0.065, gainLevel = 0.08) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainLevel, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playKnobClick() {
    this.playBeep(880, 0.04, 0.06);
  }

  public playFootSensorChime() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playBeep(987, 0.06, 0.065);
    window.setTimeout(() => this.playBeep(1318, 0.09, 0.065), 65);
  }

  public playServoMove(opening: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(opening ? 130 : 175, now);
    osc.frequency.linearRampToValueAtTime(opening ? 185 : 120, now + 0.55);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.08);
    gain.gain.linearRampToValueAtTime(0.03, now + 0.45);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.7);
  }

  public playFlushCycle() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const duration = 3.2;

    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.Q.setValueAtTime(1.1, now);
    bandpass.frequency.setValueAtTime(420, now);
    bandpass.frequency.exponentialRampToValueAtTime(1250, now + 0.85);
    bandpass.frequency.exponentialRampToValueAtTime(340, now + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.45);
    gain.gain.linearRampToValueAtTime(0.11, now + 1.9);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    noise.connect(bandpass);
    bandpass.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + duration);
  }

  public startBidetLoop(pressure: 1 | 2 | 3) {
    this.stopBidetLoop();
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const bufferSize = ctx.sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1500 + pressure * 450, now);
    filter.Q.setValueAtTime(1.8, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.032 + pressure * 0.012, now + 0.25);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(now);

    this.activeBidetNodes = {
      stop: () => {
        try {
          gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
          window.setTimeout(() => {
            try {
              source.stop();
              source.disconnect();
            } catch {
              // ignore already stopped
            }
          }, 250);
        } catch {
          // ignore
        }
      },
    };
  }

  public stopBidetLoop() {
    if (this.activeBidetNodes) {
      this.activeBidetNodes.stop();
      this.activeBidetNodes = null;
    }
  }

  public startDryerLoop() {
    this.stopDryerLoop();
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const bufferSize = ctx.sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(520, now);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.35);

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.015, now);

    noise.connect(lowpass);
    lowpass.connect(gain);
    osc.connect(oscGain);
    oscGain.connect(gain);
    gain.connect(ctx.destination);

    noise.start(now);
    osc.start(now);

    this.activeDryerNodes = {
      stop: () => {
        try {
          gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.1);
          window.setTimeout(() => {
            try {
              noise.stop();
              osc.stop();
              noise.disconnect();
              osc.disconnect();
            } catch {
              // ignore
            }
          }, 300);
        } catch {
          // ignore
        }
      },
    };
  }

  public stopDryerLoop() {
    if (this.activeDryerNodes) {
      this.activeDryerNodes.stop();
      this.activeDryerNodes = null;
    }
  }

  public speakFeedback(text: string) {
    if (!this.enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'id-ID';
      utter.rate = 1.05;
      utter.pitch = 1.0;
      utter.volume = 0.85;
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore if speech synthesis is blocked
    }
  }
}

export const soundEngine = new SmartClosetSoundEngine();
