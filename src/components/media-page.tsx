"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import dynamic from "next/dynamic"
import { useRouter, useSearchParams } from "next/navigation"

// Lazy-loaded media components
const AudioQuran = dynamic(() => import("./audio-quran").then(m => m.AudioQuran), { loading: () => <div className="text-center py-12"><div className="w-10 h-10 border-4 border-border border-t-emerald-500 rounded-full animate-spin mx-auto mb-4" /><p className="text-muted-foreground text-sm">جاري التحميل...</p></div> })
const HadithLibrary = dynamic(() => import("./hadith-library").then(m => m.HadithLibrary), { loading: LoadingSpinner })
// const DorarHadithSearch = dynamic(() => import("./hadith-library").then(m => m.DorarHadithSearch), { loading: LoadingSpinner })
const RuqyahPlayer = dynamic(() => import("./ruqyah-player").then(m => m.RuqyahPlayer), { loading: LoadingSpinner })
const VectorMushaf = dynamic(() => import("./vector-mushaf").then(m => m.VectorMushaf), { loading: () => <div className="text-center py-12"><div className="w-10 h-10 border-4 border-border border-t-emerald-500 rounded-full animate-spin mx-auto mb-4" /><p className="text-muted-foreground text-sm">جاري تحميل المصحف...</p></div> })
const RadioPlayer = dynamic(() => import("./radio-player").then(m => m.RadioPlayer), { loading: LoadingSpinner })
const SahabaPlayer = dynamic(() => import("./sahaba-player").then(m => m.SahabaPlayer), { loading: LoadingSpinner })
const LivePlayer = dynamic(() => import("./live-player").then(m => m.LivePlayer), { loading: LoadingSpinner })
const PodcastPlayer = dynamic(() => import("./podcast-player").then(m => m.PodcastPlayer), { loading: LoadingSpinner })
const DuaLibrary = dynamic(() => import("./dua-library/dua-library").then(m => m.DuaLibrary), { loading: LoadingSpinner })
const AsmaaPage = dynamic(() => import("./asmaa/asmaa-page").then(m => m.AsmaaPage), { loading: LoadingSpinner })
const SurahList = dynamic(() => import("./surah-list"), { loading: LoadingSpinner })
const MushafWithTafsir = dynamic(() => import("./mushaf-tafsir").then(m => m.MushafWithTafsir), { loading: () => <div className="text-center py-12"><div className="w-10 h-10 border-4 border-border border-t-emerald-500 rounded-full animate-spin mx-auto mb-4" /><p className="text-muted-foreground text-sm">جاري تحميل المصحف...</p></div> })
const QuranReader = dynamic(() => import("./quran-reader/quran-reader").then(m => m.QuranReader), { loading: () => <div className="flex items-center justify-center py-20"><div className="text-center"><div className="mx-auto mb-4 w-12 h-12 border-4 border-gray-200 border-t-emerald-500 rounded-full animate-spin"></div><p className="text-muted-foreground">جاري تحميل المصحف...</p></div></div> })
const ProphetsStories = dynamic(() => import("./prophets/prophets-stories").then(m => m.ProphetsStories), { loading: LoadingSpinner })
const SunnahPage = dynamic(() => import("./sunnah/sunnah-page").then(m => m.SunnahPage), { loading: LoadingSpinner })

function LoadingSpinner() {
  return (
    <div className="text-center py-12">
      <div className="w-10 h-10 border-4 border-border border-t-emerald-500 rounded-full animate-spin mx-auto mb-4" />
      <p className="text-muted-foreground text-sm">جاري التحميل...</p>
    </div>
  )
}

export function MediaPage() {
    const router = useRouter()
    const searchParams = useSearchParams()
    const activeSection = searchParams.get("id")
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
        if (section) {
            router.push(`?view=media&id=${section}`)
        } else {
            router.push('?view=media')
        }
    }

    return (
        <div className="py-4">


            {!activeSection ? (
                <>
                    {/* Header */}
                    <div className="text-center mb-5 animate__animated animate__fadeIn">
                        <h2 className="text-3xl font-bold gradient-text mb-2">المكتبة الإسلامية</h2>
                        <p className="text-muted-foreground text-lg">محتوى إسلامي متنوع لإثراء معرفتك</p>
                    </div>

                    {/* <DorarHadithSearch /> */}

                    {/* Media Cards */}
                    <div className="library-cards grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 animate__animated animate__fadeInUp">
                        {/* رقية شرعية */}
                        <div>
                            <div
                                className="group h-full cursor-pointer overflow-hidden rounded-2xl border border-border bg-card hover:border-[hsl(var(--primary))]"
                                onClick={() => handleSectionChange('ruqyah')}
                            >
                                <div className="relative flex h-full flex-col items-center p-7 pt-10 text-center">
                                    {showNewBadge && (<span className="absolute top-2 end-2 bg-[var(--tint)] text-[hsl(var(--primary))] text-sm font-semibold px-2 py-1 rounded-lg z-10">جديد</span>)}
                                    <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-[var(--tint)] text-2xl text-[hsl(var(--primary))]">
                                        <i className="fas fa-book-medical"></i>
                                    </div>
                                    <h3 className="text-xl font-bold text-foreground">رقية شرعية</h3>
                                    <p className="text-muted-foreground text-sm mt-1.5 font-medium mb-4">آيات وأدعية الرقية الشرعية</p>
                                    <button className="mt-auto inline-flex items-center gap-2 rounded-xl bg-[var(--action)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--ink)] disabled:opacity-50" type="button">
                                        <i className="fas fa-folder-open"></i>
                                        عرض المحتوى
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* صوتيات */}
                        <div>
                            <div
                                className="group h-full cursor-pointer overflow-hidden rounded-2xl border border-border bg-card hover:border-[hsl(var(--primary))]"
                                onClick={() => handleSectionChange('audio')}
                            >
                                <div className="relative flex h-full flex-col items-center p-7 pt-10 text-center">
                                    {showNewBadge && (<span className="absolute top-2 end-2 bg-[var(--tint)] text-[hsl(var(--primary))] text-sm font-semibold px-2 py-1 rounded-lg z-10">جديد</span>)}
                                    <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-[var(--tint)] text-2xl text-[hsl(var(--primary))]">
                                        <i className="fas fa-headphones"></i>
                                    </div>
                                    <h3 className="text-xl font-bold text-foreground">قرآن كريم - صوتي</h3>
                                    <p className="text-muted-foreground text-sm mt-1.5 font-medium mb-4">استمع للقرآن بأصوات القراء</p>
                                    <button className="mt-auto inline-flex items-center gap-2 rounded-xl bg-[var(--action)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--ink)] disabled:opacity-50" type="button">
                                        <i className="fas fa-play"></i>
                                        استماع الآن
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* موسوعة الأحاديث النبوية */}
                        <div>
                            <div
                                className="group h-full cursor-pointer overflow-hidden rounded-2xl border border-border bg-card hover:border-[hsl(var(--primary))]"
                                onClick={() => handleSectionChange('hadiths')}
                            >
                                <div className="relative flex h-full flex-col items-center p-7 pt-10 text-center">
                                    <span className="absolute top-2 end-2 bg-[var(--tint)] text-foreground text-xs font-bold px-2.5 py-1 rounded-lg z-10 shadow-sm">
                                        موسوعة شاملة
                                    </span>
                                    <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-[var(--tint)] text-2xl text-[hsl(var(--primary))]">
                                        <i className="fas fa-book-quran"></i>
                                    </div>
                                    <h3 className="text-xl font-bold text-foreground">موسوعة الأحاديث النبوية</h3>
                                    <p className="text-muted-foreground text-xs sm:text-sm mt-2 font-medium mb-3 leading-relaxed">
                                        صحيح البخاري ومسلم، رياض الصالحين، الأربعون النووية بالشرح، وبحث الدرر السنية
                                    </p>
                                    <div className="flex flex-wrap items-center justify-center gap-1.5 mb-4">
                                        <span className="bg-[var(--tint)] text-foreground text-[11px] px-2.5 py-0.5 rounded-full font-semibold backdrop-blur-sm">
                                            39,000+ حديث
                                        </span>
                                        <span className="bg-[var(--tint)] text-foreground text-[11px] px-2.5 py-0.5 rounded-full font-semibold backdrop-blur-sm">
                                            الأربعون النووية
                                        </span>
                                        <span className="bg-[var(--tint)] text-foreground text-[11px] px-2.5 py-0.5 rounded-full font-semibold backdrop-blur-sm">
                                            الشرح والفوائد
                                        </span>
                                    </div>
                                    <button className="mt-auto inline-flex items-center gap-2 rounded-xl bg-[var(--action)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--ink)] disabled:opacity-50" type="button">
                                        <i className="fas fa-book-open"></i>
                                        تصفح الموسوعة
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* القرآن الكريم - Hidden until update */}
                        {/* <div className="col-12 col-md-6 col-xl-3">
                            <div
                                className="group h-full cursor-pointer overflow-hidden rounded-2xl border border-border bg-card hover:border-[hsl(var(--primary))]"
                                onClick={() => handleSectionChange('quran')}
                            >
                                <div className="relative flex h-full flex-col items-center p-7 pt-10 text-center">
                                    {showNewBadge && (<span className="absolute top-2 end-2 bg-[var(--tint)] text-[hsl(var(--primary))] text-sm font-semibold px-2 py-1 rounded-lg z-10">جديد</span>)}
                                    <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-[var(--tint)] text-2xl text-[hsl(var(--primary))]">
                                        <i className="fas fa-quran"></i>
                                    </div>
                                    <h3 className="text-xl font-bold text-foreground">المصحف الشريف</h3>
                                    <p className="text-muted-foreground text-sm mt-1.5 font-medium mb-4">قراءة بنظام الصفحات</p>
                                    <button className="mt-auto inline-flex items-center gap-2 rounded-xl bg-[var(--action)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--ink)] disabled:opacity-50" type="button">
                                        <i className="fas fa-folder-open"></i>
                                        عرض المحتوى
                                    </button>
                                </div>
                            </div>
                        </div> */}

                        {/* المصحف الرقمي - صور */}
                        <div>
                            <div
                                className="group h-full cursor-pointer overflow-hidden rounded-2xl border border-border bg-card hover:border-[hsl(var(--primary))]"
                                onClick={() => handleSectionChange('mushaf')}
                            >
                                <div className="relative flex h-full flex-col items-center p-7 pt-10 text-center">
                                    <span className="absolute top-2 end-2 bg-[var(--tint)] text-[hsl(var(--primary))] text-sm font-semibold px-2 py-1 rounded-lg z-10">جديد</span>
                                    <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-[var(--tint)] text-2xl text-[hsl(var(--primary))]">
                                        <i className="fas fa-image"></i>
                                    </div>
                                    <h3 className="text-xl font-bold text-foreground">المصحف الرقمي</h3>
                                    <p className="text-muted-foreground text-sm mt-1.5 font-medium mb-4">صور 100% مطابقة للمطبوع</p>
                                    <button className="mt-auto inline-flex items-center gap-2 rounded-xl bg-[var(--action)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--ink)] disabled:opacity-50" type="button">
                                        <i className="fas fa-eye"></i>
                                        عرض المصحف
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* مصحف مع التفسير */}
                        <div>
                            <div
                                className="group h-full cursor-pointer overflow-hidden rounded-2xl border border-border bg-card hover:border-[hsl(var(--primary))]"
                                onClick={() => handleSectionChange('mushaf-tafsir')}
                            >
                                <div className="relative flex h-full flex-col items-center p-7 pt-10 text-center">
                                    <span className="absolute top-2 end-2 bg-[var(--tint)] text-[hsl(var(--primary))] text-sm font-semibold px-2 py-1 rounded-lg z-10">جديد</span>
                                    <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-[var(--tint)] text-2xl text-[hsl(var(--primary))]">
                                        <i className="fas fa-book"></i>
                                    </div>
                                    <h3 className="text-xl font-bold text-foreground">مصحف مع التفسير</h3>
                                    <p className="text-muted-foreground text-sm mt-1.5 font-medium mb-4">تفسير ابن كثير، الطبري، السعدي، الميسّر</p>
                                    <button className="mt-auto inline-flex items-center gap-2 rounded-xl bg-[var(--action)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--ink)] disabled:opacity-50" type="button">
                                        <i className="fas fa-book-open"></i>
                                        قراءة مع التفسير
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* مكتبة الأدعية */}
                        <div>
                            <div
                                className="group h-full cursor-pointer overflow-hidden rounded-2xl border border-border bg-card hover:border-[hsl(var(--primary))]"
                                onClick={() => handleSectionChange('dua')}
                            >
                                <div className="relative flex h-full flex-col items-center p-7 pt-10 text-center">
                                    <span className="absolute top-2 end-2 bg-[var(--tint)] text-[hsl(var(--primary))] text-sm font-semibold px-2 py-1 rounded-lg z-10">جديد</span>
                                    <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-[var(--tint)] text-2xl text-[hsl(var(--primary))]">
                                        <i className="fas fa-hands-praying"></i>
                                    </div>
                                    <h3 className="text-xl font-bold text-foreground">مكتبة الأدعية</h3>
                                    <p className="text-muted-foreground text-sm mt-1.5 font-medium mb-4">أدعية مأثورة مقسمة (السفر، المطر، الطعام، الإفطار)</p>
                                    <button className="mt-auto inline-flex items-center gap-2 rounded-xl bg-[var(--action)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--ink)] disabled:opacity-50" type="button">
                                        <i className="fas fa-book-open"></i>
                                        عرض الأدعية
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* أسماء الله الحسنى */}
                        <div>
                            <div
                                className="group h-full cursor-pointer overflow-hidden rounded-2xl border border-border bg-card hover:border-[hsl(var(--primary))]"
                                onClick={() => handleSectionChange('asmaa')}
                            >
                                <div className="relative flex h-full flex-col items-center p-7 pt-10 text-center">
                                    <span className="absolute top-2 end-2 bg-[var(--tint)] text-[hsl(var(--primary))] text-sm font-semibold px-2 py-1 rounded-lg z-10">جديد</span>
                                    <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-[var(--tint)] text-2xl text-[hsl(var(--primary))]">
                                        <i className="fas fa-dove"></i>
                                    </div>
                                    <h3 className="text-xl font-bold text-foreground">أسماء الله الحسنى</h3>
                                    <p className="text-muted-foreground text-sm mt-1.5 font-medium mb-4">99 اسماً مع معانيها وتسبيح</p>
                                    <button className="mt-auto inline-flex items-center gap-2 rounded-xl bg-[var(--action)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--ink)] disabled:opacity-50" type="button">
                                        <i className="fas fa-book-open"></i>
                                        عرض الأسماء
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* السنن المهجورة */}
                        <div>
                            <div
                                className="group h-full cursor-pointer overflow-hidden rounded-2xl border border-border bg-card hover:border-[hsl(var(--primary))]"
                                onClick={() => handleSectionChange('sunnah')}
                            >
                                <div className="relative flex h-full flex-col items-center p-7 pt-10 text-center">
                                    <span className="absolute top-2 end-2 bg-[var(--tint)] text-foreground text-xs font-bold px-2.5 py-1 rounded-lg z-10 shadow-sm">
                                        إحياء السنة
                                    </span>
                                    <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-[var(--tint)] text-2xl text-[hsl(var(--primary))]">
                                        <i className="fas fa-seedling"></i>
                                    </div>
                                    <h3 className="text-xl font-bold text-foreground">السنن المهجورة</h3>
                                    <p className="text-muted-foreground text-sm mt-1.5 font-medium mb-4">إحياء السنن النبوية الثابتة في اليوم والليلة مع كيفية تطبيقها وأجرها</p>
                                    <button className="mt-auto inline-flex items-center gap-2 rounded-xl bg-[var(--action)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--ink)] disabled:opacity-50" type="button">
                                        <i className="fas fa-seedling"></i>
                                        تصفح السنن
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* قصص الأنبياء */}
                        <div>
                            <div
                                className="group h-full cursor-pointer overflow-hidden rounded-2xl border border-border bg-card hover:border-[hsl(var(--primary))]"
                                onClick={() => handleSectionChange('prophets')}
                            >
                                <div className="relative flex h-full flex-col items-center p-7 pt-10 text-center">
                                    <span className="absolute top-2 end-2 bg-[var(--tint)] text-foreground text-sm font-semibold px-2 py-1 rounded-lg z-10 shadow-sm">جديد</span>
                                    <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-[var(--tint)] text-2xl text-[hsl(var(--primary))]">
                                        <i className="fas fa-book-open-reader"></i>
                                    </div>
                                    <h3 className="text-xl font-bold text-foreground">قصص الأنبياء</h3>
                                    <p className="text-muted-foreground text-sm mt-1.5 font-medium mb-4">سير وعِبر الأنبياء والمرسلين</p>
                                    <button className="mt-auto inline-flex items-center gap-2 rounded-xl bg-[var(--action)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--ink)] disabled:opacity-50" type="button">
                                        <i className="fas fa-book-open"></i>
                                        تصفح القصص
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* راديو */}
                        <div>
                            <div
                                className="group h-full cursor-pointer overflow-hidden rounded-2xl border border-border bg-card hover:border-[hsl(var(--primary))]"
                                onClick={() => handleSectionChange('radio')}
                            >
                                <div className="relative flex h-full flex-col items-center p-7 pt-10 text-center">
                                    {showNewBadge && (<span className="absolute top-2 end-2 bg-[var(--tint)] text-[hsl(var(--primary))] text-sm font-semibold px-2 py-1 rounded-lg z-10">جديد</span>)}
                                    <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-[var(--tint)] text-2xl text-[hsl(var(--primary))]">
                                        <i className="fas fa-broadcast-tower"></i>
                                    </div>
                                    <h3 className="text-xl font-bold text-foreground">راديو</h3>
                                    <p className="text-muted-foreground text-sm mt-1.5 font-medium mb-4">إذاعات القرآن الكريم مباشرة</p>
                                    <button className="mt-auto inline-flex items-center gap-2 rounded-xl bg-[var(--action)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--ink)] disabled:opacity-50" type="button">
                                        <i className="fas fa-play"></i>
                                        استماع الآن
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* صور من حياة الصحابة */}
                        <div>
                            <div
                                className="group h-full cursor-pointer overflow-hidden rounded-2xl border border-border bg-card hover:border-[hsl(var(--primary))]"
                                onClick={() => handleSectionChange('sahaba')}
                            >
                                <div className="relative flex h-full flex-col items-center p-7 pt-10 text-center">
                                    {showNewBadge && (<span className="absolute top-2 end-2 bg-[var(--tint)] text-[hsl(var(--primary))] text-sm font-semibold px-2 py-1 rounded-lg z-10">جديد</span>)}
                                    <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-[var(--tint)] text-2xl text-[hsl(var(--primary))]">
                                        <i className="fas fa-users"></i>
                                    </div>
                                    <h3 className="text-xl font-bold text-foreground">حياه الصحابة</h3>
                                    <p className="text-muted-foreground text-sm mt-1.5 font-medium mb-4">قصص ومواقف من حياة الصحابة</p>
                                    <button className="mt-auto inline-flex items-center gap-2 rounded-xl bg-[var(--action)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--ink)] disabled:opacity-50" type="button">
                                        <i className="fas fa-play"></i>
                                        استماع الآن
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* بودكاست */}
                        <div>
                            <div
                                className="group h-full cursor-pointer overflow-hidden rounded-2xl border border-border bg-card hover:border-[hsl(var(--primary))]"
                                onClick={() => handleSectionChange('podcast')}
                            >
                                <div className="relative flex h-full flex-col items-center p-7 pt-10 text-center">
                                    <span className="absolute top-2 end-2 bg-[var(--tint)] text-[hsl(var(--primary))] text-sm font-semibold px-2 py-1 rounded-lg z-10">جديد</span>
                                    <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-[var(--tint)] text-2xl text-[hsl(var(--primary))]">
                                        <i className="fas fa-podcast"></i>
                                    </div>
                                    <h3 className="text-xl font-bold text-foreground">بودكاست</h3>
                                    <p className="text-muted-foreground text-sm mt-1.5 font-medium mb-4">مناقشة و تبسيط كتب التراث الديني</p>
                                    <button className="mt-auto inline-flex items-center gap-2 rounded-xl bg-[var(--action)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--ink)] disabled:opacity-50" type="button">
                                        <i className="fas fa-play"></i>
                                        استماع الآن
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* فيديو - قريباً */}
                        <div>
                            <div className="transition-all duration-300 ease-out border-0 overflow-hidden h-full cursor-not-allowed opacity-60 shadow bg-card rounded-2xl">
                                <div className="relative flex h-full flex-col items-center p-7 pt-10 text-center">
                                    {showNewBadge && (<span className="absolute top-2 end-2 bg-[var(--tint)] text-[hsl(var(--primary))] text-sm font-semibold px-2 py-1 rounded-lg z-10">جديد</span>)}
                                    <span className="absolute top-4 end-4 bg-white/90 text-gray-500 px-4 py-1.5 rounded-full text-xs font-semibold">قريباً</span>
                                    <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-[var(--tint)] text-2xl text-[hsl(var(--primary))]">
                                        <i className="fas fa-video"></i>
                                    </div>
                                    <h3 className="text-xl font-bold text-foreground">فيديو</h3>
                                    <p className="text-muted-foreground text-sm mt-1.5 font-medium mb-4">مقاطع فيديو إسلامية</p>
                                    <button className="mt-auto inline-flex items-center gap-2 rounded-xl bg-[var(--action)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--ink)] disabled:opacity-50" type="button" disabled>
                                        <i className="fas fa-folder"></i>
                                        قريباً
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* بث مباشر */}
                        <div>
                            <div
                                className="group h-full cursor-pointer overflow-hidden rounded-2xl border border-border bg-card hover:border-[hsl(var(--primary))]"
                                onClick={() => handleSectionChange('live')}
                            >
                                <div className="relative flex h-full flex-col items-center p-7 pt-10 text-center">
                                    <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-[var(--tint)] text-2xl text-[hsl(var(--primary))]">
                                        <i className="fas fa-video"></i>
                                    </div>
                                    <h3 className="text-xl font-bold text-foreground">بث مباشر</h3>
                                    <p className="text-muted-foreground text-sm mt-1.5 font-medium mb-4">الحرم المكي - بث مباشر على مدار الساعة</p>
                                    <button className="mt-auto inline-flex items-center gap-2 rounded-xl bg-[var(--action)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--ink)] disabled:opacity-50" type="button">
                                        <i className="fas fa-play"></i>
                                        مشاهدة الآن
                                    </button>
                                </div>
                            </div>
                        </div>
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
                        <i className="fas fa-arrow-right"></i>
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
                        <HadithLibrary onBack={() => handleSectionChange(null)} />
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
