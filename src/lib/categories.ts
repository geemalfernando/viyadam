export type CategoryId =
  | 'food' | 'groceries' | 'transport' | 'bills' | 'health'
  | 'education' | 'shopping' | 'fun' | 'other';

export type Category = {
  id: CategoryId;
  label: string;
  icon: string;
  /** [light, dark]. Checked for colour blindness. A category always keeps its colour. */
  color: [string, string];
  /** Paid once a month (rent, electricity), so it must not be stretched over the month in the forecast. */
  fixed?: boolean;
  words: string[];
};

/** Words cover English, Singlish and Sinhala, plus shops we see on bills here. */
export const CATEGORIES: Category[] = [
  {
    id: 'food', label: 'Eating out', icon: 'silverware-fork-knife', color: ['#F47230', '#E76624'],
    words: ['lunch', 'dinner', 'breakfast', 'food', 'tea', 'coffee', 'kottu', 'rice', 'fried rice', 'biriyani', 'buriyani', 'biryani', 'pizza', 'burger', 'kfc', 'mcdonalds', 'mcdonald', 'bun', 'buns', 'short eats', 'rolls', 'patis', 'hoppers', 'appa', 'string hoppers', 'roti', 'juice', 'snack', 'snacks', 'ice cream', 'cafe', 'canteen', 'restaurant', 'bakery', 'hotel', 'uber eats', 'ubereats', 'meal', 'milo', 'cake', 'perera and sons', 'p&s', 'කෑම', 'බත්', 'තේ', 'කොත්තු', 'රොටි', 'උදේ කෑම', 'දවල් කෑම', 'රෑ කෑම'],
  },
  {
    id: 'groceries', label: 'Groceries', icon: 'basket', color: ['#008A17', '#0AAC23'],
    words: ['grocery', 'groceries', 'keells', 'cargills', 'food city', 'foodcity', 'arpico', 'glomark', 'laugfs', 'spar', 'supermarket', 'vegetables', 'veg', 'fruit', 'fruits', 'milk', 'milk powder', 'eggs', 'bread', 'dhal', 'sugar', 'flour', 'coconut', 'kade', 'එළවළු', 'පලතුරු', 'කිරි', 'පාන්', 'බිත්තර', 'කඩේ', 'හාල්'],
  },
  {
    id: 'transport', label: 'Transport', icon: 'bus', color: ['#257DE0', '#338CED'],
    words: ['bus', 'train', 'tuk', 'tuk tuk', 'three wheeler', 'threewheel', 'three wheel', 'taxi', 'uber', 'pickme', 'pick me', 'fuel', 'petrol', 'diesel', 'parking', 'highway', 'ticket', 'season', 'ceypetco', 'lioc', 'ioc', 'sinopec', 'filling station', 'බස්', 'බස් එක', 'කෝච්චි', 'දුම්රිය', 'පෙට්‍රල්', 'තෙල්', 'ත්‍රීවීල්'],
  },
  {
    id: 'bills', label: 'Rent & bills', icon: 'home-lightning-bolt', color: ['#6A4CE2', '#9887EF'], fixed: true,
    words: ['rent', 'boarding', 'electricity', 'current bill', 'light bill', 'ceb', 'leco', 'water bill', 'nwsdb', 'wifi', 'internet', 'broadband', 'slt', 'dialog', 'mobitel', 'hutch', 'airtel', 'reload', 'data', 'phone bill', 'netflix', 'spotify', 'gas', 'litro', 'insurance', 'loan', 'කුලිය', 'ලයිට් බිල', 'වතුර බිල', 'රීලෝඩ්', 'බිල'],
  },
  {
    id: 'health', label: 'Health', icon: 'medical-bag', color: ['#EC4647', '#EB6263'],
    words: ['doctor', 'medicine', 'medicines', 'pharmacy', 'hospital', 'clinic', 'channeling', 'channelling', 'osusala', 'healthguard', 'asiri', 'nawaloka', 'durdans', 'gym', 'dentist', 'බෙහෙත්', 'දොස්තර', 'ඉස්පිරිතාලය'],
  },
  {
    id: 'education', label: 'Study', icon: 'school', color: ['#00B894', '#00A888'],
    words: ['book', 'books', 'class', 'classes', 'tuition', 'course', 'exam', 'photocopy', 'photocopies', 'print', 'printout', 'printouts', 'stationery', 'pen', 'pens', 'sarasavi', 'gunasena', 'campus', 'පොත්', 'පොත', 'පන්ති', 'පෑන'],
  },
  {
    id: 'shopping', label: 'Shopping', icon: 'shopping', color: ['#EE7FAC', '#E24D8B'],
    words: ['clothes', 'shirt', 't shirt', 'tshirt', 'trouser', 'jeans', 'dress', 'shoes', 'slippers', 'bag', 'daraz', 'odel', 'nolimit', 'no limit', 'fashion bug', 'cool planet', 'gift', 'haircut', 'salon', 'soap', 'shampoo', 'headphones', 'charger', 'ඇඳුම්', 'සපත්තු', 'තෑග්ග'],
  },
  {
    id: 'fun', label: 'Fun', icon: 'party-popper', color: ['#F2A600', '#D28E05'],
    words: ['movie', 'movies', 'film', 'cinema', 'scope', 'pvr', 'game', 'games', 'steam', 'trip', 'party', 'concert', 'cricket', 'beach', 'beer', 'arrack', 'ෆිල්ම්', 'චිත්‍රපටි', 'ට්‍රිප්'],
  },
  { id: 'other', label: 'Other', icon: 'dots-horizontal', color: ['#7C829F', '#8D94B8'], words: [] },
];

const BY_ID = new Map(CATEGORIES.map((c) => [c.id, c]));

export function category(id: string): Category {
  return BY_ID.get(id as CategoryId) ?? BY_ID.get('other')!;
}

const normalise = (text: string) =>
  ` ${text.normalize('NFC').toLowerCase().replace(/['’]/g, '').replace(/[^\p{L}\p{M}\p{N}&\u200d]+/gu, ' ').trim()} `;

const LOOKUP = CATEGORIES.flatMap((c) => c.words.map((w) => ({ id: c.id, word: normalise(w) }))).sort(
  (a, b) => b.word.length - a.word.length,
);

/** Longest matching word wins, so "uber eats" is food and "uber" is transport. */
export function guessCategory(text: string): CategoryId {
  const hay = normalise(text);
  return LOOKUP.find((entry) => hay.includes(entry.word) || hay.includes(`${entry.word.trimEnd()}s `))?.id ?? 'other';
}
