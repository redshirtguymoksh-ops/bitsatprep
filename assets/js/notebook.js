/* The mistake notebook: every question you got wrong or left blank,
   kept until you get it right again. */
(function () {
  'use strict';
  var BMT = window.BMT, el = BMT.el, $ = BMT.$;
  var app, nb, maps = {}, entries = [];
  var filter = { status: 'todo', kind: 'wrong', section: 'all', reason: 'all' };
  var listBox, statsBox;

  document.addEventListener('DOMContentLoaded', function () {
    app = $('#app');
    nb = BMT.store.getNotebook();
    var mockIds = Object.keys(nb).map(function (k) { return nb[k].mockId; }).filter(function (x, i, a) { return a.indexOf(x) === i; });
    Promise.all(mockIds.map(function (id) {
      return BMT.loadMock(id).then(function (m) { maps[id] = BMT.qmap(m); }).catch(function () {});
    })).then(render);
  });

  function collect() {
    nb = BMT.store.getNotebook();
    entries = Object.keys(nb).map(function (key) {
      var e = nb[key], info = maps[e.mockId] && maps[e.mockId][e.qid];
      return info ? { key: key, e: e, info: info, q: info.q } : null;
    }).filter(Boolean).sort(function (a, b) { return (b.e.lastAt || 0) - (a.e.lastAt || 0) || (a.e.qid < b.e.qid ? -1 : 1); });
  }
  function update(key, fn) {
    var all = BMT.store.getNotebook();
    if (!all[key]) return;
    fn(all[key]);
    BMT.store.setNotebook(all);
    nb = all;
    entries.forEach(function (x) { if (x.key === key) x.e = all[key]; });
  }
  function matches(x) {
    if (filter.status === 'todo' && x.e.mastered) return false;
    if (filter.status === 'done' && !x.e.mastered) return false;
    if (filter.kind !== 'all' && x.e.lastResult !== filter.kind) return false;
    if (filter.section !== 'all' && x.info.sectionId !== filter.section) return false;
    if (filter.reason === 'none' && x.e.reason) return false;
    if (filter.reason !== 'all' && filter.reason !== 'none' && x.e.reason !== filter.reason) return false;
    return true;
  }
  function reasonLabel(id) {
    for (var i = 0; i < BMT.REASONS.length; i++) if (BMT.REASONS[i].id === id) return BMT.REASONS[i].label;
    return '';
  }

  function render() {
    collect();
    app.innerHTML = '';
    var wrap = el('div', { class: 'wrap' });
    wrap.appendChild(el('div', { class: 'page-head' }, [
      el('h1', { text: 'Mistake notebook' }),
      el('p', { class: 'muted', text: 'Every question you got wrong or left blank lands here automatically. It leaves only when you can get it right again.' })
    ]));

    if (!entries.length) {
      wrap.appendChild(el('div', { class: 'card empty' }, [
        el('div', { class: 'big', text: '📓' }),
        el('h2', { text: 'Your notebook is empty' }),
        el('p', { class: 'muted', text: 'Finish a mock test and your mistakes will be collected here, ready to revise.' }),
        el('a', { class: 'btn btn-primary btn-lg', href: 'test.html?mock=mock-1', text: 'Start Mock Test 1' })
      ]));
      app.appendChild(wrap);
      return;
    }
    if (!entries.some(function (x) { return x.e.lastResult === 'wrong'; })) filter.kind = 'all';

    statsBox = el('div');
    wrap.appendChild(statsBox);
    renderStats();

    // filters
    var bar = el('div', { class: 'filters', style: 'margin-top:20px' });
    function group(name, options) {
      options.forEach(function (o) {
        bar.appendChild(el('button', {
          class: 'filter' + (filter[name] === o[0] ? ' active' : ''), type: 'button', text: o[1], 'data-group': name, 'data-val': o[0],
          onclick: function () {
            filter[name] = o[0];
            BMT.$$('.filter[data-group="' + name + '"]', bar).forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-val') === o[0]); });
            renderList();
          }
        }));
      });
    }
    group('status', [['todo', 'To revise'], ['done', 'Mastered'], ['all', 'Everything']]);
    bar.appendChild(el('span', { class: 'muted', text: '·' }));
    group('kind', [['wrong', 'Wrong'], ['skipped', 'Left blank'], ['all', 'Both']]);

    var secs = [];
    entries.forEach(function (x) { if (!secs.some(function (s) { return s.id === x.info.sectionId; })) secs.push({ id: x.info.sectionId, name: x.info.sectionName }); });
    var secSel = el('select', { 'aria-label': 'Part', onchange: function () { filter.section = secSel.value; renderList(); } }, [el('option', { value: 'all', text: 'All parts' })]);
    secs.forEach(function (s) { secSel.appendChild(el('option', { value: s.id, text: s.name })); });
    var reaSel = el('select', { 'aria-label': 'Reason', onchange: function () { filter.reason = reaSel.value; renderList(); } }, [
      el('option', { value: 'all', text: 'Any reason' }), el('option', { value: 'none', text: 'Not tagged yet' })
    ]);
    BMT.REASONS.forEach(function (r) { reaSel.appendChild(el('option', { value: r.id, text: r.label })); });
    bar.appendChild(secSel); bar.appendChild(reaSel);
    wrap.appendChild(bar);

    listBox = el('div', { id: 'nbList' });
    wrap.appendChild(listBox);
    app.appendChild(wrap);
    renderList();
  }

  function renderStats() {
    statsBox.innerHTML = '';
    var todo = entries.filter(function (x) { return !x.e.mastered; });
    var wrongTodo = todo.filter(function (x) { return x.e.lastResult === 'wrong'; });
    var done = entries.length - todo.length;
    var untagged = todo.filter(function (x) { return !x.e.reason; }).length;

    var counts = {};
    entries.forEach(function (x) { if (x.e.reason) counts[x.e.reason] = (counts[x.e.reason] || 0) + 1; });
    var tagged = Object.keys(counts).reduce(function (n, k) { return n + counts[k]; }, 0);
    var pattern = el('div', {});
    if (tagged >= 3) {
      BMT.REASONS.filter(function (r) { return counts[r.id]; }).sort(function (a, b) { return counts[b.id] - counts[a.id]; }).forEach(function (r) {
        pattern.appendChild(el('div', { class: 'mini-bar', style: 'grid-template-columns:170px 1fr 34px;font-size:.88rem;margin-bottom:7px' }, [
          el('span', { text: r.label }),
          el('div', { class: 'track' }, [el('i', { class: 'r', style: 'width:' + (counts[r.id] / tagged) * 100 + '%' })]),
          el('span', { text: String(counts[r.id]) })
        ]));
      });
    } else {
      pattern.appendChild(el('p', { class: 'muted small', style: 'margin:0', text: 'Tag at least three mistakes with a reason and your pattern shows up here: are you losing marks to concepts, to formulas, or to silly mistakes?' }));
    }

    var pool = wrongTodo.length ? wrongTodo : todo;
    statsBox.appendChild(el('div', { class: 'grid grid-2' }, [
      el('div', { class: 'card' }, [
        el('div', { class: 'kpis', style: 'grid-template-columns:repeat(3,1fr)' }, [
          kpi(String(todo.length), 'to revise', 'bad'), kpi(String(done), 'mastered', 'good'), kpi(String(untagged), 'not tagged yet')
        ]),
        el('div', { class: 'hero-cta', style: 'margin-bottom:0' }, [
          el('button', {
            class: 'btn btn-primary', type: 'button', id: 'reviseBtn', disabled: !pool.length,
            text: pool.length ? 'Start a revision round (' + Math.min(15, pool.length) + ' questions)' : 'Nothing left to revise 🎉',
            onclick: function () { startRound(pool); }
          })
        ]),
        el('p', { class: 'small muted', style: 'margin:10px 0 0', text: 'A round picks up to 15 of your ' + (wrongTodo.length ? 'wrong answers' : 'open questions') + ' at random and asks them again, without showing the answer first.' })
      ]),
      el('div', { class: 'card' }, [el('h3', { text: 'Your mistake pattern' }), pattern])
    ]));
  }
  function kpi(big, small, cls) { return el('div', { class: 'kpi ' + (cls || '') }, [el('b', { text: big }), el('span', { text: small })]); }

  function renderList() {
    listBox.innerHTML = '';
    var list = entries.filter(matches);
    if (!list.length) { listBox.appendChild(el('p', { class: 'muted', text: 'Nothing in this filter.' })); return; }
    listBox.appendChild(el('p', { class: 'small muted', text: list.length + ' question' + (list.length > 1 ? 's' : '') }));
    list.forEach(function (x) { listBox.appendChild(card(x)); });
  }

  function card(x) {
    var body = el('div', { class: 'rq-body', hidden: true }), built = false;
    var caret = el('span', { class: 'caret', text: '▾' });
    var chips = el('span', {});
    function drawChips() {
      chips.innerHTML = '';
      chips.appendChild(x.e.mastered ? el('span', { class: 'chip good', text: 'Mastered' }) : el('span', { class: 'chip ' + (x.e.lastResult === 'wrong' ? 'bad' : ''), text: x.e.lastResult === 'wrong' ? 'Wrong' : 'Left blank' }));
      chips.appendChild(document.createTextNode(' '));
      chips.appendChild(el('span', { class: 'chip', text: x.q.topic }));
      if (x.e.reason) { chips.appendChild(document.createTextNode(' ')); chips.appendChild(el('span', { class: 'chip warn', text: reasonLabel(x.e.reason) })); }
    }
    drawChips();
    var head = el('button', {
      class: 'rq-head', type: 'button', 'aria-expanded': 'false',
      onclick: function () {
        if (!built) { fill(body, x, { onChange: function () { drawChips(); renderStats(); } }); built = true; }
        body.hidden = !body.hidden;
        head.setAttribute('aria-expanded', body.hidden ? 'false' : 'true');
        caret.textContent = body.hidden ? '▾' : '▴';
      }
    }, [el('span', { class: 'id', text: x.e.qid }), chips, el('span', { class: 'peek', text: BMT.plain(x.q.q) }), caret]);
    return el('div', { class: 'rq ' + (x.e.mastered ? 'correct' : (x.e.lastResult === 'wrong' ? 'wrong' : 'skipped')) }, [head, body]);
  }

  // The question, asked again. The answer and solution stay hidden until the student commits.
  function fill(body, x, opts) {
    opts = opts || {};
    var q = x.q, answered = false;
    body.appendChild(el('p', { class: 'small muted', style: 'margin:12px 0 8px', text: x.info.sectionName + ' · ' + q.topic + ' · ' + q.level + (x.e.retries.length ? ' · tried again ' + x.e.retries.length + ' time' + (x.e.retries.length > 1 ? 's' : '') : '') }));
    if (q.context) body.appendChild(el('div', { class: 'qcontext', rich: q.context }));
    body.appendChild(el('div', { class: 'qtext', rich: q.q }));

    var optBox = el('div', {}), after = el('div', {});
    var buttons = q.options.map(function (text, i) {
      var b = el('button', { class: 'ropt', type: 'button', 'data-opt': String(i), onclick: function () { pick(i); } }, [
        el('span', { class: 'letter', text: 'ABCD'[i] }), el('span', { class: 'otext', rich: text })
      ]);
      optBox.appendChild(b);
      return b;
    });
    body.appendChild(optBox);
    var reveal = el('button', { class: 'btn btn-quiet btn-sm', type: 'button', text: 'I am stuck, show the solution', onclick: function () { pick(null); } });
    body.appendChild(reveal);
    body.appendChild(after);

    function pick(i) {
      if (answered) return;
      answered = true; reveal.remove();
      var right = i === q.answer;
      buttons.forEach(function (b, k) {
        b.disabled = true;
        if (k === q.answer) { b.classList.add('correct'); b.appendChild(el('span', { class: 'tag', text: 'Correct answer' })); }
        else if (k === i) { b.classList.add('chosen-wrong'); b.appendChild(el('span', { class: 'tag', text: 'Your answer' })); }
      });
      if (i !== null) {
        update(x.key, function (e) { e.retries.push({ at: Date.now(), correct: right, via: 'notebook' }); });
        BMT.logActivity(1);
      }

      after.appendChild(el('p', { class: 'note ' + (right ? 'info' : 'bad'), style: 'margin-top:12px', text: right ? 'Right this time. If you solved it properly and did not just remember the option, mark it as mastered.' : (i === null ? 'No problem. Read the solution, then try it again tomorrow without looking.' : 'Not yet. Read the solution, then try it again tomorrow without looking.') }));
      after.appendChild(el('div', { class: 'solution' }, [el('h4', { text: 'Solution' }), el('div', { rich: q.sol })]));

      var chipBox = el('div', { class: 'reasons' });
      BMT.REASONS.forEach(function (reason) {
        chipBox.appendChild(el('button', {
          class: 'reason' + (x.e.reason === reason.id ? ' active' : ''), type: 'button', text: reason.label, 'data-reason': reason.id,
          onclick: function () {
            update(x.key, function (e) { e.reason = e.reason === reason.id ? '' : reason.id; });
            BMT.$$('.reason', chipBox).forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-reason') === x.e.reason); });
            if (opts.onChange) opts.onChange();
          }
        }));
      });
      var note = el('textarea', {
        placeholder: 'One line to your future self: what will you do differently next time?', 'aria-label': 'Note',
        onchange: function () { update(x.key, function (e) { e.note = note.value.slice(0, 600); }); BMT.toast('Saved.', 1200); }
      });
      note.value = x.e.note || '';
      after.appendChild(el('div', { class: 'why' }, [el('h4', { text: 'Why did it go wrong the first time?' }), chipBox, note]));

      var masterBtn = el('button', {
        class: 'btn ' + (right ? 'btn-primary' : 'btn-ghost') + ' btn-sm', type: 'button', style: 'margin-top:12px',
        text: x.e.mastered ? 'Move back to “to revise”' : 'Mark as mastered',
        onclick: function () {
          update(x.key, function (e) { e.mastered = !e.mastered; });
          masterBtn.textContent = x.e.mastered ? 'Move back to “to revise”' : 'Mark as mastered';
          BMT.toast(x.e.mastered ? 'Marked as mastered.' : 'Back in your revision list.', 1500);
          if (opts.onChange) opts.onChange();
        }
      });
      after.appendChild(masterBtn);
      if (opts.onAnswered) opts.onAnswered(right);
    }
  }

  /* ---------------- revision round ---------------- */
  function startRound(pool) {
    var queue = pool.slice();
    for (var i = queue.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = queue[i]; queue[i] = queue[j]; queue[j] = t; }
    queue = queue.slice(0, 15);
    var pos = 0, right = 0;

    function show() {
      app.innerHTML = '';
      window.scrollTo(0, 0);
      var wrap = el('div', { class: 'wrap revise-card', style: 'padding-top:26px' });
      if (pos >= queue.length) {
        wrap.appendChild(el('div', { class: 'card empty' }, [
          el('div', { class: 'big', text: right === queue.length ? '🏆' : '💪' }),
          el('h2', { text: 'Round done: ' + right + ' of ' + queue.length + ' right' }),
          el('p', { class: 'muted', text: 'The ones you missed stay in your notebook. Come back to them tomorrow: the gap between attempts is what makes them stick.' }),
          el('div', { class: 'hero-cta', style: 'justify-content:center' }, [
            el('button', { class: 'btn btn-primary', type: 'button', text: 'Back to my notebook', onclick: render }),
            el('a', { class: 'btn btn-ghost', href: 'index.html#mocks', text: 'Take another mock' })
          ])
        ]));
        app.appendChild(wrap);
        return;
      }
      var x = queue[pos];
      var nextBtn = el('button', { class: 'btn btn-primary', type: 'button', text: pos === queue.length - 1 ? 'Finish round' : 'Next question →', hidden: true, onclick: function () { pos++; show(); } });
      var body = el('div', {});
      wrap.appendChild(el('div', { class: 'progress-line' }, [el('i', { style: 'width:' + (pos / queue.length) * 100 + '%' })]));
      wrap.appendChild(el('div', { class: 'card' }, [
        el('div', { class: 'qhead' }, [
          el('span', { class: 'qno', text: 'Revision ' + (pos + 1) + ' of ' + queue.length }),
          el('span', { class: 'chip blue', text: x.info.sectionName }),
          el('button', { class: 'btn btn-quiet btn-sm', type: 'button', text: 'End round', onclick: render })
        ]),
        body,
        el('div', { class: 'qactions' }, [el('span', { class: 'push' }), nextBtn])
      ]));
      app.appendChild(wrap);
      fill(body, x, { onAnswered: function (ok) { if (ok) right++; nextBtn.hidden = false; } });
    }
    show();
  }
})();
