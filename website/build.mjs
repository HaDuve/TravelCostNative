// Writes the English and German pages from one template: node build.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'public');
const SITE = 'https://budgetfornomads.web.app';
const APP_ID = '6446042796';

const LANGS = {
  en: {
    home: '/', other: '/de/', otherLang: 'de', otherName: 'Deutsch',
    store: `https://apps.apple.com/us/app/budget-for-nomads/id${APP_ID}`,
    imprint: 'https://nahtlos.ai/en/impressum/', maker: 'https://nahtlos.ai/en/', privacy: '/privacy/',
    yen: (n) => '¥' + n.toLocaleString('en-US'), eur: (s) => '€' + s,
    title: 'Budget for Nomads: know every evening what the day cost',
    desc: 'Travel budget app for iPhone and iPad. Type prices in local currency, see them in yours, split them with friends and know what is left for today.',
    nav: 'The day in five expenses', today: 'Today', of: 'of €95',
    h1: ['You pay in&nbsp;yen.', 'You think in&nbsp;euros.'],
    sub: 'Budget for Nomads converts it, splits it and tells you every evening what the day cost.',
    cta: 'Get it on the App Store', free: 'Free for iPhone and iPad',
    s1: 'You type what the price tag says.', r1: 'The app converts it and looks up the rate for you.',
    s2: 'Jonas buys the tickets for all three.', r2: 'He types it into his phone. You see it on yours.',
    matcha: 'And your matcha?', inYen: 'Price in yen', inEur: 'In euros',
    rate: 'Rate on this sample trip: ¥173.21 to €1. Your try does not count towards the day.',
    priceAlt: 'Input field in the app: price in yen 1500, next to it 8.66 euros', priceCap: '¥1,500 in the app',
    s3: 'No signal down in the basement.', r3: 'It is saved anyway and syncs once you are back online.',
    s4: 'Is there enough left for dinner?', r4: 'There is. You have spent €43.30 of €95.',
    s5: 'Jonas pays for all three.', r5: 'The app knows who still owes whom.',
    splitAlt: 'Splits in the app: Linh owes Jonas 37.15 euros, Jonas owes Mia 48.04 euros, Linh owes Mia 85.19 euros', splitCap: 'After seven days in Japan',
    five: 'Paid five times', ask: 'And what did the day cost?',
    say: 'is what the day cost. €29.18 left over.',
    sample: 'The trip is an example. The screens are from the app.',
    todayAlt: 'Day view in the app: 65.82 euros, with izakaya, teamLab, ramen, metro and onigiri', weekAlt: 'Week view in the app: 342.53 euros as a pie chart by category',
    days: 'Orange days went over budget.', daysAlt: 'Bar chart in the app: seven days, two of them orange because they are above 95 euros',
    trips: 'Every trip keeps its own budget.', tripsAlt: 'Three budgets in the app: Japan, Vietnam and Portugal, each with a daily amount and its own travellers',
    freeH: 'Free', freeL: ['Two budgets, about 500 expenses each', 'Track and settle up with friends', 'Conversion, charts and search', 'Works offline'],
    premH: 'Premium', premL: ['Unlimited budgets and expenses', 'Your own categories'], premN: 'Monthly, yearly or once. The App Store shows the price in your currency.',
    made: 'Made by Hannes Duve', imprintT: 'Legal notice', privacyT: 'Privacy', appPrivacyT: 'Privacy in the app',
  },
  de: {
    home: '/de/', other: '/', otherLang: 'en', otherName: 'English',
    store: `https://apps.apple.com/de/app/budget-for-nomads/id${APP_ID}`,
    imprint: 'https://nahtlos.ai/de/impressum/', maker: 'https://nahtlos.ai/de/', privacy: '/de/datenschutz/',
    yen: (n) => n.toLocaleString('de-DE') + ' ¥', eur: (s) => s.replace('.', ',') + ' €',
    title: 'Budget for Nomads: Abends wissen, was der Tag gekostet hat',
    desc: 'Reisebudget-App für iPhone und iPad. Preise in Landeswährung eintippen, in Euro sehen, mit Freunden teilen und wissen, was heute noch übrig ist.',
    nav: 'Der Tag in fünf Ausgaben', today: 'Heute', of: 'von 95 €',
    h1: ['Du zahlst in&nbsp;Yen.', 'Du denkst in&nbsp;Euro.'],
    sub: 'Budget for Nomads rechnet um, teilt auf und sagt dir abends, was der Tag gekostet hat.',
    cta: 'Im App Store laden', free: 'Kostenlos für iPhone und iPad',
    s1: 'Du tippst ein, was auf dem Preisschild steht.', r1: 'Die App rechnet um. Den Kurs holt sie sich selbst.',
    s2: 'Jonas löst die Fahrkarten für alle drei.', r2: 'Er tippt es in sein Handy. Du siehst es auf deinem.',
    matcha: 'Und dein Matcha?', inYen: 'Preis in Yen', inEur: 'In Euro',
    rate: 'Kurs der Beispielreise: 173,21 ¥ für 1 €. Dein Versuch zählt nicht in die Tagessumme.',
    priceAlt: 'Eingabefeld der App: Preis in Yen 1500, daneben 8,66 Euro', priceCap: '1.500 ¥ in der App',
    s3: 'Im Keller hat das Handy kein Netz.', r3: 'Gespeichert ist es trotzdem. Abgeglichen wird, sobald wieder Netz da ist.',
    s4: 'Reicht das Geld heute noch fürs Abendessen?', r4: 'Es reicht. Von 95 € sind 43,30 € ausgegeben.',
    s5: 'Jonas zahlt das Essen für alle drei.', r5: 'Die App weiß, wer wem noch etwas schuldet.',
    splitAlt: 'Aufteilungen in der App: Linh schuldet Jonas 37,15 Euro, Jonas schuldet Mia 48,04 Euro, Linh schuldet Mia 85,19 Euro', splitCap: 'Stand nach sieben Tagen Japan',
    five: 'Fünfmal bezahlt', ask: 'Und was hat der Tag gekostet?',
    say: 'hat der Tag gekostet. 29,18 € bleiben übrig.',
    sample: 'Die Reise ist ein Beispiel, die Bildschirme kommen aus der App.',
    todayAlt: 'Tagesansicht der App: 65,82 Euro, mit Izakaya, teamLab, Ramen, Metro und Onigiri', weekAlt: 'Wochenansicht der App: 342,53 Euro als Tortendiagramm nach Kategorien',
    days: 'Orange Tage lagen über dem Budget.', daysAlt: 'Balkendiagramm der App: sieben Tage, zwei davon orange, weil sie über 95 Euro liegen',
    trips: 'Jede Reise hat ihr eigenes Budget.', tripsAlt: 'Drei Budgets in der App: Japan, Vietnam und Portugal, jedes mit Tagesbetrag und eigenen Mitreisenden',
    freeH: 'Kostenlos', freeL: ['Zwei Budgets mit je rund 500 Ausgaben', 'Mit Freunden eintragen und abrechnen', 'Umrechnung, Diagramme und Suche', 'Funktioniert ohne Netz'],
    premH: 'Premium', premL: ['Beliebig viele Budgets und Ausgaben', 'Eigene Kategorien'], premN: 'Monatlich, jährlich oder einmalig. Den Preis zeigt dir der App Store.',
    made: 'Gemacht von Hannes Duve', imprintT: 'Impressum', privacyT: 'Datenschutz', appPrivacyT: 'Datenschutz in der App',
  },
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
<meta property="og:image" content="${SITE}/assets/${l}/og.jpg">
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
    ${out(APP_PRIVACY, t.appPrivacyT)}
    <a href="${other}" hreflang="${t.otherLang}" lang="${t.otherLang}">${t.otherName}</a>
  </nav>
</footer>`;

const page = (l, t) => {
  const pay = (yen, time, name, ja, cross, cue, say) => `<div class="slot" data-pay data-yen="${yen}" data-time="${time}" data-name="${name}" data-cross="${cross}">
          <p class="meta" data-sc-cue="${cue}"><span lang="ja">${ja}</span> ${name}</p>
          <p class="lane" data-sc-cue="${cue}" data-sc-rise="0"><span class="run">${t.yen(yen)}</span></p>
          <p class="say" data-sc-cue="${cue}">${say}</p>
        </div>`;
  const got = (eur, cue, sayCue, say) => `<div class="slot" data-got>
          <p class="lane" data-sc-cue="${cue}" data-sc-rise="0"><span class="run">${t.eur(eur)}</span></p>
          <p class="say" data-sc-cue="${sayCue}">${say}</p>
        </div>`;
  const A = '0 0.52 0 0.1', Z = '0.5 1 0.1 0';
  const pinned = (id, a, b, ra, rb) => `<section id="${id}" data-sc-act="pin" data-sc-span="2.8">
    <div data-sc-stage class="stage split">
      <div class="side side--y">
        ${pay(...a.slice(0, 4), '0.08 0.30', A, a[4])}
        ${pay(...b.slice(0, 4), '0.62 0.84', Z, b[4])}
      </div>
      <div class="side side--e">
        ${got(ra[0], A, '0.2 0.52 0.2 0.16', ra[1])}
        ${got(rb[0], Z, '0.74 1 0.3 0', rb[1])}
      </div>
    </div>
  </section>`;
  const img = (name, w, h, alt) => `<img src="/assets/${l}/${name}.webp" width="${w}" height="${h}" alt="${alt}" loading="lazy">`;
  const list = (items) => `<ul class="plan__list">${items.map((i) => `<li>${i}</li>`).join('')}</ul>`;
  const slip = (n, par, ja, yen) => `<p class="slip slip--${n}" data-sc-parallax="${par}"><span lang="ja">${ja}</span><b>${t.yen(yen)}</b></p>`;

  return `${head(l, t, { path: t.home, alt: t.other, title: t.title, desc: t.desc })}
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'MobileApplication', name: 'Budget for Nomads', operatingSystem: 'iOS', applicationCategory: 'TravelApplication', url: SITE + t.home, installUrl: t.store, inLanguage: l, offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' } })}</script>${l === 'en' ? '\n<script src="/lang.js"></script>' : ''}
<noscript><style>[data-sc-cue],[data-sc-in],[data-sc-stagger]>*{opacity:1!important;transform:none!important}.slot{position:static!important;grid-template-rows:auto auto auto!important;padding-block:3rem}.stage:not(.final){height:auto!important}.final{position:relative;height:100vh;height:100svh;overflow:hidden;--k:1;--rise:1}.ask{display:none}.chrome{display:none!important}</style></noscript>
</head>
<body>

<!-- The divider is the navigation: yen on the left, euros on the right, the clock in between. -->
<nav class="chrome line" aria-label="${t.nav}" data-line>
  <span class="line__unit line__unit--y" aria-hidden="true">¥</span>
  <span class="line__unit line__unit--e" aria-hidden="true">€</span>
  <span class="line__clock" data-clock aria-hidden="true">08:30</span>
</nav>
<div class="chrome tally" data-tally data-sc-verify-state="0">
  <p class="tally__row"><span class="tally__clock" data-clock aria-hidden="true">08:30</span><span class="tally__label">${t.today}</span> <span class="tally__sum" data-sum>${t.eur('0.00')}</span> <span class="tally__of">${t.of}</span></p>
  <div class="tally__bar"><i data-bar></i></div>
</div>
<p class="chrome get" data-get>${out(t.store, t.cta, 'cta cta--small')}</p>

<main id="top">

  <section class="hero" data-sc-act="flow">
    <div class="split">
      <div class="side side--y">
        <span class="glyph glyph--y" data-sc-parallax="2.6" aria-hidden="true">¥</span>
        <p class="mark"><img src="/assets/icon.webp" width="132" height="132" alt="">Budget for Nomads</p>
        <div class="slips" aria-hidden="true">
          ${slip(5, -0.8, '居酒屋', 3900)}
          ${slip(4, -1.5, 'チームラボ', 4200)}
          ${slip(3, -2.2, 'ラーメン', 1960)}
          ${slip(1, -3.2, 'おにぎり', 540)}
        </div>
      </div>
      <div class="side side--e">
        <span class="glyph glyph--e" data-sc-parallax="1.6" aria-hidden="true">€</span>
        <div class="hero__sub">
          <p>${t.sub}</p>
          <p class="hero__go">${out(t.store, t.cta, 'cta')} <span>${t.free}</span></p>
        </div>
      </div>
      <a class="lang" href="${t.other}" hreflang="${t.otherLang}" lang="${t.otherLang}">${t.otherName}</a>
      <h1 class="hero__h"><span>${t.h1[0]}</span> <span>${t.h1[1]}</span></h1>
    </div>
  </section>

  ${pinned('morning', [540, '9:00', 'Onigiri', 'おにぎり', t.s1], [800, '10:00', 'Metro', 'メトロ', t.s2], ['3.12', t.r1], ['4.62', t.r2])}

  <section id="matcha" class="matcha" data-sc-act="flow">
    <div class="split">
      <div class="side side--y">
        <div class="try" data-sc-in data-sc-stagger="70">
          <h2 class="h">${t.matcha}</h2>
          <label class="try__label" for="yen">${t.inYen}</label>
          <p class="try__field"><input id="yen" inputmode="numeric" autocomplete="off" maxlength="7" value="1500" aria-describedby="rate"><span aria-hidden="true">¥</span></p>
          <p class="note" id="rate">${t.rate}</p>
        </div>
      </div>
      <div class="side side--e">
        <div class="try try--out" data-sc-in data-sc-stagger="70">
          <p class="try__label">${t.inEur}</p>
          <output class="try__result" for="yen" data-out>${t.eur('8.66')}</output>
        </div>
        <figure class="shot" data-sc-reveal="left" data-sc-reveal-at="0.3 0.52">
          ${img('price', 640, 290, t.priceAlt)}
          <figcaption>${t.priceCap}</figcaption>
        </figure>
      </div>
    </div>
  </section>

  ${pinned('afternoon', [1960, '13:00', 'Ramen', 'ラーメン', t.s3], [4200, '15:00', 'teamLab', 'チームラボ', t.s4], ['11.32', t.r3], ['24.25', t.r4])}

  <section id="dinner" class="dinner" data-sc-act="flow">
    <div class="split">
      <div class="side side--y">
        <div class="slot slot--flow" data-pay data-yen="3900" data-time="19:00" data-name="Izakaya" data-cross="0.34 0.52">
          <p class="meta"><span lang="ja">居酒屋</span> Izakaya</p>
          <p class="lane"><span class="run">${t.yen(3900)}</span></p>
          <p class="say">${t.s5}</p>
        </div>
        <dl class="shares" data-sc-in data-sc-stagger="70">
          ${['Mia', 'Jonas', 'Linh'].map((n) => `<div><dt>${n}</dt><dd>${t.yen(1300)}</dd></div>`).join('\n          ')}
        </dl>
      </div>
      <div class="side side--e">
        <div class="slot slot--flow" data-got>
          <p class="lane"><span class="run">${t.eur('22.52')}</span></p>
          <p class="say">${t.r5}</p>
        </div>
        <figure class="shot shot--split" data-sc-reveal="left" data-sc-reveal-at="0.44 0.62">
          ${img('split', 960, 500, t.splitAlt)}
          <figcaption>${t.splitCap}</figcaption>
        </figure>
      </div>
    </div>
  </section>

  <!-- The peak: the divider sweeps over the sum. -->
  <section id="evening" data-sc-act="pin" data-sc-span="3.6">
    <div data-sc-stage class="stage final" data-final>
      <div class="paper">
        <p class="meta" data-sc-cue="0 0.28 0 0.1">${t.five}</p>
        <p class="lane"><span class="run">${t.yen(11400)}</span></p>
      </div>
      <div class="teal">
        <div class="dusk" aria-hidden="true"></div>
        <p class="ask" data-sc-cue="0 0.2 0 0.3">${t.ask}</p>
        <div class="result">
          <h2 class="lane"><span class="run">${t.eur('65.82')}</span></h2>
          <p class="result__say" data-sc-cue="0.44">${t.say}</p>
          <div class="result__go" data-sc-cue="0.58">
            ${out(t.store, t.cta, 'cta')}
            <span>${t.free}</span>
          </div>
          <p class="facts facts__small" data-sc-cue="0.62">${t.sample}</p>
        </div>
        <div class="phones">
          <div class="phone phone--back">${img('week', 720, 1301, t.weekAlt)}</div>
          <div class="phone phone--front">${img('today', 840, 1731, t.todayAlt)}</div>
        </div>
      </div>
    </div>
  </section>

  <section class="more" data-sc-act="flow">
    <div class="split">
      <div class="side side--y"><h2 class="h">${t.days}</h2><figure>${img('days', 960, 747, t.daysAlt)}</figure></div>
      <div class="side side--e"><h2 class="h">${t.trips}</h2><figure>${img('trips', 840, 1106, t.tripsAlt)}</figure></div>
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
