import { CATEGORIES, type CategoryId } from './categories';
import type { CategoryShare } from './evaluateMonth';
import type { Cents } from './money';

export type CategoryBudget = { id: CategoryId; spent: Cents; limit: Cents | null; left: Cents | null };

/** Every category with its limit. Ones with a limit come first, the fullest on top. */
export function categoryBudgets(shares: CategoryShare[], limits: Partial<Record<CategoryId, Cents>>): CategoryBudget[] {
  const used = (b: CategoryBudget) => (b.limit ? b.spent / b.limit : -1);
  return CATEGORIES.map(({ id }) => {
    const spent = shares.find((s) => s.id === id)?.total ?? 0;
    const limit = limits[id] ?? null;
    return { id, spent, limit, left: limit === null ? null : limit - spent };
  }).sort((a, b) => used(b) - used(a) || b.spent - a.spent);
}
