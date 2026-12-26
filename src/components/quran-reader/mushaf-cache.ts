import { isAndroidTest } from "@/lib/android-test"
import type { Verse } from "./types"
import { getPageForVerse, normalizeArabic } from "./mushaf-index"
import { TOTAL_PAGES } from "./utils"

// Reuse the SW-protected Quran data cache so future SW version bumps never wipe offline Mushaf data
export const MUSHAF_CACHE_NAME = "tmanina-quran-data-v1"

const QURAN_SEARCH_INDEX_URL = "https://api.quran.com/api/v4/quran/verses/imlaei"

export function getPageApiUrl(page: number): string {
  return `https://api.quran.com/api/v4/verses/by_page/${page}?words=true&word_fields=text_uthmani,text_imlaei,code_v1,code_v2,v1_page,v2_page&per_page=50`
}

export function getPageFontUrl(page: number): string {
  return `https://verses.quran.com/fonts/quran/hafs/v2/woff2/p${page}.woff2`
}

export type PageVerse = Verse & { page_number: number }

export interface IndexedVerse {
  verseKey: string
  surahId: number
  ayah: number
  page: number
  text: string
  normalized: string
}

export interface QuranSearchMatch {
  verseKey: string
  surahId: number
  ayah: number
  page: number
  text: string
}

export interface OfflineStatus {
  cachedPages: number
  totalPages: number
  searchIndexCached: boolean
}

export interface OfflineDownloadProgress {
  cachedPages: number
  totalPages: number
  failedPages: number
  done: boolean
}

// In-memory caches for instant 0ms page flips and search within the session
const versesMemoryCache = new Map<number, PageVerse[]>()
const loadedFontFamilies = new Map<number, string>()
const fontPromises = new Map<number, Promise<string>>()
let searchIndexMemory: IndexedVerse[] | null = null
let searchIndexPromise: Promise<IndexedVerse[]> | null = null

function canUseCacheStorage(): boolean {
  return typeof window !== "undefined" && "caches" in window
}

async function openMushafCache(): Promise<Cache | null> {
  if (!canUseCacheStorage()) return null
  try {
    return await window.caches.open(MUSHAF_CACHE_NAME)
  } catch {
    return null
  }
}

export function hasPageInMemory(page: number): boolean {
  return versesMemoryCache.has(page)
}

/**
 * Cache-first page verses fetcher:
 * 1) In-memory map (0ms)
 * 2) Persistent browser Cache Storage (works offline)
 * 3) Network fetch -> persisted in Cache Storage for future offline visits
 */
export async function fetchPageVersesCached(page: number, signal?: AbortSignal): Promise<PageVerse[]> {
  const mem = versesMemoryCache.get(page)
  if (mem) return mem

  const url = getPageApiUrl(page)
  const cache = await openMushafCache()

  if (cache) {
    try {
      const cachedRes = await cache.match(url)
      if (cachedRes && cachedRes.ok) {
        const data = await cachedRes.json()
        const verses: PageVerse[] = data.verses
        if (Array.isArray(verses) && verses.length && !data.pagination?.next_page) {
          versesMemoryCache.set(page, verses)
          return verses
        }
      }
    } catch {
      // Ignore corrupt cache entry and fall through to network
    }
  }

  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`Failed to fetch page ${page}`)
  const clone = response.clone()
  const data = await response.json()
  const verses: PageVerse[] = data.verses
  if (!Array.isArray(verses) || !verses.length || data.pagination?.next_page) {
    throw new Error(`Invalid page ${page} payload`)
  }
  versesMemoryCache.set(page, verses)
  if (cache) {
    cache.put(url, clone).catch(() => {})
  }
  return verses
}

/**
 * Cache-first QCF v2 font loader:
 * Fetches the .woff2 once, saves it to persistent Cache Storage, and loads via ArrayBuffer
 * so previously visited or pre-downloaded pages render identically offline.
 */
export async function loadPageFontCached(page: number): Promise<string> {
  const ready = loadedFontFamilies.get(page)
  if (ready) return ready

  const inflight = fontPromises.get(page)
  if (inflight) return inflight

  const task = (async () => {
    const family = `QCF2_${page}`
    const url = getPageFontUrl(page)
    const cache = await openMushafCache()
    try {
      let response: Response | undefined
      if (cache) {
        response = await cache.match(url)
      }
      if (!response || !response.ok) {
        response = await fetch(url)
        if (!response.ok) throw new Error(`Font fetch failed for page ${page}`)
        if (cache) {
          cache.put(url, response.clone()).catch(() => {})
        }
      }
      const buffer = await response.arrayBuffer()
      const font = new FontFace(family, buffer)
      await font.load()
      document.fonts.add(font)
      loadedFontFamilies.set(page, family)
      return family
    } catch {
      return "HafsPreview"
    } finally {
      fontPromises.delete(page)
    }
  })()

  fontPromises.set(page, task)
  return task
}

/** Quietly pre-cache adjacent page data + font for instant page flipping */
export function prefetchPageInBackground(page: number): void {
  if (page < 1 || page > TOTAL_PAGES) return
  fetchPageVersesCached(page).catch(() => {})
  loadPageFontCached(page).catch(() => {})
}

// Well-known Arabic query aliases that people commonly search by title
const VERSE_ALIASES: { pattern: string; verseKey: string }[] = [
  { pattern: "ايه الكرسي", verseKey: "2:255" },
  { pattern: "الكرسي", verseKey: "2:255" },
  { pattern: "خواتيم البقره", verseKey: "2:285" },
  { pattern: "ايه الدين", verseKey: "2:282" },
  { pattern: "ايه النور", verseKey: "24:35" },
]

/**
 * Load all 6,236 verses (Imlaei Arabic) once and store permanently in Cache Storage.
 * Enables instant (<5ms) 100% offline search across every surah and ayah.
 */
export async function ensureSearchIndex(signal?: AbortSignal): Promise<IndexedVerse[]> {
  if (searchIndexMemory) return searchIndexMemory
  if (searchIndexPromise) return searchIndexPromise

  searchIndexPromise = (async () => {
    const cache = await openMushafCache()
    let rawVerses: { verse_key: string; text_imlaei: string }[] | null = null

    if (cache) {
      try {
        const cachedRes = await cache.match(QURAN_SEARCH_INDEX_URL)
        if (cachedRes && cachedRes.ok) {
          const parsed = await cachedRes.json()
          if (Array.isArray(parsed?.verses) && parsed.verses.length > 6000) {
            rawVerses = parsed.verses
          }
        }
      } catch {
        // Fall through to network
      }
    }

    if (!rawVerses) {
      const res = await fetch(QURAN_SEARCH_INDEX_URL, { signal })
      if (!res.ok) throw new Error("Failed to fetch Quran search index")
      const clone = res.clone()
      const parsed = await res.json()
      if (!Array.isArray(parsed?.verses) || parsed.verses.length < 6000) {
        throw new Error("Invalid Quran search index")
      }
      rawVerses = parsed.verses
      if (cache) {
        cache.put(QURAN_SEARCH_INDEX_URL, clone).catch(() => {})
      }
    }

    const indexed: IndexedVerse[] = rawVerses!.map(v => {
      const [surahId, ayah] = v.verse_key.split(":").map(Number)
      return {
        verseKey: v.verse_key,
        surahId,
        ayah,
        page: getPageForVerse(v.verse_key),
        text: v.text_imlaei,
        normalized: normalizeArabic(v.text_imlaei),
      }
    })
    searchIndexMemory = indexed
    return indexed
  })()

  try {
    return await searchIndexPromise
  } finally {
    searchIndexPromise = null
  }
}

/**
 * Pure local search helper (exported for unit testing too)
 */
export function matchVersesLocally(
  index: readonly IndexedVerse[],
  query: string,
  limit = 40
): { results: QuranSearchMatch[]; total: number } {
  const norm = normalizeArabic(query)
  if (norm.length < 2) return { results: [], total: 0 }

  // Direct verse reference search like "2:255" or "٢:٢٥٥"
  const ascii = query.trim().replace(/[٠-٩]/g, d => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
  const refMatch = ascii.match(/^(\d{1,3})\s*[:/-]\s*(\d{1,3})$/)
  if (refMatch) {
    const key = `${Number(refMatch[1])}:${Number(refMatch[2])}`
    const exact = index.find(v => v.verseKey === key)
    if (exact) {
      return {
        results: [{ verseKey: exact.verseKey, surahId: exact.surahId, ayah: exact.ayah, page: exact.page, text: exact.text }],
        total: 1,
      }
    }
  }

  const exactPhrase: QuranSearchMatch[] = []
  const allWords: QuranSearchMatch[] = []
  const seen = new Set<string>()

  // Check popular title aliases first (e.g. "آية الكرسي" -> 2:255)
  for (const alias of VERSE_ALIASES) {
    if (norm === alias.pattern || norm.includes(alias.pattern)) {
      const hit = index.find(v => v.verseKey === alias.verseKey)
      if (hit && !seen.has(hit.verseKey)) {
        seen.add(hit.verseKey)
        exactPhrase.push({
          verseKey: hit.verseKey,
          surahId: hit.surahId,
          ayah: hit.ayah,
          page: hit.page,
          text: hit.text,
        })
      }
    }
  }

  const tokens = norm.split(" ").filter(Boolean)

  for (const v of index) {
    if (seen.has(v.verseKey)) continue
    if (v.normalized.includes(norm)) {
      seen.add(v.verseKey)
      exactPhrase.push({
        verseKey: v.verseKey,
        surahId: v.surahId,
        ayah: v.ayah,
        page: v.page,
        text: v.text,
      })
    } else if (tokens.length > 1 && tokens.every(t => v.normalized.includes(t))) {
      seen.add(v.verseKey)
      allWords.push({
        verseKey: v.verseKey,
        surahId: v.surahId,
        ayah: v.ayah,
        page: v.page,
        text: v.text,
      })
    }
  }

  const combined = [...exactPhrase, ...allWords]
  return { results: combined.slice(0, limit), total: combined.length }
}

/**
 * Search across all 6,236 Quran verses:
 * Uses the cached full-Quran index first (instant + 100% offline!).
 * Falls back to api.quran.com/api/v4/search (without the broken language=ar param) only if the index cannot be loaded.
 */
export async function searchQuranVerses(
  query: string,
  signal?: AbortSignal
): Promise<{ results: QuranSearchMatch[]; total: number }> {
  try {
    const index = await ensureSearchIndex(signal)
    return matchVersesLocally(index, query)
  } catch (err) {
    if (signal?.aborted) throw err
    // Fallback to online search endpoint (note: omit language=ar which returns 204)
    const res = await fetch(
      `https://api.quran.com/api/v4/search?q=${encodeURIComponent(query.trim())}&size=25`,
      { signal }
    )
    if (!res.ok || res.status === 204) throw new Error("Online search failed")
    const data = await res.json()
    const raw: { verse_key: string; text: string }[] = Array.isArray(data?.search?.results)
      ? data.search.results
      : []
    const results: QuranSearchMatch[] = raw.map(item => {
      const [surahId, ayah] = item.verse_key.split(":").map(Number)
      return {
        verseKey: item.verse_key,
        surahId,
        ayah,
        page: getPageForVerse(item.verse_key),
        text: item.text,
      }
    })
    return {
      results,
      total: Number(data?.search?.total_results) || results.length,
    }
  }
}

// Only the Android app owns this origin. Keep bookmarks, reading state and other caches.
export async function removeAndroidMushaf() {
  if (!isAndroidTest() || !canUseCacheStorage()) throw new Error("Unavailable")
  await window.caches.delete(MUSHAF_CACHE_NAME)
  versesMemoryCache.clear()
  searchIndexMemory = null
  loadedFontFamilies.clear()
}

/** Count how many Mushaf pages + search index are already stored offline */
export async function getOfflineCacheStatus(): Promise<OfflineStatus> {
  const cache = await openMushafCache()
  if (!cache) {
    return { cachedPages: 0, totalPages: TOTAL_PAGES, searchIndexCached: !!searchIndexMemory }
  }
  try {
    const keys = await cache.keys()
    const urlSet = new Set(keys.map(req => req.url))
    let cachedPages = 0
    for (let p = 1; p <= TOTAL_PAGES; p++) {
      if (urlSet.has(getPageApiUrl(p)) && (!isAndroidTest() || urlSet.has(getPageFontUrl(p)))) cachedPages++
    }
    return {
      cachedPages,
      totalPages: TOTAL_PAGES,
      searchIndexCached: urlSet.has(QURAN_SEARCH_INDEX_URL) || !!searchIndexMemory,
    }
  } catch {
    return { cachedPages: 0, totalPages: TOTAL_PAGES, searchIndexCached: !!searchIndexMemory }
  }
}

/**
 * Download and cache the entire 604-page Madani Mushaf (verses + QCF v2 fonts)
 * and the full-Quran search index into persistent Cache Storage.
 * Automatically skips already-cached pages and supports pausing via AbortSignal.
 */
export async function downloadFullMushafOffline(
  onProgress: (progress: OfflineDownloadProgress) => void,
  signal?: AbortSignal
): Promise<OfflineDownloadProgress> {
  const cache = await openMushafCache()
  if (!cache) {
    throw new Error("Cache Storage unavailable")
  }

  // 1. Cache full Quran search index first (single request, enables offline search immediately)
  try {
    await ensureSearchIndex(signal)
  } catch {
    if (signal?.aborted) {
      const status = await getOfflineCacheStatus()
      return { cachedPages: status.cachedPages, totalPages: TOTAL_PAGES, failedPages: 0, done: false }
    }
  }

  // 2. Inspect existing cache keys in one pass
  const existingKeys = new Set((await cache.keys()).map(r => r.url))
  const missingPages: number[] = []
  let cachedPages = 0

  for (let p = 1; p <= TOTAL_PAGES; p++) {
    const hasApi = existingKeys.has(getPageApiUrl(p))
    const hasFont = existingKeys.has(getPageFontUrl(p))
    if (hasApi && hasFont) {
      cachedPages++
    } else {
      missingPages.push(p)
    }
  }

  let failedPages = 0
  onProgress({ cachedPages, totalPages: TOTAL_PAGES, failedPages, done: missingPages.length === 0 })

  const BATCH_SIZE = 6
  for (let i = 0; i < missingPages.length; i += BATCH_SIZE) {
    if (signal?.aborted) {
      return { cachedPages, totalPages: TOTAL_PAGES, failedPages, done: false }
    }
    const batch = missingPages.slice(i, i + BATCH_SIZE)
    await Promise.all(
      batch.map(async p => {
        if (signal?.aborted) return
        try {
          const apiUrl = getPageApiUrl(p)
          const fontUrl = getPageFontUrl(p)

          if (!existingKeys.has(apiUrl)) {
            const apiRes = await fetch(apiUrl, { signal })
            if (!apiRes.ok) throw new Error("api failed")
            await cache.put(apiUrl, apiRes)
            existingKeys.add(apiUrl)
          }

          if (!existingKeys.has(fontUrl)) {
            const fontRes = await fetch(fontUrl, { signal })
            if (!fontRes.ok) throw new Error("font failed")
            await cache.put(fontUrl, fontRes)
            existingKeys.add(fontUrl)
          }

          cachedPages++
        } catch {
          if (!signal?.aborted) failedPages++
        }
      })
    )
    onProgress({
      cachedPages,
      totalPages: TOTAL_PAGES,
      failedPages,
      done: i + BATCH_SIZE >= missingPages.length && !signal?.aborted,
    })
  }

  const finalState: OfflineDownloadProgress = {
    cachedPages,
    totalPages: TOTAL_PAGES,
    failedPages,
    done: !signal?.aborted && cachedPages >= TOTAL_PAGES,
  }
  onProgress(finalState)
  return finalState
}
