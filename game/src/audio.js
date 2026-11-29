/* EMBER CLASH — audio.js
 * All sound is synthesised with WebAudio: no audio files, no network.
 * Each effect is a tiny oscillator/noise envelope. Audio starts only
 * after the first user gesture (browser autoplay policy). */
'use strict';

const Sfx = (() => {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch (e) { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freqFrom, freqTo, dur, type, vol, delay) {
    const ac = ensure();
    if (!ac || muted) return;
    const t0 = ac.currentTime + (delay || 0);
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freqFrom, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), t0 + dur);
    gain.gain.setValueAtTime(vol || 0.12, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, lowpass, delay) {
    const ac = ensure();
    if (!ac || muted) return;
    const t0 = ac.currentTime + (delay || 0);
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass || 1200;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(vol || 0.2, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start(t0);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    jab() { noise(0.07, 0.22, 2400); tone(220, 90, 0.08, 'square', 0.10); },
    kick() { noise(0.11, 0.28, 1600); tone(160, 55, 0.12, 'sawtooth', 0.14); },
    block() { tone(880, 660, 0.06, 'triangle', 0.12); noise(0.05, 0.10, 5000); },
    whiff() { noise(0.06, 0.07, 3000); },
    special() { tone(320, 980, 0.28, 'sawtooth', 0.10); noise(0.25, 0.12, 2000, 0.05); },
    jump() { tone(280, 520, 0.12, 'sine', 0.06); },
    land() { noise(0.05, 0.10, 800); },
    ko() {
      tone(90, 28, 0.7, 'sawtooth', 0.22);
      noise(0.5, 0.3, 900);
      tone(440, 440, 0.18, 'square', 0.08, 0.05);
      tone(660, 660, 0.22, 'square', 0.08, 0.22);
    },
    round() { tone(523, 523, 0.12, 'square', 0.10); tone(784, 784, 0.2, 'square', 0.10, 0.12); },
    fight() { tone(392, 392, 0.1, 'square', 0.12); tone(523, 523, 0.1, 'square', 0.12, 0.1); tone(784, 784, 0.28, 'square', 0.14, 0.2); },
  };
})();
