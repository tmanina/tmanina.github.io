"use client"

import { useBackStep } from "@/components/use-back-step"
import * as React from "react"
import { Button } from "@/components/ui/button"
import { RuqyahReader } from "@/components/ruqyah/ruqyah-reader"
import { BookOpen, Headphones, ArrowRight } from "lucide-react"
import { EditionHeader } from "./library-edition"
import ed from "./library-edition.module.css"
import ui from "./reading.module.css"
import { RUQYAH_QURAN_COUNT, RUQYAH_DUA_COUNT } from "./ruqyah/ruqyah-data"

interface RuqyahPlayerProps {
    onBack: () => void
}

interface RuqyahTrack {
    title: string
    description: string
    url: string
    reciter?: string
}

type RuqyahTab = "reader" | "audio"

export function RuqyahPlayer({ onBack }: RuqyahPlayerProps) {
    const [activeTab, setActiveTab] = React.useState<RuqyahTab>("reader")
    const [activeTrackIndex, setActiveTrackIndex] = React.useState<number | null>(null)

    const switchTab = (tab: RuqyahTab) => {
        if (tab === activeTab) return
        // إيقاف التشغيل الصوتي عند مغادرة تبويب الاستماع
        setActiveTrackIndex(null)
        setActiveTab(tab)
    }
    useBackStep(activeTab !== "reader", () => {
        if (activeTrackIndex !== null) setActiveTrackIndex(null)
        else switchTab("reader")
    })
    const tracks: RuqyahTrack[] = [
        {
            title: "رقية شرعية - تحصين",
            description: "رقية شرعية للتحصين والحفظ من الشياطين",
            url: "https://soundcloud.com/islamic-media/tahseen",
            reciter: "Islamic Media"
        },
        {
            title: "رقية شرعية شاملة",
            description: "رقية شرعية كاملة للحفظ والشفاء",
            url: "https://soundcloud.com/muslimsaleh/rokyashar3ya",
            reciter: "مسلم صالح"
        },
        {
            title: "رقية شرعية - محمد جودة",
            description: "رقية شرعية بصوت الشيخ محمد جودة",
            url: "https://soundcloud.com/goda-al-king/mohamedgoda",
            reciter: "محمد جودة"
        },
        {
            title: "رقية شرعية للعين والحسد",
            description: "رقية متخصصة للعين والحسد",
            url: "https://soundcloud.com/abo-alazz-971975426/256k-mp3",
            reciter: "رقية شرعية"
        },
        {
            title: "رقية شرعية - محمد عمرو",
            description: "رقية شرعية قوية ومؤثرة",
            url: "https://soundcloud.com/mohamed-amr-915443934/8tkblixnxmx5",
            reciter: "محمد عمرو"
        },
        {
            title: "رقية شرعية للسحر والمس",
            description: "رقية متخصصة للسحر والمس",
            url: "https://soundcloud.com/0c6x6akylngp/mgkslttunqb0",
            reciter: "رقية شرعية"
        },
        {
            title: "رقية شرعية للأطفال - نوم هادئ",
            description: "رقية للأطفال ومغص الرضع بصوت عذب لنوم هادئ",
            url: "https://soundcloud.com/mola-11/192-kbps-mp3",
            reciter: "تلاوة خاشعة"
        },
        {
            title: "رقية شرعية للأطفال - مشاري العفاسي",
            description: "رقية للنوم بهدوء وطمأنينة للأطفال",
            url: "https://soundcloud.com/mahmoud-elnemer7/quran22",
            reciter: "مشاري العفاسي"
        },
        {
            title: "رقية شرعية للأطفال والنوم - ياسر الدوسري",
            description: "رقية شاملة للسحر والحسد ولنوم الأطفال",
            url: "https://soundcloud.com/menna-khater-679139209/9tqjlzzvl3ud",
            reciter: "ياسر الدوسري"
        },
        {
            title: "رقية شرعية كاملة - للحسد والسحر",
            description: "رقية لعلاج الحسد والسحر والقلق والهم",
            url: "https://soundcloud.com/nona-al-425829369/luwbsdto9jjl",
            reciter: "تلاوة مختارة"
        }
    ]

    return (
        <div className={ed.edition+" pb-8 animate-fade-in"}>

            {/* Back Button */}
            <Button
                onClick={onBack}
                variant="outline"
                className="rounded-full mb-4"
            >
                <ArrowRight size={18}/>
                رجوع للمكتبة
            </Button>

            <EditionHeader title="الرقية الشرعية" count={RUQYAH_QURAN_COUNT+" من القرآن · "+RUQYAH_DUA_COUNT+" من الأدعية"} subtitle="اقرأ مع عدّاد التكرار أو استمع إلى الرقية."/>
            <div className={ui.tabs} role="tablist" aria-label="أقسام الرقية الشرعية">
                <button role="tab" id="ruqyah-tab-reader" aria-selected={activeTab === "reader"} aria-controls="ruqyah-panel-reader" onClick={() => switchTab("reader")}>
                    <BookOpen size={18}/> قراءة الرقية
                </button>
                <button role="tab" id="ruqyah-tab-audio" aria-selected={activeTab === "audio"} aria-controls="ruqyah-panel-audio" onClick={() => switchTab("audio")}>
                    <Headphones size={18}/> استماع صوتي
                </button>
            </div>

            {/* Written Ruqyah Reader */}
            {activeTab === "reader" && (
                <div role="tabpanel" id="ruqyah-panel-reader" aria-labelledby="ruqyah-tab-reader" className="animate-fade-in">
                    <RuqyahReader />
                </div>
            )}

            {/* Audio Ruqyah Tracks */}
            {activeTab === "audio" && (
                <div role="tabpanel" id="ruqyah-panel-audio" aria-labelledby="ruqyah-tab-audio" className="animate-fade-in">
                    <div className="grid gap-6">
                        {tracks.map((track, index) => (
                            <div key={index} className="bg-card border border-border rounded-xl p-6 shadow-sm border-2 border-transparent transition-all duration-300 hover:border-[hsl(var(--primary))] hover:-translate-y-0.5">
                                <div className="flex items-center gap-4 mb-4">
                                    <div className="w-[50px] h-[50px] max-md:w-[45px] max-md:h-[45px] bg-[var(--action)] rounded-xl flex items-center justify-center text-white text-2xl max-md:text-xl shrink-0">
                                        <i className="fas fa-play"></i>
                                    </div>
                                    <div className="flex-1">
                                        <h3 className="text-lg max-md:text-base font-bold text-foreground m-0 mb-1">{track.title}</h3>
                                        <p className="text-sm text-muted-foreground m-0">{track.description}</p>
                                        {track.reciter && (
                                            <div className="text-xs text-[hsl(var(--primary))] font-semibold mt-1">
                                                <i className="fas fa-microphone-alt ms-1"></i>
                                                {track.reciter}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* SoundCloud Embed - On demand */}
                                {activeTrackIndex === index ? (
                                    <div className="w-full rounded-xl overflow-hidden shadow-sm animate-fade-in">
                                        <div className="flex justify-end mb-2">
                                            <button
                                                type="button"
                                                onClick={() => setActiveTrackIndex(null)}
                                                className="text-xs text-muted-foreground hover:text-purple-600 flex items-center gap-1 font-semibold"
                                            >
                                                <i className="fas fa-times-circle"></i> إغلاق المشغل
                                            </button>
                                        </div>
                                        <iframe
                                            width="100%"
                                            height="166"
                                            scrolling="no"
                                            frameBorder="no"
                                            allow="autoplay"
                                            src={`https://w.soundcloud.com/player/?url=${encodeURIComponent(track.url)}&color=%238b5cf6&auto_play=true&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false`}
                                        ></iframe>
                                    </div>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => setActiveTrackIndex(index)}
                                        className="w-full py-3 px-4 rounded-xl border border-border bg-[var(--tint)] hover:border-[hsl(var(--primary))] text-[hsl(var(--primary))] font-bold text-sm flex items-center justify-center gap-2 transition-all hover:scale-[1.01]"
                                    >
                                        <i className="fas fa-play text-xs"></i>
                                        <span>استماع للمقطع الصوتي</span>
                                    </button>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Info Section */}
            <div className="bg-[var(--tint)] rounded-xl p-6 mt-8">
                <div className="text-purple-800 dark:text-purple-300 font-bold text-xl mb-4 flex items-center gap-2">
                    <i className="fas fa-info-circle"></i>
                    <span>عن الرقية الشرعية</span>
                </div>
                <div className="text-purple-900 dark:text-purple-200 leading-relaxed text-base">
                    الرقية الشرعية هي التعوذ بالله من الشيطان والاستعانة به في دفع ما يضر العبد، وتكون بقراءة آيات من القرآن الكريم والأدعية المأثورة عن النبي ﷺ. يُنصح بالاستماع في مكان هادئ والتركيز على معاني الآيات.
                </div>

                <div className="mt-3 text-center">
                    <small className="text-muted-foreground">
                        <i className="fas fa-volume-up ms-1"></i>
                        استمع للرقية التي تناسبك وكررها حسب الحاجة
                    </small>
                </div>
            </div>
        </div>
    )
}
