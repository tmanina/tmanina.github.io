import catalogue from "./way2quran-catalogue.json"
import type { Moshaf, Reciter } from "./audio-quran-data"
import { normalizeArabic } from "./quran-reader/mushaf-index"

// Stable ids for favorites. Keep a reviewed catalogue if the metadata API is unavailable.
// Only metadata is cached here. Audio streams from the provider's media host.
const readers = [
  {
    id: -101,
    slug: "abdul-rahman-musaad",
    name: "عبد الرحمن مسعد",
    surahs: [11, 15, 17, 25, 32, 49, 67, 73, 78, 87, 88, 93, 94, 95, 100, 101, 107, 112, 113, 114],
  },
  {
    id: -102,
    slug: "omar-diaa-al-din",
    name: "عمر ضياء الدين",
    surahs: [
      2, 3, 4, 5, 6, 8, 9, 10, 12, 14, 15, 17, 18, 19, 20, 23, 24, 25, 29, 31, 32, 33, 34, 35, 36, 37, 38, 40,
      41, 44, 46, 47, 49, 50, 53, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 66, 67, 68, 69, 70, 71, 72, 73, 74,
      75, 76, 77, 78,
    ],
  },
  {
    id: -103,
    slug: "muhammad-abadh",
    name: "محمد عبادة",
    surahs: Array.from({ length: 114 }, (_, i) => i + 1),
  },
]

function readerWords(value: string) {
  return normalizeArabic(value.normalize("NFKC"))
    .replace(/[ؤ]/g, "و")
    .replace(/[ئ]/g, "ي")
    .replace(/[ـء\u200b-\u200f]/g, "")
    .replace(/ی/g, "ي")
    .replace(/ک/g, "ك")
    .replace(/(^|\s)(الشيخ|القاري|القارئ|بن|ابن)(?=\s|$)/g, " ")
    .trim()
}
export function readerKey(name: string) {
  return readerWords(name).replace(/\s/g, "")
}

export function way2Readers(read: (url: string) => Promise<unknown>) {
  return Promise.all(
    readers.map(async ({ id, slug, name, surahs }): Promise<Reciter> => {
      try {
        const result = (await read("https://way2quran.com/api/public/v1/reciters/" + slug)) as {
          data?: { slug: string; recitations: { slug: string; surahs: number[] }[] }
        }
        const data = result?.data
        const list =
          data?.slug === slug && Array.isArray(data.recitations)
            ? data.recitations.find((r) => r?.slug === "hafs-an-asim")?.surahs
            : null
        if (
          Array.isArray(list) &&
          list.length &&
          list.every((n) => Number.isInteger(n) && n >= 1 && n <= 114)
        ) {
          surahs = [...new Set(list)].sort((a, b) => a - b)
        }
      } catch {
        // The independent media host may still be available.
      }
      return {
        id,
        name,
        creditUrl: "https://way2quran.com/ar/reciters/" + slug,
        moshaf: [
          {
            id,
            name: "حفص عن عاصم",
            surah_total: surahs.length,
            surah_list: surahs.join(","),
            server: "https://media.way2quran.com/" + slug + "/hafs-an-asim/",
          },
        ],
      }
    }),
  )
}

const api = "https://way2quran.com/api/public/v1"
const directory: Reciter[] = catalogue.map(([id, name, slug]) => ({
  id: Number(id),
  name: String(name),
  slug: String(slug),
  moshaf: [],
  creditUrl: "https://way2quran.com/ar/reciters/" + slug,
}))

// The reviewed snapshot omits group recordings, aliases and existing readers.
// Recheck at runtime in case either live catalogue has grown since the snapshot.
export function withDirectory(existing: Reciter[]) {
  const key = readerKey
  const seen = new Set(existing.map((r) => key(r.name)))
  const rows = [...existing]
  for (const row of directory) {
    const name = key(row.name)
    if (seen.has(name)) continue
    seen.add(name)
    rows.push(row)
  }
  return rows
}

const styles: Record<string, string> = { murattal: "مرتل", mujawwad: "مجود", muallim: "معلم", hadr: "حدر", newkhatma: "ختمة جديدة" }
const safeSlug = /^[a-zA-Z0-9_'-]+$/
export function recordings(slug: string, value: unknown): Moshaf[] {
  const data = (value as { data?: { slug: string; recitations: unknown[] } })?.data
  if (!safeSlug.test(slug) || data?.slug !== slug || !Array.isArray(data.recitations)) return []
  const seen = new Set<string>()
  return data.recitations.flatMap((entry, index) => {
    const r = entry as { slug: string; nameAr: string; style: string | null; surahs: number[] }
    if (
      !r ||
      typeof r.slug !== "string" ||
      !safeSlug.test(r.slug) ||
      typeof r.nameAr !== "string" ||
      !r.nameAr.trim() ||
      (r.style != null && (typeof r.style !== "string" || !safeSlug.test(r.style))) ||
      !Array.isArray(r.surahs)
    )
      return []
    const ids = [...new Set(r.surahs.filter((n) => Number.isInteger(n) && n >= 1 && n <= 114))].sort(
      (a, b) => a - b,
    )
    const style = r.style ?? "none"
    const path = slug + "/" + r.slug
    const key = path + "/" + style
    if (!ids.length || seen.has(key)) return []
    seen.add(key)
    return [
      {
        id: index + 1,
        name: r.nameAr + (r.style ? " · " + (styles[r.style] || r.style) : ""),
        server: "",
        surah_total: ids.length,
        surah_list: ids.join(","),
        source: { path, style },
      },
    ]
  })
}

async function request(path: string, signal: AbortSignal) {
  const response = await fetch(api + path, { signal })
  if (!response.ok) throw Error()
  return response.json()
}

const editions = new Map<string, Moshaf[]>()
export async function loadRecordings(slug: string, signal: AbortSignal) {
  const cached = editions.get(slug)
  if (cached) return cached
  const result = recordings(slug, await request("/reciters/" + slug, signal))
  if (!result.length) throw Error()
  editions.set(slug, result)
  return result
}

export async function streamUrl(source: NonNullable<Moshaf["source"]>, id: number, signal: AbortSignal) {
  const result = await request("/audio/" + source.path + "/" + id + "?style=" + source.style, signal)
  const link = result?.data?.url
  if (
    typeof link !== "string" ||
    !link.startsWith("https://media.way2quran.com/") ||
    (result.data.style ?? "none") !== source.style
  )
    throw Error()
  return link
}

export function searchReaders(
  index: { row: Reciter; key: string; recordings?: string[] }[],
  input: string,
  filter: string,
  favorites: number[],
  onlyFavorites: boolean,
) {
  const terms = readerWords(input).split(/\s+/).filter(Boolean)
  const query = terms.join("")
  const liked = new Set(favorites)
  const result: { reader: Reciter; rank: number }[] = []
  for (const { row, key, recordings } of index) {
    const favorite = liked.has(row.id)
    if (onlyFavorites && !favorite) continue
    if (filter && !row.moshaf.some((m) => m.name.includes(filter))) continue
    const rank =
      key === query
        ? 0
        : key.startsWith(query)
          ? 1
          : key.includes(query)
            ? 2
            : terms.every((t) => key.includes(t)) || recordings?.some(name => name.includes(query))
              ? 3
              : 4
    if (rank < 4) result.push({ reader: row, rank: query ? rank * 2 + (favorite ? 0 : 1) : favorite ? 0 : 1 })
  }
  return result.sort((a, b) => a.rank - b.rank).map((item) => item.reader)
}
