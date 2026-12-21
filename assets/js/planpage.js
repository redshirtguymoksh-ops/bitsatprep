/* Study plan page: start a plan, see today's task, tick days off in the timetable.
   Also the two optional extras: a target score and a booked slot for the next mock. */
(function () {
  'use strict';
  var BMT = window.BMT, el = BMT.el, $ = BMT.$, P = BMT.progress, PL = BMT.plan;
  var rows = [], weeks = [];

  document.addEventListener('DOMContentLoaded', function () {
    rows = BMT.$$('#plan-30-table tbody tr'); weeks = BMT.$$('#plan-60-table tbody tr');
    render(); goalBox(); slotBox();
    if (location.hash === '#extras') BMT.$$('#extrasBox details').forEach(function (d) { d.open = true; });
    // the card above the timetable is added after the browser has jumped to #day-9, so jump again
    var to = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
    if (to) setTimeout(function () { to.scrollIntoView(); }, 0);
  });

  /* ---------------- my plan ---------------- */
  function render() {
    var box = $('#planBox'), p = PL.get(); box.textContent = '';
    if (!p) { box.appendChild(setup()); mark(null); return; }
    box.appendChild(PL.card({ onChange: render, detail: detail }));
    box.appendChild(map(p));
    mark(p);
  }

  // Today's task in full: the same words as the timetable row, so there is one place to keep them right.
  function detail(d) {
    var m = /^day-(\d+)$/.exec(d.row), tr = m && rows[m[1] - 1]; if (!tr) return null;
    var what = el('p'), kids = [];
    [].forEach.call(tr.cells[1].childNodes, function (c) { what.appendChild(c.cloneNode(true)); });
    if (d.taken) kids.push(el('p', { class: 'small plan-ok', text: '✓ ' + d.taken }));
    kids.push(what);
    kids.push(el('p', { class: 'small muted', text: 'Time: ' + tr.cells[2].textContent }));
    return el('div', { class: 'plan-detail' }, kids);
  }

  function map(p) {
    var tools = el('p', { class: 'small muted plan-tools' });
    function idle() {
      tools.textContent = '';
      var last = 0; for (var n = 1; n <= p.len; n++) if (p.done[n]) last = n;
      tools.appendChild(document.createTextNode('Day 1 is ' + PL.fmt(PL.dateOf(p, 1)) + '. '));
      tools.appendChild(el('button', { class: 'linkish', type: 'button', text: 'Change the start date', onclick: edit }));
      if (last) {
        tools.appendChild(document.createTextNode(' · '));
        tools.appendChild(el('button', { class: 'linkish', type: 'button', text: 'Untick day ' + last, onclick: function () { PL.tick(last, false); render(); } }));
      }
      tools.appendChild(document.createTextNode(' · '));
      tools.appendChild(el('button', {
        class: 'linkish', type: 'button', text: 'Stop this plan',
        onclick: function () {
          if (!window.confirm('Stop this plan? Your ticks will be cleared. Your tests, analysis and mistake notebook stay as they are.')) return;
          PL.stop(); render();
        }
      }));
    }
    function edit() {
      var input = dateInput(p.start); tools.textContent = '';
      tools.appendChild(el('label', { class: 'field plan-date' }, ['Day 1 is on', input]));
      tools.appendChild(el('button', {
        class: 'btn btn-primary btn-sm', type: 'button', text: 'Save',
        onclick: function () {
          if (!/^\d{4}-\d\d-\d\d$/.test(input.value)) { BMT.toast('Pick a date first.'); return; }
          p.start = input.value; BMT.store.setPlan(p); render();
        }
      }));
      tools.appendChild(el('button', { class: 'btn btn-quiet btn-sm', type: 'button', text: 'Cancel', onclick: idle }));
    }
    idle();
    return el('div', { class: 'card flat plan-map' }, [el('b', { class: 'peek-title', text: 'Your ' + p.len + ' days' }), PL.strip(p.len, p, true), PL.legend(p, p.len), tools]);
  }

  function dateInput(value) {
    var lo = new Date(), hi = new Date(); lo.setDate(lo.getDate() - 60); hi.setDate(hi.getDate() + 180);
    return el('input', { type: 'date', value: value, min: BMT.dayKey(lo.getTime()), max: BMT.dayKey(hi.getTime()) });
  }

  function setup() {
    var len = 30, start = dateInput(BMT.dayKey()), peekBox = el('div', { class: 'plan-peek' });
    function choice(n, title, text) {
      var r = el('input', { type: 'radio', name: 'planLen', value: String(n), onchange: function () { len = n; show(); } }); r.checked = n === len;
      return el('label', { class: 'choice' }, [r, el('span', {}, [el('b', { text: title }), el('span', { class: 'small', text: text })])]);
    }
    function show() { peekBox.textContent = ''; peekBox.appendChild(PL.strip(len, null, true)); peekBox.appendChild(PL.legend(null, len)); }
    show();
    return el('div', { class: 'card plan-setup' }, [
      el('b', { class: 'peek-title', text: 'Which plan fits you?' }),
      el('div', { class: 'choices' }, [
        choice(30, '30 days', 'You have studied the syllabus once. A month of mocks, analysis and re-takes.'),
        choice(60, '60 days', 'Two months. The first 30 days are topic-by-topic revision, then the 30-day timetable.')
      ]),
      peekBox,
      el('label', { class: 'field plan-date' }, ['Day 1 is on', start]),
      el('button', {
        class: 'btn btn-primary', type: 'button', text: 'Start my plan',
        onclick: function () {
          if (!/^\d{4}-\d\d-\d\d$/.test(start.value)) { BMT.toast('Pick the date for day 1 first.'); return; }
          if (!PL.begin(len, start.value)) { BMT.toast('Your browser is blocking saving, so the plan could not be kept.'); return; }
          render(); BMT.toast('Plan started. Today’s task is at the top.');
          var top = document.getElementById('my-plan'); if (top) top.scrollIntoView();
        }
      }),
      el('p', { class: 'small muted', text: 'Saved on this device only. You can move the dates or stop at any time.' })
    ]);
  }

  // Show where the student is inside the two timetables.
  function mark(p) {
    var cur = p ? PL.current(p) : null;
    rows.forEach(function (tr, i) {
      var cell = tr.cells[0], old = $('.day-meta', cell); if (old) old.remove();
      tr.classList.remove('is-done', 'is-now');
      if (!p) return;
      var n = p.len === 60 ? i + 31 : i + 1, done = !!p.done[n];
      if (done) tr.classList.add('is-done');
      if (n === cur) tr.classList.add('is-now');
      var box = el('input', { type: 'checkbox', 'aria-label': 'Day ' + n + ' done', onchange: function () { PL.tick(n, box.checked); render(); } }); box.checked = done;
      cell.appendChild(el('div', { class: 'day-meta' }, [
        p.len === 60 ? el('small', { text: 'day ' + n }) : null,
        el('small', { text: PL.fmt(PL.dateOf(p, n)) }),
        el('label', { class: 'tick' }, [box, el('span', { text: done ? 'done' : 'tick' })])
      ]));
    });
    weeks.forEach(function (tr, w) {
      var cell = tr.cells[0], old = $('.day-meta', cell); if (old) old.remove();
      tr.classList.remove('is-done', 'is-now');
      if (!p || p.len !== 60) return;
      var first = w * 7 + 1, c = 0; for (var n = first; n < first + 7; n++) if (p.done[n]) c++;
      if (c === 7) tr.classList.add('is-done');
      if (cur && cur >= first && cur < first + 7) tr.classList.add('is-now');
      cell.appendChild(el('div', { class: 'day-meta' }, [el('small', { text: 'days ' + first + '–' + (first + 6) }), el('small', { text: c + ' of 7 done' })]));
    });
  }

  /* ---------------- extra 1: target ---------------- */
  function goalBox(editing) {
    var box = $('#goalBox'), g = BMT.store.getGoal(); box.textContent = '';
    if (g && !editing) {
      box.appendChild(el('p', { class: 'plan-big' }, [el('b', { text: String(g.score) }), el('span', { text: ' / 390' })]));
      box.appendChild(el('p', { class: 'small', text: P.goalName(g) + ' closed at this score last year.' }));
      box.appendChild(el('p', { class: 'small', text: P.gapLine(g, P.best()) }));
      box.appendChild(el('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: 'Change target', onclick: function () { goalBox(true); } }));
      return;
    }
    var campus = el('select', { id: 'goalCampus' }, P.CAMPUSES.map(function (c) { return el('option', { value: c, text: c }); }));
    var prog = el('select', { id: 'goalProg' });
    var out = el('p', { class: 'small', 'aria-live': 'polite' });
    if (g && g.campus) campus.value = g.campus;
    function score() { var r = P.CUTOFFS.filter(function (x) { return x[0] === prog.value; })[0]; return r ? r[P.CAMPUSES.indexOf(campus.value) + 1] : 0; }
    function say() { out.textContent = 'Closed at ' + score() + ' out of 390 last year. A guide, not a promise for 2027.'; }
    function fill() {
      var keep = prog.value || (g && g.prog), i = P.CAMPUSES.indexOf(campus.value) + 1; prog.textContent = '';
      P.CUTOFFS.forEach(function (r) { if (r[i]) prog.appendChild(el('option', { value: r[0], text: r[0] })); });
      if (keep && P.CUTOFFS.some(function (r) { return r[0] === keep && r[i]; })) prog.value = keep;
      say();
    }
    campus.addEventListener('change', fill); prog.addEventListener('change', say); fill();
    box.appendChild(el('label', { class: 'field' }, ['Campus', campus]));
    box.appendChild(el('label', { class: 'field' }, ['Programme', prog]));
    box.appendChild(out);
    box.appendChild(el('button', {
      class: 'btn btn-primary', type: 'button', text: 'Set as my target',
      onclick: function () {
        if (!BMT.store.setGoal({ prog: prog.value, campus: campus.value, score: score() })) { BMT.toast('Your browser is blocking saving, so the target could not be kept.'); return; }
        goalBox();
      }
    }));
  }
  /* ---------------- extra 2: a booked slot for the next mock ---------------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function local(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function slotBox(editing) {
    var box = $('#slotBox'), slot = BMT.store.getSlot(), next = P.nextMock() || BMT.MOCK_LIST[0]; box.textContent = '';
    // a booked mock that has since been taken is done
    if (slot && P.fullMocks().some(function (a) { return a.mockId === slot.mock && a.submittedAt > slot.setAt; })) { BMT.store.setSlot(null); slot = null; }
    var missed = slot && slot.at + 3 * 3600000 < Date.now();
    if (slot && !missed && !editing) {
      var name = slot.title.replace('BITSAT ', ''), d = new Date(slot.at), today = BMT.dayKey() === BMT.dayKey(slot.at);
      box.appendChild(el('p', { class: 'plan-big' }, [el('b', { text: d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }) })]));
      box.appendChild(el('p', { class: 'small', text: name + ' at ' + d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) + '. Keep three quiet hours, a pen and rough paper.' }));
      box.appendChild(el('p', { class: 'plan-actions' }, [
        today ? el('a', { class: 'btn btn-primary btn-sm', href: 'test.html?mock=' + slot.mock, text: 'Start it now' }) : el('button', { class: 'btn btn-primary btn-sm', type: 'button', text: 'Add to my calendar', onclick: function () { ics(slot); } }),
        el('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: 'Change', onclick: function () { slotBox(true); } })
      ]));
      return;
    }
    if (missed) box.appendChild(el('p', { class: 'small', text: 'That slot has passed. It happens: pick the next one.' }));
    var def = new Date(); def.setDate(def.getDate() + ((7 - def.getDay()) % 7 || 7)); def.setHours(9, 0, 0, 0); // next Sunday, 9 am
    var input = el('input', { type: 'datetime-local', min: local(new Date()), value: local(slot && !missed ? new Date(slot.at) : def) });
    box.appendChild(el('label', { class: 'field' }, [next.title.replace('BITSAT ', '') + ' on', input]));
    box.appendChild(el('button', {
      class: 'btn btn-primary', type: 'button', text: 'Book this slot',
      onclick: function () {
        var at = new Date(input.value).getTime();
        if (!at || at < Date.now()) { BMT.toast('Pick a time that is still ahead.'); return; }
        if (!BMT.store.setSlot({ mock: next.id, title: next.title, at: at, setAt: Date.now() })) { BMT.toast('Your browser is blocking saving, so the slot could not be kept.'); return; }
        slotBox();
      }
    }));
  }
  function ics(slot) {
    function z(ms) { return new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''); }
    var link = 'https://bitsatprep.com/test.html?mock=' + slot.mock;
    var body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//BitsatPrep//Mock slot//EN', 'BEGIN:VEVENT', 'UID:' + slot.mock + '-' + slot.setAt + '@bitsatprep.com', 'DTSTAMP:' + z(Date.now()),
      'DTSTART:' + z(slot.at), 'DTEND:' + z(slot.at + 3 * 3600000), 'SUMMARY:' + slot.title, 'DESCRIPTION:Three quiet hours\\, a pen and rough paper. ' + link, 'URL:' + link,
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + slot.title + ' in 30 minutes', 'TRIGGER:-PT30M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
    var a = el('a', { href: URL.createObjectURL(new Blob([body], { type: 'text/calendar' })), download: 'bitsat-mock.ics' });
    document.body.appendChild(a); a.click(); a.remove();
  }

})();
