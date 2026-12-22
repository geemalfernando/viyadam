# Viyadam (වියදම)

Take a photo of a bill, say what you spent, or type it. Viyadam adds it up and shows how your month is going.

A web app you can install on any phone, and an Android app (APK coming, see #7). Free, no account, no bank login.

## What it does

- **Photo:** finds the shop, date, items and total on a printed bill
- **Voice and typing:** "lunch 450, bus 120 and 3 buns 80 each" becomes three expenses, Rs 810. English and Sinhala
- **Month evaluation:** total, categories, budget, spend per day, and a comparison with last month up to the same day
- **Expenses:** a list by day or a calendar, with search
- **Budgets:** for the whole month and for each category
- **Charts:** each day, where the money went, the running total against your budget, month by month, and your most costly weekday
- **Prediction:** how the month will likely end, with a range, including bills like rent that are still to come
- **Your data:** stays on the device, works offline, exports to CSV

## The models

| Job | Model | Where it runs |
| --- | --- | --- |
| Read a bill (Android, iOS) | Google ML Kit text recognition, already trained | On the phone |
| Read a bill (web) | Tesseract LSTM, already trained | In the browser |
| Voice to text | The phone's own speech service | Phone, or Google/Apple servers |
| Pick a category | Naive Bayes with letter groups, learns from your choices (`src/ml/categoryModel.ts`) | On the phone |
| Predict the month end | Weekday pattern, newer days count more, plus expected bills (`src/ml/spendingModel.ts`) | On the phone |

The unit tests also measure both of our own models:

| Test | Our model | Simple way |
| --- | --- | --- |
| Month-end error, 200 made-up people | 9.3% | 49.0% (same speed all month) |
| Real total inside the predicted range | 80.7% | |
| Category for 29 misspelled notes | 100% | 21% (word list) |

These are made-up people and a small hand-written list, so real life will be less perfect.

## Run it

Needs Node 22.13 or newer.

```bash
npm install
npm run web        # in the browser
npm run android    # on a phone or emulator, needs Android Studio
```

It does not run in Expo Go, because bill reading and voice need native code.

```bash
npm run lint && npm run typecheck && npm test
npm run build:web && npm run test:e2e
```

## How it is built

Expo SDK 58, React Native 0.88, TypeScript, Expo Router. SQLite on phones, IndexedDB on the web.

```
src/app         screens ((tabs) has Home, Expenses, Stats and Budget; index.web.tsx is the landing page)
src/lib         reading text and bills, dates, money, month evaluation
src/ml          the models
src/data        saving and app state
src/components  shared parts of the screens
e2e             browser tests
```

Every pull request runs lint, types, unit tests, the web build and browser tests. The APK build is ready in PR #15. See [docs/RELEASING.md](docs/RELEASING.md) and [docs/RESEARCH.md](docs/RESEARCH.md).
