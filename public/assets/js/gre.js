/* GRE practice on gre-mock-test.html.
   ?m=5 and ?m=20 are short workouts, ?m=v1 v2 q1 q2 are single sections at the real length,
   ?m=full is the four sections in a row, ?m=retry is the questions you got wrong before.
   No answers are shown until the end. Then: the score, where the marks and the minutes went,
   what to fix, and a worked solution for every question. Everything is kept in this browser only. */
(function () {
  'use strict';
  var BMT = window.BMT, el = BMT.el;
  var PAGE = 'gre-mock-test.html', KEY = 'bmt:v1:gre:', SET_ID = 'gre-1';
  function load(k, d) { try { var v = localStorage.getItem(KEY + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch (e) { /* storage full or off */ } }
  function drop(k) { try { localStorage.removeItem(KEY + k); } catch (e) { /* nothing to do */ } }

  // Seconds a question on the real test: Verbal 18 min for 12 questions, Quant 21 min for 12 (ETS test structure).
  var PACE = { v: 90, q: 105 };
  var TYPES = {
    tc: 'Text Completion', se: 'Sentence Equivalence', rc: 'Reading Comprehension',
    qc: 'Quantitative Comparison', mc: 'Multiple choice, one answer', mcm: 'Multiple choice, one or more',
    ne: 'Numeric Entry', di: 'Data Interpretation'
  };
  var TIPS = {
    tc: 'Cover the choices and predict your own word from the clue words (although, because, far from). Then look for it.',
    se: 'The two answers must give sentences that mean the same. Find the pair first: a word that fits but has no partner is wrong.',
    rc: 'Go back to the passage for proof before you pick. The right choice says what the passage says, in other words, and goes no further.',
    qc: 'Test more than one kind of number: a negative, zero, a fraction, a large value. If two allowed values give different results, the answer is the fourth choice.',
    mc: 'Check what is being asked (percent of the original, or of the new total?) before you calculate. The wrong choices are built from the common slips.',
    mcm: 'Test every choice on its own. One may be right or several, and there is no part credit.',
    ne: 'There are no choices to lean on, so check the unit and whether a fraction or a decimal is wanted before you type.',
    di: 'Read the title, the column heads and the units first. Most wrong answers use the right method on the wrong row or year.'
  };
  var ORDER = ['tc', 'se', 'rc', 'qc', 'mc', 'mcm', 'ne', 'di'];
  var MODE_NAMES = { '5': '5-minute GRE workout', '20': '20-minute GRE workout', full: 'Full GRE mock test', retry: 'Retry my mistakes' };

  var SET, QMAP = {};
  function typeOf(q) { return q.t ? 'di' : q.type; }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function clock(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60); }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }

  /* ---------------- answers ---------------- */
  function parseNum(s) {
    s = String(s === null || s === undefined ? '' : s).replace(/,/g, '').replace(/\u2212/g, '-').replace(/\s+/g, '');
    if (!s) return null;
    var parts = s.split('/'), ok = /^-?(\d+\.?\d*|\.\d+)$/;
    if (parts.length === 2) { if (!ok.test(parts[0]) || !ok.test(parts[1]) || parseFloat(parts[1]) === 0) return null; return parseFloat(parts[0]) / parseFloat(parts[1]); }
    return parts.length === 1 && ok.test(s) ? parseFloat(s) : null;
  }
  function answered(q, a) {
    if (a === null || a === undefined) return false;
    if (q.kind === 'multi') return a.length > 0;
    if (q.kind === 'blanks') return a.some(function (x) { return x !== null && x !== undefined; });
    if (q.kind === 'num') return /\d/.test(String(a));
    return true;
  }
  function isRight(q, a) {
    if (!answered(q, a)) return false;
    if (q.kind === 'single' || q.kind === 'sentence') return a === q.answer;
    if (q.kind === 'multi') return a.slice().sort().join(',') === q.answer.slice().sort().join(',');
    if (q.kind === 'blanks') return q.answer.every(function (x, i) { return a[i] === x; });
    var mine = parseNum(a), key = parseNum(q.answer);
    return mine !== null && Math.abs(mine - key) < 1e-9;
  }
  function sentences(pid) { var out = []; SET.passages[pid].forEach(function (para) { para.forEach(function (s) { out.push(s); }); }); return out; }
  function answerText(q, a) {
    if (!answered(q, a)) return 'No answer';
    if (q.kind === 'single') return q.options[a];
    if (q.kind === 'multi') return a.slice().sort().map(function (i) { return q.options[i]; }).join(' and ');
    if (q.kind === 'blanks') return q.blanks.map(function (b, i) { return a[i] === null || a[i] === undefined ? '(blank)' : b[a[i]]; }).join(' / ');
    if (q.kind === 'sentence') return '\u201c' + sentences(q.p)[a] + '\u201d';
    return String(a);
  }

  /* ---------------- choosing questions ---------------- */
  function pick(pool, n, seen) {
    var fresh = shuffle(pool.filter(function (q) { return !seen[q.id]; }));
    if (fresh.length < n) { pool.forEach(function (q) { delete seen[q.id]; }); fresh = fresh.concat(shuffle(pool.filter(function (q) { return fresh.indexOf(q) < 0; }))); }
    return fresh.slice(0, n);
  }
  function plan(mode) {
    var Q = SET.questions, seen = load('seen', {}), ids = [];
    var free = function (m, types) { return Q.filter(function (q) { return q.m === m && !q.p && !q.t && (!types || types.indexOf(q.type) >= 0); }); };
    var add = function (list) { list.forEach(function (q) { ids.push(q.id); }); };
    if (SET.forms[mode]) return [SET.forms[mode]];
    if (mode === 'full') return ['v1', 'q1', 'v2', 'q2'].map(function (k) { return SET.forms[k]; });
    if (mode === '5') {   // three questions, verbal and quant taking turns at being the pair
      var done = load('attempts', []).filter(function (a) { return a.mode === '5'; }).length;
      add(pick(free('v'), done % 2 ? 1 : 2, seen)); add(pick(free('q'), done % 2 ? 2 : 1, seen));
      save('seen', seen);
      return [{ name: MODE_NAMES['5'], m: 'x', minutes: 5, ids: ids }];
    }
    if (mode === '20') {  // six verbal (with one short passage), then six quant
      add(pick(free('v', ['tc']), 2, seen)); add(pick(free('v', ['se']), 2, seen));
      var pair = ['A', 'E'].map(function (p) { return Q.filter(function (q) { return q.p === p; }); });
      pair.sort(function (a, b) { return (seen[a[0].id] ? 1 : 0) - (seen[b[0].id] ? 1 : 0); });
      add(pair[0]);
      add(pick(free('q', ['qc']), 2, seen)); add(pick(free('q', ['mc']), 2, seen)); add(pick(free('q', ['mcm', 'ne']), 2, seen));
      save('seen', seen);
      return [{ name: MODE_NAMES['20'], m: 'x', minutes: 20, ids: ids }];
    }
    if (mode === 'retry') {
      var miss = Object.keys(load('mistakes', {})).filter(function (id) { return QMAP[id]; });
      miss.sort(function (a, b) { return (QMAP[a].m < QMAP[b].m ? 1 : QMAP[a].m > QMAP[b].m ? -1 : 0) || (a < b ? -1 : 1); });
      miss = miss.slice(0, 15);
      if (!miss.length) return null;
      var secs = miss.reduce(function (s, id) { return s + PACE[QMAP[id].m]; }, 0);
      return [{ name: MODE_NAMES.retry, m: 'x', minutes: Math.ceil(secs / 60), ids: miss }];
    }
    return null;
  }

  /* ---------------- start-up ---------------- */
  document.addEventListener('DOMContentLoaded', function () {
    SET = (window.GRE_SETS || {})[SET_ID];
    var hub = BMT.$('#hub'), box = BMT.$('#quiz');
    if (!SET || !hub || !box) return;
    SET.questions.forEach(function (q) { QMAP[q.id] = q; });
    var mode = BMT.param('m'), live = load('live', null);
    if (live && live.set !== SET_ID) { drop('live'); live = null; }
    if (!mode) { hubExtras(live); return; }
    var st = live && live.mode === mode ? live : null;
    if (!st) {
      var sections = plan(mode);
      if (!sections) { hubExtras(live); return; }
      st = { set: SET_ID, mode: mode, sections: sections.map(function (s) { return { name: s.name, m: s.m, minutes: s.minutes, ids: s.ids.slice() }; }), si: 0, idx: 0, answers: {}, times: {}, marks: {}, used: [], endAt: null, startedAt: Date.now() };
    }
    hub.hidden = true;
    document.title = (MODE_NAMES[mode] || st.sections[0].name) + ' | BitsatPrep';
    run(box, st);
  });

  // On the hub: a test left half-way, and what this browser knows about your practice so far.
  function hubExtras(live) {
    var slot = BMT.$('#greSlot'); if (!slot) return;
    if (live) {
      var name = MODE_NAMES[live.mode] || (SET.forms[live.mode] || {}).name || 'a test';
      slot.appendChild(el('div', { class: 'note info', style: 'margin:0 0 16px' }, [
        el('b', { text: 'You have a test in progress: ' + name + '. ' }),
        el('a', { href: PAGE + '?m=' + live.mode, text: 'Go back to it' }), ' · ',
        el('button', { type: 'button', class: 'linklike', text: 'Discard it', onclick: function () { drop('live'); location.reload(); } })
      ]));
    }
    var at = load('attempts', []); if (!at.length) return;
    var agg = {}, right = 0, n = 0;
    at.forEach(function (a) { right += a.right; n += a.n; Object.keys(a.types || {}).forEach(function (t) { var x = agg[t] = agg[t] || [0, 0, 0]; x[0] += a.types[t][0]; x[1] += a.types[t][1]; x[2] += a.types[t][2]; }); });
    var miss = Object.keys(load('mistakes', {})).filter(function (id) { return QMAP[id]; }).length;
    var card = el('div', { class: 'card', style: 'margin:0 0 22px' }, [
      el('p', { class: 'eyebrow', text: 'Your GRE practice on this device' }),
      el('p', { style: 'margin:0 0 6px' }, [el('b', { text: plural(at.length, 'session') + ' · ' + right + ' of ' + n + ' right (' + BMT.pct(right, n) + '%)' })]),
      bars(agg)
    ]);
    var weak = weakest(agg, 4);
    if (weak) card.appendChild(el('p', { class: 'small', style: 'margin:6px 0 10px' }, [el('b', { text: 'Weakest so far: ' + TYPES[weak] + '. ' }), TIPS[weak]]));
    var last = at.slice(-3).reverse().map(function (a) { return BMT.fmtDate(a.at) + ': ' + (MODE_NAMES[a.mode] || (SET.forms[a.mode] || {}).name || a.mode) + ', ' + a.right + ' of ' + a.n; }).join(' · ');
    card.appendChild(el('p', { class: 'small muted', style: 'margin:0 0 10px', text: 'Latest: ' + last }));
    if (miss) card.appendChild(el('a', { class: 'btn btn-primary btn-sm', href: PAGE + '?m=retry', text: 'Retry my ' + plural(miss, 'mistake') }));
    slot.appendChild(card);
  }

  function weakest(agg, min) {
    var worst = null, low = 0.61;
    ORDER.forEach(function (t) { var x = agg[t]; if (x && x[1] >= min && x[0] / x[1] < low) { low = x[0] / x[1]; worst = t; } });
    return worst;
  }
  function bars(agg) {
    return el('div', { class: 'g-bars' }, ORDER.filter(function (t) { return agg[t] && agg[t][1]; }).map(function (t) {
      var x = agg[t], p = BMT.pct(x[0], x[1]);
      return el('div', { class: 'g-bar' }, [
        el('span', { text: TYPES[t] }),
        el('span', { class: 'track', role: 'img', 'aria-label': p + ' percent right' }, [el('span', { class: 'fill' + (p >= 75 ? ' high' : p < 50 ? ' low' : ''), style: 'width:' + Math.max(p, 3) + '%' })]),
        el('span', { class: 'n', text: x[0] + ' of ' + x[1] + ' · ' + clock(x[2] / x[1]) + ' each' })
      ]);
    }));
  }

  /* ---------------- the timed test ---------------- */
  function run(box, st) {
    var tick = null, clockEl = null, shownAt = null, curId = null, over = false, calc = null;
    function sec() { return st.sections[st.si]; }
    function persist() { save('live', st); }
    function left() { return Math.max(0, Math.round((st.endAt - Date.now()) / 1000)); }
    function leave() { if (curId && shownAt) st.times[curId] = (st.times[curId] || 0) + (Date.now() - shownAt) / 1000; shownAt = null; curId = null; }
    function paintClock() {
      if (!clockEl) return; var s = left();
      clockEl.textContent = clock(s);
      clockEl.className = 'chip wk-clock' + (s <= 60 ? ' bad' : '');
    }
    function stopTick() { if (tick) clearInterval(tick); tick = null; }
    function closeCalc() { if (calc) { calc.remove(); calc = null; } }

    // The screen before a section: what is coming, and a button that starts the clock.
    function gate() {
      stopTick(); closeCalc(); box.textContent = ''; window.scrollTo(0, 0);
      var s = sec(), many = st.sections.length > 1, short = st.mode === '5' || st.mode === '20';
      box.appendChild(el('p', { class: 'crumbs' }, [el('a', { href: 'index.html', text: 'Home' }), ' › ', el('a', { href: PAGE, text: 'GRE practice' }), ' › ' + (MODE_NAMES[st.mode] || s.name)]));
      if (many) box.appendChild(el('p', { class: 'eyebrow', text: 'Section ' + (st.si + 1) + ' of ' + st.sections.length }));
      box.appendChild(el('h1', { text: s.name }));
      box.appendChild(el('p', { class: 'lead', text: plural(s.ids.length, 'question') + ' in ' + s.minutes + ' minutes. The clock starts when you press the button.' }));
      var rules = [
        'You can skip a question, mark it, come back and change an answer, as long as the section is still running.',
        'One mark for each right answer. Nothing is taken off for a wrong one, so do not leave a blank.',
        'Answers and solutions appear only at the end.'
      ];
      if (s.m !== 'v') rules.push('A basic calculator is on the screen for the Quant questions.');
      if (many) rules.push(st.si === 0 ? 'Once a section ends you cannot go back to it. The real test moves straight from one section to the next; here you start each one yourself.' : 'The section you just finished is closed. Start this one when you are ready.');
      box.appendChild(el('ul', {}, rules.map(function (r) { return el('li', { text: r }); })));
      box.appendChild(el('p', { class: 'wk-actions' }, [
        el('button', { class: 'btn btn-primary btn-lg', type: 'button', text: short || st.si === 0 ? 'Start the clock' : 'Start section ' + (st.si + 1), onclick: begin }),
        st.si === 0 ? el('a', { class: 'btn btn-ghost', href: PAGE, text: 'Not now' }) : null
      ]));
    }
    function begin() {
      st.endAt = Date.now() + sec().minutes * 60000; st.idx = 0; persist();
      if (st.si === 0) BMT.count('GRE started: ' + st.mode);
      startTick(); show();
    }
    function startTick() { stopTick(); tick = setInterval(function () { if (over) return; paintClock(); if (left() <= 0) endSection(true); }, 500); }

    function setAnswer(id, a) { st.answers[id] = a; persist(); }

    function show() {
      leave(); box.textContent = '';
      var s = sec(), id = s.ids[st.idx], q = QMAP[id], a = st.answers[id];
      curId = id; shownAt = Date.now();
      clockEl = el('span', { class: 'chip wk-clock', role: 'timer', 'aria-label': 'Time left in this section' });
      box.appendChild(el('div', { class: 'wk-bar' }, [
        el('div', {}, [el('b', { class: 'wk-name', text: s.name }), el('span', { class: 'muted small', text: 'Question ' + (st.idx + 1) + ' of ' + s.ids.length })]),
        el('div', { class: 'g-tools' }, [
          q.m === 'q' ? el('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: 'Calculator', onclick: toggleCalc }) : null,
          el('button', { class: 'btn btn-ghost btn-sm' + (st.marks[id] ? ' is-on' : ''), type: 'button', 'aria-pressed': st.marks[id] ? 'true' : 'false', text: st.marks[id] ? 'Marked ✓' : 'Mark', onclick: function () { if (st.marks[id]) delete st.marks[id]; else st.marks[id] = 1; persist(); show(); } }),
          clockEl
        ])
      ]));
      paintClock();
      if (q.m !== 'q') closeCalc();
      box.appendChild(el('div', { class: 'wk-dots', role: 'group', 'aria-label': 'Questions in this section' }, s.ids.map(function (qid, i) {
        var done = answered(QMAP[qid], st.answers[qid]);
        return el('button', { type: 'button', class: 'wk-dot' + (i === st.idx ? ' now' : '') + (done ? ' done' : '') + (st.marks[qid] ? ' marked' : ''), text: String(i + 1),
          'aria-label': 'Question ' + (i + 1) + (done ? ', answered' : ', not answered') + (st.marks[qid] ? ', marked' : ''), onclick: function () { st.idx = i; persist(); show(); } });
      })));
      var card = el('div', { class: 'qcard wk-card' });
      card.appendChild(el('div', { style: 'margin-bottom:12px' }, [el('span', { class: 'chip', text: TYPES[typeOf(q)] })]));
      // a click redraws the question; typing only stores the answer, so the box keeps its cursor
      body(card, q, a, false, function (val) { setAnswer(id, val); show(); }, function (val) { setAnswer(id, val); });
      box.appendChild(card);
      var last = st.idx === s.ids.length - 1;
      box.appendChild(el('div', { class: 'wk-nav' }, [
        st.idx > 0 ? el('button', { class: 'btn btn-ghost', type: 'button', text: '← Back', onclick: function () { st.idx--; persist(); show(); } }) : el('span'),
        el('div', { class: 'wk-actions' }, [
          last ? null : el('button', { class: 'btn btn-ghost', type: 'button', text: 'Finish section', onclick: askEnd }),
          last ? el('button', { class: 'btn btn-primary', type: 'button', text: st.si === st.sections.length - 1 ? 'Finish and see my analysis' : 'Finish this section', onclick: askEnd })
            : el('button', { class: 'btn btn-primary', type: 'button', text: answered(q, a) ? 'Next →' : 'Skip →', onclick: function () { st.idx++; persist(); show(); } })
        ])
      ]));
    }

    function askEnd() {
      var s = sec(), open = s.ids.filter(function (id) { return !answered(QMAP[id], st.answers[id]); }).length;
      if (!open && left() < 20) { endSection(false); return; }
      BMT.modal({
        title: 'Finish this section?',
        body: (open ? 'You have ' + plural(open, 'question') + ' without an answer. A wrong answer costs nothing, so put a guess on each. ' : 'Every question has an answer. ') + clock(left()) + ' is left on the clock. You cannot come back to this section.',
        actions: [{ label: 'Keep working', cls: 'btn-primary' }, { label: 'Finish section', cls: 'btn-ghost', onClick: function () { endSection(false); } }]
      });
    }

    function endSection(timeUp) {
      if (over) return;
      leave(); stopTick(); closeCalc();
      st.used[st.si] = Math.min(sec().minutes * 60, Math.round(sec().minutes * 60 - (timeUp ? 0 : left())));
      if (st.si < st.sections.length - 1) {
        st.si++; st.idx = 0; st.endAt = null; persist();
        if (timeUp) BMT.toast('Time is up for that section.');
        gate(); return;
      }
      over = true; finish(timeUp);
    }

    /* A small four-function calculator with a square root, for the Quant questions. */
    function toggleCalc() {
      if (calc) { closeCalc(); return; }
      var cur = '0', acc = null, op = null, fresh = true;
      var out = el('output', { text: '0' });
      function fmt(n) { if (!isFinite(n)) return 'Error'; var s = String(Math.round(n * 1e10) / 1e10); return s.length > 14 ? n.toPrecision(10) : s; }
      function apply() { var b = parseFloat(cur); if (op === null || acc === null) return b; return op === '+' ? acc + b : op === '−' ? acc - b : op === '×' ? acc * b : acc / b; }
      function press(k) {
        if (cur === 'Error' && k !== 'C') return;
        if (/^[0-9]$/.test(k)) { cur = fresh || cur === '0' ? k : cur + k; fresh = false; }
        else if (k === '.') { if (fresh) { cur = '0.'; fresh = false; } else if (cur.indexOf('.') < 0) cur += '.'; }
        else if (k === 'C') { cur = '0'; acc = null; op = null; fresh = true; }
        else if (k === '±') { if (cur !== '0') cur = cur.charAt(0) === '-' ? cur.slice(1) : '-' + cur; }
        else if (k === '√') { cur = parseFloat(cur) < 0 ? 'Error' : fmt(Math.sqrt(parseFloat(cur))); fresh = true; }
        else if (k === '=') { cur = fmt(apply()); acc = null; op = null; fresh = true; }
        else { if (op !== null && !fresh) cur = fmt(apply()); acc = parseFloat(cur); op = k; fresh = true; }
        out.textContent = cur;
      }
      var keys = ['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', '.', '±', '+', 'C', '√', '='];
      calc = el('div', { class: 'g-calc', role: 'group', 'aria-label': 'Calculator' }, [
        el('div', { class: 'head' }, [el('b', { text: 'Calculator' }), el('button', { type: 'button', class: 'linklike', text: 'Close', onclick: closeCalc })]),
        out,
        el('div', { class: 'keys' }, keys.map(function (k) {
          return el('button', { type: 'button', class: /[0-9.]/.test(k) ? '' : k === '=' ? 'eq' : 'op', text: k, 'aria-label': ({ '÷': 'divide', '×': 'times', '−': 'minus', '+': 'plus', '±': 'change sign', '√': 'square root', 'C': 'clear', '=': 'equals' })[k] || k, onclick: function () { press(k); } });
        })),
        el('p', { class: 'small muted', style: 'margin:8px 0 0', text: 'Works left to right: 7 + 3 × 2 gives 20.' })
      ]);
      document.body.appendChild(calc);
    }

    /* ---------------- the end: score, analysis, solutions ---------------- */
    function finish(timeUp) {
      drop('live');
      var rows = [], seen = load('seen', {}), miss = load('mistakes', {}), now = Date.now();
      st.sections.forEach(function (s, si) {
        s.ids.forEach(function (id, i) {
          var q = QMAP[id], a = st.answers[id], has = answered(q, a), ok = isRight(q, a);
          rows.push({ q: q, a: a, has: has, ok: ok, secs: Math.round(st.times[id] || 0), si: si, no: i + 1 });
          seen[id] = 1;
          if (ok) delete miss[id]; else miss[id] = { at: now, n: ((miss[id] || {}).n || 0) + 1 };
        });
      });
      var tot = { right: 0, blank: 0, n: rows.length, v: [0, 0, 0], q: [0, 0, 0], types: {} };
      rows.forEach(function (r) {
        if (r.ok) tot.right++; if (!r.has) tot.blank++;
        var m = tot[r.q.m]; m[1]++; m[2] += r.secs; if (r.ok) m[0]++;
        var t = tot.types[typeOf(r.q)] = tot.types[typeOf(r.q)] || [0, 0, 0]; t[1]++; t[2] += r.secs; if (r.ok) t[0]++;
      });
      var secs = st.used.reduce(function (s, x) { return s + (x || 0); }, 0);
      var at = load('attempts', []);
      at.push({ at: now, mode: st.mode, n: tot.n, right: tot.right, blank: tot.blank, secs: secs, v: tot.v, q: tot.q, types: tot.types });
      save('attempts', at.slice(-80)); save('seen', seen); save('mistakes', miss);
      BMT.logActivity(Math.max(5, tot.n - tot.blank));
      BMT.count('GRE finished: ' + st.mode);
      result(rows, tot, secs, timeUp, at);
    }

    function result(rows, tot, secs, timeUp, at) {
      window.scrollTo(0, 0); box.textContent = '';
      var name = MODE_NAMES[st.mode] || st.sections[0].name, allowed = st.sections.reduce(function (s, x) { return s + x.minutes; }, 0);
      box.appendChild(el('p', { class: 'crumbs' }, [el('a', { href: 'index.html', text: 'Home' }), ' › ', el('a', { href: PAGE, text: 'GRE practice' }), ' › ' + name]));
      box.appendChild(el('p', { class: 'eyebrow', text: timeUp ? 'Time is up' : 'Done' }));
      box.appendChild(el('h1', { text: tot.right + ' of ' + tot.n + ' right' }));
      box.appendChild(el('p', { class: 'lead', text: name + ' · ' + BMT.fmtDur(secs) + ' of ' + allowed + ' min used' + (tot.blank ? ' · ' + tot.blank + ' left blank' : '') }));

      // score tiles
      var tiles = [];
      if (tot.v[1]) tiles.push(['Verbal Reasoning', tot.v]);
      if (tot.q[1]) tiles.push(['Quantitative Reasoning', tot.q]);
      if (tiles.length > 1) box.appendChild(el('div', { class: 'g-score' }, tiles.map(function (t) {
        return el('div', { class: 'card' }, [el('p', { class: 'eyebrow', style: 'margin-bottom:4px', text: t[0] }), el('div', { class: 'big-number', text: t[1][0] + ' / ' + t[1][1] }), el('p', { class: 'small muted', style: 'margin:6px 0 0', text: BMT.pct(t[1][0], t[1][1]) + '% right · ' + clock(t[1][2] / t[1][1]) + ' a question' })]);
      })));
      box.appendChild(el('p', { class: 'small muted', text: 'This is a count of right answers, not a GRE scaled score. ETS turns the count into a scaled score by a process it calls equating, and we will not guess at it.' }));

      // what to fix
      box.appendChild(el('h2', { text: 'What to fix first' }));
      var fixes = [];
      if (tot.blank) fixes.push([el('b', { text: 'You left ' + plural(tot.blank, 'question') + ' blank. ' }), 'The raw score is the number of questions answered correctly, so a guess can only help. In the last minute of a section, put an answer on every question.']);
      var weak = weakest(tot.types, 2);
      if (weak) fixes.push([el('b', { text: 'Weakest type: ' + TYPES[weak] + ' (' + tot.types[weak][0] + ' of ' + tot.types[weak][1] + '). ' }), TIPS[weak]]);
      var sink = rows.filter(function (r) { return r.secs > 2 * PACE[r.q.m]; }).sort(function (a, b) { return b.secs - a.secs; })[0];
      if (sink) fixes.push([el('b', { text: 'Question ' + label(sink) + ' took ' + clock(sink.secs) + (sink.ok ? ' and was right. ' : sink.has ? ' and was still wrong. ' : ' and was left blank. ') }),
        'That is the time of about ' + Math.round(sink.secs / PACE[sink.q.m]) + ' questions at test pace. Past two minutes on one question: mark it, put a guess, move on, and come back if the section has time left.']);
      var rushed = rows.filter(function (r) { return r.has && !r.ok && r.secs > 0 && r.secs < 0.4 * PACE[r.q.m]; });
      if (rushed.length >= 2) fixes.push([el('b', { text: plural(rushed.length, 'wrong answer') + ' came in under ' + Math.round(0.4 * PACE[rushed[0].q.m]) + ' seconds. ' }), 'Speed was not the problem on those. Read the last line of the question again before you pick.']);
      if (!fixes.length) fixes.push([el('b', { text: 'Nothing stands out in this set. ' }), tot.right === tot.n ? 'Every answer was right. Step up to a longer test to see whether the pace holds.' : 'The misses are spread out. Read the solutions below, then step up to a longer test.']);
      box.appendChild(el('ol', { class: 'g-fix' }, fixes.slice(0, 3).map(function (f) { return el('li', {}, f); })));

      // where the marks went
      box.appendChild(el('h2', { text: 'Where the marks went' }));
      box.appendChild(bars(tot.types));
      var areas = {};
      rows.forEach(function (r) { if (r.q.area) { var x = areas[r.q.area] = areas[r.q.area] || [0, 0]; x[1]++; if (r.ok) x[0]++; } });
      if (Object.keys(areas).length > 1) box.appendChild(el('p', { class: 'small muted', text: 'Quant by content area: ' + ['Arithmetic', 'Algebra', 'Geometry', 'Data analysis'].filter(function (k) { return areas[k]; }).map(function (k) { return k + ' ' + areas[k][0] + ' of ' + areas[k][1]; }).join(' · ') }));

      // where the minutes went
      box.appendChild(el('h2', { text: 'Where the minutes went' }));
      var paceBits = [];
      if (tot.v[1]) paceBits.push('Verbal: ' + clock(tot.v[2] / tot.v[1]) + ' a question (the real test allows 1:30)');
      if (tot.q[1]) paceBits.push('Quant: ' + clock(tot.q[2] / tot.q[1]) + ' a question (the real test allows 1:45)');
      box.appendChild(el('p', { text: paceBits.join('. ') + '.' }));
      var slow = rows.slice().sort(function (a, b) { return b.secs - a.secs; }).slice(0, Math.min(3, rows.length)).filter(function (r) { return r.secs > 0; });
      if (rows.length > 3 && slow.length) box.appendChild(el('div', { class: 'table-scroll', style: 'max-width:36rem' }, [el('table', { class: 'data' }, [
        el('thead', {}, [el('tr', {}, [el('th', { text: 'Slowest questions' }), el('th', { text: 'Type' }), el('th', { class: 'num', text: 'Time' }), el('th', { text: 'Result' })])]),
        el('tbody', {}, slow.map(function (r) { return el('tr', {}, [el('td', { text: 'Question ' + label(r) }), el('td', { text: TYPES[typeOf(r.q)] }), el('td', { class: 'num', text: clock(r.secs) }), el('td', { text: r.ok ? 'Right' : r.has ? 'Wrong' : 'Blank' })]); }))
      ])]));

      // the next rung
      var count = function (m) { return at.filter(function (a) { return a.mode === m; }).length; };
      var secDone = at.filter(function (a) { return SET.forms[a.mode]; }).length, up;
      if (st.mode === '5') up = count('5') >= 3 ? ['You have done ' + count('5') + ' five-minute workouts. You are ready for 20 minutes.', '?m=20', 'Step up: 20-minute workout'] : [count('5') + ' of 3 five-minute workouts done. After three, step up to 20 minutes.', '?m=5', 'Another 5 minutes'];
      else if (st.mode === '20') up = count('20') >= 3 ? ['You have done ' + count('20') + ' twenty-minute workouts. Next: one section at the real length.', '?m=v1', 'Step up: Verbal section, 18 minutes'] : [count('20') + ' of 3 twenty-minute workouts done. After three, try one section at the real length.', '?m=20', 'Another 20 minutes'];
      else if (st.mode === 'full') up = ['That was the whole practice set. Wait a few days, then sit it again and compare: the aim is fewer blanks and a steadier pace, not a remembered answer.', '?m=retry', 'Retry my mistakes'];
      else if (st.mode === 'retry') up = ['Anything you got right just now has left your mistake list.', '', 'Back to GRE practice'];
      else up = secDone >= 2 ? ['You have done ' + secDone + ' single sections. The full test is four sections in a row, 88 minutes.', '?m=full', 'Step up: full GRE mock test'] : ['Next: a section of the other kind.', sec().m === 'v' ? '?m=q1' : '?m=v1', sec().m === 'v' ? 'Quant section, 21 minutes' : 'Verbal section, 18 minutes'];
      var wrongNow = rows.filter(function (r) { return !r.ok; }).length;
      box.appendChild(el('div', { class: 'card wk-next' }, [
        el('b', { text: 'What next' }), el('p', { class: 'small', text: up[0] }),
        el('p', { class: 'wk-actions' }, [
          el('a', { class: 'btn btn-primary', href: PAGE + up[1], text: up[2] }),
          wrongNow && st.mode !== 'full' && st.mode !== 'retry' ? el('a', { class: 'btn btn-ghost', href: PAGE + '?m=retry', text: 'Retry my mistakes' }) : null
        ]),
        el('p', { class: 'small muted', style: 'margin:0' }, ['Enough for today? ', el('a', { href: PAGE, text: 'Back to GRE practice' })])
      ]));

      // every question, with its solution
      box.appendChild(el('h2', { style: 'margin-top:34px', text: 'Answers and solutions' }));
      if (wrongNow) box.appendChild(el('p', { class: 'muted', text: 'The ' + wrongNow + ' you missed ' + (wrongNow === 1 ? 'is' : 'are') + ' saved on this device. Try ' + (wrongNow === 1 ? 'it' : 'them') + ' again on another day, before you read the solution.' }));
      rows.forEach(function (r) {
        var card = el('div', { class: 'qcard wk-review' });
        card.appendChild(el('div', { style: 'display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px' }, [
          el('span', { class: 'chip ' + (r.ok ? 'good' : r.has ? 'bad' : ''), text: 'Q' + label(r) + ' · ' + (r.ok ? 'Right' : r.has ? 'Wrong' : 'Blank') }),
          el('span', { class: 'chip', text: TYPES[typeOf(r.q)] }),
          r.q.area ? el('span', { class: 'chip', text: r.q.area }) : null,
          el('span', { class: 'chip', text: clock(r.secs) })
        ]));
        body(card, r.q, r.a, true);
        if (r.q.kind !== 'single' && r.q.kind !== 'multi') card.appendChild(el('p', { class: 'small', style: 'margin:12px 0 0' }, [el('b', { text: 'Your answer: ' }), answerText(r.q, r.a), el('br'), el('b', { text: 'Right answer: ' }), answerText(r.q, r.q.answer)]));
        card.appendChild(el('div', { class: 'solution' }, [el('h4', { text: 'Solution' }), el('div', { text: r.q.sol })]));
        card.appendChild(BMT.reportLink(SET_ID, r.q.id));
        box.appendChild(card);
      });
    }
    function label(r) { return st.sections.length > 1 ? (r.si + 1) + '.' + r.no : String(r.no); }

    if (st.endAt && Date.now() < st.endAt) { startTick(); show(); }
    else if (st.endAt) endSection(true);   // the clock ran out while the page was closed
    else gate();
  }

  /* ---------------- one question on screen (during the test, and again in the review) ---------------- */
  function body(card, q, a, review, onPick, onType) {
    var pick = function (val) { if (!review && onPick) onPick(val); };
    if (q.t) {
      var T = SET.tables[q.t];
      card.appendChild(el('p', { class: 'small', style: 'margin:0 0 6px' }, [el('b', { text: T.title })]));
      card.appendChild(el('div', { class: 'table-scroll', style: 'margin-bottom:16px' }, [el('table', { class: 'data' }, [
        el('thead', {}, [el('tr', {}, T.head.map(function (h, i) { return el('th', { class: i ? 'num' : '', text: h }); }))]),
        el('tbody', {}, T.rows.map(function (r) { return el('tr', {}, r.map(function (c, i) { return el('td', { class: i ? 'num' : '', text: c }); })); }))
      ])]));
    }
    if (q.p) {
      var n = 0, pas = el('div', { class: 'g-passage' });
      SET.passages[q.p].forEach(function (para) {
        var p = el('p');
        para.forEach(function (s) {
          var i = n++;
          if (q.kind === 'sentence') {
            var cls = 'g-sent' + (review ? (i === q.answer ? ' right' : i === a ? ' wrong' : '') : (a === i ? ' selected' : ''));
            p.appendChild(review ? el('span', { class: cls, text: s }) : el('button', { type: 'button', class: cls, 'aria-pressed': a === i ? 'true' : 'false', text: s, onclick: function () { pick(a === i ? null : i); } }));
          } else p.appendChild(document.createTextNode(s));
          p.appendChild(document.createTextNode(' '));
        });
        pas.appendChild(p);
      });
      card.appendChild(pas);
    }
    if (q.given) card.appendChild(el('p', { class: 'g-given', text: q.given }));
    if (q.type === 'qc') card.appendChild(el('div', { class: 'g-qc' }, [el('div', {}, [el('small', { text: 'Quantity A' }), q.qa]), el('div', {}, [el('small', { text: 'Quantity B' }), q.qb])]));
    if (q.q) card.appendChild(el('div', { class: 'qtext', text: q.q }));
    var inst = q.kind === 'sentence' ? 'Click the sentence in the passage.' : q.type === 'se' ? 'Select the two answer choices that both fit the sentence and give sentences alike in meaning.'
      : q.kind === 'multi' ? 'Select all that apply. There may be one right choice or more.' : q.kind === 'blanks' ? 'Select one entry for each blank.'
      : q.kind === 'num' ? (q.frac ? 'Enter a fraction. It does not need to be in lowest terms.' : 'Enter a number.') : q.type === 'qc' ? 'Compare Quantity A and Quantity B.' : 'Select one answer.';
    if (!review) card.appendChild(el('p', { class: 'g-inst', text: inst }));

    if (q.kind === 'single' || q.kind === 'multi') {
      var multi = q.kind === 'multi', mine = multi ? (a || []) : a, opts = el('div', { class: 'options' });
      q.options.forEach(function (text, i) {
        var on = multi ? mine.indexOf(i) >= 0 : mine === i, key = multi ? q.answer.indexOf(i) >= 0 : q.answer === i;
        if (review) opts.appendChild(el('div', { class: 'opt' + (key ? ' right' : on ? ' wrong' : '') }, [el('span', { class: 'letter' + (multi ? ' sq' : ''), text: 'ABCDEF'[i] }), el('span', { class: 'otext', text: text + (on ? '  (your pick)' : '') })]));
        else opts.appendChild(el('button', { class: 'opt' + (on ? ' selected' : ''), type: 'button', 'aria-pressed': on ? 'true' : 'false', onclick: function () {
          if (!multi) { pick(on ? null : i); return; }
          var next = mine.filter(function (x) { return x !== i; }); if (!on) next.push(i);
          pick(next.length ? next : null);
        } }, [el('span', { class: 'letter' + (multi ? ' sq' : ''), text: 'ABCDEF'[i] }), el('span', { class: 'otext', text: text })]));
      });
      card.appendChild(opts);
    } else if (q.kind === 'blanks') {
      var cur = a || q.blanks.map(function () { return null; });
      card.appendChild(el('div', { class: 'g-blanks' }, q.blanks.map(function (b, bi) {
        return el('div', {}, [el('h4', { text: 'Blank (' + 'iii'.slice(0, bi + 1) + ')' }), el('div', { class: 'options' }, b.map(function (text, i) {
          var on = cur[bi] === i, key = q.answer[bi] === i;
          if (review) return el('div', { class: 'opt' + (key ? ' right' : on ? ' wrong' : '') }, [el('span', { class: 'otext', text: text })]);
          return el('button', { class: 'opt' + (on ? ' selected' : ''), type: 'button', 'aria-pressed': on ? 'true' : 'false', onclick: function () {
            var next = cur.slice(); next[bi] = on ? null : i;
            pick(next.some(function (x) { return x !== null; }) ? next : null);
          } }, [el('span', { class: 'otext', text: text })]);
        }))]);
      })));
    } else if (q.kind === 'num' && !review) {
      var parts = String(a || '').split('/'), box = el('div', { class: 'g-num' });
      var field = function (val, lab) { return el('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', value: val || '', 'aria-label': lab }); };
      if (q.frac) {
        var top = field(parts[0], 'Numerator'), bot = field(parts[1], 'Denominator');
        var sync = function () { var v = top.value.trim() + '/' + bot.value.trim(); onType(v === '/' ? null : v); };
        top.addEventListener('input', sync); bot.addEventListener('input', sync);
        box.appendChild(el('div', { class: 'g-frac' }, [top, el('i'), bot]));
      } else {
        var one = field(a, 'Your answer');
        one.addEventListener('input', function () { onType(one.value.trim() || null); });
        box.appendChild(one);
        if (q.unit) box.appendChild(el('span', { class: 'muted', text: q.unit }));
      }
      card.appendChild(box);
    }
  }
})();
