// Writes the English and German pages from one template: node build.mjs
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'public');
const SITE = 'https://budgetfornomads.web.app';
const APP_ID = '6446042796';

// The sample day. Prices are yen; the app screens in assets/ show the same day.
const DAY = [
  { yen: 540, time: '9:00', name: 'Onigiri', ja: 'おにぎり' },
  { yen: 780, time: '10:00', name: 'Metro', ja: 'メトロ' },
  { yen: 1980, time: '13:00', name: 'Ramen', ja: 'ラーメン' },
  { yen: 4200, time: '15:00', name: 'teamLab', ja: 'チームラボ' },
  { yen: 3900, time: '19:00', name: 'Izakaya', ja: '居酒屋' },
];
const BUDGET = 95;
const MATCHA = 1500;
const yenOf = (list) => list.reduce((sum, e) => sum + e.yen, 0);

const LANGS = {
  en: {
    home: '/', other: '/de/', otherLang: 'de', otherName: 'Deutsch',
    store: `https://apps.apple.com/us/app/budget-for-nomads/id${APP_ID}`,
    imprint: 'https://nahtlos.ai/en/impressum/', maker: 'https://nahtlos.ai/en/', privacy: '/privacy/',
    rate: 150.4, sign: '$', currency: 'USD',
    yen: (n) => '¥' + n.toLocaleString('en-US'), cash: (n, d = 2) => '$' + n.toFixed(d),
    title: 'Budget for Nomads: know every evening what the day cost',
    desc: 'Travel budget app for iPhone, iPad and Mac. Type prices in local currency, see them in yours, split them with friends and know what is left for today.',
    nav: 'The day in five expenses', today: 'Today', of: (b) => `of ${b} for three`,
    h1: [['You pay', 'in&nbsp;yen.'], ['You think', 'in&nbsp;dollars.']],
    sub: 'Budget for Nomads shows it in your own currency, splits it and tells you every evening what the day cost.',
    cta: 'Get it on the App Store', free: 'Free for iPhone, iPad and Mac',
    s1: 'You type what the price tag says.', r1: 'The app converts it and looks up the rate for you.',
    s2: 'Jonas buys the tickets for all three.', r2: 'He types it into his phone. You see it on yours.',
    matcha: 'And your matcha?', inYen: 'Price in yen', inCash: 'In dollars',
    rateNote: 'Rate on this sample trip: ¥150.40 to $1. Your try does not count towards the day.',
    s3: 'No signal down in the basement.', r3: 'It is saved anyway and syncs once you are back online.',
    s4: 'Is there enough left for dinner?', r4: (spent, b) => `There is. Together you have spent ${spent} of ${b}.`,
    s5: 'Jonas pays for all three.', r5: 'The app knows who still owes whom.', you: 'Mia (you)',
    splitAlt: 'Splits in the app: Linh owes Jonas 23.26 dollars, Jonas owes Mia 73.02 dollars, Linh owes Mia 96.28 dollars', splitCap: 'After seven days in Japan',
    five: 'Paid five times', ask: 'And what did the day cost?',
    say: (left) => `is what the day cost the three of you. ${left} left over.`,
    heard: (time, name, yen, cash) => `${time}, ${name}: ${yen} is ${cash}.`,
    sample: 'The trip is an example. The screens are from the app.',
    todayAlt: 'Day view of the app on an iPhone: 75.80 dollars today. Izakaya, teamLab, ramen, metro and onigiri, each in dollars with the yen below', weekAlt: 'Week view in the app: 392.95 dollars as a pie chart by category',
    days: 'Orange days went over budget.', daysAlt: 'Bar chart in the app: seven days, two of them orange because they are above 95 dollars',
    trips: 'Every trip keeps its own budget.', tripsAlt: 'Two budgets in the app: Japan and Vietnam, each with a daily amount and its own travellers',
    freeH: 'Free', freeL: ['Two trips, each with its own budget and about 500 expenses', 'Track and settle up with friends', 'Conversion, charts and search', 'Works offline'],
    premH: 'Premium', premL: ['Unlimited budgets and expenses', 'Your own categories'], premN: '$1.99 a month, $14.99 a year or $44.99 once. US prices, the App Store shows yours.',
    made: 'Made by Hannes Duve', imprintT: 'Legal notice', privacyT: 'Privacy',
  },
  de: {
    home: '/de/', other: '/', otherLang: 'en', otherName: 'English',
    store: `https://apps.apple.com/de/app/budget-for-nomads/id${APP_ID}`,
    imprint: 'https://nahtlos.ai/de/impressum/', maker: 'https://nahtlos.ai/de/', privacy: '/de/datenschutz/',
    rate: 173.21, sign: '€', currency: 'EUR',
    yen: (n) => n.toLocaleString('de-DE') + ' ¥', cash: (n, d = 2) => n.toFixed(d).replace('.', ',') + ' €',
    title: 'Budget for Nomads: Abends wissen, was der Tag gekostet hat',
    desc: 'Reisebudget-App für iPhone, iPad und Mac. Preise in Landeswährung eintippen, in Euro sehen, mit Freunden teilen und wissen, was heute noch übrig ist.',
    nav: 'Der Tag in fünf Ausgaben', today: 'Heute', of: (b) => `von ${b} für drei`,
    h1: [['Du zahlst', 'in&nbsp;Yen.'], ['Du denkst', 'in&nbsp;Euro.']],
    sub: 'Budget for Nomads rechnet um, teilt auf und sagt dir abends, was der Tag gekostet hat.',
    cta: 'Im App Store laden', free: 'Kostenlos für iPhone, iPad und Mac',
    s1: 'Du tippst ein, was auf dem Preisschild steht.', r1: 'Die App rechnet um. Den Kurs holt sie sich selbst.',
    s2: 'Jonas löst die Fahrkarten für alle drei.', r2: 'Er tippt es in sein Handy. Du siehst es auf deinem.',
    matcha: 'Und dein Matcha?', inYen: 'Preis in Yen', inCash: 'In Euro',
    rateNote: 'Kurs der Beispielreise: 173,21 ¥ für 1 €. Dein Versuch zählt nicht in die Tagessumme.',
    s3: 'Im Keller hat das Handy kein Netz.', r3: 'Gespeichert ist es trotzdem. Abgeglichen wird, sobald wieder Netz da ist.',
    s4: 'Reicht das Geld heute noch fürs Abendessen?', r4: (spent, b) => `Es reicht. Von euren ${b} sind ${spent} ausgegeben.`,
    s5: 'Jonas zahlt das Essen für alle drei.', r5: 'Die App weiß, wer wem noch etwas schuldet.', you: 'Mia (du)',
    splitAlt: 'Aufteilungen in der App: Linh schuldet Jonas 20,21 Euro, Jonas schuldet Mia 63,37 Euro, Linh schuldet Mia 83,58 Euro', splitCap: 'Stand nach sieben Tagen Japan',
    five: 'Fünfmal bezahlt', ask: 'Und was hat der Tag gekostet?',
    say: (left) => `hat der Tag euch drei gekostet. ${left} bleiben übrig.`,
    heard: (time, name, yen, cash) => `${time} Uhr, ${name}: ${yen} sind ${cash}.`,
    sample: 'Die Reise ist ein Beispiel, die Bildschirme kommen aus der App.',
    todayAlt: 'Tagesansicht der App auf einem iPhone: heute 65,82 Euro. Izakaya, teamLab, Ramen, Metro und Onigiri, jeweils in Euro und darunter in Yen', weekAlt: 'Wochenansicht der App: 341,20 Euro als Tortendiagramm nach Kategorien',
    days: 'Orange Tage lagen über dem Budget.', daysAlt: 'Balkendiagramm der App: sieben Tage, zwei davon orange, weil sie über 95 Euro liegen',
    trips: 'Jede Reise hat ihr eigenes Budget.', tripsAlt: 'Zwei Budgets in der App: Japan und Vietnam, jedes mit Tagesbetrag und eigenen Mitreisenden',
    freeH: 'Kostenlos', freeL: ['Zwei Reisen, jede mit eigenem Budget und rund 500 Ausgaben', 'Mit Freunden eintragen und abrechnen', 'Umrechnung, Diagramme und Suche', 'Funktioniert ohne Netz'],
    premH: 'Premium', premL: ['Beliebig viele Budgets und Ausgaben', 'Eigene Kategorien'], premN: '1,99 € im Monat, 17,99 € im Jahr oder einmalig 49,99 €.',
    made: 'Gemacht von Hannes Duve', imprintT: 'Impressum', privacyT: 'Datenschutz',
  },
};

// Browsers keep pictures for a week. The address changes with the picture, so nobody sees an old one next to new text.
const picture = (l, name) => {
  const file = `/assets/${l}/${name}`, bytes = readFileSync(join(OUT, file));
  return { bytes, src: `${file}?v=${createHash('sha256').update(bytes).digest('hex').slice(0, 8)}` };
};

const APP_PRIVACY = 'https://foodfornomads.com/budget-for-nomads_privacy-policy/';
const out = (href, text, cls = '') => `<a${cls ? ` class="${cls}"` : ''} href="${href}" target="_blank" rel="noopener">${text}</a>`;

const head = (l, t, { path, alt, title, desc }) => `<!doctype html>
<html lang="${l}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${SITE}${path}">
<link rel="alternate" hreflang="${l}" href="${SITE}${path}">
<link rel="alternate" hreflang="${t.otherLang}" href="${SITE}${alt}">
<link rel="alternate" hreflang="x-default" href="${SITE}${l === 'en' ? path : alt}">
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${desc}">
<meta property="og:url" content="${SITE}${path}">
<meta property="og:image" content="${SITE}${picture(l, 'og.jpg').src}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="apple-itunes-app" content="app-id=${APP_ID}">
<meta name="theme-color" content="#0d5a58">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/assets/icon.webp" type="image/webp">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<link rel="preload" href="/assets/instrument-serif.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/schibsted-grotesk.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/scrollcraft.css">
<link rel="stylesheet" href="/page.css">`;

const foot = (l, t, other = t.other) => `<footer class="foot">
  <p>${out(t.maker, t.made)}</p>
  <nav aria-label="${l === 'de' ? 'Rechtliches und Sprache' : 'Legal and language'}">
    ${out(t.imprint, t.imprintT)}
    <a href="${t.privacy}">${t.privacyT}</a>
    <a href="${other}" hreflang="${t.otherLang}" lang="${t.otherLang}">${t.otherName}</a>
  </nav>
</footer>`;

const page = (l, t) => {
  const cash = (yen) => t.cash(yen / t.rate);
  const [onigiri, metro, ramen, teamlab, izakaya] = DAY, budget = t.cash(BUDGET, 0), total = yenOf(DAY);
  const cents = (yen) => Math.round((yen / t.rate) * 100);
  if (DAY.reduce((sum, e) => sum + cents(e.yen), 0) !== cents(total)) throw new Error(`${l}: the five amounts do not add up to the total`);

  const pay = (e, cross, cue, say) => `<div class="slot" data-pay data-yen="${e.yen}" data-time="${e.time}" data-name="${e.name}" data-cross="${cross}">
          <p class="meta" data-sc-cue="${cue}"><span lang="ja">${e.ja}</span> ${e.name}</p>
          <p class="lane" data-sc-cue="${cue}" data-sc-rise="0"><span class="run">${t.yen(e.yen)}</span></p>
          <p class="say" data-sc-cue="${cue}">${say}</p>
        </div>`;
  const got = (e, cue, sayCue, say) => `<div class="slot" data-got>
          <p class="lane" data-sc-cue="${cue}" data-sc-rise="0"><span class="run">${cash(e.yen)}</span></p>
          <p class="say" data-sc-cue="${sayCue}">${say}</p>
        </div>`;
  const A = '0 0.52 0 0.1', Z = '0.5 1 0.1 0';
  // The two halves are read apart, so screen readers get each price with its result in one line instead.
  const pinned = (id, a, b) => `<section id="${id}" data-sc-act="pin" data-sc-span="2">
    <ul class="heard">
      ${[a, b].map(([e, say, result]) => `<li>${t.heard(e.time, e.name, t.yen(e.yen), cash(e.yen))} ${say} ${result}</li>`).join('\n      ')}
    </ul>
    <div data-sc-stage class="stage split" aria-hidden="true">
      <div class="side side--y">
        ${pay(a[0], '0.08 0.30', A, a[1])}
        ${pay(b[0], '0.62 0.84', Z, b[1])}
      </div>
      <div class="side side--e">
        ${got(a[0], A, '0.2 0.52 0.2 0.16', a[2])}
        ${got(b[0], Z, '0.74 1 0.3 0', b[2])}
      </div>
    </div>
  </section>`;
  const img = (name, alt, load = 'loading="lazy"') => {
    const { bytes: b, src } = picture(l, `${name}.webp`); // a lossy WebP keeps its size at byte 26
    return `<img src="${src}" width="${b.readUInt16LE(26) & 0x3fff}" height="${b.readUInt16LE(28) & 0x3fff}" alt="${alt}" ${load}>`;
  };
  const digits = (n) => n.toLocaleString(l === 'de' ? 'de-DE' : 'en-US'), yenSign = '<span aria-hidden="true">¥</span>';
  const list = (items) => `<ul class="plan__list">${items.map((i) => `<li>${i}</li>`).join('')}</ul>`;

  return `${head(l, t, { path: t.home, alt: t.other, title: t.title, desc: t.desc })}
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'MobileApplication', name: 'Budget for Nomads', operatingSystem: 'iOS, macOS', applicationCategory: 'TravelApplication', url: SITE + t.home, installUrl: t.store, inLanguage: l, offers: { '@type': 'Offer', price: '0', priceCurrency: t.currency } })}</script>${l === 'en' ? '\n<script src="/lang.js"></script>' : ''}
</head>
<body>

<div class="chrome tally" data-tally data-off data-sc-verify-state="0">
  <p class="tally__row"><span class="tally__clock" data-clock aria-hidden="true">08:30</span><span class="tally__label">${t.today}</span> <span class="tally__sum" data-sum>${t.cash(0)}</span> <span class="tally__of">${t.of(budget)}</span></p>
  <div class="tally__bar"><i data-bar></i></div>
</div>
<p class="chrome get" data-get>${out(t.store, t.cta, 'cta cta--small')}</p>

<main id="top" data-rate="${t.rate}" data-budget="${BUDGET}" data-sign="${t.sign}">

  <section class="hero" data-sc-act="flow">
    <div class="split">
      <div class="side side--y">
        <span class="glyph glyph--y" data-sc-parallax="2.6" aria-hidden="true">¥</span>
        <p class="mark"><img src="/assets/icon.webp" width="132" height="132" alt="">Budget for Nomads</p>
      </div>
      <div class="side side--e">
        <span class="glyph glyph--e" data-sc-parallax="1.6" aria-hidden="true">${t.sign}</span>
        <div class="hero__sub">
          <p>${t.sub}</p>
          <p class="hero__go">${out(t.store, t.cta, 'cta')} <span>${t.free}</span></p>
        </div>
        <div class="hero__phone"><div class="phone">${img('today', t.todayAlt, 'fetchpriority="high"')}</div></div>
      </div>
      <a class="lang" href="${t.other}" hreflang="${t.otherLang}" lang="${t.otherLang}">${t.otherName}</a>
      <h1 class="hero__h">${t.h1.map(([a, b]) => `<span>${a} <br>${b}</span>`).join(' ')}</h1>
    </div>
  </section>

  <!-- The divider is the navigation: yen on the left, your currency on the right, the clock in between. -->
  <nav class="chrome line" aria-label="${t.nav}" data-line data-off>
    <span class="line__unit line__unit--y" aria-hidden="true">¥</span>
    <span class="line__unit line__unit--e" aria-hidden="true">${t.sign}</span>
    <span class="line__clock" data-clock aria-hidden="true">08:30</span>
  </nav>

  ${pinned('morning', [onigiri, t.s1, t.r1], [metro, t.s2, t.r2])}

  <section id="matcha" class="matcha" data-sc-act="flow">
    <div class="split">
      <div class="side side--y">
        <div class="try" data-sc-in data-sc-stagger="70">
          <h2 class="h">${t.matcha}</h2>
          <label class="try__label" for="yen">${t.inYen}</label>
          <p class="try__field">${l === 'en' ? yenSign : ''}<span class="try__num"><span data-size aria-hidden="true">${digits(MATCHA)}</span><input id="yen" inputmode="numeric" autocomplete="off" maxlength="7" value="${digits(MATCHA)}" aria-describedby="rate"></span>${l === 'de' ? '&nbsp;' + yenSign : ''}</p>
          <p class="note" id="rate">${t.rateNote}</p>
        </div>
      </div>
      <div class="side side--e">
        <div class="try try--out" data-sc-in data-sc-stagger="70">
          <p class="try__label">${t.inCash}</p>
          <output class="try__result" for="yen" data-out>${cash(MATCHA)}</output>
        </div>
      </div>
    </div>
  </section>

  ${pinned('afternoon', [ramen, t.s3, t.r3], [teamlab, t.s4, t.r4(cash(yenOf(DAY.slice(0, 4))), budget)])}

  <section id="dinner" class="dinner" data-sc-act="flow">
    <div class="split">
      <div class="side side--y">
        <div class="slot slot--flow" data-pay data-yen="${izakaya.yen}" data-time="${izakaya.time}" data-name="${izakaya.name}" data-cross="0.34 0.52">
          <p class="meta"><span lang="ja">${izakaya.ja}</span> ${izakaya.name}</p>
          <p class="lane"><span class="run">${t.yen(izakaya.yen)}</span></p>
          <p class="say">${t.s5}</p>
        </div>
        <dl class="shares" data-sc-in data-sc-stagger="70">
          ${[t.you, 'Jonas', 'Linh'].map((n) => `<div><dt>${n}</dt><dd>${t.yen(izakaya.yen / 3)}</dd></div>`).join('\n          ')}
        </dl>
      </div>
      <div class="side side--e">
        <div class="slot slot--flow" data-got>
          <p class="lane"><span class="run">${cash(izakaya.yen)}</span></p>
          <p class="say">${t.r5}</p>
        </div>
        <figure class="shot shot--split" data-sc-reveal="left" data-sc-reveal-at="0.44 0.62">
          ${img('split', t.splitAlt)}
          <figcaption>${t.splitCap}</figcaption>
        </figure>
      </div>
    </div>
  </section>

  <!-- The peak: the divider sweeps over the sum. -->
  <section id="evening" data-sc-act="pin" data-sc-span="2.6">
    <div data-sc-stage class="stage final" data-final>
      <div class="paper">
        <p class="meta" data-sc-cue="0 0.28 0 0.1">${t.five}</p>
        <p class="lane"><span class="run">${t.yen(total)}</span></p>
      </div>
      <div class="teal">
        <div class="dusk" aria-hidden="true"></div>
        <p class="ask" data-sc-cue="0 0.2 0 0.3">${t.ask}</p>
        <div class="result">
          <h2 class="lane"><span class="run">${cash(total)}</span></h2>
          <p class="result__say" data-sc-cue="0.44">${t.say(t.cash(BUDGET - cents(total) / 100))}</p>
          <div class="result__go" data-sc-cue="0.58">
            ${out(t.store, t.cta, 'cta')}
            <span>${t.free}</span>
          </div>
          <p class="facts facts__small" data-sc-cue="0.62">${t.sample}</p>
        </div>
        <div class="phones">
          <div class="phone phone--back">${img('week', t.weekAlt)}</div>
          <div class="phone phone--front">${img('today', t.todayAlt)}</div>
        </div>
      </div>
    </div>
  </section>

  <section class="more" data-sc-act="flow">
    <div class="split">
      <div class="side side--y"><h2 class="h">${t.days}</h2><figure>${img('days', t.daysAlt)}</figure></div>
      <div class="side side--e"><h2 class="h">${t.trips}</h2><figure>${img('trips', t.tripsAlt)}</figure></div>
    </div>
  </section>

  <section class="plans" data-sc-act="flow">
    <div class="split">
      <div class="side side--y"><h2 class="h">${t.freeH}</h2>${list(t.freeL)}</div>
      <div class="side side--e"><h2 class="h">${t.premH}</h2>${list(t.premL)}<p class="note note--teal">${t.premN}</p></div>
    </div>
    <p class="plans__go">${out(t.store, t.cta, 'cta')}</p>
  </section>

</main>

${foot(l, t)}

<script src="/scrollcraft.js"></script>
<script src="/page.js"></script>
</body>
</html>
`;
};

const PRIVACY = {
  en: {
    title: 'Privacy', desc: 'What this website processes and what it does not.',
    body: `<p>This page covers the website budgetfornomads.web.app. The app has ${out(APP_PRIVACY, 'its own privacy policy')}.</p>
<h2>Who is responsible</h2><p>Hannes Duve. Address and email are in the ${out('https://nahtlos.ai/en/impressum/', 'legal notice')}.</p>
<h2>Hosting</h2><p>The website runs on Firebase Hosting by Google. When you open it, Google processes your IP address to deliver the page and to detect abuse, and according to Google keeps it for a few months. This may happen on servers in the USA. The legal basis is Art. 6(1)(f) GDPR: without this the page could not be delivered safely. Details are in ${out('https://firebase.google.com/support/privacy', 'Firebase’s privacy information')}.</p>
<h2>What this website does not do</h2><p>It sets no cookies, stores nothing in your browser, measures no visits and loads nothing from other providers. The amount you type into the matcha field stays in your browser.</p>
<h2>Links</h2><p>The App Store button takes you to Apple. Apple’s privacy policy applies there.</p>
<h2>Your rights</h2><p>You can ask for access, correction, deletion or restriction and object to the processing. You can also complain to a data protection authority.</p>`,
  },
  de: {
    title: 'Datenschutz', desc: 'Was diese Website verarbeitet und was sie weglässt.',
    body: `<p>Diese Seite gilt für die Website budgetfornomads.web.app. Die App hat ${out(APP_PRIVACY, 'eine eigene Datenschutzerklärung')} (englisch).</p>
<h2>Verantwortlich</h2><p>Hannes Duve. Anschrift und E-Mail stehen im ${out('https://nahtlos.ai/de/impressum/', 'Impressum')}.</p>
<h2>Hosting</h2><p>Die Website läuft auf Firebase Hosting von Google. Beim Aufruf verarbeitet Google deine IP-Adresse, um die Seite auszuliefern und Missbrauch zu erkennen, und speichert sie laut eigener Angabe einige Monate. Das kann auf Servern in den USA geschehen. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO: Ohne das ließe sich die Seite nicht sicher ausliefern. Mehr dazu in den ${out('https://firebase.google.com/support/privacy', 'Datenschutzhinweisen von Firebase')}.</p>
<h2>Was diese Website weglässt</h2><p>Sie setzt keine Cookies, speichert nichts in deinem Browser, misst keine Besuche und lädt nichts von anderen Anbietern. Der Betrag, den du ins Matcha-Feld tippst, bleibt in deinem Browser.</p>
<h2>Links</h2><p>Der Knopf zum App Store führt zu Apple. Dort gilt die Datenschutzerklärung von Apple.</p>
<h2>Deine Rechte</h2><p>Du kannst Auskunft, Berichtigung, Löschung oder Einschränkung verlangen und der Verarbeitung widersprechen. Du kannst dich auch bei einer Datenschutzbehörde beschweren.</p>`,
  },
};

const plain = (l, t, p, path, alt) => `${head(l, t, { path, alt, title: `${p.title} · Budget for Nomads`, desc: p.desc })}
</head>
<body class="plain">
<main>
<p class="mark"><a href="${t.home}"><img src="/assets/icon.webp" width="132" height="132" alt="">Budget for Nomads</a></p>
<h1 class="h">${p.title}</h1>
${p.body}
</main>
${foot(l, t, alt)}
</body>
</html>
`;

const save = (path, text) => { const f = join(OUT, path); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, text); };
save('index.html', page('en', LANGS.en));
save('de/index.html', page('de', LANGS.de));
save('privacy/index.html', plain('en', LANGS.en, PRIVACY.en, '/privacy/', '/de/datenschutz/'));
save('de/datenschutz/index.html', plain('de', LANGS.de, PRIVACY.de, '/de/datenschutz/', '/privacy/'));
save('404.html', plain('en', LANGS.en, { title: 'Page not found', desc: 'This page does not exist.', body: '<p>This page does not exist. <a href="/">Go to the start page</a></p>\n<p lang="de">Diese Seite gibt es nicht. <a href="/de/">Zur Startseite</a></p>' }, '/', '/de/').replace(/<link rel="(canonical|alternate)"[^>]*>\n/g, '').replace('<meta name="theme-color"', '<meta name="robots" content="noindex">\n<meta name="theme-color"'));
save('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
save('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['/', '/de/', '/privacy/', '/de/datenschutz/'].map((p) => `  <url><loc>${SITE}${p}</loc></url>`).join('\n')}\n</urlset>\n`);
console.log('built');
