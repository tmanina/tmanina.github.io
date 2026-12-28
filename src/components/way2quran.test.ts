import { expect, it } from "vitest"
import { getSurahList, buildAudioUrl } from "./audio-quran-data"
import { readerKey, way2Readers } from "./way2quran"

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
