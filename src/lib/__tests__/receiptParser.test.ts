import { parseReceipt } from '../receiptParser';
import { boxesToRows, type TextBox } from '../receiptRows';

const TODAY = '2026-12-22';
const read = (text: string) => parseReceipt(text.trim().split('\n'), TODAY);

const SUPERMARKET = `
KEELLS SUPER
No 12, Galle Road, Moratuwa
Tel: 011 2303500
Date: 20/12/2026  Time: 18:42
Cashier: 0042
1 ANCHOR MILK POWDER 400G
   1 x 1,150.00   1,150.00
2 MUNCHEE CREAM CRACKER
   2 x 220.00   440.00
3 SAMBA RICE 5KG  1,380.00
Sub Total   2,970.00
Discount   70.00
Net Total   2,900.00
Cash   3,000.00
Balance   100.00
No of Items 4
Thank you come again`;

describe('parseReceipt', () => {
  it('reads a supermarket bill', () => {
    const r = read(SUPERMARKET);
    expect(r).toMatchObject({ shop: 'Keells Super', day: '2026-12-20', total: 290000, category: 'groceries', confidence: 'sure' });
    expect(r.items).toEqual([
      { name: 'ANCHOR MILK POWDER 400G', amount: 115000 },
      { name: 'MUNCHEE CREAM CRACKER', amount: 44000 },
      { name: 'SAMBA RICE 5KG', amount: 138000 },
    ]);
  });

  it('never takes cash, change or sub total as the total', () => {
    expect(read('Shop\nSub Total 900.00\nTotal 990.00\nCash 1,000.00\nChange 10.00').total).toBe(99000);
    expect(read('Shop\nTotal 990.00\nTotal Items 4.00\nTotal Discount 50.00').total).toBe(99000);
  });

  it('fixes letters read inside numbers', () => {
    expect(read('Cafe Nero\nT0TAL 1,25O.0O').total).toBe(125000);
    expect(read('Cafe\nTotal 1.250.00').total).toBe(125000);
    expect(read('Cafe\nTotal Rs. 1,250 .00').total).toBe(125000);
  });

  it('reads whole rupee totals and totals on the next line', () => {
    expect(read('Hotel Pilawoos\nKottu 850\nTotal 850').total).toBe(85000);
    expect(read('Shop\nGRAND TOTAL\n1,450.00').total).toBe(145000);
  });

  it('uses cash minus change when no total is printed', () => {
    expect(read('Shop\nMilk 420.00\nCash 500.00\nBalance 80.00')).toMatchObject({ total: 42000, confidence: 'check' });
  });

  it('asks to check when nothing confirms the total', () => {
    expect(read('Shop\nMilk 420.00\nTotal 480.00').confidence).toBe('check');
  });

  it('gives no total rather than a guess', () => {
    expect(read('Shop\nTel 0112303500\nThank you').total).toBeNull();
    expect(read('').total).toBeNull();
  });

  it('reads a total that includes tax', () => {
    expect(read('Shop\nMilk 420.00\nTotal (incl. VAT) 420.00').total).toBe(42000);
    expect(read('Shop\nTOTAL INCL TAX 1,420.00').total).toBe(142000);
    expect(read('Shop\nTotal Tax 50.00\nTotal 470.00').total).toBe(47000);
  });

  it('adds the service charge when it checks a restaurant bill', () => {
    const r = read('Cafe Kumbuk\nPasta 2,000.00\nSub Total 2,000.00\nService Charge 10% 200.00\nTotal 2,200.00\nVisa 2,200.00');
    expect(r).toMatchObject({ total: 220000, confidence: 'sure' });
  });

  it('keeps items whose name contains a payment word', () => {
    const r = read('Shop\nCASHEW NUTS 450.00\nDATES 500G 600.00\nTotal 1,050.00');
    expect(r.items.map((i) => i.name)).toEqual(['CASHEW NUTS', 'DATES 500G']);
    expect(r.confidence).toBe('sure');
  });

  it.each([
    ['2026-12-05', '2026-12-05'],
    ['05/12/2026', '2026-12-05'],
    ['05-12-26', '2026-12-05'],
    ['5 Dec 2026', '2026-12-05'],
    ['12/15/2026', '2026-12-15'],
    ['05/12/2031', null],
    ['31/02/2026', null],
  ])('date %s', (text, day) => expect(read(`Shop\nDate ${text}\nTotal 100.00`).day).toBe(day));
});

describe('boxesToRows', () => {
  const box = (text: string, x: number, y: number, width = 100): TextBox => ({ text, x, y, width, height: 20 });

  it('joins names and prices that came back as separate columns', () => {
    const rows = boxesToRows([box('Milk', 0, 0), box('Bread', 0, 30), box('TOTAL', 0, 60), box('420.00', 300, 3), box('180.00', 300, 33), box('600.00', 300, 63)]);
    expect(rows).toEqual(['Milk  420.00', 'Bread  180.00', 'TOTAL  600.00']);
    expect(parseReceipt(rows, TODAY)).toMatchObject({ total: 60000, confidence: 'sure' });
  });
});
