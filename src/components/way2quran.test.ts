import { expect, it } from "vitest"
import { getSurahList, buildAudioUrl } from "./audio-quran-data"
import { readerKey, way2Readers, recordings, withDirectory, searchReaders } from "./way2quran"

it("matches common Arabic spellings", () => {
  expect(readerKey("عمر ضياء الدين")).toContain(readerKey("عمر بن ضياء"))
  expect(readerKey("عبد الرحمن مسعد")).toBe(readerKey("عبدالرحمن مسعد"))
  expect(readerKey("محمد عبادة")).toBe(readerKey("محمد عباده"))
})

it("retains only the reviewed tracks when the catalogue is offline", async () => {
  const readers = await way2Readers(async () => {
    throw Error("offline")
  })
  expect(readers.map((r) => r.id)).toEqual([-101, -102, -103])
  expect(readers.map((r) => getSurahList(r.moshaf[0]).length)).toEqual([20, 58, 114])
  for (const r of readers) {
    expect(getSurahList(r.moshaf[0])).toContain(67)
    expect(buildAudioUrl(r.moshaf[0].server, 67)).toBe(
      r.creditUrl?.replace("way2quran.com/ar/reciters", "media.way2quran.com") + "/hafs-an-asim/067.mp3",
    )
  }
})

it("refreshes only matching Hafs lists without trusting remote URLs", async () => {
  const rows = await way2Readers(async (url) => ({
    data: {
      slug: url.includes("omar-") ? "other" : url.split("/").pop(),
      pageUrl: "https://example.org/",
      recitations: [
        { slug: "other", surahs: [1] },
        { slug: "hafs-an-asim", surahs: url.includes("abadh") ? [115] : [67, 11, 67] },
      ],
    },
  }))
  expect(getSurahList(rows[0].moshaf[0])).toEqual([11, 67])
  expect(rows[0].creditUrl).toBe("https://way2quran.com/ar/reciters/abdul-rahman-musaad")
  expect(rows[1].moshaf[0].surah_total).toBe(58)
  expect(rows[2].moshaf[0].surah_total).toBe(114)
})

it("deduplicates normalized readers, assigns unique stable ids and searches beyond the first page", () => {
  const list = withDirectory([{ id: 20, name: "ايَاد النَّجار", moshaf: [] }])
  expect(list.filter((r) => readerKey(r.name) === readerKey("إياد النجار")).map((r) => r.id)).toEqual([20])
  expect(new Set(list.map((r) => r.id)).size).toBe(list.length)
  expect(new Set(list.map((r) => readerKey(r.name))).size).toBe(list.length)
  expect(list.length).toBeGreaterThan(1000)
  const idx = list.map((row) => ({ row, key: readerKey(row.name) }))
  expect(searchReaders(idx, "عثمان شوله المكي", "", [], false)[0]?.name).toBe("عثمان شولة المكي")
  expect(searchReaders(idx, "النجار إياد", "", [20], true).map((r) => r.id)).toEqual([20])
})

it("ignores hamza forms, spaces, marks, tatweel and word order", () => {
  for (const [name, query] of [
    ["إياد", "اياد"],
    ["أَحْمَد", "احمد"],
    ["عبد الله", "عبدالله"],
    ["عبدالرحمن", "عبد الـرحمن"],
    ["مؤمن", "مومن"],
    ["وائل", "وايل"],
    ["ضياء", "ضيا"],
  ])
    expect(readerKey(name)).toBe(readerKey(query))
  const row = { id: 1, name: "عبد الرحمن مسعد", moshaf: [] }
  for (const q of ["مسعد عبد الرحمن", "عبدالرحمن مسعد", "مسعد عبدالرحمن", "عبد مسعد"])
    expect(searchReaders([{ row, key: readerKey(row.name) }], q, "", [], false)).toEqual([row])
})

it("separates styles, rejects bad paths and only lists valid surahs", () => {
  const entry = { slug: "hafs-an-asim", nameAr: "حفص", style: null, surahs: [67, 1, 67, 115] }
  const rows = recordings("reader", {
    data: {
      slug: "reader",
      recitations: [entry, entry, null, { ...entry, style: "murattal" }, { ...entry, slug: "../invalid" }],
    },
  })
  expect(rows).toHaveLength(2)
  expect(rows[0].surah_list).toBe("1,67")
  expect(rows[1].source?.style).toBe("murattal")
})
