import { guessCategory, type CategoryId } from '@/lib/categories';
import { predictCategory, trainCategoryModel } from '../categoryModel';

/** Notes that are NOT in the starter word list, mostly spelling people really type. */
const UNSEEN: [string, CategoryId][] = [
  ['kotthu', 'food'], ['lunchh', 'food'], ['brekfast', 'food'], ['resturant', 'food'], ['coffe', 'food'], ['burgers and coke', 'food'],
  ['vegitables', 'groceries'], ['supermarkt', 'groceries'], ['groceris', 'groceries'], ['coconuts', 'groceries'],
  ['petrole', 'transport'], ['pik me ride', 'transport'], ['threewheeler', 'transport'], ['parkin fee', 'transport'],
  ['electricty', 'bills'], ['insuranse', 'bills'], ['reloads', 'bills'], ['boardin fee', 'bills'],
  ['medicin', 'health'], ['pharmcy', 'health'], ['hospitl', 'health'],
  ['photocopys', 'education'], ['stationary', 'education'], ['tution', 'education'],
  ['tshirts', 'shopping'], ['slipper', 'shopping'], ['shampo', 'shopping'],
  ['cinemas', 'fun'], ['consert', 'fun'],
];

const accuracy = (guess: (note: string) => CategoryId) => UNSEEN.filter(([note, id]) => guess(note) === id).length / UNSEEN.length;

describe('category model', () => {
  const fresh = trainCategoryModel([]);

  it('beats the plain word list on spelling mistakes', () => {
    const model = accuracy((n) => predictCategory(fresh, n).category);
    const words = accuracy(guessCategory);
    console.info(`category accuracy on unseen notes: model ${(model * 100).toFixed(0)}%, word list ${(words * 100).toFixed(0)}%`);
    expect(model).toBeGreaterThanOrEqual(0.85);
    expect(model).toBeGreaterThan(words);
  });

  it('follows what the user chose before', () => {
    expect(predictCategory(fresh, 'uber').category).toBe('transport');
    const mine = trainCategoryModel([{ note: 'Uber', category: 'food' }]);
    expect(predictCategory(mine, 'uber').category).toBe('food');
  });

  it('learns a new shop name and uses it in longer notes', () => {
    const mine = trainCategoryModel([{ note: 'Pilawoos', category: 'food' }, { note: 'Pilawoos kottu', category: 'food' }]);
    expect(predictCategory(mine, 'pilawoos with friends').category).toBe('food');
  });

  it('says other when it has no idea', () => {
    expect(predictCategory(fresh, 'zzqx').category).toBe('other');
    expect(predictCategory(fresh, '').category).toBe('other');
  });
});
