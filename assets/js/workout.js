/* Short workouts: bitsat-practice-test.html?t=5 (4 questions, 5 minutes) and ?t=20 (15 questions, 20 minutes).
   A small timed test: no answers until the end, then the score, the solutions and the next step.
   Questions come from mocks already taken, then from the last mocks on the list, so the first papers stay fresh. */
(function () {
  'use strict';
  var BMT = window.BMT, el = BMT.el, P = BMT.progress;
  var PAGE = 'bitsat-practice-test.html';
  var NAMES = { physics: 'Physics', chemistry: 'Chemistry', english: 'English Proficiency', reasoning: 'Logical Reasoning', maths: 'Mathematics' };
  // 20 minutes: the paper's own mix, cut down to 15 (80 seconds a question; BITSAT gives about 83).
  var KINDS = {
    '5': { len: 5, label: '5-minute workout', mix: null },
    '20': { len: 20, label: '20-minute workout', mix: [['physics', 3], ['chemistry', 3], ['english', 2], ['reasoning', 2], ['maths', 5]] }
  };

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function key(item) { return item.mock.id + ':' + item.q.id; }

  document.addEventListener('DOMContentLoaded', function () {
    var kind = KINDS[BMT.param('t')];
    streakCard();
    if (!kind) return;
    var hub = BMT.$('#hub'), box = BMT.$('#quiz');
    hub.hidden = true;
    box.appendChild(el('p', { class: 'muted', text: 'Getting your questions…' }));
    document.title = 'BITSAT ' + kind.label + ' | BitsatPrep';

    // sources in order: papers already sat, then the untaken ones from the last to the first
    var taken = {}, ids = BMT.MOCK_LIST.map(function (m) { return m.id; });
    P.fullMocks().forEach(function (a) { taken[a.mockId] = 1; });
    var order = ids.filter(function (id) { return taken[id]; }).concat(ids.filter(function (id) { return !taken[id]; }).reverse());
    Promise.all(order.map(function (id) { return BMT.loadMock(id).catch(function () { return null; }); })).then(function (mocks) {
      mocks = mocks.filter(Boolean);
      var set = mocks.length ? build(kind, mocks) : [];
      if (!set.length) {
        box.textContent = ''; hub.hidden = false;
        box.appendChild(el('p', { class: 'note bad', text: 'The questions did not load. Check your connection and try again.' }));
        return;
      }
      run(box, kind, set);
    });
  });

  // The week of practice on the page itself, for a student who has started.
  function streakCard() {
    var slot = BMT.$('#streakSlot'); if (!slot || !P) return;
    var w = P.workouts(); if (!(w.n5 + w.n20)) return;
    var s = P.streak();
    slot.appendChild(el('div', { class: 'card panel-streak', style: 'margin:0 0 22px;max-width:32rem' }, [
      el('b', { text: (w.n5 + w.n20) + ' workout' + (w.n5 + w.n20 === 1 ? '' : 's') + ' done on this device' }),
      P.weekDots(s), el('p', { class: 'small muted', style: 'margin:0', text: P.streakLine(s) })
    ]));
  }

  /* ---------------- choosing the questions ---------------- */
  function build(kind, mocks) {
    var seen = BMT.store.getSeen(), mix = kind.mix;
    if (!mix) {   // 5 minutes: one each from Physics, Chemistry and Maths, and English or Reasoning in turn
      var done = BMT.store.getWorkouts().filter(function (w) { return w.len === 5; }).length;
      mix = [['physics', 1], ['chemistry', 1], [done % 2 ? 'english' : 'reasoning', 1], ['maths', 1]];
    }
    var out = [];
    mix.forEach(function (m) {
      var sid = m[0], need = m[1], got = [];
      var bySource = mocks.map(function (mock) {
        var part = [];
        mock.sections.forEach(function (sec) { if (sec.id === sid) sec.questions.forEach(function (q) { if (!q.context) part.push({ mock: mock, q: q, sid: sid }); }); });
        return part;
      });
      var fresh = function () {
        bySource.forEach(function (part) {
          if (got.length >= need) return;
          shuffle(part.filter(function (it) { return !seen[key(it)] && got.indexOf(it) < 0; })).slice(0, need - got.length).forEach(function (it) { got.push(it); });
        });
      };
      fresh();
      if (got.length < need) {   // every question of this part has been used: start the part again
        bySource.forEach(function (part) { part.forEach(function (it) { delete seen[key(it)]; }); });
        fresh();
      }
      out = out.concat(got);
    });
    BMT.store.setSeen(seen);
    return out;
  }

  /* ---------------- the timed test ---------------- */
  function run(box, kind, set) {
    var answers = set.map(function () { return null; }), idx = 0, total = kind.len * 60;
    var startAt = Date.now(), endAt = startAt + total * 1000, over = false, clock, tick;
    BMT.count('Workout started: ' + kind.len + ' min');

    function left() { return Math.max(0, Math.round((endAt - Date.now()) / 1000)); }
    function paintClock() {
      if (!clock) return;
      var s = left();
      clock.textContent = BMT.fmtClock(s);
      clock.className = 'chip wk-clock' + (s <= Math.min(60, total / 5) ? ' bad' : '');
    }
    tick = setInterval(function () { if (over) return; paintClock(); if (left() <= 0) finish(true); }, 500);

    function show() {
      box.textContent = '';
      var item = set[idx], q = item.q;
      clock = el('span', { class: 'chip wk-clock', role: 'timer', 'aria-label': 'Time left' });
      box.appendChild(el('div', { class: 'wk-bar' }, [
        el('div', {}, [el('b', { class: 'wk-name', text: kind.label }), el('span', { class: 'muted small', text: 'Question ' + (idx + 1) + ' of ' + set.length })]),
        clock
      ]));
      paintClock();
      box.appendChild(el('div', { class: 'wk-dots', role: 'group', 'aria-label': 'Questions' }, set.map(function (_, i) {
        return el('button', { type: 'button', class: 'wk-dot' + (i === idx ? ' now' : '') + (answers[i] !== null ? ' done' : ''), text: String(i + 1), 'aria-label': 'Question ' + (i + 1) + (answers[i] !== null ? ', answered' : ''), onclick: function () { idx = i; show(); } });
      })));
      var card = el('div', { class: 'qcard wk-card' });
      card.appendChild(el('div', { style: 'margin-bottom:10px' }, [el('span', { class: 'chip', text: NAMES[item.sid] })]));
      card.appendChild(el('div', { class: 'qtext', rich: q.q }));
      var opts = el('div', { class: 'options' });
      q.options.forEach(function (text, i) {
        opts.appendChild(el('button', { class: 'opt' + (answers[idx] === i ? ' selected' : ''), type: 'button', 'aria-pressed': answers[idx] === i ? 'true' : 'false',
          onclick: function () { answers[idx] = answers[idx] === i ? null : i; show(); } },
          [el('span', { class: 'letter', text: 'ABCD'[i] }), el('span', { class: 'otext', rich: text })]));
      });
      card.appendChild(opts);
      box.appendChild(card);
      var last = idx === set.length - 1;
      box.appendChild(el('div', { class: 'wk-nav' }, [
        idx > 0 ? el('button', { class: 'btn btn-ghost', type: 'button', text: '← Back', onclick: function () { idx--; show(); } }) : el('span'),
        last ? el('button', { class: 'btn btn-primary', type: 'button', text: 'Finish and see my score', onclick: function () { finish(false); } })
          : el('button', { class: 'btn btn-primary', type: 'button', text: answers[idx] === null ? 'Skip →' : 'Next →', onclick: function () { idx++; show(); } })
      ]));
      box.appendChild(el('p', { class: 'small muted wk-hint', text: 'Tap an answer again to clear it. +3 for a right answer, −1 for a wrong one, 0 for a blank. Answers and solutions come at the end.' }));
    }

    function finish(timeUp) {
      if (over) return; over = true; clearInterval(tick);
      var secs = Math.min(total, Math.round((Date.now() - startAt) / 1000)), right = 0, wrong = 0, blank = 0;
      var nb = BMT.store.getNotebook(), seen = BMT.store.getSeen(), now = Date.now();
      set.forEach(function (item, i) {
        var a = answers[i], ok = a === item.q.answer, k = key(item), e = nb[k];
        seen[k] = 1;
        if (a === null) { blank++; return; }
        if (ok) { right++; if (e) e.retries.push({ at: now, correct: true, via: 'workout' }); return; }
        wrong++;
        if (!e) e = nb[k] = { mockId: item.mock.id, qid: item.q.id, addedAt: now, reason: '', note: '', retries: [], mastered: false };
        e.lastResult = 'wrong'; e.lastChosen = a; e.lastAttemptId = null; e.lastAt = now; e.mastered = false;
      });
      BMT.store.setNotebook(nb); BMT.store.setSeen(seen);
      BMT.store.addWorkout({ at: now, len: kind.len, n: set.length, right: right, wrong: wrong, blank: blank, secs: secs });
      BMT.logActivity(Math.max(P.DAY_GOAL, right + wrong));   // a finished workout makes the day count
      BMT.count('Workout finished: ' + kind.len + ' min');
      result({ right: right, wrong: wrong, blank: blank, secs: secs, timeUp: timeUp });
    }

    function result(r) {
      window.scrollTo(0, 0);
      box.textContent = '';
      var marks = r.right * 3 - r.wrong, max = set.length * 3, done = r.right + r.wrong, w = P.workouts(), s = P.streak();
      box.appendChild(el('p', { class: 'crumbs' }, [el('a', { href: 'index.html', text: 'Home' }), ' › ', el('a', { href: PAGE, text: 'Workouts' }), ' › ' + kind.label]));
      box.appendChild(el('p', { class: 'eyebrow', text: r.timeUp ? 'Time is up' : 'Workout done' }));
      box.appendChild(el('h1', { text: (marks < 0 ? '−' + (-marks) : marks) + ' of ' + max + ' marks' }));
      box.appendChild(el('p', { class: 'lead', text: r.right + ' right · ' + r.wrong + ' wrong · ' + r.blank + ' blank · ' + BMT.fmtDur(r.secs) + ' of ' + kind.len + ' min used' }));
      if (done && r.secs >= 10) box.appendChild(el('p', { class: 'muted', text: 'Your pace: about ' + Math.round(r.secs / done) + ' seconds for each question you answered. BITSAT gives about 83.' }));
      box.appendChild(el('div', { class: 'card panel-streak', style: 'margin:18px 0;max-width:32rem' }, [P.weekDots(s), el('p', { class: 'small muted', style: 'margin:0', text: P.streakLine(s) })]));

      // the next rung: 5 minutes -> 20 minutes -> one section -> a full paper
      var up, again = el('a', { class: 'btn btn-ghost', href: PAGE + '?t=' + kind.len, text: 'Another ' + kind.len + ' minutes' });
      if (kind.len === 5) up = w.n5 >= 3
        ? { text: 'You have done ' + w.n5 + ' five-minute workouts. You are ready for 20 minutes.', href: PAGE + '?t=20', cta: 'Step up: 20-minute workout' }
        : { text: w.n5 + ' of 3 five-minute workouts done. After three, step up to 20 minutes.', href: PAGE + '?t=20', cta: 'Try 20 minutes now' };
      else up = w.n20 >= 3
        ? { text: 'You have done ' + w.n20 + ' twenty-minute workouts. You are ready for a full paper: three hours, one sitting.', href: 'index.html#mocks', cta: 'Step up: a full mock test' }
        : { text: w.n20 + ' of 3 twenty-minute workouts done. Next rung after that: one section (42 minutes), then a full paper.', href: 'bitsat-physics-mock-test.html', cta: 'Try a 42-minute section test' };
      var ready = (kind.len === 5 && w.n5 >= 3) || (kind.len === 20 && w.n20 >= 3);
      box.appendChild(el('div', { class: 'card wk-next' }, [
        el('b', { text: 'What next' }), el('p', { class: 'small', text: up.text }),
        el('p', { class: 'wk-actions' }, ready
          ? [el('a', { class: 'btn btn-primary', href: up.href, text: up.cta }), again]
          : [el('a', { class: 'btn btn-primary', href: PAGE + '?t=' + kind.len, text: 'Another ' + kind.len + ' minutes' }), el('a', { class: 'btn btn-ghost', href: up.href, text: up.cta })]),
        el('p', { class: 'small muted', style: 'margin:0' }, ['Enough for today? ', el('a', { href: 'index.html', text: 'Back to home' }), r.wrong ? ' · ' : null, r.wrong ? el('a', { href: 'notebook.html', text: 'Open my mistake notebook' }) : null])
      ]));

      box.appendChild(el('h2', { style: 'margin-top:34px', text: 'Answers and solutions' }));
      if (r.wrong) box.appendChild(el('p', { class: 'muted', text: 'The ' + r.wrong + ' you got wrong ' + (r.wrong === 1 ? 'is' : 'are') + ' saved in your mistake notebook. Try ' + (r.wrong === 1 ? 'it' : 'them') + ' again tomorrow, before looking at the solution.' }));
      set.forEach(function (item, i) {
        var q = item.q, a = answers[i], ok = a === q.answer;
        var card = el('div', { class: 'qcard wk-review' });
        card.appendChild(el('div', { style: 'display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px' }, [
          el('span', { class: 'chip ' + (a === null ? '' : ok ? 'good' : 'bad'), text: 'Q' + (i + 1) + ' · ' + (a === null ? 'Blank · 0' : ok ? 'Right · +3' : 'Wrong · −1') }),
          el('span', { class: 'chip', text: NAMES[item.sid] }), el('span', { class: 'chip', text: q.topic })
        ]));
        card.appendChild(el('div', { class: 'qtext', rich: q.q }));
        var opts = el('div', { class: 'options' });
        q.options.forEach(function (text, j) {
          opts.appendChild(el('div', { class: 'opt' + (j === q.answer ? ' right' : j === a ? ' wrong' : '') },
            [el('span', { class: 'letter', text: 'ABCD'[j] }), el('span', { class: 'otext', rich: text })]));
        });
        card.appendChild(opts);
        card.appendChild(el('div', { class: 'solution' }, [el('h4', { text: 'Solution' }), el('div', { rich: q.sol })]));
        card.appendChild(BMT.reportLink(item.mock.id, q.id));
        box.appendChild(card);
      });
    }

    show();
  }
})();
