// Synthesised sound: no audio files. Engine hum follows speed, skids are
// filtered noise, and the countdown, lap chime and finish fanfare are short
// oscillator phrases. Everything starts on the first user gesture.
export function makeAudio() {
  const api = {
    ctx: null, master: null, engineOsc: null, engineOsc2: null, engineGain: null,
    skidSrc: null, skidGain: null, muted: false,
    ensure() {
      if (api.ctx) {
        if (api.ctx.state === 'suspended') api.ctx.resume();
        return;
      }
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      api.ctx = ctx;
      api.master = ctx.createGain();
      api.master.gain.value = 0.5;
      api.master.connect(ctx.destination);
      // Engine: two detuned saws through a lowpass.
      api.engineGain = ctx.createGain(); api.engineGain.gain.value = 0;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
      api.engineOsc = ctx.createOscillator(); api.engineOsc.type = 'sawtooth'; api.engineOsc.frequency.value = 70;
      api.engineOsc2 = ctx.createOscillator(); api.engineOsc2.type = 'square'; api.engineOsc2.frequency.value = 35;
      const g2 = ctx.createGain(); g2.gain.value = 0.4;
      api.engineOsc.connect(lp); api.engineOsc2.connect(g2); g2.connect(lp);
      lp.connect(api.engineGain); api.engineGain.connect(api.master);
      api.engineOsc.start(); api.engineOsc2.start();
      // Skid: looped noise through a bandpass.
      const len = ctx.sampleRate * 1;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      api.skidSrc = ctx.createBufferSource(); api.skidSrc.buffer = buf; api.skidSrc.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = 0.8;
      api.skidGain = ctx.createGain(); api.skidGain.gain.value = 0;
      api.skidSrc.connect(bp); bp.connect(api.skidGain); api.skidGain.connect(api.master);
      api.skidSrc.start();
    },
    setMuted(m) {
      api.muted = m;
      if (api.master) api.master.gain.value = m ? 0 : 0.5;
    },
    engine(speed, racing) {
      if (!api.ctx) return;
      const t = api.ctx.currentTime;
      const f = 55 + Math.abs(speed) * 0.42;
      api.engineOsc.frequency.setTargetAtTime(f, t, 0.06);
      api.engineOsc2.frequency.setTargetAtTime(f * 0.5, t, 0.06);
      api.engineGain.gain.setTargetAtTime(racing ? 0.10 + Math.min(0.10, Math.abs(speed) / 5000) : 0, t, 0.1);
    },
    skid(amount) {
      if (!api.ctx) return;
      api.skidGain.gain.setTargetAtTime(Math.min(0.22, amount * 0.25), api.ctx.currentTime, 0.05);
    },
    beep(freq, dur = 0.12, type = 'sine', vol = 0.25, when = 0) {
      if (!api.ctx) return;
      const t = api.ctx.currentTime + when;
      const o = api.ctx.createOscillator(), g = api.ctx.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(api.master);
      o.start(t); o.stop(t + dur + 0.02);
    },
    count(final) { api.beep(final ? 880 : 440, final ? 0.35 : 0.14, 'square', 0.2); },
    lap() { api.beep(660, 0.1, 'sine', 0.25); api.beep(990, 0.16, 'sine', 0.25, 0.1); },
    finish() {
      [523, 659, 784, 1047].forEach((f, i) => api.beep(f, 0.22, 'triangle', 0.28, i * 0.13));
    },
    click() { api.beep(700, 0.05, 'sine', 0.15); },
  };
  return api;
}
