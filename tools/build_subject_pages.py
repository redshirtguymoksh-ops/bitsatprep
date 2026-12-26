#!/usr/bin/env python3
"""Builds one plain, crawlable page per subject section test (added 26 Dec 2026):

  public/bitsat-physics-mock-test.html
  public/bitsat-chemistry-mock-test.html
  public/bitsat-maths-mock-test.html
  public/bitsat-english-and-logical-reasoning-mock-test.html

Why: students search "bitsat physics mock test", "bitsat chemistry mock test",
"bitsat english mock test" and "bitsat logical reasoning mock test" (Google
autocomplete, India, 26 Dec 2026). The section tests already existed as buttons
(test.html?mock=mock-N&mode=...), but test.html is noindex, so no page answered
those searches.

Every number on a page is counted from content/mock-N/, so it cannot disagree
with the tests. Pattern facts (questions and marks per part, no time limit per
part) are from the BITSAT-2026 brochure. Advice is labelled as advice. Sample
questions are shown WITHOUT answers, and are different from the ones on the
bitsat-mock-test-N.html pages.

Run after tools/build_mock_pages.py:   python3 tools/build_subject_pages.py
"""
import json, math, os, re, sys
from collections import Counter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_mock_pages as M  # same template pieces and the same content loader

e = M.e
SITE, BROCHURE, ROOT = M.SITE, M.BROCHURE, M.ROOT
TODAY_ISO, TODAY = '2026-12-26', '26 December 2026'
HEADER = M.HEADER.replace(' aria-current="page"', '').replace(' data-here', '')
WORDS = {1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight'}

SUBJECTS = [
    dict(slug='bitsat-physics-mock-test.html', mode='physics', secs=['physics'], name='Physics', short='Physics',
         part='Part I', crumb='BITSAT Physics mock test', strong='Mathematics'),
    dict(slug='bitsat-chemistry-mock-test.html', mode='chemistry', secs=['chemistry'], name='Chemistry', short='Chemistry',
         part='Part II', crumb='BITSAT Chemistry mock test', strong='Mathematics'),
    dict(slug='bitsat-english-and-logical-reasoning-mock-test.html', mode='part3', secs=['english', 'reasoning'],
         name='English and Logical Reasoning', short='English + LR', part='Part III',
         crumb='BITSAT English and Logical Reasoning mock test', strong='Mathematics'),
    dict(slug='bitsat-maths-mock-test.html', mode='maths', secs=['maths'], name='Maths', short='Maths',
         part='Part IV', crumb='BITSAT Maths mock test', strong='Physics'),
]
PRACTICE_S = {'physics': 'physics', 'chemistry': 'chemistry', 'english': 'english', 'reasoning': 'reasoning', 'maths': 'maths'}


def slug(t):  # same rule as tools/build_practice.py
    t = t.lower().replace('&', ' and ')
    return re.sub(r'[^a-z0-9]+', '-', t).strip('-')


def pick_sample(sec, n):
    """One question per paper that the mock page does not already show: a hard one if there is one."""
    used = {q['id'] for q in M.pick_samples(sec)}
    pool = [q for q in sec['main'] if not q.get('CONTEXT') and q['id'] not in used]
    for level in ('hard', 'medium', 'easy'):
        c = [q for q in pool if q['LEVEL'] == level]
        if c:
            return c[(n * 2) % len(c)]


def build(sub, mocks, total_main):
    url = SITE + sub['slug']
    n_mocks = len(mocks)
    per_test = sum(s['count'] for s in mocks[0]['sections'] if s['id'] in sub['secs'])
    minutes = math.ceil(per_test * mocks[0]['durationMin'] / total_main)   # same rule as BMT.paper in core.js
    marks = per_test * 3
    all_q = per_test * n_mocks
    name, low = sub['name'], sub['name']
    five = WORDS.get(n_mocks, str(n_mocks))
    start = lambda i: 'test.html?mock=mock-%d&amp;mode=%s' % (i, sub['mode'])
    split = ''
    if len(sub['secs']) > 1:
        s0 = [s for s in mocks[0]['sections'] if s['id'] in sub['secs']]
        split = ' (%s)' % ' and '.join('%d %s' % (s['count'], s['name']) for s in s0)

    title = 'BITSAT %s Mock Test: %d Free Section Tests + Solutions' % (name, n_mocks)
    if sub['mode'] == 'part3':
        title = 'BITSAT English & Logical Reasoning Mock Test (Free)'
    desc = ('%s free BITSAT %s mock tests: %d questions in %d minutes each, +3/−1 marking, a worked solution '
            'for every question and your time on each one. No login.' % (five.capitalize(), name, per_test, minutes))
    if sub['mode'] == 'part3':
        desc = ('%s free BITSAT English and Logical Reasoning mock tests: %d questions in %d minutes, +3/−1 marking, '
                'worked solutions and your time on each question. No login.' % (five.capitalize(), per_test, minutes))

    # ---- the tests, topics and samples, all counted from the papers
    rows, topic_count, topic_sec, levels, samples = [], Counter(), {}, Counter(), []
    for i, cfg in enumerate(mocks, 1):
        secs = [s for s in cfg['sections'] if s['id'] in sub['secs']]
        qs = [q for s in secs for q in s['main']]
        assert len(qs) == per_test, (sub['slug'], i, len(qs))
        lv = Counter(q['LEVEL'] for q in qs)
        levels.update(lv)
        for s in secs:
            for q in s['main']:
                topic_count[(s['id'], q['TOPIC'])] += 1
                topic_sec[s['id']] = s['name']
        rows.append(['<b>%s test %d</b><br><span class="muted small">%d questions · %d min · %d topics · from <a href="bitsat-mock-test-%d.html">%s</a></span>'
                     % (e(sub['short']), i, per_test, minutes, len({q['TOPIC'] for q in qs}), i, e(cfg['title'])),
                     '%d / %d / %d' % (lv['easy'], lv['medium'], lv['hard']),
                     '<a class="btn btn-primary btn-sm" href="%s" style="white-space:nowrap">Start test %d</a>' % (start(i), i)])
        sec = secs[(i - 1) % len(secs)] if len(secs) == 1 else (secs[1] if i % 2 else secs[0])
        q = pick_sample(sec, i)
        samples.append(M.sample_html(sec, q, i).replace('(question ', '(test %d, question ' % i))
    assert sum(topic_count.values()) == all_q

    topic_blocks = []
    for sid in sub['secs']:
        items = sorted(((t, c) for (s, t), c in topic_count.items() if s == sid), key=lambda x: (-x[1], x[0]))
        lis = ''.join('<li><a href="practice.html?s=%s&amp;t=%s">%s</a> <span class="muted small">%d</span></li>'
                      % (PRACTICE_S[sid], slug(t), e(t), c) for t, c in items)
        head = '<h3>%s: %d topics</h3>' % (e(topic_sec[sid]), len(items)) if len(sub['secs']) > 1 else ''
        topic_blocks.append('%s<ul class="topic-list">%s</ul>' % (head, lis))
    n_topics = len(topic_count)

    if sub['mode'] == 'part3':
        real = ('English Proficiency and Logical Reasoning together are Part III of BITSAT: <b>10 English questions and 20 Logical Reasoning questions</b>, '
                '30 of the 130 questions and <b>90 of the 390 marks</b>. That is as many marks as all of Physics.')
        guide = ' To prepare these two parts, read <a href="bitsat-english-and-logical-reasoning.html">BITSAT English and Logical Reasoning: syllabus, question types and how to prepare</a>.'
    else:
        real = ('%s is %s of BITSAT: <b>%d of the 130 questions and %d of the 390 marks</b>.' % ('Mathematics' if name == 'Maths' else name, sub['part'], per_test, marks))
        guide = ''
    full_name = 'Mathematics' if name == 'Maths' else name

    faq = [
        ('Is the BITSAT %s mock test free?' % name,
         'Yes. All %s %s tests, the analysis, the worked solutions and the mistake notebook are free. There is no login, no phone number and no paid plan.' % (five, name)),
        ('How many %s questions are there in BITSAT?' % name,
         ('BITSAT has 10 English Proficiency questions and 20 Logical Reasoning questions, 30 of the 130 questions in the paper. Each right answer is +3 and each wrong answer is −1, so the two parts carry 90 of the 390 marks. This is from the BITSAT-2026 brochure, the latest one BITS Pilani has published.'
          if sub['mode'] == 'part3' else
          'BITSAT has %d %s questions out of 130. Each right answer is +3 and each wrong answer is −1, so %s carries %d of the 390 marks. This is from the BITSAT-2026 brochure, the latest one BITS Pilani has published.' % (per_test, full_name, full_name, marks))),
        ('How much time should I give %s in BITSAT?' % name,
         'BITSAT has no time limit for each part. You get 3 hours for all 130 questions and can move between parts. By its share of the questions, %s gets about %d of the 180 minutes, which is the time limit on these tests. Treat that as a starting point, not a rule: if this is your strong part, finishing it faster leaves more time for %s.' % (name, minutes, sub['strong'])),
        ('Are these real BITSAT %s questions?' % name,
         'No. BITS Pilani does not publish its papers, so no site has real ones. Every question here is original, written for this site on the BITSAT syllabus. See <a href="bitsat-previous-year-papers.html">BITSAT previous year papers</a> for what exists.'),
        ('Is there chapter-wise %s practice too?' % name,
         'Yes. The same questions are grouped by topic on the <a href="practice.html">topic-wise practice</a> page, %d topics for %s, with the answer and a worked solution after each question and no timer.' % (n_topics, name)),
        ('Do these section tests have bonus questions?',
         'No. In BITSAT the 12 bonus questions open only after you have answered all 130 questions with time left, so the bonus round is only in our <a href="index.html#mocks">full-length papers</a>.'),
        ('Where are the answers and solutions?',
         'They appear after you submit, in your analysis, with a worked solution for every question. The sample questions on this page are shown without answers so the tests stay a fair measure.'),
    ]
    faq_html = '<div class="faq">' + ''.join(
        '<details%s><summary>%s</summary><div class="answer"><p>%s</p></div></details>' % (' open' if i == 0 else '', e(q), a)
        for i, (q, a) in enumerate(faq)) + '</div>'

    org = {'@type': 'Organization', '@id': SITE + '#org', 'name': 'BitsatPrep', 'url': SITE}
    ld = [
        {'@context': 'https://schema.org', '@type': ['WebPage', 'LearningResource'], '@id': url + '#page', 'url': url,
         'name': title, 'description': desc, 'inLanguage': 'en-IN', 'isAccessibleForFree': True,
         'learningResourceType': 'Practice test', 'educationalLevel': 'Class 12 / engineering entrance',
         'about': {'@type': 'Thing', 'name': 'BITSAT (BITS Admission Test) ' + full_name}, 'timeRequired': 'PT%dM' % minutes,
         'datePublished': TODAY_ISO, 'dateModified': TODAY_ISO, 'isPartOf': {'@id': SITE + '#website'},
         'author': org, 'publisher': org, 'citation': [BROCHURE],
         'potentialAction': {'@type': 'StartAction', 'target': SITE + start(1).replace('&amp;', '&'), 'name': 'Start BITSAT %s test 1' % name}},
        {'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [
            {'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': M.strip(a)}} for q, a in faq]},
        {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': SITE},
            {'@type': 'ListItem', 'position': 2, 'name': 'Free BITSAT mock tests', 'item': SITE + '#mocks'},
            {'@type': 'ListItem', 'position': 3, 'name': sub['crumb'], 'item': url}]},
    ]
    ld_html = '\n'.join('<script type="application/ld+json">\n%s\n</script>' % json.dumps(x, ensure_ascii=False, indent=1) for x in ld)

    others = ' · '.join('<a href="%s">%s</a>' % (o['slug'], e(o['crumb'])) for o in SUBJECTS if o is not sub)
    fulls = ' · '.join('<a href="bitsat-mock-test-%d.html">BITSAT Mock Test %d</a>' % (i, i) for i in range(1, n_mocks + 1))

    out = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
{M.THEME}
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="BitsatPrep">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}assets/og.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#131a2b">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon-96.png" type="image/png" sizes="96x96">
<link rel="icon" href="/favicon-192.png" type="image/png" sizes="192x192">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700;12..96,800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="{M.CSS_TAG}">
<link rel="stylesheet" href="assets/vendor/katex/katex.min.css">
{ld_html}
</head>
<body>

{HEADER}

<main class="article">
  <article class="wrap narrow">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="index.html">Home</a> › <a href="index.html#mocks">Free BITSAT mock tests</a> › {e(sub['crumb'])}</nav>
    <h1>BITSAT {e(name)} mock test: {five} free section tests with solutions</h1>
    <p class="byline">By <a href="about.html">BitsatPrep</a>, run by a BITS Pilani alumnus · Updated <time datetime="{TODAY_ISO}">{TODAY}</time></p>

    <p class="lead">Each BITSAT {e(name)} mock test here has <b>{per_test} questions in {minutes} minutes</b>{split}, marked +3 and −1 like the real paper. There are {five} of them, {all_q} questions in all, free and with no login. When you submit, you get your score, the time you spent on every question and a worked solution for each one.</p>

    <div class="hero-cta">
      <a class="btn btn-primary btn-lg" href="{start(1)}">Start {e(sub['short'])} test 1 — free</a>
      <a class="btn btn-ghost btn-lg" href="#samples">See sample questions</a>
    </div>

    <h2 id="tests">The {five} {e(name)} tests</h2>
    {M.table(['Test', 'Easy / medium / hard', ''], rows, num=(1,))}
    <p class="small muted">Each test is the {e(name)} part of one of our full papers. The easy, medium and hard labels are this site's own judgement, not BITS data. Across the {five} tests: {levels['easy']} easy, {levels['medium']} medium and {levels['hard']} hard.</p>

    <h2 id="real">{e(name)} in the real BITSAT</h2>
    <p>{real} A right answer is +3 and a wrong answer is −1.</p>
    <p>BITSAT has <b>no time limit for each part</b>. You get 3 hours for the whole paper and can move between parts. The {minutes} minutes here is this part's share of the 3 hours by number of questions ({per_test} ÷ 130 × 180, rounded up). It trains the pace the real paper needs: about 83 seconds a question.{guide}</p>
    <p class="small muted">Source: the <a href="{BROCHURE}" rel="noopener">BITSAT-2026 brochure</a>, the latest one BITS Pilani has published (checked on {TODAY}). Full detail: <a href="bitsat-exam-pattern.html">BITSAT exam pattern and marking scheme</a>.</p>

    <h2 id="topics">Topics these tests cover</h2>
    <p>The {all_q} questions come from {n_topics} topics. The number after each topic is how many of the {all_q} questions are on it. Open a topic to practise it on its own, with no timer.</p>
{chr(10).join('    ' + t for t in topic_blocks)}
    <p class="small muted">This is the mix in our papers, not an official weightage. BITS publishes none: see <a href="bitsat-chapter-wise-weightage.html">BITSAT chapter-wise weightage</a> and the <a href="bitsat-syllabus.html">BITSAT syllabus</a>.</p>

    <h2 id="samples">{five.capitalize()} sample questions</h2>
    <p>One from each test, exactly as it appears there. Answers and worked solutions are not shown here; you get them in your analysis after you submit.</p>
    <div id="sampleBox">
{chr(10).join('    ' + s for s in samples)}
    </div>

    <div class="cta-band">
      <div><h3>Take {e(sub['short'])} test 1</h3><p>{per_test} questions and a {minutes}-minute timer. Free, with no login.</p></div>
      <a class="btn btn-primary btn-lg" href="{start(1)}">Start now</a>
    </div>

    <h2 id="how">How to use a section test</h2>
    <p class="small muted">This part is advice from the site, not from BITS.</p>
    <ol>
      <li><b>Sit it in one go.</b> Keep the timer running, with pen and rough paper, the way you would in the exam.</li>
      <li><b>Leave what you cannot narrow down.</b> A wrong answer costs a mark, so a blind guess loses marks over a full paper.</li>
      <li><b>Read the analysis before the solutions.</b> Look first at the questions that took the longest. They show where the time went.</li>
      <li><b>Try your wrong questions again the next day.</b> They are saved in your <a href="notebook.html">mistake notebook</a> and leave it only when you get them right.</li>
      <li><b>Move to a full paper when you have three hours.</b> A section test fits into a school day. Only a <a href="index.html#mocks">full-length BITSAT mock test</a> trains three hours of concentration and the bonus round.</li>
    </ol>

    <h2 id="after">What you get after you submit</h2>
    <ul>
      <li>Your score out of {marks}, and the marks lost in each topic.</li>
      <li>The time you spent on every question.</li>
      <li>A worked solution for all {per_test} questions.</li>
      <li>A mistake notebook that saves each wrong answer so you can try it again later.</li>
    </ul>
    <p>No rank or percentile is shown, because an honest one needs thousands of students on the same paper. To use the result well, read <a href="how-to-analyse-a-mock-test.html">how to analyse a BITSAT mock test</a>.</p>

    <h2 id="faq">Questions students ask</h2>
    {faq_html}

    <p>Other section tests: {others}.</p>
    <p>Full-length papers: {fulls}.</p>
  </article>
</main>

{M.FOOTER}<script src="assets/vendor/katex/katex.min.js" defer></script>
<script src="assets/vendor/katex/auto-render.min.js" defer></script>
<script src="{M.CORE_TAG}" defer></script>
<script>
window.addEventListener('DOMContentLoaded', function () {{
  if (window.renderMathInElement) {{
    window.renderMathInElement(document.getElementById('sampleBox'), {{
      delimiters: [{{ left: '\\\\(', right: '\\\\)', display: false }}, {{ left: '\\\\[', right: '\\\\]', display: true }}],
      throwOnError: false
    }});
  }}
}});
</script>
</body>
</html>
'''
    open(os.path.join(ROOT, sub['slug']), 'w', encoding='utf-8').write(out)
    print('built', sub['slug'], len(out), '| title', len(title), '| desc', len(desc), '| topics', n_topics)


if __name__ == '__main__':
    ids = sorted(d for d in os.listdir(M.CONTENT) if re.fullmatch(r'mock-\d+', d))
    mocks = [M.load(i) for i in ids]
    total_main = sum(s['count'] for s in mocks[0]['sections'])
    assert total_main == 130
    for sub in SUBJECTS:
        build(sub, mocks, total_main)
