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

type Area = { x: number; y: number; w: number; h: number };

/**
 * Finds the bright paper on a darker table, so the table is not read as text and the letters
 * get bigger. Gives back the whole photo when there is no clear paper.
 */
function findPaper(photo: ImageBitmap): Area {
  const whole = { x: 0, y: 0, w: photo.width, h: photo.height };
  const shrink = 120 / Math.max(photo.width, photo.height);
  const w = Math.max(1, Math.round(photo.width * shrink));
  const h = Math.max(1, Math.round(photo.height * shrink));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(photo, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  const grey = Array.from({ length: w * h }, (_, i) => 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]);
  const sorted = [...grey].sort((a, b) => a - b);
  const dark = sorted[Math.floor(sorted.length * 0.05)];
  const bright = sorted[Math.floor(sorted.length * 0.9)];
  if (bright - dark < 50) return whole;

  const limit = (dark + bright) / 2;
  const share = (count: number, get: (i: number) => number) => {
    let bits = 0;
    for (let i = 0; i < count; i++) if (get(i) > limit) bits++;
    return bits / count;
  };
  const rows = Array.from({ length: h }, (_, y) => share(w, (x) => grey[y * w + x]) > 0.3);
  const cols = Array.from({ length: w }, (_, x) => share(h, (y) => grey[y * w + x]) > 0.3);
  const [top, bottom, left, right] = [rows.indexOf(true), rows.lastIndexOf(true), cols.indexOf(true), cols.lastIndexOf(true)];
  if (top < 0 || left < 0) return whole;
  const paper = ((bottom - top + 1) * (right - left + 1)) / (w * h);
  if (paper < 0.12 || paper > 0.9) return whole;

  // A small edge around it, in case the bill is a little tilted.
  const x = Math.max(0, (left - 1) / shrink);
  const y = Math.max(0, (top - 1) / shrink);
  return { x, y, w: Math.min(photo.width - x, (right - left + 3) / shrink), h: Math.min(photo.height - y, (bottom - top + 3) / shrink) };
}

/** Makes the photo grey, evens out shadows and brings it to a size the model reads well. */
async function prepare(uri: string): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(await (await fetch(uri)).blob());
  const area = findPaper(bitmap);
  const scale = Math.min(LONG_SIDE / Math.max(area.w, area.h), 2.5);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(area.w * scale);
  canvas.height = Math.round(area.h * scale);
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bitmap, area.x, area.y, area.w, area.h, 0, 0, canvas.width, canvas.height);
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
