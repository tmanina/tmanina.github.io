import type { HadithItem, SharhEntry } from "./hadith-utils"

export interface Topic {
  id: string
  title: string
  parent_id: string | null
  hadeeths_count: string
}

export interface TopicHadith {
  item: HadithItem
  entry: (SharhEntry & { benefits: string[] }) | null
  english: boolean
}

export const PAGE_SIZE = 10
const base = "https://hadeethenc.com/api/v1/"

async function request(path: string, params: Record<string, string>, signal: AbortSignal): Promise<unknown> {
  const query = new URLSearchParams(params)
  const response = await fetch(`${base}${path}/?${query}`, { signal, credentials: "omit" })
  if (response.status === 204 || (response.status === 404 && path === "hadeeths/list")) return null
  if (!response.ok) throw new Error("HadeethEnc request failed")
  return response.json()
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value)
}

function id(value: unknown): value is string {
  return typeof value === "string" && /^\d+$/.test(value)
}

export async function getTopics(signal: AbortSignal): Promise<Topic[]> {
  const data = await request("categories/list", { language: "ar" }, signal)
  if (!Array.isArray(data)) throw new Error("Invalid categories")
  return data.filter((t): t is Topic => record(t) && id(t.id) && typeof t.title === "string" &&
    id(t.hadeeths_count) && (t.parent_id === null || id(t.parent_id)))
}

function ids(data: unknown) {
  if (!Array.isArray(data)) throw new Error("Invalid list")
  return [...new Set(data.flatMap(row => record(row) && id(row.id) ? [row.id] : []))]
}

export async function searchHadiths(phrase: string, signal: AbortSignal) {
  const data = await request("hadeeths/search", { phrase, language: "ar" }, signal)
  return data === null ? [] : ids(data)
}

export function toTopicHadith(row: unknown): TopicHadith {
  if (!record(row) || !id(row.id) || typeof row.hadeeth !== "string" || !row.hadeeth.trim()) {
    throw new Error("Invalid hadith")
  }
  const item: HadithItem = {
    collection: "hadeethenc", bookNumber: "ar", hadithNumber: row.id,
    chapterTitle: { ar: typeof row.attribution === "string" ? row.attribution : null, en: null },
    ar: { text: row.hadeeth, grades: typeof row.grade === "string" && row.grade ? [{ grade: row.grade, graded_by: null }] : [] },
    en: { text: "", grades: [] },
  }
  const entry = typeof row.explanation === "string" && row.explanation ? {
    text: row.explanation, scholar: "", source: "موسوعة الأحاديث النبوية · HadeethEnc.com",
    sourceUrl: `https://hadeethenc.com/ar/browse/hadith/${row.id}`,
    benefits: Array.isArray(row.hints) ? row.hints.filter((v): v is string => typeof v === "string") : [],
  } : null
  return { item, entry, english: Array.isArray(row.translations) && row.translations.includes("en") }
}

export async function getTranslation(number: string, signal: AbortSignal) {
  const data = await request("hadeeths/one", { id: number, language: "en" }, signal)
  if (!record(data) || data.id !== number || typeof data.hadeeth !== "string" || !data.hadeeth) {
    throw new Error("Invalid translation")
  }
  return data.hadeeth
}

export type Selection = { topic: Topic } | { title: string; ids: string[] }

export async function getTopicPage(selection: Selection, page: number, signal: AbortSignal) {
  const start = (page - 1) * PAGE_SIZE
  let numbers: string[]
  let total: number
  if ("topic" in selection) {
    const data = await request("hadeeths/list", {
      language: "ar", category_id: selection.topic.id, page: String(page), per_page: String(PAGE_SIZE),
    }, signal)
    if (data === null) return { rows: [], total: 0 }
    if (!record(data) || !record(data.meta) || !id(String(data.meta.total_items))) throw new Error("Invalid page")
    numbers = ids(data.data)
    total = Number(data.meta.total_items)
  } else {
    numbers = selection.ids.slice(start, start + PAGE_SIZE)
    total = selection.ids.length
  }
  if (!numbers.length) return { rows: [], total }
  const data = await request("hadeeths/multiple", { ids: numbers.join(","), language: "ar" }, signal)
  if (!Array.isArray(data)) throw new Error("Invalid details")
  const results = new Map(data.map(toTopicHadith).map(row => [row.item.hadithNumber, row]))
  const rows = numbers.map(number => {
    const row = results.get(number)
    if (!row) throw new Error("Missing hadith")
    return row
  })
  return { rows, total }
}
