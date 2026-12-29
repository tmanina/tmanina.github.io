"use client"

import { useBackStep } from "@/components/use-back-step"
import * as React from "react"
import { Button } from "@/components/ui/button"
import { FloatingToast, type ToastVariant } from "@/components/floating-toast"
import { prophetsData, PROPHET_CATEGORIES } from "./prophets-data"
import { type ProphetStory, type ProphetCategory } from "./types"

import s from "../library-edition.module.css"
import { normalizeArabic } from "../quran-reader/mushaf-index"
import type { StoryControls } from "../audio-quran"
import extra from "../additional-lessons.json"
import { EditionHeader, EditionImage } from "../library-edition"
import { Play, Pause, Heart, Search, Headphones } from "lucide-react"

interface ProphetsStoriesProps {
  player: StoryControls
  onBack: () => void
}

const FAVORITES_STORAGE_KEY = "tmanina_prophet_favorites"

export function ProphetsStories({ onBack, player }: ProphetsStoriesProps) {
  const [audioOnly, setAudioOnly] = React.useState(false)
  const [saved, setSaved] = React.useState(false)
  const [selectedProphetId, setSelectedProphetId] = React.useState<string | null>(null)
  const [activeCategory, setActiveCategory] = React.useState<ProphetCategory>("all")
  const [searchQuery, setSearchQuery] = React.useState("")
  const [favorites, setFavorites] = React.useState<string[]>([])
  const [activeTab, setActiveTab] = React.useState<"milestones" | "lessons" | "hadiths" | "miracles">(
    "milestones",
  )

  // Toast state
  const [toastMsg, setToastMsg] = React.useState("")
  const [toastVariant, setToastVariant] = React.useState<ToastVariant>("info")
  const [toastVisible, setToastVisible] = React.useState(false)

  const showToast = (msg: string, variant: ToastVariant = "info") => {
    setToastMsg(msg)
    setToastVariant(variant)
    setToastVisible(true)
  }

  // Load favorites
  React.useEffect(() => {
    if (typeof window === "undefined") return
    try {
      const stored = localStorage.getItem(FAVORITES_STORAGE_KEY)
      if (stored) {
        setFavorites(JSON.parse(stored))
      }
    } catch {
      // ignore
    }
  }, [])

  const toggleFavorite = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation()
    setFavorites((prev) => {
      const exists = prev.includes(id)
      const next = exists ? prev.filter((item) => item !== id) : [...prev, id]
      try {
        localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(next))
      } catch {
        // ignore
      }
      showToast(exists ? "تمت إزالة القصة من المفضلة" : "تمت إضافة القصة إلى المفضلة", "success")
      return next
    })
  }

  const selectedProphet = React.useMemo(() => {
    return prophetsData.find((p) => p.id === selectedProphetId) || null
  }, [selectedProphetId])

  const filteredProphets = React.useMemo(() => {
    return prophetsData.filter((p) => {
      const matchesCategory = activeCategory === "all" || p.category === activeCategory

      const query = normalizeArabic(searchQuery.trim())
      const matchesSearch =
        !query ||
        normalizeArabic(p.name).includes(query) ||
        normalizeArabic(p.title).includes(query) ||
        normalizeArabic(p.brief).includes(query) ||
        p.lessons.some((l) => normalizeArabic(l).includes(query))

      return matchesCategory && matchesSearch && (!saved || favorites.includes(p.id))
    })
  }, [activeCategory, searchQuery, saved, favorites])

  const handleCopyText = (text: string, label: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(text).then(() => {
        showToast(`تم نسخ ${label} بنجاح`, "success")
      })
    }
  }

  const handleShare = async (prophet: ProphetStory) => {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `قصة ${prophet.name} - طمأنينة`,
          text: `${prophet.name} (${prophet.title}):\n${prophet.brief}\nمن العبر: ${prophet.lessons[0] || ""}`,
          url: window.location.href,
        })
      } catch {
        // user cancelled or share failed
      }
    } else {
      handleCopyText(
        `${prophet.name} (${prophet.title})\n${prophet.brief}\nمن العبر: ${prophet.lessons.join("\n- ")}`,
        "ملخص القصة والعِبر",
      )
    }
  }

  const navigateAdjacent = (direction: "next" | "prev") => {
    if (!selectedProphet) return
    const currentIndex = prophetsData.findIndex((p) => p.id === selectedProphet.id)
    if (currentIndex === -1) return

    let nextIndex = direction === "next" ? currentIndex + 1 : currentIndex - 1
    if (nextIndex < 0) nextIndex = prophetsData.length - 1
    if (nextIndex >= prophetsData.length) nextIndex = 0

    setSelectedProphetId(prophetsData[nextIndex].id)
    setActiveTab("milestones")
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  function tracks(series: "prophets" | "seerah", name?: string) {
    const list = series === "prophets" ? extra[0] : extra[3]
    const query = normalizeArabic(searchQuery)
    return list
      .map((item, index) => ({ ...item, index }))
      .filter((item) =>
        name
          ? series === "seerah" || item.title.startsWith("قصة " + name.split(" ")[0] + " ")
          : normalizeArabic(item.title).includes(query),
      )
      .map(({ id, title, audio, index }) => (
        <button
          key={id}
          aria-pressed={player.url === audio}
          onClick={() => player.select(series, index)}
        >
          {player.playing && player.url === audio ? <Pause size={18} /> : <Play size={18} />}
          {title}
        </button>
      ))
  }
  useBackStep(!!selectedProphetId, () => setSelectedProphetId(null))
  const recordings = audioOnly && !selectedProphet ? [...tracks("prophets"), ...tracks("seerah")] : []
  return (
    <div className={s.edition + " animate-fade-in pb-12"}>
      <FloatingToast
        message={toastMsg}
        variant={toastVariant}
        isVisible={toastVisible}
        onClose={() => setToastVisible(false)}
      />

      {/* Header Bar */}
      <div className="flex items-center justify-between gap-3 mb-6">
        <Button
          onClick={() => {
            if (selectedProphetId) {
              setSelectedProphetId(null)
            } else {
              onBack()
            }
          }}
          variant="outline"
          className="rounded-full shadow-sm hover:bg-muted"
        >
          <i className="fas fa-arrow-right ms-2"></i>
          {selectedProphetId ? "رجوع لقصص الأنبياء" : "رجوع للمكتبة"}
        </Button>

        {selectedProphet && (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              className="rounded-full size-9"
              onClick={() => toggleFavorite(selectedProphet.id)}
              title={favorites.includes(selectedProphet.id) ? "إزالة من المفضلة" : "إضافة للمفضلة"}
            >
              <i
                className={`fas fa-heart text-sm ${
                  favorites.includes(selectedProphet.id) ? "text-red-500" : "text-muted-foreground"
                }`}
              ></i>
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="rounded-full size-9"
              onClick={() => handleShare(selectedProphet)}
              title="مشاركة القصة"
            >
              <i className="fas fa-share-alt text-sm text-muted-foreground"></i>
            </Button>
          </div>
        )}
      </div>

      {!selectedProphet ? (
        /* ================= OVERVIEW LIST VIEW ================= */
        <>
          <EditionHeader
            title="قصص الأنبياء"
            count={
              prophetsData.length + " قصة مكتوبة · " + (extra[0].length + extra[3].length) + " تسجيلًا"
            }
            subtitle="اقرأ القصة واستمع إليها، وتدبّر الآيات والعبر."
          />
          <div className={s.filters}>
            <button
              aria-pressed={!audioOnly}
              onClick={() => {
                setAudioOnly(false)
                setSearchQuery("")
              }}
            >
              القصص
            </button>
            <button
              aria-pressed={audioOnly}
              onClick={() => {
                setAudioOnly(true)
                setSearchQuery("")
              }}
            >
              <Headphones size={17} />
              المكتبة الصوتية
            </button>
          </div>
          <label className={s.search}>
            <Search size={19} />
            <input
              type="search"
              placeholder={audioOnly ? "ابحث في التسجيلات…" : "ابحث بالاسم أو العبرة…"}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </label>
          {audioOnly ? (
            <>
              <p className="mt-4">قصص الأنبياء للشعراوي · صحيح السيرة النبوية</p>
              <div className={s.chapters}>
                {recordings.length ? recordings : "لا توجد تسجيلات مطابقة"}
              </div>
            </>
          ) : (
            <>
              <div className={s.filters}>
                <button aria-pressed={saved} onClick={() => setSaved(!saved)}>
                  <Heart size={16} />
                  المفضلة
                </button>
                {PROPHET_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    aria-pressed={cat.id === activeCategory}
                    onClick={() => setActiveCategory(cat.id as ProphetCategory)}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
              {!filteredProphets.length && <p className="text-center">لا توجد قصص مطابقة</p>}
              <div className={s.grid}>
                {filteredProphets.map((prophet) => {
                  const open = () => {
                    setSelectedProphetId(prophet.id)
                    setActiveTab("milestones")
                    window.scrollTo(0, 0)
                  }
                  const liked = favorites.includes(prophet.id)
                  return (
                    <article className={s.card} key={prophet.id}>
                      <button className={s.row} onClick={open}>
                        <span className={s.icon}>{prophetsData.indexOf(prophet) + 1}</span>
                        <span className={s.title}>{prophet.name}</span>
                      </button>
                      <span className={s.tag}>{prophet.title}</span>
                      <p className={s.text + " line-clamp-3"}>{prophet.brief}</p>
                      <div className={s.tools}>
                        <button onClick={open} className={s.play}>
                          اقرأ واستمع
                        </button>
                        <button
                          className={s.heart}
                          aria-label={"تفضيل " + prophet.name}
                          aria-pressed={liked}
                          onClick={() => toggleFavorite(prophet.id)}
                        >
                          <Heart size={19} fill={liked ? "currentColor" : "none"} />
                        </button>
                      </div>
                    </article>
                  )
                })}
              </div>
            </>
          )}
        </>
      ) : (
        /* ================= DETAILED PROPHET STORY VIEW ================= */
        <div className="space-y-6 animate-fade-in">
          <EditionHeader
            title={selectedProphet.name}
            count={selectedProphet.period}
            subtitle={selectedProphet.title}
          />
          <p className={s.text}>{selectedProphet.brief}</p>
          <div className={s.tools}>
            <span className={s.tag}>
              ذُكر {selectedProphet.quranMentionCount} مرة · {selectedProphet.milestones.length} محطات
            </span>
            <EditionImage
              title={selectedProphet.name}
              text={selectedProphet.brief}
              source="قصص الأنبياء"
            />
          </div>
          <section>
            <h3 className={s.title}>
              {selectedProphet.id === "muhammad" ? "صحيح السيرة النبوية" : "القصة بصوت الشيخ الشعراوي"}
            </h3>
            <div className={s.chapters}>
              {tracks(selectedProphet.id === "muhammad" ? "seerah" : "prophets", selectedProphet.name)}
            </div>
          </section>
          {/* Heritage Sources Card */}
          {selectedProphet.heritageSources && selectedProphet.heritageSources.length > 0 && (
            <div className="bg-amber-500/5 border border-amber-500/20 rounded-2xl p-4 md:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-xl bg-amber-500/15 text-[hsl(var(--primary))] flex items-center justify-center shrink-0 text-lg">
                  <i className="fas fa-book-bookmark"></i>
                </div>
                <div>
                  <h4 className="text-sm font-bold text-foreground m-0">
                    المصادر التراثية المعتمدة للسرد
                  </h4>
                  <p className="text-xs text-muted-foreground m-0 mt-0.5">
                    مستند إلى أمهات كتب التفسير والتاريخ والحديث النبوي الشريف
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {selectedProphet.heritageSources.map((source, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 bg-card border border-border/80 px-2.5 py-1 rounded-lg text-xs font-semibold text-foreground shadow-2xs"
                  >
                    <i className="fas fa-feather-pointed text-[10px] text-[hsl(var(--primary))]"></i>
                    {source}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Key Verses Card */}
          {selectedProphet.keyVerses.length > 0 && (
            <div className="bg-card border border-border rounded-2xl p-5 shadow-sm">
              <div className="flex items-center gap-2 text-[hsl(var(--primary))] font-bold text-sm mb-3">
                <i className="fas fa-quran"></i>
                <span>شواهد من آيات الذكر الحكيم</span>
              </div>
              <div className="grid gap-3">
                {selectedProphet.keyVerses.map((verse, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl bg-muted/50 border border-border/70 flex flex-col md:flex-row md:items-center justify-between gap-3"
                  >
                    <p
                      className="text-base md:text-lg font-semibold text-foreground m-0"
                      style={{ lineHeight: "1.8" }}
                    >
                      ﴿ {verse.text} ﴾
                    </p>
                    <div className="flex items-center justify-between md:justify-end gap-3 shrink-0">
                      <span className="text-xs font-bold text-muted-foreground bg-card px-2.5 py-1 rounded-md border border-border">
                        سورة {verse.surah} ({verse.ayah})
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyText(
                            `﴿ ${verse.text} ﴾ [سورة ${verse.surah}: ${verse.ayah}]`,
                            "الآية",
                          )
                        }
                        className="text-muted-foreground hover:text-amber-600 text-xs flex items-center gap-1 transition-colors"
                        title="نسخ الآية"
                      >
                        <i className="fas fa-copy"></i>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tab Navigation */}
          <div className="flex border-b border-border gap-2 overflow-x-auto scrollbar-none pb-px">
            <button
              type="button"
              onClick={() => setActiveTab("milestones")}
              className={`pb-3 px-4 font-bold text-sm transition-all whitespace-nowrap relative ${
                activeTab === "milestones"
                  ? "text-[hsl(var(--primary))] border-b-2 border-amber-600 dark:border-amber-400"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <i className="fas fa-route ms-1.5"></i>
              أحداث ومحطات القصة ({selectedProphet.milestones.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("hadiths")}
              className={`pb-3 px-4 font-bold text-sm transition-all whitespace-nowrap relative ${
                activeTab === "hadiths"
                  ? "text-[hsl(var(--primary))] border-b-2 border-amber-600 dark:border-amber-400"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <i className="fas fa-scroll ms-1.5"></i>
              الأحاديث والسنة النبوية ({selectedProphet.hadiths?.length || 0})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("lessons")}
              className={`pb-3 px-4 font-bold text-sm transition-all whitespace-nowrap relative ${
                activeTab === "lessons"
                  ? "text-[hsl(var(--primary))] border-b-2 border-amber-600 dark:border-amber-400"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <i className="fas fa-lightbulb ms-1.5"></i>
              الدروس والعِبر ({selectedProphet.lessons.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("miracles")}
              className={`pb-3 px-4 font-bold text-sm transition-all whitespace-nowrap relative ${
                activeTab === "miracles"
                  ? "text-[hsl(var(--primary))] border-b-2 border-amber-600 dark:border-amber-400"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <i className="fas fa-star ms-1.5"></i>
              المعجزات والآيات ({selectedProphet.miracles.length})
            </button>
          </div>

          {/* Tab Content */}
          <div className="min-h-[250px]">
            {activeTab === "milestones" && (
              <div className="space-y-4">
                {selectedProphet.milestones.map((milestone, idx) => (
                  <div
                    key={idx}
                    className="bg-card border border-border rounded-2xl p-5 md:p-6 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden"
                  >
                    <div className="flex items-center gap-2 text-xs font-bold text-[hsl(var(--primary))] mb-2">
                      <span className="size-6 rounded-full bg-[var(--tint)] flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <span>{milestone.stage}</span>
                    </div>

                    <h3 className="text-lg md:text-xl font-bold text-foreground mb-3">
                      {milestone.title}
                    </h3>

                    <p className={s.text}>{milestone.story}</p>
                  </div>
                ))}
              </div>
            )}

            {activeTab === "hadiths" && (
              <div className="space-y-4">
                {selectedProphet.hadiths && selectedProphet.hadiths.length > 0 ? (
                  selectedProphet.hadiths.map((hadith, idx) => (
                    <div
                      key={idx}
                      className="bg-card border border-border rounded-2xl p-5 md:p-6 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden"
                    >
                      <div className="flex items-center justify-between gap-3 mb-3">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-[hsl(var(--primary))] text-xs font-bold border border-emerald-500/20">
                          <i className="fas fa-scroll"></i>
                          {hadith.narrator ? hadith.narrator : "حديث نبوي شريف"}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyText(
                              `«${hadith.text}»\n[المصدر: ${hadith.source}]`,
                              "الحديث الشريف",
                            )
                          }
                          className="text-muted-foreground hover:text-amber-600 text-xs flex items-center gap-1 transition-colors px-2.5 py-1 rounded-md hover:bg-muted"
                          title="نسخ الحديث الشريف"
                        >
                          <i className="fas fa-copy ms-1"></i>
                          <span>نسخ</span>
                        </button>
                      </div>

                      <p className="text-base md:text-lg font-semibold text-foreground leading-loose mb-4 text-justify select-text">
                        « {hadith.text} »
                      </p>

                      <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground pt-3 border-t border-border/60">
                        <i className="fas fa-book-open text-[hsl(var(--primary))]"></i>
                        <span>تخريج الحديث: {hadith.source}</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-12 bg-card border border-border rounded-2xl">
                    <i className="fas fa-scroll text-3xl text-muted-foreground/60 mb-2 block"></i>
                    <p className="text-muted-foreground text-sm">
                      لم تُسجل أحاديث خاصة في هذا القسم لهذا النبي
                    </p>
                  </div>
                )}
              </div>
            )}

            {activeTab === "lessons" && (
              <div className="grid gap-3">
                {selectedProphet.lessons.map((lesson, idx) => (
                  <div
                    key={idx}
                    className="bg-card border border-border rounded-xl p-4 md:p-5 shadow-sm flex items-start justify-between gap-3 group hover:border-amber-500/50 transition-colors"
                  >
                    <div className="flex items-start gap-3">
                      <div className="size-8 rounded-lg bg-emerald-500/10 text-[hsl(var(--primary))] flex items-center justify-center shrink-0 mt-0.5">
                        <i className="fas fa-check"></i>
                      </div>
                      <p className="text-sm md:text-base font-medium text-foreground m-0 leading-relaxed">
                        {lesson}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCopyText(lesson, "الفائدة")}
                      className="text-muted-foreground hover:text-foreground size-8 rounded-lg flex items-center justify-center shrink-0 transition-colors"
                      title="نسخ الفائدة"
                    >
                      <i className="fas fa-copy text-xs"></i>
                    </button>
                  </div>
                ))}
              </div>
            )}

            {activeTab === "miracles" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {selectedProphet.miracles.map((miracle, idx) => (
                  <div
                    key={idx}
                    className="bg-card border border-border rounded-xl p-4 shadow-sm flex items-center gap-3.5"
                  >
                    <div className="size-10 rounded-xl bg-[var(--tint)] text-[hsl(var(--primary))] flex items-center justify-center text-lg shrink-0">
                      <i className="fas fa-wand-magic-sparkles"></i>
                    </div>
                    <span className="text-sm md:text-base font-semibold text-foreground">{miracle}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Bottom Adjacent Navigation (Previous / Next Prophet) */}
          <div className="pt-6 border-t border-border flex items-center justify-between gap-4">
            <Button
              variant="outline"
              onClick={() => navigateAdjacent("prev")}
              className="rounded-xl flex items-center gap-2 text-xs md:text-sm font-bold"
            >
              <i className="fas fa-arrow-right"></i>
              <span>النبي السابق</span>
            </Button>

            <span className="text-xs text-muted-foreground font-semibold">
              {selectedProphet.order} من {prophetsData.length}
            </span>

            <Button
              variant="outline"
              onClick={() => navigateAdjacent("next")}
              className="rounded-xl flex items-center gap-2 text-xs md:text-sm font-bold"
            >
              <span>النبي التالي</span>
              <i className="fas fa-arrow-left"></i>
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
