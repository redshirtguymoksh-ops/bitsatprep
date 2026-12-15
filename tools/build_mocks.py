#!/usr/bin/env python3
"""
Turns the plain-text question files in content/<mock>/ into the data file the
website loads (data/<mock>.js).

Run from the site folder:

    python3 tools/build_mocks.py            # builds every mock in content/
    python3 tools/build_mocks.py mock-1     # builds one mock
    python3 tools/build_mocks.py --strip DIR   # also writes copies WITHOUT answers
                                               # into DIR (for blind re-checking)

The script refuses to write a data file if a question is malformed, so a typo
in a text file cannot silently break the live test.
"""
import json
import os
import re
import sys
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONTENT = os.path.join(ROOT, "content")
DATA = os.path.join(ROOT, "public", "data")
SERVER = os.path.join(ROOT, "server-data")

FIELDS = ["TOPIC", "LEVEL", "CONTEXT", "Q", "A", "B", "C", "D", "ANS", "SOL"]
REQUIRED = ["TOPIC", "LEVEL", "Q", "A", "B", "C", "D", "ANS", "SOL"]
FIELD_RE = re.compile(r"^(TOPIC|LEVEL|CONTEXT|Q|A|B|C|D|ANS|SOL):\s?(.*)$")
LEVELS = {"easy", "medium", "hard"}


def parse_file(path):
    """Returns a list of question dicts in file order."""
    with open(path, encoding="utf-8") as fh:
        lines = fh.read().replace("\r\n", "\n").split("\n")
    blocks, cur, last = [], None, None
    for raw in lines:
        line = raw.rstrip()
        if line.startswith("###"):
            cur = {"id": line.lstrip("#").strip()}
            blocks.append(cur)
            last = None
            continue
        if cur is None:
            continue
        m = FIELD_RE.match(line)
        if m:
            last = m.group(1)
            cur[last] = m.group(2).strip()
        elif line.strip() and last:
            # a wrapped line: glue it onto the field above
            cur[last] = (cur[last] + " " + line.strip()).strip()
    return blocks


def math_problems(text):
    """Cheap sanity checks on the \\( ... \\) maths in a string."""
    problems = []
    if text.count("\\(") != text.count("\\)"):
        problems.append("unbalanced \\( \\)")
    for seg in re.findall(r"\\\((.*?)\\\)", text, flags=re.S):
        if seg.count("{") != seg.count("}"):
            problems.append("unbalanced { } in: " + seg[:40])
    if "$" in text:
        problems.append("contains a $ sign")
    return problems


def build(mock_dir, strip_dir=None):
    with open(os.path.join(mock_dir, "mock.json"), encoding="utf-8") as fh:
        cfg = json.load(fh)
    errors, warnings = [], []
    out = {"id": cfg["id"], "title": cfg["title"], "durationMin": cfg["durationMin"], "sections": []}
    seen = set()
    letters = Counter()

    for sec in cfg["sections"]:
        path = os.path.join(mock_dir, sec["file"])
        if not os.path.exists(path):
            errors.append("%s: file is missing" % sec["file"])
            continue
        blocks = parse_file(path)
        main, bonus = [], []
        for b in blocks:
            qid = b["id"]
            where = "%s %s" % (sec["file"], qid)
            if qid in seen:
                errors.append("%s: duplicate id" % where)
            seen.add(qid)
            missing = [f for f in REQUIRED if not b.get(f)]
            if missing:
                errors.append("%s: missing %s" % (where, ", ".join(missing)))
                continue
            ans = b["ANS"].strip().upper()[:1]
            if ans not in "ABCD" or not ans:
                errors.append("%s: ANS must be A, B, C or D" % where)
                continue
            level = b["LEVEL"].strip().lower()
            if level not in LEVELS:
                warnings.append("%s: unknown LEVEL '%s' (using medium)" % (where, b["LEVEL"]))
                level = "medium"
            opts = [b["A"], b["B"], b["C"], b["D"]]
            if len(set(o.strip().lower() for o in opts)) < 4:
                errors.append("%s: two options are identical" % where)
            for f in ["CONTEXT", "Q", "A", "B", "C", "D", "SOL"]:
                for p in math_problems(b.get(f, "")):
                    errors.append("%s: %s field: %s" % (where, f, p))
            q = {
                "id": qid,
                "topic": b["TOPIC"].strip(),
                "level": level,
                "q": b["Q"],
                "options": opts,
                "answer": "ABCD".index(ans),
                "sol": b["SOL"],
            }
            if b.get("CONTEXT"):
                q["context"] = b["CONTEXT"]
            letters[ans] += 1
            bp = sec.get("bonusPrefix")
            if bp and qid.startswith(bp):
                bonus.append(q)
            elif qid.startswith(sec["prefix"]):
                main.append(q)
            else:
                errors.append("%s: id does not start with %s" % (where, sec["prefix"]))
        if len(main) != sec["count"]:
            errors.append("%s: expected %d questions, found %d" % (sec["file"], sec["count"], len(main)))
        if len(bonus) != sec.get("bonusCount", 0):
            errors.append("%s: expected %d bonus questions, found %d" % (sec["file"], sec.get("bonusCount", 0), len(bonus)))
        out["sections"].append({
            "id": sec["id"], "name": sec["name"], "short": sec["short"],
            "questions": main, "bonus": bonus,
        })

        if strip_dir:
            os.makedirs(strip_dir, exist_ok=True)
            with open(os.path.join(strip_dir, sec["file"]), "w", encoding="utf-8") as fh:
                for b in blocks:
                    fh.write("### %s\n" % b["id"])
                    for f in ["CONTEXT", "Q", "A", "B", "C", "D"]:
                        if b.get(f):
                            fh.write("%s: %s\n" % (f, b[f]))
                    fh.write("\n")

    name = cfg["id"]
    for w in warnings:
        print("  warning:", w)
    if errors:
        print("%s: NOT built, %d problem(s):" % (name, len(errors)))
        for e in errors:
            print("  -", e)
        return False

    os.makedirs(DATA, exist_ok=True)
    target = os.path.join(DATA, name + ".js")
    payload = json.dumps(out, ensure_ascii=False, separators=(",", ":"))
    with open(target, "w", encoding="utf-8") as fh:
        fh.write("/* Generated by tools/build_mocks.py from content/%s. Do not edit by hand. */\n" % name)
        fh.write("window.BMT_MOCKS=window.BMT_MOCKS||{};window.BMT_MOCKS[%s]=%s;\n" % (json.dumps(name), payload))
    # A second copy for the optional AI helper (netlify/functions/coach.mjs).
    os.makedirs(SERVER, exist_ok=True)
    with open(os.path.join(SERVER, name + ".mjs"), "w", encoding="utf-8") as fh:
        fh.write("/* Generated by tools/build_mocks.py. Do not edit by hand. */\n")
        fh.write("export default %s;\n" % payload)
    total = sum(len(s["questions"]) for s in out["sections"])
    bonus_total = sum(len(s["bonus"]) for s in out["sections"])
    print("%s: built %d questions + %d bonus -> public/data/%s.js   answer letters: %s"
          % (name, total, bonus_total, name, dict(sorted(letters.items()))))
    return True


def main():
    args = sys.argv[1:]
    strip_dir = None
    if "--strip" in args:
        i = args.index("--strip")
        strip_dir = args[i + 1]
        del args[i:i + 2]
    names = args or sorted(d for d in os.listdir(CONTENT) if os.path.isdir(os.path.join(CONTENT, d)))
    ok = True
    for n in names:
        sd = os.path.join(strip_dir, n) if strip_dir else None
        ok = build(os.path.join(CONTENT, n), sd) and ok
    # One list of every built mock, for the optional AI helper.
    if os.path.isdir(SERVER):
        built = sorted(f[:-4] for f in os.listdir(SERVER) if re.match(r"^mock-\d+\.mjs$", f))
        with open(os.path.join(SERVER, "index.mjs"), "w", encoding="utf-8") as fh:
            fh.write("/* Generated by tools/build_mocks.py. Do not edit by hand. */\n")
            for i, b in enumerate(built):
                fh.write('import m%d from "./%s.mjs";\n' % (i, b))
            fh.write("export default { %s };\n" % ", ".join('"%s": m%d' % (b, i) for i, b in enumerate(built)))
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
