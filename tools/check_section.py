#!/usr/bin/env python3
"""
Checks one section file of a mock before the whole mock is built.

    python3 tools/check_section.py content/mock-2/physics.txt P 30 PB 3
    python3 tools/check_section.py content/mock-2/english.txt E 10

Reports format problems, counts, difficulty mix and answer-letter spread.
Exit code 0 means the file would build.
"""
import os
import sys
from collections import Counter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_mocks import parse_file, math_problems, REQUIRED, LEVELS  # noqa: E402


def main():
    if len(sys.argv) not in (4, 6):
        print(__doc__)
        sys.exit(2)
    path, prefix, count = sys.argv[1], sys.argv[2], int(sys.argv[3])
    bprefix = sys.argv[4] if len(sys.argv) == 6 else None
    bcount = int(sys.argv[5]) if len(sys.argv) == 6 else 0
    blocks = parse_file(path)
    errors, main_n, bonus_n = [], 0, 0
    levels, letters, seen = Counter(), Counter(), set()
    for b in blocks:
        qid = b["id"]
        if qid in seen:
            errors.append("%s: duplicate id" % qid)
        seen.add(qid)
        missing = [f for f in REQUIRED if not b.get(f)]
        if missing:
            errors.append("%s: missing %s" % (qid, ", ".join(missing)))
            continue
        ans = b["ANS"].strip().upper()[:1]
        if not ans or ans not in "ABCD":
            errors.append("%s: ANS must be A, B, C or D" % qid)
        if b["LEVEL"].strip().lower() not in LEVELS:
            errors.append("%s: LEVEL must be easy, medium or hard" % qid)
        opts = [b["A"], b["B"], b["C"], b["D"]]
        if len(set(o.strip().lower() for o in opts)) < 4:
            errors.append("%s: two options are identical" % qid)
        for f in ["CONTEXT", "Q", "A", "B", "C", "D", "SOL"]:
            for p in math_problems(b.get(f, "")):
                errors.append("%s: %s field: %s" % (qid, f, p))
        if bprefix and qid.startswith(bprefix):
            bonus_n += 1
        elif qid.startswith(prefix):
            main_n += 1
        else:
            errors.append("%s: id should start with %s" % (qid, prefix))
        levels[b["LEVEL"].strip().lower()] += 1
        letters[ans] += 1
    if main_n != count:
        errors.append("expected %d main questions, found %d" % (count, main_n))
    if bonus_n != bcount:
        errors.append("expected %d bonus questions, found %d" % (bcount, bonus_n))
    print("%s: %d main + %d bonus | levels %s | answers %s"
          % (path, main_n, bonus_n, dict(levels), dict(sorted(letters.items()))))
    for e in errors:
        print("  -", e)
    print("OK" if not errors else "%d problem(s)" % len(errors))
    sys.exit(0 if not errors else 1)


if __name__ == "__main__":
    main()
