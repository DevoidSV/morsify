/**
 * Morsify — Web Audio API CW Tone Generator & Synchronized Signal Scheduler.
 * Supports smooth click-free audio sidetone, Farnsworth spacing, and visual lamp callbacks.
 */

class MorseAudioEngine {
  constructor() {
    this.ctx = null;
    this.activeOsc = null;
    this.activeGain = null;
    this.playbackToken = 0;
    this.timers = new Set();
    this.frequency = 650; // Hz — classic pleasant CW pitch
    this.volume = 0.28;
    this.muted = false;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setFrequency(hz) {
    this.frequency = Math.max(300, Math.min(1000, hz));
  }

  /**
   * Set volume from 0..100% (mapped to comfortable Web Audio gain 0..0.55).
   */
  setVolume(percent) {
    const clamped = Math.max(0, Math.min(100, Number(percent) || 0));
    this.volume = (clamped / 100) * 0.55;
    if (this.activeGain && this.ctx && !this.muted) {
      const now = this.ctx.currentTime;
      this.activeGain.gain.cancelScheduledValues(now);
      this.activeGain.gain.setTargetAtTime(Math.max(0.0001, this.volume), now, 0.015);
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.muted) {
      this.stopLiveTone();
    }
  }

  /**
   * Standard PARIS timing: 1 dit (ms) = 1200 / WPM.
   */
  unitMs(wpm) {
    return Math.round(1200 / Math.max(5, Math.min(35, wpm)));
  }

  /**
   * Start a continuous manual tone (e.g., while holding down the telegraph key).
   */
  startLiveTone() {
    if (this.muted || this.volume <= 0.0005) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.stopLiveTone();

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(this.frequency, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(this.volume, now + 0.006);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);

    this.activeOsc = osc;
    this.activeGain = gain;
  }

  /**
   * Stop the manual telegraph tone smoothly (no pop/click).
   */
  stopLiveTone() {
    if (!this.activeOsc || !this.activeGain || !this.ctx) return;
    const osc = this.activeOsc;
    const gain = this.activeGain;
    this.activeOsc = null;
    this.activeGain = null;

    const now = this.ctx.currentTime;
    try {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
      gain.gain.linearRampToValueAtTime(0.0001, now + 0.008);
      osc.stop(now + 0.012);
    } catch {
      // Oscillator already stopped
    }
  }

  /**
   * Play a single crisp tone burst of given duration (ms).
   */
  playToneBurst(durationMs, forceSilent = false) {
    if (this.muted || forceSilent || this.volume <= 0.0005) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const durSec = Math.max(0.02, durationMs / 1000);
    const ramp = Math.min(0.006, durSec / 4);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(this.frequency, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(this.volume, now + ramp);
    gain.gain.setValueAtTime(this.volume, Math.max(now + ramp, now + durSec - ramp));
    gain.gain.linearRampToValueAtTime(0.0001, now + durSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durSec + 0.01);
  }

  /**
   * Subtle feedback chime for correct / incorrect answers.
   */
  playFeedback(type) {
    if (this.muted || this.volume <= 0.0005) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const chimeGain = Math.max(0.0002, this.volume * 0.42);
    osc.type = type === "ok" ? "triangle" : "sine";

    if (type === "ok") {
      osc.frequency.setValueAtTime(523.25, now); // C5
      osc.frequency.setValueAtTime(659.25, now + 0.06); // E5
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(chimeGain, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    } else {
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.linearRampToValueAtTime(165, now + 0.14);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(chimeGain * 1.08, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    }
  }

  /**
   * Cancel all scheduled playback and loops immediately.
   */
  stopAll() {
    this.playbackToken += 1;
    for (const id of this.timers) {
      clearTimeout(id);
    }
    this.timers.clear();
    this.stopLiveTone();
    this.stopStatic();
  }

  /**
   * Start subtle shortwave band-pass filtered radio static (QRM) while a transmission plays.
   */
  startStatic() {
    if (this.muted || this.volume <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.stopStatic();

    if (!this._staticBuffer) {
      const length = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < length; i++) {
        // Gentle white noise with occasional soft atmospheric crackle
        const crackle = Math.random() < 0.002 ? (Math.random() * 2 - 1) * 1.6 : 0;
        data[i] = (Math.random() * 2 - 1) * 0.45 + crackle;
      }
      this._staticBuffer = buf;
    }

    const src = ctx.createBufferSource();
    src.buffer = this._staticBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = Math.max(450, Math.min(1400, this.pitch * 1.35));
    filter.Q.value = 1.4;

    const gain = ctx.createGain();
    const level = Math.max(0.008, this.volume * 0.055);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(level, ctx.currentTime + 0.06);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();

    this._staticNode = src;
    this._staticGain = gain;
  }

  /**
   * Stop shortwave radio static cleanly.
   */
  stopStatic() {
    if (this._staticNode) {
      try {
        this._staticNode.stop();
        this._staticNode.disconnect();
      } catch {
        // Ignore already stopped
      }
      this._staticNode = null;
    }
    if (this._staticGain) {
      try {
        this._staticGain.disconnect();
      } catch {
        // Ignore
      }
      this._staticGain = null;
    }
  }

  /**
   * Internal cancellable sleep tied to a playback token.
   */
  _wait(ms, token) {
    return new Promise((resolve) => {
      if (token !== this.playbackToken) {
        resolve(false);
        return;
      }
      const id = setTimeout(() => {
        this.timers.delete(id);
        resolve(token === this.playbackToken);
      }, ms);
      this.timers.add(id);
    });
  }

  /**
   * Play a word, phrase, or single character in Morse code with synchronized visual callbacks.
   *
   * @param {string} text - Letters/digits/punctuation to play (spaces treated as word gaps)
   * @param {object} options
   *   - wpm: number (default 15 — effective spacing speed)
   *   - charWpm: number|null (optional faster character speed for Koch/Farnsworth Rhythm Mode)
   *   - farnsworthMultiplier: number (1 = standard 3-unit letter gap, 1.8 = wider beginner gap)
   *   - sound: boolean (default true)
   *   - staticNoise: boolean (default false — subtle shortwave QRM radio hiss)
   *   - loop: boolean (default false)
   *   - loopPauseUnits: number (default 11 — realistic KTANE long pause between word repeats)
   *   - onSignal: (isOn: boolean, symbol: '.'|'-'|null, meta) => void
   *   - onLetterStart: (char: string, index: number, code: string) => void
   *   - onLoopRestart: () => void
   *   - onComplete: () => void
   */
  async playSequence(text, options = {}) {
    this.stopAll();
    const token = this.playbackToken;

    const {
      wpm = 15,
      charWpm = null,
      farnsworthMultiplier = 1.4,
      sound = true,
      staticNoise = false,
      loop = false,
      loopPauseUnits = 11,
      timing = null,
      onSignal = () => {},
      onLetterStart = () => {},
      onLoopRestart = () => {},
      onComplete = () => {},
    } = options;

    const spacingUnit = this.unitMs(wpm);
    const charUnit = this.unitMs(charWpm ? Math.max(wpm, charWpm) : wpm);
    const ditMs = timing?.ditMs ?? charUnit;
    const dahMs = timing?.dahMs ?? charUnit * 3;
    const intraSymbolGap = timing?.intraSymbolGap ?? charUnit;
    const letterGap = timing?.letterGap ?? Math.round(spacingUnit * 3 * farnsworthMultiplier);
    const wordGap = timing?.wordGap ?? Math.round(spacingUnit * 7 * farnsworthMultiplier);
    const loopGap = timing?.loopGap ?? Math.round(spacingUnit * loopPauseUnits);

    const chars = text.toUpperCase().split("");

    if (staticNoise && sound) {
      this.startStatic();
    }

    do {
      if (token !== this.playbackToken) break;
      onLoopRestart();

      for (let i = 0; i < chars.length; i++) {
        if (token !== this.playbackToken) break;
        const ch = chars[i];
        if (ch === " ") {
          const ok = await this._wait(wordGap, token);
          if (!ok) return;
          continue;
        }

        const code = window.MorseData.MORSE_MAP[ch];
        if (!code) continue;

        onLetterStart(ch, i, code);

        for (let j = 0; j < code.length; j++) {
          if (token !== this.playbackToken) return;
          const sym = code[j];
          const dur = sym === "." ? ditMs : dahMs;

          onSignal(true, sym, { char: ch, charIndex: i, symIndex: j, code });
          this.playToneBurst(dur, !sound);

          const okOn = await this._wait(dur, token);
          onSignal(false, null, { char: ch, charIndex: i, symIndex: j, code });
          if (!okOn) return;

          if (j < code.length - 1) {
            const okIntra = await this._wait(intraSymbolGap, token);
            if (!okIntra) return;
          }
        }

        // Pause between letters
        if (i < chars.length - 1 && chars[i + 1] !== " ") {
          const okLetter = await this._wait(letterGap, token);
          if (!okLetter) return;
        }
      }

      if (loop && token === this.playbackToken) {
        const okLoop = await this._wait(loopGap, token);
        if (!okLoop) return;
      }
    } while (loop && token === this.playbackToken);

    if (token === this.playbackToken) {
      this.stopStatic();
      onSignal(false, null, {});
      onComplete();
    }
  }
}

window.morseAudio = new MorseAudioEngine();
