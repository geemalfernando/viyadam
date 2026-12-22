export type TextBox = { text: string; x: number; y: number; width: number; height: number };

/**
 * Text readers often return a bill as columns: all names first, then all prices.
 * This puts pieces that sit on the same height back into one row, left to right.
 */
export function boxesToRows(boxes: TextBox[]): string[] {
  const rows: { mid: number; height: number; boxes: TextBox[] }[] = [];
  const sorted = boxes.filter((b) => b.text.trim()).sort((a, b) => a.y + a.height / 2 - (b.y + b.height / 2));

  for (const box of sorted) {
    const mid = box.y + box.height / 2;
    const row = rows.find((r) => Math.abs(r.mid - mid) < Math.min(r.height, box.height) * 0.6 && !r.boxes.some((b) => overlapsX(b, box)));
    if (row) {
      row.boxes.push(box);
      row.mid = row.boxes.reduce((sum, b) => sum + b.y + b.height / 2, 0) / row.boxes.length;
    } else {
      rows.push({ mid, height: box.height, boxes: [box] });
    }
  }
  return rows
    .sort((a, b) => a.mid - b.mid)
    .map((r) => r.boxes.sort((a, b) => a.x - b.x).map((b) => b.text.trim()).join('  '));
}

function overlapsX(a: TextBox, b: TextBox): boolean {
  const shared = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  return shared > Math.min(a.width, b.width) * 0.3;
}
