// All sound is synthesised with WebAudio — no audio files, no network request.
// The context is created lazily on the first user gesture (browsers block audio
// before one), and every call is safe before that: silence, never an error.
export function createAudio() {
  let context = null;
  let hum = null;
  let humGain = null;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  /** One short note: an oscillator that slides in pitch and fades out. */
  function tone(freq, dur, type, vol, slideTo) {
    const ctx = ensure();
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended') void ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
      gain.gain.setValueAtTime(vol, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur);
    } catch {
      // Sound is garnish: a failure here must never break the game.
    }
  }

  /** Play notes in sequence, `gap` milliseconds apart. */
  function arpeggio(notes, type, vol, gap) {
    notes.forEach((freq, i) => {
      setTimeout(() => tone(freq, 0.22, type, vol), i * gap);
    });
  }

  return {
    /** Call on the first gesture so later sounds are allowed to play. */
    unlock() {
      ensure();
    },
    scan() {
      arpeggio([520, 780, 1040], 'sine', 0.12, 110);
    },
    collect() {
      arpeggio([660, 880, 1320], 'triangle', 0.13, 90);
    },
    hit() {
      tone(160, 0.25, 'sawtooth', 0.16, 60);
    },
    alarm() {
      tone(440, 0.16, 'square', 0.07);
      setTimeout(() => tone(440, 0.16, 'square', 0.07), 200);
    },
    win() {
      arpeggio([523, 659, 784, 1046], 'triangle', 0.13, 130);
    },
    lose() {
      arpeggio([392, 330, 262, 196], 'sine', 0.11, 140);
    },
    /** A soft engine hum while thrusting; silent otherwise. */
    thrust(on) {
      const ctx = ensure();
      if (!ctx) return;
      try {
        if (on && !hum) {
          hum = ctx.createOscillator();
          humGain = ctx.createGain();
          hum.type = 'sawtooth';
          hum.frequency.setValueAtTime(52, ctx.currentTime);
          humGain.gain.setValueAtTime(0.0, ctx.currentTime);
          humGain.gain.linearRampToValueAtTime(0.045, ctx.currentTime + 0.15);
          hum.connect(humGain).connect(ctx.destination);
          hum.start();
        } else if (!on && hum) {
          const h = hum;
          const g = humGain;
          hum = null;
          humGain = null;
          g.gain.linearRampToValueAtTime(0.0, ctx.currentTime + 0.12);
          setTimeout(() => {
            try {
              h.stop();
            } catch {
              // Already stopped.
            }
          }, 160);
        }
      } catch {
        // Sound is garnish.
      }
    },
  };
}
