import { expect, it } from "vitest"
import { parseCommand } from "./assistant-commands"
import { surahNames } from "./audio-quran-data"

it("accepts all 114 surah names, Arabic numerals and the dictated spelling", () => {
  for (const [id, name] of Object.entries(surahNames)) {
    expect(parseCommand("شغّل سورة " + name)).toEqual({
      kind: "audio",
      request: { surah: Number(id), reader: "" },
    })
  }
  expect(parseCommand("شغلي صورة البقرة بصوت المنشاوي")).toEqual({
    kind: "audio",
    request: { surah: 2, reader: "المنشاوي" },
  })
  expect(parseCommand("شغل لي سورة ١٨")).toMatchObject({ request: { surah: 18 } })
  expect(parseCommand("افتح سورة الكهف")).toEqual({ kind: "page", page: 293 })
  expect(parseCommand("شغل ياسين للمنشاوي")).toMatchObject({ request: { surah: 36, reader: "المنشاوي" } })
  expect(parseCommand("Play surah 18")).toMatchObject({ request: { surah: 18 } })
})

it("validates page and timer bounds and handles common Egyptian phrases", () => {
  expect(parseCommand("افتح المصحف صفحة ٢٥٠")).toEqual({ kind: "page", page: 250 })
  expect(parseCommand("افتح أذكار الصباح")).toEqual({ kind: "open", view: "adhkar-list", id: "morning" })
  expect(parseCommand("شغّل إذاعة القرآن الكريم")).toEqual({ kind: "control", action: { station: 0 } })
  expect(parseCommand("وقف الصوت بعد نص ساعة")).toEqual({ kind: "control", action: { minutes: 30 } })
  expect(parseCommand("ظبط مؤقت ١٥ دقيقة")).toEqual({ kind: "control", action: { minutes: 15 } })
  expect(parseCommand("خلي التطبيق دارك")).toEqual({ kind: "theme", theme: "dark" })
  for (const q of ["صفحة ٦٠٥", "صفحة 0", "وقف بعد 0 دقيقة", "وقف بعد 9999 دقيقة", "شغل سورة 115"])
    expect(parseCommand(q)?.kind).toBe("answer")
  for (const q of ["لا تشغل الراديو", "ازاي أشغل الراديو؟", "شغلش", "javascript:alert(1)"])
    expect(parseCommand(q)).toBeUndefined()
})

it("answers locally from the selected city and progress", () => {
  expect(parseCommand("فاضل كام على المغرب؟")).toMatchObject({
    kind: "answer",
    text: expect.stringContaining("المغرب"),
  })
  expect(parseCommand("فين وصلت في الختمة؟")).toMatchObject({
    kind: "answer",
    text: expect.stringContaining("604"),
  })
})
