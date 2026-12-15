#!/usr/bin/env python3
"""Writes answer-free copies of a mock for blind checking.
    python3 tools/strip_answers.py mock-3 OUT_DIR
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_mocks import parse_file
mock, out = sys.argv[1], sys.argv[2]
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.makedirs(out, exist_ok=True)
for s in ["physics", "chemistry", "maths", "english", "reasoning"]:
    bl = parse_file(os.path.join(root, "content", mock, s + ".txt"))
    with open(os.path.join(out, s + ".txt"), "w", encoding="utf-8") as f:
        for b in bl:
            f.write("### %s\n" % b["id"])
            for k in ["CONTEXT", "Q", "A", "B", "C", "D"]:
                if b.get(k):
                    f.write("%s: %s\n" % (k, b[k]))
            f.write("\n")
    print(s, len(bl))
