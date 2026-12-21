/* Study plan: the 30-day and 60-day timetables as a day-by-day guide.
   The student picks a plan and a start date, sees today's task, and ticks each day off.
   Saved on this device only (bmt:v1:plan). Used on the home page and on bitsat-study-plan.html. */
(function () {
  'use strict';
  var BMT = window.BMT, el = BMT.el, PL = BMT.plan = {};
  var PAGE = 'bitsat-study-plan.html', DAY = 86400000;
  var SEC = { physics: 'Physics', chemistry: 'Chemistry', maths: 'Maths', part3: 'English + LR' };

  // The 30-day timetable, one entry per day: [kind, mock number, section, extra line].
  // Same days as the table on bitsat-study-plan.html. Change both together (tools/check_plan.js compares them).
  var D30 = [
    ['mock', 1], ['fix', 1], ['sec', 1, 'physics'], ['sec', 1, 'chemistry'], ['sec', 1, 'maths'], ['sec', 1, 'part3'], ['light', 2],
    ['mock', 2], ['fix', 2], ['sec', 2, 'physics'], ['sec', 2, 'chemistry'], ['sec', 2, 'maths'], ['sec', 2, 'part3'], ['light', 3],
    ['mock', 3], ['fix', 3], ['sec', 3, 'physics'], ['sec', 3, 'chemistry'], ['sec', 3, 'maths'], ['sec', 3, 'part3', 'Stop early: Mock 4 is tomorrow.'],
    ['mock', 4], ['sec', 4, 'physics', "Re-attempt Mock 4's mistakes in the notebook first."], ['sec', 4, 'chemistry'], ['sec', 4, 'maths', 'Stop early: Mock 5 is tomorrow.'],
    ['mock', 5], ['two', 4, 'part3', [5, 'physics']], ['two', 5, 'chemistry', [5, 'part3']], ['sec', 5, 'maths', 'Then Maths topic practice and your three weakest topics.'], ['rev'], ['last']
  ];
  // The first 30 days of the 60-day version: four revision weeks, then two catch-up days.
  var WEEKS = [
    'Mechanics, algebra, chemistry basics',
    'Coordinate geometry, thermal physics and waves, physical chemistry',
    'Calculus, electricity and magnetism, inorganic chemistry',
    'Probability and the rest of Maths, optics and modern physics, organic chemistry'
  ];
  PL.D30 = D30;

  function testHref(m, mode) { return 'test.html?mock=mock-' + m + (mode ? '&mode=' + mode : ''); }
  function attemptFor(m, mode, since) {
    var all = BMT.store.getAttempts().filter(function (a) { return a.mockId === 'mock-' + m && a.mode === mode && a.submittedAt && a.summary && a.submittedAt >= since; });
    return all[all.length - 1] || null;
  }

  /* ---------------- what one day holds ---------------- */
  // Returns { n, len, kind, tag, title, text, main: { href, cta }, row, mock }.
  PL.day = function (len, n, since) {
    var d = { n: n, len: len };
    if (len === 60 && n <= 30) {
      d.row = 'plan-60';
      if (n > 28) {
        d.kind = 'catch'; d.tag = 'C'; d.title = 'Catch-up day';
        d.text = 'Finish any topic you skipped, and make a one-page formula sheet for each subject. You will read it every day from day 31.';
        d.main = { href: PAGE + '#plan-60', cta: 'See the four weeks' };
        return d;
      }
      var w = Math.ceil(n / 7), last = n % 7 === 0;
      d.kind = 'week'; d.tag = 'W' + w; d.title = 'Week ' + w + (last ? ': re-solve this week’s mistakes' : ' revision');
      d.text = (last ? 'Re-solve the questions you got wrong this week. ' : 'Revise one or two topics from this week’s list, from your NCERT, notes and your own question bank. ') +
        'This week: ' + WEEKS[w - 1] + '. Keep 15 to 20 minutes for English and Logical Reasoning. Do not open this site’s mocks yet: they start on day 31.';
      d.main = { href: PAGE + '#plan-60', cta: 'See week ' + w + '’s topics' };
      return d;
    }
    var i = len === 60 ? n - 30 : n, e = D30[i - 1], kind = e[0], m = e[1], taken;
    d.row = 'day-' + i; d.kind = kind;
    if (kind === 'mock') {
      taken = attemptFor(m, 'full', since || 0);
      d.mock = m; d.tag = 'M' + m; d.title = 'Full Mock ' + m;
      if (taken) d.taken = 'Mock ' + m + ' is submitted: ' + taken.summary.marks + ' out of ' + taken.summary.max + '. Now analyse it.';
      d.text = taken ? 'Mock ' + m + ' is submitted: ' + taken.summary.marks + ' out of ' + taken.summary.max + '. Now the part that raises your score: give every wrong answer a reason, today.'
        : 'Three hours in one sitting, with a pen and rough paper. Then analyse it the same day: a reason for every wrong answer.';
      d.main = taken ? { href: 'analysis.html?attempt=' + encodeURIComponent(taken.id), cta: 'Analyse Mock ' + m } : { href: testHref(m), cta: 'Start Mock Test ' + m };
    } else if (kind === 'fix') {
      d.tag = 'Fix'; d.title = 'Fix day for Mock ' + m;
      d.text = 'No test today. Find the three topics that cost you the most marks in Mock ' + m + ', revise them from your NCERT and notes, then redo Mock ' + m + '’s mistakes in the notebook.';
      d.main = { href: 'analysis.html', cta: 'Open my analysis' };
      d.also = { href: 'notebook.html', cta: 'Open my notebook' };
    } else if (kind === 'sec') {
      taken = attemptFor(m, e[2], since || 0);
      d.tag = SEC[e[2]].charAt(0); d.title = 'Mock ' + m + ' ' + SEC[e[2]] + ' re-take';
      if (taken) d.taken = 'The re-take is submitted: ' + taken.summary.marks + ' out of ' + taken.summary.max + '. Now analyse it.';
      d.text = (taken ? 'The re-take is submitted: ' + taken.summary.marks + ' out of ' + taken.summary.max + '. Analyse it, then revise the topics it showed up.'
        : 'You have seen these questions once, so aim for full marks under the clock. Analyse it, then revise the topics it showed up.') + (e[3] ? ' ' + e[3] : '');
      d.main = taken ? { href: 'analysis.html?attempt=' + encodeURIComponent(taken.id), cta: 'Analyse the re-take' } : { href: testHref(m, e[2]), cta: 'Start the ' + SEC[e[2]] + ' re-take' };
    } else if (kind === 'two') {
      var b = e[3];
      d.tag = '2'; d.title = 'Two short re-takes';
      d.text = 'Mock ' + m + ' ' + SEC[e[2]] + ', then Mock ' + b[0] + ' ' + SEC[b[1]] + '. Analyse both, then do topic practice on your weak topics.';
      d.main = attemptFor(m, e[2], since || 0) ? { href: testHref(b[0], b[1]), cta: 'Start the ' + SEC[b[1]] + ' re-take' } : { href: testHref(m, e[2]), cta: 'Start the ' + SEC[e[2]] + ' re-take' };
      d.also = { href: 'practice.html', cta: 'Topic practice' };
    } else if (kind === 'light') {
      d.tag = 'L'; d.title = 'Light day';
      d.text = 'One revision round in the mistake notebook, read your formula sheet, and stop early. Mock ' + m + ' is tomorrow.';
      d.main = { href: 'notebook.html', cta: 'Open my notebook' };
    } else if (kind === 'rev') {
      d.tag = 'L'; d.title = 'Light day: the whole notebook';
      d.text = 'No test. Go through the whole mistake notebook and re-attempt every question still in it. Read your formula sheet.';
      d.main = { href: 'notebook.html', cta: 'Open my notebook' };
    } else {
      d.tag = 'L'; d.title = 'Lightest day';
      d.text = 'No new mock. One revision round in the notebook, the formula sheet once, check your test-centre details on the official site, and sleep on time.';
      d.main = { href: 'notebook.html', cta: 'Open my notebook' };
    }
    return d;
  };

  /* ---------------- the saved plan ---------------- */
  function parse(key) { var p = String(key).split('-'); return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]), 12); }
  function noon(ts) { var d = ts === undefined ? new Date() : new Date(ts); d.setHours(12, 0, 0, 0); return d; }
  PL.get = function () {
    var p = BMT.store.getPlan();
    if (!p || (p.len !== 30 && p.len !== 60) || !/^\d{4}-\d\d-\d\d$/.test(p.start || '')) return null;
    if (!p.done || typeof p.done !== 'object') p.done = {};
    return p;
  };
  PL.begin = function (len, startKey) {
    var ok = BMT.store.setPlan({ len: len, start: startKey, done: {} });
    if (ok && BMT.count) BMT.count('Plan started: ' + len + '-day');
    return ok;
  };
  PL.stop = function () { return BMT.store.setPlan(null); };
  PL.tick = function (n, on) {
    var p = PL.get(); if (!p) return false;
    if (on) p.done[n] = Date.now(); else delete p.done[n];
    return BMT.store.setPlan(p);
  };
  PL.doneCount = function (p) { var c = 0; for (var n = 1; n <= p.len; n++) if (p.done[n]) c++; return c; };
  // The day to do now: the first one not ticked. null when every day is ticked.
  PL.current = function (p) { for (var n = 1; n <= p.len; n++) if (!p.done[n]) return n; return null; };
  PL.dateOf = function (p, n) { var d = parse(p.start); d.setDate(d.getDate() + n - 1); return d; };
  // Whole days between the planned date of day n and today. Above 0 = behind, below 0 = ahead.
  PL.late = function (p, n) { return Math.round((noon().getTime() - PL.dateOf(p, n).getTime()) / DAY); };
  // Move the dates so that day n falls on today. Ticks are kept.
  PL.moveTo = function (n) {
    var p = PL.get(); if (!p) return false;
    var d = noon(); d.setDate(d.getDate() - (n - 1)); p.start = BMT.dayKey(d.getTime());
    return BMT.store.setPlan(p);
  };
  PL.startTime = function (p) { var d = parse(p.start); d.setHours(0, 0, 0, 0); return d.getTime(); };
  PL.nextMock = function (p, from) {
    for (var n = from; n <= p.len; n++) { var d = PL.day(p.len, n); if (d.kind === 'mock') return d; }
    return null;
  };
  function fmt(d) { return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }); }
  PL.fmt = fmt;
  function when(p, n) {
    var late = PL.late(p, n);
    return late === 0 ? 'today' : late === -1 ? 'tomorrow' : late === 1 ? 'yesterday' : fmt(PL.dateOf(p, n));
  }

  /* ---------------- pieces of screen ---------------- */
  // The grid of days: one square per day, full mocks marked. With a plan: done and today too.
  PL.strip = function (len, p, onPage) {
    var cur = p ? PL.current(p) : null, kids = [];
    for (var n = 1; n <= len; n++) {
      var d = PL.day(len, n), done = p && p.done[n];
      kids.push(el('a', {
        class: 'sq' + (d.kind === 'mock' ? ' mock' : '') + (d.kind === 'week' || d.kind === 'catch' ? ' rev' : '') + (done ? ' done' : '') + (n === cur ? ' now' : ''),
        href: (onPage ? '' : PAGE) + '#' + d.row, title: 'Day ' + n + ': ' + d.title + (done ? ' (done)' : ''), text: done ? '✓' : (d.kind === 'mock' ? 'M' + d.mock : String(n))
      }));
    }
    return el('div', { class: 'strip' + (len === 60 ? ' strip-60' : ''), role: 'group', 'aria-label': len + '-day plan' + (p ? ', ' + PL.doneCount(p) + ' days done' : '') }, kids);
  };
  PL.legend = function (p, len) {
    function key(cls, mark, label) { return el('span', { class: 'key' }, [el('span', { class: 'sq ' + cls, 'aria-hidden': 'true', text: mark }), label]); }
    return el('p', { class: 'strip-key small muted' }, [
      key('mock', 'M', 'full mock'),
      len === 60 ? key('rev', '', 'topic revision') : null,
      p ? key('done', '✓', 'done') : null,
      p ? key('now', '', 'you are here') : null
    ]);
  };
  function bar(p) {
    var c = PL.doneCount(p), pct = Math.round(c / p.len * 100);
    return el('div', { class: 'plan-bar', role: 'img', 'aria-label': c + ' of ' + p.len + ' days done' }, [el('i', { style: 'width:' + pct + '%' })]);
  }

  // The card that says what to do now. opts: { compact, onChange, detail(day) -> node }
  PL.card = function (opts) {
    opts = opts || {};
    var p = PL.get(); if (!p) return null;
    var n = PL.current(p), c = PL.doneCount(p), kids = [];
    function again() { if (opts.onChange) opts.onChange(); }
    if (n === null) {
      kids.push(el('p', { class: 'eyebrow', text: 'My plan · all ' + p.len + ' days done' }));
      kids.push(el('h3', { text: 'You finished the plan' }));
      kids.push(el('p', { text: 'That is ' + p.len + ' days of tests and analysis. If the exam is still ahead, keep one round of the mistake notebook a day and re-take the mock you scored lowest in.' }));
      kids.push(el('div', { class: 'plan-actions' }, [
        el('a', { class: 'btn btn-primary', href: 'notebook.html', text: 'Open my notebook' }),
        el('a', { class: 'btn btn-ghost', href: 'analysis.html', text: 'See my attempts' })
      ]));
      kids.push(bar(p));
      return el('div', { class: 'card today-card' }, kids);
    }
    var d = PL.day(p.len, n, PL.startTime(p)), late = PL.late(p, n), nm = PL.nextMock(p, n + 1);
    kids.push(el('p', { class: 'eyebrow', text: (late < 0 ? 'Next · ' : 'My plan · ') + 'Day ' + n + ' of ' + p.len + ' · ' + when(p, n) }));
    kids.push(el('h3', { text: d.title }));
    if (late < 0 && c > 0) kids.push(el('p', { class: 'small plan-ok', text: '✓ Day ' + (n - 1) + ' is ticked. This one is planned for ' + when(p, n) + '.' }));
    var detail = opts.detail && opts.detail(d);
    kids.push(detail || el('p', { text: d.text }));
    kids.push(el('div', { class: 'plan-actions' }, [
      el('a', { class: 'btn btn-primary', href: d.main.href, text: d.main.cta }),
      d.also && !opts.compact ? el('a', { class: 'btn btn-ghost', href: d.also.href, text: d.also.cta }) : null,
      el('button', {
        class: 'btn btn-ghost', type: 'button', text: 'Day ' + n + ' done ✓',
        onclick: function () {
          if (!PL.tick(n, true)) { BMT.toast('Your browser is blocking saving, so the tick could not be kept.'); return; }
          BMT.toast(n === p.len ? 'Day ' + n + ' done. That was the last one.' : 'Day ' + n + ' done. Day ' + (n + 1) + ' is next.');
          again();
        }
      })
    ]));
    if (late > 0) {
      kids.push(el('p', { class: 'small plan-late' }, [
        'This day was planned for ' + when(p, n) + (late > 1 ? ', ' + late + ' days ago' : '') + '. It happens. ',
        el('button', {
          class: 'linkish', type: 'button', text: 'Move the dates so day ' + n + ' is today',
          onclick: function () { if (PL.moveTo(n)) { BMT.toast('Dates moved. Day ' + n + ' is today.'); again(); } }
        })
      ]));
    }
    kids.push(bar(p));
    kids.push(el('p', { class: 'small muted plan-foot' }, [
      c + ' of ' + p.len + ' days done',
      nm ? ' · next full mock: day ' + nm.n + ' (' + when(p, nm.n) + ')' : '',
      opts.compact ? ' · ' : null, opts.compact ? el('a', { href: PAGE + '#my-plan', text: 'Open my plan' }) : null
    ]));
    return el('div', { class: 'card today-card' }, kids);
  };
})();
