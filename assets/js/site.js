/* Site behaviour: theme, navigation, scroll-spy, publication filtering,
   BibTeX copy, and the Google Scholar metric overlay.
   Vanilla JS, no dependencies, progressive — the page is complete without it. */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ── Theme ─────────────────────────────────────────────── */
  var toggle = $('#theme-toggle');
  function isDark() { return document.documentElement.getAttribute('data-theme') === 'dark'; }
  function syncToggle() {
    if (!toggle) return;
    var d = isDark();
    toggle.setAttribute('aria-pressed', d ? 'true' : 'false');
  }
  function stored() {
    try { var t = localStorage.getItem('theme'); return t === 'dark' || t === 'light' ? t : null; }
    catch (e) { return null; }
  }
  if (toggle) {
    syncToggle();
    toggle.addEventListener('click', function () {
      var next = isDark() ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem('theme', next); } catch (e) {}
      syncToggle();
    });
  }
  if (window.matchMedia) {
    var os = window.matchMedia('(prefers-color-scheme: dark)');
    var follow = function () {
      if (stored()) return;                       // an explicit choice wins
      document.documentElement.setAttribute('data-theme', os.matches ? 'dark' : 'light');
      syncToggle();
    };
    if (os.addEventListener) os.addEventListener('change', follow);
    else if (os.addListener) os.addListener(follow);
  }

  /* ── Mobile navigation ─────────────────────────────────── */
  var bar = $('.topbar'), nav = $('#nav'), navToggle = $('#nav-toggle');
  if (bar && nav && navToggle) {
    var menuOpen = function () { return nav.classList.contains('is-open'); };
    var setMenu = function (open) {
      nav.classList.toggle('is-open', open);
      navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (!open) return;
      // The bar is taller than usual when large text wraps it onto two lines.
      nav.style.setProperty('--bar', bar.clientHeight + 'px');
      nav.scrollTop = 0;
    };
    navToggle.addEventListener('click', function () { setMenu(!menuOpen()); });
    // The menu covers part of the page, so following a link, tapping or tabbing
    // outside the bar, and Escape all close it.
    bar.addEventListener('click', function (e) {
      if (menuOpen() && e.target.closest('a')) setMenu(false);
    });
    // Not click: iPhones may not send one for a tap on plain text.
    document.addEventListener('pointerdown', function (e) {
      if (menuOpen() && !bar.contains(e.target)) setMenu(false);
    });
    bar.addEventListener('focusout', function (e) {
      if (menuOpen() && e.relatedTarget && !bar.contains(e.relatedTarget)) setMenu(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || !menuOpen()) return;
      setMenu(false);
      navToggle.focus();
    });
  }

  /* ── Scroll-spy over the section index ─────────────────── */
  var spyLinks = $$('[data-spy] a[href^="#"]');
  var spyIds = spyLinks.map(function (a) { return a.getAttribute('href'); });
  var spied = spyIds.map(function (id) { return document.getElementById(id.slice(1)); });
  if (spied.length && spied.every(Boolean)) {
    var landing = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    var followed = -1;       // the link last followed, for as long as it applies
    var arrivedAt = 0;       // the scroll position where it put the page
    var jumping = false;     // the page is still on its way there
    var byHand = false;      // and the visitor is scrolling or pressing keys too
    var jumpTimer = 0, jumpBy = 0, spyQueued = false;

    var pageEnd = function () { return document.documentElement.scrollHeight - window.innerHeight; };
    var landingOf = function (s) { return s.getBoundingClientRect().top + window.pageYOffset - landing; };

    // The section the scroll position points at. Each takes over shortly before
    // its heading reaches the top of the window. In a tall window the last few
    // never get there, or only just, so they share out the scrolling that is left.
    var sectionHere = function () {
      var y = window.pageYOffset, end = pageEnd(), stops = spied.map(landingOf);
      var count = stops.length, last = stops[count - 1], from = 0, sharing = 0, before = 0, here = -1;
      stops.forEach(function (stop, i) {
        if (stop <= end - 150 * (count - 1 - i)) { from = stop; sharing = i + 1; }
      });
      stops.forEach(function (stop, i) {
        if (i >= sharing) stop = from + (stop - from) * (end - from) / (last - from);
        if (y >= stop - Math.min(window.innerHeight / 4, (stop - before) / 2)) here = i;
        before = stop;
      });
      return here;
    };
    var mark = function (now) {
      spyLinks.forEach(function (a, i) { a.classList.toggle('is-current', i === now); });
    };
    var update = function () {
      spyQueued = false;
      if (jumping && !byHand) return;
      var here = sectionHere();
      // On arrival a followed link keeps the highlight until the position agrees
      // with it, or the visitor has scrolled well past it.
      if (!jumping && (here <= followed || window.pageYOffset > arrivedAt + 100)) followed = -1;
      mark(jumping || followed < 0 ? here : followed);
    };
    var atFollowed = function () {
      return Math.abs(Math.min(landingOf(spied[followed]), pageEnd()) - window.pageYOffset) < 16;
    };
    // The jump has arrived, or something cut it short.
    var arrive = function () {
      window.clearTimeout(jumpTimer);
      jumping = false;
      arrivedAt = window.pageYOffset;
      if (followed >= 0 && !atFollowed()) followed = -1;
      update();
    };
    var arriveIn = function (ms) {
      window.clearTimeout(jumpTimer);
      jumpTimer = window.setTimeout(arrive, Math.min(ms, jumpBy - Date.now()));
    };
    var jump = function (hash) {
      followed = spyIds.indexOf(hash);
      jumping = followed >= 0 && !atFollowed();
      byHand = false;
      jumpBy = Date.now() + 3000;      // longer than any jump takes
      if (jumping) arriveIn(1000);     // time for the page to start moving
      else arrive();
    };
    document.addEventListener('click', function (e) {
      var a = e.target.closest('a[href^="#"]');
      if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
      jump(a.getAttribute('href'));
      if (jumping) mark(followed);
    });
    ['hashchange', 'load'].forEach(function (t) {
      window.addEventListener(t, function () { jump(window.location.hash); });
    });
    ['scroll', 'resize'].forEach(function (t) {
      window.addEventListener(t, function () {
        if (jumping && atFollowed()) arrive();
        else if (jumping) arriveIn(400);     // stopped short, unless it scrolls again
        if (spyQueued) return;
        spyQueued = true;
        window.requestAnimationFrame(update);
      }, { passive: true });
    });
    // These may or may not stop a jump that is under way. Follow the position
    // until the page comes to rest, there or somewhere else.
    ['wheel', 'touchmove', 'keydown'].forEach(function (t) {
      window.addEventListener(t, function () { byHand = jumping; }, { passive: true });
    });
    jump(window.location.hash);
  }

  /* ── Reveal on scroll (opt-in via .reveal) ─────────────── */
  var reveals = $$('.reveal');
  if (reveals.length && 'IntersectionObserver' in window && !reduced) {
    var ro = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); ro.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.04 });
    reveals.forEach(function (r) { ro.observe(r); });
  } else {
    reveals.forEach(function (r) { r.classList.add('is-in'); });
  }

  /* ── Publication filtering ─────────────────────────────── */
  var items = $$('.pub');
  var countEl = $('#pub-count');
  var state = { topic: 'all', kind: 'all' };

  function applyFilter() {
    var shown = 0;
    items.forEach(function (li) {
      var topics = (li.getAttribute('data-topics') || '').split(/\s+/);
      var kind = li.getAttribute('data-kind') || '';
      var ok = (state.topic === 'all' || topics.indexOf(state.topic) >= 0) &&
               (state.kind === 'all' || kind === state.kind);
      li.hidden = !ok;
      if (ok) shown++;
    });
    if (countEl) {
      countEl.textContent = shown === items.length
        ? items.length + ' publications'
        : shown + ' of ' + items.length + ' publications';
    }
    var empty = $('#pub-empty');
    if (empty) empty.hidden = shown > 0;
  }

  $$('[data-filter]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var group = btn.getAttribute('data-filter');   // 'topic' | 'kind'
      var value = btn.getAttribute('data-value');
      state[group] = value;
      $$('[data-filter="' + group + '"]').forEach(function (b) {
        var on = b === btn;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      applyFilter();
    });
  });
  if (items.length) applyFilter();

  /* ── BibTeX disclosure + copy ──────────────────────────── */
  $$('[data-bib-toggle]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var wrap = btn.closest('.pub').querySelector('.pub-bib');
      if (!wrap) return;
      var open = wrap.hidden;
      wrap.hidden = !open;
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  });

  var toast = $('#toast'), toastTimer = null;
  function notify(msg) {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('is-up');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove('is-up'); }, 2000);
  }
  $$('[data-bib-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var pre = btn.closest('.pub-bib').querySelector('pre');
      if (!pre) return;
      var text = pre.textContent;
      var done = function () { notify('BibTeX copied'); };
      var fail = function () { notify('Select the text to copy'); };
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(done, fail);
      } else {
        var ta = document.createElement('textarea');
        ta.value = text; ta.style.cssText = 'position:fixed;opacity:0';
        document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy') ? done() : fail(); } catch (e) { fail(); }
        document.body.removeChild(ta);
      }
    });
  });

  /* ── Google Scholar overlay ────────────────────────────────
     A GitHub Action tries to refresh assets/data/scholar.json every day, but
     Google Scholar refuses most requests, so the page shows the file's date.
     When present it supersedes the numbers written into the HTML.
     Titles are matched exactly as scripts/refresh_citations.py does it, so the
     page and the README show the same counts. */
  function tokens(s) {
    var out = Object.create(null);
    String(s || '').toLowerCase().split(/[^a-z0-9]+/).forEach(function (w) { if (w) out[w] = 1; });
    return out;
  }
  function similarity(a, b) {
    var ta = tokens(a), tb = tokens(b), inter = 0, union = 0, k;
    for (k in ta) { union++; if (tb[k]) inter++; }
    for (k in tb) if (!ta[k]) union++;
    return union ? inter / union : 0;
  }

  function applyScholar(data) {
    var m = data.metrics || {};
    $$('[data-metric]').forEach(function (el) {
      var key = el.getAttribute('data-metric');
      // The publication count belongs to the list rendered below it, not to
      // Scholar's index — overriding it here put two different numbers for the
      // same word on one screen.
      if (key === 'publications') return;
      if (m[key] && typeof m[key].all === 'number') {
        el.textContent = m[key].all;
        var card = el.closest('[data-metric-card]');
        if (card && m.since_year) card.title = m[key].since + ' since ' + m.since_year;
      }
    });

    // A paper can stand in the publication list and in the Research timeline.
    items.concat($$('.yr-pubs > li, .yr-papers > li')).forEach(function (li) {
      var title = li.getAttribute('data-title') || (li.querySelector('.pub-title, .yr-title') || {}).textContent;
      var badge = li.querySelector('[data-cites]');
      var best = null, score = 0;
      // Scholar can list a preprint and its published version separately. The
      // closest title counts, or the first of equals.
      (data.publications || []).forEach(function (sp) {
        if (typeof sp.cited_by !== 'number') return;
        var s = similarity(title, sp.title);
        if (s > score) { score = s; best = sp.cited_by; }
      });
      if (!badge || score < 0.6) return;
      // An uncited paper carries no badge; a "0 citations" tag is noise. The
      // timeline calls the latest ones "new", and that stays.
      if (best < 1 && badge.textContent === 'new') return;
      badge.textContent = best === 1 ? '1 citation' : best + ' citations';
      badge.hidden = best < 1;
    });

    var stamp = $('#scholar-stamp');
    if (stamp && data.updated) stamp.textContent = data.updated;
  }

  if (window.fetch) {
    fetch('assets/data/scholar.json', { cache: 'no-cache' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { if (d && d.metrics) applyScholar(d); })
      .catch(function () { /* keep the numbers already in the HTML */ });
  }

  /* ── Footer year ───────────────────────────────────────── */
  var y = $('#year');
  if (y) y.textContent = new Date().getFullYear();
})();
