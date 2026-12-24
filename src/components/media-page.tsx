"use client"

import * as React from "react"
import {
    ArrowRight, BookMarked, BookOpen, BookOpenText, ChevronLeft, Flower, HandHeart, Headphones,
    Layers, Podcast, Radio, ScrollText, ShieldPlus, Sprout, Tv, Users, Video, type LucideIcon,
} from "lucide-react"
import { RiyadShelf } from "@/components/riyad/shelf"
import { IconTile, type IconTone } from "@/components/navigation-shortcuts"
import { useTextMushaf } from "@/components/quran-reader/use-text-mushaf"
import { Button } from "@/components/ui/button"
import dynamic from "next/dynamic"
import { useRouter, useSearchParams } from "next/navigation"

// Lazy-loaded media components
const AudioQuran = dynamic(() => import("./audio-quran").then(m => m.AudioQuran), { loading: () => <div className="text-center py-12"><div className="w-10 h-10 border-4 border-border border-t-[hsl(var(--primary))] rounded-full animate-spin mx-auto mb-4" /><p className="text-muted-foreground text-sm">جاري التحميل...</p></div> })
const HadithLibrary = dynamic(() => import("./hadith-library").then(m => m.HadithLibrary), { loading: LoadingSpinner })
// const DorarHadithSearch = dynamic(() => import("./hadith-library").then(m => m.DorarHadithSearch), { loading: LoadingSpinner })
const RuqyahPlayer = dynamic(() => import("./ruqyah-player").then(m => m.RuqyahPlayer), { loading: LoadingSpinner })

const VectorMushaf = dynamic(() => import("./vector-mushaf").then(m => m.VectorMushaf), { loading: () => <div className="text-center py-12"><div className="w-10 h-10 border-4 border-border border-t-[hsl(var(--primary))] rounded-full animate-spin mx-auto mb-4" /><p className="text-muted-foreground text-sm">جاري تحميل المصحف...</p></div> })
const RadioPlayer = dynamic(() => import("./radio-player").then(m => m.RadioPlayer), { loading: LoadingSpinner })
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
  return (
    <div className="text-center py-12">
      <div className="w-10 h-10 border-4 border-border border-t-[hsl(var(--primary))] rounded-full animate-spin mx-auto mb-4" />
      <p className="text-muted-foreground text-sm">جاري التحميل...</p>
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
                id: "mushaf", title: "المصحف الرقمي", icon: BookMarked, tone: "blue", badge: "جديد",
                description: "صور 100% مطابقة للمطبوع", action: "عرض المصحف",
            },
            {
                id: "mushaf-tafsir", title: "مصحف مع التفسير", icon: BookOpenText, tone: "gold", badge: "جديد",
                description: "تفسير ابن كثير، الطبري، السعدي، الميسّر", action: "قراءة مع التفسير",
            },
            {
                id: "audio", title: "قرآن كريم - صوتي", icon: Headphones, tone: "rose", badge: "temporary",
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
                description: "الأحاديث حسب الموضوع، صحيح البخاري ومسلم، رياض الصالحين، الأربعون النووية بالشرح، وبحث الدرر السنية", action: "تصفح الموسوعة",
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
                description: "سير وعِبر الأنبياء والمرسلين", action: "تصفح القصص",
            },
            {
                id: "sahaba", title: "حياه الصحابة", icon: Users, tone: "blue", badge: "temporary",
                description: "قصص ومواقف من حياة الصحابة", action: "استماع الآن",
            },
        ],
    },
    {
        heading: "الصوتيات والبث",
        cards: [
            {
                id: "radio", title: "راديو", icon: Radio, tone: "rose", badge: "temporary",
                description: "إذاعات القرآن الكريم مباشرة", action: "استماع الآن",
            },
            {
                id: "podcast", title: "بودكاست", icon: Podcast, tone: "violet", badge: "جديد",
                description: "مناقشة و تبسيط كتب التراث الديني", action: "استماع الآن",
            },
            {
                id: "live", title: "بث مباشر", icon: Tv, tone: "blue",
                description: "الحرم المكي - بث مباشر على مدار الساعة", action: "مشاهدة الآن",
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
            const available = await fetch("/manifest.json", {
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

export function MediaPage() {
    const router = useRouter()
    const searchParams = useSearchParams()
    const { reader, openReader } = useTextMushaf()
    const online = useLibraryConnection()
    const activeSection = online ? searchParams.get("id") : null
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
            router.push('?view=media')
        }
    }

    return (
        <div className="py-4">


            {reader}
            {!activeSection ? (
                <>
                    <div className="library-cards space-y-5">
                        <div>
                            <h2 className="text-2xl font-bold text-[hsl(var(--primary))]">المكتبة الإسلامية</h2>
                            <p className="mt-1 text-sm text-muted-foreground">{online === false
                                ? "أنت غير متصل بالإنترنت. يمكنك تصفّح الفهرس وقراءة الكتب المحفوظة."
                                : "محتوى إسلامي متنوع لإثراء معرفتك"}</p>
                        </div>
                        <RiyadShelf online={online} />
                        {libraryGroups.map(group => (
                            <section key={group.heading}>
                                <h3 className="mb-2.5 text-lg font-bold">{group.heading}</h3>
                                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                    {group.cards.map(card => {
                                        const badge = card.badge === "temporary" ? (showNewBadge ? "جديد" : null) : card.badge
                                        return (
                                            <button
                                                key={card.id}
                                                type="button"
                                                disabled={!online || card.id === "video"}
                                                onClick={() => handleSectionChange(card.id)}
                                                className="shortcut-card flex items-start gap-3 rounded-2xl border border-border bg-card p-3 text-start enabled:hover:border-[hsl(var(--primary))] disabled:cursor-not-allowed disabled:opacity-60 md:p-4"
                                            >
                                                <IconTile icon={card.icon} tone={card.tone} />
                                                <span className="flex min-w-0 flex-1 flex-col gap-1">
                                                    <span className="flex flex-wrap items-center justify-between gap-1 font-bold">
                                                        {card.title}
                                                        {badge && <span className="rounded-lg bg-[var(--tint)] px-2 py-0.5 text-[0.65rem] text-[hsl(var(--primary))]">{badge}</span>}
                                                    </span>
                                                    <span className="text-xs leading-5 text-muted-foreground">{card.description}</span>
                                                    {card.id === "hadiths" && (
                                                        <span className="text-xs text-muted-foreground">39,000+ حديث · الأربعون النووية · الشرح والفوائد</span>
                                                    )}
                                                    {card.id !== "video" && (
                                                        <span className="mt-1 flex items-center gap-1 text-xs font-bold text-[hsl(var(--primary))]">
                                                            {card.action} <ChevronLeft size={14} aria-hidden="true" />
                                                        </span>
                                                    )}
                                                </span>
                                            </button>
                                        )
                                    })}
                                </div>
                            </section>
                        ))}
                    </div>
                </>
            ) : (
                /* Sub-views */
                <div className="animate__animated animate__fadeIn">
                    {/* Back Button */}
                    <Button
                        onClick={() => handleSectionChange(null)}
                        variant="outline"
                        className="rounded-full mb-4"
                    >
                        <ArrowRight aria-hidden="true" />
                        رجوع للمكتبة
                    </Button>

                    {activeSection === 'dua' && (
                        <DuaLibrary onBack={() => handleSectionChange(null)} />
                    )}

                    {activeSection === 'asmaa' && (
                        <AsmaaPage />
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

                    {activeSection === 'audio' && (
                        <AudioQuran onBack={() => handleSectionChange(null)} />
                    )}

                    {activeSection === 'quran' && (
                        <QuranReader onBack={() => handleSectionChange(null)} />
                    )}

                    {activeSection === 'radio' && (
                        <RadioPlayer onBack={() => handleSectionChange(null)} />
                    )}

                    {activeSection === 'sahaba' && (
                        <SahabaPlayer onBack={() => handleSectionChange(null)} />
                    )}

                    {activeSection === 'live' && (
                        <LivePlayer onBack={() => handleSectionChange(null)} />
                    )}

                    {activeSection === 'surah-list' && (
                        <SurahList />
                    )}

                    {activeSection === 'mushaf' && (
                        <VectorMushaf onBack={() => handleSectionChange(null)} />
                    )}

                    {activeSection === 'mushaf-tafsir' && (
                        <MushafWithTafsir onBack={() => handleSectionChange(null)} />
                    )}

                    {activeSection === 'podcast' && (
                        <PodcastPlayer onBack={() => handleSectionChange(null)} />
                    )}

                    {activeSection === 'prophets' && (
                        <ProphetsStories onBack={() => handleSectionChange(null)} />
                    )}

                </div>
            )}
        </div>
    )
}
