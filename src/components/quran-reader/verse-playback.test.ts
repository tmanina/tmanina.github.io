import { expect, it } from "vitest"
import { advance, playlist, readers, verseUrl } from "./verse-playback"

const page = ["112:3", "112:3", "112:4", "113:1"]
it("orders distinct selected verses by their position, not tap order", () => {
  expect(playlist(page, ["113:1", "112:3"], "selection")).toEqual(["112:3", "113:1"])
  expect(playlist(page, ["112:4"], "page")).toEqual(["112:4", "113:1"])
  expect(playlist(page, ["112:3"], "surah")).toEqual(["112:3", "112:4"])
  expect(playlist(page, ["114:6"], "surah")).toEqual([])
})
it("continues beyond a page but stops at the last verse", () => {
  const keys = playlist(["2:43"], ["2:43"], "surah")
  expect(keys).toHaveLength(244)
  expect(keys.at(-1)).toBe("2:286")
  expect(advance(keys, 243, 3, 3, 5)).toBeNull()
})
it("delays only between repetitions and supports unlimited practice", () => {
  expect(advance(page, 0, 2, 3, 5)).toEqual({ index: 0, pass: 3, delay: 5000 })
  expect(advance(page, 0, 3, 3, 5)).toEqual({ index: 1, pass: 1, delay: 0 })
  expect(advance(page, 1, 50, Infinity, 0)?.index).toBe(1)
})
it("builds a separate padded audio filename for each reader", () => {
  const urls = readers.map(reader => verseUrl(reader,"2:43"))
  expect(new Set(urls).size).toBe(readers.length)
  expect(new Set(readers.map(r => r[1])).size).toBe(readers.length)
  for (const url of urls) expect(url).toMatch(/^https:\/\/everyayah\.com\/data\/[^/]+\/002043\.mp3$/)
})

it("continues across chapter boundaries and stops at the end of the Quran", () => {
  const keys = playlist(["1:1"], ["1:1"], "continuous")
  expect(keys).toHaveLength(6236)
  expect(keys.slice(6, 8)).toEqual(["1:7", "2:1"])
  expect(keys.at(-1)).toBe("114:6")
  expect(playlist(["114:6"], ["114:6"], "continuous")).toEqual(["114:6"])
  expect(advance(keys, keys.length - 1, 1, 1, 0)).toBeNull()
})
