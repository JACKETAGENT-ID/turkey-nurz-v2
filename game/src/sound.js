// Tiny WebAudio sound effects, synthesized on the spot — no audio files, no
// network. The audio context is created lazily on the first user gesture so the
// game stays silent (and error-free) until the player interacts.
export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx === null) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (AudioContext) this.ctx = new AudioContext();
      } catch (error) {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  tone(freq, seconds, type, volume, delay = 0) {
    if (this.muted || !this.ctx) return;
    try {
      const start = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + seconds + 0.02);
    } catch (error) {
      // Sound is garnish: never let it break the game.
    }
  }

  keyPickup() {
    this.tone(880, 0.12, 'sine', 0.12);
    this.tone(1318, 0.18, 'sine', 0.1, 0.08);
  }

  piePickup() {
    this.tone(523, 0.12, 'triangle', 0.14);
    this.tone(659, 0.12, 'triangle', 0.14, 0.1);
    this.tone(784, 0.22, 'triangle', 0.14, 0.2);
  }

  alarm() {
    this.tone(220, 0.16, 'square', 0.08);
    this.tone(311, 0.16, 'square', 0.08, 0.14);
  }

  caught() {
    this.tone(196, 0.25, 'sawtooth', 0.12);
    this.tone(147, 0.4, 'sawtooth', 0.12, 0.2);
  }

  roomClear() {
    this.tone(523, 0.12, 'triangle', 0.12);
    this.tone(784, 0.2, 'triangle', 0.12, 0.1);
  }

  win() {
    [523, 659, 784, 1046].forEach((freq, i) => this.tone(freq, 0.22, 'triangle', 0.13, i * 0.12));
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }
}
