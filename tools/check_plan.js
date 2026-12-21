/* Checks that the day list in public/assets/js/plan.js matches the 30-day table on public/bitsat-study-plan.html.
   Run from the project folder:  node tools/check_plan.js   (prints "plan ok" or the days that differ) */
'use strict';
var fs = require('fs'), path = require('path'), root = path.join(__dirname, '..', 'public');
global.window = { BMT: { el: function () { return null; }, store: { getAttempts: function () { return []; }, getPlan: function () { return null; } } } };
new Function('window', fs.readFileSync(path.join(root, 'assets/js/plan.js'), 'utf8'))(global.window);
var PL = global.window.BMT.plan, html = fs.readFileSync(path.join(root, 'bitsat-study-plan.html'), 'utf8'), bad = [];
var rows = html.match(/<tr id="day-\d+"[\s\S]*?<\/tr>/g) || [];
if (rows.length !== 30) bad.push('expected 30 day rows, found ' + rows.length);
rows.forEach(function (row, i) {
  var n = i + 1, d = PL.day(30, n), text = row.replace(/<[^>]+>/g, ''), links = (row.match(/href="test\.html[^"]*"/g) || []).map(function (h) { return h.slice(6, -1).replace(/&amp;/g, '&'); });
  if (row.indexOf('id="day-' + n + '"') < 0) bad.push('row ' + n + ' has the wrong id');
  if ((d.kind === 'mock') !== /class="mock-day"/.test(row)) bad.push('day ' + n + ': full-mock marking differs');
  if (d.kind === 'mock' || d.kind === 'sec' || d.kind === 'two') { if (links[0] !== d.main.href) bad.push('day ' + n + ': table starts ' + links[0] + ', plan.js starts ' + d.main.href); }
  else if (links.length) bad.push('day ' + n + ': table has a test but plan.js has none');
  if (d.kind === 'two' && links.length !== 2) bad.push('day ' + n + ': expected two tests in the table');
  if (d.kind === 'fix' && text.indexOf('Fix day') < 0) bad.push('day ' + n + ': table does not say Fix day');
  if ((d.kind === 'light' || d.kind === 'rev' || d.kind === 'last') && !/Light(est)? day/.test(text)) bad.push('day ' + n + ': table does not say Light day');
  var m = text.match(/Mock (\d) is tomorrow/); if (m && PL.day(30, n + 1).mock !== Number(m[1])) bad.push('day ' + n + ': says Mock ' + m[1] + ' is tomorrow, but it is not');
});
for (var n = 1; n <= 60; n++) { var d = PL.day(60, n); if (!d.title || !d.text || !d.main || !d.row) bad.push('60-day plan, day ' + n + ' is incomplete'); }
if (PL.day(60, 31).main.href !== PL.day(30, 1).main.href) bad.push('day 31 of 60 should be day 1 of 30');
console.log(bad.length ? bad.join('\n') : 'plan ok');
process.exit(bad.length ? 1 : 0);
