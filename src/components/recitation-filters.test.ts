import { expect, it } from "vitest"
import {
  availableNarrations,
  defaults,
  matchesRecording,
  narrationName,
  readerCaption,
  summaries,
} from "./recitation-filters"
import { readerKey, searchReaders, withDirectory } from "./way2quran"

const warsh = { ...defaults, narration: "ورش عن نافع" }
const reader = {
  id: 1,
  name: "قارئ",
  moshaf: ["حفص عن عاصم - المصحف المعلم", "حفص عن عاصم - مرتل", "ورش عن نافع - مرتل"].map((name, id) => ({
    name,
    id,
    server: "",
    surah_list: "",
    surah_total: id === 2 ? 36 : 114,
  })),
}

it("applies all conditions to one recording and counts each reader once", () => {
  const recordings = summaries(reader)
  expect(recordings.some((m) => matchesRecording(m, { ...warsh, coverage: "full" }))).toBe(false)
  expect(recordings.some((m) => matchesRecording(m, { ...warsh, style: "معلم" }))).toBe(false)
  expect(recordings.filter((m) => matchesRecording(m, { ...warsh, coverage: "partial" }))).toEqual([
    recordings[2],
  ])
  expect(availableNarrations([reader])).toEqual([
    ["حفص عن عاصم", 1],
    ["ورش عن نافع", 1],
  ])
  expect(readerCaption(reader, warsh, "")).toContain("سور متفرقة")
})

it("distinguishes paths and namesakes and ignores recording styles", () => {
  expect(narrationName("برواية الدوري عن أبي عمرو - بالجمع- - المصحف المجود")).toBe("الدوري عن أبي عمرو")
  expect(narrationName("الدوري عن الكسائي · مرتل")).toBe("الدوري عن الكسائي")
  expect(matchesRecording({ name: "ورش عن نافع من طريق الأزرق", complete: true }, warsh)).toBe(false)
})

it("indexes additional readers without downloading individual recordings during search", () => {
  const directory = withDirectory([])
  const row = directory.find((r) => r.slug === "bahaa-al-din-al-tawalba")!
  const entries = summaries(row)
  expect(row.moshaf).toEqual([])
  expect(entries.some((m) => matchesRecording(m, warsh))).toBe(true)
  const idx = [{ row, key: readerKey(row.name), recordings: entries.map((m) => readerKey(m.name)) }]
  expect(searchReaders(idx, "ورش عن نافع", "", [row.id], true)).toEqual([row])
  expect(searchReaders(idx, "ورش", "", [], true)).toEqual([])
  expect(directory.filter((r) => summaries(r).length).length).toBeGreaterThan(1000)
})
