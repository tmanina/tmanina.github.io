"use client"

import * as React from "react"
import { type AdhkarConfig, type RemainingMap } from "./types"
import { getInitialRemaining, incrementDailyDhikr, copyDhikr } from "./utils"
import { dispatchAdhkarToast, useAdhkarToastListener } from "./toast-events"
import { FloatingToast } from "@/components/floating-toast"
import { ArrowRight, Check, Copy, Heart, ImageDown, RotateCcw, Search, Sparkles } from "lucide-react"
import { landscape } from "./landscape"
import { shareDhikr } from "./share-dhikr"

interface AdhkarDisplayProps {
    config: AdhkarConfig
    prefix: string
    onBack: () => void
}

const ADHKAR_FAVORITES_KEY = "adhkar-favorites"

function loadFavoriteAdhkar(): string[] {
    if (typeof window === "undefined") return []

    try {
        const raw = window.localStorage.getItem(ADHKAR_FAVORITES_KEY)
        const parsed = raw ? JSON.parse(raw) : []
        return Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : []
    } catch {
        return []
    }
}

function saveFavoriteAdhkar(favorites: string[]) {
    if (typeof window === "undefined") return

    try {
        window.localStorage.setItem(ADHKAR_FAVORITES_KEY, JSON.stringify(favorites))
    } catch {
        dispatchAdhkarToast("تعذّر حفظ المفضلة الآن.", "error")
    }
}

export function AdhkarDisplay({ config, prefix, onBack }: AdhkarDisplayProps) {
    const [remaining, setRemaining] = React.useState<RemainingMap>(() =>
        getInitialRemaining(config.data, prefix)
    )
    const [searchQuery, setSearchQuery] = React.useState("")
    const [favorites, setFavorites] = React.useState<string[]>([])
    const [showFavoritesOnly, setShowFavoritesOnly] = React.useState(false)

    React.useEffect(() => {
        setFavorites(loadFavoriteAdhkar())
    }, [])

    const handleDhikrClick = (key: string, maxRepeat: number) => {
        const current = remaining[key] ?? maxRepeat
        if (current <= 0) return

        const newRemaining = current - 1

        // Vibrate on each click
        if (typeof navigator !== "undefined" && "vibrate" in navigator) {
            try {
                // Short vibration on each click
                navigator.vibrate?.(40)
            } catch {
                // ignore
            }
        }

        incrementDailyDhikr(1)

        setRemaining((prev) => ({
            ...prev,
            [key]: newRemaining,
        }))

        if (newRemaining <= 0 && current > 0 && typeof navigator !== "undefined" && "vibrate" in navigator) {
            try {
                // Longer vibration pattern on completion
                navigator.vibrate?.(100)
            } catch {
                // ignore
            }
        }
    }

    const resetAllCounters = () => {
        setRemaining(getInitialRemaining(config.data, prefix))
    }

    const toggleFavorite = (key: string) => {
        setFavorites((prev) => {
            const next = prev.includes(key)
                ? prev.filter((item) => item !== key)
                : [...prev, key]
            saveFavoriteAdhkar(next)
            dispatchAdhkarToast(
                next.includes(key) ? "تمت إضافة الذكر إلى المفضلة." : "تمت إزالة الذكر من المفضلة.",
                "success"
            )
            return next
        })
    }

    const night = config.icon === "moon" || config.icon === "bed"
    const { shapes } = landscape(night)
    const handleShareImage = async (item: AdhkarConfig["data"][number]) => {
        try {
            const result = await shareDhikr(config.title, item, night, prefix)
            if (result === "unavailable") throw new Error("Image unavailable")
            dispatchAdhkarToast(
                result === "shared" ? "تم فتح نافذة المشاركة." : "تم حفظ صورة الذكر.",
                "success"
            )
        } catch {
            dispatchAdhkarToast("تعذّرت مشاركة الذكر كصورة.", "error")
        }
    }

    const completed = config.data.filter((_, i) => remaining[`${prefix}-${i}`] === 0).length
    const ar = (n: number) => n.toLocaleString("ar-EG")
    const tool = "inline-flex size-11 shrink-0 items-center justify-center rounded-full transition hover:bg-[var(--tint)] active:scale-95"

    const { toast: adhkarToast, handleClose: handleCloseAdhkarToast } = useAdhkarToastListener()

    // Sort adhkar: incomplete first, completed last
    const sortedAdhkar = React.useMemo(() => {
        const normalizedQuery = searchQuery.trim().toLowerCase()

        return config.data.map((dhikr, index) => ({
            dhikr,
            index,
            key: `${prefix}-${index}`,
        })).filter(({ dhikr, key }) => {
            const matchesSearch = !normalizedQuery ||
                dhikr.zekr.toLowerCase().includes(normalizedQuery) ||
                dhikr.bless?.toLowerCase().includes(normalizedQuery)
            const matchesFavorite = !showFavoritesOnly || favorites.includes(key)
            return matchesSearch && matchesFavorite
        }).sort((a, b) => {
            const aRemaining = remaining[a.key] ?? a.dhikr.repeat
            const bRemaining = remaining[b.key] ?? b.dhikr.repeat
            const aIsDone = aRemaining <= 0
            const bIsDone = bRemaining <= 0

            // Incomplete first (false < true), completed last
            if (aIsDone !== bIsDone) {
                return aIsDone ? 1 : -1
            }
            // Keep original order within same status
            return a.index - b.index
        })
    }, [config.data, favorites, remaining, prefix, searchQuery, showFavoritesOnly])

    return (
        <section dir="rtl" className="-mx-2.5 text-[hsl(var(--foreground))] sm:mx-0">
            <header className={`relative isolate overflow-hidden rounded-3xl px-4 py-5 sm:px-7 ${night
                ? "bg-gradient-to-r from-[#39396d] to-[#202341] text-[#fff3dc]"
                : "bg-gradient-to-r from-[#ffce91] to-[#fff2d9] text-[#63351e] dark:from-[#754236] dark:to-[#292025] dark:text-[#ffecd3]"}`}>
                <svg aria-hidden="true" viewBox="0 0 180 128" className="absolute bottom-0 left-0 -z-10 w-[43%] max-w-48">
                    {shapes.map(({ fill, d }) => <path key={d} fill={fill} d={d} />)}
                </svg>
                <div className="flex items-center gap-2">
                    <button type="button" className="grid size-11 shrink-0 place-items-center rounded-full border border-white/30 bg-white/20"
                        aria-label="رجوع للأذكار" onClick={onBack}><ArrowRight /></button>
                    <h2 className="m-0 text-xl font-extrabold sm:text-2xl">{config.title}</h2>
                </div>
                <div className="mt-2 w-[56%] max-w-md">
                    <p className="mb-2 text-[15px] font-bold" aria-live="polite">أتممت {ar(completed)} من {ar(config.data.length)}</p>
                    <div className="h-1.5 overflow-hidden rounded-full bg-black/20 dark:bg-white/20">
                        <div className="h-full rounded-full motion-safe:transition-all"
                            style={{ width: `${completed * 100 / config.data.length}%`, background: "currentColor" }} />
                    </div>
                </div>
            </header>

            <div className="my-3 flex items-center gap-1.5">
                <label className="flex min-w-0 flex-1 items-center gap-2 rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] px-3">
                    <Search size={19} aria-hidden="true" className="shrink-0" />
                    <input type="search" aria-label="بحث داخل الأذكار" placeholder="ابحث في الأذكار" value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        className="h-11 w-full min-w-0 bg-transparent text-base placeholder:text-[hsl(var(--muted-foreground))]" />
                </label>
                <button type="button" title="المفضلة فقط" aria-label="المفضلة فقط" aria-pressed={showFavoritesOnly}
                    onClick={() => setShowFavoritesOnly(v => !v)}
                    className={`${tool} bg-[hsl(var(--card))] aria-pressed:text-rose-600 dark:aria-pressed:text-rose-400`}>
                    <Heart size={21} fill={showFavoritesOnly ? "currentColor" : "none"} />
                </button>
                <button type="button" title="إعادة تعيين العدادات" aria-label="إعادة تعيين العدادات"
                    className={`${tool} bg-[hsl(var(--card))]`} onClick={resetAllCounters}><RotateCcw size={20} /></button>
            </div>

            <div className="space-y-4">
                {!sortedAdhkar.length && (
                    <div className="rounded-2xl bg-[hsl(var(--card))] p-6 text-center leading-8">
                        <strong>لا توجد نتائج مطابقة</strong>
                        <p>جرّب كلمة أخرى أو ألغِ فلتر المفضلة.</p>
                    </div>
                )}
                {sortedAdhkar.map(({ dhikr, key }) => {
                    const count = remaining[key] ?? dhikr.repeat
                    const done = count <= 0
                    const favorite = favorites.includes(key)
                    const countOnce = () => handleDhikrClick(key, dhikr.repeat)
                    return (
                        <article key={key} className="overflow-hidden rounded-3xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] shadow-sm">
                            <button type="button" disabled={done} onClick={countOnce}
                                className="block w-full px-3 pb-3 pt-4 text-start sm:px-6 sm:pt-5">
                                <span className="block whitespace-pre-line text-[1.55rem] leading-[1.95] sm:text-[1.7rem]"
                                    style={{ fontFamily: "var(--font-amiri), Amiri, serif" }}>{dhikr.zekr}</span>
                                {dhikr.bless && (
                                    <span className="mt-3 flex items-start gap-2 rounded-xl bg-[hsl(var(--primary)/0.07)] px-3 py-2 text-[15px] leading-7 text-[hsl(var(--primary))]">
                                        <Sparkles size={16} aria-hidden="true" className="mt-1.5 shrink-0" />
                                        {dhikr.bless}
                                    </span>
                                )}
                            </button>
                            <div className="flex flex-wrap items-center justify-between gap-1 border-t border-[hsl(var(--border))] px-2 py-2 sm:px-5">
                                <button type="button" disabled={done} onClick={countOnce}
                                    className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--action)] px-4 text-base font-bold text-white disabled:bg-emerald-800 dark:bg-[#dec08a] dark:text-[#241c0c] dark:disabled:bg-emerald-200">
                                    {done ? <><Check size={19} />تمّ الذكر</> : <>المتبقي <strong className="text-xl">{ar(count)}</strong></>}
                                </button>
                                <div className="flex text-[hsl(var(--muted-foreground))]">
                                    <button type="button" aria-label="المفضلة" title="المفضلة" aria-pressed={favorite}
                                        className={`${tool} aria-pressed:text-rose-600 dark:aria-pressed:text-rose-400`} onClick={() => toggleFavorite(key)}>
                                        <Heart size={21} fill={favorite ? "currentColor" : "none"} />
                                    </button>
                                    <button type="button" className={tool} title="حفظ أو مشاركة صورة" aria-label="حفظ أو مشاركة صورة"
                                        onClick={() => handleShareImage(dhikr)}><ImageDown size={22} /></button>
                                    <button type="button" className={tool} title="نسخ الذكر" aria-label="نسخ الذكر"
                                        onClick={() => copyDhikr(dhikr.zekr)}><Copy size={20} /></button>
                                </div>
                            </div>
                            <div className="h-1 bg-[hsl(var(--muted))]">
                                <div className="h-full bg-[hsl(var(--primary))] motion-safe:transition-all"
                                    style={{ width: `${100 * (1 - count / dhikr.repeat)}%` }} />
                            </div>
                        </article>
                    )
                })}
            </div>

            <FloatingToast
                message={adhkarToast?.message || ''}
                variant={adhkarToast?.variant || 'success'}
                isVisible={adhkarToast !== null}
                onClose={handleCloseAdhkarToast}
                autoCloseMs={3000}
            />
        </section>
    )
}
