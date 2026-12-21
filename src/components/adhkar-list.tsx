"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { AdhkarDisplay } from "./adhkar/adhkar-display"
import { morningAdhkarConfig } from "./adhkar/morning-adhkar-data"
import { eveningAdhkarConfig } from "./adhkar/evening-adhkar-data"
import { prayerAdhkarConfig } from "./adhkar/prayer-adhkar-data"
import { sleepAdhkarConfig } from "./adhkar/sleep-adhkar-data"
import { useRouter, useSearchParams } from "next/navigation"

export function AdhkarList() {
    const router = useRouter()
    const searchParams = useSearchParams()
    const selectedAdhkar = searchParams.get("id")
    const [startTime, setStartTime] = React.useState<number | null>(null)

    const handleCardClick = (adhkarType: string) => {
        router.push(`?view=adhkar-list&id=${adhkarType}`)
        setStartTime(Date.now())
        window.scrollTo({ top: 0, behavior: 'smooth' })
    }

    const handleBackToCards = () => {
        router.push('?view=adhkar-list')
        setStartTime(null)
    }

    // Track time spent on adhkar page
    React.useEffect(() => {
        if (!selectedAdhkar) {
            setStartTime(null)
            return
        }

        // If we have a selected adhkar but no start time (e.g. direct link), set it
        if (!startTime) {
            setStartTime(Date.now())
        }

        const checkTimer = setInterval(() => {
            if (!startTime) return

            const elapsedTime = Date.now() - startTime
            const oneMinute = 60 * 1000 // 60 seconds

            if (elapsedTime >= oneMinute) {
                // Mark as read
                const today = new Date().toDateString()

                if (selectedAdhkar === 'morning') {
                    localStorage.setItem('lastMorningAdhkarRead', today)
                } else if (selectedAdhkar === 'evening') {
                    localStorage.setItem('lastEveningAdhkarRead', today)
                }

                // Clear interval after marking
                clearInterval(checkTimer)
            }
        }, 1000) // Check every second

        return () => clearInterval(checkTimer)
    }, [selectedAdhkar, startTime])

    return (
        <div className="py-4">

            {/* Header */}
            <div className="text-center mb-6">
                <h2 className="text-2xl font-bold gradient-text mb-2">الأذكار اليومية</h2>
                <p className="text-muted-foreground text-lg">تقرّب إلى الله بذكره في كل وقت</p>
            </div>

            {/* Show cards or adhkar content */}
            {!selectedAdhkar ? (
                /* Adhkar Cards */
                <div className="adhkar-cards grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4" role="tablist">
                    {/* اذكار الصباح */}
                    <div>
                        <div className="group h-full cursor-pointer overflow-hidden rounded-2xl border border-border bg-card hover:border-[hsl(var(--primary))]" onClick={() => handleCardClick('morning')}>
                            <div className="relative flex h-full flex-col items-center p-7 pt-10 text-center">
                                <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-[var(--tint)] text-2xl text-[hsl(var(--primary))]">
                                    <i className="fas fa-sun"></i>
                                </div>
                                <h3 className="text-xl font-bold text-foreground">اذكار الصباح</h3>
                                <p className="text-muted-foreground text-sm mt-2 font-medium mb-4">أذكار الصباح والحماية</p>
                                <button className="mt-auto inline-flex items-center gap-2 rounded-xl bg-[var(--action)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--ink)] disabled:opacity-50" type="button">
                                    <i className="fas fa-book-open"></i>
                                    عرض الأذكار
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* اذكار المساء */}
                    <div>
                        <div className="group h-full cursor-pointer overflow-hidden rounded-2xl border border-border bg-card hover:border-[hsl(var(--primary))]" onClick={() => handleCardClick('evening')}>
                            <div className="relative flex h-full flex-col items-center p-7 pt-10 text-center">
                                <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-[var(--tint)] text-2xl text-[hsl(var(--primary))]">
                                    <i className="fas fa-moon"></i>
                                </div>
                                <h3 className="text-xl font-bold text-foreground">اذكار المساء</h3>
                                <p className="text-muted-foreground text-sm mt-2 font-medium mb-4">أذكار المساء والسكينة</p>
                                <button className="mt-auto inline-flex items-center gap-2 rounded-xl bg-[var(--action)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--ink)] disabled:opacity-50" type="button">
                                    <i className="fas fa-book-open"></i>
                                    عرض الأذكار
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* اذكار ما بعد الصلاة */}
                    <div>
                        <div className="group h-full cursor-pointer overflow-hidden rounded-2xl border border-border bg-card hover:border-[hsl(var(--primary))]" onClick={() => handleCardClick('prayer')}>
                            <div className="relative flex h-full flex-col items-center p-7 pt-10 text-center">
                                <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-[var(--tint)] text-2xl text-[hsl(var(--primary))]">
                                    <i className="fas fa-mosque"></i>
                                </div>
                                <h3 className="text-xl font-bold text-foreground">اذكار بعد الصلاة</h3>
                                <p className="text-muted-foreground text-sm mt-2 font-medium mb-4">أذكار وتسبيح بعد الصلاة</p>
                                <button className="mt-auto inline-flex items-center gap-2 rounded-xl bg-[var(--action)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--ink)] disabled:opacity-50" type="button">
                                    <i className="fas fa-book-open"></i>
                                    عرض الأذكار
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* اذكار النوم */}
                    <div>
                        <div className="group h-full cursor-pointer overflow-hidden rounded-2xl border border-border bg-card hover:border-[hsl(var(--primary))]" onClick={() => handleCardClick('sleep')}>
                            <div className="relative flex h-full flex-col items-center p-7 pt-10 text-center">
                                <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-[var(--tint)] text-2xl text-[hsl(var(--primary))]">
                                    <i className="fas fa-bed"></i>
                                </div>
                                <h3 className="text-xl font-bold text-foreground">اذكار النوم</h3>
                                <p className="text-muted-foreground text-sm mt-2 font-medium mb-4">أذكار قبل النوم والراحة</p>
                                <button className="mt-auto inline-flex items-center gap-2 rounded-xl bg-[var(--action)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--ink)] disabled:opacity-50" type="button">
                                    <i className="fas fa-book-open"></i>
                                    عرض الأذكار
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            ) : (
                /* Adhkar Content with Back Button */
                <div>                        <Button
                            onClick={handleBackToCards}
                            variant="outline"
                            className="rounded-full mb-4"
                        >
                            <i className="fas fa-arrow-right"></i>
                            رجوع للأذكار
                        </Button>

                    {selectedAdhkar === 'morning' && <AdhkarDisplay config={morningAdhkarConfig} prefix="morning-adhkar" />}
                    {selectedAdhkar === 'evening' && <AdhkarDisplay config={eveningAdhkarConfig} prefix="evening-adhkar" />}
                    {selectedAdhkar === 'prayer' && <AdhkarDisplay config={prayerAdhkarConfig} prefix="prayer-adhkar" />}
                    {selectedAdhkar === 'sleep' && <AdhkarDisplay config={sleepAdhkarConfig} prefix="sleep-adhkar" />}
                </div>
            )}
        </div>
    )
}
