let ctx;

function getCtx() {
  if (typeof window === 'undefined') return null;
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  return ctx;
}

function tone(freq, start, duration, type = 'sine', gainPeak = 0.15) {
  const audioCtx = getCtx();
  if (!audioCtx) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, audioCtx.currentTime + start);
  gain.gain.linearRampToValueAtTime(gainPeak, audioCtx.currentTime + start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + start + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(audioCtx.currentTime + start);
  osc.stop(audioCtx.currentTime + start + duration + 0.05);
}

export function playCorrect() {
  tone(880, 0, 0.15, 'sine');
  tone(1175, 0.1, 0.2, 'sine');
}

export function playWrong() {
  tone(220, 0, 0.25, 'sawtooth', 0.08);
}

export function playCelebrate() {
  [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.25, 'triangle'));
}

export function playClick() {
  tone(600, 0, 0.06, 'square', 0.06);
}

export function playPop() {
  tone(740, 0, 0.1, 'sine', 0.1);
}
