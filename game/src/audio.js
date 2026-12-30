// Synthesized lodge sounds, all WebAudio, no audio files: the low rumble of
// granite on pebbled ice, the clack of a takeout, brush swishes while
// sweeping, and a small chime when an end is scored. Everything is created
// lazily on the first user gesture, as browsers require.

export function createSoundKit() {
  let ctx = null;
  let master = null;
  let slideGain = null;
  let slideFilter = null;
  let sweepGain = null;
  let muted = false;

  function noiseBuffer(seconds) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      // Pinkish noise: white noise through a one-pole lowpass sounds like ice.
      const white = Math.random() * 2 - 1;
      last = last * 0.72 + white * 0.28;
      data[i] = last * 2.4;
    }
    return buffer;
  }

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    ctx = new AudioCtor();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.85;
    master.connect(ctx.destination);

    // Continuous slide rumble, gain driven by stone speed each frame.
    const slideSource = ctx.createBufferSource();
    slideSource.buffer = noiseBuffer(2.5);
    slideSource.loop = true;
    slideFilter = ctx.createBiquadFilter();
    slideFilter.type = 'lowpass';
    slideFilter.frequency.value = 420;
    slideGain = ctx.createGain();
    slideGain.gain.value = 0;
    slideSource.connect(slideFilter).connect(slideGain).connect(master);
    slideSource.start();

    // Continuous brush swish, gain driven by sweeping intensity.
    const sweepSource = ctx.createBufferSource();
    sweepSource.buffer = noiseBuffer(1.7);
    sweepSource.loop = true;
    const sweepFilter = ctx.createBiquadFilter();
    sweepFilter.type = 'bandpass';
    sweepFilter.frequency.value = 2600;
    sweepFilter.Q.value = 0.8;
    sweepGain = ctx.createGain();
    sweepGain.gain.value = 0;
    sweepSource.connect(sweepFilter).connect(sweepGain).connect(master);
    sweepSource.start();
    return true;
  }

  function tone(freq, startOffset, duration, type, volume) {
    if (!ctx) return;
    const t = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + duration + 0.05);
  }

  return {
    unlock() {
      ensureContext();
    },
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.85;
    },
    // Called every frame while a stone slides: speed 0..650, sweep 0..1.
    setSlide(speed, sweep) {
      if (!ctx) return;
      const t = ctx.currentTime;
      const slideLevel = Math.min(0.32, (speed / 650) * 0.32);
      slideGain.gain.setTargetAtTime(speed > 6 ? slideLevel : 0, t, 0.08);
      slideFilter.frequency.setTargetAtTime(300 + speed * 1.1, t, 0.1);
      const brushPulse = 0.75 + 0.25 * Math.sin(t * 22); // brush strokes
      sweepGain.gain.setTargetAtTime(sweep * 0.16 * brushPulse, t, 0.05);
    },
    stopSlide() {
      if (!ctx) return;
      const t = ctx.currentTime;
      slideGain.gain.setTargetAtTime(0, t, 0.06);
      sweepGain.gain.setTargetAtTime(0, t, 0.06);
    },
    // Granite on granite: a short filtered crack plus a low thock.
    clack(strength) {
      if (!ensureContext()) return;
      const t = ctx.currentTime;
      const source = ctx.createBufferSource();
      source.buffer = noiseBuffer(0.12);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1900 + strength * 900;
      filter.Q.value = 2.2;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.12 + strength * 0.5, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      source.connect(filter).connect(gain).connect(master);
      source.start(t);
      tone(210 + strength * 90, 0, 0.12, 'sine', 0.1 + strength * 0.22);
    },
    release() {
      if (!ensureContext()) return;
      tone(520, 0, 0.09, 'triangle', 0.06);
    },
    click() {
      if (!ensureContext()) return;
      tone(840, 0, 0.05, 'triangle', 0.05);
    },
    // End scored: a warm two-note lodge bell; a win gets the full arpeggio.
    scoreChime(big) {
      if (!ensureContext()) return;
      tone(659, 0, 0.5, 'sine', 0.14);
      tone(880, 0.14, 0.65, 'sine', 0.14);
      if (big) {
        tone(1047, 0.3, 0.8, 'sine', 0.15);
        tone(1319, 0.48, 1.0, 'sine', 0.13);
      }
    },
    blankEnd() {
      if (!ensureContext()) return;
      tone(440, 0, 0.4, 'sine', 0.09);
      tone(392, 0.16, 0.55, 'sine', 0.09);
    },
  };
}
