// Records mic audio and/or face cam into a single local MediaRecorder stream.
// Everything stays on-device; nothing is sent anywhere.

export interface Recorder {
  stream: MediaStream;
  pause: () => void;
  resume: () => void;
  stop: () => Promise<Blob>;
}

const VIDEO = 640;
const VIDEO_H = 480;
const FPS = 24;

async function pickMime(): Promise<string> {
  const candidates = [
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9,opus',
    'video/webm',
    'video/mp4',
  ];
  for (const c of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(c)) return c;
  }
  return '';
}

export async function startRecorder(opts: { camera: boolean; mic: boolean }): Promise<Recorder> {
  const stream = new MediaStream();
  const constraints: MediaStreamConstraints = { video: false, audio: false };

  if (opts.camera) {
    constraints.video = {
      width: { ideal: VIDEO },
      height: { ideal: VIDEO_H },
      frameRate: { ideal: FPS },
      facingMode: 'user',
    };
  }
  if (opts.mic) constraints.audio = { channelCount: 1 };

  const raw = await navigator.mediaDevices.getUserMedia(constraints);
  raw.getTracks().forEach((t) => stream.addTrack(t));

  const mime = await pickMime();
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 800_000, audioBitsPerSecond: 64_000 } : undefined);
  const chunks: BlobPart[] = [];
  rec.ondataavailable = (e) => {
    if (e.data.size) chunks.push(e.data);
  };
  await rec.start(500);

  const pause = () => {
    try {
      if (rec.state === 'recording') rec.pause();
    } catch {
      /* some browsers only support pause for video */
    }
  };
  const resume = () => {
    try {
      if (rec.state === 'paused') rec.resume();
    } catch {
      /* ignore */
    }
  };
  const stop = (): Promise<Blob> =>
    new Promise((resolve) => {
      rec.onstop = () => resolve(new Blob(chunks, { type: mime || 'video/webm' }));
      rec.stop();
      stream.getTracks().forEach((t) => t.stop());
    });

  return { stream, pause, resume, stop };
}
