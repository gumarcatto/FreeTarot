let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

/**
 * Synthesizes a soft cardstock rustle / flip sound without any external audio assets.
 * Only plays when user explicitly enables sound.
 */
export function playCardSound(enabled: boolean, kind: 'shuffle' | 'flip' = 'flip'): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const duration = kind === 'shuffle' ? 0.055 : 0.08;
  const sampleCount = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  for (let i = 0; i < sampleCount; i++) {
    const t = i / sampleCount;
    const env = Math.sin(t * Math.PI) * (1 - t * 0.45);
    data[i] = (Math.random() * 2 - 1) * env * 0.25;
  }

  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = kind === 'shuffle' ? 1400 : 1900;
  filter.Q.value = 1.1;

  const gain = ctx.createGain();
  gain.gain.value = kind === 'shuffle' ? 0.16 : 0.24;

  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start();
}
