"use client"

import * as React from "react"
import { ArrowRight, ExternalLink, Radio, RadioTower, Settings2, RefreshCw, Loader2, WifiOff } from "lucide-react"
import { useRadioContext } from "@/contexts/radio-context"

// MP3Quran live-tv channels 3 and 4. The master playlists follow each new broadcast.
const LIVE_STREAMS = [
  { id: "quran", city: "مكة المكرمة", title: "المسجد الحرام", source: "قناة القرآن الكريم", channelId: 3 },
  { id: "sunnah", city: "المدينة المنورة", title: "المسجد النبوي", source: "قناة السنة النبوية", channelId: 4 },
] as const

const LIVE_AUDIO_ID = -1

type Stream = typeof LIVE_STREAMS[number]
const QUALITIES = [
  { value: "720", label: "720p" },
  { value: "384", label: "384p" },
  { value: "256", label: "256p" },
  { value: "auto", label: "تلقائي • \u2066256–384p\u2069" },
] as const
type Quality = typeof QUALITIES[number]["value"]

function streamUrl(stream: Stream, quality: Quality) {
  if (quality === "720") return `https://win.holol.com/live/${stream.id}/playlist.m3u8`
  const channel = `saudi_${stream.id}`
  const root = `https://cdn-globecast.akamaized.net/live/eds/${channel}/hls_roku/`
  // Use the same rendition on native HLS and hls.js. Only Globecast's master is adaptive.
  if (quality === "auto") return root + "index.m3u8"
  const rendition = quality === "256" ? "249984=1" : "600000=2"
  return `${root}${channel}-avc1_${rendition}-mp4a_145600_ara=3.m3u8`
}

function LiveFrame({ stream, quality }: { stream: Stream; quality: Quality }) {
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
      setState(previous => previous === "playing" && !el.paused ? previous : "ready")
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
      hls = new Hls({ liveDurationInfinity: true, backBufferLength: 15, liveSyncDurationCount: 2, liveMaxLatencyDurationCount: 4 })
      hls.on(Hls.Events.ERROR, (_, data) => { if (data.fatal) fail() })
      hls.on(Hls.Events.LEVEL_LOADED, (_, data) => { if (!data.details.live) fail() })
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
      <video ref={video} controls muted autoPlay playsInline aria-label={stream.title}
        className={quality === "720" ? "size-full object-contain" : "size-full object-fill"} onVolumeChange={syncAudio} />
      {state === "playing" && (
        <span className="pointer-events-none absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/70 px-2.5 py-1 text-xs font-bold">
          <span className="size-2 rounded-full bg-red-500" />مباشر
        </span>
      )}
      {state === "loading" && (
        <div role="status" className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 bg-slate-950/80 text-sm">
          <Loader2 className="size-5 animate-spin" aria-hidden="true" /> جارٍ الاتصال بالقناة…
        </div>
      )}
      {state === "failed" && (
        <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950 px-4 text-center">
          <WifiOff className="size-6 text-slate-300" aria-hidden="true" />
          <strong>تعذّر تشغيل البث</strong>
          <p className="text-sm text-slate-300">جرّب جودة أخرى أو افتح المصدر.</p>
        </div>
      )}
    </div>
  )
}

export function LivePlayer({ onBack }: { onBack?: () => void }) {
  const [activeId, setActiveId] = React.useState<string>(LIVE_STREAMS[0].id)
  const [quality, setQuality] = React.useState<Quality>("720")
  const [revision, setRevision] = React.useState(0)
  const active = LIVE_STREAMS.find((s) => s.id === activeId) ?? LIVE_STREAMS[0]

  const selectStream = (id: string) => {
    if (id === active.id) return
    setActiveId(id)
    setRevision(0)
  }

  return (
    <section
      dir="rtl"
      aria-labelledby="live-player-heading"
      className="mx-auto w-full max-w-4xl space-y-4 py-2 text-[hsl(var(--foreground))] sm:px-4 sm:py-6"
    >
      <div className="space-y-3">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2 text-sm font-bold text-[hsl(var(--muted-foreground))] transition-colors hover:text-[hsl(var(--foreground))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--primary))]"
          >
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>العودة إلى المكتبة</span>
          </button>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] text-[hsl(var(--primary))]">
              <RadioTower className="h-5 w-5" aria-hidden="true" />
            </span>
            <h1 id="live-player-heading" className="text-xl font-extrabold sm:text-2xl">
              بث الحرمين
            </h1>
          </div>

          <div role="group" aria-label="اختيار المدينة" className="grid w-full grid-cols-2 gap-2 sm:w-auto sm:min-w-[260px]">
            {LIVE_STREAMS.map((stream) => {
              const selected = stream.id === active.id
              return (
                <button
                  key={stream.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => selectStream(stream.id)}
                  className={`min-h-[44px] min-w-0 rounded-xl border px-3 py-2 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--primary))] ${
                    selected
                      ? "border-[hsl(var(--primary))] bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))] shadow-sm"
                      : "border-[hsl(var(--border))] bg-[hsl(var(--card))] text-[hsl(var(--foreground))] hover:border-[hsl(var(--primary))]"
                  }`}
                >
                  {stream.city}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] shadow-sm">
        <div className="w-full bg-black">
          <LiveFrame key={`${active.id}-${quality}-${revision}`} stream={active} quality={quality} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.5)] px-3 py-2 sm:px-4">
          <label htmlFor="live-quality" className="flex items-center gap-1.5 text-sm font-bold">
            <Settings2 size={17} className="text-[hsl(var(--primary))]" aria-hidden="true" />
            جودة البث
          </label>
          <select
            id="live-quality"
            value={quality}
            onChange={event => setQuality(event.target.value as Quality)}
            className="h-11 max-w-full cursor-pointer rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] px-2 text-sm font-bold text-[hsl(var(--primary))] focus-visible:outline-[hsl(var(--primary))]"
          >
            {QUALITIES.map(option => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-3 border-t border-[hsl(var(--border))] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-2.5">
            <Radio className="mt-0.5 h-4 w-4 shrink-0 text-[hsl(var(--primary))]" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-base font-extrabold text-[hsl(var(--foreground))] sm:text-lg">{active.title}</p>
              <p className="text-sm text-[hsl(var(--muted-foreground))] sm:text-sm">{active.source}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
            <button
              type="button"
              onClick={() => setRevision((r) => r + 1)}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] px-2.5 py-2 text-xs font-medium text-[hsl(var(--foreground))] transition-colors hover:border-[hsl(var(--primary))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--primary))] sm:flex-initial sm:text-sm"
            >
              <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>تحديث البث</span>
            </button>
            <a
              href={`https://www.mp3quran.net/ar/live/${active.channelId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[hsl(var(--primary))] px-2.5 py-2 text-xs font-medium text-[hsl(var(--primary-foreground))] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--primary))] sm:flex-initial sm:text-sm"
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
