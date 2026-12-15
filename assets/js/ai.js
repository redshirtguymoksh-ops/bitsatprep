/* Optional AI helper (browser side).
   It stays completely hidden unless the site is deployed with the AI function
   switched on by the site owner (netlify/functions/coach.mjs, see README.md).
   Without that, the site works exactly the same, minus the AI buttons. */
(function () {
  'use strict';
  var BMT = window.BMT, el = BMT.el;
  var ENDPOINT = '/api/coach';
  var ai = BMT.ai = { enabled: false };

  ai.ready = (location.protocol === 'file:')
    ? Promise.resolve()
    : fetch(ENDPOINT, { method: 'GET' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { ai.enabled = !!(j && j.enabled); })
      .catch(function () { ai.enabled = false; });

  ai.ask = function (payload) {
    return fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok || !j.text) throw new Error(j.error || 'The AI coach is not available right now. Everything else on this page still works.');
          return j.text;
        });
      });
  };

  // A compact, anonymous summary of one attempt: numbers and topic names only, no personal data.
  // The server keeps only numbers and names it recognises from its own copy of the mock.
  ai.summarise = function (attempt, result) {
    var T = result.total;
    return {
      marks: T.marks, max: T.max, correct: T.correct, wrong: T.wrong, blank: T.skipped, accuracy: T.accuracy,
      minutesUsed: Math.round(T.timeUsed / 60), minutesAllowed: Math.round(attempt.durationSec / 60),
      bonusOpened: !!attempt.bonusUnlocked,
      parts: result.sections.map(function (s) { return { name: s.name, questions: s.total, right: s.correct, wrong: s.wrong, blank: s.skipped, minutes: Math.round(s.time / 60) }; }),
      weakestTopics: result.topics.filter(function (t) { return t.lost > 0; }).sort(function (a, b) { return b.lost - a.lost; }).slice(0, 8)
        .map(function (t) { return { part: t.sectionName, topic: t.topic, questions: t.total, right: t.correct, wrong: t.wrong, blank: t.skipped }; }),
      slowQuestions: result.perQ.filter(function (r) { return r.time >= 180; }).length,
      rushedWrong: result.perQ.filter(function (r) { return r.result === 'wrong' && r.time < 25; }).length,
      neverSeen: result.perQ.filter(function (r) { return !r.visited && !r.bonus; }).length,
      easyMissed: result.perQ.filter(function (r) { return r.level === 'easy' && r.result !== 'correct' && r.visited; }).length
    };
  };

  ai.explainButton = function (mock, r, q) {
    var out = el('div', { class: 'ai-box', hidden: true });
    var btn = el('button', {
      class: 'btn btn-ghost btn-sm', type: 'button', style: 'margin-top:12px', text: '✨ Explain this another way',
      onclick: function () {
        btn.disabled = true; out.hidden = false; out.textContent = 'Thinking…';
        ai.ask({
          kind: 'explain', mock: mock.id, qid: r.id,
          chosen: r.chosen === null ? null : 'ABCD'[r.chosen]
        }).then(function (t) { BMT.rich(out, t); }).catch(function (e) { out.textContent = e.message; btn.disabled = false; });
      }
    });
    return el('div', {}, [btn, out]);
  };
})();
