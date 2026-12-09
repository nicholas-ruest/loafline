import { copyFile, mkdir, rm } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = resolve(root, 'node_modules/onnxruntime-web/dist');
const target = resolve(root, 'public/ort');
await mkdir(target, { recursive: true });
await rm(resolve(target, 'ort-wasm-simd-threaded.jsep.mjs'), { force: true });
await rm(resolve(target, 'ort-wasm-simd-threaded.jsep.wasm'), { force: true });
for (const name of [
  'ort-wasm-simd-threaded.mjs',
  'ort-wasm-simd-threaded.wasm'
]) {
  await copyFile(resolve(source, name), resolve(target, name));
}
console.log('copied ONNX Runtime WebAssembly artifacts');
