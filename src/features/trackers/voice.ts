import type { VoiceMetrics } from '../../types';

// Measures speaking behaviour from the live mic signal — no transcription.
// Resolves early if the cancel flag is set (user ended the round).
export function trackVoice(
  stream: MediaStream,
  durationMs: number,
  cancel?: { current: boolean },
): Promise<VoiceMetrics> {
  return new Promise((resolve) => {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    const ctx: AudioContext = new Ctx();
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    source.connect(analyser);

    const buf = new Float32Array(analyser.fftSize);
    const frames: { rms: number; zcr: number }[] = [];
    const interval = 100; // ms

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      window.clearInterval(timer);
      ctx.close().catch(() => {});
      resolve(computeVoiceMetrics(frames, interval / 1000));
    };

    const timer = window.setInterval(() => {
      if (cancel?.current) {
        finish();
        return;
      }
      analyser.getFloatTimeDomainData(buf);
      let sum = 0;
      let zc = 0;
      for (let i = 0; i < buf.length; i++) {
        const v = buf[i];
        sum += v * v;
        if (i > 0 && buf[i - 1] * v < 0) zc++;
      }
      frames.push({ rms: Math.sqrt(sum / buf.length), zcr: zc });
    }, interval);

    window.setTimeout(finish, durationMs + interval * 2);
  });
}

function computeVoiceMetrics(frames: { rms: number; zcr: number }[], dtSec: number): VoiceMetrics {
  if (frames.length < 5) {
    return { talkRatio: 0, pauses: 0, steadiness: 0, samples: 0 };
  }
  const rms = frames.map((f) => f.rms);
  const sorted = [...rms].sort((a, b) => a - b);
  const p90 = sorted[Math.floor(sorted.length * 0.9)] || 0;
  const threshold = Math.max(0.008, p90 * 0.15);

  const speaking = rms.map((r) => r > threshold);
  const talkFrames = speaking.filter(Boolean).length;
  const talkRatio = talkFrames / frames.length;

  // Count silent runs longer than ~300ms as pauses.
  let pauses = 0;
  let run = 0;
  for (let i = 0; i < speaking.length; i++) {
    if (!speaking[i]) {
      run++;
      if (run * dtSec >= 0.3) {
        pauses++;
        run = 0;
      }
    } else run = 0;
  }

  // Volume steadiness: 1 - coefficient of variation of RMS among speaking frames.
  const talkRms = rms.filter((_, i) => speaking[i]);
  let steadiness = 0;
  if (talkRms.length > 3) {
    const mean = talkRms.reduce((a, b) => a + b, 0) / talkRms.length;
    const varr = talkRms.reduce((a, b) => a + (b - mean) ** 2, 0) / talkRms.length;
    const cv = mean > 0 ? Math.sqrt(varr) / mean : 0;
    steadiness = Math.max(0, Math.min(1, 1 - cv));
  }

  return { talkRatio, pauses, steadiness, samples: frames.length };
}
