import { expect, it } from "vitest"
import { selection } from "./assistant-search"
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
  expect(parseCommand("شغل ياسين للمنشاوي")).toMatchObject({
    request: { surah: 36, reader: "المنشاوي" },
  })
  expect(parseCommand("Play surah 18")).toMatchObject({ request: { surah: 18 } })
})

it("validates page and timer bounds and handles common Egyptian phrases", () => {
  expect(parseCommand("افتح المصحف صفحة ٢٥٠")).toEqual({ kind: "page", page: 250 })
  expect(parseCommand("افتح أذكار الصباح")).toEqual({
    kind: "open",
    view: "adhkar-list",
    id: "morning",
  })
  expect(parseCommand("شغّل إذاعة القرآن الكريم")).toEqual({
    kind: "control",
    action: { station: 0 },
  })
  expect(parseCommand("وقف الصوت بعد نص ساعة")).toEqual({
    kind: "control",
    action: { minutes: 30 },
  })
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

it("opens named readers and lessons without starting a recording", () => {
  for (const q of [
    "إسْلام صُبْحى",
    "هاتلي تلاوات إسلام صبحي",
    "عايز أسمع اسلام صبحي",
    "افتحلي القارئ اسلام صبحي",
    "Show me Islam Sobhi",
    "play Eslam Sobhy",
    "ممكن تفتحلي صفحه اسلام صبحي",
  ]) {
    expect(parseCommand(q), q).toEqual({ kind: "browse", request: { reader: "إسلام صبحي" } })
  }
  for (const q of [
    "تفسير الشعراوي",
    "دروس الشيخ محمد متولي الشعراوي",
    "الشعراوي",
    "هاتلي خواطر الشيخ الشعراوى",
    "Shaarawi lessons",
    "Tafsir Al-Shaarawi",
  ]) {
    expect(parseCommand(q), q).toMatchObject({ kind: "browse", request: { courseId: 14002 } })
  }
  expect(parseCommand("قصص الأنبياء للشعراوي")).toMatchObject({
    kind: "browse",
    request: { courseId: 14001 },
  })
  expect(parseCommand("play surah Al-Kahf by Islam Sobhi")).toMatchObject({
    kind: "audio",
    request: { reader: "إسلام صبحي", surah: 18 },
  })
  expect(parseCommand("تفسير")).toMatchObject({ kind: "open", id: "mushaf-tafsir" })
})
it("asks before a correction and preserves the requested surah", () => {
  expect(parseCommand("اسلام صبي")).toMatchObject({
    kind: "suggest",
    choices: [{ request: { reader: "إسلام صبحي" } }],
  })
  expect(parseCommand("تفسير الشعروي")).toMatchObject({
    kind: "suggest",
    choices: [{ request: { courseId: 14002 } }],
  })
  expect(parseCommand("شغل سورة مريم بصوت اسلام صبي")).toMatchObject({
    kind: "suggest",
    choices: [{ request: { reader: "إسلام صبحي", surah: 19 } }],
  })
  expect(parseCommand("الدوسري")).toMatchObject({ kind: "suggest" })
  for (const q of [
    "لا افتح اسلام صبحي",
    "مش عايز المنشاوي",
    "don't play Islam Sobhi",
    "مين اسلام صبحي",
  ])
    expect(parseCommand(q), q).toBeUndefined()
})

it("handles replies in context without reusing a stale selection", () => {
  const first = { label: "إسلام صبحي", request: { reader: "إسلام صبحي" } }
  const second = { label: "دروس الشعراوي", request: { courseId: 14002 } }
  for (const q of ["نعم هي دي", "ايوه", "Yes!"]) expect(selection(q, [first])).toBe(first)
  for (const q of ["لا", "لأ", "cancel"]) expect(selection(q, [first])).toBeNull()
  for (const q of ["التاني", "٢", "second"]) expect(selection(q, [first, second])).toBe(second)
  expect(selection("آه", [first, second])).toBeUndefined()
  expect(selection("افتح القبلة", [first])).toBeUndefined()
  expect(parseCommand("مش عارف إيه إسلام صبحي")).toMatchObject({ kind: "browse" })
  expect(parseCommand("ممكن تشغل سورة مريم اسلام صبحي")).toMatchObject({
    kind: "audio",
    request: { reader: "إسلام صبحي", surah: 19 },
  })
  expect(parseCommand("فيه قارئ اسمه إسلام صبحي كده")).toMatchObject({ kind: "suggest" })
  expect(parseCommand("أنا فين في الختمة")).toMatchObject({ kind: "answer" })
})

it("confirms small spelling slips in navigation without executing fuzzy controls", () => {
  expect(parseCommand("هاتلي اذكار الصاح")).toMatchObject({
    kind: "suggest",
    choices: [{ request: { view: "adhkar-list", id: "morning" } }],
  })
  expect(parseCommand("Open prayer tims")).toMatchObject({
    kind: "suggest",
    choices: [{ request: { view: "prayer-times" } }],
  })
  expect(parseCommand("وقف بع ٢ دقيقه")).toBeUndefined()
  expect(parseCommand("افتح اسلام")).toMatchObject({ kind: "suggest" })
})
