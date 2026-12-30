import catalogue from "./way2quran-catalogue.json"
import metadata from "./way2quran-index.json"
import { normalizeArabic } from "./quran-reader/mushaf-index"

export type Destination = { reader: string; surah?: number } | { courseId: number }
type MediaChoice = { label: string; request: Destination }
export type Choice = MediaChoice | { label: string; request: { view: string; id?: string } }
export type SearchResult =
  | { kind: "browse"; request: Destination }
  | { kind: "suggest"; choices: Choice[] }

function words(input: string) {
  return normalizeArabic(
    input
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[ـ\u200b-\u200f]/g, "")
      .replace(/[ؤ]/g, "و")
      .replace(/[ئ]/g, "ي")
      .replace(/[^\p{L}\p{M}\p{N}]+/gu, " "),
  )
}

const aliases: [string, string][] = [
  [
    "إسلام صبحي",
    "islam sobhi|islam sobhy|islam subhi|islam sobhi recitations|eslam sobhy|eslam sobhi|اسلام صبحي",
  ],
  ["عبد الرحمن مسعد", "abdul rahman musaad|abdelrahman mosaad|abdulrahman mosad|عبدالرحمن مسعد"],
  [
    "محمد صديق المنشاوي",
    "المنشاوي|منشاوي|minshawi|menshawy|minshawy|al minshawi|محمد صديق المنشاوِى",
  ],
  ["محمود خليل الحصري", "الحصري|حصري|husary|al husary|hussary"],
  [
    "ياسر الدوسري",
    "ياسر الدوسرى|yasser al dosari|yasser al dosary|yasser al dossari|yasser aldosari",
  ],
  ["مشاري راشد العفاسي", "العفاسي|مشاري العفاسي|mishary alafasy|alafasy|mishary rashid alafasy"],
  ["عبد الباسط عبد الصمد", "عبدالباسط عبدالصمد|abdul basit|abdel baset|abdul basit abdul samad"],
  ["ماهر المعيقلي", "المعيقلي|maher al muaiqly|maher al muaiqli"],
  ["أحمد بن علي العجمي", "احمد العجمي|العجمي|ahmed al ajmi"],
  ["عبد الرحمن السديس", "السديس|sudais|al sudais"],
  ["سعود الشريم", "الشريم|shuraim"],
  ["محمد محمود الطبلاوي", "الطبلاوي|tablawi"],
]

// Reference existing course IDs, not array positions or stream URLs.
const lessons: [number, string, string][] = [
  [
    14002,
    "دروس وخواطر الشيخ الشعراوي",
    "محمد متولي الشعراوي|الشعراوي|شعراوي|sha arawi|al shaarawy|shaarawi|sharawi|sha rawi|shaarawy|el shaarawy",
  ],
  [
    14001,
    "قصص الأنبياء للشعراوي",
    "قصص الانبياء للشعراوي|قصص الانبياء الشعراوي|prophets stories by shaarawi",
  ],
  [29, "شرح رياض الصالحين", "شرح رياض الصالحين|riyad as salihin lessons"],
  [
    9,
    "تفسير سورة البقرة لابن باز",
    "تفسير البقره لابن باز|تفسير سوره البقره لابن باز|ibn baz baqarah",
  ],
  [92, "شرح صحيح مسلم", "شرح صحيح مسلم|sahih muslim lessons"],
  [424462, "الشمائل المحمدية", "الشمائل المحمديه|shamail"],
  [2805375, "صحيح السيرة النبوية", "صحيح السيره النبويه|seerah lessons"],
  [8322, "متون الشيخ ياسر سلامة", "ياسر سلامه|yasser salama"],
  [2842940, "متون ودروس صوتية", "عبد المحسن القاسم|عبدالمحسن القاسم"],
  [0, "الدروس", "الدروس|دروس|lessons|lectures"],
]

function reader(name: string): MediaChoice {
  return { label: name, request: { reader: name } }
}

// Compare one missing, extra, substituted or transposed letter, never guess numbers.
function close(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 4) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  if (a.length !== b.length)
    return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1)
  return (
    a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
  )
}

const key = (s: string) => words(s).replace(/ /g, "")
function makeDirectory() {
  const names = new Map<string, MediaChoice>()
  const parts = new Map<string, Set<MediaChoice>>()
  const add = (name: string, slug?: string) => {
    const id = key(name)
    const item = names.get(id) ?? reader(name)
    names.set(id, item)
    if (slug) names.set(key(slug), item)
    for (const part of words(name).split(" ")) {
      if (part.length < 4) continue
      if (!parts.has(part)) parts.set(part, new Set())
      parts.get(part)!.add(item)
    }
  }
  for (const name of Object.keys(metadata.countries)) add(name)
  for (const [, name, slug] of catalogue) add(String(name), String(slug))
  for (const [name, list] of aliases) {
    const item = reader(name)
    for (const alias of list.split("|")) names.set(key(alias), item)
  }
  for (const [courseId, label, list] of lessons) {
    const item = { label, request: { courseId } }
    for (const alias of list.split("|")) names.set(key(alias), item)
  }
  return { names, parts }
}
let directory: ReturnType<typeof makeDirectory> | undefined
const filler =
  /^(?:انا|ممكن|لو|سمحت|عايز|عاوز|عايزه|عاوزه|تفتحلي|تفتح|افتحلي|افتح|هاتلي|هات|جيبلي|جيب|اعرض|وريني|وديني|روح|لي|كده|بقي|بتاع|بتاعت|صفحه|للقاري|القاري|الشيخ|للشيخ|شيخ|بصوت|صوت|تلاوات|تلاوه|قراءه|اسمع|اسمعلي|سمعني|شغل|شغلي|شغللي|تشغل|تشغلي|تفسير|خواطر|دروس|محاضرات|قران|القارئ|للقارئ|بتوع|عن|ابحث|please|can|could|you|i|want|to|listen|show|me|take|open|find|play|the|page|of|by|reciter|recitations|sheikh|shaykh|tafsir|lessons|for|al|el)$/

export function findMedia(input: string): SearchResult | undefined {
  const q = words(input)
  if (
    !q ||
    q.length > 300 ||
    /(?:^| )(?:لا|مش|متفتحش|متشغلش|ما|مين|هل|كيف|ازاي|don t|dont|not|who|why|stop)(?: |$)/.test(q)
  )
    return
  const { names, parts } = (directory ??= makeDirectory())
  const clean = q
    .replace(/^علي /, "")
    .replace(/(?:^| )للشعراوي(?= |$)/g, " الشعراوي")
    .replace(/(?:^| )لاسلام صبحي(?= |$)/g, " اسلام صبحي")
  const tokens = clean.split(" ").filter(Boolean)
  const core = tokens.filter((t) => !filler.test(t)).join("")
  const full = names.get(tokens.join("")) ?? names.get(core)
  const stories = /(قصص|stories|prophets)/.test(q)
  function match(item: MediaChoice, confirm = false): SearchResult {
    if ("courseId" in item.request && item.request.courseId === 14002 && stories)
      item = names.get("قصصالانبياءالشعراوي")!
    return confirm
      ? { kind: "suggest", choices: [item] }
      : { kind: "browse", request: item.request }
  }
  if (full) return match(full)

  if (!core) return
  if (/^(?:ابن|بن)باز$/.test(core))
    return {
      kind: "suggest",
      choices: lessons
        .filter(([id]) => [29, 9, 92].includes(id))
        .map(([courseId, label]) => ({ label, request: { courseId } })),
    }
  // Prefer a complete name embedded in a sentence over a short alias.
  for (let n = Math.min(tokens.length, 7); n > 0; n--) {
    const hits = new Map<string, MediaChoice>()
    for (let i = 0; i + n <= tokens.length; i++) {
      const term = tokens.slice(i, i + n).join("")
      const item = names.get(term)
      if (item && term.length >= 5 && !("courseId" in item.request && item.request.courseId === 0))
        hits.set(item.label, item)
    }
    if (hits.size > 1) return { kind: "suggest", choices: [...hits.values()].slice(0, 4) }
    if (hits.size) {
      const hit = [...hits.values()][0]
      return match(hit, !("courseId" in hit.request && hit.request.courseId === 14002 && stories))
    }
  }
  const matches = new Map<string, MediaChoice>()
  if (core.length >= 4 && !/\d/.test(core)) {
    for (const [term, item] of names) if (close(term, core)) matches.set(item.label, item)
  }
  if (parts.has(core)) {
    const exactParts = [...parts.get(core)!]
    return { kind: "suggest", choices: exactParts.slice(0, 4) }
  }
  if (matches.size) return { kind: "suggest", choices: [...matches.values()].slice(0, 4) }
}

// Only propose navigation. A fuzzy match must never change settings or start audio.
const shortcuts: [string, string, string, string?][] = [
  ["أذكار الصباح", "اذكار الصباح|اذكار الصبح|morning adhkar", "adhkar-list", "morning"],
  ["أذكار المساء", "اذكار المساء|اذكار المسا|evening adhkar", "adhkar-list", "evening"],
  ["أذكار النوم", "اذكار النوم|bedtime adhkar", "adhkar-list", "sleep"],
  ["المواقيت", "مواقيت الصلاه|مواعيد الصلاه|prayer times", "prayer-times"],
  ["التقويم", "التقويم|calendar", "calendar"],
  ["اتجاه القبلة", "القبله|اتجاه القبله|qibla", "qibla"],
  ["التسبيح", "التسبيح|المسبحه|tasbih", "tasbih"],
  ["التلاوات", "التلاوات|recitations", "media", "audio"],
  ["التذكيرات", "التذكيرات|reminders", "reminder-center"],
  ["الإذاعة", "الراديو|الاذاعه|radio", "media", "radio"],
]
export function suggestSection(input: string): SearchResult | undefined {
  const q = key(input)
  if (q.length < 4 || /[0-9]/.test(q)) return
  const choices: Choice[] = []
  for (const [label, list, view, id] of shortcuts) {
    const alias = list.split("|").find((term) => close(key(term), q))
    if (alias) choices.push({ label: /[a-z]/.test(alias) ? alias : label, request: { view, id } })
  }
  if (choices.length) return { kind: "suggest", choices }
}

export function selection(text: string, choices: Choice[]) {
  const q = words(text)
  if (/^(لا|لا شكرا|مش ده|الغاء|الغى|الغي|no|nope|cancel|none)$/.test(q)) return null
  if (
    choices.length === 1 &&
    /^(نعم|نعم هي دي|اه|ايوه|ايوا|ايوه هي دي|هي دي|هو ده|تمام|صح|ماشي|yes|yeah|yep|ok|sure)$/.test(
      q,
    )
  )
    return choices[0]
  const n = [
    "1|١|الاول|الاولي|اول واحد|first|the first one",
    "2|٢|التاني|الثاني|التانيه|تاني واحد|second|the second one",
    "3|٣|التالت|الثالث|third",
    "4|٤|الرابع|fourth",
  ].findIndex((list) => list.split("|").includes(q))
  return choices[n] ?? choices.find((item) => words(item.label) === q)
}
