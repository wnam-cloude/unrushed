import type { CameraMetrics } from '../../types';

const WASM = `${import.meta.env.BASE_URL}mediapipe/`;
const MODEL = `${import.meta.env.BASE_URL}models/face_landmarker.task`;

// Landmark indices used for a cheap geometry read. No emotion inference.
const NOSE = 1;
const LEFT_EYE = 33;
const RIGHT_EYE = 263;

export interface CameraSampler {
  stop: () => void;
  pause: () => void;
  resume: () => void;
  metrics: () => CameraMetrics | null;
  available: boolean;
}

export async function startCameraTracker(video: HTMLVideoElement, targetFps: number): Promise<CameraSampler> {
  let sampler: CameraSampler = {
    stop: () => {},
    pause: () => {},
    resume: () => {},
    metrics: () => null,
    available: false,
  };

  try {
    const { FaceLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision');
    const vision = await FilesetResolver.forVisionTasks(WASM);
    const landmarker = await FaceLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: MODEL, delegate: 'CPU' },
      runningMode: 'VIDEO',
      numFaces: 1,
    });

    let lastTs = 0;
    let raf = 0;
    let stopped = false;
    let paused = false;
    const samples: {
      hasFace: boolean;
      centered: boolean;
      facing: boolean;
      pos: { x: number; y: number };
      prev?: { x: number; y: number };
    }[] = [];
    let minFrameMs = 0;

    const frameInterval = 1000 / targetFps;

    const tick = () => {
      if (stopped || paused) return;
      const now = performance.now();
      const since = now - lastTs;
      const interval = minFrameMs > 0 ? Math.max(frameInterval, minFrameMs) : frameInterval;
      if (since >= interval) {
        lastTs = now;
        const t0 = performance.now();
        sample();
        const cost = performance.now() - t0;
        if (cost > 250) minFrameMs = Math.min(1000, Math.max(minFrameMs, cost));
      }
      raf = requestAnimationFrame(tick);
    };

    function sample() {
      const now = performance.now();
      const res = landmarker.detectForVideo(video, now);
      if (res.faceLandmarks.length === 0) {
        push(false, false, false, undefined, undefined);
        return;
      }
      const lm = res.faceLandmarks[0];
      const nose = lm[NOSE];
      const left = lm[LEFT_EYE];
      const right = lm[RIGHT_EYE];
      const w = Math.abs(right.x - left.x) || 1e-3;
      const centerX = (left.x + right.x) / 2;
      const centerY = (left.y + right.y) / 2;
      const centered = nose.x > 0.2 && nose.x < 0.8 && nose.y > 0.15 && nose.y < 0.85;
      const yaw = Math.abs(nose.x - centerX) / w;
      const roll = Math.abs(left.y - right.y) / w;
      const facing = yaw < 0.25 && roll < 0.2;
      void centerY;
      push(true, centered, facing, nose.x, nose.y);
    }

    function push(hasFace: boolean, centered: boolean, facing: boolean, x?: number, y?: number) {
      const s: (typeof samples)[number] = {
        hasFace,
        centered,
        facing: hasFace && facing,
        pos: { x: x ?? 0.5, y: y ?? 0.5 },
      };
      s.prev = samples[samples.length - 1]?.pos;
      samples.push(s);
      if (samples.length > 240) samples.shift();
    }

    function begin() {
      lastTs = performance.now();
      raf = requestAnimationFrame(tick);
    }
    begin();
    sampler = {
      stop() {
        stopped = true;
        cancelAnimationFrame(raf);
        try {
          landmarker.close();
        } catch {
          /* ignore */
        }
      },
      pause() {
        paused = true;
        cancelAnimationFrame(raf);
      },
      resume() {
        if (stopped) return;
        paused = false;
        begin();
      },
      metrics() {
        return summarize(samples);
      },
      available: true,
    };
  } catch (err) {
    console.warn('[camera-tracker] unavailable:', err);
  }

  return sampler;
}

function summarize(samples: {
  hasFace: boolean;
  centered: boolean;
  facing: boolean;
  pos: { x: number; y: number };
  prev?: { x: number; y: number };
}[]): CameraMetrics | null {
  if (samples.length === 0) return null;
  const withFace = samples.filter((s) => s.hasFace);
  const framed = withFace.length > 0 ? withFace.filter((s) => s.centered).length / withFace.length : 0;
  const gaze = withFace.length > 0 ? withFace.filter((s) => s.facing).length / withFace.length : 0;
  // Head steadiness: average displacement between samples (lower = steadier).
  let move = 0;
  let n = 0;
  for (const s of samples) {
    if (s.hasFace && s.prev) {
      move += Math.abs(s.pos.x - s.prev.x) + Math.abs(s.pos.y - s.prev.y);
      n++;
    }
  }
  const avgMove = n > 0 ? move / n : 0;
  const steadiness = Math.max(0, Math.min(1, 1 - avgMove * 12));
  return { framed, gaze, steadiness, sampled: samples.length };
}
