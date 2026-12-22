import { CATEGORIES, guessCategory, type CategoryId } from '@/lib/categories';

/**
 * A small Naive Bayes text model that runs on the phone.
 *
 * It starts with our word list, then learns from what the user saves: if you keep
 * putting "uber" under Eating out, it follows you. Letter groups (n-grams) let it
 * handle spelling like "kotthu" or "lunchh".
 */
export type Example = { note: string; category: CategoryId };

export type CategoryModel = {
  /** feature -> weight for each category */
  weights: Map<string, Float64Array>;
  totals: Float64Array;
  /** Exact answers: starter words first, then replaced by the user's own latest choice. */
  remembered: Map<string, CategoryId>;
};

const IDS = CATEGORIES.map((c) => c.id).filter((id) => id !== 'other');
const INDEX = new Map<CategoryId, number>(IDS.map((id, i) => [id, i]));

const USER_WEIGHT = 3; // one real expense counts as much as three starter words
const SMOOTHING = 0.1;
const MIN_CONFIDENCE = 0.55;

const clean = (text: string) =>
  text.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\u200d]+/gu, ' ').trim();

export function features(note: string): string[] {
  const out: string[] = [];
  for (const word of clean(note).split(' ')) {
    if (!word) continue;
    out.push(`w:${word}`);
    const padded = `^${word}$`;
    for (let i = 0; i + 3 <= padded.length; i++) out.push(padded.slice(i, i + 3));
  }
  return out;
}

export function trainCategoryModel(examples: Example[]): CategoryModel {
  const model: CategoryModel = { weights: new Map(), totals: new Float64Array(IDS.length), remembered: new Map() };
  for (const c of CATEGORIES) {
    for (const word of c.words) {
      learn(model, word, c.id, 1);
      model.remembered.set(clean(word), c.id);
    }
  }
  for (const e of examples) {
    const key = clean(e.note);
    if (!key) continue;
    model.remembered.set(key, e.category);
    learn(model, e.note, e.category, USER_WEIGHT);
  }
  return model;
}

function learn(model: CategoryModel, note: string, id: CategoryId, weight: number) {
  const at = INDEX.get(id);
  if (at === undefined) return; // "other" teaches nothing useful
  for (const f of features(note)) {
    let row = model.weights.get(f);
    if (!row) model.weights.set(f, (row = new Float64Array(IDS.length)));
    row[at] += weight;
    model.totals[at] += weight;
  }
}

export function predictCategory(model: CategoryModel, note: string): { category: CategoryId; confidence: number } {
  const remembered = model.remembered.get(clean(note));
  if (remembered) return { category: remembered, confidence: 1 };

  const known = features(note).filter((f) => model.weights.has(f));
  const total = features(note).length;
  // If the model has seen less than a third of this note, it would only be guessing.
  if (total === 0 || known.length / total < 1 / 3) return { category: guessCategory(note), confidence: 0 };

  const vocabulary = model.weights.size;
  const scores = IDS.map((_, i) =>
    known.reduce((s, f) => s + Math.log((model.weights.get(f)![i] + SMOOTHING) / (model.totals[i] + SMOOTHING * vocabulary)), 0),
  );
  const top = Math.max(...scores);
  const sum = scores.reduce((s, x) => s + Math.exp(x - top), 0);
  const confidence = 1 / sum;
  if (confidence < MIN_CONFIDENCE) return { category: guessCategory(note), confidence };
  return { category: IDS[scores.indexOf(top)], confidence };
}
