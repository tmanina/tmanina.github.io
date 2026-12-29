import { expect, it } from "vitest"
import { readers } from "./verse-playback"
import { SURAH_INDEX } from "./mushaf-index"
import { hasWordTimings, verseAlignment, wordTimings } from "./word-timings"

it("loads seven ordered word pairs for 2:43 from each indexed reader", async () => {
  const indexed = readers.filter(hasWordTimings)
  expect(indexed).toHaveLength(25)
  for (const reader of indexed) {
    const times = await wordTimings(reader, "2:43")
    expect(times, reader[0]).toHaveLength(14)
    expect(
      times?.every(
        (t, i) => Number.isFinite(t) && t >= 0 && (!i || (i % 2 ? t > times[i - 1] : t >= times[i - 1])),
      ),
    ).toBe(true)
  }
}, 30000)

it("does not shift a later verse into a missing slot", async () => {
  const reader = readers.find((r) => r[0] === "Saood_ash-Shuraym_128kbps")!
  expect(await wordTimings(reader, "12:76")).toBeUndefined()
  expect(await wordTimings(reader, "12:77")).toBeDefined()
})

it("keeps whole-verse highlighting for the ten readers without matching tables", async () => {
  const remaining = readers.filter(r => !hasWordTimings(r))
  expect(remaining).toHaveLength(10)
  for (const reader of remaining) {
    expect(await wordTimings(reader, "2:43")).toBeUndefined()
  }
})

it("follows the sixteen printed words of Ibrahim 1 without counting a pause sign", async () => {
  const verse = await verseAlignment(readers[0], "14:1", 16)
  expect(verse?.times).toHaveLength(32)
  expect(verse?.times.slice(0, 4)).toEqual([476, 4606, 4626, 6706])
  expect(await verseAlignment(readers[0], "14:1", 17)).toBeUndefined()
})

it("follows repeated words in Minshawy playback without changing the printed count", async () => {
  const verse = await verseAlignment(readers[0], "5:16", 18)
  expect(verse?.positions?.slice(13, 16)).toEqual([14, 9, 10])
  expect(await verseAlignment(readers[0], "5:16", 24)).toBeUndefined()
  expect((await verseAlignment(readers[0], "37:130", 3))?.times).toHaveLength(6)
})

it("has ordered positive intervals for every verse in the Minshawy table", async () => {
  const rows: Record<string, number[]> = (await import("./minshawy.json")).default
  const invalid: string[] = []
  for (const surah of SURAH_INDEX) {
    for (let i = 1; i <= surah.versesCount; i++) {
      const key = surah.id + ":" + i
      const times = rows[key]
      if (!times?.length || times.length % 2 ||
          times.some((t, j) => !Number.isFinite(t) || t < 0 || (j % 2 ? t <= times[j - 1] : j > 0 && t < times[j - 1]))) {
        invalid.push(key)
      }
    }
  }
  expect(invalid).toEqual([])
  expect(Object.keys(rows)).toHaveLength(6236)
})
