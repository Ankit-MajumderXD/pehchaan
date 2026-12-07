// Copies the browser engine files that must be served as real files (not bundled) into public/vendor:
// - whisper.cpp WebAssembly (Transcribe.js "shout"), which starts its own worker threads from its own URL
// - tesseract.js worker and LSTM cores, so OCR does not load code from a CDN
// Run automatically before `dev` and `build`. public/vendor is git-ignored.
import { cpSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const out = join(root, "public", "vendor");
const files = [
  ["node_modules/@transcribe/shout/src/shout/shout.wasm.js", "shout/shout.wasm.js"],
  ["node_modules/@transcribe/shout/src/shout/shout.wasm_no-simd.js", "shout/shout.wasm_no-simd.js"],
  ["node_modules/tesseract.js/dist/worker.min.js", "tesseract/worker.min.js"],
  ["node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js", "tesseract/tesseract-core-lstm.wasm.js"],
  ["node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js", "tesseract/tesseract-core-simd-lstm.wasm.js"],
  ["node_modules/tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js", "tesseract/tesseract-core-relaxedsimd-lstm.wasm.js"],
];
for (const [from, to] of files) {
  const src = join(root, from);
  if (!existsSync(src)) {
    console.error(`copy-vendor: missing ${from}. Run npm install.`);
    process.exit(1);
  }
  const dest = join(out, to);
  mkdirSync(join(dest, ".."), { recursive: true });
  cpSync(src, dest);
}
console.log(`copy-vendor: ${files.length} files ready in public/vendor`);
