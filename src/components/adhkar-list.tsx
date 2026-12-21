"use client"

import * as React from "react"
import { ArrowRight, Bed, Bell, BookOpen, Heart, MoonStar, Sunrise } from "lucide-react"
import { PrayerBeads, ShortcutCard, type Navigate } from "@/components/navigation-shortcuts"
import { Button } from "@/components/ui/button"
import { AdhkarDisplay } from "@/components/adhkar/adhkar-display"
import { morningAdhkarConfig } from "@/components/adhkar/morning-adhkar-data"
import { eveningAdhkarConfig } from "@/components/adhkar/evening-adhkar-data"
import { prayerAdhkarConfig } from "@/components/adhkar/prayer-adhkar-data"
import { sleepAdhkarConfig } from "@/components/adhkar/sleep-adhkar-data"
import { useSearchParams } from "next/navigation"

const categories = [
    { id: "morning", config: morningAdhkarConfig, icon: Sunrise, tone: "amber" },
    { id: "evening", config: eveningAdhkarConfig, icon: MoonStar, tone: "violet" },
    { id: "sleep", config: sleepAdhkarConfig, icon: Bed, tone: "violet" },
    { id: "prayer", config: prayerAdhkarConfig, icon: BookOpen, tone: "gold" },
] as const

export function AdhkarList({ navigate }: { navigate: Navigate }) {
    const searchParams = useSearchParams()
    const selectedAdhkar = searchParams.get("id")

    // Preserve the one-minute read threshold for both cards and direct links.
    React.useEffect(() => {
        if (selectedAdhkar !== "morning" && selectedAdhkar !== "evening") return
        const key = selectedAdhkar === "morning" ? "lastMorningAdhkarRead" : "lastEveningAdhkarRead"
        const timer = window.setTimeout(() => localStorage.setItem(key, new Date().toDateString()), 60000)
        return () => window.clearTimeout(timer)
    }, [selectedAdhkar])

    const selected = categories.find(category => category.id === selectedAdhkar)
    if (selected) {
        return (
            <div className="py-4">
                <div className="text-center mb-6">
                    <h2 className="text-2xl font-bold gradient-text mb-2">الأذكار اليومية</h2>
                    <p className="text-muted-foreground text-lg">تقرّب إلى الله بذكره في كل وقت</p>
                </div>
                <Button onClick={() => navigate("adhkar-list")} variant="outline" className="rounded-full mb-4">
                    <ArrowRight aria-hidden="true" />
                    رجوع للأذكار
                </Button>
                <AdhkarDisplay key={selected.id} config={selected.config} prefix={`${selected.id}-adhkar`} />
            </div>
        )
    }

    return (
        <section className="adhkar-cards">
            <div className="mb-3 flex items-center justify-between">
                <h2 className="text-lg font-bold">الأذكار اليومية</h2>
                <span className="text-xs text-muted-foreground">{categories.length.toLocaleString("ar-EG")} أقسام</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4 md:gap-4">
                {categories.map(({ id, config, icon, tone }) => (
                    <ShortcutCard
                        key={id}
                        icon={icon}
                        tone={tone}
                        label={id === "sleep" ? "أذكار النوم" : config.title}
                        description={`${config.data.length.toLocaleString("ar-EG")} ذكرًا`}
                        className="min-h-32 md:min-h-40"
                        onClick={() => navigate("adhkar-list", id)}
                    />
                ))}
            </div>
            <h2 className="mb-3 mt-5 text-lg font-bold">أدوات الأذكار</h2>
            <div className="grid gap-2.5 md:grid-cols-2 md:gap-4">
                <ShortcutCard row label="تذكير الأذكار" description="توقيت الصباح والمساء" icon={Bell} tone="amber" onClick={() => navigate("reminders")} />
                <ShortcutCard row label="السبحة الإلكترونية" description="اختيار الذكر وعدّ التسبيحات" icon={PrayerBeads} tone="teal" onClick={() => navigate("tasbih")} />
            </div>
            <p className="mt-5 flex items-center justify-center gap-2 text-xs text-muted-foreground">
                <Heart size={15} aria-hidden="true" />
                المفضلة والبحث متاحان داخل كل قسم
            </p>
        </section>
    )
}
