// Puts the browser text-reading model in public/ocr, so the web app loads it from our own site.
import { cpSync, mkdirSync } from 'node:fs';

const cores = ['tesseract-core-lstm', 'tesseract-core-simd-lstm', 'tesseract-core-relaxedsimd-lstm'];
mkdirSync('public/ocr/core', { recursive: true });
mkdirSync('public/ocr/lang', { recursive: true });
cpSync('node_modules/tesseract.js/dist/worker.min.js', 'public/ocr/worker.min.js');
for (const core of cores) cpSync(`node_modules/tesseract.js-core/${core}.wasm.js`, `public/ocr/core/${core}.wasm.js`);
cpSync('node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', 'public/ocr/lang/eng.traineddata.gz');
