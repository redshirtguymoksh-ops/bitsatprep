/* Home page: one thing to do now.
   A new student sees the sample analysis. A returning one sees their next step,
   or today's day of the study plan if they are following it. */
(function () {
  'use strict';
  var BMT = window.BMT, el = BMT.el, $ = BMT.$, P = BMT.progress, PL = BMT.plan;

  document.addEventListener('DOMContentLoaded', function () { side(); times(); peek(); mockList(); });

  /* ---------------- beside the headline ---------------- */
  function side() {
    var slot = $('#panelSlot'), plan = PL.get(); slot.textContent = '';
    if (!plan && P.isNew()) return;
    $('#samplePreview').hidden = true;
    $('.hero-grid').classList.add('has-card');   // on a phone the card goes above the headline
    slot.appendChild(plan ? PL.card({ compact: true, onChange: function () { side(); peek(); } }) : mine());
  }

  /* ---------------- how much time do you have? ---------------- */
  // Three options: 5 minutes, 20 minutes, a full paper. The filled one is the step the student is on.
  function times() {
    var opts = BMT.$$('.time-opt'); if (opts.length < 3) return;
    var w = P.workouts(), f = P.fullMocks(), cur = BMT.store.getCurrent(), next = P.nextMock(), day = BMT.dayKey(), today = {};
    BMT.store.getWorkouts().forEach(function (x) { if (BMT.dayKey(x.at) === day) today[x.len] = 1; });
    var rung = (f.length || w.n20 >= 3 || (cur && cur.status === 'in_progress')) ? 2 : (w.n5 >= 3 || w.n20) ? 1 : 0;
    opts.forEach(function (o, i) { o.classList.toggle('main', i === rung); });
    if (today[5]) opts[0].classList.add('tick');
    if (today[20]) opts[1].classList.add('tick');
    var full = opts[2], label = BMT.$('span', full);
    if (cur && cur.status === 'in_progress') { full.href = 'test.html'; label.textContent = 'Resume your test'; }
    else if (next) { full.href = 'test.html?mock=' + next.id; label.textContent = next.title.replace('BITSAT ', ''); }
    else { full.href = '#mocks'; label.textContent = 'Retake a mock'; }
    var line = $('#habitLine');
    if (line && (w.n5 + w.n20)) { line.textContent = P.streakLine(P.streak()); line.hidden = false; }
  }
  function mine() {
    var f = P.fullMocks(), step = P.nextStep();
    return el('div', { class: 'card panel' }, [
      el('div', { class: 'panel-top' }, [P.ring(P.best()), el('div', {}, [
        el('b', { class: 'panel-title', text: 'Your prep' }),
        el('div', { class: 'small muted', text: f.length ? f.length + ' full mock' + (f.length === 1 ? '' : 's') + ' taken on this device' : 'No full mock taken yet' })
      ])]),
      el('div', { class: 'panel-next' }, [el('b', { text: step.title }), el('p', { class: 'small', text: step.text }), el('a', { class: 'btn btn-primary', href: step.href, text: step.cta })]),
      el('p', { class: 'small muted panel-links' }, [el('a', { href: 'bitsat-study-plan.html#my-plan', text: 'Follow the 30-day plan' }), ' · ', el('a', { href: 'analysis.html', text: 'My analysis' })])
    ]);
  }

  /* ---------------- the plan, as a picture ---------------- */
  function peek() {
    var box = $('#planPeek'), plan = PL.get(), len = plan ? plan.len : 30; if (!box) return;
    box.textContent = '';
    box.appendChild(el('b', { class: 'peek-title', text: plan ? 'Your ' + len + ' days: ' + PL.doneCount(plan) + ' done' : 'The 30 days at a glance' }));
    box.appendChild(PL.strip(len, plan));
    box.appendChild(PL.legend(plan, len));
    if (plan) {
      var cta = $('#planCta'); if (cta) { cta.textContent = 'Open my plan'; }
      var alt = $('#planAlt'); if (alt) alt.hidden = true;
    }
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
