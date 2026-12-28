import { expect, it } from "vitest"
import { mergeEditions, getSurahList, buildAudioUrl } from "./audio-quran-data"
const entry = {
  name: "أحمد سليمان",
  identifier: "ar.ahmadsulaiman",
  type: "surahbysurah",
  language: "ar",
  format: "audio",
}
it("keeps a primary reader when spelling, spaces or marks vary", () => {
  const first = { id: 2, name: "احمد  سُليمان", moshaf: [] }
  expect(mergeEditions([first], [entry])).toEqual([first])
})
it("only adds reviewed full-surah editions once, with source-specific file names", () => {
  const list = mergeEditions(
    [],
    [null, { ...entry, type: "versebyverse" }, { ...entry, identifier: "../other" }, entry, entry],
  )
  expect(list).toHaveLength(1)
  const m = list[0].moshaf[0]
  expect(getSurahList(m)).toHaveLength(114)
  expect(buildAudioUrl(m.server, 19)).toBe(
    "https://cdn.islamic.network/quran/audio-surah/128/ar.ahmadsulaiman/19.mp3",
  )
  expect(buildAudioUrl("https://cdn.mp3quran.net/reader/", 19)).toBe(
    "https://cdn.mp3quran.net/reader/019.mp3",
  )
})
