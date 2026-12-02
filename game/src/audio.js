// Synthesised sound effects: no audio files, just small WebAudio voices made on the spot — a
// zap for a bolt, a thud-and-crackle for a burst mite, a low buzz when the wisp is hurt, a
// chime for a pickup. The context opens on the first user gesture (a click or key), as
// browsers require; until then every call is silent.

export function createAudio() {
  let context = null;
  let master = null;

  function ensure() {
    if (context !== null) {
      if (context.state === 'suspended') context.resume();
      return true;
    }
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (Ctor === undefined) return false;
    context = new Ctor();
    master = context.createGain();
    master.gain.value = 0.35;
    master.connect(context.destination);
    return true;
  }

  function tone({ freq, end = null, seconds = 0.12, type = 'square', gain = 0.5, delay = 0 }) {
    if (context === null) return;
    const start = context.currentTime + delay;
    const osc = context.createOscillator();
    const amp = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (end !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(30, end), start + seconds);
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(amp).connect(master);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  function noise({ seconds = 0.18, gain = 0.5, delay = 0, low = 400, high = 2400 }) {
    if (context === null) return;
    const start = context.currentTime + delay;
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(high, start);
    filter.frequency.exponentialRampToValueAtTime(low, start + seconds);
    const amp = context.createGain();
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    source.connect(filter).connect(amp).connect(master);
    source.start(start);
  }

  return {
    /** Open the context from a user gesture; safe to call on every click and key. */
    unlock: ensure,
    shoot() {
      tone({ freq: 880, end: 320, seconds: 0.07, type: 'square', gain: 0.12 });
    },
    burst() {
      noise({ seconds: 0.16, gain: 0.4 });
      tone({ freq: 220, end: 60, seconds: 0.14, type: 'triangle', gain: 0.3 });
    },
    hurt() {
      tone({ freq: 160, end: 55, seconds: 0.3, type: 'sawtooth', gain: 0.5 });
      noise({ seconds: 0.25, gain: 0.3, low: 200, high: 900 });
    },
    pickup() {
      tone({ freq: 660, seconds: 0.09, type: 'sine', gain: 0.35 });
      tone({ freq: 990, seconds: 0.14, type: 'sine', gain: 0.35, delay: 0.07 });
    },
    waveStart() {
      tone({ freq: 392, seconds: 0.1, type: 'triangle', gain: 0.35 });
      tone({ freq: 523, seconds: 0.1, type: 'triangle', gain: 0.35, delay: 0.09 });
      tone({ freq: 784, seconds: 0.18, type: 'triangle', gain: 0.35, delay: 0.18 });
    },
    gameOver() {
      tone({ freq: 523, end: 494, seconds: 0.22, type: 'triangle', gain: 0.4 });
      tone({ freq: 392, seconds: 0.22, type: 'triangle', gain: 0.4, delay: 0.2 });
      tone({ freq: 330, seconds: 0.4, type: 'triangle', gain: 0.4, delay: 0.4 });
    },
  };
}
