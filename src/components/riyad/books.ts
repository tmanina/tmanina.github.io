import { normalizeArabic } from "@/components/hadith/hadith-utils"

export const books = {
  9260: { title: "شرح رياض الصالحين", author: "محمد بن صالح العثيمين", subtitle: "المتن مع الشرح", count: 3784 },
  2348: { title: "رياض الصالحين", author: "الإمام النووي", subtitle: "المتن بتحقيق ماهر الفحل", count: 2107 },
} as const

export type Edition = keyof typeof books
export type Page = {
  id: number
  part: string
  printed: number
  title: string
  body: string[]
  notes: string[]
}

export const ar = (n: number) => n.toLocaleString("ar-EG", { useGrouping: false })
export const source = (book: Edition, page: number) => `https://shamela.ws/book/${book}/${page}`

export function clean(value: string) {
  return normalizeArabic(value).replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 1632))
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim()
}

// An explicit heading in the same source is the only cue for folding commentary.
// In particular, no inference from a hadith number, chapter, or another edition.
export function marker(paragraph: string) {
  return clean(paragraph) === "الشرح"
}

export function indexOfChapters(pages: Page[]) {
  return pages.filter((page, i) => i === 0 || (page.title && page.title !== pages[i - 1].title))
}

export function parsePages(raw: string, book: Edition): Page[] {
  const pages = JSON.parse(raw)
  if (!Array.isArray(pages) || pages.length !== books[book].count ||
    !pages.every((page: Page, i) => page?.id === i + 1 && typeof page.title === "string" &&
      typeof page.part === "string" && Number.isInteger(page.printed) &&
      [page.body, page.notes].every(list => Array.isArray(list) && list.every(s => typeof s === "string")))) {
    throw new Error("Invalid edition")
  }
  return pages
}

// Explicit downloads live separately from disposable HTTP responses.
// Removing a download never clears the user's bookmarks or reading position.
export async function downloadStore(book: Edition, action: "get" | "save" | "remove", data?: Blob) {
  return new Promise<Blob | undefined>((resolve, reject) => {
    const open = indexedDB.open("tmanina-riyad-editions", 1)
    open.onupgradeneeded = () => open.result.createObjectStore("books")
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      const transaction = db.transaction("books", action === "get" ? "readonly" : "readwrite")
      const store = transaction.objectStore("books")
      const request = action === "get" ? store.get(book) : action === "save" ? store.put(data, book) : store.delete(book)
      transaction.oncomplete = () => resolve(action === "get" ? request.result : undefined)
      transaction.onabort = () => reject(transaction.error)
      db.close()
    }
  })
}
