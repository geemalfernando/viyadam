import { recognizeText } from 'rn-mlkit-ocr';

import { boxesToRows } from '@/lib/receiptRows';

/** Reads a bill photo with Google ML Kit. The model is inside the app, so this works offline. */
export async function readBill(uri: string): Promise<string[]> {
  const result = await recognizeText(uri, 'latin');
  return boxesToRows(result.blocks.flatMap((b) => b.lines.map((l) => ({ text: l.text, ...l.frame }))));
}
