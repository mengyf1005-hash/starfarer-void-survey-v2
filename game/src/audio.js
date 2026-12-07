// All sound is synthesised with WebAudio — no audio files, no network request.
//
// The context is created lazily on the first user gesture (browsers block audio
// before one), and every call is safe before that: silence, never an error.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;

  function audioCtx() {
    if (ctx) return ctx;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  /** One short note: an oscillator that slides in pitch and fades out. */
  function playNote(freq, dur, type, vol, slideTo) {
    const ac = audioCtx();
    if (!ac) return;
    try {
      if (ac.state === 'suspended') void ac.resume();
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
      gain.gain.setValueAtTime(vol, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      osc.connect(gain).connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + dur);
    } catch {
      // Sound is garnish: a failure here must never break the game.
    }
  }

  /** Play notes in sequence, `gapMs` milliseconds apart. */
  function playSequence(notes, type, vol, gapMs) {
    notes.forEach((freq, i) => {
      setTimeout(() => playNote(freq, 0.22, type, vol), i * gapMs);
    });
  }

  /** Start or stop the soft engine hum. */
  function setHum(on) {
    const ac = audioCtx();
    if (!ac) return;
    try {
      if (on && !engineOsc) {
        engineOsc = ac.createOscillator();
        engineGain = ac.createGain();
        engineOsc.type = 'sawtooth';
        engineOsc.frequency.setValueAtTime(52, ac.currentTime);
        engineGain.gain.setValueAtTime(0.0, ac.currentTime);
        engineGain.gain.linearRampToValueAtTime(0.045, ac.currentTime + 0.15);
        engineOsc.connect(engineGain).connect(ac.destination);
        engineOsc.start();
      } else if (!on && engineOsc) {
        const osc = engineOsc;
        const gain = engineGain;
        engineOsc = null;
        engineGain = null;
        gain.gain.linearRampToValueAtTime(0.0, ac.currentTime + 0.12);
        setTimeout(() => {
          try {
            osc.stop();
          } catch {
            // Already stopped.
          }
        }, 160);
      }
    } catch {
      // Sound is garnish.
    }
  }

  return {
    /** Call on the first gesture so later sounds are allowed to play. */
    unlock() {
      audioCtx();
    },
    scan() {
      playSequence([520, 780, 1040], 'sine', 0.12, 110);
    },
    collect() {
      playSequence([660, 880, 1320], 'triangle', 0.13, 90);
    },
    hit() {
      playNote(160, 0.25, 'sawtooth', 0.16, 60);
    },
    alarm() {
      playNote(440, 0.16, 'square', 0.07);
      setTimeout(() => playNote(440, 0.16, 'square', 0.07), 200);
    },
    win() {
      playSequence([523, 659, 784, 1046], 'triangle', 0.13, 130);
    },
    lose() {
      playSequence([392, 330, 262, 196], 'sine', 0.11, 140);
    },
    /** A soft engine hum while thrusting; silent otherwise. */
    thrust(on) {
      setHum(on);
    },
  };
}
