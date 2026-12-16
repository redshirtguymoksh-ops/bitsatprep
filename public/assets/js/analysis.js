/* The analysis page: score, where the marks went, time per question,
   a plain-English read of the test, and a review of every question. */
(function () {
  'use strict';
  var BMT = window.BMT, el = BMT.el, $ = BMT.$;
  var app, mock, attempt, result, qmap, notebook;
  var filter = { kind: 'all', section: 'all' };

  document.addEventListener('DOMContentLoaded', function () {
    app = $('#app');
    var id = BMT.param('attempt');
    if (!id) return showList();
    attempt = BMT.store.getAttempt(id);
    if (!attempt) return showMissing();
    BMT.loadMock(attempt.mockId).then(function (m) {
      mock = m; qmap = BMT.qmap(mock);
      result = BMT.result(mock, attempt);
      notebook = BMT.store.getNotebook();
      showAnalysis();
    }).catch(showMissing);
  });

  /* ---------------- list of attempts ---------------- */
  function showMissing() {
    app.innerHTML = '';
    app.appendChild(el('div', { class: 'wrap' }, [el('div', { class: 'card empty', style: 'margin-top:30px' }, [
      el('div', { class: 'big', text: '🗂️' }),
      el('h2', { text: 'That attempt is not saved in this browser' }),
      el('p', { class: 'muted', text: 'Attempts are stored on the device and browser where you took the test. If you cleared your browser data, or you are on another device, it will not be here.' }),
      el('a', { class: 'btn btn-primary', href: 'analysis.html', text: 'See my saved attempts' })
    ])]));
  }

  function showList() {
    var attempts = BMT.store.getAttempts().slice().sort(function (a, b) { return (b.submittedAt || 0) - (a.submittedAt || 0); });
    var wrap = el('div', { class: 'wrap' });
    wrap.appendChild(el('div', { class: 'page-head' }, [
      el('h1', { text: 'My analysis' }),
      el('p', { class: 'muted', text: 'Your streak, target and every test you finish are kept here, in this browser. No account needed.' })
    ]));

    var cur = BMT.store.getCurrent();
    if (cur && cur.status === 'in_progress') {
      wrap.appendChild(el('div', { class: 'note', style: 'margin-bottom:16px' }, [
        el('b', { text: 'You have a test in progress. ' }), cur.mockTitle + ' — ' + cur.label + ', ' + BMT.fmtClock(cur.remainingSec) + ' left. ',
        el('a', { href: 'test.html', text: 'Resume it' })
      ]));
    }

    if (BMT.progress && !BMT.progress.isNew()) wrap.appendChild(el('div', { class: 'progress-grid' }, [BMT.progress.panel(), BMT.progress.milestoneBlock()]));

    if (!attempts.length) {
      wrap.appendChild(el('div', { class: 'card empty' }, [
        el('div', { class: 'big', text: '📝' }),
        el('h2', { text: 'No tests yet' }),
        el('p', { class: 'muted', text: 'Take a mock test and your score, timing and mistakes will show up here.' }),
        el('a', { class: 'btn btn-primary btn-lg', href: 'test.html?mock=mock-1', text: 'Start Mock Test 1' })
      ]));
    } else {
      var full = attempts.filter(function (a) { return a.mode === 'full' && a.summary; }).reverse();
      if (full.length >= 2) {
        var trend = el('div', { class: 'trend' });
        full.slice(-12).forEach(function (a, i) {
          var h = Math.max(2, Math.round((Math.max(0, a.summary.marks) / a.summary.max) * 100));
          trend.appendChild(el('div', { class: 'col' }, [el('b', { text: String(a.summary.marks) }), el('i', { style: 'height:' + h + '%' }), el('span', { text: '#' + (i + 1) })]));
        });
        wrap.appendChild(el('div', { class: 'card', style: 'margin-bottom:18px' }, [
          el('h2', { text: 'Your full-mock scores so far', style: 'font-size:1.2rem' }),
          trend,
          el('p', { class: 'small muted', style: 'margin:8px 0 0', text: 'Oldest on the left. One bad day means little; the direction over five or six mocks is what counts.' })
        ]));
      }
      var card = el('div', { class: 'card' });
      attempts.forEach(function (a) {
        var s = a.summary || {};
        card.appendChild(el('div', { class: 'attempt-row' }, [
          el('div', {}, [
            el('b', { text: a.mockTitle + ' — ' + a.label }),
            el('div', { class: 'small muted', text: BMT.fmtDate(a.submittedAt) + ' · ' + (s.correct || 0) + ' right, ' + (s.wrong || 0) + ' wrong, ' + (s.skipped || 0) + ' blank' })
          ]),
          el('div', { class: 'score', text: (s.marks !== undefined ? s.marks : '–') + ' / ' + (s.max || '–') }),
          el('div', { class: 'acts' }, [
            el('a', { class: 'btn btn-primary btn-sm', href: 'analysis.html?attempt=' + encodeURIComponent(a.id), text: 'Open analysis' }), ' ',
            el('button', {
              class: 'btn btn-quiet btn-sm', type: 'button', text: 'Delete',
              onclick: function () {
                BMT.modal({
                  title: 'Delete this attempt?',
                  body: 'The score and timing for this attempt will be removed from this browser. Questions already in your mistake notebook stay there.',
                  actions: [{ label: 'Cancel' }, { label: 'Delete', cls: 'btn-danger', onClick: function () { BMT.store.deleteAttempt(a.id); app.innerHTML = ''; showList(); } }]
                });
              }
            })
          ])
        ]));
      });
      wrap.appendChild(card);
    }

    // backup
    var fileInput = el('input', {
      type: 'file', accept: 'application/json,.json', hidden: true,
      onchange: function () {
        var f = fileInput.files[0]; if (!f) return;
        var r = new FileReader();
        r.onload = function () {
          var ok = false;
          try { ok = BMT.store.importAll(JSON.parse(r.result)); } catch (e) { ok = false; }
          BMT.toast(ok ? 'Backup restored.' : 'That file is not a backup from this site.');
          if (ok) { app.innerHTML = ''; showList(); }
        };
        r.readAsText(f);
      }
    });
    wrap.appendChild(el('div', { class: 'card flat', style: 'margin-top:18px' }, [
      el('h3', { text: 'Your data stays on this device' }),
      el('p', { class: 'muted', text: 'There is no login, so nothing is stored on a server. Clearing your browser data deletes your attempts. To keep them safe, or to move to another device, download a backup file.' }),
      el('button', {
        class: 'btn btn-ghost btn-sm', type: 'button', text: 'Download backup',
        onclick: function () {
          var blob = new Blob([JSON.stringify(BMT.store.exportAll())], { type: 'application/json' });
          var a = el('a', { href: URL.createObjectURL(blob), download: 'bitsatprep-backup.json' });
          document.body.appendChild(a); a.click(); a.remove();
        }
      }), ' ',
      el('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: 'Restore from backup', onclick: function () { fileInput.click(); } }),
      fileInput
    ]));
    app.appendChild(wrap);
  }

  /* ---------------- one attempt ---------------- */
  function showAnalysis() {
    var T = result.total;
    document.title = 'Analysis: ' + T.marks + '/' + T.max + ' — ' + attempt.mockTitle;
    var wrap = el('div', { class: 'wrap' });

    wrap.appendChild(el('div', { class: 'page-head' }, [
      el('p', { class: 'crumbs' }, [el('a', { href: 'index.html', text: 'Home' }), ' › ', el('a', { href: 'analysis.html', text: 'My analysis' }), ' › This attempt']),
      el('h1', { text: 'Your analysis' }),
      el('p', { class: 'muted', text: attempt.mockTitle + ' — ' + attempt.label + ' · ' + BMT.fmtDate(attempt.submittedAt) })
    ]));
    if (attempt.autoSubmitted) wrap.appendChild(el('p', { class: 'note', text: 'Time ran out, so the test was submitted for you with the answers you had saved.' }));

    // score
    var pctScore = Math.max(0, Math.round((T.marks / T.max) * 100));
    wrap.appendChild(el('div', { class: 'card' }, [el('div', { class: 'score-hero' }, [
      el('div', { class: 'score-ring', style: '--p:' + pctScore, role: 'img', 'aria-label': 'Score ' + T.marks + ' out of ' + T.max }, [
        el('div', {}, [el('div', {}, [el('b', { id: 'scoreValue', text: String(T.marks) }), el('span', { text: 'out of ' + T.max })])])
      ]),
      el('div', { class: 'kpis' }, [
        kpi(String(T.correct), 'correct (+' + T.correct * 3 + ')', 'good'),
        kpi(String(T.wrong), 'wrong (−' + T.wrong + ')', 'bad'),
        kpi(String(T.skipped), 'left blank'),
        kpi(T.attempted ? T.accuracy + '%' : '–', 'accuracy on attempted'),
        kpi(BMT.fmtDur(T.timeUsed), 'time used of ' + BMT.fmtDur(attempt.durationSec)),
        kpi(T.attempted ? BMT.fmtDur(T.timeUsed / Math.max(1, T.attempted)) : '–', 'per attempted question'),
        kpi(String(T.attempted), 'attempted of ' + T.total),
        kpi(attempt.mode === 'full' ? (attempt.bonusUnlocked ? 'Opened' : 'Not opened') : 'n/a', 'bonus round')
      ])
    ])]));

    if (BMT.progress && attempt.summary) wrap.appendChild(BMT.progress.afterTest(attempt));

    // coach
    var coach = el('div', { class: 'coach' });
    buildInsights().forEach(function (i) {
      coach.appendChild(el('div', { class: 'insight ' + (i.tone || '') }, [
        el('div', { class: 'ico', text: i.icon, 'aria-hidden': 'true' }),
        el('div', {}, [el('b', { text: i.title }), el('p', { text: i.text })])
      ]));
    });
    var aiSlot = el('div', { id: 'aiCoach' });
    wrap.appendChild(el('div', { class: 'block' }, [
      el('h2', { text: 'What this test is telling you' }),
      el('p', { class: 'sub', text: 'Worked out from your answers and your time on each question, by fixed rules, right here in your browser.' }),
      coach, aiSlot
    ]));

    // sections
    var rows = result.sections.map(function (s) {
      var att = s.correct + s.wrong;
      return el('tr', {}, [
        el('td', {}, [el('b', { text: s.name })]),
        el('td', { class: 'num', text: s.marks + ' / ' + s.max }),
        el('td', { class: 'num', text: String(s.correct) }),
        el('td', { class: 'num', text: String(s.wrong) }),
        el('td', { class: 'num', text: String(s.skipped) }),
        el('td', { class: 'num', text: att ? BMT.pct(s.correct, att) + '%' : '–' }),
        el('td', { class: 'num', text: BMT.fmtDur(s.time) }),
        el('td', { class: 'num', text: BMT.fmtDur(s.time / s.total) })
      ]);
    });
    wrap.appendChild(el('div', { class: 'block' }, [
      el('h2', { text: 'Part by part' }),
      el('div', { class: 'table-scroll' }, [el('table', { class: 'data' }, [
        el('thead', {}, [el('tr', {}, ['Part', 'Marks', 'Right', 'Wrong', 'Blank', 'Accuracy', 'Time', 'Per question'].map(function (h, i) { return el('th', { class: i ? 'num' : '', text: h }); }))]),
        el('tbody', {}, rows),
        el('tfoot', {}, [el('tr', {}, [
          el('td', { text: 'Total' }), el('td', { class: 'num', text: T.marks + ' / ' + T.max }), el('td', { class: 'num', text: String(T.correct) }),
          el('td', { class: 'num', text: String(T.wrong) }), el('td', { class: 'num', text: String(T.skipped) }),
          el('td', { class: 'num', text: T.attempted ? T.accuracy + '%' : '–' }), el('td', { class: 'num', text: BMT.fmtDur(T.time) }), el('td', { class: 'num', text: BMT.fmtDur(T.time / T.total) })
        ])])
      ])])
    ]));

    wrap.appendChild(timelineBlock());
    wrap.appendChild(topicBlock());
    wrap.appendChild(nextStepsBlock());
    wrap.appendChild(reviewBlock());
    app.appendChild(wrap);

    setupAI(aiSlot);
  }

  function kpi(big, small, cls) {
    return el('div', { class: 'kpi ' + (cls || '') }, [el('b', { text: big }), el('span', { text: small })]);
  }
  function qLabels(list, max) {
    var names = list.slice(0, max || 6).map(function (r) { return 'Q' + r.n; }).join(', ');
    return names + (list.length > (max || 6) ? ' and ' + (list.length - (max || 6)) + ' more' : '');
  }
  function sum(list, f) { return list.reduce(function (n, x) { return n + f(x); }, 0); }
  function uniq(list) { return list.filter(function (x, i) { return list.indexOf(x) === i; }); }

  /* ---------------- the plain-English read ---------------- */
  function buildInsights() {
    var T = result.total, Q = result.perQ, out = [];

    if (!T.attempted) {
      return [{ tone: 'warn', icon: '🫥', title: 'Nothing was answered', text: 'There is nothing to analyse in this attempt. When you are ready, sit the paper properly, in one go, with a pen and rough paper.' }];
    }

    out.push({
      tone: T.accuracy >= 75 ? 'good' : (T.accuracy >= 50 ? '' : 'bad'), icon: '🎯',
      title: T.marks + ' out of ' + T.max + ', with ' + T.accuracy + '% accuracy on what you attempted',
      text: T.correct + ' right, ' + T.wrong + ' wrong, ' + T.skipped + ' blank. ' +
        (T.wrong ? 'Turning your ' + T.wrong + ' wrong answer' + (T.wrong > 1 ? 's' : '') + ' into right ones is worth ' + T.wrong * 4 + ' marks (you get back the −1 and add the +3). That is the first place to look.' : 'No wrong answers at all. Your next gain is speed: attempt more.')
    });

    var fastWrong = Q.filter(function (r) { return r.result === 'wrong' && r.time < 25; });
    if (T.wrong >= 4 || (T.wrong && T.wrong / T.attempted > 0.25)) {
      out.push({
        tone: 'bad', icon: '✂️',
        title: 'Negative marking took ' + T.wrong + ' mark' + (T.wrong > 1 ? 's' : ''),
        text: 'A blind guess between four options averages out to zero (one time in four you gain 3, three times in four you lose 1), so a guess only pays when you can rule out at least one option first. ' +
          (fastWrong.length ? fastWrong.length + ' of your wrong answers were given in under 25 seconds (' + qLabels(fastWrong) + '), which usually means a rushed read or a guess.' : 'None of your wrong answers were rushed, so these look like real gaps rather than guesses: good news, because gaps can be fixed.')
      });
    }

    var slow = Q.filter(function (r) { return r.time >= 180; });
    if (slow.length >= 2) {
      var slowTime = sum(slow, function (r) { return r.time; }), slowRight = slow.filter(function (r) { return r.result === 'correct'; }).length;
      out.push({
        tone: 'warn', icon: '🕳️',
        title: slow.length + ' questions swallowed ' + BMT.fmtDur(slowTime),
        text: 'You spent three minutes or more on each of ' + qLabels(slow) + ' and got ' + slowRight + ' of them right. At the paper’s pace of about ' + BMT.PACE_SEC + ' seconds a question, that time covers roughly ' + Math.round(slowTime / BMT.PACE_SEC) + ' questions. In the exam: if a question is not moving after 90 seconds, mark it for review and move on.'
      });
    }

    var unseen = Q.filter(function (r) { return !r.visited && !r.bonus; });
    if (unseen.length >= 3) {
      var easyUnseen = unseen.filter(function (r) { return r.level === 'easy'; }).length;
      out.push({
        tone: 'warn', icon: '🙈',
        title: 'You never reached ' + unseen.length + ' questions',
        text: (easyUnseen ? easyUnseen + ' of them were easy-level. ' : '') + 'They were in ' + uniq(unseen.map(function (r) { return r.sectionName; })).join(', ') + '. Next time, make one quick pass through the whole paper first and answer what you know straight away, then return for the rest.'
      });
    }

    var easyMiss = Q.filter(function (r) { return r.level === 'easy' && r.result !== 'correct' && r.visited; });
    if (easyMiss.length >= 2) {
      out.push({
        tone: 'bad', icon: '🍎',
        title: easyMiss.length + ' easy questions got away',
        text: 'These are the cheapest marks to win back (' + qLabels(easyMiss) + '). Topics: ' + uniq(easyMiss.map(function (r) { return r.topic; })).slice(0, 5).join(', ') + '. Redo them today before anything harder.'
      });
    }

    var secs = result.sections.filter(function (s) { return s.id !== 'bonus' && (s.correct + s.wrong) >= 5; });
    if (secs.length >= 2) {
      var byAcc = secs.slice().sort(function (a, b) { return a.correct / (a.correct + a.wrong) - b.correct / (b.correct + b.wrong); });
      var worst = byAcc[0], best = byAcc[byAcc.length - 1];
      var wa = BMT.pct(worst.correct, worst.correct + worst.wrong), ba = BMT.pct(best.correct, best.correct + best.wrong);
      if (ba - wa >= 12) {
        out.push({
          tone: '', icon: '⚖️',
          title: best.name + ' held up (' + ba + '%). ' + worst.name + ' is where accuracy dropped (' + wa + '%)',
          text: 'In ' + worst.name + ' you attempted ' + (worst.correct + worst.wrong) + ' and got ' + worst.correct + ' right. Until that accuracy rises, attempt fewer there and be choosier, and put your revision hours into it this week.'
        });
      }
    }

    var totalTime = sum(result.sections, function (s) { return s.time; });
    if (totalTime > 600 && result.sections.length > 1) {
      var heavy = null;
      result.sections.forEach(function (s) {
        var tShare = s.time / totalTime, qShare = s.total / T.total;
        if (tShare - qShare >= 0.08 && (!heavy || tShare - qShare > heavy.diff)) heavy = { s: s, diff: tShare - qShare, tShare: tShare, qShare: qShare };
      });
      if (heavy) {
        out.push({
          tone: 'warn', icon: '⏳',
          title: heavy.s.name + ' took ' + Math.round(heavy.tShare * 100) + '% of your time for ' + Math.round(heavy.qShare * 100) + '% of the paper',
          text: 'That is ' + BMT.fmtDur(heavy.s.time / heavy.s.total) + ' a question there. It is fine if the marks came with it (' + heavy.s.marks + ' of ' + heavy.s.max + '), but it is time taken from the other parts.'
        });
      }
    }

    var topics = result.topics.filter(function (t) { return t.lost > 0; }).sort(function (a, b) { return b.lost - a.lost; }).slice(0, 3);
    if (topics.length) {
      out.push({
        tone: '', icon: '📌',
        title: 'Revise these first: ' + topics.map(function (t) { return t.topic; }).join(', '),
        text: topics.map(function (t) { return t.topic + ' (' + t.sectionName + '): ' + t.lost + ' marks left behind from ' + t.total + ' question' + (t.total > 1 ? 's' : ''); }).join('. ') + '. One mock is a small sample, so treat this as a lead to check, not a verdict.'
      });
    }

    if (attempt.mode === 'full' && attempt.bonus.length) {
      if (attempt.bonusUnlocked) {
        var b = result.sections.filter(function (s) { return s.id === 'bonus'; })[0];
        if (b) out.push({ tone: b.marks > 0 ? 'good' : 'warn', icon: '🎁', title: 'Bonus round: ' + (b.marks > 0 ? '+' : '') + b.marks + ' marks', text: 'You opened the bonus questions and got ' + b.correct + ' right and ' + b.wrong + ' wrong out of ' + b.total + '.' });
      } else if (T.skipped === 0 && attempt.remainingSec > 240) {
        out.push({ tone: 'warn', icon: '🎁', title: 'You could have opened the bonus round', text: 'All questions were answered with ' + BMT.fmtDur(attempt.remainingSec) + ' still on the clock. That was up to ' + attempt.bonus.length * 3 + ' more marks on offer.' });
      } else if (T.accuracy < 70) {
        out.push({ tone: '', icon: '🎁', title: 'Do not chase the bonus round yet', text: 'To open it you must answer every question, including the ones you would rather skip. At ' + T.accuracy + '% accuracy, forcing answers would cost more than the bonus gives. Build accuracy first; the bonus is for later mocks.' });
      }
    }
    return out;
  }

  /* ---------------- time per question ---------------- */
  function timelineBlock() {
    var CAP = 240;
    var tip = el('div', { class: 'timeline-tip', text: 'Tap or hover a bar to see the question.' });
    var tl = el('div', { class: 'timeline' });
    var prevSec = null;
    result.perQ.forEach(function (r) {
      var key = r.bonus ? 'bonus' : r.sectionId;
      var bar = el('div', {
        class: 'bar ' + r.result + (prevSec && prevSec !== key ? ' gap' : ''),
        style: 'height:' + Math.max(3, Math.round((Math.min(r.time, CAP) / CAP) * 100)) + '%',
        title: 'Q' + r.n + ' · ' + BMT.fmtDur(r.time) + ' · ' + r.result
      });
      function show() { tip.textContent = 'Q' + r.n + ' · ' + r.sectionName + ' · ' + r.topic + ' · ' + BMT.fmtDur(r.time) + ' · ' + (r.result === 'skipped' ? 'left blank' : r.result); }
      bar.addEventListener('mouseenter', show);
      bar.addEventListener('click', function () { show(); openQuestion(r.id); });
      tl.appendChild(bar);
      prevSec = key;
    });
    tl.appendChild(el('div', { class: 'pace', style: 'bottom:' + Math.round((BMT.PACE_SEC / CAP) * 100) + '%' }, [el('span', { text: 'exam pace ≈ ' + BMT.PACE_SEC + ' s' })]));
    var labels = el('div', { class: 'timeline-labels' });
    result.sections.forEach(function (s) { labels.appendChild(el('span', { style: 'flex:' + s.total + ' 1 0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;min-width:0', text: s.short || s.name })); });
    return el('div', { class: 'block' }, [
      el('h2', { text: 'Where your time went' }),
      el('p', { class: 'sub' }, ['One bar per question, in paper order. Taller means longer (the scale tops out at 4 minutes). ',
        el('span', { class: 'chip good', text: 'right' }), ' ', el('span', { class: 'chip bad', text: 'wrong' }), ' ', el('span', { class: 'chip', text: 'blank' })]),
      tl, labels, tip
    ]);
  }

  /* ---------------- topics ---------------- */
  function topicBlock() {
    var topics = result.topics.slice().sort(function (a, b) { return b.lost - a.lost || b.total - a.total; });
    var box = el('div', { class: 'card flat' });
    var LIMIT = 10, hidden = [];
    topics.forEach(function (t, i) {
      var row = el('div', { class: 'topic-row', hidden: i >= LIMIT }, [
        el('div', { class: 'name' }, [el('b', { text: t.topic }), el('small', { text: t.sectionName + ' · ' + t.total + ' question' + (t.total > 1 ? 's' : '') })]),
        el('div', { class: 'track', title: t.correct + ' right, ' + t.wrong + ' wrong, ' + t.skipped + ' blank' }, [
          el('i', { class: 'g', style: 'width:' + (t.correct / t.total) * 100 + '%' }),
          el('i', { class: 'r', style: 'width:' + (t.wrong / t.total) * 100 + '%' }),
          el('i', { class: 's', style: 'width:' + (t.skipped / t.total) * 100 + '%' })
        ]),
        el('div', { class: 'lost', text: t.lost ? '−' + t.lost + ' marks' : '✓ full marks' })
      ]);
      if (i >= LIMIT) hidden.push(row);
      box.appendChild(row);
    });
    if (hidden.length) {
      var more = el('button', {
        class: 'btn btn-quiet btn-sm', type: 'button', style: 'margin-top:8px', text: 'Show all ' + topics.length + ' topics',
        onclick: function () { hidden.forEach(function (r) { r.hidden = false; }); more.remove(); }
      });
      box.appendChild(more);
    }
    return el('div', { class: 'block' }, [
      el('h2', { text: 'Where the marks went, topic by topic' }),
      el('p', { class: 'sub', text: 'Sorted by marks left behind. A wrong answer counts as 4 (the −1 plus the +3 you missed), a blank as 3.' }),
      box
    ]);
  }

  /* ---------------- what to do now ---------------- */
  function nextStepsBlock() {
    var missed = result.perQ.filter(function (r) { return r.result !== 'correct'; });
    var untagged = missed.filter(function (r) { var e = notebook[mock.id + ':' + r.id]; return !e || !e.reason; }).length;
    var wrong = result.total.wrong;
    var items = [
      wrong ? 'Go through the ' + wrong + ' wrong answer' + (wrong > 1 ? 's' : '') + ' below. Before you open a solution, try the question once more on paper.' : 'No wrong answers to go through. Look at the blanks instead and see which ones you could actually have done.',
      'Tag each miss with the reason it went wrong (' + untagged + ' still untagged). After three or four mocks the tags show your pattern: concepts, formulas or silly mistakes.',
      'Open your mistake notebook tomorrow and re-attempt these questions cold. A question leaves the notebook only when you get it right again.',
      'Take your next mock within a day or two, at the same time of day as your exam slot if you know it.'
    ];
    return el('div', { class: 'block' }, [
      el('h2', { text: 'What to do in the next 24 hours' }),
      el('div', { class: 'card flat' }, [
        el('ol', { class: 'next-steps' }, items.map(function (t) { return el('li', {}, [el('span', { text: t })]); })),
        el('div', { class: 'hero-cta', style: 'margin-bottom:0' }, [
          el('a', { class: 'btn btn-primary', href: 'notebook.html', text: 'Open my mistake notebook' }),
          el('a', { class: 'btn btn-ghost', href: 'how-to-analyse-a-mock-test.html', text: 'How to analyse a mock properly' })
        ])
      ])
    ]);
  }

  /* ---------------- question review ---------------- */
  var listBox, cards = {};
  function reviewBlock() {
    var T = result.total;
    filter.kind = T.wrong ? 'wrong' : 'all';
    var kinds = [
      ['all', 'All ' + T.total], ['wrong', 'Wrong ' + T.wrong], ['skipped', 'Blank ' + T.skipped], ['correct', 'Right ' + T.correct],
      ['marked', 'Marked ' + result.perQ.filter(function (r) { return r.marked; }).length],
      ['slow', '3 min+ ' + result.perQ.filter(function (r) { return r.time >= 180; }).length]
    ];
    var bar = el('div', { class: 'filters' });
    kinds.forEach(function (k) {
      bar.appendChild(el('button', {
        class: 'filter' + (filter.kind === k[0] ? ' active' : ''), type: 'button', text: k[1], 'data-kind': k[0],
        onclick: function () { filter.kind = k[0]; BMT.$$('.filter', bar).forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-kind') === k[0]); }); renderList(); }
      }));
    });
    if (result.sections.length > 1) {
      var sel = el('select', { 'aria-label': 'Part', onchange: function () { filter.section = sel.value; renderList(); } }, [el('option', { value: 'all', text: 'All parts' })]);
      result.sections.forEach(function (s) { sel.appendChild(el('option', { value: s.id, text: s.name })); });
      bar.appendChild(sel);
    }
    listBox = el('div', { id: 'reviewList' });
    var block = el('div', { class: 'block', id: 'review' }, [
      el('h2', { text: 'Every question, with solutions' }),
      el('p', { class: 'sub', text: 'Open a question to see the correct answer, the solution, and to note why it went wrong.' }),
      bar, listBox
    ]);
    renderList();
    return block;
  }

  function matches(r) {
    if (filter.section !== 'all' && (r.bonus ? 'bonus' : r.sectionId) !== filter.section) return false;
    if (filter.kind === 'all') return true;
    if (filter.kind === 'marked') return r.marked;
    if (filter.kind === 'slow') return r.time >= 180;
    return r.result === filter.kind;
  }

  function renderList() {
    listBox.innerHTML = ''; cards = {};
    var list = result.perQ.filter(matches);
    if (!list.length) { listBox.appendChild(el('p', { class: 'muted', text: 'Nothing in this filter.' })); return; }
    list.forEach(function (r) { listBox.appendChild(card(r)); });
  }

  function card(r) {
    var q = qmap[r.id].q;
    var chip = r.result === 'correct' ? el('span', { class: 'chip good', text: 'Right +3' })
      : r.result === 'wrong' ? el('span', { class: 'chip bad', text: 'Wrong −1' }) : el('span', { class: 'chip', text: 'Blank 0' });
    var body = el('div', { class: 'rq-body', hidden: true });
    var caret = el('span', { class: 'caret', text: '▾' });
    var head = el('button', { class: 'rq-head', type: 'button', 'aria-expanded': 'false', onclick: toggle }, [
      el('span', { class: 'id', text: 'Q' + r.n }), chip,
      el('span', { class: 'chip', text: r.topic }),
      el('span', { class: 'chip' + (r.time >= 180 ? ' warn' : ''), text: BMT.fmtDur(r.time) }),
      el('span', { class: 'peek', text: BMT.plain(q.q) }), caret
    ]);
    var box = el('div', { class: 'rq ' + r.result, id: 'rq-' + r.id }, [head, body]);
    var built = false;
    function toggle() {
      if (!built) { fill(body, r, q); built = true; }
      body.hidden = !body.hidden;
      head.setAttribute('aria-expanded', body.hidden ? 'false' : 'true');
      caret.textContent = body.hidden ? '▾' : '▴';
    }
    cards[r.id] = { open: function () { if (body.hidden) toggle(); box.scrollIntoView({ behavior: 'smooth', block: 'start' }); } };
    return box;
  }

  function openQuestion(id) {
    if (!cards[id]) {
      filter.kind = 'all'; filter.section = 'all';
      BMT.$$('#review .filter').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-kind') === 'all'); });
      var sel = $('#review select'); if (sel) sel.value = 'all';
      renderList();
    }
    if (cards[id]) cards[id].open();
  }

  function fill(body, r, q) {
    body.appendChild(el('p', { class: 'small muted', style: 'margin:12px 0 8px', text: r.sectionName + ' · ' + r.topic + ' · ' + r.level + ' · you spent ' + BMT.fmtDur(r.time) + (r.marked ? ' · you marked it for review' : '') }));
    if (q.context) body.appendChild(el('div', { class: 'qcontext', rich: q.context }));
    body.appendChild(el('div', { class: 'qtext', rich: q.q }));
    q.options.forEach(function (text, i) {
      var cls = i === q.answer ? ' correct' : (r.chosen === i ? ' chosen-wrong' : '');
      var tag = i === q.answer ? (r.chosen === i ? 'Correct · your answer' : 'Correct answer') : (r.chosen === i ? 'Your answer' : '');
      body.appendChild(el('div', { class: 'ropt' + cls }, [
        el('span', { class: 'letter', text: 'ABCD'[i] }), el('span', { class: 'otext', rich: text }),
        tag ? el('span', { class: 'tag', text: tag }) : null
      ]));
    });
    body.appendChild(el('div', { class: 'solution' }, [el('h4', { text: 'Solution' }), el('div', { rich: q.sol })]));

    if (r.result !== 'correct') {
      var key = mock.id + ':' + r.id;
      var entry = notebook[key];
      var chips = el('div', { class: 'reasons' });
      BMT.REASONS.forEach(function (reason) {
        chips.appendChild(el('button', {
          class: 'reason' + (entry && entry.reason === reason.id ? ' active' : ''), type: 'button', text: reason.label, 'data-reason': reason.id,
          onclick: function () {
            var nb = BMT.store.getNotebook(), e = nb[key]; if (!e) return;
            e.reason = e.reason === reason.id ? '' : reason.id;
            BMT.store.setNotebook(nb); notebook = nb;
            BMT.$$('.reason', chips).forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-reason') === e.reason); });
          }
        }));
      });
      var note = el('textarea', {
        placeholder: 'One line to your future self: what will you do differently next time?', 'aria-label': 'Note',
        onchange: function () { var nb = BMT.store.getNotebook(); if (nb[key]) { nb[key].note = note.value.slice(0, 600); BMT.store.setNotebook(nb); notebook = nb; BMT.toast('Saved to your notebook.', 1400); } }
      });
      note.value = (entry && entry.note) || '';
      body.appendChild(el('div', { class: 'why' }, [el('h4', { text: r.result === 'wrong' ? 'Why did this go wrong?' : 'Why did you leave it?' }), chips, note]));
    }
    if (BMT.ai && BMT.ai.enabled) body.appendChild(BMT.ai.explainButton(mock, r, q));
  }

  /* ---------------- optional AI coach ---------------- */
  // Only appears when the site owner has switched the AI helper on
  // (see netlify/functions/coach.mjs). Otherwise nothing is shown.
  function setupAI(slot) {
    if (!BMT.ai) return;
    BMT.ai.ready.then(function () {
      if (!BMT.ai.enabled) return;
      var out = el('div', { class: 'ai-box', hidden: true });
      var btn = el('button', {
        class: 'btn btn-dark', type: 'button', style: 'margin-top:12px', text: '✨ Ask the AI coach for a study plan from this test',
        onclick: function () {
          btn.disabled = true; out.hidden = false; out.textContent = 'Thinking…';
          BMT.ai.ask({ kind: 'coach', mock: attempt.mockId, summary: BMT.ai.summarise(attempt, result) })
            .then(function (t) { out.textContent = t; })
            .catch(function (e) { out.textContent = e.message; btn.disabled = false; });
        }
      });
      slot.appendChild(btn); slot.appendChild(out);
      slot.appendChild(el('p', { class: 'small muted', style: 'margin-top:6px', text: 'Written by an AI model from your scores and timing. It can be wrong; the numbers above are the ground truth.' }));
    });
  }
})();
