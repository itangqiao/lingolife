"""Export a reproducible, filtered English surface-form frequency snapshot.

Requires wordfreq==3.1.1. Usage: python export-wordfreq.py /path/to/wordfreq.json
Upstream: Robyn Speer, wordfreq (https://pypi.org/project/wordfreq/3.1.1/).
Upstream code Apache-2.0; derived data CC BY-SA 4.0.
Full upstream attribution: https://github.com/rspeer/wordfreq/blob/master/NOTICE.md
"""
import json
import re
import sys
from importlib.metadata import version
from pathlib import Path

from wordfreq import top_n_list, zipf_frequency


def main():
    if len(sys.argv) != 2:
        raise SystemExit("Usage: export-wordfreq.py <output.json>")
    if version("wordfreq") != "3.1.1":
        raise SystemExit("Install exactly wordfreq==3.1.1")
    rows = []
    seen = set()
    for source_rank, token in enumerate(
        top_n_list("en", 50000, wordlist="large"), start=1
    ):
        if not re.fullmatch(r"[a-z]+", token) or token in seen:
            continue
        seen.add(token)
        rows.append({
            "word": token,
            "rank": len(rows) + 1,
            "sourceRank": source_rank,
            "zipf": zipf_frequency(token, "en", wordlist="large"),
        })
        if len(rows) == 10000:
            break
    if len(rows) != 10000:
        raise SystemExit("Expected 10,000 distinct alphabetic surface forms")
    payload = {
        "format": "lingolife-wordfreq-en-v1",
        "version": "3.1.1",
        "wordlist": "large",
        "filter": "ascii-lowercase-letters",
        "rows": rows,
    }
    path = Path(sys.argv[1])
    with path.open("x", encoding="utf-8", newline="\n") as handle:
        json.dump(payload, handle, ensure_ascii=False, separators=(",", ":"))
        handle.write("\n")
    print(f"Exported {len(rows)} rows to {path}")


if __name__ == "__main__":
    main()
