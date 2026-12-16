/* Home page extras: the student's own panel, target, today's questions, next mock slot. */
(function () {
  'use strict';
  var BMT = window.BMT, el = BMT.el, $ = BMT.$, P = BMT.progress;

  document.addEventListener('DOMContentLoaded', function () {
    if (!P.isNew()) {
      $('#panelSlot').appendChild(P.panel());
      $('#samplePreview').hidden = true;
      var next = P.nextMock(), hero = $('.hero-cta .btn-primary');
      if (next && hero && P.fullMocks().length) { hero.href = 'test.html?mock=' + next.id; hero.textContent = 'Start ' + next.title.replace('BITSAT ', '') + ' — free'; }
    }
    goalBox(); dailyBox(); slotBox(); mockList();
  });

  /* ---------------- 1. target ---------------- */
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
        goalBox(); refreshPanel();
      }
    }));
  }
  function refreshPanel() {
    var s = $('#panelSlot'); s.textContent = ''; s.appendChild(P.panel()); $('#samplePreview').hidden = true;
  }

  /* ---------------- 2. today's questions ---------------- */
  function dailyBox() {
    var box = $('#dailyBox'), s = P.streak(); box.textContent = '';
    box.appendChild(P.weekDots(s));
    box.appendChild(el('p', { class: 'small', text: P.streakLine(s) }));
    box.appendChild(el('a', { class: 'btn ' + (s.todayDone ? 'btn-ghost' : 'btn-primary'), href: 'practice.html?daily=' + (s.todayDone ? 'more' : '1'), text: s.todayDone ? 'Do 5 more' : "Start today's 5" }));
  }

  /* ---------------- 3. next mock ---------------- */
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

  /* ---------------- mock list: scores and "next for you" ---------------- */
  function mockList() {
    var full = P.fullMocks(), next = P.nextMock();
    BMT.$$('.last-score[data-mock]').forEach(function (slot) {
      var id = slot.getAttribute('data-mock'), row = slot.closest('.mock-row');
      var mine = full.filter(function (a) { return a.mockId === id; }), last = mine[mine.length - 1];
      if (last) {
        row.classList.add('done'); BMT.$('.mock-no', row).textContent = '✓';
        var b = BMT.$('.btn-primary', row); b.textContent = 'Take it again'; b.className = 'btn btn-ghost';
        slot.appendChild(el('span', {}, ['Your last attempt: ', el('b', { text: last.summary.marks + ' / ' + last.summary.max }), ' · ', el('a', { href: 'analysis.html?attempt=' + encodeURIComponent(last.id), text: 'open the analysis' })]));
      } else if (next && next.id === id) row.classList.add('next');
    });
  }
})();
