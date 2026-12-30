"use client"

import { isAndroidTest } from "@/lib/android-test"
import { lightSearchIndex } from "./light-mushaf"
import { useEffect, useMemo, useRef, useState } from "react"
import {
  Bookmark,
  BookOpen,
  CheckCircle2,
  CloudDownload,
  Compass,
  Copy,
  Heart,
  Loader2,
  Pause,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react"
import {
  getQuarterBadge,
  getQuarterForPage,
  getQuarterLabel,
  normalizeArabic,
  QUARTER_INDEX,
  SURAH_INDEX,
  type QuarterIndexItem,
} from "./mushaf-index"
import {
  matchVersesLocally, searchQuranVerses,
  type OfflineStatus,
  type QuranSearchMatch,
} from "./mushaf-cache"
import type { FavoriteVerse, PageBookmark } from "./mushaf-storage"
import { getJuzNumber, surahNames, TOTAL_PAGES, toArabicNumeral } from "./utils"
import styles from "./text-mushaf.module.css"

export type DrawerTab = "surahs" | "quarters" | "search" | "bookmarks" | "favorites"

interface MushafDrawerProps {
  initialTab: DrawerTab
  currentPage: number
  currentSurahId?: number
  bookmarks: PageBookmark[]
  favorites: FavoriteVerse[]
  isCurrentPageBookmarked: boolean
  offlineStatus: OfflineStatus
  downloadingOffline: boolean
  onStartOfflineDownload: () => void
  onPauseOfflineDownload: () => void
  onRemoveOffline?: () => Promise<void>
  onClose: () => void
  onSelectPage: (page: number, highlightVerse?: string) => void
  onToggleBookmark: () => void
  onRemoveBookmark: (page: number) => void
  onRemoveFavorite: (verseKey: string) => void
  onOpenTafsir: (verseKey: string) => void
  onCopyText: (text: string) => void
}

const QUICK_SEARCH_TERMS = ["آية الكرسي", "إن مع العسر يسرا", "ربنا آتنا", "حسبنا الله"]

const TABS: { id: DrawerTab; label: string; icon: typeof BookOpen }[] = [
  { id: "surahs", label: "السور", icon: BookOpen },
  { id: "quarters", label: "الأرباع", icon: Compass },
  { id: "search", label: "بحث", icon: Search },
  { id: "bookmarks", label: "العلامات", icon: Bookmark },
  { id: "favorites", label: "المفضلة", icon: Heart },
]

function formatSavedDate(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat("ar-EG", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(timestamp))
  } catch {
    return ""
  }
}

function renderHighlightedVerse(text: string, query: string) {
  const tokens = normalizeArabic(query).split(" ").filter(t => t.length >= 2)
  if (!tokens.length) return text
  return text.split(" ").map((word, idx) => {
    const normWord = normalizeArabic(word)
    const hit = tokens.some(t => normWord.includes(t))
    return (
      <span key={idx} className={hit ? styles.matchMark : undefined}>
        {word}{" "}
      </span>
    )
  })
}

export function MushafDrawer({
  initialTab,
  currentPage,
  currentSurahId,
  bookmarks,
  favorites,
  isCurrentPageBookmarked,
  offlineStatus,
  downloadingOffline,
  onStartOfflineDownload,
  onPauseOfflineDownload,
  onRemoveOffline,
  onClose,
  onSelectPage,
  onToggleBookmark,
  onRemoveBookmark,
  onRemoveFavorite,
  onOpenTafsir,
  onCopyText,
}: MushafDrawerProps) {
  const [confirmRemoval, setConfirmRemoval] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [tab, setTab] = useState<DrawerTab>(initialTab)
  const [surahQuery, setSurahQuery] = useState("")
  const [selectedJuz, setSelectedJuz] = useState<number>(0) // 0 = all 30 ajza
  const [pageInput, setPageInput] = useState(String(currentPage))

  // Search state (offline-first across all 6,236 verses)
  const [searchQuery, setSearchQuery] = useState("")
  const [searchResults, setSearchResults] = useState<QuranSearchMatch[]>([])
  const [searchTotal, setSearchTotal] = useState(0)
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState(false)
  const [searchAttempt, setSearchAttempt] = useState(0)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const activeItemRef = useRef<HTMLButtonElement>(null)

  const currentQuarter = useMemo(() => getQuarterForPage(currentPage), [currentPage])
  const currentJuz = useMemo(() => getJuzNumber(currentPage), [currentPage])
  const isFullyOffline = offlineStatus.cachedPages >= offlineStatus.totalPages && offlineStatus.searchIndexCached
  const offlinePercent = Math.min(100, Math.round((offlineStatus.cachedPages / offlineStatus.totalPages) * 100))

  useEffect(() => {
    setTab(initialTab)
  }, [initialTab])

  useEffect(() => {
    if (tab === "search") {
      requestAnimationFrame(() => searchInputRef.current?.focus())
    } else if (tab === "surahs" || tab === "quarters") {
      requestAnimationFrame(() => {
        activeItemRef.current?.scrollIntoView({ block: "center" })
      })
    }
  }, [tab])

  // Filtered surahs for Surahs tab
  const filteredSurahs = useMemo(() => {
    const q = normalizeArabic(surahQuery)
    if (!q) return SURAH_INDEX
    const digits = surahQuery.trim().replace(/[٠-٩]/g, d => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    return SURAH_INDEX.filter(
      s => s.normalizedName.includes(q) || String(s.id) === digits || String(s.page) === digits
    )
  }, [surahQuery])

  // Matching surahs for Search tab (instant offline hits)
  const matchingSurahsInSearch = useMemo(() => {
    const q = normalizeArabic(searchQuery)
    if (q.length < 2) return []
    return SURAH_INDEX.filter(s => s.normalizedName.includes(q)).slice(0, 4)
  }, [searchQuery])

  // Quarters grouped by Juz
  const quartersByJuz = useMemo(() => {
    const list = selectedJuz
      ? QUARTER_INDEX.filter(q => q.juz === selectedJuz)
      : QUARTER_INDEX
    const groups: { juz: number; items: QuarterIndexItem[] }[] = []
    for (const item of list) {
      let group = groups[groups.length - 1]
      if (!group || group.juz !== item.juz) {
        group = { juz: item.juz, items: [] }
        groups.push(group)
      }
      group.items.push(item)
    }
    return groups
  }, [selectedJuz])

  // Offline-first debounced verse search (all 6,236 verses)
  useEffect(() => {
    const trimmed = searchQuery.trim()
    if (tab !== "search" || trimmed.length < 2) {
      setSearchResults([])
      setSearchTotal(0)
      setSearching(false)
      setSearchError(false)
      return
    }

    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      setSearching(true)
      setSearchError(false)
      try {
        const { results, total } = isAndroidTest()
          ? matchVersesLocally(await lightSearchIndex(), trimmed)
          : await searchQuranVerses(trimmed, controller.signal)
        if (!controller.signal.aborted) {
          setSearchResults(results)
          setSearchTotal(total)
        }
      } catch {
        if (!controller.signal.aborted) {
          setSearchError(true)
          setSearchResults([])
        }
      } finally {
        if (!controller.signal.aborted) setSearching(false)
      }
    }, 220)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [searchQuery, tab, searchAttempt])

  function submitPageJump(e: React.FormEvent) {
    e.preventDefault()
    const normalized = pageInput.trim().replace(/[٠-٩]/g, d => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    const num = Number(normalized)
    if (Number.isInteger(num) && num >= 1 && num <= TOTAL_PAGES) {
      onSelectPage(num)
    }
  }

  return (
    <div className={styles.overlay} onClick={onClose} role="presentation">
      <section
        className={styles.drawer}
        aria-label="دليل المصحف"
        onClick={e => e.stopPropagation()}
      >
        <div className={styles.drawerHandle} aria-hidden="true" />

        <div className={styles.drawerHeader}>
          <div className={styles.drawerTitleGroup}>
            <h2>دليل المصحف الشريف</h2>
            <p>
              {currentSurahId ? `سورة ${surahNames[currentSurahId]} · ` : ""}
              ص {toArabicNumeral(currentPage)} · الجزء {toArabicNumeral(currentJuz)} · {getQuarterLabel(currentQuarter)}
            </p>
          </div>
          <button type="button" className={styles.drawerClose} onClick={onClose} aria-label="إغلاق الدليل">
            <X size={19} />
          </button>
        </div>

        {/* COMPACT OFFLINE MUSHAF CACHE BAR */}
        <div className={styles.offlineStrip}>
          <div className={styles.offlineInfo}>
            <div className={styles.offlineTitleRow}>
              {isFullyOffline ? (
                <span className={styles.offlineDoneLabel}>
                  <CheckCircle2 size={15} /> {isAndroidTest() ? "مصحف المدينة" : "المصحف"} محفوظ بالكامل ويعمل أوفلاين
                </span>
              ) : (
                <span className={styles.offlineCountLabel}>
                  {isAndroidTest() ? "المدينة" : "المحفوظ أوفلاين"}: {toArabicNumeral(offlineStatus.cachedPages)} / {toArabicNumeral(offlineStatus.totalPages)} صفحة ({toArabicNumeral(offlinePercent)}٪)
                </span>
              )}
              {!isFullyOffline && (
                <button
                  type="button"
                  className={downloadingOffline ? styles.offlinePauseBtn : styles.offlineDownloadBtn}
                  disabled={removing}
                  onClick={downloadingOffline ? onPauseOfflineDownload : onStartOfflineDownload}
                >
                  {downloadingOffline ? (
                    <>
                      <Pause size={13} /> إيقاف مؤقت
                    </>
                  ) : (
                    <>
                      <CloudDownload size={14} /> حفظ كامل أوفلاين
                    </>
                  )}
                </button>
              )}
            </div>
            {onRemoveOffline && !downloadingOffline && (
              <div className="flex flex-wrap items-center gap-2 py-1 text-xs">
                {confirmRemoval && <span>سيُحذف تنزيل المدينة فقط. سيبقى المصحف الخفيف وعلاماتك وآخر قراءة.</span>}
                <button type="button" disabled={removing} className="min-h-10 font-bold underline"
                  onClick={async () => {
                    if (!confirmRemoval) return setConfirmRemoval(true)
                    setRemoving(true)
                    try { await onRemoveOffline() }
                    finally { setRemoving(false); setConfirmRemoval(false) }
                  }}>
                  {removing ? "جارٍ الحذف…" : confirmRemoval ? "تأكيد الحذف" : "حذف تنزيل المدينة"}
                </button>
                {confirmRemoval && <button type="button" disabled={removing} className="min-h-10 px-2" onClick={() => setConfirmRemoval(false)}>إلغاء</button>}
              </div>
            )}
            {!isFullyOffline && (
              <div className={styles.offlineTrack} aria-hidden="true">
                <div className={styles.offlineFill} style={{ width: `${offlinePercent}%` }} />
              </div>
            )}
          </div>
        </div>

        <nav className={styles.drawerTabs} role="tablist" aria-label="أقسام الدليل">
          {TABS.map(({ id, label, icon: Icon }) => {
            const count =
              id === "bookmarks" ? bookmarks.length : id === "favorites" ? favorites.length : 0
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                className={tab === id ? `${styles.drawerTab} ${styles.drawerTabActive}` : styles.drawerTab}
                onClick={() => setTab(id)}
              >
                <Icon size={16} />
                <span>{label}</span>
                {count > 0 && <em className={styles.tabBadge}>{toArabicNumeral(count)}</em>}
              </button>
            )
          })}
        </nav>

        <div className={styles.drawerBody} role="tabpanel">
          {/* TAB 1: SURAHS */}
          {tab === "surahs" && (
            <div className={styles.drawerPane}>
              <div className={styles.paneControls}>
                <div className={styles.searchBox}>
                  <Search size={16} />
                  <input
                    type="search"
                    value={surahQuery}
                    onChange={e => setSurahQuery(e.target.value)}
                    placeholder="ابحث باسم السورة أو رقمها..."
                    aria-label="تصفية السور"
                  />
                  {surahQuery && (
                    <button type="button" className={styles.clearBtn} onClick={() => setSurahQuery("")} aria-label="مسح">
                      <X size={14} />
                    </button>
                  )}
                </div>
                <form className={styles.pageJump} onSubmit={submitPageJump}>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={TOTAL_PAGES}
                    value={pageInput}
                    onChange={e => setPageInput(e.target.value)}
                    aria-label="رقم الصفحة"
                    placeholder="ص"
                  />
                  <button type="submit">انتقال</button>
                </form>
              </div>

              <div className={styles.list}>
                {filteredSurahs.map(surah => {
                  const isActive = surah.id === currentSurahId
                  return (
                    <button
                      key={surah.id}
                      ref={isActive ? activeItemRef : undefined}
                      type="button"
                      className={isActive ? `${styles.listCard} ${styles.listCardActive}` : styles.listCard}
                      onClick={() => onSelectPage(surah.page)}
                    >
                      <span className={styles.medallion} aria-hidden="true">
                        <span>{toArabicNumeral(surah.id)}</span>
                      </span>
                      <span className={styles.cardMain}>
                        <strong className={styles.surahTitle}>سورة {surah.name}</strong>
                        <small className={styles.cardMeta}>
                          {surah.revelation} · {toArabicNumeral(surah.versesCount)} آية
                        </small>
                      </span>
                      <span className={styles.pagePill}>ص {toArabicNumeral(surah.page)}</span>
                    </button>
                  )
                })}
                {!filteredSurahs.length && (
                  <p className={styles.emptyState}>لا توجد سورة مطابقة لـ «{surahQuery}»</p>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: QUARTERS (AJZA / HIZB / RUB) */}
          {tab === "quarters" && (
            <div className={styles.drawerPane}>
              <div className={styles.juzStrip} role="group" aria-label="تصفية بالجزء">
                <button
                  type="button"
                  className={selectedJuz === 0 ? `${styles.juzChip} ${styles.juzChipActive}` : styles.juzChip}
                  onClick={() => setSelectedJuz(0)}
                >
                  الكل (٣٠)
                </button>
                {Array.from({ length: 30 }, (_, i) => i + 1).map(juz => (
                  <button
                    key={juz}
                    type="button"
                    className={selectedJuz === juz ? `${styles.juzChip} ${styles.juzChipActive}` : styles.juzChip}
                    onClick={() => setSelectedJuz(juz)}
                  >
                    ج {toArabicNumeral(juz)}
                  </button>
                ))}
              </div>

              <div className={styles.list}>
                {quartersByJuz.map(group => (
                  <div key={group.juz} className={styles.juzGroup}>
                    <div className={styles.juzHeading}>
                      <span>الجزء {toArabicNumeral(group.juz)}</span>
                      <small>يبدأ من ص {toArabicNumeral(group.items[0].page)}</small>
                    </div>
                    {group.items.map(item => {
                      const isActive = item.rub === currentQuarter.rub
                      return (
                        <button
                          key={item.rub}
                          ref={isActive ? activeItemRef : undefined}
                          type="button"
                          className={isActive ? `${styles.listCard} ${styles.listCardActive}` : styles.listCard}
                          onClick={() => onSelectPage(item.page, item.verseKey)}
                        >
                          <span
                            className={
                              item.positionInHizb === 0
                                ? `${styles.quarterBadge} ${styles.quarterBadgeHead}`
                                : styles.quarterBadge
                            }
                          >
                            {item.positionInHizb === 0
                              ? `ح${toArabicNumeral(item.hizb)}`
                              : getQuarterBadge(item.positionInHizb)}
                          </span>
                          <span className={styles.cardMain}>
                            <strong className={styles.quranSnippet}>{item.preview}…</strong>
                            <small className={styles.cardMeta}>
                              {getQuarterLabel(item)} · سورة {surahNames[item.surahId]} ({toArabicNumeral(item.ayahNumber)})
                            </small>
                          </span>
                          <span className={styles.pagePill}>ص {toArabicNumeral(item.page)}</span>
                        </button>
                      )
                    })}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: SEARCH (OFFLINE-FIRST ACROSS ALL 6,236 VERSES) */}
          {tab === "search" && (
            <div className={styles.drawerPane}>
              <div className={styles.searchBox}>
                <Search size={17} />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="ابحث بكلمة أو آية أو رقم (مثل ٢:٢٥٥)..."
                  aria-label="البحث في القرآن الكريم"
                />
                {searchQuery && (
                  <button type="button" className={styles.clearBtn} onClick={() => setSearchQuery("")} aria-label="مسح البحث">
                    <X size={14} />
                  </button>
                )}
              </div>

              {!searchQuery.trim() && (
                <div className={styles.quickSuggestions}>
                  <p className={styles.suggestionLabel}>
                    <Sparkles size={14} /> عمليات بحث سريعة{" "}
                    {(isAndroidTest() || offlineStatus.searchIndexCached) && <small className={styles.offlinePill}>يعمل أوفلاين ✓</small>}
                  </p>
                  <div className={styles.suggestionRow}>
                    {QUICK_SEARCH_TERMS.map(term => (
                      <button
                        key={term}
                        type="button"
                        className={styles.suggestionChip}
                        onClick={() => setSearchQuery(term)}
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {!!matchingSurahsInSearch.length && (
                <div className={styles.quickSurahs}>
                  {matchingSurahsInSearch.map(s => (
                    <button
                      key={s.id}
                      type="button"
                      className={styles.quickSurahChip}
                      onClick={() => onSelectPage(s.page)}
                    >
                      <span>سورة {s.name}</span>
                      <small>ص {toArabicNumeral(s.page)}</small>
                    </button>
                  ))}
                </div>
              )}

              {searching && (
                <div className={styles.statusRow}>
                  <Loader2 size={18} className={styles.spin} />
                  <span>جارٍ البحث في آيات القرآن الكريم…</span>
                </div>
              )}

              {searchError && !searching && (
                <div className={styles.emptyState}>
                  <p>يلزم الاتصال بالإنترنت مرة واحدة لحفظ فهرس البحث أوفلاين.</p>
                  <button
                    type="button"
                    className={styles.retryBtn}
                    onClick={() => setSearchAttempt(a => a + 1)}
                  >
                    إعادة المحاولة
                  </button>
                </div>
              )}

              {!searching && !searchError && searchQuery.trim().length >= 2 && (
                <>
                  {searchTotal > 0 && (
                    <div className={styles.resultsCount}>
                      تم العثور على {toArabicNumeral(searchTotal)} آية
                      {searchTotal > searchResults.length ? ` (عرض أول ${toArabicNumeral(searchResults.length)})` : ""}
                    </div>
                  )}
                  <div className={styles.list}>
                    {searchResults.map(result => (
                      <div key={result.verseKey} className={styles.verseResultCard}>
                        <button
                          type="button"
                          className={styles.verseResultBody}
                          onClick={() => onSelectPage(result.page, result.verseKey)}
                        >
                          <p className={styles.resultQuranText}>
                            {renderHighlightedVerse(result.text, searchQuery)}
                          </p>
                          <div className={styles.resultMeta}>
                            <span>
                              سورة {surahNames[result.surahId]} · الآية {toArabicNumeral(result.ayah)} · ص {toArabicNumeral(result.page)}
                            </span>
                            <span className={styles.jumpLink}>الانتقال للآية ←</span>
                          </div>
                        </button>
                        <div className={styles.resultMiniActions}>
                          <button type="button" onClick={() => onOpenTafsir(result.verseKey)}>
                            <BookOpen size={14} /> تفسير
                          </button>
                          <button type="button" onClick={() => onCopyText(result.text)}>
                            <Copy size={14} /> نسخ
                          </button>
                        </div>
                      </div>
                    ))}
                    {!searchResults.length && !matchingSurahsInSearch.length && (
                      <p className={styles.emptyState}>لا توجد نتائج مطابقة لـ «{searchQuery.trim()}»</p>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 4: BOOKMARKS (حفظ المرجع) */}
          {tab === "bookmarks" && (
            <div className={styles.drawerPane}>
              <div className={styles.bookmarkHero}>
                <div>
                  <strong>الموضع الحالي</strong>
                  <p>
                    {currentSurahId ? `سورة ${surahNames[currentSurahId]} · ` : ""}
                    صفحة {toArabicNumeral(currentPage)} · الجزء {toArabicNumeral(currentJuz)} · {getQuarterLabel(currentQuarter)}
                  </p>
                </div>
                <button
                  type="button"
                  className={isCurrentPageBookmarked ? styles.bookmarkHeroActive : styles.bookmarkHeroBtn}
                  onClick={onToggleBookmark}
                >
                  <Bookmark size={16} fill={isCurrentPageBookmarked ? "currentColor" : "none"} />
                  <span>{isCurrentPageBookmarked ? "محفوظ كمرجع ✓" : "حفظ المرجع هنا"}</span>
                </button>
              </div>

              <div className={styles.list}>
                {bookmarks.map(item => (
                  <div key={item.page} className={styles.savedRow}>
                    <button
                      type="button"
                      className={item.page === currentPage ? `${styles.listCard} ${styles.listCardActive}` : styles.listCard}
                      onClick={() => onSelectPage(item.page)}
                    >
                      <span className={styles.bookmarkIconWrap}>
                        <Bookmark size={17} fill="currentColor" />
                      </span>
                      <span className={styles.cardMain}>
                        <strong className={styles.surahTitle}>
                          سورة {surahNames[item.surahId]} — ص {toArabicNumeral(item.page)}
                        </strong>
                        <small className={styles.cardMeta}>
                          الجزء {toArabicNumeral(item.juz)} · الحزب {toArabicNumeral(item.hizb)}
                          {item.savedAt ? ` · ${formatSavedDate(item.savedAt)}` : ""}
                        </small>
                      </span>
                    </button>
                    <button
                      type="button"
                      className={styles.deleteBtn}
                      onClick={() => onRemoveBookmark(item.page)}
                      aria-label={`حذف علامة صفحة ${item.page}`}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
                {!bookmarks.length && (
                  <p className={styles.emptyState}>
                    لا توجد علامات مرجعية محفوظة بعد. اضغط على «حفظ المرجع هنا» أو أيقونة العلامة بالأعلى لحفظ موضع قراءتك.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: FAVORITES (المفضلة) */}
          {tab === "favorites" && (
            <div className={styles.drawerPane}>
              <div className={styles.list}>
                {favorites.map(fav => (
                  <div key={fav.verseKey} className={styles.verseResultCard}>
                    <button
                      type="button"
                      className={styles.verseResultBody}
                      onClick={() => onSelectPage(fav.page, fav.verseKey)}
                    >
                      <p className={styles.resultQuranText}>{fav.text}</p>
                      <div className={styles.resultMeta}>
                        <span>
                          سورة {surahNames[fav.surahId]} · الآية {toArabicNumeral(fav.ayah)} · ص {toArabicNumeral(fav.page)}
                        </span>
                        <span className={styles.jumpLink}>انتقال ←</span>
                      </div>
                    </button>
                    <div className={styles.resultMiniActions}>
                      <button type="button" onClick={() => onOpenTafsir(fav.verseKey)}>
                        <BookOpen size={14} /> تفسير
                      </button>
                      <button type="button" onClick={() => onCopyText(fav.text)}>
                        <Copy size={14} /> نسخ
                      </button>
                      <button
                        type="button"
                        className={styles.dangerTextBtn}
                        onClick={() => onRemoveFavorite(fav.verseKey)}
                        aria-label="إزالة من المفضلة"
                      >
                        <Trash2 size={14} /> إزالة
                      </button>
                    </div>
                  </div>
                ))}
                {!favorites.length && (
                  <p className={styles.emptyState}>
                    لا توجد آيات في المفضلة بعد. اضغط مطوّلاً على أي آية في المصحف ثم اختر «مفضلة» لحفظها هنا.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
