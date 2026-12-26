#!/usr/bin/env python3
"""
Rewrites the topic list on public/practice.html from the live mocks.

    python3 tools/build_practice.py

"Live" means listed in BMT.MOCK_LIST in public/assets/js/core.js. Run it after
adding a mock to that list. Only the part between <!--TOPICS--> and
<!--/TOPICS--> is replaced.
"""
import html
import json
import os
import re
from collections import OrderedDict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUB = os.path.join(ROOT, "public")
SUBJECTS = OrderedDict([("physics", "Physics"), ("chemistry", "Chemistry"), ("maths", "Mathematics"),
                        ("english", "English Proficiency"), ("reasoning", "Logical Reasoning")])


# The timed section-test page for each subject (tools/build_subject_pages.py)
TIMED = {
    "physics": ("bitsat-physics-mock-test.html", "Timed Physics mock test"),
    "chemistry": ("bitsat-chemistry-mock-test.html", "Timed Chemistry mock test"),
    "maths": ("bitsat-maths-mock-test.html", "Timed Maths mock test"),
    "english": ("bitsat-english-and-logical-reasoning-mock-test.html", "Timed English + Logical Reasoning mock test"),
    "reasoning": ("bitsat-english-and-logical-reasoning-mock-test.html", "Timed English + Logical Reasoning mock test"),
}


def slug(t):
    t = t.lower().replace("&", " and ")
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-")


def live_mocks():
    core = open(os.path.join(PUB, "assets/js/core.js"), encoding="utf-8").read()
    block = core[core.index("BMT.MOCK_LIST = ["):]
    block = block[:block.index("];")]
    return re.findall(r"id: '(mock-\d+)'", block)


def load(mid):
    src = open(os.path.join(PUB, "data", mid + ".js"), encoding="utf-8").read()
    return json.loads(src[src.index("]=", src.index("BMT_MOCKS[")) + 2:].rstrip().rstrip(";"))


def main():
    mocks = live_mocks()
    topics = OrderedDict((s, OrderedDict()) for s in SUBJECTS)
    for mid in mocks:
        for sec in load(mid)["sections"]:
            for q in sec["questions"] + sec.get("bonus", []):
                d = topics[sec["id"]]
                d[q["topic"]] = d.get(q["topic"], 0) + 1
    out = []
    total = 0
    for s, name in SUBJECTS.items():
        n = sum(topics[s].values())
        total += n
        out.append('    <h2 id="%s">%s <span class="muted small">%d questions</span></h2>' % (s, name, n))
        out.append('    <p><a class="btn btn-ghost btn-sm" href="practice.html?s=%s">Practise all of %s</a> <a class="btn btn-ghost btn-sm" href="%s">%s</a></p>'
                   % (s, html.escape(name), TIMED[s][0], TIMED[s][1]))
        out.append('    <ul class="topic-list">')
        for t, c in sorted(topics[s].items(), key=lambda kv: kv[0].lower()):
            out.append('      <li><a href="practice.html?s=%s&amp;t=%s">%s</a> <span class="muted small">%d</span></li>'
                       % (s, slug(t), html.escape(t), c))
        out.append('    </ul>')
    page = os.path.join(PUB, "practice.html")
    src = open(page, encoding="utf-8").read()
    a, b = src.index("<!--TOPICS-->") + len("<!--TOPICS-->"), src.index("<!--/TOPICS-->")
    src = src[:a] + "\n" + "\n".join(out) + "\n    " + src[b:]
    src = re.sub(r'<span id="qcount">\d+</span>', '<span id="qcount">%d</span>' % total, src)
    src = re.sub(r'<span id="mcount">\d+</span>', '<span id="mcount">%d</span>' % len(mocks), src)
    open(page, "w", encoding="utf-8").write(src)
    print("practice.html: %d questions from %d mocks, %d topics"
          % (total, len(mocks), sum(len(v) for v in topics.values())))


if __name__ == "__main__":
    main()
