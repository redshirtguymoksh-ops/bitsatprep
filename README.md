# BitsatPrep

Free BITSAT mock tests with analysis and a mistake notebook. No login. A student's attempts are saved only in their own browser.

Name and domain: **BitsatPrep / bitsatprep.com**.

## What is in this folder

| Folder or file | What it is | Do you edit it? |
|---|---|---|
| `public/` | The website. Everything visitors see. | Yes, for wording |
| `content/mock-1/` | The questions, as plain text files | Yes, to fix or add questions |
| `tools/` | Two small scripts that turn the text files into the site's data | No |
| `public/data/`, `server-data/` | Made by the script. Never edit by hand. | No |
| `netlify/functions/coach.mjs` | The optional AI helper (off by default) | No |
| `netlify.toml`, `package.json` | Hosting settings | No |

## See the site on your computer

Open Terminal in this folder and run:

```bash
python3 -m http.server 8765 --directory public
```

Then open http://localhost:8765 in your browser.

## Fix a question or add a new mock test

Questions live in `content/mock-1/physics.txt` (and `chemistry.txt`, `english.txt`, `reasoning.txt`, `maths.txt`). One question looks like this:

```
### P01
TOPIC: Units & Measurement
LEVEL: easy
Q: The question text. Maths goes inside \( ... \), for example \( v = u + at \).
A: first option
B: second option
C: third option
D: fourth option
ANS: C
SOL: The worked solution.
```

After any change, run these two commands. The first rebuilds the site's data and refuses to continue if a question is malformed. The second checks that every formula displays.

```bash
python3 tools/build_mocks.py
```

```bash
node tools/check_math.js
```

Five mocks are live (`mock-1` to `mock-5`). To add **Mock Test 6**:

1. Copy the folder `content/mock-5` and name the copy `content/mock-6`.
2. In `content/mock-6/mock.json`, change `"id"` to `"mock-6"` and `"title"` to `"BITSAT Mock Test 6"`.
3. Replace the questions in the five text files. Keep the same counts: 30, 30, 10, 20, 40, plus 3 bonus each for Physics, Chemistry, Reasoning and Maths.
4. Run the two commands above.
5. In `public/assets/js/core.js`, find `BMT.MOCK_LIST` and add the line `{ id: 'mock-6', title: 'BITSAT Mock Test 6' }`.
6. In `public/index.html`, find the section with `id="mocks"` and copy the Mock Test 5 card, changing `mock-5` to `mock-6`. Add a footer link on each page the same way.
7. Rebuild the topic-practice list so it includes the new questions: `python3 tools/build_practice.py`
8. Build the mock's own search page (`public/bitsat-mock-test-6.html`): `python3 tools/build_mock_pages.py`. Then add that address to `public/sitemap.xml` and `public/llms.txt`.

Every answer key is solved again by someone who has not seen the key before the mock goes up. Two helpers:

- `python3 tools/check_section.py content/mock-6/physics.txt P 30 PB 3` checks one section's format, counts and answer spread.
- `python3 tools/strip_answers.py mock-6 SOME_FOLDER` makes copies with the answers and solutions removed, for the blind check. The mock goes live only when every blind answer matches the key.

## Keep the BITSAT 2027 dates page current

`public/bitsat-2027-dates.html` must be updated the day BITS announces anything. Check https://admissions.bits-pilani.ac.in/FD/FD.html about once a week from December to June.

When BITS publishes a date:

1. In `public/bitsat-2027-dates.html`, find the box that starts with `<!-- UPDATE HERE`. Rewrite the status sentence and the "Last checked" date.
2. In the table below it, replace `Not announced` with the official date in that row. Change `class="muted"` to `class="good"` in the same cell, so it shows in green.
3. Near the top of the file, change `"dateModified": "2026-12-15"` to today's date.
4. In `public/sitemap.xml`, change the `<lastmod>` under `bitsat-2027-dates.html` to today's date.
5. If the fees or the number of sessions change, update those sections and the FAQ answers too.

Only copy dates from the official BITS site or brochure, never from news sites.

## Change the name or domain

Search for `bitsatprep.com`, `BitsatPrep` and `Bitsat<em>Prep</em>` in `public/*.html`, `public/robots.txt` and `public/sitemap.xml`, and replace them.

## Where it is live

The site is hosted free on **GitHub Pages**.

- Project on GitHub: https://github.com/redshirtguymoksh-ops/bitsatprep
- Live site: https://bitsatprep.com (the old github.io address redirects here)

How it is set up: the `main` branch holds the whole project. The `gh-pages` branch holds only the contents of `public/`, and that is what GitHub Pages shows.

### Publish a change

After editing and checking a page, run these from this folder. The first saves the change. The second sends the project to GitHub and updates the live site (up to about two minutes).

```bash
git add -A && git commit -m "Describe the change"
```

```bash
sh tools/publish.sh
```

The second command never overwrites anything. If GitHub has changes this copy does not have, it stops and tells you to run `git merge origin/main` first.

The daily search session keeps its numbers and its list of changes in `seo-log.md`.

### Work on it in a new Claude session

Ask Claude to download the project:

```bash
git clone https://github.com/redshirtguymoksh-ops/bitsatprep.git
```

### The domain (bitsatprep.com)

Bought at GoDaddy. Set up on 15 Dec 2026:

- GoDaddy DNS: four **A** records for `@`: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153` (GitHub Pages). **CNAME** `www` → `redshirtguymoksh-ops.github.io`. Each DNS change in GoDaddy asks for a code emailed to the account.
- GitHub: custom domain `bitsatprep.com`, HTTPS enforced. The file `public/CNAME` keeps that setting; never delete it. www.bitsatprep.com redirects to bitsatprep.com.
- Google Search Console: property `https://bitsatprep.com/`, verified by the file `public/google28cfe229e81a3f2c.html` (never delete it). Sitemap submitted.

Still to check: GitHub's certificate should grow to cover `www.bitsatprep.com` once it re-checks DNS (the `www` record was fixed on 15 Dec 2026). Check with:

```bash
gh api repos/redshirtguymoksh-ops/bitsatprep/pages --jq .https_certificate.domains
```

If it still lists only `bitsatprep.com` after a day, remove and re-add the custom domain in the repository's Settings → Pages.

### Other hosts

The site is plain files, so it also runs anywhere else: `netlify.toml` is ready for Netlify (the only host where the AI helper runs) and `vercel.json` for Vercel.

## The AI helper (optional, off by default)

When it is on, two buttons appear on the analysis page: a study plan from the student's numbers, and "explain this another way" on each question.

It stays off until you add this setting in Netlify (Project configuration → Environment variables), then redeploy:

| Name | Value | Needed? |
|---|---|---|
| `COACH_ENABLED` | `true` | Yes, this is the on switch |
| `ANTHROPIC_API_KEY` | your own Claude API key | Only if you do not use Netlify's AI Gateway |
| `COACH_MODEL` | `claude-haiku-5-5` | Optional, to use a much cheaper model |

**Who pays.** Every AI answer costs money. On Netlify's credit-based plans the AI Gateway supplies the key for you and bills your Netlify credits. If you add your own key, Anthropic bills you instead.

**Prices** (per million tokens, from Netlify's public price list on 15 Dec 2026): Claude Opus 5.5, the default, is $4 in and $20 out. Claude Haiku 5.5 is $0.10 in and $0.50 out.

**What limits the bill.**

- Visitors cannot type anything to the AI. The page sends only a question number, an option letter and scores.
- Each explanation is written once, then stored and reused.
- One visitor address gets at most 30 calls a minute.
- Set a spending limit in your Netlify or Claude account as the final stop.

**Honest status.** The helper passed 26 checks against a fake AI service on this computer. It has not yet been run against the real model or on Netlify. Test it once on the live site before telling students about it.

## Honest limits

- There is one mock test so far.
- The answer key was solved twice by AI (140 of 142 matched first time; the other two were re-derived and the key held). No human teacher has reviewed the paper yet.
- A score here is not a prediction of a real BITSAT score.
- The exam pattern page uses the BITSAT-2026 brochure. Update `public/bitsat-exam-pattern.html` when the 2027 brochure is published on https://admissions.bits-pilani.ac.in/.
- The site is not affiliated with BITS Pilani. Keep the disclaimer in the footer.
