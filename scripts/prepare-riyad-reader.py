"""Convert a fresh Shamela snapshot into independent, ordered text editions.

Usage: python scripts/prepare-riyad-reader.py <snapshot directory>
Each <book>/<page>.json is the public pageContent response used by Shamela's
continuous reader. Never combine editions or infer commentary by numbering.
"""
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

OUTPUT = Path(__file__).resolve().parents[1] / "public/books"


class PageText(HTMLParser):
    def __init__(self):
        super().__init__()
        self.body = []
        self.notes = []
        self.current = None

    def handle_starttag(self, tag, attrs):
        if tag == "img":
            src = dict(attrs)["src"]
            if not re.fullmatch(r"data:image/(?:png|gif);base64,[a-zA-Z0-9+/=]+", src):
                raise ValueError("Unexpected image")
            self.handle_data(src)
            return
        if tag not in {"p", "span", "a", "br", "hr"}:
            raise ValueError(f"Unexpected markup: {tag}")
        if tag == "p":
            self.current = self.notes if dict(attrs).get("class") == "hamesh" else self.body
            self.current.append("")
        elif tag == "br":
            self.handle_data("\n")

    def handle_endtag(self, tag):
        if tag == "p":
            self.current = None

    def handle_data(self, data):
        if self.current is not None:
            self.current[-1] += data
        elif data.strip():
            raise ValueError("Text outside a paragraph")


def read_page(folder, book, number, total):
    path = folder / str(book) / f"{number}.json"
    page = json.loads(path.read_bytes())
    if (int(page["pageId"]) != number
            or (number < total and int(page["nextId"]) != number + 1)
            or (number > 1 and int(page["prevId"]) != number - 1)):
        raise ValueError(f"Page order mismatch at {path}")
    parser = PageText()
    parser.feed(page["nass"])
    parser.close()
    return dict(id=number, part=str(page["part"] or ""), printed=int(page["pageNum"] or 0),
                title=page["title"] or "", body=parser.body, notes=parser.notes)


def build(folder, book, total):
    pages = [read_page(folder, book, n, total) for n in range(1, total + 1)]
    missing = [p["id"] for p in pages if not "".join(p["body"]).strip()]
    print(book, len(pages), "pages. Empty source pages:", missing)
    OUTPUT.mkdir(exist_ok=True)
    filename = OUTPUT / f"riyad-{book}.json"
    lines = (json.dumps(p, ensure_ascii=False, separators=(",", ":")) for p in pages)
    filename.write_text("[\n" + ",\n".join(lines) + "\n]", encoding="utf-8")


if __name__ == "__main__":
    folder = Path(sys.argv[1])
    build(folder, 2348, 2107)
    build(folder, 9260, 3784)
