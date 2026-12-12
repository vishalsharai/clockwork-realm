// Sound: the original title music when public/audio/theme.m4a is present (extracted locally from the supplied video,
// git-ignored: it is HBO's copyright), kept in step with the timeline. Without it, a synthesized clockwork score:
// ticking escapement, metal clanks while things wind up, a low string drone. Browsers need a click before either starts.
const RISING = [[6, 9.5], [25.3, 29], [61.6, 68], [94.2, 97]];

export function makeScore() {
  let ctx, master, droneGain, osc = [], on = false, lastBeat = -1;
  const track = new Audio(import.meta.env.BASE_URL + 'audio/theme.m4a');
  let hasTrack = false;
  track.preload = 'auto';
  track.addEventListener('canplay', () => { hasTrack = true; }, { once: true });
  function noiseBurst(t, dur, freq, q, gain) {
    const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 4);
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = gain;
    s.connect(f).connect(g).connect(master); s.start(t);
  }
  function clank(t) {
    for (const [f, a] of [[310, 0.12], [517, 0.08], [845, 0.05]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle'; o.frequency.value = f * (0.97 + Math.random() * 0.06);
      g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      o.connect(g).connect(master); o.start(t); o.stop(t + 0.55);
    }
    noiseBurst(t, 0.08, 1800, 3, 0.25);
  }
  function start() {
    ctx = new AudioContext();
    master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination);
    droneGain = ctx.createGain(); droneGain.gain.value = 0.0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 0.7;
    droneGain.connect(lp).connect(master);
    osc = [73.42, 73.42 * 1.004, 110, 146.83 * 0.998].map((f) => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(droneGain); o.start(); return o; });
    droneGain.gain.linearRampToValueAtTime(0.05, ctx.currentTime + 2);
  }
  return {
    get original() { return hasTrack; },
    toggle(time) {
      if (hasTrack) {
        on = !on;
        if (on) { track.currentTime = time; track.play(); } else track.pause();
        return on;
      }
      if (!ctx) start();
      on = !on;
      master.gain.setTargetAtTime(on ? 0.55 : 0, ctx.currentTime, 0.1);
      if (on) ctx.resume(); this.sync(time);
      return on;
    },
    sync(time) { lastBeat = Math.floor(time * 2); if (hasTrack) track.currentTime = time; },
    tick(time, playing) {
      if (hasTrack) {
        if (!on || !playing) { if (!track.paused) track.pause(); return; }
        if (track.paused) track.play();
        if (Math.abs(track.currentTime - time) > 0.25) track.currentTime = time; // follow scrubbing, loops and drift
        return;
      }
      if (!on || !ctx || !playing) return;
      const beat = Math.floor(time * 2);
      if (beat === lastBeat) return;
      lastBeat = beat;
      const t = ctx.currentTime + 0.02;
      noiseBurst(t, 0.03, beat % 2 ? 4200 : 2600, 8, beat % 4 === 0 ? 0.5 : 0.28);
      if (RISING.some(([a, b]) => time > a && time < b) && beat % 2 === 0) clank(t + 0.12);
      // the drone moves from D (north) to A (south) and back
      const south = time > 58.8 && time < 92.63;
      osc.forEach((o, i) => o.frequency.setTargetAtTime([73.42, 73.7, 110, 146.5][i] * (south ? 1.335 : 1), ctx.currentTime, 1.5));
    },
  };
}
