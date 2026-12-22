#!/usr/bin/env python3
"""Builds the fact pages added on 16 Dec 2026 (eligibility, previous year papers,
BITSAT vs JEE Main, what is BITSAT) into public/.

Every fact comes from one of two official documents, read on 16 Dec 2026:
  - BITSAT-2026 brochure (BITS Pilani), pages 2-18
  - JEE (Main) 2027 Information Bulletin (NTA)
The header and footer are copied from public/bitsat-syllabus.html so the pages
stay in step with the rest of the site. The FAQ on each page and its FAQPage
structured data are generated from the same list, so they can never disagree.

Run:  python3 tools/build_guides.py
"""
import html, json, os, re

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public')
SITE = 'https://bitsatprep.com/'
BROCHURE = 'https://admissions.bits-pilani.ac.in/FD/downloads/BITSAT-2026_Brochure.pdf'
OFFICIAL = 'https://admissions.bits-pilani.ac.in/'
JEE_BULLETIN = 'https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610241890224107.pdf'
TODAY_ISO, TODAY = '2026-12-16', '16 December 2026'

tpl = open(os.path.join(ROOT, 'bitsat-syllabus.html'), encoding='utf-8').read()
HEADER = re.search(r'<header class="site-header".*?</header>', tpl, re.S).group(0)
FOOTER = tpl[tpl.index('<footer class="site-footer">'):]
THEME = re.search(r'<script>\(function\(\)\{var t;.*?</script>', tpl).group(0)
CSS_TAG = re.search(r'assets/css/site\.css\?v=[0-9a-z]+', tpl).group(0)


def table(head, rows, num=()):
    th = ''.join('<th%s>%s</th>' % (' class="num"' if i in num else '', h) for i, h in enumerate(head))
    body = ''.join('<tr>' + ''.join('<td%s>%s</td>' % (' class="num"' if i in num else '', c) for i, c in enumerate(r)) + '</tr>' for r in rows)
    return '<div class="table-scroll"><table class="data"><thead><tr>%s</tr></thead><tbody>%s</tbody></table></div>' % (th, body)


def strip(s):
    return html.unescape(re.sub(r'<[^>]+>', '', s))


def page(slug, title, desc, og_title, og_desc, h1, crumb, body, faq, cites, nxt):
    url = SITE + slug
    article = {
        '@context': 'https://schema.org', '@type': 'Article', 'headline': strip(title), 'description': desc,
        'datePublished': TODAY_ISO, 'dateModified': TODAY_ISO, 'inLanguage': 'en-IN',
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
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700;12..96,800&display=swap" rel="stylesheet">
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

{HEADER}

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


STATUS = f'''<p class="note"><b>How current is this?</b> Checked on {TODAY}. BITS Pilani had not yet published the BITSAT-2027 brochure; its admissions site said the 2027 application would begin in December 2026. Everything below is from the <a href="{BROCHURE}" rel="noopener">BITSAT-2026 brochure</a>, the latest official one. Rules usually carry over, but confirm on <a href="{OFFICIAL}" rel="noopener">admissions.bits-pilani.ac.in</a> before you apply.</p>'''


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
    f'''    <p class="lead">To get admission through BITSAT you need <b>75% aggregate in Physics, Chemistry and Mathematics</b> in class 12, with <b>at least 60% in each</b> of the three. You must be taking class 12 in the exam year or have passed it the year before. Your class 12 marks only decide whether you are eligible. The merit list is made from your BITSAT score alone.</p>
    {STATUS}

    <h2 id="summary">BITSAT eligibility at a glance</h2>
    {table(['Rule', 'What the BITSAT-2026 brochure says'], [
        ['Class 12', 'Passed under the 10+2 system from a recognised Central or State board, or an equivalent qualification'],
        ['Subjects', 'At least five subjects: Physics, Chemistry, Mathematics, one language and one more subject'],
        ['Aggregate marks', '75% aggregate in Physics, Chemistry and Mathematics'],
        ['Marks in each subject', 'At least 60% in each of Physics, Chemistry and Mathematics'],
        ['Theory and practical', 'Both count when the percentages are worked out'],
        ['Year of class 12', 'Appearing in the exam year, or passed the year before. Earlier pass-outs are not eligible'],
        ['Attempts', 'At most two in the same year: Session 1 and Session 2. The higher score counts'],
        ['Age limit', 'The eligibility section does not mention one'],
        ['Merit list', 'Made from the BITSAT score only, for candidates who meet the class 12 rule'],
    ])}
    <p class="small muted">Source: BITSAT-2026 brochure, section 3 "Eligibility Criteria" and section 5 "Details of BITSAT-2026" (pages 4 to 6).</p>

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
    <p>For BITSAT-2026 the brochure allowed two groups: students appearing for class 12 in 2026, and students who passed class 12 in 2025. Students who passed in 2024 or earlier were not eligible.</p>
    {table(['When you passed class 12', 'BITSAT-2026 (official)', 'BITSAT-2027 if the rule is unchanged'], [
        ['Appearing in the exam year', 'Eligible (class 12 in 2026)', 'Eligible (class 12 in 2027)'],
        ['Passed one year before', 'Eligible (passed in 2025)', 'Eligible (passed in 2026)'],
        ['Passed two or more years before', 'Not eligible (2024 or earlier)', 'Not eligible (2025 or earlier)'],
    ])}
    <p>So one drop year is allowed. Two are not. The last column is our reading of last year's rule, not an announcement: wait for the 2027 brochure to confirm it.</p>
    <p><b>Improvement exams.</b> A student who has passed class 12 may reappear for improvement in specific subjects, as long as the result is available by the deadline BITS sets for submitting marks. If you took class 12 more than once, only your latest performance is considered, and your "Pass" status must stay unchanged.</p>

    <h2 id="programme">Subjects needed for each programme</h2>
    {table(['Programme', 'Class 12 subjects', 'Marks rule'], [
        ['All B.E. programmes except Environmental and Sustainability Engg., and all M.Sc. programmes except Biological Sciences', 'Physics, Chemistry, Mathematics', '75% aggregate in PCM, 60% in each'],
        ['B.Pharm., B.E. Environmental and Sustainability Engg., M.Sc. Biological Sciences', 'Physics, Chemistry and Biology or Mathematics', '75% aggregate in PCB or PCM, 60% in each'],
    ])}
    <p>PCB students answer Biology in place of Mathematics in Part IV of the test. The brochure adds that students entering through PCB should have mathematics proficiency at class 10 level.</p>
    <p><b>Other boards.</b> Students from the Cambridge (CAIE) board must have done the required subjects at A Level. IB students must have done them at Higher Level.</p>

    <h2 id="not">Who cannot apply</h2>
    <ul>
      <li>Students who passed class 12 two or more years before the exam year.</li>
      <li>Students already enrolled in any programme at a BITS campus.</li>
      <li>Students who miss either marks check: 75% aggregate, or 60% in any one of the three subjects.</li>
    </ul>

    <h2 id="merit">Do class 12 marks affect your rank?</h2>
    <p>No. The brochure says admissions are made purely on merit, and the merit position is based on the BITSAT score. Class 12 marks are a gate you must pass, not part of the score.</p>
    <p>If two candidates have the same BITSAT score, the tie is broken in this order: higher Mathematics score (Biology for PCB candidates), then Physics, then Chemistry.</p>
    <p><b>Board toppers.</b> The 2026 brochure also offered direct admission to first-rank students of State and Central boards, to the programme of their choice, whatever their BITSAT score.</p>

    {cta('Eligible? Then the score is what matters', 'Free full-length BITSAT mock: 130 questions · 3 hours · +3/−1 · bonus round · full analysis. No login.')}
    <p>See what score each programme needed last year: <a href="bitsat-cutoff.html">official BITSAT cutoffs and good score →</a></p>
''',
    [
        ('Is 75% in class 12 compulsory for BITSAT?', 'Yes. The BITSAT-2026 brochure requires 75% aggregate in Physics, Chemistry and Mathematics (or Biology for B.Pharm.) in class 12, and at least 60% in each of the three subjects. The 75% is on these three subjects, not on your overall percentage.'),
        ('Can droppers give BITSAT?', 'One-year droppers can. For BITSAT-2026, students who passed class 12 in 2025 were eligible, and students who passed in 2024 or earlier were not. If the rule is unchanged, BITSAT-2027 will be open to students who passed in 2026 or are appearing in 2027. Confirm in the 2027 brochure.'),
        ('Is there an age limit for BITSAT?', 'The eligibility section of the BITSAT-2026 brochure does not mention an age limit. The limit is on the year you passed class 12: the exam year or the year before.'),
        ('How many attempts are allowed in BITSAT?', 'In BITSAT-2026 a candidate could appear at most twice in the same year, once in Session 1 and once in Session 2. The higher of the two scores was used for admission. Because of the class 12 year rule, a student can take BITSAT in at most two years.'),
        ('Can PCB students give BITSAT?', 'Yes, for B.Pharm., B.E. Environmental and Sustainability Engineering and M.Sc. Biological Sciences. They need 75% aggregate in Physics, Chemistry and Biology with 60% in each, and they answer Biology in place of Mathematics in the test.'),
        ('Are class 12 marks added to the BITSAT score?', 'No. Class 12 marks only decide eligibility. The merit list is made from the BITSAT score alone.'),
        ('Can I get into BITS without BITSAT?', 'For the first-degree programmes at Pilani, Goa and Hyderabad, admission is through the BITSAT score. The BITSAT-2026 brochure lists one exception: first-rank students of State and Central boards were offered direct admission. International students have a separate route listed on the official site. BITS warns that no agent or third party can offer admission.'),
    ],
    [BROCHURE],
    '<a href="bitsat-2027-dates.html">BITSAT 2027 dates and registration</a> · <a href="bitsat-exam-pattern.html">exam pattern and marking</a> · <a href="what-is-bitsat.html">what is BITSAT</a>',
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
    <p class="note"><b>How we checked.</b> Read on {TODAY}: the <a href="{BROCHURE}" rel="noopener">BITSAT-2026 brochure</a> (the latest official one) and the BITSAT section of the <a href="{OFFICIAL}" rel="noopener">official admissions site</a>. That section linked to the brochure, the advertisement, the syllabus and the admission modality. We found no question papers and no answer keys there.</p>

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
        ('Does BITS Pilani release BITSAT previous year question papers?', f'No official paper exists. The BITSAT-2026 brochure says questions are picked at random from a large question bank and different candidates get different question sets. When we checked the official admissions site on {TODAY}, its BITSAT section had no question papers or answer keys.'),
        ('Where can I download the BITSAT question paper PDF?', 'Any BITSAT question paper PDF online is a memory-based reconstruction made by a coaching site or publisher, not a paper released by BITS. It can show you the style of questions, but its wording and answer key are not official.'),
        ('Are BITSAT questions repeated from previous years?', 'Not publicly verified. BITS says only that questions come from a large question bank. It does not publish how the bank is built or whether questions repeat across years, so do not plan your preparation around repeats.'),
        ('Is there an official BITSAT mock test?', f'We did not find an official mock or sample test linked in the BITSAT section of the official admissions site on {TODAY}. Check admissions.bits-pilani.ac.in closer to the exam. The mock tests on BitsatPrep are independent practice tests, not official ones.'),
        ('Are JEE Main previous year papers enough for BITSAT?', 'They help for Physics, Chemistry and Mathematics, and they are official papers. But JEE Main has no English Proficiency or Logical Reasoning, which are 30 of the 130 BITSAT questions, and BITSAT gives about 83 seconds a question against about 144 in JEE Main. You still need full-length BITSAT-pattern practice.'),
        ('Can I get a BITSAT sample paper PDF from BitsatPrep?', 'Our tests run online, not as PDFs, because the timer, the bonus round and the analysis are the point. They are free and need no login.'),
    ],
    [BROCHURE, JEE_BULLETIN],
    '<a href="bitsat-exam-pattern.html">exam pattern and marking</a> · <a href="bitsat-preparation-strategy.html">how to prepare for BITSAT</a> · <a href="bitsat-study-plan.html">30 and 60-day study plan</a>',
)

# ------------------------------------------------------------------ BITSAT vs JEE Main
vs_rows = [
    ['Conducted by', 'BITS Pilani', 'National Testing Agency (NTA)'],
    ['Leads to', 'First-degree programmes at BITS Pilani: Pilani, Goa and Hyderabad campuses', 'NITs, IIITs, other centrally funded institutes; also the eligibility test for JEE Advanced'],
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
    <p class="note"><b>Sources.</b> BITSAT column: the <a href="{BROCHURE}" rel="noopener">BITSAT-2026 brochure</a>, the latest official one on {TODAY} (the 2027 brochure was not yet out). JEE Main column: NTA's <a href="{JEE_BULLETIN}" rel="noopener">JEE (Main) 2027 Information Bulletin</a>, Paper 1 (B.E./B.Tech.).</p>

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
        ['BITSAT 2027', 'Not announced', 'Not announced'],
        ['For reference: BITSAT 2026', '15 to 16 April 2026', '25 to 27 May 2026'],
    ])}
    <p>JEE Main 2027 Session 2 ends on 7 April. Last year BITSAT Session 1 was on 15 to 16 April. If BITSAT 2027 keeps similar dates, you would have about a week after JEE Main to switch to BITSAT pace, so start timed BITSAT mocks earlier. This is last year's pattern, not a prediction. <a href="bitsat-2027-dates.html">BITSAT 2027 dates →</a></p>

    {cta('Feel the difference in one sitting', 'Free BITSAT mock: 130 questions in 3 hours, +3/−1, English and Logical Reasoning, bonus round. Full analysis. No login.')}
''',
    [
        ('Is BITSAT harder than JEE Main?', 'There is no official difficulty rating for either test. What the official documents show is that BITSAT has 130 questions in 3 hours, about 83 seconds each, while JEE Main has 75 questions in 3 hours, about 144 seconds each. BITSAT is the faster test. JEE Main includes 15 numerical-answer questions with no options.'),
        ('Is the BITSAT syllabus the same as the JEE Main syllabus?', 'Physics, Chemistry and Mathematics are at class 11 and 12 level in both. BITSAT also has English Proficiency (10 questions) and Logical Reasoning (20 questions), which JEE Main Paper 1 does not have. Compare the unit lists for exact differences.'),
        ('Can I get into BITS Pilani with my JEE Main score?', 'No. Admission to the first-degree programmes at the Pilani, Goa and Hyderabad campuses is based on the BITSAT score, according to the official BITSAT brochure. JEE Main scores are not used.'),
        ('How many questions are in BITSAT and JEE Main?', 'BITSAT has 130 questions for 390 marks: Physics 30, Chemistry 30, English Proficiency 10, Logical Reasoning 20 and Mathematics 40. JEE Main Paper 1 has 75 questions for 300 marks: 25 each in Mathematics, Physics and Chemistry.'),
        ('What is the marking scheme of BITSAT and JEE Main?', 'BITSAT gives +3 for a correct answer and −1 for a wrong one. JEE Main gives +4 for a correct answer and −1 for a wrong one, in both its multiple-choice and numerical sections. Unanswered questions get 0 in both.'),
        ('Can I prepare for BITSAT and JEE Main together?', 'Yes. JEE Main preparation covers most of the Physics, Chemistry and Mathematics. For BITSAT, add full-length 130-question mocks for speed, and regular practice in English and Logical Reasoning, which are 90 of the 390 marks.'),
        ('Is BITSAT conducted in Hindi?', 'No. The BITSAT-2026 brochure says all questions and instructions are in English only. JEE Main 2027 is offered in 13 languages.'),
    ],
    [BROCHURE, JEE_BULLETIN],
    '<a href="bitsat-exam-pattern.html">BITSAT exam pattern in detail</a> · <a href="bitsat-preparation-strategy.html">how to prepare for BITSAT</a> · <a href="bitsat-cutoff.html">official cutoffs</a>',
)

# ------------------------------------------------------------------ what is BITSAT
page(
    'what-is-bitsat.html',
    'What is BITSAT? Full Form, Colleges, Courses & How It Works',
    'BITSAT is the BITS Admission Test, the computer-based entrance exam for BITS Pilani (Pilani, Goa, Hyderabad). Full form, courses, pattern, process and scholarships.',
    'What is BITSAT? The Whole Exam Explained in Plain Words',
    'Full form, which campuses and courses, how the test and admission process work, and scholarships. From the official BITS brochure.',
    'What is BITSAT? Full form, colleges, courses and how it works',
    'What is BITSAT',
    f'''    <p class="lead"><b>BITSAT is the BITS Admission Test</b>: a computer-based entrance exam run by BITS Pilani for its first-degree programmes (B.E., B.Pharm. and M.Sc.) at the Pilani, K K Birla Goa and Hyderabad campuses. It is BITS Pilani's own test, separate from JEE. It has 130 multiple-choice questions in 3 hours, and you can take it up to twice in a year.</p>
    {STATUS}

    <h2 id="glance">BITSAT at a glance</h2>
    {table(['', ''], [
        ['Full form', 'BITS Admission Test. BITS is the Birla Institute of Technology and Science, Pilani'],
        ['Conducted by', 'BITS Pilani itself'],
        ['Used for', 'Admission to the Integrated First Degree programmes: B.E., B.Pharm. and M.Sc.'],
        ['Campuses', 'Pilani, K K Birla Goa and Hyderabad'],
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
    <p>BITSAT is for BITS Pilani only. The brochure covers its three campuses in India: Pilani (Rajasthan), K K Birla Goa and Hyderabad.</p>
    <p>BITS Pilani is a <b>private</b> institute. The brochure describes it as a Deemed to be University, recognised as an Institution of Eminence by the Ministry of Education, Government of India.</p>

    <h2 id="courses">Courses you can get through BITSAT</h2>
    {table(['Campus', 'B.E.', 'Other first-degree programmes'], [
        ['Pilani', 'Chemical, Civil, Computer Science, Electrical and Electronics, Electronics and Instrumentation, Electronics and Communication, Mathematics and Computing, Mechanical, Manufacturing, Environmental and Sustainability, Pharmaceutical Engg.', 'B.Pharm.; M.Sc. Biological Sciences, Chemistry, Economics, Mathematics, Physics, Semiconductor and Nanoscience; M.Sc. General Studies'],
        ['K K Birla Goa', 'Chemical, Computer Science, Electronics and Communication, Electrical and Electronics, Electronics and Instrumentation, Electronics and Computer, Mathematics and Computing, Mechanical, Environmental and Sustainability', 'M.Sc. Biological Sciences, Chemistry, Economics, Mathematics, Physics, Semiconductor and Nanoscience'],
        ['Hyderabad', 'Chemical, Civil, Computer Science, Electronics and Communication, Electrical and Electronics, Electronics and Instrumentation, Mathematics and Computing, Mechanical, Environmental and Sustainability, Pharmaceutical Engg.', 'B.Pharm.; M.Sc. Biological Sciences, Chemistry, Economics, Mathematics, Physics, Semiconductor and Nanoscience'],
    ])}
    <p class="small muted">From the BITSAT-2026 brochure, page 2. The list can change each year.</p>
    <p><b>The M.Sc. dual degree.</b> Students who join an M.Sc. programme can apply for a dual degree in engineering after the first year. The brochure says it is given by competition, on performance at BITS at the end of the first year. So an M.Sc. seat can lead to a B.E. as well. Last year's score for each programme: <a href="bitsat-cutoff.html">official cutoffs →</a></p>

    <h2 id="process">How BITSAT works, step by step</h2>
    <p>The steps below are from the 2026 brochure, with last year's dates as an example. The 2027 dates were not announced on {TODAY}.</p>
    {table(['Step', 'What happens', 'In 2026'], [
        ['1', 'Apply online on the official site and pay the fee. Choose Session 1, or both', '15 Dec 2025 to 19 Mar 2026'],
        ['2', 'BITS allots your test city (you give three preferences)', '28 March'],
        ['3', 'Book your test date and slot. If you do not, the system picks one for you', '29 to 31 March'],
        ['4', 'Download the hall ticket', 'From 10 April'],
        ['5', 'Take the test. Your score appears on screen at the end', 'Session 1: 15 to 16 April. Session 2: 25 to 27 May'],
        ['6', 'Fill a second form: class 12 marks and your programme preferences', '29 April to 3 June'],
        ['7', 'Iteration 1: admit list and waitlist. Accept and pay to hold the seat', '20 June'],
        ['8', 'More iterations fill seats from the waitlist', '1 July to late August'],
        ['9', 'Report to campus; classes begin', 'Late July; 3 August'],
    ])}
    <p class="note"><b>Do not miss step 6.</b> Taking BITSAT is not enough. Candidates who do not submit class 12 marks and programme preferences in the second form are not considered, whatever their score.</p>

    <h2 id="day">On the test day</h2>
    <ul>
      <li><b>Two slots a day.</b> In 2026: 9:00 AM to 12:00 noon, and 2:00 PM to 5:00 PM.</li>
      <li><b>No calculators</b>, log tables, phones or other devices. A scratch pad for rough work is given at the centre.</li>
      <li><b>Carry your hall ticket and Aadhaar card.</b> Your fingerprint and photograph are taken at the centre.</li>
      <li><b>One clock for the whole paper.</b> You can move between parts and change answers among the 130 questions.</li>
      <li><b>Your score is shown on screen when you finish.</b> A score report follows on the website a few days later.</li>
    </ul>

    <h2 id="scholarship">Scholarships</h2>
    <p>The brochure says about 25% of first-degree students get a tuition fee waiver of 10% to 100% each year:</p>
    {table(['Scheme', 'Who', 'Waiver'], [
        ['Merit', 'Top 2% of students', '100% of tuition fee'],
        ['Merit', 'Next 1%', '50%'],
        ['Merit-cum-need', 'Top 5%', '100%'],
        ['Merit-cum-need', 'Next 2%', '50%'],
        ['Merit-cum-need', 'Next 5%', '25%'],
        ['Merit-cum-need', 'Next 10%', '10%'],
    ])}
    <p class="small muted">BITSAT-2026 brochure, section 12. Awards are for one semester at a time and continue based on performance and need. The admission fee is not waived.</p>

    <h2 id="hindi">BITSAT kya hai? (Hinglish mein)</h2>
    <div lang="hi-Latn">
      <p><b>BITSAT ka full form</b> hai BITS Admission Test. Yeh BITS Pilani ka apna entrance exam hai, jisse Pilani, Goa aur Hyderabad campus ke B.E., B.Pharm. aur M.Sc. programmes mein admission milta hai. Yeh JEE se alag exam hai.</p>
      <ul>
        <li><b>Exam kaisa hota hai?</b> Computer par, test centre mein. 130 questions, 3 ghante. Sahi jawab par +3, galat par −1.</li>
        <li><b>Kaun de sakta hai?</b> Class 12 mein Physics, Chemistry aur Maths mein 75% aggregate, aur har subject mein kam se kam 60%.</li>
        <li><b>Kitni baar?</b> Ek saal mein do baar (Session 1 aur Session 2). Zyada wala score count hota hai.</li>
        <li><b>Kab hota hai?</b> 2026 mein Session 1 April mein aur Session 2 May mein tha. 2027 ki dates abhi announce nahi hui hain ({TODAY} tak).</li>
        <li><b>Paper kis language mein?</b> Sirf English mein.</li>
      </ul>
    </div>

    {cta('See what the test feels like', 'Free full-length BITSAT mock: 130 questions · 3 hours · +3/−1 · bonus round · instant analysis. No login.')}
''',
    [
        ('What is the full form of BITSAT?', 'BITSAT stands for BITS Admission Test. BITS is the Birla Institute of Technology and Science, Pilani. It is a computer-based test conducted by BITS Pilani for admission to its first-degree programmes.'),
        ('BITSAT is for which college?', 'BITSAT is the entrance test for BITS Pilani. The official brochure covers admission to its Pilani, K K Birla Goa and Hyderabad campuses, for B.E., B.Pharm. and M.Sc. programmes.'),
        ('Is BITS Pilani a government or private college?', 'BITS Pilani is a private institute. The official brochure describes it as a Deemed to be University, recognised as an Institution of Eminence by the Ministry of Education, Government of India.'),
        ('Is BITSAT online or offline?', 'BITSAT is a computer-based online test, but you take it at a test centre, not at home. In 2026 the brochure listed 72 tentative test cities, including Dubai, Kathmandu and Kuwait.'),
        ('How many questions and marks are there in BITSAT?', 'BITSAT has 130 multiple-choice questions for 390 marks: Physics 30, Chemistry 30, English Proficiency 10, Logical Reasoning 20 and Mathematics (or Biology) 40. Each right answer gets 3 marks and each wrong answer loses 1. There are 12 optional bonus questions for students who answer all 130 in time.'),
        ('Is BITSAT the same as JEE?', 'No. BITSAT is run by BITS Pilani and is used only for BITS admissions. JEE Main is run by the National Testing Agency for NITs, IIITs and other institutes. BITS does not use JEE scores for these programmes.'),
        ('How many students take BITSAT, and how many seats are there?', 'Not publicly verified. The BITSAT-2026 brochure does not give the number of applicants or seats. Treat figures on other websites as estimates unless they cite BITS.'),
        ('When is BITSAT held?', f'In 2026, Session 1 was on 15 to 16 April and Session 2 on 25 to 27 May. The BITSAT 2027 dates had not been announced on {TODAY}.'),
    ],
    [BROCHURE],
    '<a href="bitsat-eligibility.html">BITSAT eligibility</a> · <a href="bitsat-vs-jee-main.html">BITSAT vs JEE Main</a> · <a href="bitsat-preparation-strategy.html">how to prepare</a>',
)


# ------------------------------------------------------------------ English and Logical Reasoning (added 22 Dec 2026)
# Facts: BITSAT-2026 brochure (pattern, Annexure-1 syllabus units, bonus questions). Advice is labelled as advice.
TODAY_ISO, TODAY = '2026-12-22', '22 December 2026'
P = 'practice.html?s='
def tl(s, t, name): return f'<a href="{P}{s}&amp;t={t}">{name}</a>'
STATUS_22 = f'''<p class="note"><b>How current is this?</b> Checked on {TODAY}. BITS Pilani has not yet published the BITSAT-2027 brochure; its admissions site says the 2027 application form will be live by 23 December 2026 (tentative). Everything below is from the <a href="{BROCHURE}" rel="noopener">BITSAT-2026 brochure</a>, the latest official one. Confirm on <a href="{OFFICIAL}" rel="noopener">admissions.bits-pilani.ac.in</a> once the 2027 brochure is out. <a href="bitsat-2027-dates.html">2027 dates as they are announced</a>.</p>'''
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
    <p>One more reason not to skip Logical Reasoning: in the BITSAT-2026 brochure, <b>3 of the 12 bonus questions</b> were Logical Reasoning. The bonus round opens only if you answer all 130 questions in time. <a href="bitsat-exam-pattern.html#bonus">How the bonus round works</a>.</p>

    <h2 id="english">English Proficiency: the 4 official units</h2>
    {table(['Unit', 'What it covers (official)'], [
        ['<b>Grammar</b><br>' + tl('english', 'grammar', 'Practise →'), 'determiners, prepositions, modals, agreement, tense, voice, question tags, relative clauses'],
        ['<b>Vocabulary</b><br>' + tl('english', 'vocabulary', 'Practise →'), 'one-word substitution, spelling, synonyms, antonyms, phrasal verbs, idioms, analogy'],
        ['<b>Reading Comprehension</b><br>' + tl('english', 'reading-comprehension', 'Practise →'), 'main idea, inference, summary, referents, cloze, jigsaw reading'],
        ['<b>Composition</b><br>' + tl('english', 'composition', 'Practise →'), 'sentence rearrangement, paragraph unity, linkers and connectives'],
    ])}
    <p class="small muted">Units from the BITSAT-2026 brochure, Annexure-1 (Part III a). The full syllabus for every subject is on the <a href="bitsat-syllabus.html">BITSAT syllabus page</a>.</p>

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
        ('What is the BITSAT English syllabus?', 'The BITSAT-2026 brochure lists four English units: Grammar, Vocabulary, Reading Comprehension and Composition. Composition covers sentence rearrangement, paragraph unity, and linkers and connectives.'),
        ('What topics come in BITSAT Logical Reasoning?', 'The brochure lists two units. Verbal Reasoning: analogy, classification, series completion, logical deduction and chart logic. Nonverbal Reasoning: pattern perception, figure formation, paper cutting, figure matrix and rule detection.'),
        ('Is there negative marking in BITSAT English and Logical Reasoning?', 'Yes. Every BITSAT question, including English and Logical Reasoning, gives +3 for a right answer and −1 for a wrong one. An unanswered question gives 0.'),
        ('Are BITSAT bonus questions from Logical Reasoning?', 'In the BITSAT-2026 brochure, 3 of the 12 bonus questions were from Logical Reasoning, and 3 each from Physics, Chemistry and Mathematics (or Biology). The bonus round opens only if you answer all 130 questions in time.'),
        ('How long should I spend on English and Logical Reasoning in the exam?', 'There is no separate time limit: one 3-hour clock covers all 130 questions. Thirty questions out of 130 is about 42 minutes at an even pace. Try different orders in full mocks and keep the one that gives you the better score.'),
        ('Which book should I use for BITSAT English and reasoning?', 'We do not recommend a particular book. Any book that covers the official units above will do. For nonverbal reasoning, use one with figure-based questions, because our practice questions are text-based.'),
    ],
    [BROCHURE],
    '<a href="bitsat-syllabus.html">full BITSAT syllabus</a> · <a href="bitsat-exam-pattern.html">exam pattern and marking</a> · <a href="practice.html">topic-wise practice</a>',
)
