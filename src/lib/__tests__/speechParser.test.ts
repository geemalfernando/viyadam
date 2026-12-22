import { parseExpenses } from '../speechParser';

const TODAY = '2026-12-22';
const read = (text: string) => parseExpenses(text, TODAY).map((d) => [d.note, d.amount / 100, d.category]);

describe('parseExpenses', () => {
  it.each<[string, [string, number, string][]]>([
    ['lunch 450', [['Lunch', 450, 'food']]],
    ['lunch 450, bus 120 and tea 80', [['Lunch', 450, 'food'], ['Bus', 120, 'transport'], ['Tea', 80, 'food']]],
    ['lunch 450 bus 120', [['Lunch', 450, 'food'], ['Bus', 120, 'transport']]],
    ['I spent 1500 on groceries and 300 for a tuk', [['Groceries', 1500, 'groceries'], ['Tuk', 300, 'transport']]],
    ['Rs. 1,250.50 pharmacy', [['Pharmacy', 1250.5, 'health']]],
    ['450/= for rice and curry', [['Rice and curry', 450, 'food']]],
    ['rice and curry 450', [['Rice and curry', 450, 'food']]],
    ['two hundred and fifty rupees for bus', [['Bus', 250, 'transport']]],
    ['lunch four hundred and bus fifty', [['Lunch', 400, 'food'], ['Bus', 50, 'transport']]],
    ['bus two fifty', [['Bus', 250, 'transport']]],
    ['rent 25k', [['Rent', 25000, 'bills']]],
    ['rent 1.5 lakh', [['Rent', 150000, 'bills']]],
    ['fuel 2 thousand 500', [['Fuel', 2500, 'transport']]],
    ['shoes fifteen hundred', [['Shoes', 1500, 'shopping']]],
    ['tea 80 rupees 50 cents', [['Tea', 80.5, 'food']]],
    ['uber eats 1200', [['Uber eats', 1200, 'food']]],
    ['uber 1200', [['Uber', 1200, 'transport']]],
    ['chicken rice 650', [['Chicken rice', 650, 'food']]],
    ['dinner at 8 pm 900', [['Dinner at 8 pm', 900, 'food']]],
    ['450', [['', 450, 'other']]],
  ])('%s', (text, expected) => expect(read(text)).toEqual(expected));

  it('works out quantities', () => {
    expect(read('3 buns 80 each')).toEqual([['3 buns', 240, 'food']]);
    expect(read('2 teas 100')).toEqual([['2 teas', 100, 'food']]);
    expect(read('3 buns 80 each and bus 50')).toEqual([['3 buns', 240, 'food'], ['Bus', 50, 'transport']]);
  });

  it('does not treat a small price as a quantity', () => {
    expect(read('toffee 20, bus 40')).toEqual([['Toffee', 20, 'other'], ['Bus', 40, 'transport']]);
    expect(read('20 for toffee and 40 for bus')).toEqual([['Toffee', 20, 'other'], ['Bus', 40, 'transport']]);
  });

  it.each<[string, [string, number][]]>([
    ['bus 50 tea 80', [['Bus', 50], ['Tea', 80]]],
    ['බස් එකට පනහක් තේ එකට අසූවක්', [['බස්', 50], ['තේ', 80]]],
    ['100 for bus, tea 80', [['Bus', 100], ['Tea', 80]]],
    ['school fees 12 000', [['School fees', 12000]]],
    ['iphone 15 case 1500', [['Iphone 15 case', 1500]]],
    ['2 kottu 900 and 1 coke 200', [['2 kottu', 900], ['1 coke', 200]]],
  ])('tricky: %s', (text, expected) => expect(read(text).map((d) => d.slice(0, 2))).toEqual(expected));

  it('does not turn counts into prices', () => {
    expect(read('lunch 450 for 2 people')).toEqual([['Lunch', 450, 'food']]);
    expect(parseExpenses('500 bus 2 days ago', TODAY)).toMatchObject([{ note: 'Bus', amount: 50000, day: '2026-12-20' }]);
  });

  it('reads Sinhala', () => {
    expect(read('බස් එකට රුපියල් පනහයි')).toEqual([['බස්', 50, 'transport']]);
    expect(read('කෑම දෙදාහ පන්සීයයි')).toEqual([['කෑම', 2500, 'food']]);
    expect(read('තේ 80 සහ පොත් 1200')).toEqual([['තේ', 80, 'food'], ['පොත්', 1200, 'education']]);
  });

  it('understands which day', () => {
    expect(parseExpenses('yesterday lunch 450', TODAY)[0]).toMatchObject({ note: 'Lunch', day: '2026-12-21' });
    expect(parseExpenses('day before yesterday bus 100', TODAY)[0]).toMatchObject({ note: 'Bus', day: '2026-12-20' });
    expect(parseExpenses('ඊයේ කෑම 500', TODAY)[0]).toMatchObject({ note: 'කෑම', day: '2026-12-21' });
  });

  it('returns nothing when there is no usable amount', () => {
    for (const text of ['', 'hello there', 'lunch', 'lunch 0', 'lunch 99999999999']) expect(read(text)).toEqual([]);
  });
});
