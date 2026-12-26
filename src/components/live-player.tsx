"use client"

import * as React from "react"
import {
  ArrowLeftRight,
  ArrowRight,
  ExternalLink,
  Loader2,
  Radio,
  RadioTower,
  RefreshCw,
  Settings2,
  WifiOff,
} from "lucide-react"
import { useRadioContext } from "@/contexts/radio-context"

// MP3Quran live-tv channels 3 and 4. The master playlists follow each new broadcast.
const LIVE_STREAMS = [
  { id: "quran", city: "مكة المكرمة", title: "المسجد الحرام", source: "قناة القرآن الكريم", channelId: 3 },
  { id: "sunnah", city: "المدينة المنورة", title: "المسجد النبوي", source: "قناة السنة النبوية", channelId: 4 },
] as const

const LIVE_AUDIO_ID = -1

type Stream = typeof LIVE_STREAMS[number]
const QUALITIES = [
  { value: "720", label: "720p • المصدر ١ (HD)" },
  { value: "384", label: "384p • المصدر ٢" },
  { value: "256", label: "256p • المصدر ٢ (توفير)" },
  { value: "auto", label: "تلقائي • \u2066256–384p\u2069 (المصدر ٢)" },
] as const
type Quality = typeof QUALITIES[number]["value"]

function isPrimarySource(quality: Quality) {
  return quality === "720"
}

function streamUrl(stream: Stream, quality: Quality) {
  if (quality === "720") return `https://win.holol.com/live/${stream.id}/playlist.m3u8`
  const channel = `saudi_${stream.id}`
  const root = `https://cdn-globecast.akamaized.net/live/eds/${channel}/hls_roku/`
  // Use the same rendition on native HLS and hls.js. Only Globecast's master is adaptive.
  if (quality === "auto") return root + "index.m3u8"
  const rendition = quality === "256" ? "249984=1" : "600000=2"
  return `${root}${channel}-avc1_${rendition}-mp4a_145600_ara=3.m3u8`
}

function LiveFrame({
  stream,
  quality,
  onSwitchSource,
}: {
  stream: Stream
  quality: Quality
  onSwitchSource: () => void
}) {
  const video = React.useRef<HTMLVideoElement>(null)
  const [state, setState] = React.useState<"loading" | "ready" | "playing" | "failed">("loading")
  const { activeRadioId, activeIsPlaying, setActiveRadio } = useRadioContext()
  const ownsAudio = React.useRef(false)

  const syncAudio = React.useCallback(() => {
    const el = video.current
    if (el && !el.muted && el.volume > 0 && !el.paused) {
      ownsAudio.current = true
      setActiveRadio(LIVE_AUDIO_ID, true)
    } else if (ownsAudio.current) {
      ownsAudio.current = false
      setActiveRadio(null, false)
    }
  }, [setActiveRadio])

  React.useEffect(() => {
    if (activeIsPlaying && activeRadioId !== LIVE_AUDIO_ID && video.current) {
      ownsAudio.current = false
      video.current.muted = true
    }
  }, [activeRadioId, activeIsPlaying])

  React.useEffect(() => {
    const el = video.current!
    const url = streamUrl(stream, quality)
    let closed = false
    let hls: import("hls.js").default | undefined
    let timer: number
    const stop = () => {
      if (closed) return
      closed = true
      window.clearTimeout(timer)
      el.removeEventListener("error", fail)
      el.removeEventListener("ended", fail)
      el.removeEventListener("waiting", waiting)
      el.removeEventListener("canplay", ready)
      el.removeEventListener("playing", playing)
      el.removeEventListener("pause", paused)
      hls?.destroy()
      el.pause()
      el.removeAttribute("src")
      el.load()
      if (ownsAudio.current) {
        ownsAudio.current = false
        setActiveRadio(null, false)
      }
    }
    function fail() {
      if (closed) return
      stop()
      setState("failed")
    }
    function waiting() {
      window.clearTimeout(timer)
      timer = window.setTimeout(fail, 30000)
      setState("loading")
    }
    function ready() {
      // Native HLS reports an indefinite duration for an ongoing broadcast.
      if (!hls && Number.isFinite(el.duration)) return fail()
      window.clearTimeout(timer)
      setState((previous) => (previous === "playing" && !el.paused ? previous : "ready"))
    }
    function playing() {
      ready()
      if (closed) return
      setState("playing")
      syncAudio()
    }
    function paused() {
      if (el.readyState >= 2) ready()
      else if (el.readyState > 0) waiting()
      syncAudio()
    }
    el.addEventListener("error", fail)
    el.addEventListener("ended", fail)
    el.addEventListener("waiting", waiting)
    el.addEventListener("canplay", ready)
    el.addEventListener("playing", playing)
    el.addEventListener("pause", paused)
    waiting()

    async function connect() {
      if (!window.MediaSource && el.canPlayType("application/vnd.apple.mpegurl")) {
        el.src = url
        return
      }
      const { default: Hls } = await import("hls.js")
      if (closed) return
      if (!Hls.isSupported()) {
        if (el.canPlayType("application/vnd.apple.mpegurl")) el.src = url
        else fail()
        return
      }
      hls = new Hls({
        liveDurationInfinity: true,
        backBufferLength: 15,
        liveSyncDurationCount: 2,
        liveMaxLatencyDurationCount: 4,
      })
      hls.on(Hls.Events.ERROR, (_, data) => {
        if (data.fatal) fail()
      })
      hls.on(Hls.Events.LEVEL_LOADED, (_, data) => {
        if (!data.details.live) fail()
      })
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        if (!closed) void el.play().catch(() => { /* Native controls remain available. */ })
      })
      hls.attachMedia(el)
      hls.loadSource(url)
    }
    void connect().catch(fail)
    return stop
  }, [stream, quality, setActiveRadio, syncAudio])

  return (
    <div className="relative aspect-video w-full bg-slate-950 text-white">
      <video
        ref={video}
        controls
        muted
        autoPlay
        playsInline
        aria-label={stream.title}
        className={quality === "720" ? "size-full object-contain" : "size-full object-fill"}
        onVolumeChange={syncAudio}
      />
      {state === "playing" && (
        <span className="pointer-events-none absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/70 px-3 py-1 text-xs font-extrabold backdrop-blur-sm">
          <span className="size-2 animate-pulse rounded-full bg-red-500" />
          مباشر
        </span>
      )}
      {state === "loading" && (
        <div role="status" className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 bg-slate-950/80 text-sm font-semibold">
          <Loader2 className="size-5 animate-spin" aria-hidden="true" /> جارٍ الاتصال بالقناة…
        </div>
      )}
      {state === "failed" && (
        <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950/95 px-4 text-center">
          <WifiOff className="size-7 text-slate-300" aria-hidden="true" />
          <div className="space-y-1">
            <strong className="block text-base">تعذّر تشغيل البث</strong>
            <p className="m-0 text-xs text-slate-300 sm:text-sm">جرّب التبديل إلى المصدر البديل أو فتح المصدر الرسمي.</p>
          </div>
          <button
            type="button"
            onClick={onSwitchSource}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-extrabold text-slate-900 shadow-md transition hover:bg-slate-100 active:scale-95 sm:text-sm"
          >
            <ArrowLeftRight className="size-4" aria-hidden="true" />
            <span>{isPrimarySource(quality) ? "التبديل إلى المصدر البديل" : "التبديل إلى المصدر الأول (720p)"}</span>
          </button>
        </div>
      )}
    </div>
  )
}

export function LivePlayer({ onBack }: { onBack?: () => void }) {
  const [activeId, setActiveId] = React.useState<string>(LIVE_STREAMS[0].id)
  const [quality, setQuality] = React.useState<Quality>("720")
  const [lastBackupQuality, setLastBackupQuality] = React.useState<Exclude<Quality, "720">>("auto")
  const [revision, setRevision] = React.useState(0)
  const active = LIVE_STREAMS.find((s) => s.id === activeId) ?? LIVE_STREAMS[0]
  const primaryActive = isPrimarySource(quality)

  const selectStream = (id: string) => {
    if (id === active.id) return
    setActiveId(id)
    setRevision(0)
  }

  const handleQualityChange = (next: Quality) => {
    if (next !== "720") setLastBackupQuality(next)
    setQuality(next)
  }

  const handleSwitchSource = () => {
    setQuality(primaryActive ? lastBackupQuality : "720")
  }

  return (
    <section
      dir="rtl"
      aria-labelledby="live-player-heading"
      className="mx-auto w-full max-w-4xl space-y-4 py-2 pb-24 text-[hsl(var(--foreground))] sm:px-4 sm:py-5 lg:pb-8"
    >
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[hsl(var(--border))] bg-[hsl(var(--card))] px-3.5 text-sm font-bold text-[hsl(var(--muted-foreground))] shadow-sm transition hover:border-[hsl(var(--primary))] hover:text-[hsl(var(--foreground))]"
        >
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>العودة إلى المكتبة</span>
        </button>
      )}

      {/* Premium Header & City Switcher */}
      <div className="relative overflow-hidden rounded-3xl border border-[hsl(var(--primary)/0.22)] bg-gradient-to-l from-[var(--action)] via-[var(--action)] to-[var(--ink)] p-4 text-white shadow-lg dark:border-[hsl(var(--primary)/0.28)] dark:from-[#2b2313] dark:via-[#1f1a0f] dark:to-[#14110a] dark:text-[#f8ebd0] sm:p-5">
        <div className="relative flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl border border-white/25 bg-white/15 backdrop-blur-sm">
              <RadioTower className="size-6" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 id="live-player-heading" className="m-0 text-xl font-extrabold sm:text-2xl">
                بث الحرمين المباشر
              </h1>
              <p className="m-0 mt-0.5 text-xs font-semibold opacity-85 sm:text-sm">
                {active.title} • {active.source}
              </p>
            </div>
          </div>

          <div
            role="group"
            aria-label="اختيار المدينة"
            className="grid w-full grid-cols-2 gap-1.5 rounded-2xl border border-white/20 bg-black/15 p-1 backdrop-blur-sm sm:w-auto sm:min-w-[270px]"
          >
            {LIVE_STREAMS.map((stream) => {
              const selected = stream.id === active.id
              return (
                <button
                  key={stream.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => selectStream(stream.id)}
                  className={`min-h-[42px] min-w-0 rounded-xl px-3 py-2 text-sm font-extrabold transition active:scale-95 ${
                    selected
                      ? "bg-white text-[var(--ink)] shadow-sm dark:bg-[#dcc18a] dark:text-[#1c1608]"
                      : "text-white/90 hover:bg-white/10"
                  }`}
                >
                  {stream.city}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Video Player & Controls Card */}
      <div className="overflow-hidden rounded-3xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] shadow-md">
        <div className="w-full bg-black">
          <LiveFrame
            key={`${active.id}-${quality}-${revision}`}
            stream={active}
            quality={quality}
            onSwitchSource={handleSwitchSource}
          />
        </div>

        {/* Stream Source Switcher + Quality Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[hsl(var(--border))] bg-[var(--tint)]/45 px-4 py-3 dark:bg-[hsl(var(--primary)/0.08)]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[hsl(var(--primary)/0.3)] bg-[hsl(var(--card))] px-3 py-1 text-xs font-extrabold text-[hsl(var(--primary))]">
              <Radio className="size-3.5" aria-hidden="true" />
              <span>{primaryActive ? "المصدر ١ (720p HD)" : "المصدر ٢ (بديل موفّر)"}</span>
            </span>

            <button
              type="button"
              onClick={handleSwitchSource}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[var(--action)] px-3.5 py-1.5 text-xs font-extrabold text-white shadow-sm transition hover:opacity-95 active:scale-95 dark:bg-[hsl(var(--primary))] dark:text-[#1c1608]"
            >
              <ArrowLeftRight className="size-3.5 shrink-0" aria-hidden="true" />
              <span>تغيير البث</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="live-quality" className="flex items-center gap-1.5 text-xs font-extrabold text-[hsl(var(--foreground))] sm:text-sm">
              <Settings2 size={16} className="text-[hsl(var(--primary))]" aria-hidden="true" />
              <span>جودة البث</span>
            </label>
            <select
              id="live-quality"
              value={quality}
              onChange={(event) => handleQualityChange(event.target.value as Quality)}
              className="h-10 max-w-full cursor-pointer rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] px-2.5 text-xs font-bold text-[hsl(var(--primary))] focus-visible:outline-[hsl(var(--primary))] sm:text-sm"
            >
              {QUALITIES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Footer Meta & Actions */}
        <div className="flex flex-col gap-3 border-t border-[hsl(var(--border))] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-2.5">
            <Radio className="mt-0.5 h-4 w-4 shrink-0 text-[hsl(var(--primary))]" aria-hidden="true" />
            <div className="min-w-0">
              <p className="m-0 text-base font-extrabold text-[hsl(var(--foreground))] sm:text-lg">{active.title}</p>
              <p className="m-0 text-xs text-[hsl(var(--muted-foreground))] sm:text-sm">
                {active.source} • في حال تقطّع البث اضغط «تغيير البث» للتبديل فوراً
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
            <button
              type="button"
              onClick={() => setRevision((r) => r + 1)}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3.5 py-2 text-xs font-bold text-[hsl(var(--foreground))] transition hover:border-[hsl(var(--primary))] hover:bg-[var(--tint)] active:scale-95 sm:flex-initial sm:text-sm"
            >
              <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>تحديث البث</span>
            </button>
            <a
              href={`https://www.mp3quran.net/ar/live/${active.channelId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-2xl bg-[var(--action)] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:opacity-95 active:scale-95 dark:bg-[hsl(var(--primary))] dark:text-[#1c1608] sm:flex-initial sm:text-sm"
            >
              <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>فتح المصدر</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
