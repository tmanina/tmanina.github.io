import { TOTAL_PAGES } from "./utils"

const LAST_PAGE_KEY = "tmanina_text_mushaf_last_page"
const BOOKMARKS_KEY = "tmanina_text_mushaf_bookmarks"
const FAVORITES_KEY = "tmanina_text_mushaf_favorites"

export interface PageBookmark {
  page: number
  surahId: number
  juz: number
  hizb: number
  savedAt: number
}

export interface FavoriteVerse {
  verseKey: string
  page: number
  surahId: number
  ayah: number
  text: string
  savedAt: number
}

function canUseStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined"
}

export function loadLastPage(): number {
  if (!canUseStorage()) return 1
  try {
    const raw = window.localStorage.getItem(LAST_PAGE_KEY)
    const parsed = Number(raw)
    if (Number.isInteger(parsed) && parsed >= 1 && parsed <= TOTAL_PAGES) {
      return parsed
    }
  } catch {
    // Ignore storage read errors
  }
  return 1
}

export function saveLastPage(page: number): void {
  if (!canUseStorage() || !Number.isInteger(page) || page < 1 || page > TOTAL_PAGES) return
  try {
    window.localStorage.setItem(LAST_PAGE_KEY, String(page))
  } catch {
    // Ignore quota/storage errors
  }
}

export function loadBookmarks(): PageBookmark[] {
  if (!canUseStorage()) return []
  try {
    const raw = window.localStorage.getItem(BOOKMARKS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (item): item is PageBookmark =>
        item &&
        typeof item === "object" &&
        Number.isInteger(item.page) &&
        item.page >= 1 &&
        item.page <= TOTAL_PAGES &&
        typeof item.surahId === "number" &&
        typeof item.juz === "number" &&
        typeof item.hizb === "number" &&
        typeof item.savedAt === "number"
    )
  } catch {
    return []
  }
}

export function saveBookmarks(bookmarks: PageBookmark[]): void {
  if (!canUseStorage()) return
  try {
    window.localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(bookmarks))
  } catch {
    // Ignore storage write errors
  }
}

export function loadFavorites(): FavoriteVerse[] {
  if (!canUseStorage()) return []
  try {
    const raw = window.localStorage.getItem(FAVORITES_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (item): item is FavoriteVerse =>
        item &&
        typeof item === "object" &&
        typeof item.verseKey === "string" &&
        item.verseKey.includes(":") &&
        Number.isInteger(item.page) &&
        item.page >= 1 &&
        item.page <= TOTAL_PAGES &&
        typeof item.surahId === "number" &&
        typeof item.ayah === "number" &&
        typeof item.text === "string" &&
        typeof item.savedAt === "number"
    )
  } catch {
    return []
  }
}

export function saveFavorites(favorites: FavoriteVerse[]): void {
  if (!canUseStorage()) return
  try {
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites))
  } catch {
    // Ignore storage write errors
  }
}
