#!/usr/bin/env python3
"""Builds the fact pages added on 16 Dec 2026 (eligibility, previous year papers,
BITSAT vs JEE Main, what is BITSAT) into public/.

Every fact comes from one of two official documents:
  - BITSAT-2027 brochure (BITS Pilani, 44 pages): pages 3-20 and the Annexure-I unit
    names read on 1 Jan 2027, and compared with the BITSAT-2026 brochure (39 pages)
  - JEE (Main) 2027 Information Bulletin (NTA)
The header and footer are copied from public/bitsat-syllabus.html so the pages
stay in step with the rest of the site. The FAQ on each page and its FAQPage
structured data are generated from the same list, so they can never disagree.

Run:  python3 tools/build_guides.py
"""
import html, json, os, re

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public')
SITE = 'https://bitsatprep.com/'
BROCHURE = 'https://admissions.bits-pilani.ac.in/FD/downloads/BITSAT-2027_Brochure.pdf'
BROCHURE_26 = 'https://admissions.bits-pilani.ac.in/FD/downloads/BITSAT-2026_Brochure.pdf'
SITE_CHECK = '16 December 2026'  # when the BITSAT section of the admissions site was last read
OFFICIAL = 'https://admissions.bits-pilani.ac.in/'
JEE_BULLETIN = 'https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf'
TODAY_ISO, TODAY = '2027-01-01', '1 January 2027'

tpl = open(os.path.join(ROOT, 'bitsat-syllabus.html'), encoding='utf-8').read()
HEADER = re.search(r'<header class="site-header".*?</header>', tpl, re.S).group(0).replace(' aria-current="page"', '')
FOOTER = tpl[tpl.index('<footer class="site-footer">'):]
THEME = re.search(r'<script>\(function\(\)\{var t;.*?</script>', tpl).group(0)
CSS_TAG = re.search(r'assets/css/site\.css\?v=[0-9a-z]+', tpl).group(0)


def table(head, rows, num=()):
    th = ''.join('<th%s>%s</th>' % (' class="num"' if i in num else '', h) for i, h in enumerate(head))
    body = ''.join('<tr>' + ''.join('<td%s>%s</td>' % (' class="num"' if i in num else '', c) for i, c in enumerate(r)) + '</tr>' for r in rows)
    return '<div class="table-scroll"><table class="data"><thead><tr>%s</tr></thead><tbody>%s</tbody></table></div>' % (th, body)


def strip(s):
    return html.unescape(re.sub(r'<[^>]+>', '', s))


def page(slug, title, desc, og_title, og_desc, h1, crumb, body, faq, cites, nxt, published=None):
    url = SITE + slug
    # mark this page in the Guides menu, if it is listed there
    header = HEADER.replace('<a href="%s">' % slug, '<a href="%s" aria-current="page">' % slug, 1)
    article = {
        '@context': 'https://schema.org', '@type': 'Article', 'headline': strip(title), 'description': desc,
        'datePublished': published or TODAY_ISO, 'dateModified': TODAY_ISO, 'inLanguage': 'en-IN',
        'author': {'@type': 'Organization', '@id': SITE + '#org', 'name': 'BitsatPrep', 'url': SITE + 'about.html'},
        'publisher': {'@type': 'Organization', '@id': SITE + '#org', 'name': 'BitsatPrep',
                      'logo': {'@type': 'ImageObject', 'url': SITE + 'assets/logo.png', 'width': 512, 'height': 512}},
        'mainEntityOfPage': url, 'citation': cites,
    }
    faqld = {'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [
        {'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': strip(a)}} for q, a in faq]}
    crumbs = {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
        {'@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': SITE},
        {'@type': 'ListItem', 'position': 2, 'name': crumb, 'item': url}]}
    faq_html = '<div class="faq">' + ''.join(
        '<details%s><summary>%s</summary><div class="answer"><p>%s</p></div></details>' % (' open' if i == 0 else '', html.escape(q), a)
        for i, (q, a) in enumerate(faq)) + '</div>'
    e = html.escape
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
<meta property="og:title" content="{e(og_title)}">
<meta property="og:description" content="{e(og_desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}assets/og.png">
<meta name="theme-color" content="#131a2b">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon-96.png" type="image/png" sizes="96x96">
<link rel="icon" href="/favicon-192.png" type="image/png" sizes="192x192">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="stylesheet" href="{CSS_TAG}">
<script type="application/ld+json">
{json.dumps(article, ensure_ascii=False, indent=1)}
</script>
<script type="application/ld+json">
{json.dumps(faqld, ensure_ascii=False, indent=1)}
</script>
<script type="application/ld+json">
{json.dumps(crumbs, ensure_ascii=False)}
</script>
</head>
<body>

{header}

<main class="article">
  <article class="wrap narrow">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="index.html">Home</a> › {e(crumb)}</nav>
    <h1>{h1}</h1>
    <p class="byline">By <a href="about.html">BitsatPrep</a>, run by a BITS Pilani alumnus · Updated <time datetime="{TODAY_ISO}">{TODAY}</time></p>
{body}
    <h2 id="faq">Questions students ask</h2>
    {faq_html}

    <p>Next: {nxt}.</p>
  </article>
</main>

{FOOTER}'''
    open(os.path.join(ROOT, slug), 'w', encoding='utf-8').write(out)
    print('built', slug, len(out))


STATUS = f'''<p class="note"><b>How current is this?</b> Checked on {TODAY} against the <a href="{BROCHURE}" rel="noopener">BITSAT-2027 brochure</a>, which BITS Pilani has now published. Everything below is from that brochure unless a line says otherwise. BITS marks its dates tentative, so confirm on <a href="{OFFICIAL}" rel="noopener">admissions.bits-pilani.ac.in</a> before you apply. Full calendar: <a href="bitsat-2027-dates.html">BITSAT 2027 dates and registration</a>.</p>'''


def cta(h, p):
    return f'''<div class="cta-band">
      <div><h3>{h}</h3><p>{p}</p></div>
      <a class="btn btn-primary btn-lg" href="test.html?mock=mock-1">Start the mock test</a>
    </div>'''


# ------------------------------------------------------------------ eligibility
page(
    'bitsat-eligibility.html',
    'BITSAT Eligibility 2027: 75% PCM Rule, Droppers & Attempts',
    'BITSAT eligibility from the official BITS brochure: 75% aggregate in PCM with 60% in each subject, who can apply in 2027, droppers, improvement exams and attempts.',
    'BITSAT Eligibility 2027: The 75% Rule, Explained with Examples',
    '75% aggregate in Physics, Chemistry and Maths, 60% in each, and the class 12 year rule. From the official brochure, with worked examples.',
    'BITSAT eligibility criteria: who can apply in 2027',
    'BITSAT eligibility',
    f'''    <p class="lead">To get admission through BITSAT you need <b>75% aggregate in Physics, Chemistry and Mathematics</b> in class 12, with <b>at least 60% in each</b> of the three. For BITSAT-2027 you must be taking class 12 in 2027 or have passed it in 2026. Your class 12 marks only decide whether you are eligible. The merit list is made from your BITSAT score alone.</p>
    {STATUS}

    <h2 id="summary">BITSAT eligibility at a glance</h2>
    {table(['Rule', 'What the BITSAT-2027 brochure says'], [
        ['Class 12', 'Passed class 12 (10+2) from a recognised Central or State board, or equivalent'],
        ['Subjects', 'At least five subjects: Physics, Chemistry, Mathematics or Biology, one language and one more subject'],
        ['Aggregate marks', '75% aggregate in Physics, Chemistry and Mathematics (or Biology)'],
        ['Marks in each subject', 'At least 60% in each of the three subjects'],
        ['Theory and practical', 'Both count when the percentages are worked out'],
        ['Year of class 12', 'Appearing in 2027, or passed in 2026. Passed in 2025 or earlier: not eligible'],
        ['Attempts', 'At most two in BITSAT-2027: Session 1 and Session 2. The higher score counts'],
        ['Age limit', 'The eligibility section does not mention one'],
        ['Merit list', 'Made from the BITSAT score only, for candidates who meet the class 12 rule'],
    ])}
    <p class="small muted">Source: BITSAT-2027 brochure, section 2 "Eligibility Criteria" and section 4 "Details of BITSAT-2027" (pages 5 to 7).</p>

    <h2 id="marks">The 75% and 60% rule, with examples</h2>
    <p>There are two checks, and you must pass both. The 75% is on Physics, Chemistry and Mathematics together. It is not your overall class 12 percentage, so English and your fifth subject do not enter this number.</p>
    <div class="example"><div class="tag">Worked example 1: eligible</div>
      <p>Physics 62, Chemistry 80, Mathematics 85, each out of 100 (theory plus practical).</p>
      <p>Aggregate = (62 + 80 + 85) ÷ 300 = <b>75.7%</b>. That clears 75%. The lowest subject is 62, which clears 60%. <b>Eligible.</b></p></div>
    <div class="example"><div class="tag">Worked example 2: not eligible</div>
      <p>Physics 58, Chemistry 90, Mathematics 92.</p>
      <p>Aggregate = 240 ÷ 300 = <b>80%</b>, well above 75%. But Physics is 58, below 60%. <b>Not eligible</b>, even with a high BITSAT score.</p></div>
    <div class="example"><div class="tag">Worked example 3: not eligible</div>
      <p>Physics 70, Chemistry 72, Mathematics 74.</p>
      <p>Every subject clears 60%. Aggregate = 216 ÷ 300 = <b>72%</b>, below 75%. <b>Not eligible.</b></p></div>
    <p>The examples assume each subject is marked out of 100. If your board uses a different total, work out the percentage on your board's totals.</p>

    <h2 id="year">Which class 12 year is allowed? (droppers)</h2>
    <p>The BITSAT-2027 brochure allows two groups: students appearing for class 12 in 2027, and students who passed class 12 in 2026. It says students who passed in 2025 or earlier are not eligible.</p>
    {table(['When you passed class 12', 'BITSAT-2027 (official)', 'Last year: BITSAT-2026'], [
        ['Appearing in the exam year', '<b>Eligible</b> (class 12 in 2027)', 'Eligible (class 12 in 2026)'],
        ['Passed one year before', '<b>Eligible</b> (passed in 2026)', 'Eligible (passed in 2025)'],
        ['Passed two or more years before', '<b>Not eligible</b> (2025 or earlier)', 'Not eligible (2024 or earlier)'],
    ])}
    <p>So one drop year is allowed. Two are not. The rule is the same as last year, moved forward by one year.</p>
    <p><b>Improvement exams.</b> A student who passed class 12 in 2026 may reappear for improvement in specific subjects or in all subjects, through the same board, as long as the results are available by the deadline for submitting marks (the eligibility section gives 12 June 2027). If you took class 12 more than once, only your latest performance is considered, and your "Pass" status must stay unchanged.</p>

    <h2 id="programme">Subjects needed for each programme</h2>
    {table(['Programme', 'Class 12 subjects', 'Marks rule'], [
        ['All B.E. programmes except Environmental and Sustainability Engg., and all M.Sc. programmes except Biological Sciences', 'Physics, Chemistry, Mathematics', '75% aggregate in PCM, 60% in each'],
        ['B.Pharm., B.E. Environmental and Sustainability Engg., M.Sc. Biological Sciences', 'Physics, Chemistry and Biology or Mathematics', '75% aggregate in PCB or PCM, 60% in each'],
    ])}
    <p>PCB students answer Biology in place of Mathematics in Part IV of the test. The brochure adds that students entering through PCB should have mathematics proficiency at class 10 level.</p>
    <p><b>Other boards.</b> Students from the Cambridge (CAIE) board must have done the required subjects at A Level. IB students must have done them at Higher Level.</p>

    <h2 id="not">Who cannot apply</h2>
    <ul>
      <li>Students who passed class 12 in 2025 or earlier.</li>
      <li>Students already enrolled in any programme at a BITS campus.</li>
      <li>Students who miss either marks check: 75% aggregate, or 60% in any one of the three subjects.</li>
    </ul>

    <h2 id="merit">Do class 12 marks affect your rank?</h2>
    <p>No. The brochure says admissions are made purely on merit, and the merit position is based on the BITSAT score. Class 12 marks are a gate you must pass, not part of the score.</p>
    <p>If two candidates have the same BITSAT score, the tie is broken in this order: higher Mathematics score (Biology for PCB candidates), then Physics, then Chemistry.</p>
    <p><b>Board toppers.</b> The 2026 brochure offered direct admission to first-rank students of State and Central boards. The main text of the BITSAT-2027 brochure (pages 3 to 20) has no such section, so do not count on it: check the official admissions site.</p>

    {cta('Eligible? Then the score is what matters', 'Free full-length BITSAT mock: 130 questions · 3 hours · +3/−1 · bonus round · full analysis. No login.')}
    <p>See what score each programme needed last year: <a href="bitsat-cutoff.html">official BITSAT cutoffs and good score →</a></p>
''',
    [
        ('Is 75% in class 12 compulsory for BITSAT?', 'Yes. The BITSAT-2027 brochure requires 75% aggregate in Physics, Chemistry and Mathematics (or Biology, for candidates with PCB) in class 12, and at least 60% in each of the three subjects. The 75% is on these three subjects, not on your overall percentage.'),
        ('Can droppers give BITSAT?', 'One-year droppers can. The BITSAT-2027 brochure says students appearing for class 12 in 2027, or who passed class 12 in 2026, are eligible. It says students who passed in 2025 or earlier are not eligible.'),
        ('Can a second-year dropper give BITSAT 2027?', 'No. The BITSAT-2027 brochure says students who passed the class 12 examination in 2025 or earlier are not eligible to appear. Only students appearing for class 12 in 2027, or who passed it in 2026, can take BITSAT-2027.'),
        ('Is there an age limit for BITSAT?', 'The eligibility section of the BITSAT-2027 brochure does not mention an age limit. The limit is on the year you passed class 12: 2027 or 2026 for BITSAT-2027.'),
        ('How many attempts are allowed in BITSAT?', 'In BITSAT-2027 a candidate can appear at most twice: once in Session 1 (20 to 22 April 2027) and once in Session 2 (27 to 29 May 2027). The higher of the two scores is used for admission. Because of the class 12 year rule, a student can take BITSAT in at most two years.'),
        ('Can PCB students give BITSAT?', 'Yes, for B.Pharm., B.E. Environmental and Sustainability Engineering and M.Sc. Biological Sciences. They need 75% aggregate in Physics, Chemistry and Biology with 60% in each, and they answer Biology in place of Mathematics in the test.'),
        ('Are class 12 marks added to the BITSAT score?', 'No. Class 12 marks only decide eligibility. The merit list is made from the BITSAT score alone.'),
        ('Can I get into BITS without BITSAT?', 'For the first-degree programmes at the Pilani, K K Birla Goa, Hyderabad and Amravati AI+ campuses, the BITSAT-2027 brochure says admission is based on the BITSAT-2027 score. The 2026 brochure offered direct admission to board toppers; the main text of the 2027 brochure does not mention it. International students have a separate route listed on the official site. BITS warns that no agent or third party can offer admission.'),
    ],
    [BROCHURE],
    '<a href="bitsat-2027-dates.html">BITSAT 2027 dates and registration</a> · <a href="bitsat-exam-pattern.html">exam pattern and marking</a> · <a href="what-is-bitsat.html">what is BITSAT</a>',
    published='2026-12-16',
)

# ------------------------------------------------------------------ previous year papers
page(
    'bitsat-previous-year-papers.html',
    'BITSAT Previous Year Papers & PYQs: Are Official Ones Real?',
    'There is no official BITSAT previous year paper: each candidate gets a different question set from a bank. What PYQ PDFs really are, and what to practise instead.',
    'BITSAT Previous Year Papers: What Exists and What to Use',
    'BITS gives every candidate a different question set, so no official paper exists. Here is what "PYQ" PDFs are, and better free practice.',
    'BITSAT previous year papers and PYQs: what exists, and what to practise',
    'BITSAT previous year papers',
    f'''    <p class="lead"><b>There is no single official BITSAT question paper for any year.</b> BITSAT is taken on a computer, and the official brochure says each candidate gets a different set of questions, picked at random from a large question bank. So a "BITSAT 2026 question paper PDF" is a memory-based reconstruction, not a paper released by BITS.</p>
    <p class="note"><b>How we checked.</b> The <a href="{BROCHURE}" rel="noopener">BITSAT-2027 brochure</a>, read on {TODAY}, and the BITSAT section of the <a href="{OFFICIAL}" rel="noopener">official admissions site</a>, read on {SITE_CHECK}. That section linked to the brochure, the advertisement, the syllabus and the admission modality. We found no question papers and no answer keys there.</p>

    <h2 id="official">What the official brochure says</h2>
    <ul>
      <li>Questions are selected at random from a large question bank. In the brochure's words: "Different candidates will get different question sets."</li>
      <li>An expert committee makes sure the sets are comparable in difficulty, content and question type.</li>
      <li>The test runs over several days, in two slots a day, in two sessions a few weeks apart.</li>
      <li>At the end, the computer shows your score, and a score report is put on the website a few days later. The brochure does not mention giving candidates a copy of the questions or an answer key.</li>
    </ul>
    <p>Put together: thousands of students sit the "same" BITSAT and no two of them see the same paper. There is nothing for BITS to publish as "the 2026 paper".</p>

    <h2 id="pyq">So what are the "BITSAT PYQ" books and PDFs?</h2>
    <p>They are collections of questions that students remembered after the test and that someone then rewrote. This is our reading of the facts above, since BITS has not released the questions: there is no other place they could come from.</p>
    {table(['', 'Memory-based "PYQ" collection', 'Official paper'], [
        ['Released by BITS', 'No', 'None exists for BITSAT'],
        ['Exact wording and options', 'Rebuilt from memory, so they can differ', 'n/a'],
        ['Answer key', "Made by the publisher, not by BITS", 'n/a'],
        ['Is it the paper you would have got?', 'No. Every candidate got a different set', 'n/a'],
        ['Still useful for', 'Seeing the style, level and topics of questions', 'n/a'],
    ])}
    <p>They are not useless. They show the flavour of the test. But do not treat one as "the paper", and do not panic if a key in a PDF disagrees with your answer: check the concept yourself.</p>

    <h2 id="jee">Compare: JEE Main papers are official</h2>
    <p>JEE Main works differently. NTA's JEE (Main) 2027 information bulletin lists "display of question paper attempted by the candidate and answer keys" as a step after each session. So JEE Main previous year papers are real, official papers.</p>
    <p>That makes them good practice for the Physics, Chemistry and Mathematics parts of BITSAT, which follow the same class 11 and 12 level. Two limits: JEE Main has no English or Logical Reasoning, and it gives about 144 seconds a question against BITSAT's 83. <a href="bitsat-vs-jee-main.html">Full BITSAT vs JEE Main comparison →</a></p>

    <h2 id="instead">What to practise instead</h2>
    {table(['What you need', 'What to use', 'Where'], [
        ['The real pattern and the clock: 130 questions, 3 hours, +3/−1, bonus round', 'Full-length mock tests', '<a href="index.html#mocks">5 free BITSAT mocks</a>, with analysis'],
        ['One weak chapter at a time', 'Topic-wise questions with solutions', '<a href="practice.html">Topic practice</a>'],
        ['English Proficiency and Logical Reasoning (30 questions, 90 marks)', 'Section tests on Part III', '<a href="test.html?mock=mock-1&amp;mode=part3">English + Logical Reasoning test</a>'],
        ['More Physics, Chemistry and Maths at exam level', 'Official JEE Main papers', "NTA's JEE Main website"],
        ['To know what is in and out', 'The official unit list', '<a href="bitsat-syllabus.html">BITSAT syllabus</a>'],
    ])}
    <p class="note info"><b>About our questions.</b> Every question on this site is original, written for this site on the official pattern and syllabus, and each mock is checked by an independent blind solve before it goes live. None is copied from a past BITSAT or from a coaching book. We will not label anything here "previous year paper", because no such official paper exists.</p>

    <h2 id="safe">If you do use a memory-based paper</h2>
    <ol>
      <li><b>Time it like the real test.</b> 130 questions in 180 minutes, one sitting. The value is in the clock, not the PDF.</li>
      <li><b>Verify any answer you disagree with.</b> Keys in these collections are not official.</li>
      <li><b>Analyse it afterwards.</b> Which topics cost marks, and where did the minutes go? <a href="how-to-analyse-a-mock-test.html">How to analyse a mock test →</a></li>
    </ol>

    {cta('Practise on the real pattern, free', '130 original questions · 3 hours · +3/−1 · 12 bonus questions · instant analysis and a mistake notebook. No login.')}
''',
    [
        ('Does BITS Pilani release BITSAT previous year question papers?', 'No official paper exists. The BITSAT-2027 brochure says questions are selected at random from a large question bank and different candidates get different question sets. When we checked the official admissions site on 16 December 2026, its BITSAT section had no question papers or answer keys.'),
        ('Where can I download the BITSAT question paper PDF?', 'Any BITSAT question paper PDF online is a memory-based reconstruction made by a coaching site or publisher, not a paper released by BITS. It can show you the style of questions, but its wording and answer key are not official.'),
        ('Are BITSAT questions repeated from previous years?', 'Not publicly verified. BITS says only that questions come from a large question bank. It does not publish how the bank is built or whether questions repeat across years, so do not plan your preparation around repeats.'),
        ('Is there an official BITSAT mock test?', 'We did not find an official mock or sample test linked in the BITSAT section of the official admissions site on 16 December 2026, and the BITSAT-2027 brochure does not mention one in its main text. Check admissions.bits-pilani.ac.in closer to the exam. The mock tests on BitsatPrep are independent practice tests, not official ones.'),
        ('Are JEE Main previous year papers enough for BITSAT?', 'They help for Physics, Chemistry and Mathematics, and they are official papers. But JEE Main has no English Proficiency or Logical Reasoning, which are 30 of the 130 BITSAT questions, and BITSAT gives about 83 seconds a question against about 144 in JEE Main. You still need full-length BITSAT-pattern practice.'),
        ('Can I get a BITSAT sample paper PDF from BitsatPrep?', 'Yes, one. BITSAT Mock Test 1 is a free PDF with an answer sheet, the answer key and worked solutions: <a href="bitsat-mock-test-pdf.html">BITSAT mock test PDF</a>. It is an original practice paper, not a past BITSAT paper. The other four papers run online, where the timer, the bonus round and the analysis do the marking for you.'),
    ],
    [BROCHURE, JEE_BULLETIN],
    '<a href="bitsat-exam-pattern.html">exam pattern and marking</a> · <a href="bitsat-preparation-strategy.html">how to prepare for BITSAT</a> · <a href="bitsat-study-plan.html">30 and 60-day study plan</a>',
    published='2026-12-16',
)

# ------------------------------------------------------------------ BITSAT vs JEE Main
vs_rows = [
    ['Conducted by', 'BITS Pilani', 'National Testing Agency (NTA)'],
    ['Leads to', 'First-degree programmes at BITS Pilani: Pilani, K K Birla Goa, Hyderabad and Amravati AI+ campuses', 'NITs, IIITs, other centrally funded institutes; also the eligibility test for JEE Advanced'],
    ['Questions', '<b>130</b>', '<b>75</b>'],
    ['Subjects', 'Physics 30, Chemistry 30, English Proficiency 10, Logical Reasoning 20, Mathematics 40', 'Mathematics 25, Physics 25, Chemistry 25'],
    ['Question type', 'All multiple choice, four options', '60 multiple choice + 15 numerical-answer (20 + 5 in each subject)'],
    ['Maximum marks', '390', '300'],
    ['Marking', '+3 right, −1 wrong, 0 blank', '+4 right, −1 wrong, 0 blank (both sections)'],
    ['Duration', '3 hours', '3 hours'],
    ['Time per question', '<b>about 83 seconds</b>', '<b>about 144 seconds</b>'],
    ['Extra questions', '12 bonus questions if you answer all 130 with time left', 'None'],
    ['Language', 'English only', '13 languages'],
    ['Attempts in a year', '2 sessions, higher score counts', '2 sessions (January and April)'],
    ['Result', 'Your raw score, shown on screen when you finish', 'NTA score, worked out by percentile-based normalisation'],
    ['Question papers', 'Not released. Each candidate gets a different set from a question bank', 'Question paper and answer keys are displayed after each session'],
    ['Class 12 marks', '75% aggregate in PCM and 60% in each, to be eligible', "The bulletin's eligibility chapter lists no minimum percentage for appearing. Check each institute's own admission rules"],
    ['Who can appear', 'Class 12 in the exam year or the year before', 'Class 12 in the exam year or the two years before'],
]
page(
    'bitsat-vs-jee-main.html',
    'BITSAT vs JEE Main 2027: Pattern, Syllabus & Difficulty',
    'BITSAT vs JEE Main from the official documents: 130 questions vs 75, +3/−1 vs +4/−1, English and Logical Reasoning, 83 vs 144 seconds a question, and how to prepare for both.',
    'BITSAT vs JEE Main 2027: The Real Differences, Side by Side',
    '130 questions vs 75 in the same 3 hours. BITSAT adds English and Logical Reasoning. Official numbers side by side, and how to prepare for both.',
    'BITSAT vs JEE Main: pattern, syllabus and difficulty compared',
    'BITSAT vs JEE Main',
    f'''    <p class="lead">BITSAT and JEE Main test the same class 11 and 12 Physics, Chemistry and Mathematics, but <b>BITSAT is a speed test: 130 questions in 3 hours against JEE Main's 75</b>. BITSAT also has English Proficiency and Logical Reasoning, which JEE Main does not. If you are preparing for JEE Main, you already have most of the syllabus. What you need to add is speed, and those two sections.</p>
    <p class="note"><b>Sources.</b> BITSAT column: the <a href="{BROCHURE}" rel="noopener">BITSAT-2027 brochure</a>, read on {TODAY}. JEE Main column: NTA's <a href="{JEE_BULLETIN}" rel="noopener">JEE (Main) 2027 Information Bulletin</a>, Paper 1 (B.E./B.Tech.).</p>

    <h2 id="table">BITSAT vs JEE Main at a glance</h2>
    {table(['', 'BITSAT', 'JEE Main (Paper 1)'], vs_rows)}

    <h2 id="speed">The biggest difference is speed</h2>
    <div class="fact-grid">
      <div class="fact"><div class="big-number">130</div><span>BITSAT questions in 180 minutes</span></div>
      <div class="fact"><div class="big-number">83 s</div><span>average time per BITSAT question</span></div>
      <div class="fact"><div class="big-number">75</div><span>JEE Main questions in 180 minutes</span></div>
      <div class="fact"><div class="big-number">144 s</div><span>average time per JEE Main question</span></div>
    </div>
    <div class="example"><div class="tag">Worked example</div>
      <p>BITSAT: 180 minutes × 60 ÷ 130 questions = <b>83 seconds</b> each. JEE Main: 180 × 60 ÷ 75 = <b>144 seconds</b> each.</p>
      <p>So in BITSAT you get a little over half the time per question. A student who solves steadily at JEE Main pace would reach only about 75 of the 130 BITSAT questions.</p></div>
    <p>This is why JEE-prepared students can still under-score in their first BITSAT mock. The concepts are familiar. The pace is not.</p>

    <h2 id="syllabus">Is the BITSAT syllabus the same as JEE Main?</h2>
    <p>For Physics, Chemistry and Mathematics, both are at class 11 and 12 level. The BITSAT brochure points candidates to the NCERT textbooks. NTA publishes the JEE Main syllabus separately on its website, so compare unit lists if you want to be exact: <a href="bitsat-syllabus.html">every unit of the official BITSAT syllabus</a>.</p>
    <p>The clear difference is Part III of BITSAT:</p>
    {table(['BITSAT part', 'Questions', 'Marks', 'In JEE Main?'], [
        ['English Proficiency', '10', '30', 'No'],
        ['Logical Reasoning (verbal and nonverbal)', '20', '60', 'No'],
        ['Together', '30', '90', '23% of the BITSAT paper'],
    ], num=(1, 2))}
    <p>Those 90 marks are the same weight as all of Physics. They need far less study time than a Physics chapter, and JEE preparation does not cover them.</p>

    <h2 id="difficulty">Which is tougher?</h2>
    <p>Neither BITS nor NTA publishes a difficulty rating, so any "BITSAT is easier" or "harder" claim is an opinion. Here is what can be compared from the official documents:</p>
    <ul>
      <li><b>Time pressure is higher in BITSAT.</b> 83 seconds a question against 144.</li>
      <li><b>JEE Main has numerical-answer questions.</b> 15 of its 75 questions have no options to choose from. Every BITSAT question has four options.</li>
      <li><b>A wrong answer costs more in BITSAT, relatively.</b> You lose 1 mark against 3 for a right answer. In JEE Main it is 1 against 4.</li>
      <li><b>BITSAT uses your raw score.</b> The brochure describes no normalisation step: the score shown on screen is the one used, and cutoffs are published as scores out of 390. JEE Main converts raw marks to a percentile-based NTA score.</li>
    </ul>
    <p>Our reading: BITSAT rewards speed and accuracy on direct questions, and JEE Main gives more time for longer problems. Which one feels harder depends on which of those you are better at.</p>

    <h2 id="both">How to prepare for both together</h2>
    <ol>
      <li><b>Keep JEE Main as your base for Physics, Chemistry and Maths.</b> The level is shared.</li>
      <li><b>Add full BITSAT mocks for speed.</b> One a week from now, more in the last month. Only a 130-question, 3-hour sitting teaches the pace. <a href="index.html#mocks">Free BITSAT mock tests →</a></li>
      <li><b>Give English and Logical Reasoning 20 minutes a day.</b> 90 marks that JEE preparation skips. <a href="test.html?mock=mock-1&amp;mode=part3">Try a Part III section test →</a></li>
      <li><b>Practise the bonus decision.</b> BITSAT lets you open 12 extra questions only if you answer all 130. <a href="bitsat-exam-pattern.html">How the bonus round works →</a></li>
      <li><b>Analyse every mock.</b> Find which topics and which minutes cost you marks. <a href="how-to-analyse-a-mock-test.html">How to analyse a mock →</a></li>
    </ol>

    <h2 id="dates">The 2027 calendar</h2>
    {table(['Exam', 'Session 1', 'Session 2'], [
        ['JEE Main 2027 (official bulletin)', '20 to 24 and 28 January 2027', '2 to 7 April 2027'],
        ['BITSAT 2027 (official brochure, tentative)', '<b>20 to 22 April 2027</b>', '<b>27 to 29 May 2027</b>'],
        ['For reference: BITSAT 2026', '15 to 16 April 2026', '25 to 27 May 2026'],
    ])}
    <p>JEE Main 2027 Session 2 ends on 7 April, and BITSAT Session 1 starts on 20 April. That is 13 days to switch from JEE Main pace to BITSAT pace, which is too short to learn it from scratch, so start timed BITSAT practice before JEE Main, not after. <a href="bitsat-practice-test.html">A 20-minute BITSAT workout fits into a JEE week →</a> · <a href="bitsat-2027-dates.html">BITSAT 2027 dates →</a></p>

    {cta('Feel the difference in one sitting', 'Free BITSAT mock: 130 questions in 3 hours, +3/−1, English and Logical Reasoning, bonus round. Full analysis. No login.')}
''',
    [
        ('Is BITSAT harder than JEE Main?', 'There is no official difficulty rating for either test. What the official documents show is that BITSAT has 130 questions in 3 hours, about 83 seconds each, while JEE Main has 75 questions in 3 hours, about 144 seconds each. BITSAT is the faster test. JEE Main includes 15 numerical-answer questions with no options.'),
        ('Is the BITSAT syllabus the same as the JEE Main syllabus?', 'Physics, Chemistry and Mathematics are at class 11 and 12 level in both. BITSAT also has English Proficiency (10 questions) and Logical Reasoning (20 questions), which JEE Main Paper 1 does not have. Compare the unit lists for exact differences.'),
        ('Can I get into BITS Pilani with my JEE Main score?', 'No. Admission to the first-degree programmes at the Pilani, K K Birla Goa, Hyderabad and Amravati AI+ campuses is based on the BITSAT score, according to the official BITSAT-2027 brochure. JEE Main scores are not used.'),
        ('How many questions are in BITSAT and JEE Main?', 'BITSAT has 130 questions for 390 marks: Physics 30, Chemistry 30, English Proficiency 10, Logical Reasoning 20 and Mathematics 40. JEE Main Paper 1 has 75 questions for 300 marks: 25 each in Mathematics, Physics and Chemistry.'),
        ('What is the marking scheme of BITSAT and JEE Main?', 'BITSAT gives +3 for a correct answer and −1 for a wrong one. JEE Main gives +4 for a correct answer and −1 for a wrong one, in both its multiple-choice and numerical sections. Unanswered questions get 0 in both.'),
        ('Can I prepare for BITSAT and JEE Main together?', 'Yes. JEE Main preparation covers most of the Physics, Chemistry and Mathematics. For BITSAT, add full-length 130-question mocks for speed, and regular practice in English and Logical Reasoning, which are 90 of the 390 marks.'),
        ('Is BITSAT conducted in Hindi?', 'No. The BITSAT-2027 brochure says all questions and instructions are in English only. JEE Main 2027 is offered in 13 languages.'),
    ],
    [BROCHURE, JEE_BULLETIN],
    '<a href="bitsat-exam-pattern.html">BITSAT exam pattern in detail</a> · <a href="bitsat-preparation-strategy.html">how to prepare for BITSAT</a> · <a href="bitsat-cutoff.html">official cutoffs</a>',
    published='2026-12-16',
)

# ------------------------------------------------------------------ what is BITSAT
page(
    'what-is-bitsat.html',
    'What is BITSAT? Full Form, Colleges, Courses & How It Works',
    'BITSAT is the BITS Admission Test, the computer-based entrance exam for BITS Pilani (Pilani, Goa, Hyderabad, Amravati AI+). Full form, courses, 2027 dates, pattern and scholarships.',
    'What is BITSAT? The Whole Exam Explained in Plain Words',
    'Full form, which campuses and courses, how the test and admission process work, and scholarships. From the official BITS brochure.',
    'What is BITSAT? Full form, colleges, courses and how it works',
    'What is BITSAT',
    f'''    <p class="lead"><b>BITSAT is the BITS Admission Test</b>: a computer-based entrance exam run by BITS Pilani for its first-degree programmes (B.E., B.Pharm. and M.Sc.) at the Pilani, K K Birla Goa, Hyderabad and Amravati AI+ campuses. It is BITS Pilani's own test, separate from JEE. It has 130 multiple-choice questions in 3 hours, and you can take it up to twice in a year.</p>
    {STATUS}

    <h2 id="glance">BITSAT at a glance</h2>
    {table(['', ''], [
        ['Full form', 'BITS Admission Test. BITS is the Birla Institute of Technology and Science, Pilani'],
        ['Conducted by', 'BITS Pilani itself'],
        ['Used for', 'Admission to the Integrated First Degree programmes: B.E., B.Pharm. and M.Sc.'],
        ['Campuses', 'Pilani, K K Birla Goa, Hyderabad and the Amravati AI+ Campus (new in the 2027 brochure)'],
        ['Mode', 'Computer-based online test at a test centre. Not from home'],
        ['Questions', '130 multiple-choice questions, four options each'],
        ['Parts', 'Physics 30, Chemistry 30, English Proficiency 10, Logical Reasoning 20, Mathematics (or Biology) 40'],
        ['Duration', '3 hours, no break, no time limit per part'],
        ['Marking', '+3 for a right answer, −1 for a wrong one, 0 for blank. Maximum 390'],
        ['Bonus', '12 extra questions if you answer all 130 and still have time'],
        ['Language', 'English only'],
        ['Sessions', 'Two sessions a few weeks apart. Up to two attempts; the higher score counts'],
        ['Eligibility', 'Class 12 with 75% aggregate in PCM (or PCB) and 60% in each subject'],
        ['Official website', f'<a href="{OFFICIAL}" rel="noopener">admissions.bits-pilani.ac.in</a>'],
    ])}
    <p>More detail on each: <a href="bitsat-exam-pattern.html">exam pattern and marking</a> · <a href="bitsat-eligibility.html">eligibility</a> · <a href="bitsat-syllabus.html">syllabus</a> · <a href="bitsat-2027-dates.html">2027 dates</a>.</p>

    <h2 id="college">BITSAT is for which college? Is BITS government or private?</h2>
    <p>BITSAT is for BITS Pilani only. The BITSAT-2027 brochure covers four campuses in India: Pilani, K K Birla Goa, Hyderabad and the Amravati AI+ Campus. The 2026 brochure listed the first three. The brochure spells the new campus “Amravati”; the official admissions site lists it as “BITS Pilani, Amaravati Campus”.</p>
    <p>BITS Pilani is a <b>private</b> institute. The brochure describes it as a Deemed to be University, recognised as an Institution of Eminence by the Ministry of Education, Government of India.</p>

    <h2 id="courses">Courses you can get through BITSAT</h2>
    {table(['Campus', 'B.E.', 'Other first-degree programmes'], [
        ['Pilani', 'Chemical, Civil, Computer Science, Electrical and Electronics, Electronics and Instrumentation, Electronics and Communication, Mathematics and Computing, Mechanical, Manufacturing, Environmental and Sustainability, Pharmaceutical Engg.', 'B.Pharm.; M.Sc. Biological Sciences, Chemistry, Economics, Mathematics, Physics &amp; Semiconductor and Nanoscience; M.Sc. General Studies; Integrated B.E. + M.E. in Artificial Intelligence'],
        ['K K Birla Goa', 'Chemical, Computer Science, Electronics and Communication, Electrical and Electronics, Electronics and Instrumentation, Electronics and Computer, Mathematics and Computing, Mechanical, Environmental and Sustainability', 'M.Sc. Biological Sciences, Chemistry, Economics, Mathematics, Physics &amp; Semiconductor and Nanoscience; Integrated B.E. + M.E. in Artificial Intelligence'],
        ['Hyderabad', 'Chemical, Civil, Computer Science, Electronics and Communication, Electrical and Electronics, Electronics and Instrumentation, Mathematics and Computing, Mechanical, Environmental and Sustainability, Pharmaceutical Engg.', 'B.Pharm.; M.Sc. Biological Sciences, Chemistry, Economics, Mathematics, Physics &amp; Semiconductor and Nanoscience; Integrated B.E. + M.E. in Artificial Intelligence'],
        ['Amravati AI+ Campus', 'Artificial Intelligence, Computer Science', 'None listed'],
    ])}
    <p class="small muted">From the BITSAT-2027 brochure, page 3, with programme names as printed there. New since the 2026 brochure: the Amravati AI+ Campus and the Integrated B.E. + M.E. in Artificial Intelligence. The brochure says the final list of programmes is put on the admissions website.</p>
    <p><b>The M.Sc. dual degree.</b> Students who join an M.Sc. programme can apply for a dual degree in engineering after the first year. The brochure says it is given by competition, on performance at BITS at the end of the first year. So an M.Sc. seat can lead to a B.E. as well. Last year's score for each programme: <a href="bitsat-cutoff.html">official cutoffs →</a></p>

    <h2 id="process">How BITSAT works, step by step</h2>
    <p>The steps and dates below are from the BITSAT-2027 brochure, section 8. BITS marks them tentative.</p>
    {table(['Step', 'What happens', 'In 2027'], [
        ['1', 'Apply online on the official site and pay the fee. Choose Session 1, or both', '28 Dec 2026 to 23 Mar 2027'],
        ['2', 'BITS allots your test city (you give three preferences)', '8 April'],
        ['3', 'Book your test date and slot. If you do not, the system picks one for you', '8 to 9 April'],
        ['4', 'Download the hall ticket', 'From 17 April'],
        ['5', 'Take the test. Your score appears on screen at the end', 'Session 1: 20 to 22 April. Session 2: 27 to 29 May'],
        ['6', 'Fill a second form: class 12 marks and your programme preferences', '3 May to 8 June'],
        ['7', 'Iteration 1: admit list and waitlist. Accept and pay to hold the seat', '17 June (deadline to accept: to be announced)'],
        ['8', 'More iterations fill seats from the waitlist', 'To be announced on the admissions site'],
        ['9', 'Report to campus; classes begin', 'Not in the brochure'],
    ])}
    <p class="note"><b>Do not miss step 6.</b> Taking BITSAT is not enough. Candidates who do not submit class 12 marks and programme preferences in the second form are not considered, whatever their score.</p>

    <h2 id="day">On the test day</h2>
    <ul>
      <li><b>Two slots a day.</b> 9:00 AM to 12:00 noon, and 2:00 PM to 5:00 PM.</li>
      <li><b>No calculators</b>, log tables, phones or other devices. A scratch pad for rough work is given at the centre.</li>
      <li><b>Carry your hall ticket and Aadhaar card.</b> Your fingerprint and photograph are taken at the centre.</li>
      <li><b>One clock for the whole paper.</b> You can move between parts and change answers among the 130 questions.</li>
      <li><b>Your score is shown on screen when you finish.</b> A score report follows on the website a few days later.</li>
    </ul>
    <p>More detail: <a href="bitsat-exam-centres-and-slot-booking.html">every test city, slot booking and the hall ticket</a> · <a href="bitsat-score-percentile-rank.html">how the score, tie-break and iterations work</a>.</p>

    <h2 id="scholarship">Scholarships</h2>
    <p><b>New for 2027-28: full tuition for top rankers.</b> The BITSAT-2027 brochure says BITS will give a 100% tuition scholarship for the whole degree to eligible students among the <b>top 1,000 BITSAT rankers</b> whose annual family income is up to ₹20 lakh, as long as they keep a CGPA of 7.5. It is part of the admission offer, not something you apply for after joining.</p>
    <p>Separately, the brochure says about 25% of students admitted to first-degree programmes get a semester tuition fee waiver of 10% to 100% each year:</p>
    {table(['Scheme', 'Who', 'Waiver'], [
        ['Merit', 'Top 2% of students', '100% of tuition fee'],
        ['Merit', 'Next 1%', '50%'],
        ['Merit-cum-need', 'Top 5%', '100%'],
        ['Merit-cum-need', 'Next 2%', '50%'],
        ['Merit-cum-need', 'Next 5%', '25%'],
        ['Merit-cum-need', 'Next 10%', '10%'],
    ])}
    <p class="small muted">BITSAT-2027 brochure, section 12 (pages 15 to 16). Awards are for one semester at a time and continue based on performance and need. The admission fee is not waived.</p>

    <h2 id="hindi">BITSAT kya hai? (Hinglish mein)</h2>
    <div lang="hi-Latn">
      <p><b>BITSAT ka full form</b> hai BITS Admission Test. Yeh BITS Pilani ka apna entrance exam hai, jisse Pilani, Goa, Hyderabad aur naye Amravati AI+ campus ke B.E., B.Pharm. aur M.Sc. programmes mein admission milta hai. Yeh JEE se alag exam hai.</p>
      <ul>
        <li><b>Exam kaisa hota hai?</b> Computer par, test centre mein. 130 questions, 3 ghante. Sahi jawab par +3, galat par −1.</li>
        <li><b>Kaun de sakta hai?</b> Class 12 mein Physics, Chemistry aur Maths mein 75% aggregate, aur har subject mein kam se kam 60%.</li>
        <li><b>Kitni baar?</b> Ek saal mein do baar (Session 1 aur Session 2). Zyada wala score count hota hai.</li>
        <li><b>Kab hota hai?</b> 2027 mein Session 1 20 se 22 April ko hai aur Session 2 27 se 29 May ko (official brochure ke hisaab se, dates tentative hain). Form ki last date 23 March 2027 hai.</li>
        <li><b>Paper kis language mein?</b> Sirf English mein.</li>
      </ul>
    </div>

    {cta('See what the test feels like', 'Free full-length BITSAT mock: 130 questions · 3 hours · +3/−1 · bonus round · instant analysis. No login.')}
''',
    [
        ('What is the full form of BITSAT?', 'BITSAT stands for BITS Admission Test. BITS is the Birla Institute of Technology and Science, Pilani. It is a computer-based test conducted by BITS Pilani for admission to its first-degree programmes.'),
        ('BITSAT is for which college?', 'BITSAT is the entrance test for BITS Pilani. The official BITSAT-2027 brochure covers admission to its Pilani, K K Birla Goa, Hyderabad and Amravati AI+ campuses, for B.E., B.Pharm. and M.Sc. programmes.'),
        ('Is BITS Pilani a government or private college?', 'BITS Pilani is a private institute. The official brochure describes it as a Deemed to be University, recognised as an Institution of Eminence by the Ministry of Education, Government of India.'),
        ('Is BITSAT online or offline?', 'BITSAT is a computer-based online test, but you take it at a test centre, not at home. The BITSAT-2027 brochure lists 75 tentative test cities: 72 in India, plus Dubai, Kathmandu and Kuwait.'),
        ('How many questions and marks are there in BITSAT?', 'BITSAT has 130 multiple-choice questions for 390 marks: Physics 30, Chemistry 30, English Proficiency 10, Logical Reasoning 20 and Mathematics (or Biology) 40. Each right answer gets 3 marks and each wrong answer loses 1. There are 12 optional bonus questions for students who answer all 130 in time.'),
        ('Is BITSAT the same as JEE?', 'No. BITSAT is run by BITS Pilani and is used only for BITS admissions. JEE Main is run by the National Testing Agency for NITs, IIITs and other institutes. BITS does not use JEE scores for these programmes.'),
        ('How many students take BITSAT, and how many seats are there?', 'Not publicly verified. The main text of the BITSAT-2027 brochure does not give the number of applicants or seats. Treat figures on other websites as estimates unless they cite BITS.'),
        ('When is BITSAT held?', 'In 2027, Session 1 is on 20 to 22 April and Session 2 on 27 to 29 May, according to the BITSAT-2027 brochure, which marks the dates tentative. The last date to apply for Session 1 or for both sessions is 23 March 2027.'),
    ],
    [BROCHURE],
    '<a href="bitsat-eligibility.html">BITSAT eligibility</a> · <a href="bitsat-vs-jee-main.html">BITSAT vs JEE Main</a> · <a href="bitsat-preparation-strategy.html">how to prepare</a>',
    published='2026-12-16',
)


# ------------------------------------------------------------------ English and Logical Reasoning (added 22 Dec 2026)
# Facts: BITSAT-2027 brochure (pattern on page 8, Annexure-I units on pages 29-30, bonus questions). Advice is labelled as advice.
TODAY_ISO, TODAY = '2027-01-01', '1 January 2027'  # page first published 22 Dec 2026
P = 'practice.html?s='
def tl(s, t, name): return f'<a href="{P}{s}&amp;t={t}">{name}</a>'
STATUS_22 = f'''<p class="note"><b>How current is this?</b> Checked on {TODAY} against the <a href="{BROCHURE}" rel="noopener">BITSAT-2027 brochure</a>, which BITS Pilani has now published. Everything below is from that brochure unless a line says otherwise. BITS marks its dates tentative, so confirm on <a href="{OFFICIAL}" rel="noopener">admissions.bits-pilani.ac.in</a> before you apply. Full calendar: <a href="bitsat-2027-dates.html">BITSAT 2027 dates and registration</a>.</p>'''
page(
    'bitsat-english-and-logical-reasoning.html',
    'BITSAT English and Logical Reasoning: Syllabus, Questions & Tips',
    'BITSAT English Proficiency (10 questions) and Logical Reasoning (20 questions): the official units, what each question type looks like, how to prepare, and free practice with solutions.',
    'BITSAT English and Logical Reasoning: 30 Questions, 90 Marks',
    'The official units, question types and a simple plan for the quickest 90 marks in BITSAT. Free practice with solutions, no login.',
    'BITSAT English and Logical Reasoning: syllabus, question types and how to prepare',
    'English and Logical Reasoning',
    f'''    <p class="lead">BITSAT has <b>10 English Proficiency questions and 20 Logical Reasoning questions</b>. Together that is 30 questions and <b>90 marks out of 390</b>, the same as all of Physics. Marking is the same as the rest of the paper: +3 for a right answer, −1 for a wrong one. This page lists the official units, shows what each part tests, and gives a plan to prepare without taking time away from Physics, Chemistry and Maths.</p>
{STATUS_22}

    <h2 id="weight">How much English and Logical Reasoning count</h2>
    {table(['Part', 'Questions', 'Marks', 'Share of 390'], [
        ['English Proficiency', '10', '30', '8%'],
        ['Logical Reasoning', '20', '60', '15%'],
        ['<b>Both together</b>', '<b>30</b>', '<b>90</b>', '<b>23%</b>'],
        ['For comparison: Physics', '30', '90', '23%'],
    ], num=(1, 2, 3))}
    <p>One more reason not to skip Logical Reasoning: in the BITSAT-2027 brochure, <b>3 of the 12 bonus questions</b> are Logical Reasoning. The bonus round opens only if you answer all 130 questions in time. <a href="bitsat-exam-pattern.html#bonus">How the bonus round works</a>.</p>

    <h2 id="english">English Proficiency: the 4 official units</h2>
    {table(['Unit', 'What it covers (official)'], [
        ['<b>Grammar</b><br>' + tl('english', 'grammar', 'Practise →'), 'determiners, prepositions, modals, agreement, tense, voice, question tags, relative clauses'],
        ['<b>Vocabulary</b><br>' + tl('english', 'vocabulary', 'Practise →'), 'one-word substitution, spelling, synonyms, antonyms, phrasal verbs, idioms, analogy'],
        ['<b>Reading Comprehension</b><br>' + tl('english', 'reading-comprehension', 'Practise →'), 'main idea, inference, summary, referents, cloze, jigsaw reading'],
        ['<b>Composition</b><br>' + tl('english', 'composition', 'Practise →'), 'sentence rearrangement, paragraph unity, linkers and connectives'],
    ])}
    <p class="small muted">Units from the BITSAT-2027 brochure, Annexure-I, page 29 (Part III a). They are the same as in 2026. The full syllabus for every subject is on the <a href="bitsat-syllabus.html">BITSAT syllabus page</a>.</p>

    <h2 id="reasoning">Logical Reasoning: the 2 official units</h2>
    {table(['Unit', 'What it covers (official)'], [
        ['<b>Verbal Reasoning</b>', 'analogy, classification, series completion, logical deduction, chart logic'],
        ['<b>Nonverbal Reasoning</b>', 'pattern perception, figure formation, paper cutting, figure matrix, rule detection'],
    ])}
    <p>Topic practice on this site has 10-question sets with a worked solution after each answer: {tl('reasoning', 'series-completion', 'Series completion')}, {tl('reasoning', 'analogy', 'Analogy')}, {tl('reasoning', 'classification', 'Classification')}, {tl('reasoning', 'logical-deduction', 'Logical deduction')}, {tl('reasoning', 'statement-and-conclusion', 'Statement and conclusion')}, {tl('reasoning', 'coding-decoding', 'Coding-decoding')}, {tl('reasoning', 'blood-relations', 'Blood relations')}, {tl('reasoning', 'direction-sense', 'Direction sense')}, {tl('reasoning', 'arrangement', 'Arrangement')}, {tl('reasoning', 'calendar-and-clock', 'Calendar and clock')} and {tl('reasoning', 'cubes-and-dice', 'Cubes and dice')}. Some of these go beyond the official list; they train the same skills.</p>
    <p class="note"><b>Honest note.</b> Our practice questions are text-based. The official list also has nonverbal units (figures, paper cutting, figure matrix). Practise those from a reasoning book with diagrams as well.</p>

    <h2 id="prepare">How to prepare (our advice)</h2>
    <p>This is advice, not an official rule. It follows the same loop as the rest of this site: test, analyse, fix.</p>
    <ol class="next-steps">
      <li><div><b>Take the section test first.</b> The <a href="test.html?mock=mock-1&amp;mode=part3">Mock 1 English + Logical Reasoning test</a> is 30 questions in 42 minutes, the same share of time as in the full paper. It shows which units cost you marks before you spend time on them.</div></li>
      <li><div><b>Give every wrong answer a reason</b> on <a href="analysis.html">My analysis</a>: did you not know the rule, misread the question, or guess? A guessed −1 in English costs as much as a −1 in Physics.</div></li>
      <li><div><b>15 to 20 minutes a day</b>, from one unit at a time. English and Logical Reasoning reward steady practice more than long sittings.</div></li>
      <li><div><b>Redo your mistakes a day later</b> in the <a href="notebook.html">mistake notebook</a>, without the solution.</div></li>
      <li><div><b>Plan your time in the full paper.</b> BITSAT has one clock for all 130 questions, and you can move between parts. Try a full mock with these 30 questions early and one with them at the end, then keep the order that gave you the better score.</div></li>
    </ol>
    <p class="note info"><b>One rule for this site.</b> The section tests and topic practice use the same questions as the full mocks. If you plan to take the full mocks fresh, take each full mock first and use its English + LR section as a re-take. The <a href="bitsat-study-plan.html">30-day plan</a> is built that way.</p>

    <h2 id="hindi">BITSAT English aur Reasoning (Hinglish mein)</h2>
    <div lang="hi-Latn">
      <ul>
        <li><b>Kitne questions?</b> English ke 10, Logical Reasoning ke 20. Total 30 questions, 90 marks. Physics ke barabar.</li>
        <li><b>Negative marking?</b> Haan, baaki paper ki tarah: sahi par +3, galat par −1.</li>
        <li><b>Kaise taiyari karein?</b> Pehle ek section test do, galtiyon ka reason likho, phir roz 15–20 minute practice karo.</li>
      </ul>
    </div>

    {cta('Find out where you stand in English and LR', 'Free BITSAT Mock Test 1, with a separate 30-question English + Logical Reasoning section test. Instant analysis. No login.')}
''',
    [
        ('How many English and Logical Reasoning questions are there in BITSAT?', 'BITSAT has 10 English Proficiency questions (30 marks) and 20 Logical Reasoning questions (60 marks). Together they are 30 questions and 90 of the 390 marks, the same as Physics.'),
        ('What is the BITSAT English syllabus?', 'The BITSAT-2027 brochure lists four English units: Grammar, Vocabulary, Reading Comprehension and Composition. Composition covers sentence rearrangement, paragraph unity, and linkers and connectives.'),
        ('What topics come in BITSAT Logical Reasoning?', 'The brochure lists two units. Verbal Reasoning: analogy, classification, series completion, logical deduction and chart logic. Nonverbal Reasoning: pattern perception, figure formation, paper cutting, figure matrix and rule detection.'),
        ('Is there negative marking in BITSAT English and Logical Reasoning?', 'Yes. Every BITSAT question, including English and Logical Reasoning, gives +3 for a right answer and −1 for a wrong one. An unanswered question gives 0.'),
        ('Are BITSAT bonus questions from Logical Reasoning?', 'In the BITSAT-2027 brochure, 3 of the 12 extra questions are from Logical Reasoning, and 3 each from Physics, Chemistry and Mathematics (or Biology). The extra questions open only if you answer all 130 questions in time.'),
        ('How long should I spend on English and Logical Reasoning in the exam?', 'There is no separate time limit: one 3-hour clock covers all 130 questions. Thirty questions out of 130 is about 42 minutes at an even pace. Try different orders in full mocks and keep the one that gives you the better score.'),
        ('Which book should I use for BITSAT English and reasoning?', 'We do not recommend a particular book. Any book that covers the official units above will do. For nonverbal reasoning, use one with figure-based questions, because our practice questions are text-based.'),
    ],
    [BROCHURE],
    '<a href="bitsat-syllabus.html">full BITSAT syllabus</a> · <a href="bitsat-exam-pattern.html">exam pattern and marking</a> · <a href="practice.html">topic-wise practice</a>',
    published='2026-12-22',
)


# ================================================================== three pages added 24 Dec 2026
# Facts: BITSAT-2027 brochure (44 pages), pages 3-20 read on 1 Jan 2027. Page numbers are the PDF's.
# Cutoff numbers: official 2026-27 list (same data as bitsat-cutoff.html and progress.js).
TODAY_ISO, TODAY = '2027-01-01', '1 January 2027'
STATUS_24 = f'''<p class="note"><b>How current is this?</b> Checked on {TODAY} against the <a href="{BROCHURE}" rel="noopener">BITSAT-2027 brochure</a>, which BITS Pilani has now published. Everything below is from that brochure unless a line says otherwise. BITS marks its dates tentative, so confirm on <a href="{OFFICIAL}" rel="noopener">admissions.bits-pilani.ac.in</a> before you apply. Full calendar: <a href="bitsat-2027-dates.html">BITSAT 2027 dates and registration</a>.</p>'''

# ------------------------------------------------------------------ chapter-wise weightage
page(
    'bitsat-chapter-wise-weightage.html',
    'BITSAT Chapter-Wise Weightage 2027 & Important Chapters',
    'Is there an official BITSAT chapter-wise weightage? No. What BITS does publish, how many questions each unit is worth on average, and how to find your own important chapters.',
    'BITSAT Chapter-Wise Weightage: What Is Official and What Is Not',
    'BITS publishes questions per subject, not per chapter. Here is what that means, the per-unit numbers, and how to find the chapters that cost you marks.',
    'BITSAT chapter-wise weightage: what is official, and how to pick your important chapters',
    'Chapter-wise weightage',
    f'''    <p class="lead"><b>BITS Pilani does not publish a chapter-wise weightage for BITSAT.</b> The official brochure gives the number of questions in each subject and the list of units, nothing per chapter. It also says each candidate gets a different set of questions, picked at random from a large question bank. So every chapter-wise weightage table you find online is an estimate, not an official number.</p>
{STATUS_24}

    <h2 id="official">What is official: weightage by subject</h2>
    {table(['Subject', 'Questions', 'Marks (share)', 'Units'], [
        ['Physics', '30', '90 (23%)', '18'],
        ['Chemistry', '30', '90 (23%)', '14'],
        ['English', '10', '30 (8%)', '4'],
        ['Logical Reasoning', '20', '60 (15%)', '2'],
        ['Mathematics', '40', '120 (31%)', '12'],
        ['<b>Total</b>', '<b>130</b>', '<b>390</b>', '<b>50</b>'],
    ], num=(1, 2, 3))}
    <p class="small muted">Questions per part: BITSAT-2027 brochure, page 8. Units: Annexure-I (pages 21 to 32), the same unit names as in 2026. B.Pharm candidates answer 40 Biology questions in place of Mathematics.</p>

    <h2 id="chapter">Is there an official chapter-wise weightage?</h2>
    <p>No. Here is what the brochure says about how questions are chosen:</p>
    <blockquote>“The questions will be selected at random from a large question bank. Different candidates will get different question sets.”</blockquote>
    <p>It adds that an expert committee makes sure the sets are of comparable difficulty, content and question type.</p>
    <p><b>Our reading</b> (an inference, not an official statement): any unit in the syllabus can appear in your paper, and two students in the same slot can get a different number of questions from the same chapter. A chapter-wise weightage list made from what a few students remembered after the exam describes their papers, not yours.</p>

    <h2 id="per-unit">How many questions is one unit worth, on average?</h2>
    <p>This is simple arithmetic on the official numbers. It is not a weightage, because units differ in size, but it shows where one hour of study is worth most.</p>
    {table(['Subject', 'Qs ÷ units', 'Per unit'], [
        ['Logical Reasoning', '20 ÷ 2', '<b>10</b>'],
        ['Mathematics', '40 ÷ 12', '<b>3.3</b>'],
        ['English', '10 ÷ 4', '<b>2.5</b>'],
        ['Chemistry', '30 ÷ 14', '<b>2.1</b>'],
        ['Physics', '30 ÷ 18', '<b>1.7</b>'],
    ], num=(1, 2))}
    <p class="small muted">Per unit = average number of questions from one unit of the official syllabus.</p>
    <div class="example"><div class="tag">Worked example</div>
      <p>Physics: 30 questions ÷ 18 units = <b>1.7 questions</b> a unit. Mathematics: 40 ÷ 12 = <b>3.3</b>. Logical Reasoning: 20 ÷ 2 = <b>10</b>.</p>
      <p>So, on average, one Maths unit is worth about twice as many questions as one Physics unit, and the two Logical Reasoning units are worth 60 marks between them. That is why skipping Logical Reasoning is the most expensive mistake a JEE-focused student can make in BITSAT.</p></div>

    <h2 id="units">The units in each subject</h2>
    <p>Physics has 18 units, from Units &amp; Measurement to Electronic Devices. Chemistry has 14, from States of Matter to Theoretical Principles of Experimental Chemistry. Mathematics has 12, from Algebra to Mathematical Modelling. <a href="bitsat-syllabus.html">Every unit and topic in the official syllabus →</a></p>
    <p>Free 10-question practice sets with a solution after every answer: <a href="practice.html#physics">Physics</a> · <a href="practice.html#chemistry">Chemistry</a> · <a href="practice.html#maths">Maths</a> · <a href="bitsat-english-and-logical-reasoning.html">English and Logical Reasoning</a>.</p>

    <h2 id="yours">How to find your own important chapters (our advice)</h2>
    <p>Since no official list exists, the useful question is not "which chapters are important for BITSAT" but "which chapters cost <i>me</i> marks". A full mock answers that in three hours.</p>
    <ol class="next-steps">
      <li><div><b>Take a full mock.</b> 130 questions in 3 hours, on the real pattern. <a href="index.html#mocks">Free BITSAT mock tests →</a></div></li>
      <li><div><b>Open the analysis.</b> <a href="analysis.html">My analysis</a> shows the topics where you lost the most marks, to wrong answers and to blanks, and where your minutes went.</div></li>
      <li><div><b>Your top three topics there are your important chapters this week.</b> Revise them, then do the topic practice for each.</div></li>
      <li><div><b>Redo your wrong answers a day later</b> in the <a href="notebook.html">mistake notebook</a>, without the solution.</div></li>
      <li><div><b>Take the next mock</b> and see whether those topics stopped costing marks. <a href="how-to-analyse-a-mock-test.html">How to analyse a mock, step by step →</a></div></li>
    </ol>
    <div class="example"><div class="tag">Example with sample numbers</div>
      <p>After Mock 1 a student sees: Rotational Motion −7 marks, Integral Calculus −9, Chemical Equilibrium −5, everything else −3 or less. Those three topics are worth more to this student than any weightage list, because they are where the marks are actually leaking.</p></div>

    <h2 id="skip">Can I skip a chapter?</h2>
    <p>Our advice: do not skip any unit completely. Because questions come at random from a large bank, a skipped unit is a gamble on your particular paper. If time is short, learn the basics of every unit first, then go deep where your mocks show losses. A unit you only know at basic level still wins the direct questions, and BITSAT has many of those.</p>

    <h2 id="hindi">BITSAT chapter-wise weightage (Hinglish mein)</h2>
    <div lang="hi-Latn">
      <ul>
        <li><b>Kya official chapter-wise weightage hai?</b> Nahi. BITS sirf subject-wise questions batata hai: Physics 30, Chemistry 30, English 10, Logical Reasoning 20, Maths 40.</li>
        <li><b>Kyun?</b> Brochure ke hisaab se har student ko question bank se random questions milte hain, isliye har paper alag hota hai.</li>
        <li><b>Important chapters kaise pata karein?</b> Ek full mock do, analysis dekho, jin topics mein sabse zyada marks gaye wahi aapke important chapters hain.</li>
      </ul>
    </div>

    {cta('Find the chapters that cost you marks', 'Free full-length BITSAT mock with a topic-wise analysis: which chapters lost marks, and which ate your time. No login.')}
''',
    [
        ('Does BITS publish chapter-wise weightage for BITSAT?', 'No. The official BITSAT-2027 brochure gives only the number of questions in each subject and the list of syllabus units. It says questions are selected at random from a large question bank and different candidates get different question sets. Chapter-wise weightage tables online are estimates.'),
        ('What is the subject-wise weightage of BITSAT?', 'Physics 30 questions (90 marks), Chemistry 30 (90), English Proficiency 10 (30), Logical Reasoning 20 (60) and Mathematics 40 (120). That is 130 questions and 390 marks. B.Pharm candidates answer 40 Biology questions in place of Mathematics.'),
        ('Which chapters are most important for BITSAT?', 'There is no official list. Any unit in the syllabus can appear. On average one Mathematics unit is worth about 3.3 questions and one Physics unit about 1.7, while the two Logical Reasoning units share 20 questions. The most useful list is your own: the topics where your full mocks lose the most marks.'),
        ('Do all students get the same questions in BITSAT?', 'No. The BITSAT-2027 brochure says questions are selected at random from a large question bank, so different candidates get different question sets. An expert committee keeps the sets comparable in difficulty, content and question type.'),
        ('Are BITSAT chapter-wise weightage PDFs reliable?', 'They are not official. BITS does not publish chapter-wise data, and each candidate gets a different question set, so these lists are usually built from questions some students remembered after the exam. Use them as a rough guide at most.'),
        ('What is the weightage of Maths in BITSAT?', 'Mathematics has 40 of the 130 questions, which is 120 of the 390 marks, or about 31%. It is the largest part of the paper.'),
        ('How many units are in the BITSAT syllabus?', 'In the BITSAT-2027 brochure, Physics has 18 units, Chemistry 14, Mathematics 12, English Proficiency 4 and Logical Reasoning 2. The unit names are the same as in the 2026 brochure.'),
    ],
    [BROCHURE],
    '<a href="bitsat-syllabus.html">full official syllabus</a> · <a href="how-to-analyse-a-mock-test.html">how to analyse a mock</a> · <a href="practice.html">topic-wise practice</a>',
    published='2026-12-24',
)

# ------------------------------------------------------------------ exam centres, slot booking, hall ticket
CENTRES = [
    ('Andhra Pradesh', 'Rajahmundry, Tirupati, Vijayawada, Visakhapatnam'),
    ('Assam', 'Dibrugarh, Guwahati, Jorhat'),
    ('Bihar', 'Patna'),
    ('Chhattisgarh', 'Bhilai, Raipur'),
    ('Delhi', 'New Delhi'),
    ('Goa', 'K K Birla Goa Campus of BITS'),
    ('Gujarat', 'Ahmedabad, Rajkot, Surat'),
    ('Haryana', 'Faridabad'),
    ('Himachal Pradesh', 'Hamirpur'),
    ('Jammu and Kashmir', 'Jammu'),
    ('Jharkhand', 'Dhanbad, Ranchi'),
    ('Karnataka', 'Belagavi (Belgaum), Bengaluru, Kalaburagi (Gulbarga), Mangaluru (Mangalore), Mysuru (Mysore), Shivamogga (Shimoga), Udupi'),
    ('Kerala', 'Ernakulam, Kollam'),
    ('Madhya Pradesh', 'Bhopal, Gwalior, Indore, Jabalpur'),
    ('Maharashtra', 'Amravati, Chhatrapati Sambhaji Nagar, Kolhapur, Mumbai, Nagpur, Pune'),
    ('Mizoram', 'Aizawl'),
    ('Odisha', 'Bhubaneswar, Rourkela'),
    ('Punjab', 'Bathinda, Jalandhar, Mohali, Patiala'),
    ('Rajasthan', 'Ajmer, Jaipur, Jodhpur, Kota, Pilani Campus of BITS, Sikar, Udaipur'),
    ('Tamil Nadu', 'Chennai, Coimbatore, Tiruchirappalli'),
    ('Telangana', 'Hyderabad Campus of BITS, Hyderabad, Karimnagar, Warangal'),
    ('Uttar Pradesh', 'Agra, Bareilly, Ghaziabad, Kanpur, Lucknow, Noida, Prayagraj, Varanasi'),
    ('Uttarakhand', 'Haldwani'),
    ('West Bengal', 'Asansol, Kolkata, Siliguri'),
    ('<b>Outside India</b>', 'Dubai Campus of BITS (UAE), Kathmandu (Nepal), Salmiya (Kuwait)'),
]
assert sum(len(c.split(', ')) for _, c in CENTRES) == 75
page(
    'bitsat-exam-centres-and-slot-booking.html',
    'BITSAT Exam Centres, Slot Booking & Hall Ticket (Official)',
    'Every BITSAT 2027 test city by state (75 on the official list), how city allotment and slot booking work, the 2027 hall ticket dates, and what is allowed in the exam hall.',
    'BITSAT Exam Centres by State, Slot Booking and Hall Ticket',
    'The official 2027 list of 75 test cities, the slot booking dates, what happens if you miss them, and the exam-day rules. From the BITSAT-2027 brochure.',
    'BITSAT exam centres, slot booking and hall ticket',
    'Exam centres and slot booking',
    f'''    <p class="lead">The BITSAT-2027 brochure lists <b>75 test cities</b>: 72 in India, plus Dubai, Kathmandu and Kuwait. You give <b>three city preferences</b> in the application and BITS allots one. Later you <b>book a date and slot</b> yourself; if you miss the booking window, the system picks one for you. The <b>hall ticket</b> (BITSAT's admit card) comes a few days before the test.</p>
{STATUS_24}

    <h2 id="steps">From application to exam hall: the steps</h2>
    {table(['What happens', 'In 2027'], [
        ['<b>1.</b> Apply online, give three test-city preferences, pay the fee', 'S1 or both: 28 Dec 2026 to 23 Mar 2027<br>S2 only: 21 Apr to 3 May'],
        ['<b>2.</b> Edit window for mistakes in the form (test city cannot be changed)', 'S1: 29 to 30 Mar<br>S2: 7 May'],
        ['<b>3.</b> Test city allotted and announced', 'S1: 8 Apr<br>S2: 14 May'],
        ['<b>4.</b> Book your test date and slot', 'S1: 8 to 9 Apr<br>S2: 14 to 15 May'],
        ['<b>5.</b> Download the hall ticket', 'S1: from 17 Apr<br>S2: from 24 May'],
        ['<b>6.</b> Take the test', 'S1: 20 to 22 Apr<br>S2: 27 to 29 May'],
    ])}
    <p class="small muted">S1 = Session 1, S2 = Session 2.</p>
    <p class="small muted">BITSAT-2027 brochure, section 8, pages 12 to 13. BITS marks the dates tentative and says exam dates and the number of days may vary across centres.</p>

    <h2 id="centres">BITSAT exam centres by state (2027 list)</h2>
    {table(['State', 'Test cities'], [[s, c] for s, c in CENTRES])}
    <p class="small muted">BITSAT-2027 brochure, section 7, “Test Centers for BITSAT-2027 (Session-1 and Session-2)”, pages 10 to 11. The brochure calls it a tentative list, to be finalised by the number of applications. It also says BITS cannot guarantee a centre in every city, and may move candidates to another centre, including the Pilani, Goa, Hyderabad and Amravati AI+ campuses.</p>
    <p class="note"><b>Changed from the 2026 list.</b> New: Amravati, Bhilai, Faridabad, Kota, Rourkela and Sikar. No longer listed: Jamshedpur and Sambalpur. The list shows Amravati under Maharashtra and does not name the new Amravati AI+ Campus as a separate centre, so go by the centre printed on your hall ticket.</p>

    <h2 id="city">How test-city allotment works</h2>
    <ul>
      <li><b>Three preferences, one allotted.</b> For centres in India you list three cities, and BITS allots one of them. The first preference is not guaranteed.</li>
      <li><b>Kathmandu:</b> you can add two more options in India.</li>
      <li><b>Dubai or Kuwait:</b> you are not asked for any other preference.</li>
      <li><b>Choose carefully.</b> The brochure says no change of test city is allowed in the edit window.</li>
    </ul>

    <h2 id="slot">How slot booking works</h2>
    <ul>
      <li><b>Two slots a day:</b> 9:00 AM to 12:00 noon, and 2:00 PM to 5:00 PM.</li>
      <li><b>You pick the date and slot</b> during the booking window, from what is still available at your allotted centre.</li>
      <li><b>Missed the window?</b> The brochure says the system automatically allots a date and slot, based on your preferences and what is left.</li>
      <li><b>Some centres run only a few days</b>, depending on how many students applied there.</li>
    </ul>
    <p><b>Our advice:</b> book on the first day of the window, and pick the slot you usually take your mocks in. If you practise at 9 AM, book 9 AM. <a href="index.html#mocks">Take a full mock at that time this week →</a></p>

    <h2 id="hall-ticket">Hall ticket (admit card)</h2>
    <ul>
      <li>BITSAT's admit card is called the <b>Hall Ticket</b>. You download it from the BITS admissions website; it is not posted.</li>
      <li>Only candidates with a hall ticket are allowed into the test centre.</li>
      <li>Your exact test centre is printed on it.</li>
      <li><b>Carry your Aadhaar card.</b> The brochure asks that your application details match your Aadhaar; a mismatch can cancel the application.</li>
    </ul>

    <h2 id="rules">Exam-day rules</h2>
    <ul>
      <li><b>No calculators</b>, log tables, phones or any electronic device. Personal belongings are not allowed in the hall.</li>
      <li><b>Bring a pen.</b> A scratch pad for rough work is given at the centre and collected before you leave.</li>
      <li>Your <b>fingerprint and photograph</b> are taken at the test and matched again at admission.</li>
      <li>If you go to the washroom, you go through biometric check and security screening again.</li>
      <li>All questions and instructions are in <b>English only</b>.</li>
    </ul>

    <h2 id="fees">Application fee (2027)</h2>
    {table(['Option', 'Male', 'Female or transgender', 'Dubai or Kuwait (all)'], [
        ['One session', '₹3,600', '₹3,100', '₹7,250'],
        ['Both sessions', '₹5,600', '₹4,600', '₹9,250'],
        ['Add Session 2 later', '₹2,000', '₹1,500', '₹2,000'],
    ], num=(1, 2, 3))}
    <p class="small muted">BITSAT-2027 brochure, page 7. Indian and Nepal centres have the same fee. The fee is non-refundable and non-transferable. The amounts are the same as in 2026.</p>

    <h2 id="hindi">BITSAT exam centre aur slot booking (Hinglish mein)</h2>
    <div lang="hi-Latn">
      <ul>
        <li><b>Kitne centres?</b> 2027 ki list mein 75 shehar: India mein 72, aur Dubai, Kathmandu, Kuwait.</li>
        <li><b>Centre kaise milta hai?</b> Form mein 3 shehar chuno, BITS unmein se ek deta hai. Baad mein shehar badal nahi sakte.</li>
        <li><b>Slot booking?</b> Date aur slot (subah 9–12 ya dopahar 2–5) khud book karo. Booking chhoot gayi toh system khud de dega.</li>
        <li><b>Admit card?</b> Iska naam Hall Ticket hai, website se download hota hai. Saath mein Aadhaar card le jaana.</li>
        <li><b>Calculator?</b> Allowed nahi hai.</li>
      </ul>
    </div>

    {cta('Practise in your exam slot', 'Free full-length BITSAT mock: 130 questions · 3 hours · +3/−1 · bonus round. Take it at the time you plan to book. No login.')}
''',
    [
        ('How many BITSAT exam centres are there?', 'The BITSAT-2027 brochure lists 75 test cities: 72 in India, plus the Dubai campus of BITS, Kathmandu (Nepal) and Kuwait. It calls the list tentative, to be finalised by the number of applications. The 2026 list had 71.'),
        ('Which BITSAT exam centres are in Kerala, Bihar, Odisha and West Bengal?', 'In the 2027 list: Kerala has Ernakulam and Kollam; Bihar has Patna; Odisha has Bhubaneswar and Rourkela; West Bengal has Asansol, Kolkata and Siliguri.'),
        ('How does BITSAT slot booking work?', 'After BITS allots your test city, you book a test date and one of two daily slots (9 AM to 12 noon, or 2 PM to 5 PM) during a short booking window. For 2027 the brochure gives 8 to 9 April for Session 1 and 14 to 15 May for Session 2.'),
        ('What happens if I miss BITSAT slot booking?', 'The BITSAT-2027 brochure says that if you do not book in the given period, the system automatically allots a test date and slot based on your preferences and the slots still available.'),
        ('When is the BITSAT admit card released?', 'BITSAT calls it the Hall Ticket. For 2027 the brochure says it can be downloaded from 17 April for Session 1 and from 24 May for Session 2, until the exam date. BITS marks these dates tentative.'),
        ('Is a calculator allowed in BITSAT?', 'No. The brochure prohibits calculators, log tables, mobile phones and other electronic devices. A scratch pad for rough work is provided at the centre; bring your own pen.'),
        ('Can I change my BITSAT test city?', 'According to the BITSAT-2027 brochure, no. Test city preferences cannot be changed in the edit window, so choose your three cities carefully when you apply.'),
        ('What should I carry to the BITSAT exam centre?', 'Your hall ticket, your Aadhaar card (your application details should match it) and a pen. Personal belongings and electronic devices are not allowed in the hall.'),
    ],
    [BROCHURE],
    '<a href="bitsat-2027-dates.html">BITSAT 2027 dates</a> · <a href="bitsat-exam-pattern.html">exam pattern and marking</a> · <a href="bitsat-score-percentile-rank.html">score, percentile and rank</a>',
    published='2026-12-24',
)

# ------------------------------------------------------------------ score, percentile, rank, iterations
page(
    'bitsat-score-percentile-rank.html',
    'BITSAT Score, Percentile & Rank: How BITS Makes the Merit List',
    'Is BITSAT percentile based? No. How the BITSAT score works, which score counts if you take it twice, the official tie-break rules, and how admission iterations work.',
    'BITSAT Score vs Percentile vs Rank: What BITS Actually Uses',
    'BITSAT uses your score, not a percentile. The official tie-break order, which of two attempts counts, and how iterations fill seats.',
    'BITSAT score, percentile and rank: how the merit list is made',
    'Score, percentile and rank',
    f'''    <p class="lead"><b>BITSAT uses your score, not a percentile.</b> The official brochure says the merit list is prepared from BITSAT scores. It mentions no percentile, no normalisation and no all-India rank. If you take the test twice, <b>the higher of your two scores counts</b>. Ties are broken by your Mathematics score, then Physics, then Chemistry.</p>
{STATUS_24}

    <h2 id="score">Your score: shown on screen at the end</h2>
    <p>The brochure says that when you finish, the computer shows the number of correct and wrong answers and your score. You must type that score into the test window before you can log out. A score report is posted on the BITS admissions website a few days later.</p>
    <p>One detail worth knowing: after all sessions, an expert panel reviews questions that candidates reported at the centre. If a question is found ambiguous or incorrect, “appropriate credit is awarded to all affected candidates”.</p>
    <div class="example"><div class="tag">Worked example</div>
      <p>88 right, 23 wrong, 19 blank: 88 × 3 − 23 × 1 = 264 − 23 = <b>241 out of 390</b>. That number is your BITSAT score. Nothing converts it into a percentile.</p></div>

    <h2 id="percentile">Is BITSAT percentile based?</h2>
    <p>No. The BITSAT-2027 brochure describes no percentile and no normalisation between sessions or slots. The official cutoffs are published as scores out of 390. JEE Main is different: it converts marks into a percentile-based NTA score.</p>
    <p>So "BITSAT percentile calculators" and "99 percentile marks" tables are made by the websites that publish them. They are not official, and BITS does not use them for admission.</p>

    <h2 id="rank">Is there a BITSAT rank?</h2>
    <p>BITS ranks applicants by <b>merit position</b>, built from their BITSAT scores. The brochure describes no all-India rank card, and the official cutoff list is in scores. So "marks vs rank" charts and rank predictors are estimates by the sites that make them.</p>
    <p>To judge a score, compare it with last year's official closing scores. On the 2026-27 list, a score of <b>250</b> was at or above the cutoff for 35 of 50 programme and campus options, and <b>300</b> for 49 of 50, everything except Computer Science at Pilani (308). <a href="bitsat-cutoff.html#lookup">Check any score against the official list →</a></p>

    <h2 id="two-attempts">Taking BITSAT twice: which score counts?</h2>
    <blockquote>“For a candidate who has appeared twice (in Session-1 and Session-2 both) in BITSAT-2027 and then seeks admission to any of the First Degree programmes at BITS Pilani, the higher of the two scores will be considered for admission.”</blockquote>
    <p>A second attempt cannot pull your result down. If Session 1 goes badly, Session 2 is a clean second chance. <a href="bitsat-exam-centres-and-slot-booking.html#fees">What a second session costs →</a></p>

    <h2 id="tie">Same score as someone else? The official tie-break</h2>
    <p>The brochure breaks ties in this order:</p>
    <ol>
      <li>Your <b>Mathematics</b> score in BITSAT (Biology for B.Pharm, B.E. Environmental and Sustainability, and M.Sc. Biological Sciences with PCB).</li>
      <li>Then your <b>Physics</b> score.</li>
      <li>Then your <b>Chemistry</b> score.</li>
      <li>Then your <b>total positive aggregate marks</b> in BITSAT.</li>
      <li>Then preference to the <b>female candidate</b>.</li>
      <li>Then the candidate with the <b>older application</b>.</li>
    </ol>
    <div class="example"><div class="tag">Worked example</div>
      <p>Two students both score 280. A has 96 in Maths, B has 90. A is placed higher, whatever their Physics scores. Only if the Maths scores were equal would Physics decide.</p>
      <p>Our reading of step 4, “total positive aggregate marks”: the marks from correct answers before the negatives are taken off. The brochure does not define it further.</p></div>

    <h2 id="iterations">From score to seat: what an iteration is</h2>
    <p>Taking the test is not enough. You must also fill the admission form with your class 12 marks and programme preferences. BITS then offers seats in rounds called <b>iterations</b>. Each one gives seats to students on the waitlist as other students decline or withdraw.</p>
    {table(['Step (2027)', 'Date'], [
        ['Apply for admission with class 12 marks and programme preferences', '3 May to 8 June 2027'],
        ['Edit marks and preferences', '11 to 12 June'],
        ['Iteration I: admit list and waitlist', '17 June'],
        ['Accept the offer and pay the fee or advance', 'To be announced'],
        ['Later iterations', 'To be announced on the admissions website'],
    ])}
    <p class="small muted">BITSAT-2027 brochure, section 8, page 12 (tentative dates). For a sense of the pace: in 2026 there were six planned iterations from 20 June to 10 August, and two more if required.</p>

    <h2 id="hindi">BITSAT score, percentile aur rank (Hinglish mein)</h2>
    <div lang="hi-Latn">
      <ul>
        <li><b>Percentile hota hai?</b> Nahi. BITSAT mein seedha score count hota hai (390 mein se). Percentile JEE Main mein hota hai.</li>
        <li><b>Do baar diya toh?</b> Dono mein se jo score zyada hai, wahi count hoga.</li>
        <li><b>Same score ho toh?</b> Pehle Maths ka score dekha jaata hai, phir Physics, phir Chemistry.</li>
        <li><b>Iteration kya hai?</b> Admission ke round. Har round mein waitlist wale students ko seat milti hai.</li>
      </ul>
    </div>

    {cta('See your own score on the real scale', 'Free full-length BITSAT mock, scored out of 390 the official way, with a check against last year’s cutoffs. No login.')}
''',
    [
        ('Is BITSAT percentile based?', 'No. The official BITSAT-2027 brochure says the merit list is prepared from BITSAT scores. It mentions no percentile and no normalisation, and the official cutoffs are published as scores out of 390.'),
        ('Is there a rank in BITSAT?', 'BITS places applicants in a merit position based on their BITSAT scores, but the brochure describes no all-India rank card, and the official cutoffs are scores, not ranks. Rank predictors and marks-vs-rank charts online are estimates.'),
        ('Which score counts if I take BITSAT twice?', 'The higher of the two. The BITSAT-2027 brochure says that for a candidate who appeared in both Session 1 and Session 2, the higher of the two scores will be considered for admission.'),
        ('What happens if two students have the same BITSAT score?', 'The brochure breaks ties by the BITSAT Mathematics score (Biology for some programmes), then Physics, then Chemistry, then total positive aggregate marks, then preference to the female candidate, and then the older application.'),
        ('What is an iteration in BITS admission?', 'An iteration is a round of seat offers. After students apply with class 12 marks and preferences, BITS announces an admit list and a waitlist in Iteration I, then fills seats from the waitlist in later iterations. For 2027 the brochure gives 17 June for Iteration I and says later iterations will be announced on the admissions website. In 2026 there were six planned iterations from June to August, and two more if required.'),
        ('When is the BITSAT result declared?', 'Your score appears on screen as soon as you finish the test. The brochure says a score report is available on the BITS admissions website a few days after the test.'),
        ('Is 300 a good score in BITSAT?', 'Yes. On the official 2026-27 cutoff list, 300 was at or above the cutoff for 49 of the 50 programme and campus options. The only one above it was Computer Science at Pilani, which closed at 308. Cutoffs change every year.'),
        ('Is 250 a good score in BITSAT?', 'It is a solid score. On the official 2026-27 list, 250 was at or above the cutoff for 35 of the 50 programme and campus options. Computer Science closed at 272 to 308 depending on the campus.'),
    ],
    [BROCHURE],
    '<a href="bitsat-cutoff.html">official cutoffs and score lookup</a> · <a href="bitsat-exam-centres-and-slot-booking.html">exam centres and slot booking</a> · <a href="what-is-bitsat.html">how BITSAT works</a>',
    published='2026-12-24',
)
