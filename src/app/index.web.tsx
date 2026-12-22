import { FamiljenGrotesk_700Bold, useFonts } from '@expo-google-fonts/familjen-grotesk';
import { Link } from 'expo-router';
import Head from 'expo-router/head';
import { useState } from 'react';

import '@/components/landing.css';
import { category } from '@/lib/categories';
import { dayKey } from '@/lib/dates';
import { APK_READY, APK_URL, REPO_URL } from '@/lib/links';
import { formatAmount } from '@/lib/money';
import { trainCategoryModel } from '@/ml/categoryModel';
import { textToDrafts } from '@/ml/toDrafts';

const DESCRIPTION = 'Take a photo of a bill, say what you spent, or type it. Viyadam adds it up and shows how your month is going.';
const EXAMPLES = ['lunch 450, bus 120 and tea 80', '3 buns 80 each', 'තේ 80 සහ පොත් 1200'];
const model = trainCategoryModel([]);

export default function Landing() {
  useFonts({ FamiljenGrotesk_700Bold });
  return (
    <div className="landing">
      <Head>
        <title>Viyadam | See where your month goes</title>
        <meta name="description" content={DESCRIPTION} />
        <meta property="og:title" content="Viyadam" />
        <meta property="og:description" content={DESCRIPTION} />
        <meta property="og:type" content="website" />
      </Head>

      <header>
        <span className="brand">
          <img src="/icons/icon-192.png" alt="" width={36} height={36} /> Viyadam <span lang="si">වියදම</span>
        </span>
        <Link href="/month" className="plain">Open web app</Link>
      </header>

      <main>
        <section className="hero">
          <div>
            <h1>See where your month goes.</h1>
            <p className="lead">{DESCRIPTION}</p>
            <div className="actions">
              {APK_READY && <a className="button" href={APK_URL}>Download Android APK</a>}
              <Link href="/month" className={APK_READY ? 'button quiet' : 'button'}>Open web app</Link>
            </div>
            <p className="small">Free. No account. No bank login.{!APK_READY && ' Android APK coming soon.'}</p>
          </div>
          <Demo />
        </section>

        <section>
          <h2>Three ways to add an expense</h2>
          <div className="ways">
            <div>
              <h3>Photo</h3>
              <p>Take a photo of a printed bill. It finds the shop, date, items and total, and tells you when it is not sure.</p>
            </div>
            <div>
              <h3>Voice</h3>
              <p>Say “lunch 450 and bus 120” in English or Sinhala. It splits them, picks a category and adds them up.</p>
            </div>
            <div>
              <h3>Typing</h3>
              <p>Type it the same way you would say it. One line can hold your whole day.</p>
            </div>
          </div>
        </section>

        <section className="split">
          <div>
            <h2>It tells you how the month will end</h2>
            <p>A small model on your phone learns how you spend on weekdays and weekends, and remembers bills like rent that are still to come. You get a predicted total, a likely range, and what you can spend per day to stay inside your budget.</p>
          </div>
          <div>
            <h2>Your expenses stay with you</h2>
            <p>Expenses and bill photos are not sent to us, because there is no server. After the first visit the web app also opens without internet. Voice is the one exception: your phone’s own speech service may use the internet.</p>
          </div>
        </section>

        <section>
          <h2>Put it on your phone</h2>
          <div className="split">
            <div>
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
            </div>
            <div>
              <h3>iPhone or any browser</h3>
              <ol>
                <li><Link href="/month">Open the web app</Link>. On iPhone, use Safari.</li>
                <li>Tap Share, or the browser menu.</li>
                <li>Choose “Add to Home Screen” or “Install app”.</li>
              </ol>
            </div>
          </div>
        </section>
      </main>

      <footer>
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
      <label htmlFor="demo">Try it: what did you spend today?</label>
      <input id="demo" value={text} maxLength={200} onChange={(e) => setText(e.target.value)} autoComplete="off" />
      <div className="examples">
        {EXAMPLES.map((e) => <button key={e} type="button" onClick={() => setText(e)}>{e}</button>)}
      </div>
      <div className="bill" aria-live="polite">
        {drafts.length === 0 && <p>Add a price too, like “tea 80”.</p>}
        {drafts.map((d, i) => (
          <div className="row" key={i}>
            <span>{d.note || 'No name yet'}<small>{category(d.category).label}</small></span>
            <b>{formatAmount(d.amount)}</b>
          </div>
        ))}
        {drafts.length > 0 && <div className="row total"><span>Total</span><b>Rs {formatAmount(total)}</b></div>}
      </div>
    </div>
  );
}
