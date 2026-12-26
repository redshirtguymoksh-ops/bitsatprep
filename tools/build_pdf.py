#!/usr/bin/env python3
"""Builds the printable PDF of BITSAT Mock Test 1 and its landing page (added 26 Dec 2026):

  public/downloads/bitsat-mock-test-1-with-solutions.pdf
  public/bitsat-mock-test-pdf.html

Why: "bitsat mock test pdf" is the second suggestion Google offers for
"bitsat mock test" (India, 26 Dec 2026), with "pdf with answers" close behind.

The PDF is made from content/mock-1/, the same files the online test uses, so
the two cannot disagree. It is printed by headless Google Chrome from a
temporary HTML file (written to the folder given as the first argument).

Run:  python3 tools/build_pdf.py /path/to/a/temp/folder
"""
import json, os, re, subprocess, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_mock_pages as M

e = M.e
SITE, BROCHURE, ROOT = M.SITE, M.BROCHURE, M.ROOT
TODAY_ISO, TODAY = '2026-12-26', '26 December 2026'
MOCK = 'mock-1'
PDF_REL = 'downloads/bitsat-mock-test-1-with-solutions.pdf'
PDF_PATH = os.path.join(ROOT, PDF_REL)
CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
KATEX = 'file://' + os.path.join(ROOT, 'assets/vendor/katex')
HEADER = M.HEADER.replace(' aria-current="page"', '').replace(' data-here', '')
PARTS = [('Part I', ['physics']), ('Part II', ['chemistry']), ('Part III', ['english', 'reasoning']), ('Part IV', ['maths'])]


def numbered(cfg):
    """[(label, section, question)] for the 130 questions, then the bonus questions as B1.."""
    main, bonus = [], []
    for s in cfg['sections']:
        main += [(s, q) for q in s['main']]
        bonus += [(s, q) for q in s['bonus']]
    return ([(str(i), s, q) for i, (s, q) in enumerate(main, 1)],
            [('B%d' % i, s, q) for i, (s, q) in enumerate(bonus, 1)])


def q_html(label, q):
    opts = ''.join('<li><b>(%s)</b> %s</li>' % (L, e(q[L])) for L in 'ABCD')
    return '<div class="q"><p><b class="n">%s.</b> %s</p><ol class="o">%s</ol></div>' % (label, e(q['Q']), opts)


def questions_html(items):
    out, seen = [], None
    for k, (label, s, q) in enumerate(items):
        ctx = q.get('CONTEXT')
        if ctx and ctx != seen:
            last = label
            for l2, _, q2 in items[k:]:
                if q2.get('CONTEXT') != ctx:
                    break
                last = l2
            out.append('<div class="passage"><p><b>Read the passage and answer questions %s to %s.</b></p><p>%s</p></div>' % (label, last, e(ctx)))
        seen = ctx
        out.append(q_html(label, q))
    return '\n'.join(out)


def print_html(cfg):
    main, bonus = numbered(cfg)
    by_sec = {}
    for label, s, q in main:
        by_sec.setdefault(s['id'], []).append((label, s, q))
    parts = []
    for part, secs in PARTS:
        for sid in secs:
            it = by_sec[sid]
            parts.append('<h2>%s: %s <span>questions %s to %s</span></h2>\n<div class="cols">%s</div>'
                         % (part, e(it[0][1]['name']), it[0][0], it[-1][0], questions_html(it)))
    nq, nb = len(main), len(bonus)
    bubbles = ''.join('<div class="b"><b>%s</b> <i>A</i><i>B</i><i>C</i><i>D</i></div>' % l for l, _, _ in main + bonus)
    key = ''.join('<div class="k"><b>%s</b> %s</div>' % (l, q['ANS']) for l, _, q in main + bonus)
    sols = ''.join('<div class="s"><p><b class="n">%s.</b> <b>Answer: (%s)</b> %s</p></div>' % (l, q['ANS'], e(q['SOL'])) for l, _, q in main + bonus)
    name = cfg['title']
    return f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>{e(name)} with answer key and solutions | BitsatPrep.com</title>
<link rel="stylesheet" href="{KATEX}/katex.min.css">
<style>
@page {{ size: A4; margin: 15mm 13mm 17mm; @bottom-center {{ content: "{e(name)}  ·  free at BitsatPrep.com  ·  page " counter(page) " of " counter(pages); font: 8pt Helvetica, Arial, sans-serif; color: #555; }} }}
@page :first {{ @bottom-center {{ content: ""; }} }}
* {{ box-sizing: border-box; }}
body {{ font: 9.6pt/1.42 Helvetica, Arial, sans-serif; color: #111; margin: 0; }}
h1 {{ font-size: 30pt; line-height: 1.1; margin: 0 0 6pt; }}
h2 {{ font-size: 13pt; margin: 0 0 8pt; padding-bottom: 4pt; border-bottom: 1.2pt solid #111; break-before: page; break-after: avoid; }}
h2 span {{ font-weight: 400; font-size: 9.5pt; color: #444; margin-left: 6pt; }}
h3 {{ font-size: 11pt; margin: 14pt 0 4pt; }}
p {{ margin: 0 0 5pt; }}
.cover {{ padding-top: 44mm; }}
.cover .brand {{ font-size: 13pt; font-weight: 700; letter-spacing: .04em; margin-bottom: 26mm; }}
.cover .sub {{ font-size: 13pt; color: #333; margin-bottom: 12mm; }}
.facts {{ display: grid; grid-template-columns: repeat(4, 1fr); gap: 6pt; margin: 0 0 10mm; }}
.facts div {{ border: 1pt solid #111; border-radius: 6pt; padding: 8pt; }}
.facts b {{ display: block; font-size: 15pt; }}
.box {{ border: 1pt solid #999; border-radius: 6pt; padding: 9pt 11pt; margin: 0 0 8pt; }}
.box ol, .box ul {{ margin: 4pt 0 0; padding-left: 15pt; }}
.box li {{ margin-bottom: 3pt; }}
.legal {{ font-size: 8pt; color: #444; margin-top: 8mm; }}
.cols {{ columns: 2; column-gap: 9mm; column-rule: .5pt solid #bbb; }}
.q, .s, .passage {{ break-inside: avoid; margin: 0 0 9pt; }}
.s {{ margin-bottom: 7pt; font-size: 8.8pt; }}
.passage {{ border-left: 2pt solid #999; padding-left: 7pt; }}
.n {{ display: inline-block; min-width: 15pt; }}
.o {{ list-style: none; margin: 2pt 0 0 15pt; padding: 0; }}
.o li {{ margin-bottom: 1.5pt; }}
.grid {{ columns: 5; column-gap: 5mm; font-size: 9pt; }}
.b {{ break-inside: avoid; padding: 2.1pt 0; white-space: nowrap; }}
.b b {{ display: inline-block; width: 19pt; text-align: right; margin-right: 3pt; }}
.b i {{ display: inline-block; width: 11.5pt; height: 11.5pt; line-height: 10.5pt; border: .7pt solid #333; border-radius: 50%; text-align: center; font-style: normal; font-size: 6.5pt; color: #555; margin-right: 2.5pt; }}
.keys {{ columns: 8; column-gap: 4mm; font-size: 9.5pt; }}
.k {{ break-inside: avoid; padding: 1.6pt 0; }}
.k b {{ display: inline-block; width: 22pt; text-align: right; margin-right: 5pt; font-weight: 400; color: #444; }}
.score td {{ border: .7pt solid #333; padding: 6pt 9pt; }}
.score {{ border-collapse: collapse; margin: 6pt 0 0; }}
.katex {{ font-size: 1.1em; }}
.o .katex {{ font-size: 1.2em; }}
.o li {{ line-height: 1.6; }}
</style></head><body>

<section class="cover">
  <div class="brand">BitsatPrep.com</div>
  <h1>{e(name)}</h1>
  <p class="sub">Printable full-length practice paper, with an answer sheet, the answer key and a worked solution for every question</p>
  <div class="facts"><div><b>{nq}</b>questions</div><div><b>3 hours</b>one sitting</div><div><b>+3 / −1</b>right / wrong</div><div><b>+{nb}</b>bonus questions</div></div>
  <div class="box"><b>How to take this paper</b>
    <ol>
      <li>Set a timer for 3 hours and sit the paper in one go, with a pen and rough paper. Calculators are not allowed in BITSAT.</li>
      <li>There is no time limit for each part. Move between the parts as you like.</li>
      <li>Mark your answers on the answer sheet after the questions. Each right answer is +3, each wrong answer is −1, and a question left blank is 0.</li>
      <li>Bonus questions: only if you have answered all {nq} questions and still have time, attempt the {nb} bonus questions. As in BITSAT, once you start them you may not go back and change your first {nq} answers.</li>
      <li>Check your answers with the key, then read the solution to every question you got wrong or left blank.</li>
    </ol>
  </div>
  <div class="box"><b>Want the timer, your time on every question and a list of weak topics?</b><br>The same paper runs free online, with no login, at <b>bitsatprep.com/bitsat-mock-test-1.html</b>. Four more free papers are at <b>bitsatprep.com</b>.</div>
  <p class="legal">BitsatPrep is an independent practice site run by a BITS Pilani alumnus. It is not affiliated with, endorsed by or connected to BITS Pilani. The questions in this paper are original and are not past BITSAT questions; BITS Pilani does not publish its papers. The pattern (130 questions, 3 hours, +3/−1, 12 bonus questions) follows the BITSAT-2026 brochure, the latest one published when this file was made on {TODAY}. You may share this file freely as it is. Please do not sell it or remove this notice.</p>
</section>

{chr(10).join(parts)}

<h2>Bonus questions <span>B1 to B{nb}: only after you have answered all {nq}</span></h2>
<div class="cols">{questions_html(bonus)}</div>

<h2>Answer sheet</h2>
<p>Fill one circle for each question you attempt. Leave the row empty if you skip a question.</p>
<div class="grid">{bubbles}</div>
<h3>Your score</h3>
<table class="score"><tr><td>Right answers: ______ × 3</td><td>Wrong answers: ______ × 1</td><td>Score = right × 3 − wrong = ______ out of {nq * 3}</td></tr></table>
<p style="margin-top:6pt">Bonus questions are marked the same way and can add up to {nb * 3} more marks.</p>

<h2>Answer key</h2>
<div class="keys">{key}</div>

<h2>Solutions</h2>
<div class="cols">{sols}</div>

<script src="{KATEX}/katex.min.js"></script>
<script src="{KATEX}/auto-render.min.js"></script>
<script>renderMathInElement(document.body, {{ delimiters: [{{ left: '\\\\(', right: '\\\\)', display: false }}, {{ left: '\\\\[', right: '\\\\]', display: true }}], throwOnError: false }});</script>
</body></html>
'''


def make_pdf(tmp):
    cfg = M.load(MOCK)
    src = os.path.join(tmp, 'print.html')
    open(src, 'w', encoding='utf-8').write(print_html(cfg))
    os.makedirs(os.path.dirname(PDF_PATH), exist_ok=True)
    subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--no-first-run', '--user-data-dir=' + os.path.join(tmp, 'chrome-profile'),
                    '--no-pdf-header-footer', '--virtual-time-budget=20000', '--allow-file-access-from-files',
                    '--print-to-pdf=' + PDF_PATH, 'file://' + src], check=True, capture_output=True, timeout=180)
    raw = open(PDF_PATH, 'rb').read()
    pages = len(re.findall(rb'/Type\s*/Page\b(?!s)', raw))
    return cfg, pages, len(raw)


def landing(cfg, pages, size):
    slug = 'bitsat-mock-test-pdf.html'
    url = SITE + slug
    name = cfg['title']
    nq = sum(s['count'] for s in cfg['sections'])
    nb = sum(len(s['bonus']) for s in cfg['sections'])
    mb = '%.1f MB' % (size / 1e6)
    pdf = PDF_REL
    online = 'bitsat-mock-test-1.html'
    title = 'BITSAT Mock Test PDF: Free Paper with Answers & Solutions'
    desc = ('Free BITSAT mock test PDF: %d questions and %d bonus questions on the BITSAT pattern, with an answer sheet, '
            'answer key and worked solutions. %d pages, no login.' % (nq, nb, pages))
    rows = []
    n = 1
    for part, secs in PARTS:
        for sid in secs:
            sec = [x for x in cfg['sections'] if x['id'] == sid][0]
            rows.append(['%s: %s' % (part, e(sec['name'])), 'Questions %d to %d' % (n, n + sec['count'] - 1), sec['count'] * 3])
            n += sec['count']
    rows.append(['Bonus questions', 'B1 to B%d' % nb, nb * 3])
    rows.append(['Answer sheet', 'One row of circles for each question, and a box for your score', ''])
    rows.append(['Answer key', 'All %d answers on one page' % (nq + nb), ''])
    rows.append(['Solutions', 'A worked solution for all %d questions' % (nq + nb), ''])
    compare = [
        ['Timer', 'Your own clock', 'Built in, 3 hours'],
        ['Marking', 'By hand, from the answer key', 'Instant'],
        ['Time spent on each question', 'Not recorded', 'Recorded and shown as a chart'],
        ['Marks lost by topic', 'Count them yourself', 'Worked out for you'],
        ['Wrong questions to retry later', 'Mark them with a pen', 'Saved in a mistake notebook'],
        ['Bonus-question rule', 'You enforce it yourself', 'Enforced by the test screen'],
        ['What you need', 'A printer and %d sheets of paper' % pages, 'A phone or a laptop'],
    ]
    faq = [
        ('Is the BITSAT mock test PDF free?',
         'Yes. The PDF opens directly, with no login, no email address and no payment. It has %d pages and is about %s.' % (pages, mb)),
        ('Does the PDF have answers and solutions?',
         'Yes. After the questions there is an answer sheet to fill in, the answer key for all %d questions, and a worked solution for each one.' % (nq + nb)),
        ('Is this a real or previous year BITSAT paper?',
         'No. Every question is original, written for this site on the BITSAT syllabus and pattern. BITS Pilani does not publish its papers. See <a href="bitsat-previous-year-papers.html">BITSAT previous year papers</a> for what exists.'),
        ('Is there an official BITSAT question paper PDF?',
         'No. BITS Pilani does not release BITSAT papers. The BITSAT-2026 brochure says questions are picked at random from a large question bank and different candidates get different question sets. Any BITSAT question paper PDF online is a memory-based reconstruction or, like this one, an original practice paper.'),
        ('Should I take the mock test on paper or online?',
         'BITSAT itself is a computer-based test, so most of your practice should be on a screen. A printed paper is useful for a first attempt, when you have no laptop or data, or to rest your eyes. The online version of the same paper adds the timer, your time on every question and a list of weak topics.'),
        ('Can I share this PDF with friends or in a study group?',
         'Yes. Share the file as it is. Please do not sell it or remove the notice on its first page.'),
        ('Are the other mock tests available as PDF?',
         'Not yet. Only BITSAT Mock Test 1 is a PDF. Mock tests 2 to 5 are free online, with no login.'),
    ]
    faq_html = '<div class="faq">' + ''.join(
        '<details%s><summary>%s</summary><div class="answer"><p>%s</p></div></details>' % (' open' if i == 0 else '', e(q), a)
        for i, (q, a) in enumerate(faq)) + '</div>'
    org = {'@type': 'Organization', '@id': SITE + '#org', 'name': 'BitsatPrep', 'url': SITE}
    ld = [
        {'@context': 'https://schema.org', '@type': ['WebPage', 'LearningResource'], '@id': url + '#page', 'url': url,
         'name': title, 'description': desc, 'inLanguage': 'en-IN', 'isAccessibleForFree': True,
         'learningResourceType': 'Practice test', 'educationalLevel': 'Class 12 / engineering entrance',
         'about': {'@type': 'Thing', 'name': 'BITSAT (BITS Admission Test)'}, 'timeRequired': 'PT3H',
         'datePublished': TODAY_ISO, 'dateModified': TODAY_ISO, 'isPartOf': {'@id': SITE + '#website'},
         'author': org, 'publisher': org, 'citation': [BROCHURE],
         'encoding': {'@type': 'MediaObject', 'contentUrl': SITE + pdf, 'encodingFormat': 'application/pdf', 'name': name + ' with answer key and solutions (PDF)'}},
        {'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [
            {'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': M.strip(a)}} for q, a in faq]},
        {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': SITE},
            {'@type': 'ListItem', 'position': 2, 'name': 'Free BITSAT mock tests', 'item': SITE + '#mocks'},
            {'@type': 'ListItem', 'position': 3, 'name': 'BITSAT mock test PDF', 'item': url}]},
    ]
    ld_html = '\n'.join('<script type="application/ld+json">\n%s\n</script>' % json.dumps(x, ensure_ascii=False, indent=1) for x in ld)
    out = f"""<!doctype html>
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
{ld_html}
</head>
<body>

{HEADER}

<main class="article">
  <article class="wrap narrow">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="index.html">Home</a> › <a href="index.html#mocks">Free BITSAT mock tests</a> › BITSAT mock test PDF</nav>
    <h1>BITSAT mock test PDF: a free full paper with answer key and solutions</h1>
    <p class="byline">By <a href="about.html">BitsatPrep</a>, run by a BITS Pilani alumnus · Updated <time datetime="{TODAY_ISO}">{TODAY}</time></p>

    <p class="lead">This is a free BITSAT mock test as a PDF you can print: <b>{nq} questions and {nb} bonus questions</b> on the BITSAT pattern, an answer sheet, the answer key and a worked solution for every question. It has {pages} pages and needs no login. It is the same paper as our online <a href="{online}">{e(name)}</a>.</p>

    <div class="hero-cta">
      <a class="btn btn-primary btn-lg" href="{pdf}" data-pdf>Open the PDF · {pages} pages · {mb}</a>
      <a class="btn btn-ghost btn-lg" href="{online}">Take it online instead</a>
    </div>

    <h2 id="inside">What is in the PDF</h2>
    {M.table(['Part', 'What it has', 'Marks'], rows, num=(2,))}
    <p class="small muted">The parts, the number of questions and the +3/−1 marking follow the <a href="{BROCHURE}" rel="noopener">BITSAT-2026 brochure</a>, the latest one BITS Pilani has published (checked on {TODAY}). The questions are original and are not past BITSAT questions. Full detail: <a href="bitsat-exam-pattern.html">BITSAT exam pattern and marking scheme</a>.</p>

    <h2 id="how">How to take a BITSAT mock test on paper</h2>
    <ol>
      <li><b>Print it, or keep it open on one screen</b> and write your answers on plain paper.</li>
      <li><b>Set a timer for 3 hours</b> and sit the paper in one go. BITSAT has no time limit for each part, so move between parts as you like. Calculators are not allowed in BITSAT.</li>
      <li><b>Mark the answer sheet as you go.</b> A right answer is +3, a wrong answer is −1 and a blank is 0.</li>
      <li><b>Bonus questions:</b> attempt the {nb} bonus questions only if you have answered all {nq} and still have time. As in BITSAT, once you start them you may not go back and change your first {nq} answers.</li>
      <li><b>Check with the answer key</b>, then read the solution to every question you got wrong or left blank.</li>
    </ol>

    <h2 id="score">How to work out your score</h2>
    <p>Score = (right answers × 3) − (wrong answers × 1). Blank questions add nothing and take nothing away.</p>
    <p><b>Example:</b> 80 right, 30 wrong and 20 blank gives 80 × 3 − 30 = <b>210 out of {nq * 3}</b>. To see what a score means, compare it with last year's official <a href="bitsat-cutoff.html">BITSAT cutoffs</a>. Our paper is not the real BITSAT, so read the comparison as a direction, not a prediction.</p>

    <h2 id="compare">On paper or online?</h2>
    <p>BITSAT itself is a computer-based test. The table shows what each way of taking this paper gives you.</p>
    {M.table(['', 'Printed PDF', 'Online (same paper)'], compare)}
    <p><b>Take it one way, not both.</b> The PDF and the online {e(name)} have the same questions. If you print this one, start online with <a href="bitsat-mock-test-2.html">BITSAT Mock Test 2</a>.</p>

    <div class="cta-band">
      <div><h3>{e(name)} as a PDF</h3><p>{nq} questions, {nb} bonus questions, answer key and solutions. Free, with no login.</p></div>
      <a class="btn btn-primary btn-lg" href="{pdf}" data-pdf>Open the PDF</a>
    </div>

    <h2 id="after">After the paper</h2>
    <p>The score matters less than what you do with your mistakes. For each wrong or blank question, write down why it went wrong: did not know it, slipped in the working, or ran out of time. Then revise that topic and try the question again a day later. The method is in <a href="how-to-analyse-a-mock-test.html">how to analyse a BITSAT mock test</a>.</p>
    <p class="small muted">This last part is advice from the site, not from BITS.</p>

    <h2 id="faq">Questions students ask</h2>
    {faq_html}

    <p>Free online papers: {' · '.join('<a href="bitsat-mock-test-%d.html">BITSAT Mock Test %d</a>' % (i, i) for i in range(1, 6))}.</p>
    <p>Section tests: <a href="bitsat-physics-mock-test.html">Physics</a> · <a href="bitsat-chemistry-mock-test.html">Chemistry</a> · <a href="bitsat-english-and-logical-reasoning-mock-test.html">English and Logical Reasoning</a> · <a href="bitsat-maths-mock-test.html">Maths</a>.</p>
  </article>
</main>

{M.FOOTER}<script src="{M.CORE_TAG}" defer></script>
<script>
document.addEventListener('click', function (ev) {{
  var a = ev.target.closest && ev.target.closest('a[data-pdf]');
  if (a && window.BMT && BMT.count) BMT.count('PDF opened: {MOCK}');
}});
</script>
</body>
</html>
"""
    open(os.path.join(ROOT, slug), 'w', encoding='utf-8').write(out)
    print('built', slug, len(out), '| title', len(title), '| desc', len(desc))


if __name__ == '__main__':
    tmp = sys.argv[1]
    cfg, pages, size = make_pdf(tmp)
    print('pdf', PDF_REL, pages, 'pages', size, 'bytes')
    landing(cfg, pages, size)
