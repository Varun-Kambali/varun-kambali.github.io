"""Fails when public text carries emoji, tool-attribution lines or version labels.

Checks the files given on the command line, plus (in CI) the pull request title,
body and commit messages passed in the PR_TITLE, PR_BODY and COMMITS environment
variables. Version labels ("shipped v1.0.0") are checked in the files only.
Standard library only.

Usage: python3 scripts/check_public_text.py README.md index.html ...
"""

from __future__ import annotations

import os
import re
import sys
from pathlib import Path

EMOJI = re.compile(
    "["
    "\U0001F300-\U0001FAFF"  # pictographs, emoticons, transport, symbols and supplemental
    "\U0001F000-\U0001F2FF"  # mahjong, cards, enclosed alphanumerics and ideographs
    "\U00002600-\U000027BF"  # miscellaneous symbols and dingbats
    "\U00002B00-\U00002BFF"  # arrows and stars used as emoji (e.g. U+2B50)
    "️"  # emoji presentation selector
    "]"
)
ATTRIBUTION = re.compile(r"co-authored-by|generated with|claude code|crafted with", re.IGNORECASE)
# A project's version belongs on its releases page, not in what people read. Code spans may hold one
# (a tag, a command), and so may the name of a licence or a model ("... Licence v3.0", "... 0.6B v2").
VERSION_LABEL = re.compile(r"(?<![\w./@-])v\d+(?:\.\d+)*(?![\w/-]|\.\d)")
VERSION_ALLOWED = re.compile(r"`[^`]*`|\bLicen[cs]e v\d[\d.]*|\b[\d.]+B v\d[\d.]*")


def problems(label: str, text: str, *, page: bool = False) -> list[str]:
    found = []
    for n, line in enumerate(text.splitlines(), 1):
        if EMOJI.search(line):
            found.append(f"{label}:{n}: emoji: {line.strip()[:80]}")
        if ATTRIBUTION.search(line):
            found.append(f"{label}:{n}: attribution line: {line.strip()[:80]}")
        if page and VERSION_LABEL.search(VERSION_ALLOWED.sub("", line)):
            found.append(f"{label}:{n}: version label: {line.strip()[:80]}")
    return found


def main(argv: list[str]) -> int:
    issues: list[str] = []
    for name in argv:
        issues += problems(name, Path(name).read_text(encoding="utf-8"), page=True)
    for var in ("PR_TITLE", "PR_BODY", "COMMITS"):
        issues += problems(var.lower(), os.environ.get(var, ""))
    for issue in issues:
        print(f"error: {issue}")
    print(f"public text: {'FAILED' if issues else 'ok'}")
    return 1 if issues else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
