let context;

export function unlockSounds() {
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    context ||= new Audio();
    if (context.state === 'suspended') context.resume().catch(() => {});
  } catch {
    // Audio is optional on browsers without Web Audio support.
  }
}

function tone(start, frequency, endFrequency, duration, volume, type = 'sine') {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + duration);
  gain.gain.setValueAtTime(0.001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.01);
  oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
}

export function playGameSound(kind) {
  if (!context || context.state !== 'running') return;
  const now = context.currentTime + 0.01;
  if (kind === 'dice') {
    [0, 0.065, 0.13, 0.2, 0.29].forEach((offset, i) => {
      tone(now + offset, 850 - i * 85, 240 - i * 20, 0.055, 0.07, 'triangle');
    });
  } else if (kind === 'capture') {
    tone(now, 740, 230, 0.17, 0.12, 'triangle');
    tone(now + 0.12, 350, 620, 0.19, 0.08);
  }
}
