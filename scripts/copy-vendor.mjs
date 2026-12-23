// Copies self-hosted WASM binaries and downloads the on-device models
// (face landmarker + English ASR) into public/ so the app never calls out.
// Everything under public/mediapipe, public/orwasm and public/models is
// generated and gitignored; rerun this script (predev/prebuild) to restore.
import { cpSync, existsSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const pub = join(root, '..', 'public');

function ensure(dir) {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
}

function copyDir(src, dest) {
  if (!existsSync(src)) return false;
  ensure(dirname(dest));
  rmSync(dest, { recursive: true, force: true });
  cpSync(src, dest, { recursive: true });
  return true;
}

// 1) MediaPipe Tasks Vision WASM (face landmarker runtime)
const mpWasm = join(root, '..', 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
if (copyDir(mpWasm, join(pub, 'mediapipe'))) {
  console.log('[vendor] mediapipe wasm -> public/mediapipe');
} else {
  console.warn('[vendor] @mediapipe/tasks-vision wasm not found (install deps first)');
}

// 2) ONNX Runtime Web WASM (ASR worker)
const ortDist = join(root, '..', 'node_modules', 'onnxruntime-web', 'dist');
if (existsSync(ortDist)) {
  ensure(join(pub, 'orwasm'));
  // The bundled transformers build loads the jsep ORT runtime.
  for (const f of ['ort-wasm-simd-threaded.jsep.wasm', 'ort-wasm-simd-threaded.jsep.mjs']) {
    const src = join(ortDist, f);
    if (existsSync(src)) cpSync(src, join(pub, 'orwasm', f));
  }
  console.log('[vendor] onnxruntime wasm -> public/orwasm');
} else {
  console.warn('[vendor] onnxruntime-web not found (transformers.js will run without local wasm)');
}

// 3) Downloads (cached in public/models) — only fetched when missing.
async function download(url, dest) {
  if (existsSync(dest)) return true;
  ensure(dirname(dest));
  const res = await fetch(url);
  if (!res.ok) {
    console.warn(`[vendor] download failed ${res.status}: ${url}`);
    return false;
  }
  const buf = Buffer.from(await res.arrayBuffer());
  writeFileSync(dest, buf);
  console.log(`[vendor] downloaded ${url.split('/').pop()} (${(buf.length / 1024 / 1024).toFixed(1)} MB)`);
  return true;
}

const mpModelUrl = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
await download(mpModelUrl, join(pub, 'models', 'face_landmarker.task'));

// Whisper tiny.en (quantized int8) — small English ASR model, fully local.
const hf = 'https://huggingface.co/Xenova/whisper-tiny.en/resolve/main';
const asrDir = join(pub, 'models', 'whisper-tiny.en');
const asrFiles = [
  'config.json',
  'generation_config.json',
  'preprocessor_config.json',
  'tokenizer_config.json',
  'tokenizer.json',
  'special_tokens_map.json',
  'added_tokens.json',
  'normalizer.json',
  'vocab.json',
  'merges.txt',
  'onnx/encoder_model_quantized.onnx',
  'onnx/decoder_model_merged_quantized.onnx',
];
for (const f of asrFiles) {
  await download(`${hf}/${f}`, join(asrDir, f));
}

console.log('[vendor] done');
