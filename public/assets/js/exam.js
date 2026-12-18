/* The test screen: instructions, timer, question palette, bonus round, submit. */
(function () {
  'use strict';
  var BMT = window.BMT, el = BMT.el, $ = BMT.$;
  var app, mock, qmap, attempt;
  var timerId = null, lastTick = 0, ticks = 0, leaving = false;
  var ui = {};

  document.addEventListener('DOMContentLoaded', init);

  function init() {
    app = $('#app');
    var cur = BMT.store.getCurrent();
    if (cur && cur.status !== 'in_progress') { BMT.store.clearCurrent(); cur = null; }
    var mockId = BMT.param('mock') || (cur && cur.mockId) || 'mock-1';
    var mode = BMT.param('mode') || (cur && !BMT.param('mock') ? cur.mode : 'full');
    if (!BMT.MODES[mode]) mode = 'full';

    BMT.loadMock(mockId).then(function (m) {
      mock = m; qmap = BMT.qmap(mock);
      if (cur) showResume(cur, mode); else showInstructions(mode);
    }).catch(function () {
      app.appendChild(el('div', { class: 'wrap' }, [el('div', { class: 'card empty' }, [
        el('div', { class: 'big', text: '🧐' }),
        el('h2', { text: 'We could not find that mock test' }),
        el('p', { class: 'muted', text: 'The link may be wrong, or the page did not load fully.' }),
        el('a', { class: 'btn btn-primary', href: 'index.html#mocks', text: 'See available mock tests' })
      ])]));
    });
  }

  /* ---------------- before the test ---------------- */
  function showResume(cur, wantedMode) {
    app.innerHTML = '';
    var answered = Object.keys(cur.answers).length;
    var same = cur.mockId === mock.id && cur.mode === wantedMode;
    var box = el('div', { class: 'wrap instr' }, [
      el('div', { class: 'card' }, [
        el('div', { class: 'eyebrow', text: 'Test in progress' }),
        el('h1', { text: 'You have an unfinished test' }),
        el('p', {}, [
          el('b', { text: cur.mockTitle + ' — ' + cur.label }), '. ',
          answered + ' of ' + cur.main.length + ' answered, ' + BMT.fmtClock(cur.remainingSec) + ' left on the clock. Your answers are saved in this browser.'
        ]),
        !same ? el('p', { class: 'note', text: 'Only one test can be open at a time. Finish or discard this one before starting another.' }) : null,
        el('div', { class: 'hero-cta' }, [
          el('button', {
            class: 'btn btn-primary btn-lg', type: 'button', text: 'Resume test',
            onclick: function () {
              if (cur.mockId !== mock.id) { location.href = 'test.html'; return; }
              attempt = cur; startExam();
            }
          }),
          el('button', {
            class: 'btn btn-ghost btn-lg', type: 'button', text: 'Discard it',
            onclick: function () {
              BMT.modal({
                title: 'Discard this test?',
                body: 'Your ' + answered + ' saved answers will be deleted. This cannot be undone.',
                actions: [
                  { label: 'Keep it' },
                  { label: 'Discard', cls: 'btn-danger', onClick: function () { BMT.store.clearCurrent(); showInstructions(wantedMode); } }
                ]
              });
            }
          })
        ])
      ])
    ]);
    app.appendChild(box);
  }

  function showInstructions(mode) {
    app.innerHTML = '';
    var p = BMT.paper(mock, mode);
    var full = p.mode === 'full';
    var mins = Math.round(p.durationSec / 60);

    var rows = p.sections.map(function (s) {
      return el('tr', {}, [el('td', { text: s.name }), el('td', { class: 'num', text: String(s.ids.length) }), el('td', { class: 'num', text: String(s.ids.length * 3) })]);
    });
    var table = el('div', { class: 'table-scroll' }, [el('table', { class: 'data' }, [
      el('thead', {}, [el('tr', {}, [el('th', { text: 'Part' }), el('th', { class: 'num', text: 'Questions' }), el('th', { class: 'num', text: 'Marks' })])]),
      el('tbody', {}, rows),
      el('tfoot', {}, [el('tr', {}, [el('td', { text: 'Total' }), el('td', { class: 'num', text: String(p.main.length) }), el('td', { class: 'num', text: String(p.main.length * 3) })])])
    ])]);

    var rules = [
      'Every question has four options. Exactly one is correct.',
      'Marking: +3 for a correct answer, −1 for a wrong answer, 0 if you leave it blank.',
      'You can jump between questions and parts in any order, and change an answer any time before you submit.',
      full
        ? 'Bonus questions: if you answer all ' + p.main.length + ' questions and still have time, you can open ' + p.bonus.length + ' extra questions (3 each from Physics, Chemistry, Mathematics and Logical Reasoning). Once you open them you cannot go back to the first ' + p.main.length + '. There is no extra time.'
        : 'This is a section test, so there is no bonus round. The time is scaled from the full paper (' + mins + ' minutes for ' + p.main.length + ' questions).',
      'Use pen and rough paper. No calculator, as in the real exam.',
      'When the clock reaches zero the test submits itself.',
      'Sit it in one go. If you close the tab, your answers are kept in this browser and the clock pauses until you come back.'
    ];

    app.appendChild(el('div', { class: 'wrap instr' }, [
      el('p', { class: 'crumbs' }, [el('a', { href: 'index.html', text: 'Home' }), ' › ', el('a', { href: 'index.html#mocks', text: 'Mock tests' }), ' › Instructions']),
      el('h1', { text: mock.title + (full ? '' : ' — ' + p.label) }),
      el('div', { class: 'fact-grid' }, [
        fact(String(p.main.length), 'questions'),
        fact(mins + ' min', 'on the clock'),
        fact('+3 / −1', 'marking'),
        fact(full ? '+' + p.bonus.length : '—', full ? 'bonus questions' : 'no bonus in section tests')
      ]),
      el('div', { class: 'card flat' }, [
        el('h2', { text: 'Read this before you start' }),
        el('ol', {}, rules.map(function (r) { return el('li', { text: r }); })),
        table,
        el('h3', { text: 'The colours in the question list', style: 'margin-top:20px' }),
        el('div', { class: 'legend' }, [
          el('span', {}, [el('i', { class: 'dot' }), 'Not seen yet']),
          el('span', {}, [el('i', { class: 'dot na' }), 'Seen, not answered']),
          el('span', {}, [el('i', { class: 'dot ans' }), 'Answered']),
          el('span', {}, [el('i', { class: 'dot mk' }), 'Marked for review'])
        ]),
        el('p', { class: 'note', style: 'margin-top:18px', text: 'Honest note: these are original questions written for this site on the BITSAT syllabus. They are not past BITSAT questions, and this is not the official BITS test software.' }),
        el('div', { class: 'hero-cta' }, [
          el('button', {
            class: 'btn btn-primary btn-lg', type: 'button', id: 'startBtn', text: 'Start the test — clock begins',
            onclick: function () { attempt = BMT.newAttempt(mock, p.mode); BMT.store.setCurrent(attempt); BMT.count('Mock started: ' + mock.id + ' ' + p.mode); startExam(); }
          }),
          el('a', { class: 'btn btn-quiet btn-lg', href: 'index.html#mocks', text: 'Not now' })
        ])
      ])
    ]));
    window.scrollTo(0, 0);
  }

  function fact(big, small) {
    return el('div', { class: 'fact' }, [el('div', { class: 'big-number', text: big }), el('span', { text: small })]);
  }

  /* ---------------- the test itself ---------------- */
  function activeIds() { return attempt.bonusUnlocked ? attempt.bonus : attempt.main; }
  function hasAnswer(id) { var a = attempt.answers[id]; return a !== undefined && a !== null; }
  function label(id) {
    var i = attempt.main.indexOf(id);
    if (i >= 0) return String(i + 1);
    return 'B' + (attempt.bonus.indexOf(id) + 1);
  }
  function allMainAnswered() { return attempt.main.every(hasAnswer); }

  function startExam() {
    document.body.classList.add('exam-mode');
    var header = $('#siteHeader'); if (header) header.hidden = true;
    var footer = $('.site-footer'); if (footer) footer.hidden = true;
    app.innerHTML = '';

    ui.timer = el('span', { class: 'timer', id: 'timer', 'aria-label': 'Time left' });
    ui.tabs = el('div', { class: 'sec-tabs', role: 'tablist' });
    ui.qcard = el('div', { class: 'qcard', id: 'qcard' });
    ui.palette = el('aside', { class: 'palette', id: 'palette', 'aria-label': 'Question list' });
    ui.scrim = null;

    app.appendChild(el('div', { class: 'exam-bar' }, [el('div', { class: 'inner' }, [
      el('span', { class: 'title', text: attempt.mockTitle + ' · ' + attempt.label }),
      el('span', { class: 'spacer' }),
      el('button', { class: 'btn btn-sm btn-ghost palette-toggle', type: 'button', text: '▦ Questions', onclick: togglePalette }),
      el('button', { class: 'exam-theme', type: 'button', 'aria-label': 'Switch between light and dark mode', title: 'Light or dark mode', text: '\u25D0', onclick: BMT.toggleTheme }),
      ui.timer,
      el('button', { class: 'btn btn-sm btn-danger', type: 'button', id: 'submitBtn', text: 'Submit', onclick: confirmSubmit })
    ])]));
    app.appendChild(el('div', { class: 'exam' }, [
      el('div', { class: 'exam-main' }, [ui.tabs, ui.qcard]),
      ui.palette
    ]));

    if (activeIds().indexOf(attempt.current) < 0) attempt.current = activeIds()[0];
    attempt.visited[attempt.current] = true;
    renderAll();

    lastTick = Date.now();
    timerId = setInterval(tick, 1000);
    document.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', function () { if (document.hidden) save(); });
    window.addEventListener('pagehide', save);
    window.addEventListener('beforeunload', function (e) {
      if (leaving || !attempt || attempt.status !== 'in_progress') return;
      save(); e.preventDefault(); e.returnValue = '';
    });
    window.scrollTo(0, 0);
  }

  function save() { if (attempt && attempt.status === 'in_progress') BMT.store.setCurrent(attempt); }

  function tick() {
    var now = Date.now(), delta = (now - lastTick) / 1000;
    lastTick = now;
    if (delta > 120) { delta = 0; BMT.toast('The clock paused while this tab was asleep.'); }
    if (delta < 0) delta = 0;
    attempt.remainingSec -= delta;
    attempt.time[attempt.current] = (attempt.time[attempt.current] || 0) + delta;
    renderTimer();
    if (++ticks % 5 === 0) save();
    if (attempt.remainingSec <= 0) finish(true);
  }

  function renderTimer() {
    ui.timer.textContent = BMT.fmtClock(attempt.remainingSec);
    ui.timer.classList.toggle('low', attempt.remainingSec <= 300);
  }

  function renderAll() { renderTimer(); renderTabs(); renderQuestion(); renderPalette(); }

  function sectionOf(id) {
    for (var i = 0; i < attempt.sections.length; i++) if (attempt.sections[i].ids.indexOf(id) >= 0) return attempt.sections[i];
    return null;
  }

  function renderTabs() {
    ui.tabs.innerHTML = '';
    if (attempt.bonusUnlocked) {
      var done = attempt.bonus.filter(hasAnswer).length;
      ui.tabs.appendChild(el('button', { class: 'sec-tab active', type: 'button' }, ['Bonus questions', el('small', { text: done + '/' + attempt.bonus.length })]));
      return;
    }
    var curSec = sectionOf(attempt.current);
    attempt.sections.forEach(function (s) {
      var done = s.ids.filter(hasAnswer).length;
      ui.tabs.appendChild(el('button', {
        class: 'sec-tab' + (curSec && curSec.id === s.id ? ' active' : ''), type: 'button',
        onclick: function () { goTo(s.ids[0]); }
      }, [s.name, el('small', { text: done + '/' + s.ids.length })]));
    });
    var active = $('.sec-tab.active', ui.tabs);
    if (active && active.scrollIntoView) active.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function renderQuestion() {
    var id = attempt.current, info = qmap[id], q = info.q;
    var ids = activeIds(), idx = ids.indexOf(id);
    ui.qcard.innerHTML = '';

    ui.qcard.appendChild(el('div', { class: 'qhead' }, [
      el('span', { class: 'qno', text: 'Question ' + label(id) + (attempt.bonusUnlocked ? ' (bonus)' : ' of ' + attempt.main.length) }),
      el('span', { class: 'chip blue', text: info.sectionName }),
      el('span', { class: 'chip', text: '+3 / −1' }),
      attempt.marked[id] ? el('span', { class: 'chip review', text: 'Marked for review' }) : null
    ]));
    if (q.context) ui.qcard.appendChild(el('div', { class: 'qcontext', rich: q.context }));
    ui.qcard.appendChild(el('div', { class: 'qtext', rich: q.q }));

    var opts = el('div', { class: 'options', role: 'radiogroup', 'aria-label': 'Options' });
    q.options.forEach(function (text, i) {
      opts.appendChild(el('button', {
        class: 'opt' + (attempt.answers[id] === i ? ' selected' : ''), type: 'button', role: 'radio',
        'aria-checked': attempt.answers[id] === i ? 'true' : 'false', 'data-opt': String(i),
        onclick: function () { choose(i); }
      }, [el('span', { class: 'letter', text: 'ABCD'[i] }), el('span', { class: 'otext', rich: text })]));
    });
    ui.qcard.appendChild(opts);

    ui.qcard.appendChild(el('div', { class: 'qactions' }, [
      el('button', { class: 'btn btn-ghost', type: 'button', text: '← Previous', disabled: idx === 0, onclick: prev }),
      el('button', { class: 'btn btn-quiet', type: 'button', text: 'Clear', 'aria-label': 'Clear response', disabled: !hasAnswer(id), onclick: clearAnswer }),
      el('button', { class: 'btn btn-review push', type: 'button', id: 'markBtn', text: attempt.marked[id] ? 'Unmark review' : 'Mark for review & next', onclick: toggleMark }),
      el('button', { class: 'btn btn-primary', type: 'button', id: 'nextBtn', text: idx === ids.length - 1 ? 'Save' : 'Save & next →', onclick: next })
    ]));
    ui.qcard.appendChild(el('p', { class: 'kbd-hint' }, [
      'Keyboard: ', el('kbd', { text: 'A' }), ' ', el('kbd', { text: 'B' }), ' ', el('kbd', { text: 'C' }), ' ', el('kbd', { text: 'D' }),
      ' to answer · ', el('kbd', { text: '→' }), ' next · ', el('kbd', { text: '←' }), ' previous · ', el('kbd', { text: 'M' }), ' mark for review'
    ]));
  }

  function statusClass(id) {
    var a = hasAnswer(id), m = !!attempt.marked[id];
    if (a && m) return 'ansmk';
    if (m) return 'mk';
    if (a) return 'ans';
    if (attempt.visited[id]) return 'na';
    return '';
  }

  function renderPalette() {
    var p = ui.palette, ids = activeIds();
    p.innerHTML = '';
    var answered = ids.filter(hasAnswer).length;
    var marked = ids.filter(function (id) { return attempt.marked[id]; }).length;
    var seen = ids.filter(function (id) { return attempt.visited[id]; }).length;
    p.appendChild(el('div', { class: 'pstats' }, [
      el('span', {}, [el('i', { class: 'dot ans' }), answered + ' answered']),
      el('span', {}, [el('i', { class: 'dot na' }), (seen - ids.filter(function (id) { return attempt.visited[id] && hasAnswer(id); }).length) + ' not answered']),
      el('span', {}, [el('i', { class: 'dot mk' }), marked + ' marked']),
      el('span', {}, [el('i', { class: 'dot' }), (ids.length - seen) + ' not seen'])
    ]));

    function grid(title, list) {
      p.appendChild(el('h3', { text: title }));
      var g = el('div', { class: 'pgrid' });
      list.forEach(function (id) {
        g.appendChild(el('button', {
          class: 'pbtn ' + statusClass(id) + (id === attempt.current ? ' cur' : ''), type: 'button', text: label(id),
          'aria-label': 'Question ' + label(id), 'data-q': id,
          onclick: function () { goTo(id); closePalette(); }
        }));
      });
      p.appendChild(g);
    }

    if (attempt.bonusUnlocked) {
      grid('Bonus questions', attempt.bonus);
      p.appendChild(el('div', { class: 'bonus-box' }, [el('b', { text: 'Bonus round is open' }), 'Your first ' + attempt.main.length + ' answers are locked, as in the real exam.']));
    } else {
      attempt.sections.forEach(function (s) { grid(s.name, s.ids); });
      if (attempt.mode === 'full' && attempt.bonus.length) {
        var done = attempt.main.filter(hasAnswer).length, ready = done === attempt.main.length;
        p.appendChild(el('div', { class: 'bonus-box' }, [
          el('b', { text: 'Bonus round (' + attempt.bonus.length + ' extra questions)' }),
          ready
            ? 'All ' + attempt.main.length + ' answered. You can open the bonus questions. You cannot return to the first ' + attempt.main.length + ' afterwards.'
            : 'Unlocks when all ' + attempt.main.length + ' questions are answered. ' + done + '/' + attempt.main.length + ' so far.',
          el('button', { class: 'btn btn-dark btn-sm', type: 'button', id: 'bonusBtn', text: 'Open bonus questions', disabled: !ready, onclick: confirmBonus })
        ]));
      }
    }
    p.appendChild(el('button', { class: 'btn btn-danger', type: 'button', style: 'width:100%;margin-top:14px', text: 'Submit test', onclick: confirmSubmit }));
  }

  function togglePalette() { ui.palette.classList.contains('open') ? closePalette() : openPalette(); }
  function openPalette() {
    ui.palette.classList.add('open');
    if (!ui.scrim) { ui.scrim = el('div', { class: 'scrim', onclick: closePalette }); document.body.appendChild(ui.scrim); }
  }
  function closePalette() {
    ui.palette.classList.remove('open');
    if (ui.scrim) { ui.scrim.remove(); ui.scrim = null; }
  }

  function goTo(id) {
    if (activeIds().indexOf(id) < 0) return;
    attempt.current = id;
    attempt.visited[id] = true;
    save(); renderTabs(); renderQuestion(); renderPalette();
    if (window.innerWidth < 980) window.scrollTo(0, 0);
  }
  function choose(i) {
    attempt.answers[attempt.current] = i;
    save(); renderTabs(); renderQuestion(); renderPalette();
  }
  function clearAnswer() {
    delete attempt.answers[attempt.current];
    save(); renderTabs(); renderQuestion(); renderPalette();
  }
  function step(d) {
    var ids = activeIds(), i = ids.indexOf(attempt.current) + d;
    if (i < 0) return;
    if (i >= ids.length) {
      BMT.toast(attempt.bonusUnlocked || attempt.mode !== 'full' || !allMainAnswered()
        ? 'That was the last question. Use the question list to review, or submit.'
        : 'All answered. You can open the bonus questions from the question list.');
      renderPalette();
      return;
    }
    goTo(ids[i]);
  }
  function next() { step(1); }
  function prev() { step(-1); }
  function toggleMark() {
    var id = attempt.current;
    if (attempt.marked[id]) { delete attempt.marked[id]; save(); renderQuestion(); renderPalette(); }
    else { attempt.marked[id] = true; save(); var ids = activeIds(); if (ids.indexOf(id) === ids.length - 1) { renderQuestion(); renderPalette(); } else step(1); }
  }

  function onKey(e) {
    if (!attempt || attempt.status !== 'in_progress') return;
    if ($('.modal-back')) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target && e.target.tagName;
    if (t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT') return;
    var k = e.key.toLowerCase();
    var opt = { a: 0, b: 1, c: 2, d: 3, '1': 0, '2': 1, '3': 2, '4': 3 }[k];
    if (opt !== undefined) { e.preventDefault(); choose(opt); }
    else if (k === 'arrowright' || k === 'n') { e.preventDefault(); next(); }
    else if (k === 'arrowleft' || k === 'p') { e.preventDefault(); prev(); }
    else if (k === 'm') { e.preventDefault(); toggleMark(); }
  }

  /* ---------------- bonus round ---------------- */
  function confirmBonus() {
    if (!allMainAnswered()) return;
    BMT.modal({
      title: 'Open the bonus questions?',
      body: el('div', {}, [
        el('p', { text: 'You get ' + attempt.bonus.length + ' extra questions, marked +3 / −1 like the rest. The clock keeps running: ' + BMT.fmtClock(attempt.remainingSec) + ' left.' }),
        el('p', { class: 'note bad', text: 'You will not be able to go back and change any of your first ' + attempt.main.length + ' answers.' })
      ]),
      actions: [
        { label: 'Stay and review' },
        {
          label: 'Open bonus questions', cls: 'btn-dark', onClick: function () {
            attempt.bonusUnlocked = true;
            attempt.bonusOpenedAt = Date.now();
            attempt.current = attempt.bonus[0];
            attempt.visited[attempt.current] = true;
            save(); closePalette(); renderAll();
          }
        }
      ]
    });
  }

  /* ---------------- submit ---------------- */
  function confirmSubmit() {
    var rows = [];
    function row(name, ids) {
      var a = ids.filter(hasAnswer).length, m = ids.filter(function (id) { return attempt.marked[id]; }).length;
      rows.push(el('tr', {}, [el('td', { text: name }), el('td', { class: 'num', text: String(a) }), el('td', { class: 'num', text: String(ids.length - a) }), el('td', { class: 'num', text: String(m) })]));
    }
    attempt.sections.forEach(function (s) { row(s.name, s.ids); });
    if (attempt.bonusUnlocked) row('Bonus', attempt.bonus);
    var body = el('div', {}, [
      el('p', { text: BMT.fmtClock(attempt.remainingSec) + ' still on the clock. After you submit you cannot change answers.' }),
      el('div', { class: 'table-scroll' }, [el('table', { class: 'data' }, [
        el('thead', {}, [el('tr', {}, [el('th', { text: 'Part' }), el('th', { class: 'num', text: 'Answered' }), el('th', { class: 'num', text: 'Blank' }), el('th', { class: 'num', text: 'Marked' })])]),
        el('tbody', {}, rows)
      ])]),
      attempt.mode === 'full' && !attempt.bonusUnlocked && allMainAnswered() && attempt.bonus.length
        ? el('p', { class: 'note', style: 'margin-top:12px', text: 'You have answered everything. You could still open the ' + attempt.bonus.length + ' bonus questions before submitting.' })
        : null
    ]);
    BMT.modal({
      title: 'Submit the test?',
      body: body,
      actions: [{ label: 'Keep working' }, { label: 'Submit test', cls: 'btn-danger', onClick: function () { finish(false); } }]
    });
  }

  function finish(auto) {
    if (!attempt || attempt.status !== 'in_progress') return;
    clearInterval(timerId);
    attempt.remainingSec = Math.max(0, attempt.remainingSec);
    attempt.status = 'submitted';
    attempt.submittedAt = Date.now();
    attempt.autoSubmitted = !!auto;
    Object.keys(attempt.time).forEach(function (k) { attempt.time[k] = Math.round(attempt.time[k]); });
    var r = BMT.result(mock, attempt);
    attempt.summary = { marks: r.total.marks, max: r.total.max, correct: r.total.correct, wrong: r.total.wrong, skipped: r.total.skipped, accuracy: r.total.accuracy, timeUsed: Math.round(r.total.timeUsed) };
    var saved = BMT.store.saveAttempt(attempt);
    BMT.syncNotebook(mock, attempt, r);
    BMT.logActivity(r.total.attempted);
    BMT.store.clearCurrent();
    BMT.count('Mock submitted: ' + attempt.mockId + ' ' + attempt.mode + (auto ? ' (time up)' : ''));
    leaving = true;
    if (!saved) { alert('Your browser storage is full or blocked, so this attempt could not be saved. The analysis may not open.'); }
    location.replace('analysis.html?attempt=' + encodeURIComponent(attempt.id) + (auto ? '&timeup=1' : ''));
  }

  // Small hook used only for automated checks of the site.
  BMT._exam = { get attempt() { return attempt; }, finish: finish, goTo: goTo, choose: choose };
})();
