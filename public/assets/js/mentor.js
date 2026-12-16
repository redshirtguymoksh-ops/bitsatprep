/* Mentorship page: the request button (once a form link is set) and the mentor note. */
(function () {
  'use strict';
  var BMT = window.BMT, el = BMT.el, $ = BMT.$, P = BMT.progress;

  document.addEventListener('DOMContentLoaded', function () {
    var req = $('#mentorRequest'), form = req && req.getAttribute('data-form');
    if (form && /^https:\/\//.test(form)) {
      req.textContent = '';
      req.appendChild(el('p', { class: 'note info', text: 'Make your note below first, then paste it into the request form.' }));
      req.appendChild(el('a', { class: 'btn btn-primary btn-lg', href: form, rel: 'noopener', target: '_blank', text: 'Ask for a mentor' }));
    }
    var tests = BMT.store.getAttempts().filter(function (a) { return a.summary && a.submittedAt; }).sort(function (a, b) { return b.submittedAt - a.submittedAt; });
    if (!tests.length) return draw([]);
    // the latest full mock if there is one, otherwise the latest section test
    var latest = tests.filter(function (a) { return a.mode === 'full'; })[0] || tests[0];
    BMT.loadMock(latest.mockId).then(function (m) { return BMT.result(m, latest); }).catch(function () { return null; })
      .then(function (r) { draw(facts(latest, r)); });
  });

  function facts(a, r) {
    var out = [], g = BMT.store.getGoal(), full = P.fullMocks(), T = a.summary;
    if (g) out.push('Target: ' + g.score + '/390 (' + P.goalName(g) + ', last year’s closing score).');
    if (full.length) out.push('Full mocks so far: ' + full.slice(-5).map(function (x) { return x.summary.marks; }).join(', ') + ' out of 390 (oldest first).');
    out.push('Latest: ' + a.mockTitle + ', ' + a.label + ': ' + T.marks + '/' + T.max + '. ' + T.correct + ' right, ' + T.wrong + ' wrong, ' + T.skipped + ' blank.');
    if (!r) return out;
    out.push('Part by part: ' + r.sections.map(function (s) { return s.name + ' ' + s.marks + '/' + s.max; }).join(', ') + '.');
    var weak = r.topics.filter(function (t) { return t.lost > 0; }).sort(function (x, y) { return y.lost - x.lost; }).slice(0, 5);
    if (weak.length) out.push('Most marks lost in: ' + weak.map(function (t) { return t.topic + ' (' + t.lost + ')'; }).join(', ') + '.');
    var slow = r.perQ.filter(function (q) { return q.time >= 180; }).length;
    if (slow) out.push('Questions that took 3 minutes or more: ' + slow + '.');
    return out;
  }

  function draw(lines) {
    var box = $('#noteTool'); box.textContent = '';
    if (!lines.length) box.appendChild(el('p', {}, ['There are no finished mocks on this device yet, so the note will only have your question in it. ', el('a', { href: 'test.html?mock=mock-1', text: 'Take Mock Test 1 first' }), '.']));
    var ask = el('textarea', { placeholder: 'For example: I lose most of my marks in Maths because I spend too long on it. Should I do it last?', maxlength: '600' });
    var out = el('div', { class: 'note-out', 'aria-live': 'polite' });
    function text() {
      var q = ask.value.trim();
      return ['My BITSAT preparation'].concat(lines, ['', 'What I need help with: ' + (q || '(write your question above)')]).join('\n');
    }
    function show() { out.textContent = text(); }
    ask.addEventListener('input', show); show();
    box.appendChild(el('label', { class: 'field' }, ['What are you stuck on?', ask]));
    box.appendChild(out);
    box.appendChild(el('button', { class: 'btn btn-primary', type: 'button', text: 'Copy my note', onclick: function () {
      if (!ask.value.trim()) { BMT.toast('Write your question first.'); ask.focus(); return; }
      P.copy(text(), 'Copied. Paste it in a message.');
    } }));
  }
})();
