// Synthesized, very soft chimes only. No ticking. Used when sound is enabled.
let ctx: AudioContext | null = null;

function ensure(): AudioContext {
  if (!ctx) {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    ctx = new Ctx();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function chime(freq: number, at = 0): void {
  const c = ensure();
  const t = c.currentTime + at;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'sine';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(0.08, t + 0.04);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
  osc.connect(gain).connect(c.destination);
  osc.start(t);
  osc.stop(t + 1);
}

export function playStart(sound: boolean): void {
  if (!sound) return;
  chime(392); // G4, single soft note
}

export function playEnd(sound: boolean): void {
  if (!sound) return;
  chime(494, 0); // B4
  chime(587, 0.12); // D5, gentle two-note resolve
}
