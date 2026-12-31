"use client"

import { useSectionLayout } from "./section-layout"
import { useLanguage } from "@/components/language-provider"
import { returnToList } from "./use-back-step"

import { optionalAsset } from "@/lib/android-test"
import * as React from "react"
import {
    LibraryBig, LayoutGrid, Feather, Search, ArrowRight, BookOpen, BookOpenText, ChevronLeft, Flower, HandHeart, Headphones,
    Layers, Podcast, Radio, ScrollText, ShieldPlus, Sprout, Tv, Users, Video, type LucideIcon,
} from "lucide-react"
import { RiyadShelf } from "@/components/riyad/shelf"
import ed from "./library-edition.module.css"
import ui from "./collection.module.css"
import { normalizeArabic } from "./quran-reader/mushaf-index"
import { IconTile, type IconTone } from "@/components/navigation-shortcuts"
import { useTextMushaf } from "@/components/quran-reader/use-text-mushaf"
import { Button } from "@/components/ui/button"
import dynamic from "next/dynamic"
import { useRouter, useSearchParams } from "next/navigation"

const libraryFilters = [
    ["الكل", LayoutGrid],
    ["القرآن", BookOpen],
    ["السنّة", ScrollText],
    ["دعاء وسِيَر", Feather],
    ["استماع", Headphones],
    ["الكتب", LibraryBig],
] as const

// Lazy-loaded media components
const HadithLibrary = dynamic(() => import("./hadith-library").then(m => m.HadithLibrary), { loading: LoadingSpinner })
// const DorarHadithSearch = dynamic(() => import("./hadith-library").then(m => m.DorarHadithSearch), { loading: LoadingSpinner })
const RuqyahPlayer = dynamic(() => import("./ruqyah-player").then(m => m.RuqyahPlayer), { loading: LoadingSpinner })

const SahabaPlayer = dynamic(() => import("./sahaba-player").then(m => m.SahabaPlayer), { loading: LoadingSpinner })
const LivePlayer = dynamic(() => import("./live-player").then(m => m.LivePlayer), { loading: LoadingSpinner })
const PodcastPlayer = dynamic(() => import("./podcast-player").then(m => m.PodcastPlayer), { loading: LoadingSpinner })
const DuaLibrary = dynamic(() => import("./dua-library/dua-library").then(m => m.DuaLibrary), { loading: LoadingSpinner })
const AsmaaPage = dynamic(() => import("./asmaa/asmaa-page").then(m => m.AsmaaPage), { loading: LoadingSpinner })
const SurahList = dynamic(() => import("./surah-list"), { loading: LoadingSpinner })
const MushafWithTafsir = dynamic(() => import("./mushaf-tafsir").then(m => m.MushafWithTafsir), { loading: () => <div className="text-center py-12"><div className="w-10 h-10 border-4 border-border border-t-[hsl(var(--primary))] rounded-full animate-spin mx-auto mb-4" /><p className="text-muted-foreground text-sm">جاري تحميل المصحف...</p></div> })
const QuranReader = dynamic(() => import("./quran-reader/quran-reader").then(m => m.QuranReader), { loading: () => <div className="flex items-center justify-center py-20"><div className="text-center"><div className="mx-auto mb-4 w-12 h-12 border-4 border-gray-200 border-t-[hsl(var(--primary))] rounded-full animate-spin"></div><p className="text-muted-foreground">جاري تحميل المصحف...</p></div></div> })
const ProphetsStories = dynamic(() => import("./prophets/prophets-stories").then(m => m.ProphetsStories), { loading: LoadingSpinner })
const SunnahPage = dynamic(() => import("./sunnah/sunnah-page").then(m => m.SunnahPage), { loading: LoadingSpinner })

function LoadingSpinner() {
  const { t } = useLanguage()
  return (
    <div className="text-center py-12">
      <div className="w-10 h-10 border-4 border-border border-t-[hsl(var(--primary))] rounded-full animate-spin mx-auto mb-4" />
      <p className="text-muted-foreground text-sm">{t("جاري التحميل...")}</p>
    </div>
  )
}

interface LibraryCard {
    id: string
    title: string
    description: string
    action: string
    icon: LucideIcon
    tone: IconTone
    badge?: string
}

const libraryGroups: { heading: string; cards: LibraryCard[] }[] = [
    {
        heading: "القرآن الكريم",
        cards: [
            {
                id: "text-preview", title: "المصحف", icon: BookOpen, tone: "teal", badge: "جديد",
                description: "اسحب للتقليب، واضغط وسط الصفحة للفهرس والتفسير", action: "قراءة بملء الشاشة",
            },
            {
                id: "mushaf-tafsir", title: "مصحف مع التفسير", icon: BookOpenText, tone: "gold", badge: "جديد",
                description: "تفسير ابن كثير، الطبري، السعدي، الميسّر", action: "قراءة مع التفسير",
            },
            {
                id: "audio", title: "التلاوات والدروس", icon: Headphones, tone: "rose", badge: "temporary",
                description: "استمع للقرآن بأصوات القراء", action: "استماع الآن",
            },
            {
                id: "ruqyah", title: "رقية شرعية", icon: ShieldPlus, tone: "teal", badge: "temporary",
                description: "آيات وأدعية الرقية الشرعية", action: "عرض المحتوى",
            },
        ],
    },
    {
        heading: "الحديث والسنّة",
        cards: [
            {
                id: "hadiths", title: "موسوعة الأحاديث النبوية", icon: ScrollText, tone: "blue", badge: "موسوعة شاملة",
                description: "الأحاديث حسب الموضوع، صحيح البخاري ومسلم، الأربعون النووية بالشرح، وبحث الدرر السنية", action: "تصفح الموسوعة",
            },
            {
                id: "hadith-topics", title: "الأحاديث حسب الموضوع", icon: Layers, tone: "blue", badge: "تصنيفات",
                description: "ابحث في أحاديث HadeethEnc أو تصفّحها حسب الموضوع مع الشرح والفوائد", action: "تصفح التصنيفات",
            },
            {
                id: "sunnah", title: "السنن المهجورة", icon: Sprout, tone: "teal", badge: "إحياء السنة",
                description: "إحياء السنن النبوية الثابتة في اليوم والليلة مع كيفية تطبيقها وأجرها", action: "تصفح السنن",
            },
        ],
    },
    {
        heading: "الأدعية والسِّيَر",
        cards: [
            {
                id: "dua", title: "مكتبة الأدعية", icon: HandHeart, tone: "amber", badge: "جديد",
                description: "أدعية مأثورة مقسمة (السفر، المطر، الطعام، الإفطار)", action: "عرض الأدعية",
            },
            {
                id: "asmaa", title: "أسماء الله الحسنى", icon: Flower, tone: "violet", badge: "جديد",
                description: "99 اسماً مع معانيها وتسبيح", action: "عرض الأسماء",
            },
            {
                id: "prophets", title: "قصص الأنبياء", icon: BookOpen, tone: "gold", badge: "جديد",
                description: "قصص مكتوبة وتسجيلات للشعراوي", action: "تصفح القصص",
            },
            {
                id: "sahaba", title: "حياة الصحابة", icon: Users, tone: "blue", badge: "temporary",
                description: "سير الصحابة والصحابيات والتابعين", action: "استماع الآن",
            },
        ],
    },
    {
        heading: "الصوتيات والبث",
        cards: [
            {
                id: "radio", title: "الإذاعات", icon: Radio, tone: "rose", badge: "temporary",
                description: "إذاعات القرآن الكريم مباشرة", action: "استماع الآن",
            },
            {
                id: "podcast", title: "بودكاست", icon: Podcast, tone: "violet", badge: "جديد",
                description: "مناقشة و تبسيط كتب التراث الديني", action: "استماع الآن",
            },
            {
                id: "live", title: "بث مباشر", icon: Tv, tone: "blue",
                description: "بث الحرم المكي والمسجد النبوي", action: "مشاهدة الآن",
            },
            {
                id: "video", title: "فيديو", icon: Video, tone: "sand", badge: "قريباً",
                description: "مقاطع فيديو إسلامية", action: "قريباً",
            },
        ],
    },
]

// A connected Wi-Fi network can still have no internet. A HEAD request
// bypasses the worker's GET cache without downloading any library content.
function useLibraryConnection() {
    const [online, setOnline] = React.useState<boolean | null>(null)
    React.useEffect(() => {
        let request: AbortController | undefined
        let retry: number | undefined
        let timeout: number | undefined
        const cancel = () => {
            request?.abort()
            request = undefined
            window.clearTimeout(timeout)
            window.clearTimeout(retry)
        }
        const check = async () => {
            cancel()
            if (!navigator.onLine) {
                setOnline(false)
                return
            }
            const controller = new AbortController()
            request = controller
            timeout = window.setTimeout(() => controller.abort(), 5000)
            const available = await fetch(optionalAsset("/manifest.json"), {
                method: "HEAD", cache: "no-store", signal: controller.signal,
            }).then(response => response.ok).catch(() => false)
            if (request !== controller) return
            window.clearTimeout(timeout)
            setOnline(available)
            if (!available) retry = window.setTimeout(check, 15000)
        }
        const refresh = () => {
            if (!document.hidden) void check()
        }
        void check()
        window.addEventListener("online", check)
        window.addEventListener("offline", check)
        document.addEventListener("visibilitychange", refresh)
        return () => {
            cancel()
            window.removeEventListener("online", check)
            window.removeEventListener("offline", check)
            document.removeEventListener("visibilitychange", refresh)
        }
    }, [])
    return online
}

export function MediaPage({player}:{player?:import("./audio-quran").StoryControls}) {
  const { t } = useLanguage()
    const router = useRouter()
    const searchParams = useSearchParams()
    const { reader, openReader } = useTextMushaf()
    const online = useLibraryConnection()
    const requested = searchParams.get("id")
    const activeSection = online && requested !== "mushaf" ? requested : null
    // Keep existing links to the retired image reader opening the same page.
    React.useEffect(() => {
        if (requested !== "mushaf") return
        const page = Number(searchParams.get("page"))
        openReader(Number.isInteger(page) && page >= 1 && page <= 604 ? { page } : {})
    }, [requested, searchParams])
    const [startWithTopics, setStartWithTopics] = React.useState(false)
    // 2-day temporary "new" badge state
    const [showNewBadge, setShowNewBadge] = React.useState(false)
    React.useEffect(() => {
        const key = 'mediaPageNewBadgeTimestamp'
        const stored = localStorage.getItem(key)
        const now = Date.now()
        if (!stored) {
            localStorage.setItem(key, now.toString())
            setShowNewBadge(true)
            return
        }
        const saved = parseInt(stored, 10)
        const diffDays = (now - saved) / (1000 * 60 * 60 * 24)
        if (diffDays < 2) {
            setShowNewBadge(true)
        } else {
            setShowNewBadge(false)
            localStorage.removeItem(key)
        }
    }, [])

    const handleSectionChange = (section: string | null) => {
        if (section === "text-preview") {
            openReader()
            return
        }
        setStartWithTopics(section === "hadith-topics")
        if (section === "hadith-topics") section = "hadiths"
        if (section) {
            router.push(`?view=media&id=${section}`)
        } else {
            returnToList("media", router)
        }
    }

    const { grid, switcher } = useSectionLayout("library")
    const [category, setCategory] = React.useState(0)
    const [search, setSearch] = React.useState("")
    const query = normalizeArabic(search).toLowerCase()
    const matches = (text: string) => normalizeArabic(text).toLowerCase().includes(query)
    const showBooks = (category === 0 || category === 5) && matches("books Riyad as-Salihin commentary الكتب رياض الصالحين وشرحه شرح رياض الصالحين الإمام النووي ابن عثيمين محمد بن صالح العثيمين ماهر الفحل")
    const groups = libraryGroups.map((group, index) => ({
        ...group,
        cards: group.cards.filter(card => (!category || category === index + 1) &&
            matches([group.heading, card.title, card.description, t(group.heading), t(card.title), t(card.description), card.id === "radio" ? "راديو" : card.id === "audio" ? "قرآن كريم صوتي دروس" : ""].join(" ")))
    })).filter(group => group.cards.length)

    return (
        <div className="pb-4">
            {reader}
            {!activeSection ? (
                <div className={ed.edition}>
                    <header className={ed.hero+" "+ui.catalog}>
                        <div>
                            <div className={ed.kicker}>{t("فهرس المكتبة")}</div>
                            <h2>{t("المكتبة الإسلامية")}</h2>
                            <p>{online === false ? t("تصفّح المصحف والكتب المحفوظة دون اتصال.") : t("اقرأ، استمع، واستكشف كتب السنّة والسِّيَر.")}</p>
                        </div>
                        <LibraryBig strokeWidth={1.2} aria-hidden/>
                    </header>
                    <div className="flex items-center gap-2">
                    <label className={ed.search+" min-w-0 flex-1"}><Search size={19} aria-hidden/>
                        <input type="search" aria-label={t("بحث في فهرس المكتبة")} placeholder={t("ابحث عن كتاب أو قسم…")} value={search}
                            onChange={e=>setSearch(e.target.value)} />
                    </label>
                    {switcher}
                    </div>
                    <div className={ui.tabs} role="group" aria-label={t("تصفية المكتبة")}>
                        {libraryFilters.map(([name, Icon], index) => (
                            <button key={name} type="button" aria-pressed={category === index} onClick={() => setCategory(index)}>
                                <Icon size={19} strokeWidth={1.7} aria-hidden="true" />
                                <span>{t(name)}</span>
                            </button>
                        ))}
                    </div>
                    {!showBooks && !groups.length && <div className="py-8 text-center" role="status">
                        {t("لا توجد نتائج في هذا القسم")}
                        <button className={ed.tag+" mx-auto mt-4 min-h-11"} onClick={()=>{setSearch("");setCategory(0)}}>{t("عرض كل المكتبة")}</button>
                    </div>}
                    {groups.map(group => (
                        <section key={group.heading}>
                            <h3 className={ui.heading}>{t(group.heading)}</h3>
                            <div className={grid ? ui.tiles : ui.list}>
                                {group.cards.map(card => {
                                    const badge = card.badge === "temporary" ? (showNewBadge ? "جديد" : null) : card.badge
                                    return <button
                                        key={card.id} type="button" className={ui.entry} title={t(card.action)}
                                        disabled={(!online && card.id !== "text-preview") || card.id === "video"}
                                        onClick={() => handleSectionChange(card.id)}>
                                        <IconTile icon={card.icon} tone={card.tone} />
                                        <span>
                                            <strong>{t(card.title)}{badge && <em>{t(badge)}</em>}</strong>
                                            <small>{card.id==="hadiths" && t("39,000+ حديث ·") + " "}{t(card.description)}</small>
                                        </span>
                                        {card.id!=="video" && <ChevronLeft className="ltr:rotate-180" size={17} aria-hidden/>}
                                    </button>
                                })}
                            </div>
                        </section>
                    ))}
                    <div data-reading-font hidden={!showBooks}><div className={ui.shelf}><RiyadShelf online={online} /></div></div>
                </div>
            ) : (
                /* Sub-views */
                <div dir={["quran","mushaf-tafsir","surah-list","hadiths"].includes(activeSection) ? "rtl" : undefined} data-reading-font={["quran","mushaf-tafsir","surah-list","hadiths"].includes(activeSection) || undefined} className="animate__animated animate__fadeIn">
                    {!["prophets","ruqyah","asmaa"].includes(activeSection)&&(
                    <Button
                        onClick={() => handleSectionChange(null)}
                        variant="outline"
                        className="rounded-full mb-4"
                    >
                        <ArrowRight aria-hidden="true" />
                        {t("رجوع للمكتبة")}
                    </Button>)}

                    {activeSection === 'dua' && (
                        <DuaLibrary onBack={() => handleSectionChange(null)} />
                    )}

                    {activeSection === 'asmaa' && (
                        <AsmaaPage onBack={() => handleSectionChange(null)} />
                    )}

                    {activeSection === 'sunnah' && (
                        <SunnahPage onBack={() => handleSectionChange(null)} />
                    )}

                    {activeSection === 'hadiths' && (
                        <HadithLibrary startWithTopics={startWithTopics} onBack={() => handleSectionChange(null)} />
                    )}

                    {activeSection === 'ruqyah' && (
                        <RuqyahPlayer onBack={() => handleSectionChange(null)} />
                    )}

                    {activeSection === 'quran' && (
                        <QuranReader onBack={() => handleSectionChange(null)} />
                    )}

                    {activeSection === 'sahaba' && player && (
                        <SahabaPlayer player={player} />
                    )}

                    {activeSection === 'live' && (
                        <LivePlayer />
                    )}

                    {activeSection === 'surah-list' && (
                        <SurahList />
                    )}

                    {activeSection === 'mushaf-tafsir' && (
                        <MushafWithTafsir onBack={() => handleSectionChange(null)} />
                    )}

                    {activeSection === 'podcast' && (
                        <PodcastPlayer onBack={() => handleSectionChange(null)} />
                    )}

                    {activeSection === 'prophets' && player && (
                        <ProphetsStories player={player} onBack={() => handleSectionChange(null)} />
                    )}

                </div>
            )}
        </div>
    )
}
