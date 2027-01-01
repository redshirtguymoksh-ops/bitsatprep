/* Progress: target score, practice streak, next step, milestones.
   Everything is worked out from what this student did on this device. Nothing is sent anywhere. */
(function () {
  'use strict';
  var BMT = window.BMT, el = BMT.el, P = BMT.progress = {};
  var DAY = 86400000;
  P.DAY_GOAL = 5; // questions that make a day count

  // Official BITS closing scores for admission in 2026-27: [programme, Pilani, Goa, Hyderabad]; 0 = not offered.
  // Same numbers as bitsat-cutoff.html. Update both together.
  P.CAMPUSES = ['Pilani', 'Goa', 'Hyderabad'];
  P.CUTOFFS = [
    ["B.E. Computer Science", 308, 274, 272],
    ["B.E. Mathematics and Computing", 299, 270, 268],
    ["B.E. Electronics & Communication", 289, 261, 261],
    ["B.E. Electrical & Electronics", 266, 253, 251],
    ["B.E. Electronics and Computer", 0, 266, 0],
    ["B.E. Electronics & Instrumentation", 261, 250, 249],
    ["M.Sc. Economics", 256, 246, 244],
    ["M.Sc. Semiconductor and Nanoscience", 246, 241, 241],
    ["M.Sc. Mathematics", 241, 233, 230],
    ["B.E. Mechanical", 239, 233, 228],
    ["M.Sc. Physics", 235, 231, 229],
    ["M.Sc. Chemistry", 227, 223, 223],
    ["B.E. Chemical", 226, 223, 223],
    ["B.E. Manufacturing", 226, 0, 0],
    ["B.E. Civil", 222, 0, 220],
    ["M.Sc. Biological Sciences", 218, 217, 217],
    ["B.E. Environmental and Sustainability", 213, 210, 208],
    ["B.E. Pharmaceutical Engg.", 211, 0, 205],
    ["B. Pharm", 200, 0, 200]
  ];

  /* ---------------- days and streak ---------------- */
  P.days = function () {
    var out = {}, logged = BMT.store.getDays(), fromTests = {};
    BMT.store.getAttempts().forEach(function (a) {
      if (!a.submittedAt || !a.summary) return;
      var k = BMT.dayKey(a.submittedAt);
      fromTests[k] = (fromTests[k] || 0) + (a.summary.correct || 0) + (a.summary.wrong || 0);
    });
    [logged, fromTests].forEach(function (src) {
      Object.keys(src).forEach(function (k) { out[k] = Math.max(out[k] || 0, Number(src[k]) || 0); });
    });
    return out;
  };
  function keyBack(n) { var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return BMT.dayKey(d.getTime()); }
  // One missed day is forgiven. Two in a row end the streak.
  P.streak = function () {
    var days = P.days(), on = function (n) { return (days[keyBack(n)] || 0) >= P.DAY_GOAL; };
    var count = 0, miss = 0;
    for (var i = 0; i < 400; i++) {
      if (on(i)) { count++; miss = 0; }
      else if (i > 0 && ++miss >= 2) break;
    }
    var week = [];
    for (var w = 6; w >= 0; w--) {
      var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - w);
      week.push({ label: 'SMTWTFS'.charAt(d.getDay()), name: d.toLocaleDateString('en-IN', { weekday: 'long' }), done: on(w), today: w === 0 });
    }
    return { count: count, today: days[keyBack(0)] || 0, todayDone: on(0), atRisk: count > 0 && !on(0) && !on(1), week: week };
  };
  function longestStreak() {
    var days = P.days(), keys = Object.keys(days).filter(function (k) { return days[k] >= P.DAY_GOAL; }).sort();
    var best = 0, run = 0, prev = null;
    keys.forEach(function (k) {
      var t = new Date(k + 'T12:00:00').getTime();
      run = prev && Math.round((t - prev) / DAY) <= 2 ? run + 1 : 1;
      prev = t; best = Math.max(best, run);
    });
    return best;
  }

  /* ---------------- tests ---------------- */
  P.fullMocks = function () {
    return BMT.store.getAttempts().filter(function (a) { return a.mode === 'full' && a.summary && a.submittedAt; })
      .sort(function (a, b) { return a.submittedAt - b.submittedAt; });
  };
  P.best = function () {
    var f = P.fullMocks();
    return f.length ? Math.max.apply(null, f.map(function (a) { return a.summary.marks; })) : null;
  };
  P.nextMock = function () {
    var done = {}; P.fullMocks().forEach(function (a) { done[a.mockId] = true; });
    for (var i = 0; i < BMT.MOCK_LIST.length; i++) if (!done[BMT.MOCK_LIST[i].id]) return BMT.MOCK_LIST[i];
    return null;
  };
  function lastRight(e) { var r = e.retries || []; return r.length > 0 && !!r[r.length - 1].correct; }
  P.mistakes = function () {
    var nb = BMT.store.getNotebook(), out = { open: 0, due: 0, fixed: 0 }, now = Date.now();
    Object.keys(nb).forEach(function (k) {
      var e = nb[k], r = e.retries || [], seen = Math.max(e.lastAt || 0, r.length ? r[r.length - 1].at || 0 : 0);
      if (e.mastered || lastRight(e)) { out.fixed++; return; }
      out.open++;
      if (BMT.dayKey(seen) !== BMT.dayKey(now)) out.due++;
    });
    return out;
  };
  P.isNew = function () {
    return !BMT.store.getAttempts().length && !Object.keys(BMT.store.getDays()).length && !BMT.store.getGoal() && !BMT.store.getCurrent();
  };

  // Wrong answers from the student's latest full mock that still have no reason tagged.
  P.untagged = function () {
    var f = P.fullMocks(), last = f[f.length - 1], nb = BMT.store.getNotebook(), n = 0;
    if (!last) return { attempt: null, count: 0 };
    Object.keys(nb).forEach(function (k) { var e = nb[k]; if (e.mockId === last.mockId && !e.reason && !e.mastered && !lastRight(e)) n++; });
    return { attempt: last, count: n };
  };

  // Short workouts done on this device: how many of each length, and whether one was done today.
  P.WORKOUT = 'bitsat-practice-test.html';
  P.workouts = function () {
    var out = { n5: 0, n20: 0, today: false }, day = BMT.dayKey();
    BMT.store.getWorkouts().forEach(function (w) {
      if (w.len === 20) out.n20++; else out.n5++;
      if (BMT.dayKey(w.at) === day) out.today = true;
    });
    return out;
  };
  // Before the first full mock, the steps are short on purpose: 5 minutes, then 20, then a full paper.
  P.ladderStep = function () {
    var w = P.workouts(), sections = BMT.store.getAttempts().length;
    if (!(w.n5 + w.n20) || w.n20 >= 3 || sections) return null;
    if (w.n5 >= 3 && !w.n20) return { title: 'Step up to 20 minutes', text: 'You have done ' + w.n5 + ' five-minute workouts. Fifteen questions at exam pace is the next step.', href: P.WORKOUT + '?t=20', cta: 'Start 20 minutes' };
    if (w.n20) return { title: w.today ? 'Another 20 minutes?' : "Today's 20-minute workout", text: w.n20 + ' of 3 done. After three, you are ready to sit a full paper.', href: P.WORKOUT + '?t=20', cta: 'Start 20 minutes' };
    return { title: w.today ? 'Another 5 minutes?' : "Today's 5-minute workout", text: w.n5 + ' of 3 done. Four questions on the clock keep the habit going.', href: P.WORKOUT + '?t=5', cta: 'Start 5 minutes' };
  };

  // The one thing to do now. The order is the site's whole method: take a mock, analyse it, redo the mistakes, take the next.
  P.nextStep = function () {
    var cur = BMT.store.getCurrent(), m = P.mistakes(), next = P.nextMock(), n = next && next.title.replace('BITSAT ', ''), u = P.untagged();
    if (cur && cur.status === 'in_progress') return { title: 'Finish ' + cur.mockTitle.replace('BITSAT ', ''), text: BMT.fmtClock(cur.remainingSec) + ' left on the clock. Your answers are saved.', href: 'test.html', cta: 'Resume the test' };
    var ladder = !u.attempt && P.ladderStep();
    if (ladder) return ladder;
    if (!u.attempt && next) return { title: 'Take your first full mock', text: 'A full paper shows where you stand and what to fix first. Three hours, one sitting.', href: 'test.html?mock=' + next.id, cta: 'Start ' + n };
    if (u.count > 0) {
      var name = u.attempt.mockTitle ? u.attempt.mockTitle.replace('BITSAT ', '') : 'your last mock';
      return { title: 'Analyse ' + name, text: u.count + ' wrong answer' + (u.count === 1 ? '' : 's') + ' from it ' + (u.count === 1 ? 'has' : 'have') + ' no reason yet. Tagging them is where the marks come from.', href: 'analysis.html?attempt=' + encodeURIComponent(u.attempt.id), cta: 'Open the analysis' };
    }
    if (m.due > 0) return { title: 'Redo ' + Math.min(15, m.due) + ' old mistake' + (m.due === 1 ? '' : 's'), text: 'They are from an earlier day, so it is a fair test of whether the fix stuck.', href: 'notebook.html', cta: 'Open my notebook' };
    if (next) return { title: 'Next up: ' + n, text: 'Your last mock is analysed. When you have a free three hours, sit the next paper.', href: 'test.html?mock=' + next.id, cta: 'Start ' + n };
    return { title: 'Retake your weakest mock', text: 'You have finished every mock here. Clear your notebook, then sit the lowest one again.', href: 'analysis.html', cta: 'See my attempts' };
  };

  /* ---------------- milestones ---------------- */
  P.milestones = function () {
    var f = P.fullMocks(), best = P.best(), g = BMT.store.getGoal(), fixed = P.mistakes().fixed, run = longestStreak(), papers = {};
    f.forEach(function (a) { papers[a.mockId] = 1; });
    var nPapers = Object.keys(papers).length;
    var beat = f.some(function (a, i) { return i > 0 && a.summary.marks > f[i - 1].summary.marks; });
    function m(name, have, need, unit) { return { name: name, done: have >= need, note: have >= need ? 'Done' : Math.max(0, have) + ' of ' + need + (unit ? ' ' + unit : '') }; }
    return [
      m('First full mock', nPapers, 1),
      { name: 'Beat your last score', done: beat, note: beat ? 'Done' : 'Needs two full mocks' },
      m('7-day streak', run, 7, 'days'),
      m('25 mistakes fixed', fixed, 25),
      { name: 'Opened the bonus round', done: f.some(function (a) { return a.bonusUnlocked; }), note: f.some(function (a) { return a.bonusUnlocked; }) ? 'Done' : 'Answer all 130 in time' },
      m('All ' + BMT.MOCK_LIST.length + ' mocks', nPapers, BMT.MOCK_LIST.length),
      m('Scored 250', best === null ? 0 : best, 250, 'marks'),
      g ? m('Reached my target', best === null ? 0 : best, g.score, 'marks') : { name: 'Reached my target', done: false, note: 'Set a target first' }
    ];
  };

  /* ---------------- pieces of screen ---------------- */
  P.weekDots = function (s) {
    return el('div', { class: 'week', role: 'img', 'aria-label': s.week.filter(function (d) { return d.done; }).length + ' of the last 7 days practised' }, s.week.map(function (d) {
      return el('span', { class: 'day' + (d.done ? ' done' : '') + (d.today ? ' today' : ''), title: d.name + (d.done ? ': done' : '') }, [el('i', { text: d.done ? '✓' : '' }), el('small', { text: d.label })]);
    }));
  };
  P.streakLine = function (s) {
    if (s.todayDone) return s.count === 1 ? 'Day 1 is done. Come back tomorrow.' : s.count + ' days of practice in this streak. Today is done.';
    if (s.today) return s.today + ' of ' + P.DAY_GOAL + ' questions done today.';
    if (s.atRisk) return 'You missed yesterday, which is fine. One 5-minute workout today keeps your ' + s.count + '-day streak.';
    if (s.count) return 'One 5-minute workout today makes it ' + (s.count + 1) + ' days.';
    return 'One 5-minute workout makes a day count. Miss one day and the streak survives.';
  };
  P.goalName = function (g) { return g.prog ? g.prog + ', ' + g.campus : 'Your own target'; };
  P.gapLine = function (g, best) {
    if (best === null) return 'Take one full mock to see how far you are.';
    var gap = g.score - best;
    if (gap <= 0) return 'Your best mock is ' + best + ': at or above this score. Now make it repeatable.';
    var n = Math.ceil(gap / 4);
    return 'Your best mock is ' + best + ', so ' + gap + ' marks to go. That is about ' + n + ' wrong answer' + (n > 1 ? 's' : '') + ' turned right (each is worth 4).';
  };

  // Compact panel: streak, score against target, next step.
  P.ring = function (best) {
    var pct = best === null ? 0 : Math.max(0, Math.min(100, Math.round(best / 390 * 100)));
    return el('div', { class: 'ring', style: '--p:' + pct }, [el('div', {}, [el('div', {}, [el('b', { text: best === null ? '–' : String(best) }), el('span', { text: best === null ? 'no mock yet' : 'best of 390' })])])]);
  };
  P.panel = function () {
    var s = P.streak(), g = BMT.store.getGoal(), best = P.best(), step = P.nextStep();
    var ring = P.ring(best);
    return el('div', { class: 'card panel' }, [
      el('div', { class: 'panel-top' }, [ring, el('div', {}, [
        el('b', { class: 'panel-title', text: g ? 'Target ' + g.score : 'Your prep' }),
        el('div', { class: 'small muted' }, g ? [P.goalName(g)] : ['No target yet. ', el('a', { href: 'bitsat-study-plan.html#extras', text: 'Pick one' })]),
        g ? el('div', { class: 'small', text: best === null ? 'Take a mock to see the gap.' : (g.score - best > 0 ? (g.score - best) + ' marks to go' : 'Reached in a mock') }) : null
      ])]),
      el('div', { class: 'panel-streak' }, [P.weekDots(s), el('p', { class: 'small muted', text: P.streakLine(s) })]),
      el('div', { class: 'panel-next' }, [el('b', { text: step.title }), el('p', { class: 'small', text: step.text }), el('a', { class: 'btn btn-primary', href: step.href, text: step.cta })])
    ]);
  };

  P.milestoneBlock = function () {
    var ms = P.milestones(), n = ms.filter(function (m) { return m.done; }).length;
    return el('div', { class: 'card', style: 'margin-bottom:18px' }, [
      el('h2', { text: 'Milestones: ' + n + ' of ' + ms.length, style: 'font-size:1.2rem' }),
      el('ul', { class: 'milestones' }, ms.map(function (m) {
        return el('li', { class: m.done ? 'done' : '' }, [el('i', { 'aria-hidden': 'true', text: m.done ? '✓' : '' }), el('span', {}, [el('b', { text: m.name }), el('small', { text: m.note })])]);
      }))
    ]);
  };

  /* ---------------- after a test ---------------- */
  // What a full-mock score would have reached against last year's official closing scores.
  P.lastYear = function (score) {
    var opts = [];
    P.CUTOFFS.forEach(function (r) { P.CAMPUSES.forEach(function (c, i) { if (r[i + 1]) opts.push({ name: r[0] + ', ' + c, cut: r[i + 1] }); }); });
    opts.sort(function (a, b) { return b.cut - a.cut; });
    var got = opts.filter(function (o) { return o.cut <= score; });
    var above = opts.filter(function (o) { return o.cut > score; }).reverse();
    var kids = [el('b', { text: 'Against last year\u2019s official cutoffs: ' })];
    function more(o) { var d = o.cut - score; return d + ' more mark' + (d === 1 ? '' : 's'); }
    if (!got.length) kids.push('no programme closed at ' + score + ' or below. The lowest, ' + above[0].name + ', closed at ' + above[0].cut + ': ' + more(above[0]) + '.');
    else {
      kids.push(got.length + ' of ' + opts.length + ' programme options closed at or below ' + score + '. The highest of them: ' + got[0].name + ' (' + got[0].cut + ').');
      kids.push(above.length ? ' Next up: ' + above[0].name + ' at ' + above[0].cut + ', ' + more(above[0]) + '.' : ' That is every option on the list.');
    }
    kids.push(' ', el('a', { href: 'bitsat-cutoff.html', text: 'All cutoffs' }));
    return el('div', {}, [
      el('p', {}, kids),
      el('p', { class: 'small muted', text: 'Our mocks are original papers, not the real BITSAT, and cutoffs change every year. Read this as a direction, not a prediction.' })
    ]);
  };

  // How this full mock compares with the one before it and with the target.
  P.afterTest = function (attempt) {
    var T = attempt.summary, kids = [];
    if (attempt.mode === 'full') {
      var before = P.fullMocks().filter(function (a) { return a.submittedAt < attempt.submittedAt; }), last = before[before.length - 1];
      if (!last) kids.push(el('p', {}, [el('b', { text: 'Your first full mock is done. ' }), 'This is your starting line, not your result. The next one is what you compare with it.']));
      else {
        var d = T.marks - last.summary.marks;
        kids.push(el('p', {}, [el('b', { text: d > 0 ? d + ' marks up on your last full mock. ' : (d < 0 ? -d + ' marks below your last full mock. ' : 'Same score as your last full mock. ') }),
          d > 0 ? 'Look below for what changed, and keep doing it.' : (d < 0 ? 'Papers differ and off days happen. Check whether it was accuracy or time, fix that one thing, and go again.' : 'Pick one topic from the list below and fix it before the next paper.')]));
      }
      var g = BMT.store.getGoal();
      if (g) kids.push(el('p', {}, [el('b', { text: 'Target ' + g.score + ' (' + P.goalName(g) + '). ' }), P.gapLine(g, P.best())]));
      kids.push(P.lastYear(T.marks));
    } else kids.push(el('p', {}, [el('b', { text: 'Section test done. ' }), 'It counts towards your streak. Take a full mock when you have three free hours.']));
    kids.push(el('div', { class: 'hero-cta', style: 'margin:14px 0 0' }, [
      el('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: 'Share my score', onclick: function () { P.share(attempt); } }),
      el('a', { class: 'btn btn-ghost btn-sm', href: 'bitsat-study-plan.html#my-plan', text: BMT.plan && BMT.plan.get() ? 'Back to my plan' : 'Follow the 30-day plan' }),
      el('a', { class: 'btn btn-quiet btn-sm', href: 'mentorship.html#note', text: 'Make a note for a mentor' })
    ]));
    return el('div', { class: 'card after-test' }, kids);
  };
  P.share = function (attempt) {
    var link = 'https://bitsatprep.com/test.html?mock=' + attempt.mockId + (attempt.mode === 'full' ? '' : '&mode=' + attempt.mode) + '&ref=share';
    var text = 'I scored ' + attempt.summary.marks + '/' + attempt.summary.max + ' on ' + attempt.mockTitle + (attempt.mode === 'full' ? '' : ' (' + attempt.label + ')') + ' on BitsatPrep. Free, no login, with full analysis. Try the same paper and compare: ' + link;
    if (navigator.share) { navigator.share({ text: text }).catch(function () {}); return; }
    P.copy(text, 'Copied. Paste it in your group.');
  };
  P.copy = function (text, msg) {
    function fallback() {
      var t = el('textarea', { style: 'position:fixed;opacity:0' }); t.value = text; document.body.appendChild(t); t.select();
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      t.remove(); BMT.toast(ok ? msg : 'Could not copy. Select the text and copy it by hand.');
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { BMT.toast(msg); }, fallback);
    else fallback();
  };
})();
