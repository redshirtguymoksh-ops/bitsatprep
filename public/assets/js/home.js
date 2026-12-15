/* Home page extras: "resume your test" and "your last score". */
(function () {
  'use strict';
  var BMT = window.BMT, el = BMT.el;
  document.addEventListener('DOMContentLoaded', function () {
    var cur = BMT.store.getCurrent();
    var slot = BMT.$('#resumeSlot');
    if (slot && cur && cur.status === 'in_progress') {
      slot.appendChild(el('p', { class: 'note', style: 'margin-bottom:18px' }, [
        el('b', { text: 'You have a test in progress. ' }),
        cur.mockTitle + ' — ' + cur.label + ', ' + BMT.fmtClock(cur.remainingSec) + ' left. ',
        el('a', { href: 'test.html', text: 'Resume it →' })
      ]));
    }
    var attempts = BMT.store.getAttempts();
    Array.prototype.forEach.call(document.querySelectorAll('.last-score[data-mock]'), function (last) {
      var id = last.getAttribute('data-mock');
      var done = attempts.filter(function (a) { return a.mockId === id && a.mode === 'full' && a.summary; })
        .sort(function (a, b) { return b.submittedAt - a.submittedAt; })[0];
      if (!done) return;
      last.appendChild(el('span', {}, [
        'Your last attempt: ', el('b', { text: done.summary.marks + ' / ' + done.summary.max }), ' · ',
        el('a', { href: 'analysis.html?attempt=' + encodeURIComponent(done.id), text: 'open the analysis' })
      ]));
    });
  });
})();

/* Campus background: a looping line animation on larger screens, a still drawing elsewhere.
   The switch under the hero shows which campus is drawn and jumps to it. */
(function () {
  var bg = document.querySelector('.hero-bg');
  var sw = document.querySelector('.campus-switch');
  if (!bg || !sw) return;
  var img = bg.querySelector('img'), v = bg.querySelector('video');
  var btns = [].slice.call(sw.querySelectorAll('button'));
  // Where each campus sits in the 17.7-second loop (seconds).
  var SEEK = { pilani: 0, goa: 7, hyderabad: 14 };
  function at(t) { return t < 5.6 || t >= 16.8 ? 'pilani' : t < 12.3 ? 'goa' : 'hyderabad'; }
  var current = 'pilani';
  function mark(name) {
    if (name === current) return; current = name;
    btns.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-campus') === name ? 'true' : 'false'); });
  }
  function still(name) {
    img.classList.add('fade');
    setTimeout(function () { img.src = 'assets/campus/hero-' + name + '.webp'; img.onload = function () { img.classList.remove('fade'); }; }, 250);
  }
  var conn = navigator.connection || {};
  var useVideo = v && !conn.saveData && !/(^|-)2g$/.test(conn.effectiveType || '') &&
    window.matchMedia('(min-width: 900px)').matches && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var playing = false;
  if (useVideo) {
    [['mp4', 'video/mp4']].forEach(function (p) {
      var s = document.createElement('source'); s.src = v.getAttribute('data-src-' + p[0]); s.type = p[1]; v.appendChild(s);
    });
    v.addEventListener('playing', function () { playing = true; v.classList.add('on'); }, { once: true });
    v.addEventListener('timeupdate', function () { if (playing) mark(at(v.currentTime)); });
    var start = function () { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); };
    v.load();
    if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 2500 }); else setTimeout(start, 1200);
    document.addEventListener('visibilitychange', function () { if (document.hidden) v.pause(); else start(); });
  }
  btns.forEach(function (b) {
    b.addEventListener('click', function () {
      var name = b.getAttribute('data-campus');
      if (playing) { v.currentTime = SEEK[name]; }
      else { still(name); }
      current = ''; mark(name);
    });
  });
})();
