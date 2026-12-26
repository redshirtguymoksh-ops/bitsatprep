#!/usr/bin/env python3
"""Builds one plain, crawlable page per mock test: public/bitsat-mock-test-N.html.

Why: test.html needs JavaScript and is marked noindex, so search engines and AI
assistants could see only the home page. These pages describe each paper in
plain HTML (sections, topics, difficulty mix, ten sample questions without
answers) and link to the real test.

Everything on a page is read from content/mock-N/, so it cannot disagree with
the paper. Sample questions are shown WITHOUT answers or solutions, so the test
is not spoiled.

Run after tools/build_mocks.py:   python3 tools/build_mock_pages.py
"""
import html, json, os, re, sys
from collections import Counter, OrderedDict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_mocks import parse_file  # the same parser the test itself uses

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.join(BASE, 'public')
CONTENT = os.path.join(BASE, 'content')
SITE = 'https://bitsatprep.com/'
BROCHURE = 'https://admissions.bits-pilani.ac.in/FD/downloads/BITSAT-2026_Brochure.pdf'
OFFICIAL = 'https://admissions.bits-pilani.ac.in/'
PUBLISHED_ISO = '2026-12-17'
TODAY_ISO, TODAY = '2026-12-26', '26 December 2026'
SAMPLES_PER_SECTION = 2
SECTION_MIN = {'physics': 42, 'chemistry': 42, 'english': 14, 'reasoning': 28, 'maths': 56}  # 180 x share of 130

tpl = open(os.path.join(ROOT, 'bitsat-syllabus.html'), encoding='utf-8').read()
HEADER = re.search(r'<header class="site-header".*?</header>', tpl, re.S).group(0).replace(' aria-current="page"', '').replace(' data-here', '')
FOOTER = tpl[tpl.index('<footer class="site-footer">'):tpl.index('<script src="assets/js/core.js')]
THEME = re.search(r'<script>\(function\(\)\{var t;.*?</script>', tpl).group(0)
CSS_TAG = re.search(r'assets/css/site\.css\?v=[0-9a-z]+', tpl).group(0)
CORE_TAG = re.search(r'assets/js/core\.js\?v=[0-9a-z]+', tpl).group(0)
e = html.escape


def strip(s):
    return html.unescape(re.sub(r'<[^>]+>', '', s))


def table(head, rows, num=()):
    th = ''.join('<th%s>%s</th>' % (' class="num"' if i in num else '', h) for i, h in enumerate(head))
    body = ''.join('<tr>' + ''.join('<td%s>%s</td>' % (' class="num"' if i in num else '', c) for i, c in enumerate(r)) + '</tr>' for r in rows)
    return '<div class="table-scroll"><table class="data"><thead><tr>%s</tr></thead><tbody>%s</tbody></table></div>' % (th, body)


def load(mock_id):
    d = os.path.join(CONTENT, mock_id)
    cfg = json.load(open(os.path.join(d, 'mock.json'), encoding='utf-8'))
    for sec in cfg['sections']:
        qs = parse_file(os.path.join(d, sec['file']))
        sec['main'] = [q for q in qs if not q['id'].startswith(sec.get('bonusPrefix', '\0'))]
        sec['bonus'] = [q for q in qs if q['id'].startswith(sec.get('bonusPrefix', '\0'))]
        assert len(sec['main']) == sec['count'], (mock_id, sec['id'], len(sec['main']))
    return cfg


def pick_samples(sec):
    """One easy and one medium question, no passage, spread through the section."""
    pool = [q for q in sec['main'] if not q.get('CONTEXT')]
    out = []
    for level in ('easy', 'medium'):
        c = [q for q in pool if q['LEVEL'] == level and q not in out]
        if c:
            out.append(c[len(c) // 2])
    return out[:SAMPLES_PER_SECTION]


def sample_html(sec, q, n):
    opts = ''.join('<li><b>%s.</b> %s</li>' % (L, e(q[L])) for L in 'ABCD')
    return ('<div class="card" style="margin:14px 0"><p class="small muted" style="margin:0 0 6px">Sample %d · %s · %s · %s (question %s)</p>'
            '<p style="margin:0 0 10px">%s</p><ul style="list-style:none;padding:0;margin:0;display:grid;gap:6px">%s</ul></div>'
            % (n, e(sec['name']), e(q['TOPIC']), e(q['LEVEL']), e(q['id']), e(q['Q']), opts))


def build(n, total):
    mock_id = 'mock-%d' % n
    cfg = load(mock_id)
    slug = 'bitsat-mock-test-%d.html' % n
    url = SITE + slug
    start = 'test.html?mock=' + mock_id
    name = cfg['title']
    nq = sum(s['count'] for s in cfg['sections'])
    nb = sum(len(s['bonus']) for s in cfg['sections'])
    assert nq == 130 and cfg['durationMin'] == 180, (nq, cfg['durationMin'])
    levels = Counter(q['LEVEL'] for s in cfg['sections'] for q in s['main'])

    title = 'Free %s for 2027: Full 130-Question Paper' % name
    desc = ('%s is a free full-length paper: %d questions in 3 hours, +3/−1 marking and %d bonus questions. '
            'See the topics and ten sample questions, then start. No login.' % (name, nq, nb))

    sec_rows, topic_blocks, samples, k = [], [], [], 0
    for s in cfg['sections']:
        topics = list(OrderedDict.fromkeys(q['TOPIC'] for q in s['main']))
        lv = Counter(q['LEVEL'] for q in s['main'])
        sec_rows.append([e(s['name']), s['count'], s['count'] * 3, len(topics),
                         '%d / %d / %d' % (lv['easy'], lv['medium'], lv['hard'])])
        topic_blocks.append('<h3>%s: %d questions from %d topics</h3><p>%s.</p>'
                            % (e(s['name']), s['count'], len(topics), e(', '.join(topics))))
        for q in pick_samples(s):
            k += 1
            samples.append(sample_html(s, q, k))
    sec_rows.append(['<b>Total</b>', '<b>%d</b>' % nq, '<b>%d</b>' % (nq * 3), '',
                     '<b>%d / %d / %d</b>' % (levels['easy'], levels['medium'], levels['hard'])])

    modes = [('physics', 'Physics', 30), ('chemistry', 'Chemistry', 30), ('part3', 'English + Logical Reasoning', 30), ('maths', 'Maths', 40)]
    mins = {'physics': 42, 'chemistry': 42, 'part3': 42, 'maths': 56}
    sectionals = ''.join('<a class="btn btn-ghost btn-sm" href="%s&amp;mode=%s">%s · %d Q · %d min</a> ' % (start, m, lab, c, mins[m]) for m, lab, c in modes)
    pdf_line = ('\n    <p>Prefer paper? This paper is also a printable file: <a href="bitsat-mock-test-pdf.html">BITSAT mock test PDF with answer key and solutions</a>.</p>' if n == 1 else '')
    others = ' · '.join('<a href="bitsat-mock-test-%d.html">BITSAT Mock Test %d</a>' % (i, i) for i in range(1, total + 1) if i != n)

    faq = [
        ('Is %s free?' % name,
         'Yes. The full paper, the analysis, the worked solutions and the mistake notebook are free. There is no login, no phone number and no paid plan.'),
        ('What is in %s?' % name,
         '%d questions in 180 minutes: %s. Each correct answer is +3 and each wrong answer is −1, so the paper is out of %d. If you answer all %d with time left you can open %d bonus questions.'
         % (nq, ', '.join('%s %d' % (s['name'], s['count']) for s in cfg['sections']), nq * 3, nq, nb)),
        ('How hard is %s?' % name,
         'Of the %d questions, %d are marked easy, %d medium and %d hard by the site. These labels are our own judgement, not BITS data. The questions are at NCERT class 11 and 12 level, and the real difficulty of BITSAT is the pace: about 83 seconds a question.'
         % (nq, levels['easy'], levels['medium'], levels['hard'])),
        ('Are these real BITSAT questions?',
         'No. BITS Pilani does not publish its papers, so no site has real ones. Every question here is original, written for this site on the BITSAT syllabus. See <a href="bitsat-previous-year-papers.html">BITSAT previous year papers</a> for what exists.'),
        ('Can I take only one section?',
         'Yes. Each section of this paper also runs as a shorter timed test: Physics, Chemistry, English with Logical Reasoning, or Mathematics.'),
        ('Where are the answers and solutions?',
         'They appear after you submit, in your analysis, with a worked solution for every question. The sample questions on this page are shown without answers so the test stays a fair measure.'),
    ]
    faq_html = '<div class="faq">' + ''.join(
        '<details%s><summary>%s</summary><div class="answer"><p>%s</p></div></details>' % (' open' if i == 0 else '', e(q), a)
        for i, (q, a) in enumerate(faq)) + '</div>'

    org = {'@type': 'Organization', '@id': SITE + '#org', 'name': 'BitsatPrep', 'url': SITE}
    ld = [
        {'@context': 'https://schema.org', '@type': ['WebPage', 'LearningResource'], '@id': url + '#page', 'url': url,
         'name': strip(title), 'description': desc, 'inLanguage': 'en-IN', 'isAccessibleForFree': True,
         'learningResourceType': 'Practice test', 'educationalLevel': 'Class 12 / engineering entrance',
         'about': {'@type': 'Thing', 'name': 'BITSAT (BITS Admission Test)'}, 'timeRequired': 'PT3H',
         'datePublished': PUBLISHED_ISO, 'dateModified': TODAY_ISO, 'isPartOf': {'@id': SITE + '#website'},
         'author': org, 'publisher': org, 'citation': [BROCHURE],
         'potentialAction': {'@type': 'StartAction', 'target': SITE + start, 'name': 'Start ' + name}},
        {'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [
            {'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': strip(a)}} for q, a in faq]},
        {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': SITE},
            {'@type': 'ListItem', 'position': 2, 'name': 'Free BITSAT mock tests', 'item': SITE + '#mocks'},
            {'@type': 'ListItem', 'position': 3, 'name': name, 'item': url}]},
    ]
    ld_html = '\n'.join('<script type="application/ld+json">\n%s\n</script>' % json.dumps(x, ensure_ascii=False, indent=1) for x in ld)

    out = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
{THEME}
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
<link rel="stylesheet" href="{CSS_TAG}">
<link rel="stylesheet" href="assets/vendor/katex/katex.min.css">
{ld_html}
</head>
<body>

{HEADER}

<main class="article">
  <article class="wrap narrow">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="index.html">Home</a> › <a href="index.html#mocks">Free BITSAT mock tests</a> › {e(name)}</nav>
    <h1>{e(name)}: a free full-length paper on the BITSAT pattern</h1>
    <p class="byline">By <a href="about.html">BitsatPrep</a>, run by a BITS Pilani alumnus · Updated <time datetime="{TODAY_ISO}">{TODAY}</time></p>

    <p class="lead">{e(name)} is a free BITSAT mock test with {nq} questions in 3 hours, +3/−1 marking and {nb} bonus questions. You need no login. When you submit, you get your score, the time you spent on every question, a worked solution for each one and a notebook of your mistakes.</p>

    <div class="hero-cta">
      <a class="btn btn-primary btn-lg" href="{start}">Start {e(name)} — free</a>
      <a class="btn btn-ghost btn-lg" href="#samples">See sample questions</a>
    </div>

    <h2 id="paper">The paper at a glance</h2>
    {table(['Section', 'Questions', 'Marks', 'Topics covered', 'Easy / medium / hard'], sec_rows, num=(1, 2, 3, 4))}
    <p class="small muted">The section sizes and the marking are from the <a href="{BROCHURE}" rel="noopener">BITSAT-2026 brochure</a>, the latest one BITS Pilani has published (checked on {TODAY}). The easy, medium and hard labels are this site's own. Full detail: <a href="bitsat-exam-pattern.html">BITSAT exam pattern and marking scheme</a>.</p>

    <h2 id="topics">Topics in this paper</h2>
{chr(10).join('    ' + t for t in topic_blocks)}
    <p>The syllabus these come from is on the <a href="bitsat-syllabus.html">BITSAT syllabus</a> page.</p>

    <h2 id="samples">Ten sample questions from {e(name)}</h2>
    <p>Two from each section, exactly as they appear in the test. Answers and worked solutions are not shown here; you get them in your analysis after you submit.</p>
    <div id="sampleBox">
{chr(10).join('    ' + s for s in samples)}
    </div>

    <div class="cta-band">
      <div><h3>Take the full paper</h3><p>{nq} questions, a 3-hour timer and the bonus round. Free, with no login.</p></div>
      <a class="btn btn-primary btn-lg" href="{start}">Start {e(name)}</a>
    </div>

    <h2 id="sections">Short on time? Take one section</h2>
    <p>Each section of this paper also runs as its own timed test, with time in proportion to the full paper.</p>
    <p class="sectionals">{sectionals}</p>
    <p>All the section tests for one subject are on their own pages: <a href="bitsat-physics-mock-test.html">BITSAT Physics mock test</a> · <a href="bitsat-chemistry-mock-test.html">BITSAT Chemistry mock test</a> · <a href="bitsat-english-and-logical-reasoning-mock-test.html">BITSAT English and Logical Reasoning mock test</a> · <a href="bitsat-maths-mock-test.html">BITSAT Maths mock test</a>.</p>{pdf_line}

    <h2 id="after">What you get after you submit</h2>
    <ul>
      <li>Your score out of {nq * 3}, and the marks lost in each section and topic.</li>
      <li>The time you spent on every question.</li>
      <li>A worked solution for all {nq + nb} questions.</li>
      <li>A mistake notebook that saves each wrong answer so you can try it again later.</li>
    </ul>
    <p>No rank or percentile is shown, because an honest one needs thousands of students on the same paper. To use the result well, read <a href="how-to-analyse-a-mock-test.html">how to analyse a BITSAT mock test</a>, and compare your score with last year's <a href="bitsat-cutoff.html">BITSAT cutoffs</a>.</p>

    <h2 id="faq">Questions students ask</h2>
    {faq_html}

    <p>Other free papers: {others}. All of them are listed on the <a href="index.html#mocks">free BITSAT mock test</a> page.</p>
  </article>
</main>

{FOOTER}<script src="assets/vendor/katex/katex.min.js" defer></script>
<script src="assets/vendor/katex/auto-render.min.js" defer></script>
<script src="{CORE_TAG}" defer></script>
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
    open(os.path.join(ROOT, slug), 'w', encoding='utf-8').write(out)
    print('built', slug, len(out), 'samples', k)


if __name__ == '__main__':
    mocks = sorted(d for d in os.listdir(CONTENT) if re.fullmatch(r'mock-\d+', d))
    for i in range(1, len(mocks) + 1):
        build(i, len(mocks))
