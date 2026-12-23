// Runs a fully local English ASR model (Whisper tiny, quantized) in a worker.
// No network at runtime: model + WASM are self-hosted. If the model or
// runtime is unavailable, it reports "unavailable" rather than faking values.
//
// Note: tsconfig merges the DOM + WebWorker libs, so the global `self` is
// already in scope (typed as Window) — don't redeclare it here.
//
// transformers is a static import so the worker bundles into a single chunk
// (Vite's default iife worker format can't emit code-splitting builds). The
// worker itself is only instantiated after a round ends, so this stays lazy.
import { env, pipeline } from '@huggingface/transformers';

type Job = { audio: Float32Array; base: string };
type Reply = { ok: true; text: string } | { ok: false; reason: string };

let pipe: any = null;
let busy = false;

async function loadPipeline(base: string) {
  // Strictly local: never fall back to the Hugging Face Hub or a CDN.
  env.allowLocalModels = true;
  env.allowRemoteModels = false;
  env.useBrowserCache = true;

  // wasmPaths must be an absolute URL or ORT cannot resolve the jsep loader.
  try {
    const wasm = env.backends?.onnx?.wasm;
    if (wasm) wasm.wasmPaths = new URL('orwasm/', base).href;
  } catch {
    /* path not settable on this build */
  }

  // Local model lookup = localModelPath + '<model-id>/<file>'. The id itself
  // must stay relative (full URLs are treated as remote and skipped locally).
  env.localModelPath = new URL('models/', base).href;
  return pipeline('automatic-speech-recognition', 'whisper-tiny.en', {
    dtype: 'q8',
    device: 'wasm',
    progress_callback: () => {},
  });
}

self.onmessage = async (e: MessageEvent<Job>) => {
  const { audio, base } = e.data;
  try {
    if (!pipe) pipe = await loadPipeline(base);
    if (busy) {
      self.postMessage({ ok: false, reason: 'busy' } satisfies Reply);
      return;
    }
    busy = true;
    const out = await pipe(audio, {
      chunk_length_s: 30,
      stride_length_s: 5,
      return_timestamps: false,
    } as any);
    const text = String((out as any)?.text ?? '').trim();
    busy = false;
    self.postMessage({ ok: true, text } satisfies Reply);
  } catch (err) {
    busy = false;
    self.postMessage({ ok: false, reason: String((err as Error)?.message ?? err) } satisfies Reply);
  }
};
