"use client"

import type { Recitation } from "./assistant-commands"

import { usePlayerCommands } from "./assistant-player"

import { useLanguage } from "@/components/language-provider"
import { useBackStep } from "@/components/use-back-step"
import { useRadioContext, VERSE_PLAYER_ID } from "@/contexts/radio-context"
import { sahabaSeries } from "./sahaba-data"
import { AudioLessons, courses, type Lesson } from "./audio-lessons"
import { BookOpen, Headphones } from "lucide-react"
import { useListening } from "@/components/use-listening"
import * as React from "react"
import {
  ArrowRight,
  ChevronLeft,
  ChevronDown,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  RotateCw,
  Heart,
  Search,
  Timer,
  X,
  AudioLines,
  SlidersHorizontal,
} from "lucide-react"
import { SURAH_INDEX, normalizeArabic } from "./quran-reader/mushaf-index"
import { FloatingToast } from "@/components/floating-toast"
import { searchReaders, withDirectory, loadRecordings, streamUrl, readerKey, way2Readers } from "./way2quran"
import { availableNarrations, countryOf, defaults, describeEdition, matchesRecording, readerCaption, recordingQuery, summaries, type Filters } from "./recitation-filters"
import { RecitationOptions } from "./recitation-options"
import { RecitationDock } from "./recitation-dock"
import s from "./recitation.module.css"
import {
  mergeEditions,
  type Reciter,
  type Moshaf,
  surahNames,
  FAVORITE_RECITERS_KEY,
  FAVORITE_SURAHS_KEY,
  RECITERS_API_URL,
  formatTime,
  getSurahList,
  buildAudioUrl,
} from "./audio-quran-data"

function Credit({ reader }: { reader: Reciter | null }) {
  return reader?.creditUrl ? (
    <a href={reader.creditUrl} target="_blank" rel="noopener noreferrer" className={s.credit}>
      <bdi>Way2Quran</bdi>
    </a>
  ) : null
}

export type StoryControls = {
  url: string
  playing: boolean
  select: (list: "sahaba" | "prophets" | "seerah", index: number) => void
  likes: number[]
  favorite: (id: number) => void
}
const sahabaCourse = -1
const seriesFor = (id: number) => (id === sahabaCourse ? sahabaSeries : courses[id])
interface AudioQuranProps {
  request?: Recitation
  consume?: () => void
  library?: (player: StoryControls) => React.ReactNode
  visible: boolean
  onOpen: (section: string) => void
  onTrack: (v: boolean) => void
  onBack: () => void
}

export function AudioQuran({ request, consume, library, onBack, visible, onOpen, onTrack }: AudioQuranProps) {
  const { t, language } = useLanguage()
  const { activeIsPlaying, activeRadioId, setActiveRadio } = useRadioContext()
  const [reciters, setReciters] = React.useState<Reciter[]>([])
  const [searchQuery, setSearchQuery] = React.useState("")
  const deferredSearch = React.useDeferredValue(searchQuery)
  const [limit, setLimit] = React.useState(60)
  const [opening, setOpening] = React.useState<number>()
  const [resolving, setResolving] = React.useState(false)
  const [message, setMessage] = React.useState("")
  const readerRequest = React.useRef<AbortController | null>(null)
  const trackRequest = React.useRef<AbortController | null>(null)
  const [query, setQuery] = React.useState("")
  const [filters, setFilters] = React.useState<Filters>(defaults)
  const [options, setOptions] = React.useState(false)
  const [panel, setPanel] = React.useState<"readers" | "narrations" | "favorites">("readers")
  const showFavoritesOnly = panel === "favorites"
  const byNarration = panel === "narrations"
  const activeFilters = !!filters.narration || filters.coverage !== "all" || !!filters.style
  const [reader, setReader] = React.useState<Reciter | null>(null)
  const [edition, setEdition] = React.useState<Moshaf | null>(null)
  const [mini, setMini] = React.useState(false)
  const [error, setError] = React.useState(false)
  const [partial, setPartial] = React.useState(false)
  const [retry, setRetry] = React.useState(0)
  const anchor = React.useRef<HTMLDivElement>(null)
  const [selectedReciter, setSelectedReciter] = React.useState<Reciter | null>(null)
  const [selectedMoshaf, setSelectedMoshaf] = React.useState<Moshaf | null>(null)
  const [selectedSurah, setSelectedSurah] = React.useState<number | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [audioUrl, setAudioUrl] = React.useState("")

  const [isPlaying, setIsPlaying] = React.useState(false)
  const [currentTime, setCurrentTime] = React.useState(0)
  const [duration, setDuration] = React.useState(0)

  const [favoriteReciters, setFavoriteReciters] = React.useState<number[]>([])
  const [favoriteSurahs, setFavoriteSurahs] = React.useState<number[]>([])
  const [showTimerDropdown, setShowTimerDropdown] = React.useState(false)
  const [remaining, setRemaining] = React.useState(0)
  const [timerEndTime, setTimerEndTime] = React.useState<number | null>(null)
  const [lessons, showLessons] = React.useState(false)
  const [lessonStart, setLessonStart] = React.useState<{ id: number; revision: number }>()
  const [lesson, setLesson] = React.useState<Lesson | null>(null)
  const series = lesson ? seriesFor(lesson.course) : null
  const [likes, setLikes] = React.useState<number[]>(() => {
    try {
      const ids = JSON.parse(localStorage.getItem("sahaba-favorites") || "[]")
      return Array.isArray(ids) ? ids.filter(Number.isInteger) : []
    } catch {
      return []
    }
  })
  function favorite(id: number) {
    const next = likes.includes(id) ? likes.filter((x) => x !== id) : [...likes, id]
    setLikes(next)
    try {
      localStorage.setItem("sahaba-favorites", JSON.stringify(next))
    } catch {}
  }
  const companion = lesson?.course === sahabaCourse ? sahabaSeries.items[lesson.index] : null
  const fetchReaders = visible && !library
  const title = lesson
    ? series!.items[lesson.index].title
    : selectedSurah
      ? "سورة " + surahNames[selectedSurah]
      : ""
  const artist = lesson ? series!.speaker : selectedReciter?.name || "طمأنينة"
  const { audioRef, browserRef, native } = useListening({
    metadata: () => ({
      title,
      artist,
      way2Quran: !lesson && !!selectedReciter?.creditUrl,
    }),
    playing: () => {
      setActiveRadio(-2, true)
      setError(false)
      setIsPlaying(true)
    },
    error: () => {
      setError(true)
      setIsPlaying(false)
    },
    pause: () => setIsPlaying(false),
    ended: () => {
      setIsPlaying(false)
      playNextSurah()
    },
    time: (position, length) => {
      setCurrentTime(position)
      setDuration(length)
    },
  })

  React.useEffect(() => {
    if (!fetchReaders) return
    const controller = new AbortController()
    setLoading(true)
    const timeout = setTimeout(() => controller.abort(), 12000)
    let active = true
    const read = async (url: string) => {
      const response = await fetch(url, { signal: controller.signal })
      if (!response.ok) throw Error()
      return response.json()
    }
    const additional = way2Readers(read)
    void additional.then((rows) => {
      if (active) setReciters(previous => previous.length ? previous : rows)
    })
    Promise.allSettled([
      read(RECITERS_API_URL),
      read("https://api.alquran.cloud/v1/edition/language/ar"),
    ]).then(async ([a, b]) => {
      if (!active) return
      const primary = a.status === "fulfilled" ? a.value?.reciters : null
      const extra = b.status === "fulfilled" ? b.value?.data : null
      const rows: Reciter[] = Array.isArray(primary)
        ? primary.flatMap((r) => {
            if (!Number.isInteger(r?.id) || typeof r.name !== "string" || !Array.isArray(r.moshaf))
              return []
            const moshaf = r.moshaf.filter(
              (m: Moshaf) =>
                typeof m?.name === "string" &&
                typeof m.surah_list === "string" &&
                /^https:\/\//.test(m.server) &&
                getSurahList(m).some((id) => surahNames[id]),
            )
            return moshaf.length ? [{ ...r, moshaf }] : []
          })
        : []
      setPartial(!rows.length || !Array.isArray(extra))
      const catalogue = mergeEditions(rows, extra)
      if (catalogue.length) setReciters(previous => previous.length ? previous : catalogue)
      const additions = await additional
      if (!active) return
      const names = new Set(catalogue.map(r => readerKey(r.name)))
      setReciters([...catalogue, ...additions.filter(r => !names.has(readerKey(r.name)))])
      setLoading(false)
      clearTimeout(timeout)
    })
    return () => {
      active = false
      controller.abort()
      clearTimeout(timeout)
    }
  }, [retry, fetchReaders])
  React.useEffect(() => {
    function saved(key: string) {
      try {
        const v = JSON.parse(localStorage.getItem(key) || "[]")
        return Array.isArray(v) ? v.filter(Number.isInteger) : []
      } catch {
        return []
      }
    }
    setFavoriteReciters(saved(FAVORITE_RECITERS_KEY))
    setFavoriteSurahs(saved(FAVORITE_SURAHS_KEY))
  }, [])
  const index = React.useMemo(() => {
    const collator = new Intl.Collator("ar")
    return withDirectory(reciters)
      .sort((a, b) => collator.compare(a.name, b.name))
      .map(row => ({ row, key: readerKey(row.name) }))
  }, [reciters])
  const names = React.useMemo(() => availableNarrations(index.map(i => i.row)), [index])
  const matchingNames = React.useMemo(() => names.filter(([name]) =>
    !deferredSearch.trim() || recordingQuery(name, deferredSearch)), [names, deferredSearch])
  const filteredReciters = React.useMemo(() => {
    const eligible = index.flatMap(({row, key}) => {
      const matches = summaries(row).filter(m => matchesRecording(m, filters))
      if (!matches.length && (activeFilters || !showFavoritesOnly)) return []
      return [{row, key, recordings: matches.map(m => readerKey(m.name))}]
    })
    return searchReaders(eligible, deferredSearch, "", favoriteReciters, showFavoritesOnly)
  }, [index, filters, activeFilters, deferredSearch, favoriteReciters, showFavoritesOnly])
  function applyFilters(next: Filters) {
    setFilters(next)
    setOptions(false)
    if (byNarration) { setPanel("readers"); setSearchQuery(""); window.scrollTo(0, 0) }
  }
  useBackStep(fetchReaders && !lessons && !reader && panel !== "readers" && opening === undefined, () => { if (byNarration) setSearchQuery(""); setPanel("readers") })
  React.useEffect(() => {
    setLimit(60)
    readerRequest.current?.abort()
    setOpening(undefined)
  }, [searchQuery, filters, panel, visible, lessons])
  React.useEffect(() => () => {
    readerRequest.current?.abort()
    trackRequest.current?.abort()
  }, [])

  const listPosition = React.useRef(0)
  useBackStep(fetchReaders && !lessons && (!!reader || opening !== undefined), () => void browse(null))
  useBackStep(fetchReaders && showTimerDropdown, () => setShowTimerDropdown(false), 5)

  const [pickSurah, setPickSurah] = React.useState<number>()
  React.useEffect(() => {
    if (!request || !fetchReaders) return
    if ("courseId" in request) {
      setOptions(false)
      setLessonStart(prev => ({ id: request.courseId, revision: (prev?.revision ?? 0) + 1 }))
      showLessons(true)
      consume?.()
      window.scrollTo(0, 0)
      return
    }
    if (loading) return
    setOptions(false)
    showLessons(false)
    setPanel("readers")
    setFilters(defaults)
    setReader(null)
    setEdition(null)
    setPickSurah(undefined)
    setSearchQuery("")
    setMini(false)
    const key = readerKey(request.reader)
    const favorite = favoriteReciters[0]
    const exact = index.find(item => item.key === key)
    const minshawi = index.find(item => item.key === readerKey("محمد صديق المنشاوي"))
    const matches = key ? index.filter(item => item.key.includes(key)) : []
    const chosen = key
      ? exact ?? (key === "المنشاوي" && minshawi ? minshawi : matches.length === 1 ? matches[0] : undefined)
      : favorite != null ? index.find(item => item.row.id === favorite)
      : minshawi
    if (!chosen) {
      consume?.()
      setSearchQuery(request.reader)
      setPickSurah(request.surah)
      setMessage(matches.length ? "اختر القارئ المقصود" : "القارئ غير متاح حاليًا. تحقق من الإنترنت أو غيّر البحث.")
      return
    }
    // Start after resetting the old search and its pending network request.
    const frame = requestAnimationFrame(() => { consume?.(); void browse(chosen.row, request.surah, true) })
    return () => cancelAnimationFrame(frame)
  }, [request, fetchReaders, loading])

  async function browse(r: Reciter | null, requested?: number, fromAssistant = false) {
    if (r) listPosition.current = window.scrollY
    readerRequest.current?.abort()
    cancelTrack()
    setOpening(undefined)
    if (r?.slug) {
      const request = new AbortController()
      readerRequest.current = request
      setOpening(r.id)
      const timeout = window.setTimeout(() => request.abort("timeout"), 12000)
      try {
        const moshaf = await loadRecordings(r.slug, request.signal)
        if (request.signal.aborted) return
        r = { ...r, moshaf }
      } catch {
        if (!request.signal.aborted || request.signal.reason === "timeout")
          setMessage("تعذّر تحميل سور القارئ. حاول مرة أخرى.")
        return
      } finally {
        clearTimeout(timeout)
        if (readerRequest.current === request) setOpening(undefined)
      }
    }
    if (r && requested) {
      const available = r.moshaf.filter(m => getSurahList(m).includes(requested))
      const recording = available.find(m => m.name.includes("حفص") && m.name.includes("مرتل"))
        ?? available.find(m => m.name.includes("حفص")) ?? available[0]
      setQuery("")
      setReader(r)
      setEdition(recording ?? r.moshaf[0] ?? null)
      setPickSurah(undefined)
      if (!recording) {
        setMessage("هذه السورة غير متاحة لهذا القارئ")
        return
      }
      if (selectedReciter?.id === r.id && selectedMoshaf?.id === recording.id && selectedSurah === requested && audioUrl) {
        if (!isPlaying) togglePlayPause()
        return
      }
      await handleSurahSelect(requested, recording, r)
      return
    }
    const matches = r?.moshaf.filter(m => matchesRecording(describeEdition(m), fromAssistant ? defaults : filters)) ?? []
    if (r && !matches.length) {
      setMessage(r.moshaf.length ? "تغيّرت تسجيلات القارئ. جرّب تعديل التصفية." : "لا توجد تسجيلات متاحة حاليًا.")
      return
    }
    setReader(r)
    setEdition(matches.find(m => recordingQuery(m.name, fromAssistant ? "" : searchQuery)) ?? matches[0] ?? null)
    setQuery("")
    if (r) window.scrollTo(0, 0)
    else requestAnimationFrame(() => window.scrollTo({ top: listPosition.current, behavior: "instant" }))
  }
  function selectLesson(item: Lesson) {
    const track = seriesFor(item.course)?.items[item.index]
    if (!track) return
    if (audioUrl === track.audio) {
      togglePlayPause()
      return
    }
    cancelTrack()
    setLesson(item)
    setSelectedSurah(null)
    setSelectedMoshaf(null)
    setSelectedReciter(null)
    setAudioUrl(track.audio)
    setDuration(0)
    setCurrentTime(0)
    setError(false)
    setIsPlaying(false)
  }
  function cancelTrack() {
    trackRequest.current?.abort()
    setResolving(false)
  }
  async function handleSurahSelect(id: number, m = selectedMoshaf, r = selectedReciter) {
    if (!m || !r) return
    cancelTrack()
    let url: string
    if (m.source) {
      const request = new AbortController()
      trackRequest.current = request
      setResolving(true)
      const timeout = window.setTimeout(() => request.abort("timeout"), 12000)
      try {
        url = await streamUrl(m.source, id, request.signal)
        if (request.signal.aborted) return
      } catch {
        if (!request.signal.aborted || request.signal.reason === "timeout")
          setMessage("تعذّر تحميل رابط التلاوة. اختر السورة للمحاولة مجددًا.")
        return
      } finally {
        clearTimeout(timeout)
        if (trackRequest.current === request) setResolving(false)
      }
    } else url = buildAudioUrl(m.server, id)
    setSelectedMoshaf(m)
    setSelectedReciter(r)
    setLesson(null)
    setSelectedSurah(id)
    setAudioUrl(url)
    setDuration(0)
    setCurrentTime(0)
    setError(false)
    setIsPlaying(false)
  }
  React.useEffect(() => {
    if (!native || !audioUrl) return
    native.src = audioUrl
    void native.play().catch(() => setError(true))
  }, [native, audioUrl])
  function seek(n: number) {
    if (!duration || !audioRef.current) return
    const t = Math.max(0, Math.min(duration, n))
    audioRef.current.currentTime = t
    setCurrentTime(t)
  }
  function togglePlayPause() {
    cancelTrack()
    const audio = audioRef.current
    if (!audio) return
    if (isPlaying) audio.pause()
    else {
      if (error && !native) audio.load()
      void audio.play().catch(() => setError(true))
    }
  }
  const playNextSurah = () => {
    if (timerEndTime && Date.now() >= timerEndTime) return
    if (lesson) return selectLesson({ ...lesson, index: lesson.index + 1 })
    if (!selectedMoshaf || !selectedSurah) return
    const surahList = getSurahList(selectedMoshaf)
    const currentIndex = surahList.indexOf(selectedSurah)
    if (currentIndex < surahList.length - 1) {
      handleSurahSelect(surahList[currentIndex + 1])
    }
  }

  const playPreviousSurah = () => {
    if (lesson) return selectLesson({ ...lesson, index: lesson.index - 1 })
    if (!selectedMoshaf || !selectedSurah) return
    const surahList = getSurahList(selectedMoshaf)
    const currentIndex = surahList.indexOf(selectedSurah)
    if (currentIndex > 0) {
      handleSurahSelect(surahList[currentIndex - 1])
    }
  }

  const canGoNext = (): boolean => {
    if (lesson) return lesson.index + 1 < series!.items.length
    if (!selectedMoshaf || !selectedSurah) return false
    const surahList = getSurahList(selectedMoshaf)
    const currentIndex = surahList.indexOf(selectedSurah)
    return currentIndex < surahList.length - 1
  }

  const canGoPrevious = (): boolean => {
    if (lesson) return lesson.index > 0
    if (!selectedMoshaf || !selectedSurah) return false
    const surahList = getSurahList(selectedMoshaf)
    const currentIndex = surahList.indexOf(selectedSurah)
    return currentIndex > 0
  }

  // Toggle favorite reciter
  const toggleFavoriteReciter = (reciterId: number, e: React.MouseEvent) => {
    e.stopPropagation()
    const newFavorites = favoriteReciters.includes(reciterId)
      ? favoriteReciters.filter((id) => id !== reciterId)
      : [...favoriteReciters, reciterId]
    setFavoriteReciters(newFavorites)
    localStorage.setItem(FAVORITE_RECITERS_KEY, JSON.stringify(newFavorites))
  }

  // Toggle favorite surah
  const toggleFavoriteSurah = (surahId: number, e: React.MouseEvent) => {
    e.stopPropagation()
    const newFavorites = favoriteSurahs.includes(surahId)
      ? favoriteSurahs.filter((id) => id !== surahId)
      : [...favoriteSurahs, surahId]
    setFavoriteSurahs(newFavorites)
    localStorage.setItem(FAVORITE_SURAHS_KEY, JSON.stringify(newFavorites))
  }

  function setTimer(minutes: number) {
    const at = minutes ? Date.now() + minutes * 60000 : 0
    native?.setSleepDeadline(at)
    setTimerEndTime(at)
    setRemaining(minutes * 60)
    setShowTimerDropdown(false)
  }
  usePlayerCommands(!!audioUrl && (activeRadioId === -2 || activeRadioId === null), isPlaying, togglePlayPause, setTimer)

  function close() {
    cancelTrack()
    setTimer(0)
    if (native) native.src = ""
    else browserRef.current?.pause()
    setIsPlaying(false)
    setLesson(null)
    setAudioUrl("")
    setSelectedSurah(null)
    setMini(false)
  }
  React.useEffect(() => {
    if (!timerEndTime) return
    const tick = () => {
      const seconds = Math.ceil((timerEndTime - Date.now()) / 1000)
      if (seconds <= 0) {
        cancelTrack()
        audioRef.current?.pause()
        setIsPlaying(false)
        setTimer(0)
      } else setRemaining(seconds)
    }
    const interval = setInterval(tick, 500)
    document.addEventListener("visibilitychange", tick)
    return () => {
      clearInterval(interval)
      document.removeEventListener("visibilitychange", tick)
    }
  }, [timerEndTime, native])
  React.useEffect(() => {
    if (activeIsPlaying && activeRadioId !== null && activeRadioId !== -2) cancelTrack()
    if (activeIsPlaying && (activeRadioId === -3 || activeRadioId === VERSE_PLAYER_ID) && audioUrl) close()
    else if (activeIsPlaying && activeRadioId !== null && activeRadioId !== -2 && audioUrl)
      audioRef.current?.pause()
  }, [activeIsPlaying, activeRadioId])
  React.useEffect(() => {
    if (!isPlaying && activeRadioId === -2) setActiveRadio(null, false)
  }, [isPlaying, activeRadioId, setActiveRadio])
  // Setup Media Session API for lock screen controls
  React.useEffect(() => {
    if (native || !audioUrl || activeRadioId === VERSE_PLAYER_ID) return
    if ("mediaSession" in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title,
        artist,
        album: series?.name || "القرآن الكريم",
        artwork: [
          { src: "/icon-192x192.png", sizes: "192x192", type: "image/png" },
          { src: "/icon-512x512.png", sizes: "512x512", type: "image/png" },
        ],
      })

      // Play Handler
      navigator.mediaSession.setActionHandler("play", () => {
        if (audioRef.current) {
          audioRef.current.play()
        }
      })

      // Pause Handler
      navigator.mediaSession.setActionHandler("pause", () => {
        if (audioRef.current) {
          audioRef.current.pause()
        }
      })

      // Previous Track Handler
      navigator.mediaSession.setActionHandler(
        "previoustrack",
        canGoPrevious() ? playPreviousSurah : null,
      )

      // Next Track Handler
      navigator.mediaSession.setActionHandler("nexttrack", canGoNext() ? playNextSurah : null)

      // Update playback state
      navigator.mediaSession.playbackState = isPlaying ? "playing" : "paused"
    }

    return () => {
      if ("mediaSession" in navigator) {
        navigator.mediaSession.metadata = null
        navigator.mediaSession.setActionHandler("play", null)
        navigator.mediaSession.setActionHandler("pause", null)
        navigator.mediaSession.setActionHandler("previoustrack", null)
        navigator.mediaSession.setActionHandler("nexttrack", null)
      }
    }
  }, [selectedSurah, selectedReciter, audioUrl, selectedMoshaf, isPlaying, timerEndTime, activeRadioId === VERSE_PLAYER_ID])

  // Retain bounded retry on a stall without restarting a different or paused track.
  React.useEffect(() => {
    const el = browserRef.current
    if (!el || !isPlaying) return
    let retry = 0
    let timeout: ReturnType<typeof setTimeout>
    function stalled() {
      if (!el || retry >= 3) return
      clearTimeout(timeout)
      const at = el.currentTime
      timeout = setTimeout(() => {
        if (!el.paused && el.currentTime === at) {
          el.load()
          el.currentTime = at
          void el.play().catch(() => setError(true))
        }
      }, 1000 * ++retry)
    }
    el.addEventListener("stalled", stalled)
    return () => {
      clearTimeout(timeout)
      el.removeEventListener("stalled", stalled)
    }
  }, [audioUrl, isPlaying, browserRef])
  React.useEffect(() => {
    onTrack(!!audioUrl)
  }, [audioUrl, onTrack])

  const play = (
    <button
      className={s.play}
      onClick={togglePlayPause}
      aria-label={isPlaying ? t("إيقاف مؤقت") : t("استئناف التلاوة")}
    >
      {isPlaying ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
    </button>
  )
  const controls = (
    <div className={s.controls} dir="ltr">
      <button
        disabled={!canGoPrevious()}
        onClick={playPreviousSurah}
        aria-label={lesson ? t("الدرس السابق") : t("السورة السابقة")}
      >
        <SkipBack />
      </button>
      <button disabled={!duration} onClick={() => seek(currentTime - 10)} aria-label={t("رجوع عشر ثوان")}>
        <RotateCcw />
        <i>10</i>
      </button>
      {play}
      <button disabled={!duration} onClick={() => seek(currentTime + 10)} aria-label={t("تقديم عشر ثوان")}>
        <RotateCw />
        <i>10</i>
      </button>
      <button
        disabled={!canGoNext()}
        onClick={playNextSurah}
        aria-label={lesson ? t("الدرس التالي") : t("السورة التالية")}
      >
        <SkipForward />
      </button>
    </div>
  )
  const progress = (
    <div className={s.progress}>
      <div>
        <bdi>{formatTime(currentTime)}</bdi>
        <bdi>{formatTime(duration)}</bdi>
      </div>
      <input
        type="range"
        aria-label={t("موضع التلاوة")}
        dir="rtl"
        min={0}
        max={duration || 1}
        step={0.1}
        disabled={!duration}
        value={Math.min(currentTime, duration)}
        onChange={(e) => seek(Number(e.target.value))}
      />
    </div>
  )
  const heart = (r: Reciter) => (
    <button
      className={s.heart}
      aria-label={"تفضيل " + r.name}
      aria-pressed={favoriteReciters.includes(r.id)}
      onClick={(e) => toggleFavoriteReciter(r.id, e)}
    >
      <Heart />
    </button>
  )
  const search = reader ? query : searchQuery
  const update = reader ? setQuery : setSearchQuery
  const numbers = normalizeArabic(query)
    .replace(/[٠-٩]/g, (n) => String(n.charCodeAt(0) - 1632))
    .replace(/^سوره\s*/, "")
  const ids = edition
    ? getSurahList(edition).filter(
        (id) =>
          surahNames[id] &&
          (!numbers || normalizeArabic(surahNames[id]).includes(numbers) || String(id) === numbers),
      )
    : []
  // Keep the story list stable while the playback clock ticks.
  const storyPage = React.useMemo(
    () =>
      library?.({
        url: audioUrl,
        playing: isPlaying,
        likes,
        favorite,
        select: (list, index) => {
          const course =
            list === "sahaba"
              ? sahabaCourse
              : courses.findIndex((c) => c.id === (list === "prophets" ? 14001 : 2805375))
          if (course < 0 && list !== "sahaba") return
          showLessons(list !== "sahaba")
          selectLesson({ course, index })
        },
      }),
    [library, audioUrl, isPlaying, likes, error, native],
  )
  return (
    <>
      <section
        hidden={!visible || (!!library && !audioUrl)}
        dir="rtl"
        className={s.page}
        style={library ? { paddingBottom: 0 } : undefined}
        aria-label={library ? t("مشغّل المكتبة") : t("التلاوات")}
      >
        {resolving && <p role="status">{t("جارٍ تجهيز التلاوة…")}</p>}
        {visible && !library && (
          <div className={s.tabs}>
            <button aria-pressed={!lessons} onClick={() => showLessons(false)}>
              <Headphones size={18} />
              {t("القرآن الكريم")}
            </button>
            <button aria-pressed={lessons} onClick={() => { if (!lessons) setLessonStart(undefined); showLessons(true) }}>
              <BookOpen size={18} />
              {t("الدروس")}
            </button>
          </div>
        )}
        {audioUrl && (
          <>
            {!native && (
              <audio
                ref={browserRef}
                autoPlay
                src={audioUrl}
                onPlaying={() => {
                  setActiveRadio(-2, true)
                  setIsPlaying(true)
                  setError(false)
                }}
                onPause={() => setIsPlaying(false)}
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                onDurationChange={(e) =>
                  setDuration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)
                }
                onEnded={() => {
                  setIsPlaying(false)
                  playNextSurah()
                }}
                onError={() => {
                  setIsPlaying(false)
                  setError(true)
                }}
              />
            )}
            <div ref={anchor} className={s.player} hidden={mini}>
              <div className={s.row}>
                <span className={s.symbol} data-active={isPlaying}>
                  <AudioLines />
                </span>
                <div className={s.copy}>
                  <h2>{title}</h2>
                  <p>
                    {artist} · {series?.name || selectedMoshaf?.name.replace(" - مرتل", "")}
                  </p>
                </div>
                <button onClick={() => setMini(true)} aria-label={t("تصغير المشغّل")}>
                  <ChevronDown />
                </button>
                <button
                  className={s.close}
                  onClick={close}
                  aria-label={library ? t("إغلاق المشغّل") : t("إغلاق التلاوة")}
                >
                  <X />
                </button>
              </div>
              {error && <p role="status">{t("تعذّر تحميل الصوت. اضغط تشغيل للمحاولة مجددًا.")}</p>}
              {progress}
              {controls}
              <div className={s.tools}>
                <button
                  aria-expanded={showTimerDropdown}
                  onClick={() => setShowTimerDropdown(!showTimerDropdown)}
                >
                  <Timer />
                  {remaining ? <bdi>{formatTime(remaining)}</bdi> : t("مؤقّت النوم")}
                </button>
                {companion && (
                  <button
                    className={s.heart}
                    aria-label={t("تفضيل التسجيل")}
                    aria-pressed={likes.includes(companion.id)}
                    onClick={() => favorite(companion.id)}
                  >
                    <Heart />
                  </button>
                )}
                {selectedSurah && (
                  <button
                    className={s.heart}
                    aria-label={t("تفضيل السورة")}
                    aria-pressed={favoriteSurahs.includes(selectedSurah)}
                    onClick={(e) => toggleFavoriteSurah(selectedSurah, e)}
                  >
                    <Heart />
                  </button>
                )}
              </div>
              {showTimerDropdown && (
                <form
                  className={s.timer}
                  onSubmit={(e) => {
                    e.preventDefault()
                    setTimer(Number(new FormData(e.currentTarget).get("minutes")))
                  }}
                >
                  <b>{t("إيقاف الصوت بعد")}</b>
                  <div>
                    {[15, 30, 60].map((n) => (
                      <button type="button" key={n} onClick={() => setTimer(n)}>
                        {n} {t("دقيقة")}
                      </button>
                    ))}
                  </div>
                  <div>
                    <input
                      name="minutes"
                      type="number"
                      min="1"
                      max="1440"
                      required
                      inputMode="numeric"
                      aria-label={t("عدد الدقائق")}
                      placeholder={t("عدد الدقائق")}
                    />
                    <button>{t("تأكيد")}</button>
                    {remaining > 0 && (
                      <button type="button" onClick={() => setTimer(0)}>
                        {t("إلغاء المؤقّت")}
                      </button>
                    )}
                  </div>
                </form>
              )}
            </div>
            {!mini && selectedReciter?.creditUrl && (
              <div className={s.playerSource}><Credit reader={selectedReciter} /></div>
            )}
            <RecitationDock
              anchor={anchor}
              mini={mini || !visible}
              minimize={(v) => {
                setMini(v)
                if (!visible && !v) onOpen(companion ? "sahaba" : "audio")
              }}
              title={title}
              artist={artist}
              sourceLink={selectedReciter?.creditUrl && <Credit reader={selectedReciter} />}
              time={remaining ? formatTime(remaining) : ""}
              close={close}
              play={play}
              controls={controls}
            />
          </>
        )}
        {visible && !library && lessons && (
          <AudioLessons
            key={lessonStart?.revision}
            initialCourseId={lessonStart?.id}
            active={companion ? null : lesson}
            playing={isPlaying}
            onSelect={selectLesson}
            back={onBack}
          />
        )}
        {visible && !library && !lessons && (
          <>
            {reader && edition ? (
              <div className={s.profile}>
                <div className={s.titleRow}>
                  <button aria-label={t("رجوع للقرّاء")} onClick={()=>browse(null)}><ArrowRight/></button>
                  <div className={s.copy}>
                    <h2>{reader.name}</h2>
                    <p>{[countryOf(reader),edition.surah_total===114 ? t("مصحف كامل") : t("سور متفرقة")].filter(Boolean).join(" · ")}</p>
                  </div>
                  {heart(reader)}
                </div>
                <label className={s.edition}>
                  <span>{t("الرواية")}</span>
                  <select aria-label={t("الرواية والمصحف")} value={edition.id}
                    disabled={reader.moshaf.length===1}
                    onChange={(e) => {
                      cancelTrack()
                      setEdition(reader.moshaf.find(m=>m.id===Number(e.target.value))!)
                      setQuery("")
                    }}>
                    {reader.moshaf.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                  {reader.moshaf.length>1 && <ChevronDown size={19}/>}
                </label>
                <Credit reader={reader}/>
              </div>
            ) : (
              <div className={s.titleRow}>
                <button aria-label={t("رجوع للمكتبة")} onClick={onBack}><ArrowRight/></button>
                <h2>{t("التلاوات")}</h2>
                <span className={s.wave}><AudioLines size={30}/></span>
              </div>
            )}
            {!reader && pickSurah && <div className={s.sectionTitle}>
              <h2>اختر قارئًا لسورة {surahNames[pickSurah]}</h2>
              <button onClick={() => setPickSurah(undefined)}>{t("إغلاق")}</button>
            </div>}
            <div className={s.find}>
              <label className={s.search}>
                <Search />
                <input type="search" placeholder={reader ? t("ابحث باسم السورة أو رقمها") : byNarration ? t("ابحث باسم الرواية") : t("ابحث باسم القارئ أو الرواية")}
                  value={search} onChange={e=>update(e.target.value)}/>
              </label>
              {!reader && <button aria-label={t("تصفية القرّاء")} aria-haspopup="dialog" onClick={()=>setOptions(true)}><SlidersHorizontal/></button>}
            </div>
            {reader ? <div className={s.sectionTitle}><h2>{t("السور")}</h2><span>{ids.length.toLocaleString("ar-EG")} {t("سورة")}</span></div> :
              <>
                <div className={s.sections}>
                  {([["readers","القرّاء"],["narrations","الروايات"],["favorites","المفضلة"]] as const).map(([id,label])=>
                    <button key={id} aria-pressed={panel===id} onClick={()=>{
                      if(byNarration !== (id==="narrations"))setSearchQuery("")
                      setPanel(id)
                    }}>{t(label)}</button>)}
                </div>
                {!byNarration && <div className={s.summary}>
                  <span>{loading ? t("جارٍ تحميل القرّاء…") : filteredReciters.length.toLocaleString(language)+" "+t("قارئ")}</span>
                  {activeFilters && <button onClick={()=>setFilters(defaults)} aria-label={t("مسح التصفية")}>
                    {[filters.narration,filters.coverage==="full"?t("مصحف كامل"):filters.coverage==="partial"?t("سور متفرقة"):"",filters.style].filter(Boolean).join(" · ")}<X size={15}/>
                  </button>}
                </div>}
                {options && <RecitationOptions value={filters} names={names} close={()=>setOptions(false)} apply={applyFilters}/>}
              </>
            }
            {!reader && partial && (
              <button onClick={() => setRetry(retry + 1)}>
                {t("تعذّر تحميل بعض القرّاء · إعادة المحاولة")}
              </button>
            )}
            {!loading && !(reader ? ids.length : byNarration ? matchingNames.length : filteredReciters.length) && <p>{t("لا توجد نتائج مطابقة")}</p>}
            <div className={s.list} data-directory={!reader} aria-busy={!reader && deferredSearch !== searchQuery}>
              {reader && edition
                ? ids.map((id) => {
                    const current =
                      selectedSurah === id &&
                      selectedMoshaf?.id === edition.id &&
                      reader.id === selectedReciter?.id
                    const meta = SURAH_INDEX[id - 1]
                    return (
                      <article key={id} data-current={current}>
                        <button
                          className={s.item}
                          aria-label={t("سورة") + " " + surahNames[id]}
                          onClick={() =>
                            current ? togglePlayPause() : handleSurahSelect(id, edition, reader)
                          }
                        >
                          <span className={s.medallion}>{id.toLocaleString("ar-EG")}</span>
                          <div className={s.copy}>
                            <h3>{t("سورة")} {surahNames[id]}</h3>
                            <p>{meta.revelation} · {meta.versesCount.toLocaleString("ar-EG")} آية</p>
                          </div>
                          {favoriteSurahs.includes(id) && (
                            <Heart className={s.liked} fill="currentColor" size={16} />
                          )}
                          {current && isPlaying && <AudioLines className={s.playing}/>}
                          <span className={s.icon}>
                            {current && isPlaying ? (
                              <Pause fill="currentColor" />
                            ) : (
                              <Play fill="currentColor" />
                            )}
                          </span>
                        </button>
                        {current && progress}
                      </article>
                    )
                  })
                : byNarration ? matchingNames.map(([name,count])=>(
                  <article key={name}>
                    <button className={s.item} onClick={()=>applyFilters({...defaults,narration:name})}>
                      <span className={s.symbol}><Headphones size={20}/></span>
                      <div className={s.copy}><h3>{name}</h3><p>{count} {t("قارئ")}</p></div>
                      <ChevronLeft size={17}/>
                    </button>
                  </article>
                )) : filteredReciters.slice(0, limit).map((r) => {
                    const fav = favoriteReciters.includes(r.id)
                    return (
                      <article key={r.id} data-fav={fav}>
                        <button className={s.item} onClick={() => browse(r, pickSurah)}>
                          <span className={s.symbol}>{r.name.trim()[0]}</span>
                          <div className={s.copy}>
                            <h3>{r.name}</h3>
                            <p>{opening === r.id ? t("جارٍ تحميل السور…") : readerCaption(r, filters, deferredSearch, language)}</p>
                          </div>
                          <ChevronLeft size={16} />
                        </button>
                        <div className={s.readerActions}>{heart(r)}<Credit reader={r} /></div>
                      </article>
                    )
                  })}
            </div>
            {!reader && !byNarration && limit < filteredReciters.length && (
              <button className={s.moreReaders} onClick={() => setLimit(old => old + 60)}>
                {t("عرض المزيد من القرّاء")}
              </button>
            )}
          </>
        )}
      </section>
      <FloatingToast message={message} isVisible={!!message} onClose={() => setMessage("")} />
      {storyPage}
    </>
  )
}
