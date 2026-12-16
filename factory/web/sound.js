// Synthesized sound effects: there are no audio files.
let ctx, volume = .4;
export const setVolume = (v) => (volume = v);
function note(type, f0, f1, dur, strength = 1, delay = 0) {
  if (!volume || document.hidden) return;
  ctx ??= new AudioContext(); if (ctx.state === "suspended") ctx.resume();
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), a = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  a.gain.setValueAtTime(volume * .22 * strength, t); a.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(a).connect(ctx.destination); o.start(t); o.stop(t + dur);
}
const SOUNDS = {
  click: () => note("triangle", 420, 300, .06, .7),
  place: () => { note("square", 130, 50, .14); note("triangle", 300, 90, .08); },
  join: () => { note("triangle", 260, 390, .09); note("triangle", 390, 520, .1, 1, .07); },
  remove: () => note("sawtooth", 220, 60, .16, .6),
  machine: () => note("square", 190, 140, .05, .45),
  cashier: () => { note("sine", 1320, 1300, .12, .8); note("sine", 1760, 1740, .25, .8, .07); },
  call: () => { note("sine", 660, 655, .18); note("sine", 880, 875, .28, 1, .16); },
  bad: () => note("sawtooth", 170, 80, .3, .7),
  good: () => note("sine", 620, 930, .13, .8),
  win: () => [523, 659, 784, 1047].forEach((f, i) => note("triangle", f, f * .99, .28, 1, i * .1)),
};
export const playSound = (n) => SOUNDS[n]?.();
