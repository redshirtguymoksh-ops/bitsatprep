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
