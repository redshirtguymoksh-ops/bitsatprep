#!/usr/bin/env node
/*
 * Renders every piece of maths in public/data/*.js with KaTeX and reports anything
 * that would show up broken on the site.
 *
 *     node tools/check_math.js
 */
const fs = require('fs');
const path = require('path');
const root = path.dirname(__dirname);
const katex = require(path.join(root, 'public/assets/vendor/katex/katex.min.js'));

global.window = {};
const dataDir = path.join(root, 'public/data');
for (const f of fs.readdirSync(dataDir)) {
  if (f.endsWith('.js')) eval(fs.readFileSync(path.join(dataDir, f), 'utf8'));
}

let checked = 0, bad = 0;
const re = /\\\(([\s\S]*?)\\\)/g;
function check(where, text) {
  if (!text) return;
  let m;
  while ((m = re.exec(text))) {
    checked++;
    try {
      katex.renderToString(m[1], { throwOnError: true, strict: 'ignore' });
    } catch (e) {
      bad++;
      console.log(`${where}: ${e.message.split('\n')[0]}\n    ${m[1]}`);
    }
  }
}
for (const [id, mock] of Object.entries(window.BMT_MOCKS || {})) {
  for (const sec of mock.sections) {
    for (const q of sec.questions.concat(sec.bonus || [])) {
      const w = `${id} ${q.id}`;
      check(w + ' Q', q.q);
      check(w + ' CONTEXT', q.context);
      q.options.forEach((o, i) => check(w + ' option ' + 'ABCD'[i], o));
      check(w + ' SOL', q.sol);
    }
  }
}
console.log(`${checked} maths snippets checked, ${bad} broken.`);
process.exit(bad ? 1 : 0);
