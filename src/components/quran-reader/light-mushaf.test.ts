import { readFileSync } from "node:fs"
import { expect, it } from "vitest"
import { lightPage } from "./light-mushaf"
import { SURAH_INDEX } from "./mushaf-index"
import { verseAlignment } from "./word-timings"
import { readers } from "./verse-playback"

const pages: Parameters<typeof lightPage>[0][] = JSON.parse(readFileSync("mobile-test/hafs/pages.json", "utf8"))

it("retains the full printed text and verse sequence on 604 pages", () => {
  expect(pages).toHaveLength(604)
  const keys = pages.flatMap((entries, i) => lightPage(entries, i + 1).map(verse => {
    const words = verse.words!
    if (words.map(w => w.text_uthmani).join(" ") !== verse.text_uthmani ||
        words.some(w => !w.text_uthmani) || !words.at(-1)?.text_uthmani.startsWith("۝")) {
      throw new Error(verse.verse_key)
    }
    return verse.verse_key
  }))
  expect(keys).toEqual(SURAH_INDEX.flatMap(s => Array.from({ length: s.versesCount }, (_, i) => s.id + ":" + (i + 1))))
})

it("keeps the audio position count for combined and separated tokens", async () => {
  for (const key of ["2:181", "8:6", "13:37", "15:7", "37:130", "2:255"]) {
    const page = pages.findIndex(entries => entries.some(entry => entry[0] === key))
    const verse = lightPage(pages[page], page + 1).find(v => v.verse_key === key)!
    const count = verse.words!.at(-1)!.position - 1
    expect(await verseAlignment(readers[0], key, count), key).toBeDefined()
  }
})
