import { useFonts } from 'expo-font';
import { Link } from 'expo-router';
import Head from 'expo-router/head';
import { useState } from 'react';

import { Buddy } from '@/components/Buddy';
import { CategoryBadge } from '@/components/charts';
import { FONTS } from '@/components/fonts';
import '@/components/landing.css';
import { category } from '@/lib/categories';
import { dayKey } from '@/lib/dates';
import { APK_READY, APK_URL, REPO_URL } from '@/lib/links';
import { formatAmount } from '@/lib/money';
import { trainCategoryModel } from '@/ml/categoryModel';
import { textToDrafts } from '@/ml/toDrafts';

const DESCRIPTION = 'Take a photo of a bill, say what you spent, or type it. Your bill buddy adds it up and shows you how the month is going.';
const EXAMPLES = ['lunch 450, bus 120 and tea 80', '3 buns 80 each', 'තේ 80 සහ පොත් 1200'];
const model = trainCategoryModel([]);

export default function Landing() {
  useFonts(FONTS);
  return (
    <div className="landing">
      <Head>
        <title>Viyadam | See where your month goes</title>
        <meta name="description" content={DESCRIPTION} />
        <meta property="og:title" content="Viyadam" />
        <meta property="og:description" content={DESCRIPTION} />
        <meta property="og:type" content="website" />
      </Head>

      <div className="book">
        <header className="wrap">
          <span className="brand">Viyadam <span lang="si">වියදම</span></span>
          <Link href="/month" className="plain">Open web app</Link>
        </header>
        <section className="wrap hero">
          <div>
            <h1>See where your month goes.</h1>
            <p lang="si" className="sinhala">මාසේ සල්ලි ගියේ කොහේද?</p>
            <p className="lead">{DESCRIPTION}</p>
            <div className="actions">
              {APK_READY && <a className="button" href={APK_URL}>Download Android APK</a>}
              <Link href="/month" className={APK_READY ? 'button outline' : 'button'}>Open web app</Link>
            </div>
            <p className="small">Free. No account. No bank login.{!APK_READY && ' Android APK coming soon.'}</p>
          </div>
          <Demo />
        </section>
      </div>

      <main>
        <section className="wrap ways">
          <h2>Three ways to add an expense</h2>
          <dl>
            <div>
              <dt>Photo</dt>
              <dd>Take a photo of a printed bill. It finds the shop, date, items and total, and tells you when it is not sure.</dd>
            </div>
            <div>
              <dt>Voice</dt>
              <dd>Say “lunch 450 and bus 120” in English or Sinhala. It splits them, picks a category and adds them up.</dd>
            </div>
            <div>
              <dt>Typing</dt>
              <dd>Type it the same way you would say it. One line can hold your whole day.</dd>
            </div>
          </dl>
        </section>

        <section className="pink">
          <div className="wrap split">
            <div>
              <h2>See it, not just add it up</h2>
              <p>Simple charts show what you spent each day, where every Rs 100 went, and which weekday costs you the most.</p>
              <p>A small model on your phone also learns your habits and remembers rent that is still to come. So you know how the month will likely end while you can still change it.</p>
            </div>
            <ExampleMonth />
          </div>
        </section>

        <section className="wrap split">
          <div>
            <h2>Put it on your phone</h2>
            <h3>{APK_READY ? 'Android' : 'Android APK'}</h3>
            {APK_READY ? (
              <ol>
                <li><a href={APK_URL}>Download the APK</a> on your phone and open it.</li>
                <li>If Android asks, allow your browser to install apps.</li>
                <li>Tap Install.</li>
              </ol>
            ) : (
              <p>Coming soon. Until then, the web app works on Android too, including bills, voice and offline.</p>
            )}
            <h3>iPhone or any browser</h3>
            <ol>
              <li><Link href="/month">Open the web app</Link>. On iPhone, use Safari.</li>
              <li>Tap Share, or the browser menu.</li>
              <li>Choose “Add to Home Screen” or “Install app”.</li>
            </ol>
          </div>
          <div>
            <h2>Your expenses stay with you</h2>
            <p>Expenses and bill photos are not sent to us, because there is no server. After the first visit the web app also opens without internet.</p>
            <p>Voice is the one exception: your phone’s own speech service may use the internet.</p>
          </div>
        </section>
      </main>

      <footer className="wrap">
        Made in Moratuwa by Geemal Fernando. <a href={REPO_URL}>Code on GitHub</a>
      </footer>
    </div>
  );
}

/** The real reader from the app, so visitors can try it before they install anything. */
function Demo() {
  const [text, setText] = useState(EXAMPLES[0]);
  const drafts = textToDrafts(text, dayKey(new Date()), 'typed', model);
  const total = drafts.reduce((s, d) => s + d.amount, 0);
  return (
    <div className="demo">
      <div className="buddy"><Buddy mood={drafts.length ? 'happy' : 'hello'} size={116} hop={total} /></div>
      <div className="sheet">
        <label htmlFor="demo">Try it: what did you spend today?</label>
        <input id="demo" value={text} maxLength={200} onChange={(e) => setText(e.target.value)} autoComplete="off" />
        <div className="examples">
          {EXAMPLES.map((e) => <button key={e} type="button" onClick={() => setText(e)}>{e}</button>)}
        </div>
        <div className="lines" aria-live="polite">
          {drafts.length === 0 && <p>Add a price too, like “tea 80”.</p>}
          {drafts.map((d, i) => (
            <div className="row" key={i}>
              <div className="badge"><CategoryBadge id={d.category} size={38} /></div>
              <span>{d.note || 'No name yet'}<small>{category(d.category).label}</small></span>
              <b>{formatAmount(d.amount)}</b>
            </div>
          ))}
          {drafts.length > 0 && <div className="row total"><span>Total</span><b>Rs {formatAmount(total)}</b></div>}
        </div>
      </div>
    </div>
  );
}

// A made-up month: 19 days spent, 12 days predicted.
const SPENT = [38, 52, 30, 61, 88, 74, 33, 41, 56, 28, 47, 92, 70, 36, 44, 31, 58, 49, 95];
const PREDICTED = [78, 40, 44, 40, 47, 52, 86, 78, 40, 44, 40, 47];

function ExampleMonth() {
  return (
    <figure>
      <div className="strip" role="img" aria-label="Example month. 19 days of real spending, then 12 predicted days.">
        {SPENT.map((h, i) => <i key={i} style={{ height: `${h}%` }} />)}
        {PREDICTED.map((h, i) => <i key={`p${i}`} className="guess" style={{ height: `${h}%` }} />)}
      </div>
      <figcaption>An example month on day 19. Blue days are spent, outlined days are predicted.</figcaption>
    </figure>
  );
}
