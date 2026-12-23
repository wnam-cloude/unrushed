import type { WordsMetrics } from '../../types';

const FILLERS = /\b(uh+|um+|like|you know|actually|basically|literally|sort of|kind of|yeah|yes|so|err+|hmm)\b/gi;

export async function trackWords(recording: Blob | null, spokenMin: number): Promise<WordsMetrics> {
  if (!recording || spokenMin <= 0) {
    return unavailable();
  }
  try {
    const audio = await decodeTo16k(recording);
    const text = await transcribe(audio);
    if (!text) return unavailable();
    const words = text.split(/\s+/).filter(Boolean).length;
    const fillerMatches = text.match(FILLERS) ?? [];
    const fillerRate = spokenMin > 0 ? fillerMatches.length / spokenMin : 0;
    const wpm = spokenMin > 0 ? words / spokenMin : 0;
    return { wpm, fillerRate, fillers: fillerMatches.length, words, text, model: 'tiny' };
  } catch (err) {
    console.warn('[words-tracker] unavailable:', err);
    return unavailable();
  }
}

function unavailable(): WordsMetrics {
  return { wpm: 0, fillerRate: 0, fillers: 0, words: 0, text: '', model: 'unavailable' };
}

// Decode a webm/mp4 recording to a 16 kHz mono Float32Array for ASR.
async function decodeTo16k(blob: Blob): Promise<Float32Array> {
  const Ctx = window.AudioContext || (window as any).webkitAudioContext;
  const ctx = new Ctx();
  const arr = await blob.arrayBuffer();
  const buf = await ctx.decodeAudioData(arr);
  await ctx.close();
  return resampleTo16k(buf);
}

function resampleTo16k(buffer: AudioBuffer): Float32Array {
  const target = 16000;
  const ratio = buffer.sampleRate / target;
  const frames = buffer.getChannelData(0);
  if (buffer.numberOfChannels > 1) {
    const mix = new Float32Array(frames.length);
    mix.set(frames);
    for (let c = 1; c < buffer.numberOfChannels; c++) {
      const ch = buffer.getChannelData(c);
      for (let i = 0; i < ch.length; i++) mix[i] += ch[i];
    }
    const scale = 1 / buffer.numberOfChannels;
    for (let i = 0; i < mix.length; i++) mix[i] *= scale;
    return resampleLinear(mix, ratio, target);
  }
  return resampleLinear(frames, ratio, target);
}

function resampleLinear(frames: Float32Array, ratio: number, targetRate: number): Float32Array {
  if (ratio === 1) return frames;
  const outLen = Math.floor(frames.length / ratio);
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const pos = i * ratio;
    const i0 = Math.floor(pos);
    const i1 = Math.min(frames.length - 1, i0 + 1);
    const frac = pos - i0;
    out[i] = frames[i0] * (1 - frac) + frames[i1] * frac;
  }
  void targetRate;
  return out;
}

function transcribe(audio: Float32Array): Promise<string> {
  const worker = new Worker(new URL('./asr.worker.ts', import.meta.url), { type: 'module' });
  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      worker.terminate();
      reject(new Error('ASR timeout'));
    }, 90_000);
    worker.onmessage = (e: MessageEvent<{ ok: boolean; text?: string; reason?: string }>) => {
      window.clearTimeout(timeout);
      worker.terminate();
      if (e.data.ok) resolve(e.data.text ?? '');
      else reject(new Error(e.data.reason ?? 'ASR failed'));
    };
    worker.onerror = (err) => {
      window.clearTimeout(timeout);
      worker.terminate();
      reject(new Error(String(err)));
    };
    worker.postMessage({ audio, base: import.meta.env.BASE_URL });
  });
}
