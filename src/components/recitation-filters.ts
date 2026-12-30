import type { Moshaf, Reciter } from "./audio-quran-data"
import metadata from "./way2quran-index.json"
import { readerKey } from "./way2quran"

export type Filters = { narration: string; coverage: "all" | "full" | "partial"; style: string }
export const defaults: Filters = { narration: "", coverage: "all", style: "" }
export type Recording = { name: string; complete: boolean }
// Snapshot of public Way2Quran recording metadata, keyed by slug. Never use this
// summary for playback: loadRecordings rechecks the actual edition and surah list.
const snapshot: Record<string, Recording[]> = metadata.recordings
const countries: Record<string, string> = metadata.countries
const region =
  typeof Intl.DisplayNames === "function" ? new Intl.DisplayNames("ar", { type: "region" }) : null

export function countryOf(reader: Reciter) {
  const code = countries[reader.name]
  return code && /^[A-Z]{2}$/.test(code) ? region?.of(code) : undefined
}

export function narrationName(name: string) {
  return name
    .split(/ · |\s+-/)[0]
    .replace(/^برواية /, "")
    .replace(/^أبي الحارث/, "أبو الحارث")
    .replace("قراءة يعقوب الحضرمي بروايتي رويس وروح", "رويس وروح عن يعقوب الحضرمي")
    .replace(/\s+/g, " ")
    .trim()
}

export function describeEdition(m: Moshaf): Recording {
  return { name: m.name, complete: m.surah_total === 114 }
}

export function summaries(reader: Reciter): Recording[] {
  if (reader.moshaf.length) return reader.moshaf.map(describeEdition)
  return reader.slug ? (snapshot[reader.slug] ?? []) : []
}

export function matchesRecording(entry: Recording, filters: Filters) {
  return (
    (!filters.narration || narrationName(entry.name) === filters.narration) &&
    (filters.coverage === "all" || entry.complete === (filters.coverage === "full")) &&
    (!filters.style || entry.name.includes(filters.style))
  )
}

export function availableNarrations(rows: Reciter[]) {
  const counts = new Map<string, number>()
  for (const reader of rows) {
    const names = new Set(summaries(reader).map((m) => narrationName(m.name)))
    for (const name of names) {
      if (name && name !== "تلاوة") counts.set(name, (counts.get(name) ?? 0) + 1)
    }
  }
  const common = ["حفص عن عاصم", "ورش عن نافع", "قالون عن نافع", "الدوري عن أبي عمرو"]
  const rank = (name: string) => (common.includes(name) ? common.indexOf(name) : common.length)
  return [...counts].sort(([a, x], [b, y]) => rank(a) - rank(b) || y - x || a.localeCompare(b, "ar"))
}

export function recordingQuery(name: string, input: string) {
  const key = readerKey(input)
  return !!key && readerKey(name).includes(key)
}

export function readerCaption(row: Reciter, filters: Filters, input: string, language = "ar") {
  const english = language === "en"
  const entries = summaries(row).filter((m) => matchesRecording(m, filters))
  const match = entries.find((m) => recordingQuery(m.name, input))
  const names = new Set(entries.map((m) => narrationName(m.name)))
  if (!entries.length) return english ? "No recordings available" : "لا توجد تسجيلات حاليًا"
  const title = match
    ? narrationName(match.name)
    : names.size === 2
      ? english ? "Two riwayat" : "روايتان"
      : names.size > 2
        ? english ? names.size + " riwayat" : names.size.toLocaleString("ar-EG") + " روايات"
        : narrationName(entries[0].name)
  const count = row.moshaf.length === 1 ? row.moshaf[0].surah_total : null
  if (english) {
    const full = match ? match.complete : entries.some((m) => m.complete)
    return title + " · " + (full ? "Complete Quran" : count ? count + " surahs" : "Selected surahs")
  }
  return (
    title +
    " · " +
    ((match ? match.complete : entries.some((m) => m.complete))
      ? "مصحف كامل"
      : count
        ? count.toLocaleString("ar-EG") + " سورة"
        : "سور متفرقة")
  )
}
