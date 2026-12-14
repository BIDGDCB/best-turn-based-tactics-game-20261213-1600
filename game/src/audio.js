// Synthesised WebAudio: steel, bowstrings, ember crackle, a healing chime
// and a war horn for the enemy phase. Nothing is loaded; it all starts on
// the first click.

let ctx = null;
let master = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.45;
  master.connect(ctx.destination);
}

function tone(freq, dur, type = 'sine', vol = 0.18, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function noise(dur, vol, filterFreq, delay = 0, sweepTo = null) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.Q.value = 0.9;
  filter.frequency.setValueAtTime(filterFreq, t0);
  if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
  const gain = ctx.createGain(); gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(master);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, 0.08, 'triangle', 0.12); },
  move()   { noise(0.14, 0.08, 500, 0, 900); },
  sword()  { noise(0.16, 0.22, 3400, 0, 900); tone(190, 0.14, 'square', 0.07, 90, 0.03); },
  bow()    { noise(0.2, 0.16, 1800, 0, 500); tone(880, 0.12, 'sine', 0.08, 440); },
  ember()  { noise(0.45, 0.24, 600, 0, 1600); tone(160, 0.4, 'sawtooth', 0.08, 60); },
  heal()   { [659, 880, 1175].forEach((f, i) => tone(f, 0.34, 'sine', 0.13, null, i * 0.09)); },
  hurt()   { tone(220, 0.16, 'square', 0.1, 130); },
  miss()   { noise(0.18, 0.12, 2600, 0, 1400); },
  death()  { tone(330, 0.5, 'triangle', 0.16, 82); noise(0.4, 0.12, 400); },
  levelup(){ [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 'triangle', 0.16, null, i * 0.08)); },
  horn()   { tone(174, 0.55, 'sawtooth', 0.1, 185); tone(261, 0.55, 'sawtooth', 0.06, 277, 0.05); },
  victory(){ [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.5, 'triangle', 0.17, null, i * 0.13)); },
  defeat() { [330, 294, 262, 196].forEach((f, i) => tone(f, 0.55, 'triangle', 0.15, null, i * 0.18)); },
};
