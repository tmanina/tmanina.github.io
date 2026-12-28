import type { Reciter } from "./audio-quran-data"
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

export function readerKey(name: string) {
  return normalizeArabic(name)
    .replace(/^عمر بن ضياء/, "عمر ضياء")
    .replace(/\s/g, "")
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
