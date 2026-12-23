"use client"

import * as React from "react"
import { type AdhkarConfig, type RemainingMap } from "./types"
import { getInitialRemaining, incrementDailyDhikr, copyDhikr } from "./utils"
import { dispatchAdhkarToast, useAdhkarToastListener } from "./toast-events"
import { FloatingToast } from "@/components/floating-toast"
import {
    ArrowRight,
    Check,
    Copy,
    Heart,
    ImageDown,
    Loader2,
    Pause,
    Play,
    RotateCcw,
    Search,
    BookOpen,
    Volume2,
} from "lucide-react"
import { landscape } from "./landscape"
import { shareDhikr } from "./share-dhikr"
import { FloatingAudioPlayer } from "./floating-audio-player"
import { adhkarAudio, type AdhkarAudioState } from "@/lib/adhkar-audio"
import { getCategoryAudioPlaylist, getHisnTopics, getRecordingTitle } from "./registry"
import { useRadioContext } from "@/contexts/radio-context"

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
    const [audioState, setAudioState] = React.useState<AdhkarAudioState>(() => adhkarAudio.getState())
    const { setActiveRadio } = useRadioContext()

    React.useEffect(() => {
        setFavorites(loadFavoriteAdhkar())
    }, [])

    React.useEffect(() => {
        return adhkarAudio.subscribeControls(setAudioState)
    }, [])

    // Stop playback cleanly when switching category or unmounting
    React.useEffect(() => {
        return () => {
            adhkarAudio.stop()
        }
    }, [prefix])

    const decrementDhikr = React.useCallback((key: string, maxRepeat: number, vibrate = true) => {
        setRemaining((prev) => {
            const current = prev[key] ?? maxRepeat
            if (current <= 0) return prev
            const nextVal = current - 1
            incrementDailyDhikr(1)

            if (vibrate && typeof navigator !== "undefined" && "vibrate" in navigator) {
                try {
                    navigator.vibrate?.(nextVal <= 0 ? 100 : 40)
                } catch {
                    // ignore
                }
            }

            return {
                ...prev,
                [key]: nextVal,
            }
        })
    }, [])

    const handleDhikrClick = (key: string, maxRepeat: number) => {
        decrementDhikr(key, maxRepeat, true)
    }

    const resetAllCounters = () => {
        adhkarAudio.stop()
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

    const topics = React.useMemo(() => getHisnTopics(config), [config])
    const [topic, setTopic] = React.useState("")
    const categoryPlaylist = React.useMemo(() => getCategoryAudioPlaylist(topic
        ? { ...config, audioUrl: undefined, data: config.data.filter(item => item.bless === topic) }
        : config), [config, topic])
    const playlistId = topic ? `category:${prefix}:${topic}` : `category:${prefix}`
    const handlePlayFullCategory = () => {
        setActiveRadio(null, false)
        adhkarAudio.playPlaylist({
            id: playlistId,
            title: topic || getRecordingTitle(config),
            urls: categoryPlaylist,
            onError: (msg) => dispatchAdhkarToast(msg, "error"),
        })
    }

    const handlePlaySingleDhikr = (key: string, index: number, dhikr: AdhkarConfig["data"][number]) => {
        if (!dhikr.audioUrl) return

        setActiveRadio(null, false)
        adhkarAudio.playSingle({
            id: `dhikr:${key}`,
            title: `${config.title} · ذكر ${ar(index + 1)} من ${ar(config.data.length)}`,
            sectionLabel: "الأذكار",
            url: dhikr.audioUrl,
            onError: (msg) => dispatchAdhkarToast(msg, "error"),
        })
    }

    const night =
        config.icon === "moon" ||
        config.icon === "bed" ||
        config.icon === "moon-star" ||
        config.icon === "shield"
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
    const tool = "inline-flex size-10 sm:size-11 shrink-0 items-center justify-center rounded-full transition hover:bg-[var(--tint)] active:scale-95"
    const isFullCatActive = audioState.activeId === playlistId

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
            return matchesSearch && matchesFavorite && (!topic || dhikr.bless === topic)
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
    }, [config.data, favorites, remaining, prefix, searchQuery, showFavoritesOnly, topic])

    return (
        <section dir="rtl" className={`-mx-2.5 text-[hsl(var(--foreground))] sm:mx-0 ${audioState.activeId ? "pb-60" : ""}`}>
            <header className={`relative isolate overflow-hidden rounded-3xl px-4 py-5 sm:px-7 ${night
                ? "bg-gradient-to-r from-[#39396d] to-[#202341] text-[#fff3dc]"
                : "bg-gradient-to-r from-[#ffce91] to-[#fff2d9] text-[#63351e] dark:from-[#754236] dark:to-[#292025] dark:text-[#ffecd3]"}`}>
                <svg aria-hidden="true" viewBox="0 0 180 128" className="absolute bottom-0 left-0 -z-10 w-[43%] max-w-48">
                    {shapes.map(({ fill, d }) => <path key={d} fill={fill} d={d} />)}
                </svg>
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <button type="button" className="grid size-11 shrink-0 place-items-center rounded-full border border-white/30 bg-white/20"
                            aria-label="رجوع للأذكار" onClick={() => { adhkarAudio.stop(); onBack() }}><ArrowRight /></button>
                        <h2 className="m-0 text-xl font-extrabold sm:text-2xl">{config.title}</h2>
                    </div>

                    {categoryPlaylist.length > 0 && (
                        <button
                            type="button"
                            onClick={handlePlayFullCategory}
                            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-white/35 bg-white/20 px-4 text-sm font-bold backdrop-blur-sm transition hover:bg-white/30 active:scale-95"
                        >
                            {isFullCatActive && audioState.isLoading ? (
                                <Loader2 size={16} className="animate-spin" />
                            ) : isFullCatActive && audioState.isPlaying ? (
                                <Pause size={16} />
                            ) : (
                                <Play size={16} className="fill-current" />
                            )}
                            <span>
                                {isFullCatActive && audioState.isPlaying ? "إيقاف مؤقت" : topic ? "استماع للباب" : getRecordingTitle(config) !== config.title ? "سماع الصباح والمساء" : "استماع للكل"}
                            </span>
                        </button>
                    )}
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

            {topics.length > 1 && (
                <label className="mb-4 flex items-center gap-2 rounded-2xl border border-[hsl(var(--primary)/0.22)] bg-[hsl(var(--primary)/0.06)] px-3 text-sm font-bold text-[hsl(var(--primary))]">
                    <BookOpen size={18} />
                    <span className="shrink-0">الباب</span>
                    <select aria-label="اختر الباب" value={topic}
                        onChange={e => setTopic(e.target.value)}
                        className="h-12 min-w-0 flex-1 bg-transparent text-[hsl(var(--foreground))]">
                        <option className="bg-[hsl(var(--card))]" value="">كل الأبواب ({ar(topics.length)})</option>
                        {topics.map(name => <option className="bg-[hsl(var(--card))]" key={name} value={name}>{name}</option>)}
                    </select>
                </label>
            )}
            <div className="space-y-4">
                {!sortedAdhkar.length && (
                    <div className="rounded-2xl bg-[hsl(var(--card))] p-6 text-center leading-8">
                        <strong>لا توجد نتائج مطابقة</strong>
                        <p>جرّب كلمة أخرى أو ألغِ فلتر المفضلة.</p>
                    </div>
                )}
                {sortedAdhkar.map(({ dhikr, index, key }) => {
                    const count = remaining[key] ?? dhikr.repeat
                    const done = count <= 0
                    const favorite = favorites.includes(key)
                    const countOnce = () => handleDhikrClick(key, dhikr.repeat)
                    const dhikrAudioId = `dhikr:${key}`
                    const isAudioActive = audioState.activeId === dhikrAudioId
                    const isAudioPlaying = isAudioActive && audioState.isPlaying
                    const isAudioLoading = isAudioActive && audioState.isLoading

                    return (
                        <article
                            key={key}
                            className={`overflow-hidden rounded-3xl border bg-[hsl(var(--card))] shadow-sm transition-colors ${
                                isAudioActive
                                    ? "border-[hsl(var(--primary))] ring-1 ring-[hsl(var(--primary)/0.3)]"
                                    : "border-[hsl(var(--border))]"
                            }`}
                        >
                            <button type="button" disabled={done} onClick={countOnce}
                                className="block w-full bg-[#fffbf2] px-3 pb-4 pt-5 text-center dark:bg-transparent sm:px-6 sm:pt-6">
                                <span className="mx-auto block max-w-3xl whitespace-pre-line text-[clamp(1.4rem,6.4vw,1.8rem)] font-bold leading-[1.95] text-[#241f18] dark:text-[#f7ecd9]"
                                    style={{ fontFamily: "var(--font-amiri), Amiri, serif" }}>{dhikr.zekr}</span>
                                {dhikr.bless && (
                                    <span className="mx-auto mt-3 block max-w-xl border-t border-[hsl(var(--border))] px-1 pt-3 text-[15px] font-semibold leading-7 text-[hsl(var(--muted-foreground))]">
                                        {dhikr.bless}
                                    </span>
                                )}
                            </button>
                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[hsl(var(--border))] px-2 py-2 sm:px-5">
                                <div className="flex flex-wrap items-center gap-2">
                                    <button type="button" disabled={done} onClick={countOnce}
                                        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--action)] px-2.5 sm:px-4 text-base font-bold text-white disabled:bg-emerald-800 dark:bg-[#dec08a] dark:text-[#241c0c] dark:disabled:bg-emerald-200">
                                        {done ? <><Check size={19} />تمّ الذكر</> : <>المتبقي <strong className="text-xl">{ar(count)}</strong></>}
                                    </button>

                                    {dhikr.audioUrl && (
                                        <button
                                            type="button"
                                            onClick={() => handlePlaySingleDhikr(key, index, dhikr)}
                                            title={isAudioPlaying ? "إيقاف التلاوة مؤقتاً" : "استماع للذكر"}
                                            aria-label={isAudioPlaying ? "إيقاف الذكر" : "استماع للذكر"}
                                            className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 sm:px-3.5 text-sm font-bold transition active:scale-95 ${
                                                isAudioActive
                                                    ? "border-[hsl(var(--primary))] bg-[var(--tint)] text-[var(--ink)] dark:bg-[hsl(var(--primary)/0.2)] dark:text-[hsl(var(--primary))]"
                                                    : "border-[hsl(var(--border))] bg-[hsl(var(--background))] text-[hsl(var(--foreground))] hover:bg-[var(--tint)]"
                                            }`}
                                        >
                                            {isAudioLoading ? (
                                                <Loader2 size={17} className="animate-spin" />
                                            ) : isAudioPlaying ? (
                                                <Pause size={17} />
                                            ) : (
                                                <Volume2 size={17} />
                                            )}
                                            <span className="hidden min-[410px]:inline">{isAudioPlaying ? "إيقاف" : "استماع"}</span>
                                        </button>
                                    )}
                                </div>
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

            <FloatingAudioPlayer />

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
