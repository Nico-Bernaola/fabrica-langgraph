// Efectos de sonido sintetizados: no hay archivos de audio.
let ctx, volumen = .4;
export const ponerVolumen = (v) => (volumen = v);
function nota(tipo, f0, f1, dur, fuerza = 1, espera = 0) {
  if (!volumen || document.hidden) return;
  ctx ??= new AudioContext(); if (ctx.state === "suspended") ctx.resume();
  const t = ctx.currentTime + espera, o = ctx.createOscillator(), a = ctx.createGain();
  o.type = tipo; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  a.gain.setValueAtTime(volumen * .22 * fuerza, t); a.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(a).connect(ctx.destination); o.start(t); o.stop(t + dur);
}
const SONIDOS = {
  boton: () => nota("triangle", 420, 300, .06, .7),
  poner: () => { nota("square", 130, 50, .14); nota("triangle", 300, 90, .08); },
  unir: () => { nota("triangle", 260, 390, .09); nota("triangle", 390, 520, .1, 1, .07); },
  quitar: () => nota("sawtooth", 220, 60, .16, .6),
  maquina: () => nota("square", 190, 140, .05, .45),
  caja: () => { nota("sine", 1320, 1300, .12, .8); nota("sine", 1760, 1740, .25, .8, .07); },
  llamar: () => { nota("sine", 660, 655, .18); nota("sine", 880, 875, .28, 1, .16); },
  mal: () => nota("sawtooth", 170, 80, .3, .7),
  bien: () => nota("sine", 620, 930, .13, .8),
  gane: () => [523, 659, 784, 1047].forEach((f, i) => nota("triangle", f, f * .99, .28, 1, i * .1)),
};
export const sonar = (n) => SONIDOS[n]?.();
