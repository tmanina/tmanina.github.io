"""Rebuild TEST-only reading data from a local KFGQPC hafs 3.0 JSON and
114 Quran.com v4 verses/by_chapter responses with words, named chapter1.json etc.
Run python mobile-test/pack-hafs.py <input-directory>. Keep the matching original
kfgqpc_hafs_v30.ttf alongside the result as hafs.ttf.
https://qurancomplex.gov.sa/quran-developer-platform
"""
import json
import sys
from pathlib import Path

source = Path(sys.argv[1])
def load(name):
    return json.loads((source / name).read_text(encoding="utf-8-sig"))

hafs = load("hafs.json")
pages = [[] for _ in range(604)]
count = 0
for chapter in range(1, 115):
    verses = load(f"chapter{chapter}.json")
    assert not verses["pagination"]["next_page"]
    for number, verse in enumerate(verses["verses"], 1):
        entry = hafs[count]
        count += 1
        key = verse["verse_key"]
        assert count == verse["id"] == entry["id"]
        assert key == f"{chapter}:{number}" == f"{entry['sura_no']}:{entry['aya_no']}"
        page = verse["page_number"]
        assert page == entry["page"] and 1 <= page <= 604
        words = verse["words"]
        assert words[-1]["char_type_name"] == "end"
        assert all(w["position"] == i for i, w in enumerate(words, 1))
        assert all(1 <= w["line_number"] <= 15 for w in words)
        # Keep the entire unmodified Unicode verse. Only the line assigned
        # to each player position (including the verse marker) is encoded.
        lines = "".join(format(w["line_number"], "x") for w in words)
        pages[page-1].append([key, entry["aya_text_unicode"], entry["aya_text_emlaey"], lines])

assert len(hafs) == count == 6236 and all(pages)
dest = Path(__file__).parent / "hafs"
dest.mkdir(exist_ok=True)
(dest / "pages.json").write_text(json.dumps(pages, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
