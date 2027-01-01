/* Shared code for every page: saving to the browser, scoring, small helpers.
   Everything a student does is stored in their own browser (localStorage).
   Answers and scores are never sent to a server. The only thing that can leave
   the browser is the anonymous visit count near the end of this file. */
(function () {
  'use strict';

  var NS = 'bmt:v1:';
  var BMT = window.BMT = window.BMT || {};

  BMT.MARK_CORRECT = 3;
  BMT.MARK_WRONG = -1;
  BMT.PACE_SEC = 83; // 180 minutes / 130 questions

  BMT.REASONS = [
    { id: 'concept', label: 'Concept gap' },
    { id: 'formula', label: 'Forgot formula / fact' },
    { id: 'silly', label: 'Silly mistake' },
    { id: 'misread', label: 'Misread the question' },
    { id: 'time', label: 'Ran out of time' },
    { id: 'guess', label: 'Guessed' }
  ];

  /* ---------------- storage ---------------- */
  function read(key, fallback) {
    try {
      var v = localStorage.getItem(NS + key);
      return v ? JSON.parse(v) : fallback;
    } catch (e) { return fallback; }
  }
  function write(key, val) {
    try { localStorage.setItem(NS + key, JSON.stringify(val)); return true; }
    catch (e) { return false; }
  }
  BMT.store = {
    getCurrent: function () { return read('current', null); },
    setCurrent: function (a) { return write('current', a); },
    clearCurrent: function () { try { localStorage.removeItem(NS + 'current'); } catch (e) {} },
    getAttempts: function () { return read('attempts', []); },
    getAttempt: function (id) {
      var list = read('attempts', []);
      for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
      return null;
    },
    saveAttempt: function (a) {
      var list = read('attempts', []);
      var i = list.findIndex(function (x) { return x.id === a.id; });
      if (i >= 0) list[i] = a; else list.push(a);
      return write('attempts', list);
    },
    deleteAttempt: function (id) {
      write('attempts', read('attempts', []).filter(function (x) { return x.id !== id; }));
    },
    getNotebook: function () { return read('notebook', {}); },
    setNotebook: function (nb) { return write('notebook', nb); },
    exportAll: function () {
      return { app: 'bitsatprep', version: 1, exportedAt: new Date().toISOString(),
        attempts: read('attempts', []), notebook: read('notebook', {}), days: read('days', {}), goal: read('goal', null), plan: read('plan', null), workouts: read('workouts', []) };
    },
    importAll: function (data) {
      if (!data || (data.app !== 'bitsatprep' && data.app !== 'bitsatmocktest')) return false;
      if (Array.isArray(data.attempts)) write('attempts', data.attempts);
      if (data.notebook && typeof data.notebook === 'object') write('notebook', data.notebook);
      if (data.days && typeof data.days === 'object') {
        var days = read('days', {});
        Object.keys(data.days).forEach(function (k) {
          if (/^\d{4}-\d\d-\d\d$/.test(k)) days[k] = Math.max(days[k] || 0, Number(data.days[k]) || 0);
        });
        write('days', days);
      }
      if (data.goal && typeof data.goal.score === 'number') write('goal', data.goal);
      if (Array.isArray(data.workouts)) write('workouts', data.workouts.filter(function (w) { return w && (w.len === 5 || w.len === 20) && typeof w.at === 'number'; }).slice(-300));
      if (data.plan && (data.plan.len === 30 || data.plan.len === 60) && /^\d{4}-\d\d-\d\d$/.test(data.plan.start || '')) {
        var done = {}, src = data.plan.done || {};
        Object.keys(src).forEach(function (k) { if (/^\d{1,2}$/.test(k) && Number(k) >= 1 && Number(k) <= data.plan.len) done[k] = Number(src[k]) || 1; });
        write('plan', { len: data.plan.len, start: data.plan.start, done: done });
      }
      return true;
    },
    getDays: function () { return read('days', {}); },
    getGoal: function () { return read('goal', null); },
    setGoal: function (g) { return write('goal', g); },
    getSlot: function () { return read('slot', null); },
    setSlot: function (s) { return write('slot', s); },
    // study plan: { len: 30 | 60, start: 'YYYY-MM-DD', done: { '1': time ticked, ... } }
    getPlan: function () { return read('plan', null); },
    setPlan: function (p) { return write('plan', p); },
    // short workouts: [{ at, len: 5 | 20, n, right, wrong, blank, secs }], newest last
    getWorkouts: function () { return read('workouts', []); },
    addWorkout: function (w) { var list = read('workouts', []); list.push(w); return write('workouts', list.slice(-300)); },
    // questions already used in a workout, so the next one is new: { 'mock-5:P01': 1 }
    getSeen: function () { return read('wseen', {}); },
    setSeen: function (o) { return write('wseen', o); }
  };

  /* ---------------- practice days (for the streak) ---------------- */
  BMT.dayKey = function (ts) {
    var d = ts === undefined ? new Date() : new Date(ts), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  };
  // Adds n answered questions to today.
  BMT.logActivity = function (n) {
    if (!n) return;
    var days = read('days', {}), k = BMT.dayKey();
    days[k] = (days[k] || 0) + n;
    write('days', days);
  };

  /* ---------------- light and dark mode ---------------- */
  // The first paint is handled by the small script in each page's <head>.
  BMT.toggleTheme = function () {
    var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('bmt:theme', next); } catch (e) { /* works for this page only */ }
  };
  // Print on white paper, whatever the screen theme is.
  var screenTheme = null;
  window.addEventListener('beforeprint', function () { screenTheme = document.documentElement.getAttribute('data-theme'); document.documentElement.setAttribute('data-theme', 'light'); });
  window.addEventListener('afterprint', function () { if (screenTheme) document.documentElement.setAttribute('data-theme', screenTheme); });
  if (window.matchMedia) {
    var mq = matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) mq.addEventListener('change', function (e) {
      var saved = null; try { saved = localStorage.getItem('bmt:theme'); } catch (x) { /* ignore */ }
      if (!saved) document.documentElement.setAttribute('data-theme', e.matches ? 'dark' : 'light');
    });
  }

  /* ---------------- small helpers ---------------- */
  BMT.$ = function (sel, root) { return (root || document).querySelector(sel); };
  BMT.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  // el('div', {class:'x', text:'hi', onclick: fn}, [child, child])
  BMT.el = function (tag, attrs, children) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k === 'html') n.innerHTML = v;
      else if (k === 'rich') BMT.rich(n, v);
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') n.addEventListener(k.slice(2), v);
      else if (v === true) n.setAttribute(k, '');
      else n.setAttribute(k, v);
    });
    (children || []).forEach(function (c) {
      if (c === null || c === undefined || c === false) return;
      n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return n;
  };

  // Puts question text into an element and turns \( ... \) into real maths.
  // textContent first, so nothing in a question can ever run as HTML.
  BMT.rich = function (node, text) {
    node.textContent = text || '';
    if (window.renderMathInElement) {
      try {
        window.renderMathInElement(node, {
          delimiters: [{ left: '\\(', right: '\\)', display: false }],
          throwOnError: false, strict: 'ignore'
        });
      } catch (e) { /* leave plain text */ }
    }
    return node;
  };

  // Question text as readable plain text, for one-line previews: \( \frac{5}{2}R \) becomes 5/2 R.
  var TEX_SYM = {
    times: '×', cdot: '·', div: '÷', pm: '±', mp: '∓', le: '≤', leq: '≤', ge: '≥', geq: '≥', ne: '≠', neq: '≠',
    approx: '≈', equiv: '≡', sim: '~', propto: '∝', infty: '∞', to: '→', rightarrow: '→', Rightarrow: '⇒',
    leftarrow: '←', rightleftharpoons: '⇌', leftrightarrow: '↔', int: '∫', sum: 'Σ', prod: 'Π', partial: '∂',
    nabla: '∇', cup: '∪', cap: '∩', in: '∈', notin: '∉', subset: '⊂', subseteq: '⊆', lor: '∨', land: '∧',
    neg: '¬', perp: '⊥', parallel: '∥', angle: '∠', circ: '°', degree: '°', prime: '′', dots: '…', ldots: '…',
    cdots: '⋯', forall: '∀', exists: '∃', emptyset: '∅',
    alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η',
    theta: 'θ', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ',
    phi: 'φ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω', Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ',
    Pi: 'Π', Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
    sin: 'sin', cos: 'cos', tan: 'tan', cot: 'cot', sec: 'sec', csc: 'cosec', log: 'log', ln: 'ln', exp: 'exp',
    lim: 'lim', max: 'max', min: 'min', det: 'det', arcsin: 'sin⁻¹', arccos: 'cos⁻¹', arctan: 'tan⁻¹'
  };
  var SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '+': '⁺', '-': '⁻', '−': '⁻', '=': '⁼', '(': '⁽', ')': '⁾', 'n': 'ⁿ', 'i': 'ⁱ', 'x': 'ˣ' };
  var SUB = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉', '+': '₊', '-': '₋', '=': '₌', '(': '₍', ')': '₎' };
  function script(body, map, mark) {
    body = body.replace(/\s+/g, '');
    if (body && body.split('').every(function (c) { return map[c]; })) return body.split('').map(function (c) { return map[c]; }).join('');
    return mark + (body.length > 1 ? '(' + body + ')' : body);
  }
  function sub(body) { // x₀, λ_proton, lim(x→0), Σ(k=1)
    var b = body.replace(/\s+/g, '');
    if (b && b.split('').every(function (c) { return SUB[c]; })) return b.split('').map(function (c) { return SUB[c]; }).join('');
    if (b.length === 1 || /^[A-Za-z]+$/.test(b)) return '_' + b;
    return '(' + body.trim() + ')';
  }
  function group(t) { return /[\s+\-−×·=]/.test(t.trim()) ? '(' + t.trim() + ')' : t.trim(); }
  function texToText(m) {
    var s = m, prev;
    s = s.replace(/\\\\/g, '; ').replace(/\^\{\\circ\}|\^\\circ(?![A-Za-z])/g, '°')
      .replace(/\\(left|right|displaystyle|textstyle|limits|big|Big|bigg|Bigg)(?![A-Za-z])/g, '')
      .replace(/\\[,;:! ]|\\q?quad(?![A-Za-z])/g, ' ').replace(/\\%/g, '%').replace(/\\([{}$&#_])/g, '$1')
      .replace(/\\begin\{[a-z*]+\}|\\end\{[a-z*]+\}/g, ' ').replace(/&/g, ' ');
    // symbols first, so \mu\text{F} becomes μF and not one unknown command
    s = s.replace(/\\([A-Za-z]+)/g, function (all, c) { return TEX_SYM.hasOwnProperty(c) ? (/^[a-z]{2,}/.test(TEX_SYM[c]) ? ' ' + TEX_SYM[c] : TEX_SYM[c]) : all; });
    do { // innermost braces first, so nested fractions come out right
      prev = s;
      s = s.replace(/\\(?:text|mathrm|mathbf|mathit|operatorname|textbf|boldsymbol|mathsf)\{([^{}]*)\}/g, '$1')
        .replace(/\\(?:vec|overrightarrow)\{([^{}]*)\}/g, '$1')
        .replace(/\\hat\{([^{}]*)\}/g, '$1\u0302').replace(/\\bar\{([^{}]*)\}/g, '$1\u0304')
        .replace(/\\sqrt\[([^\]]*)\]\{([^{}]*)\}/g, function (_, n, x) { return script(n, SUP, '^') + '√' + group(x); })
        .replace(/\\sqrt\{([^{}]*)\}/g, function (_, x) { return '√' + group(x); })
        .replace(/\\[dt]?frac\{([^{}]*)\}\{([^{}]*)\}/g, function (_, a, b) { return group(a) + '/' + group(b) + ' '; })
        .replace(/\\binom\{([^{}]*)\}\{([^{}]*)\}/g, 'C($1, $2)')
        .replace(/\^\{([^{}]*)\}/g, function (_, x) { return script(x, SUP, '^'); })
        .replace(/_\{([^{}]*)\}/g, function (_, x) { return sub(x); });
    } while (s !== prev);
    s = s.replace(/\\([A-Za-z]+)/g, function (_, c) { return TEX_SYM.hasOwnProperty(c) ? (/^[a-z]{2,}/.test(TEX_SYM[c]) ? ' ' + TEX_SYM[c] : TEX_SYM[c]) : ''; })
      .replace(/\^([0-9A-Za-z+\-−])/g, function (_, x) { return script(x, SUP, '^'); })
      .replace(/_([0-9])/g, function (_, x) { return SUB[x]; })
      .replace(/[{}]/g, '');
    return s;
  }
  BMT.plain = function (text) {
    return (text || '').replace(/\\\(([\s\S]*?)\\\)/g, function (_, m) { return texToText(m); })
      .replace(/\s+([,.;:)])/g, '$1').replace(/\(\s+/g, '(').replace(/\s+([²³⁻ⁿˣ])/g, '$1').replace(/\s+/g, ' ').trim();
  };

  // "Report a mistake" under a solution. It sends one anonymous event to the
  // site's private visit counter (no name, no answers), so the owner can check
  // the question. Nothing is shown publicly.
  BMT.reportLink = function (mockId, qid) {
    var box = BMT.el('div', { class: 'report-q small' });
    var key = 'bmt:v1:reported';
    function done(msg) { box.innerHTML = ''; box.appendChild(BMT.el('span', { class: 'muted', text: msg })); }
    try { if ((JSON.parse(localStorage.getItem(key) || '[]')).indexOf(mockId + ':' + qid) >= 0) { done('You reported this question. Thank you.'); return box; } } catch (e) {}
    var open = BMT.el('button', {
      class: 'linklike', type: 'button', text: 'Report a mistake in this question',
      onclick: function () {
        box.innerHTML = '';
        box.appendChild(BMT.el('span', { class: 'muted', text: 'What looks wrong? ' }));
        [['key', 'The correct answer'], ['solution', 'The solution'], ['question', 'The question or options']].forEach(function (k) {
          box.appendChild(BMT.el('button', {
            class: 'reason', type: 'button', text: k[1],
            onclick: function () {
              BMT.count('Question reported: ' + mockId + ' ' + qid + ' ' + k[0]);
              try { var list = JSON.parse(localStorage.getItem(key) || '[]'); list.push(mockId + ':' + qid); localStorage.setItem(key, JSON.stringify(list.slice(-300))); } catch (e) {}
              done('Thank you. Your report was sent anonymously to the person who runs this site.');
            }
          }));
        });
      }
    });
    box.appendChild(open);
    return box;
  };

  BMT.fmtClock = function (sec) {
    sec = Math.max(0, Math.round(sec));
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return (h ? h + ':' : '') + (h && m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  };
  BMT.fmtDur = function (sec) {
    sec = Math.round(sec || 0);
    if (sec < 60) return sec + ' s';
    var m = Math.floor(sec / 60), s = sec % 60;
    if (m >= 60) { var h = Math.floor(m / 60); m = m % 60; return h + ' h ' + m + ' min'; }
    return m + ' min' + (s ? ' ' + s + ' s' : '');
  };
  BMT.fmtDate = function (ts) {
    try {
      return new Date(ts).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
    } catch (e) { return new Date(ts).toString(); }
  };
  BMT.pct = function (a, b) { return b ? Math.round((a / b) * 100) : 0; };
  BMT.param = function (name) { return new URLSearchParams(location.search).get(name); };

  BMT.toast = function (msg, ms) {
    var old = BMT.$('.toast'); if (old) old.remove();
    var t = BMT.el('div', { class: 'toast', role: 'status', text: msg });
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, ms || 3200);
  };

  // modal({title, body: node|string, actions:[{label, cls, onClick, close:false}]})
  BMT.modal = function (opts) {
    var back = BMT.el('div', { class: 'modal-back' });
    var box = BMT.el('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': opts.title });
    box.appendChild(BMT.el('h2', { text: opts.title }));
    if (typeof opts.body === 'string') box.appendChild(BMT.el('p', { text: opts.body }));
    else if (opts.body) box.appendChild(opts.body);
    var row = BMT.el('div', { class: 'row' });
    function close() { back.remove(); document.removeEventListener('keydown', onKey, true); }
    function onKey(e) { if (e.key === 'Escape' && opts.dismissable !== false) { e.stopPropagation(); close(); } }
    (opts.actions || [{ label: 'OK', cls: 'btn-primary' }]).forEach(function (a) {
      row.appendChild(BMT.el('button', {
        class: 'btn ' + (a.cls || 'btn-ghost'), type: 'button', text: a.label,
        onclick: function () { if (a.close !== false) close(); if (a.onClick) a.onClick(); }
      }));
    });
    box.appendChild(row);
    back.appendChild(box);
    if (opts.dismissable !== false) back.addEventListener('click', function (e) { if (e.target === back) close(); });
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(back);
    var first = row.querySelector('.btn-primary, .btn-danger, .btn'); if (first) first.focus();
    return { close: close };
  };

  /* ---------------- mocks and papers ---------------- */
  BMT.getMock = function (id) { return (window.BMT_MOCKS || {})[id] || null; };

  // The list shown on the site. Add a line here when a new mock is ready.
  BMT.MOCK_LIST = [
    { id: 'mock-1', title: 'BITSAT Mock Test 1' },
    { id: 'mock-2', title: 'BITSAT Mock Test 2' },
    { id: 'mock-3', title: 'BITSAT Mock Test 3' },
    { id: 'mock-4', title: 'BITSAT Mock Test 4' },
    { id: 'mock-5', title: 'BITSAT Mock Test 5' }
  ];

  // Loads data/<id>.js only when a page needs it.
  var loading = {};
  BMT.loadMock = function (id) {
    if (!/^mock-\d+$/.test(id || '')) return Promise.reject(new Error('Unknown mock'));
    if (BMT.getMock(id)) return Promise.resolve(BMT.getMock(id));
    if (!loading[id]) loading[id] = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = 'data/' + id + '.js';
      s.onload = function () { BMT.getMock(id) ? resolve(BMT.getMock(id)) : reject(new Error('Mock file is empty')); };
      s.onerror = function () { reject(new Error('Could not load ' + id)); };
      document.head.appendChild(s);
    });
    return loading[id];
  };

  BMT.MODES = {
    full: { label: 'Full mock', sections: null, bonus: true },
    physics: { label: 'Physics section test', sections: ['physics'] },
    chemistry: { label: 'Chemistry section test', sections: ['chemistry'] },
    part3: { label: 'English + Logical Reasoning section test', sections: ['english', 'reasoning'] },
    maths: { label: 'Mathematics section test', sections: ['maths'] }
  };

  // Lookup: question id -> { q, sectionId, sectionName, bonus }
  BMT.qmap = function (mock) {
    var map = {};
    mock.sections.forEach(function (s) {
      s.questions.forEach(function (q) { map[q.id] = { q: q, sectionId: s.id, sectionName: s.name, sectionShort: s.short, bonus: false }; });
      (s.bonus || []).forEach(function (q) { map[q.id] = { q: q, sectionId: s.id, sectionName: s.name, sectionShort: s.short, bonus: true }; });
    });
    return map;
  };

  // The list of questions and the time allowed for a given mode.
  BMT.paper = function (mock, mode) {
    var m = BMT.MODES[mode] || BMT.MODES.full;
    var secs = mock.sections.filter(function (s) { return !m.sections || m.sections.indexOf(s.id) >= 0; });
    var main = [], bonus = [], sections = [];
    secs.forEach(function (s) {
      var ids = s.questions.map(function (q) { return q.id; });
      sections.push({ id: s.id, name: s.name, short: s.short, ids: ids });
      main = main.concat(ids);
      if (m.bonus) bonus = bonus.concat((s.bonus || []).map(function (q) { return q.id; }));
    });
    var totalMain = mock.sections.reduce(function (n, s) { return n + s.questions.length; }, 0);
    var durationSec = m.sections
      ? Math.ceil((main.length * mock.durationMin) / totalMain) * 60
      : mock.durationMin * 60;
    return { mode: BMT.MODES[mode] ? mode : 'full', label: m.label, sections: sections, main: main, bonus: bonus, durationSec: durationSec };
  };

  BMT.newAttempt = function (mock, mode) {
    var p = BMT.paper(mock, mode);
    return {
      id: 'a' + Date.now().toString(36),
      mockId: mock.id, mockTitle: mock.title, mode: p.mode, label: p.label,
      sections: p.sections, main: p.main, bonus: p.bonus,
      durationSec: p.durationSec, remainingSec: p.durationSec,
      startedAt: Date.now(), submittedAt: null, status: 'in_progress',
      answers: {}, marked: {}, visited: {}, time: {},
      bonusUnlocked: false, current: p.main[0]
    };
  };

  /* ---------------- scoring ---------------- */
  BMT.result = function (mock, attempt) {
    var map = BMT.qmap(mock);
    var ids = attempt.main.concat(attempt.bonusUnlocked ? attempt.bonus : []);
    var perQ = [];
    ids.forEach(function (id, i) {
      var info = map[id]; if (!info) return;
      var q = info.q, chosen = attempt.answers[id];
      var has = chosen !== undefined && chosen !== null;
      perQ.push({
        id: id, n: info.bonus ? 'B' + (i - attempt.main.length + 1) : String(i + 1),
        sectionId: info.sectionId, sectionName: info.sectionName, sectionShort: info.sectionShort, topic: q.topic, level: q.level,
        bonus: info.bonus, chosen: has ? chosen : null, answer: q.answer,
        result: !has ? 'skipped' : (chosen === q.answer ? 'correct' : 'wrong'),
        time: Math.round(attempt.time[id] || 0), visited: !!attempt.visited[id], marked: !!attempt.marked[id]
      });
    });

    function blank(extra) {
      var o = { total: 0, correct: 0, wrong: 0, skipped: 0, time: 0, marks: 0, max: 0 };
      Object.keys(extra || {}).forEach(function (k) { o[k] = extra[k]; });
      return o;
    }
    function add(o, r) {
      o.total++; o[r.result]++; o.time += r.time; o.max += BMT.MARK_CORRECT;
      o.marks += r.result === 'correct' ? BMT.MARK_CORRECT : (r.result === 'wrong' ? BMT.MARK_WRONG : 0);
    }
    var total = blank(), secMap = {}, secOrder = [], topicMap = {}, topicOrder = [];
    perQ.forEach(function (r) {
      add(total, r);
      var sk = r.bonus ? 'bonus' : r.sectionId;
      if (!secMap[sk]) { secMap[sk] = blank({ id: sk, name: r.bonus ? 'Bonus questions' : r.sectionName, short: r.bonus ? 'Bonus' : r.sectionShort }); secOrder.push(sk); }
      add(secMap[sk], r);
      var tk = r.sectionId + '|' + r.topic;
      if (!topicMap[tk]) { topicMap[tk] = blank({ sectionId: r.sectionId, sectionName: r.sectionName, topic: r.topic }); topicOrder.push(tk); }
      add(topicMap[tk], r);
    });
    total.attempted = total.correct + total.wrong;
    total.accuracy = BMT.pct(total.correct, total.attempted);
    total.timeUsed = Math.max(0, attempt.durationSec - Math.max(0, attempt.remainingSec || 0));
    return {
      total: total, perQ: perQ,
      sections: secOrder.map(function (k) { return secMap[k]; }),
      topics: topicOrder.map(function (k) {
        var t = topicMap[k];
        // marks lost against getting it right: a wrong answer costs 4, a blank costs 3
        t.lost = t.wrong * (BMT.MARK_CORRECT - BMT.MARK_WRONG) + t.skipped * BMT.MARK_CORRECT;
        return t;
      })
    };
  };

  /* ---------------- mistake notebook ---------------- */
  // After a test: every wrong or unanswered question goes into the notebook.
  BMT.syncNotebook = function (mock, attempt, result) {
    var nb = BMT.store.getNotebook();
    var now = Date.now();
    result.perQ.forEach(function (r) {
      var key = mock.id + ':' + r.id, e = nb[key];
      if (r.result === 'correct') {
        if (e) e.retries.push({ at: now, correct: true, via: 'test' });
        return;
      }
      if (!e) e = nb[key] = { mockId: mock.id, qid: r.id, addedAt: now, reason: '', note: '', retries: [], mastered: false };
      e.lastResult = r.result; e.lastChosen = r.chosen; e.lastAttemptId = attempt.id; e.lastAt = now; e.mastered = false;
    });
    BMT.store.setNotebook(nb);
  };

  /* ---------------- article side rails (wide screens) ----------------
     Fills the space beside the reading column: a list of the page's sections on the
     left and a mock-test card with related guides on the right. Built from the h2s. */
  document.addEventListener('DOMContentLoaded', function () {
    var main = BMT.$('main.article'), art = main && main.querySelector('article.wrap');
    if (!main || !art || main.hasAttribute('data-no-rail')) return;
    var el = BMT.el, hs = [].slice.call(art.querySelectorAll('h2')).filter(function (h) { return !h.closest('.cta-band'); });
    hs.forEach(function (h, i) { if (!h.id) h.id = 'section-' + (i + 1); });
    function tocList(tag) {
      return el(tag, {}, hs.map(function (h) { return el('li', {}, [el('a', { href: '#' + h.id, text: h.textContent })]); }));
    }
    var here = (location.pathname.split('/').pop() || 'index.html');
    var guides = [
      ['what-is-bitsat.html', 'What is BITSAT'], ['bitsat-exam-pattern.html', 'Exam pattern and marking'], ['bitsat-syllabus.html', 'Official syllabus'],
      ['bitsat-english-and-logical-reasoning.html', 'English and reasoning'],
      ['bitsat-cutoff.html', 'Cutoffs and good score'], ['bitsat-eligibility.html', 'Eligibility'],
      ['bitsat-2027-dates.html', '2027 dates and registration'], ['bitsat-previous-year-papers.html', 'Previous year papers'],
      ['bitsat-vs-jee-main.html', 'BITSAT vs JEE Main'], ['bitsat-preparation-strategy.html', 'How to prepare'],
      ['bitsat-study-plan.html', '30 and 60-day study plan'], ['mentorship.html', 'Mentorship'], ['practice.html', 'Topic-wise practice']
    ].filter(function (g) { return g[0] !== here; }).slice(0, 8);
    var rail = el('aside', { class: 'rail', 'aria-label': 'More on this site' }, [
      el('div', { class: 'card rail-cta' }, [
        el('b', { text: 'Free BITSAT mock test' }),
        el('p', { text: '130 questions, 3 hours, +3/\u22121, bonus round. Full analysis. No login.' }),
        el('a', { class: 'btn btn-primary', href: 'test.html?mock=mock-1', text: 'Start Mock Test 1' })
      ]),
      hs.length > 1 ? el('div', { class: 'card flat rail-toc-inline' }, [el('h4', { text: 'On this page' }), tocList('ul')]) : null,
      el('div', { class: 'card flat' }, [el('h4', { text: 'BITSAT guides' }),
        el('ul', {}, guides.map(function (g) { return el('li', {}, [el('a', { href: g[0], text: g[1] })]); }))])
    ].filter(Boolean));
    var toc = el('nav', { class: 'rail-toc', 'aria-label': 'On this page' }, hs.length > 1 ? [el('h4', { text: 'On this page' }), tocList('ol')] : []);
    main.insertBefore(toc, art); main.appendChild(rail); main.classList.add('has-rail');
    if ('IntersectionObserver' in window && hs.length > 1) {
      var links = toc.querySelectorAll('a');
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (!e.isIntersecting) return;
          var i = hs.indexOf(e.target);
          [].forEach.call(links, function (a, k) { a.classList.toggle('on', k === i); });
        });
      }, { rootMargin: '-15% 0px -70% 0px' });
      hs.forEach(function (h) { io.observe(h); });
    }
  });

  /* ---------------- visit counter ----------------
     Counts page views and two events (mock started, mock submitted) with
     GoatCounter. No cookies, no names, no answers, no scores.
     It is OFF while BMT.COUNTER is empty. To switch it on, put the GoatCounter
     account name between the quotes, for example 'bitsatprep'.
     To stop your own visits being counted, open the site once with #nocount
     at the end of the address (and #count to undo it). */
  BMT.COUNTER = 'bitsatprep';
  // ref = where a visitor came from, set only on links we share ourselves (?ref=reddit, ?ref=share ...)
  var COUNT_KEEP = ['mock', 'mode', 'daily', 's', 't', 'ref'];
  function counterOff() {
    if (!/^[a-z0-9-]{1,40}$/.test(BMT.COUNTER)) return true;
    if (!/^https?:$/.test(location.protocol)) return true;
    if (/(^localhost$|^127\.|^10\.|^192\.168\.|^\[::1\]$|\.localhost$|\.test$)/.test(location.hostname)) return true;
    if (document.visibilityState === 'prerender') return true;
    try { if (localStorage.getItem('bmt:nocount') === '1') return true; } catch (e) {}
    return false;
  }
  function countPath() {
    var q = new URLSearchParams(location.search), keep = [];
    COUNT_KEEP.forEach(function (k) { var v = q.get(k); if (v && /^[\w-]{1,40}$/.test(v)) keep.push(k + '=' + v); });
    return location.pathname.replace(/\/index\.html$/, '/') + (keep.length ? '?' + keep.join('&') : '');
  }
  function countSend(path, title, isEvent) {
    if (counterOff()) return;
    var ref = '';
    try { if (document.referrer && new URL(document.referrer).host !== location.host) ref = document.referrer; } catch (e) {}
    var u = 'https://' + BMT.COUNTER + '.goatcounter.com/count?p=' + encodeURIComponent(path) +
      '&t=' + encodeURIComponent(title) + (isEvent ? '&e=true' : '') + (ref ? '&r=' + encodeURIComponent(ref) : '') +
      '&s=' + (window.screen ? screen.width : 0) + (navigator.webdriver ? '&b=153' : '') +
      '&rnd=' + Math.random().toString(36).slice(2, 7);
    try { if (navigator.sendBeacon && navigator.sendBeacon(u)) return; } catch (e) {}
    new Image().src = u;
  }
  BMT.count = function (name) { countSend(String(name).slice(0, 80), String(name).slice(0, 80), true); };
  (function () {
    if (location.hash === '#nocount' || location.hash === '#count') {
      var off = location.hash === '#nocount';
      try { if (off) localStorage.setItem('bmt:nocount', '1'); else localStorage.removeItem('bmt:nocount'); } catch (e) {}
      document.addEventListener('DOMContentLoaded', function () {
        BMT.toast(off ? 'Visits from this browser are no longer counted.' : 'Visits from this browser are counted again.', 5000);
      });
    }
    var view = function () { countSend(countPath(), document.title, false); };
    if (document.visibilityState === 'hidden') {
      var once = function () {
        if (document.visibilityState !== 'visible') return;
        document.removeEventListener('visibilitychange', once); view();
      };
      document.addEventListener('visibilitychange', once);
    } else view();
  })();

  /* ---------------- header: theme switch, Guides menu, phone menu ---------------- */
  document.addEventListener('DOMContentLoaded', function () {
    var tb = BMT.$('.theme-btn'); if (tb) tb.addEventListener('click', BMT.toggleTheme);
    var more = BMT.$('.nav-more');
    if (more) {
      document.addEventListener('click', function (e) { if (more.open && !more.contains(e.target)) more.open = false; });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && more.open) { more.open = false; more.querySelector('summary').focus(); } });
    }
    var t = BMT.$('.nav-toggle'), nav = BMT.$('.nav');
    if (t && nav) t.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      t.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  });
})();
