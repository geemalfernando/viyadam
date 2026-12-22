import type { Worker } from 'tesseract.js';

/**
 * Reads a bill photo in the browser with Tesseract's neural network.
 * All files come from our own site (public/ocr), so the photo never leaves the phone.
 */
let starting: Promise<Worker> | null = null;

function worker(): Promise<Worker> {
  starting ??= (async () => {
    const { createWorker, PSM } = await import('tesseract.js');
    const w = await createWorker('eng', 1, {
      workerPath: '/ocr/worker.min.js',
      corePath: '/ocr/core',
      langPath: '/ocr/lang',
      workerBlobURL: false,
    });
    // A bill is one block of rows, and wide gaps between name and price matter.
    await w.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, preserve_interword_spaces: '1' });
    return w;
  })().catch((error) => {
    starting = null;
    throw error;
  });
  return starting;
}

export async function readBill(uri: string): Promise<string[]> {
  const w = await worker();
  const { data } = await w.recognize(await prepare(uri));
  return data.text.split('\n').filter((row) => row.trim());
}

const LONG_SIDE = 2000;

/** Makes the photo grey, evens out shadows and brings it to a size the model reads well. */
async function prepare(uri: string): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(await (await fetch(uri)).blob());
  const scale = Math.min(LONG_SIDE / Math.max(bitmap.width, bitmap.height), 2);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const { data, width, height } = image;
  const cell = 32;
  const cols = Math.ceil(width / cell);
  const rows = Math.ceil(height / cell);
  const paper = new Float32Array(cols * rows); // brightest grey in each cell = the paper there
  const grey = new Uint8ClampedArray(width * height);
  for (let i = 0; i < grey.length; i++) grey[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const c = Math.floor(y / cell) * cols + Math.floor(x / cell);
      if (grey[y * width + x] > paper[c]) paper[c] = grey[y * width + x];
    }
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const c = Math.floor(y / cell) * cols + Math.floor(x / cell);
      const v = Math.min(255, (grey[y * width + x] / Math.max(paper[c], 60)) * 255);
      const i = (y * width + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = v;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}
