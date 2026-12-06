// Small synthesized sounds — no audio files, so the game stays self-contained: a scan sweep,
// a chime when a find lands, a dull thud for a hull strike, and a soft engine hum while the
// ship burns. The context opens on the first key or click, as browsers require, and every
// failure is silent: sound is polish, never a dependency.

export function createAudio() {
  let ctx = null;
  let hum = null;

  function open() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freqFrom, freqTo, seconds, type, gainPeak, when = 0) {
    const ac = open();
    if (!ac) return;
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), t0 + seconds);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  }

  return {
    unlock() {
      open();
    },
    /** The rising sweep of a long-range scan going out. */
    scan() {
      tone(280, 1180, 0.42, 'sine', 0.12);
    },
    /** Three bright notes: something worth logging was found. */
    find() {
      tone(660, 660, 0.12, 'triangle', 0.14);
      tone(880, 880, 0.14, 'triangle', 0.14, 0.1);
      tone(1320, 1320, 0.22, 'triangle', 0.12, 0.2);
    },
    /** A low, short thud for rock on hull. */
    hit() {
      tone(120, 45, 0.28, 'square', 0.16);
    },
    /** Two falling notes when the expedition ends badly. */
    over() {
      tone(392, 392, 0.25, 'sine', 0.12);
      tone(262, 196, 0.5, 'sine', 0.12, 0.22);
    },
    /** Keep the engine hum matched to whether the ship is burning. */
    setThrust(on) {
      const ac = open();
      if (!ac) return;
      if (on && !hum) {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = 52;
        gain.gain.value = 0.018;
        osc.connect(gain).connect(ac.destination);
        osc.start();
        hum = { osc, gain };
      } else if (!on && hum) {
        try {
          hum.osc.stop();
        } catch {
          // Already stopped.
        }
        hum = null;
      }
    },
  };
}
