/* Motion that belongs to this page. The engine (scrollcraft.js) stays untouched.
   Every amount goes through the divider: it leaves in yen on the left and comes
   out in euros on the right. At the end the divider sweeps over the sum. */
(function () {
  'use strict';
  ScrollCraft.mount(document.body);

  var RATE = 173.21;   // rate of the sample trip, as in the app screens
  var BUDGET = 95;     // daily budget of the sample trip
  var END = 20 * 60 + 12;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var clamp = function (x) { return x < 0 ? 0 : x > 1 ? 1 : x; };
  var ramp = function (p, a, b) { return clamp((p - a) / (b - a)); };
  var ease = function (t) { return t * t * (3 - 2 * t); };
  var de = document.documentElement.lang === 'de';
  var euro = new Intl.NumberFormat(de ? 'de-DE' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  var money = function (v) { return de ? euro.format(v) + ' €' : '€' + euro.format(v); };
  var clock = function (m) { m = Math.round(m); return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + m % 60).slice(-2); };

  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var narrow = matchMedia('(max-width: 860px)');

  var got = $$('[data-got]');
  var pays = $$('[data-pay]').map(function (el, i) {
    var w = el.dataset.cross.split(' ').map(Number);
    var t = el.dataset.time.split(':').map(Number);
    return {
      act: el.closest('[data-sc-act]'), a: w[0], b: w[1], yen: +el.dataset.yen, name: el.dataset.name,
      min: t[0] * 60 + t[1], out: $('.run', el), into: $('.run', got[i]), t: 0, y0: 0, y1: 0, link: null
    };
  });

  var line = $('[data-line]'), beads = $$('[data-clock]'), bead = $('.line__clock');
  var tally = $('[data-tally]'), sumEl = $('[data-sum]'), bar = $('[data-bar]');
  var last = $('#evening'), stage = $('[data-final]'), get = $('[data-get]');
  var vh = 0, vw = 0, lastTop = 0, lastTravel = 1, keys = [];

  // ---- The divider is the navigation: one dot per expense -----------------
  pays.forEach(function (p) {
    var a = document.createElement('a');
    a.href = '#' + p.act.id;
    a.setAttribute('aria-label', clock(p.min) + (de ? ' Uhr, ' : ', ') + p.name);
    a.addEventListener('click', function (e) {
      e.preventDefault();
      scrollTo({ top: p.y1 + vh * 0.06, behavior: reduce ? 'auto' : 'smooth' });
    });
    line.appendChild(a);
    p.link = a;
  });
  var spot = function (min) { return 0.12 + 0.76 * (min - 510) / (END - 510); };

  function measure() {
    vh = innerHeight; vw = document.documentElement.clientWidth;
    pays.forEach(function (p) {
      var top = p.act.getBoundingClientRect().top + scrollY, h = p.act.offsetHeight;
      var at = p.act.dataset.scAct === 'pin'
        ? function (q) { return top + (h - vh) * q; }
        : function (q) { return top - vh + (h + vh) * q; };
      p.y0 = at(p.a); p.y1 = at(p.b);
      p.link.style.top = spot(p.min) * 100 + '%';
    });
    lastTop = last.getBoundingClientRect().top + scrollY;
    lastTravel = Math.max(last.offsetHeight - vh, 1);
    keys = [[0, 510]].concat(pays.map(function (p) { return [(p.y0 + p.y1) / 2, p.min]; }), [[lastTop, END]]);
    draw();
  }

  function timeAt(y) {
    for (var i = 1; i < keys.length; i++) {
      if (y <= keys[i][0]) return keys[i - 1][1] + (keys[i][1] - keys[i - 1][1]) * clamp((y - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]));
    }
    return END;
  }

  function draw() {
    var y = scrollY, sum = 0, col = narrow.matches;
    pays.forEach(function (p) {
      var t = p.t = ease(clamp((y - p.y0) / (p.y1 - p.y0)));
      sum += p.yen * t;
      if (reduce) { p.into.style.opacity = t; }
      else {
        var d = (t * 104).toFixed(2), r = ((t - 1) * 104).toFixed(2);
        p.out.style.transform = col ? 'translate3d(0,' + d + '%,0)' : 'translate3d(' + d + '%,0,0)';
        p.into.style.transform = col ? 'translate3d(0,' + r + '%,0)' : 'translate3d(' + r + '%,0,0)';
      }
      p.link.toggleAttribute('data-done', t > 0.5);
    });
    sum /= RATE;

    var q = clamp((y - lastTop) / lastTravel);
    var k = reduce ? (q > 0.28 ? 1 : 0) : ease(ramp(q, 0.16, 0.44));
    var rise = ease(ramp(q, 0.34, 0.64));
    stage.style.setProperty('--k', k.toFixed(4));
    stage.style.setProperty('--rise', rise.toFixed(4));

    var now = clock(timeAt(y));
    beads.forEach(function (b) { if (b.textContent !== now) b.textContent = now; });
    bead.style.transform = 'translate3d(0,' + (spot(timeAt(y)) * vh).toFixed(1) + 'px,0)';
    line.style.transform = 'translate3d(' + (-vw / 2 * k).toFixed(1) + 'px,0,0)';
    line.style.visibility = k > 0.995 ? 'hidden' : 'visible';

    var s = money(sum);
    if (sumEl.textContent !== s) sumEl.textContent = s;
    bar.style.transform = 'scaleX(' + clamp(sum / BUDGET).toFixed(4) + ')';
    tally.toggleAttribute('data-off', q > 0.1);
    get.toggleAttribute('data-on', y > vh * 0.75 && q < 0.1);
    tally.setAttribute('data-sc-verify-state', [s, now, k.toFixed(2), rise.toFixed(2)].join('|'));
    tally.setAttribute('data-sc-verify-hold', q > 0.72 ? 'true' : 'false');
  }

  var queued = false;
  addEventListener('scroll', function () {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () { queued = false; draw(); });
  }, { passive: true });
  addEventListener('resize', measure);
  addEventListener('load', measure);
  if (document.fonts) document.fonts.ready.then(measure);
  measure();

  // ---- Matcha: uses the same rate -----------------------------------------
  var yen = $('#yen'), out = $('[data-out]');
  yen.addEventListener('input', function () {
    var clean = yen.value.replace(/\D/g, '');
    if (clean !== yen.value) yen.value = clean;
    out.textContent = money((+clean || 0) / RATE);
  });

  // ---- Keyboard: show the closing links before they get focus --------------
  last.addEventListener('focusin', function () {
    if ((scrollY - lastTop) / lastTravel < 0.8) scrollTo({ top: lastTop + lastTravel * 0.95, behavior: 'instant' });
  });
})();
