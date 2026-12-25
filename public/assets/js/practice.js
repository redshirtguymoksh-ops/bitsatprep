/* Topic-wise practice: practice.html?s=<subject>&t=<topic-slug>
   Questions come from the live mocks (BMT.MOCK_LIST). Wrong answers go to the mistake notebook. */
(function () {
  'use strict';
  var BMT = window.BMT, el = BMT.el;
  var SUBJECTS = { physics: 'Physics', chemistry: 'Chemistry', maths: 'Mathematics', english: 'English Proficiency', reasoning: 'Logical Reasoning' };
  var SET_SIZE = 10;

  function slug(t) {
    return String(t || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  /* ---------------- today's 5: one question from each part ---------------- */
  // Same five all day on this device. They come from mocks you have already taken,
  // or from the last mock on the list if you have not taken one, so the next papers stay fresh.
  function daily(hub, box) {
    hub.hidden = true;
    var P = BMT.progress, taken = {};
    P.fullMocks().forEach(function (a) { taken[a.mockId] = 1; });
    var ids = BMT.MOCK_LIST.map(function (m) { return m.id; }).filter(function (id) { return taken[id]; });
    if (!ids.length) ids = [BMT.MOCK_LIST[BMT.MOCK_LIST.length - 1].id];
    Promise.all(ids.map(function (id) { return BMT.loadMock(id).catch(function () { return null; }); })).then(function (mocks) {
      var first = [], pool = [], seed = 0;
      BMT.dayKey().split('').forEach(function (c) { seed = (seed * 31 + c.charCodeAt(0)) >>> 0; });
      Object.keys(SUBJECTS).forEach(function (sid, i) {
        var part = [];
        mocks.forEach(function (mock) { if (mock) mock.sections.forEach(function (sec) { if (sec.id === sid) sec.questions.forEach(function (q) { part.push({ mock: mock, q: q }); }); }); });
        pool = pool.concat(part);
        if (part.length) first.push(part[(seed + i * 7) % part.length]);
      });
      if (!first.length) { hub.hidden = false; box.appendChild(el('p', { class: 'note', text: "Today's questions did not load. Check your connection and try again, or pick a topic below." })); return; }
      document.title = "Today's 5 BITSAT questions | BitsatPrep";
      run(box, pool, "Today's 5", { size: 5, daily: true, first: BMT.param('daily') === 'more' ? null : first });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    if (BMT.param('daily')) return daily(BMT.$('#hub'), BMT.$('#quiz'));
    var s = BMT.param('s'), t = BMT.param('t');
    if (!s) return;                       // no subject: show the static topic list
    var hub = BMT.$('#hub'), box = BMT.$('#quiz');
    if (!SUBJECTS[s]) { box.appendChild(el('p', { class: 'note', text: 'We could not find that subject. Pick one from the list below.' })); return; }
    hub.hidden = true;

    Promise.all(BMT.MOCK_LIST.map(function (m) { return BMT.loadMock(m.id).catch(function () { return null; }); })).then(function (mocks) {
      var pool = [], topicName = '';
      mocks.forEach(function (mock) {
        if (!mock) return;
        mock.sections.forEach(function (sec) {
          if (sec.id !== s) return;
          sec.questions.concat(sec.bonus || []).forEach(function (q) {
            if (t && slug(q.topic) !== t) return;
            if (t) topicName = q.topic;
            pool.push({ mock: mock, q: q });
          });
        });
      });
      if (!pool.length) {
        hub.hidden = false;
        box.appendChild(el('p', { class: 'note', text: 'There are no practice questions for that topic yet. Pick another topic below.' }));
        return;
      }
      var label = SUBJECTS[s] + (t ? ' · ' + topicName : '');
      document.title = 'BITSAT ' + label + ' practice questions | BitsatPrep';
      run(box, pool, label);
    });
  });

  function run(box, pool, label, opts) {
    var set, idx, right, wrongIds, size = (opts && opts.size) || SET_SIZE, first = opts && opts.first, isDaily = !!(opts && opts.daily);

    function start() {
      set = first || shuffle(pool.slice()).slice(0, size);
      first = null;
      idx = 0; right = 0; wrongIds = [];
      show();
    }

    function head() {
      return el('div', {}, [
        el('p', { class: 'crumbs' }, [el('a', { href: 'index.html', text: 'Home' }), ' › ', el('a', { href: 'practice.html', text: 'Topic practice' }), ' › ' + label]),
        el('h1', { text: label }),
        el('p', { class: 'muted', text: 'Question ' + (idx + 1) + ' of ' + set.length + ' · ' + right + ' right so far' + (!isDaily && pool.length > set.length ? ' · ' + pool.length + ' questions in this topic, ' + set.length + ' per set' : '') })
      ]);
    }

    function show() {
      box.textContent = '';
      if (idx >= set.length) return finish();
      var item = set[idx], q = item.q, answered = false;
      box.appendChild(head());
      var card = el('div', { class: 'qcard' });
      card.appendChild(el('div', { class: 'meta', style: 'display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px' }, [
        el('span', { class: 'chip', text: q.topic }),
        el('span', { class: 'chip', text: q.level }),
        el('span', { class: 'chip blue', text: item.mock.title.replace('BITSAT ', '') + ' · ' + q.id })
      ]));
      if (q.context) card.appendChild(el('div', { class: 'qcontext', rich: q.context }));
      card.appendChild(el('div', { class: 'qtext', rich: q.q }));
      var opts = el('div', { class: 'options' });
      var buttons = q.options.map(function (text, i) {
        var b = el('button', { class: 'opt', type: 'button', onclick: function () { choose(i); } },
          [el('span', { class: 'letter', text: 'ABCD'[i] }), el('span', { class: 'otext', rich: text })]);
        opts.appendChild(b);
        return b;
      });
      card.appendChild(opts);
      var after = el('div');
      card.appendChild(after);
      box.appendChild(card);

      function choose(i) {
        if (answered) return;
        answered = true;
        var ok = i === q.answer;
        buttons.forEach(function (b, j) {
          b.disabled = true;
          if (j === q.answer) b.classList.add('right');
          else if (j === i) b.classList.add('wrong');
        });
        if (ok) right++; else wrongIds.push(q.id);
        record(item.mock.id, q.id, ok, i);
        after.appendChild(el('p', { class: 'note ' + (ok ? 'info' : 'bad'), style: 'margin-top:14px' },
          [el('b', { text: ok ? 'Right. ' : 'Not this time. ' }), ok ? '+3 in the exam.' : 'The answer is ' + 'ABCD'[q.answer] + '. This question is now in your mistake notebook.']));
        after.appendChild(el('div', { class: 'solution' }, [el('h4', { text: 'Solution' }), el('div', { rich: q.sol })]));
        after.appendChild(BMT.reportLink(item.mock.id, q.id));
        var nextBtn = el('button', { class: 'btn btn-primary', type: 'button', style: 'margin-top:14px', text: idx === set.length - 1 ? 'See my score' : 'Next question →', onclick: function () { idx++; show(); window.scrollTo(0, 0); } });
        after.appendChild(nextBtn);
        nextBtn.focus();
      }
    }

    function finish() {
      window.scrollTo(0, 0);
      box.appendChild(el('p', { class: 'crumbs' }, [el('a', { href: 'index.html', text: 'Home' }), ' › ', el('a', { href: 'practice.html', text: 'Topic practice' }), ' › ' + label]));
      box.appendChild(el('h1', { text: right + ' of ' + set.length + ' right' }));
      box.appendChild(el('p', { class: 'lead', text: wrongIds.length
        ? 'The ' + wrongIds.length + ' you missed are in your mistake notebook. Try them again tomorrow, without looking at the solution first.'
        : 'Every answer right. Try a timed section test next to check your speed.' }));
      if (BMT.progress) {
        var s = BMT.progress.streak();
        box.appendChild(el('div', { class: 'card panel-streak', style: 'margin-top:18px;max-width:30rem' }, [BMT.progress.weekDots(s), el('p', { class: 'small muted', text: BMT.progress.streakLine(s) })]));
      }
      box.appendChild(el('p', { style: 'display:flex;gap:10px;flex-wrap:wrap;margin-top:18px' }, [
        el('button', { class: 'btn btn-primary', type: 'button', text: isDaily ? '5 more' : pool.length > set.length ? 'Another set' : 'Try this set again', onclick: start }),
        wrongIds.length ? el('a', { class: 'btn btn-ghost', href: 'notebook.html', text: 'Open my mistake notebook' }) : null,
        el('a', { class: 'btn btn-ghost', href: 'practice.html', text: 'Pick another topic' }),
        el('a', { class: 'btn btn-quiet', href: 'index.html#mocks', text: 'Take a full mock' })
      ]));
    }

    start();
  }

  // Same shape as BMT.syncNotebook, so the notebook page shows these too.
  function record(mockId, qid, ok, chosen) {
    BMT.logActivity(1);
    var nb = BMT.store.getNotebook(), key = mockId + ':' + qid, e = nb[key], now = Date.now();
    if (ok) {
      if (e) { e.retries.push({ at: now, correct: true, via: 'practice' }); BMT.store.setNotebook(nb); }
      return;
    }
    if (!e) e = nb[key] = { mockId: mockId, qid: qid, addedAt: now, reason: '', note: '', retries: [], mastered: false };
    e.lastResult = 'wrong'; e.lastChosen = chosen; e.lastAttemptId = null; e.lastAt = now; e.mastered = false;
    BMT.store.setNotebook(nb);
  }
})();
