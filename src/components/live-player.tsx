"use client"

import * as React from "react"
import {
  ArrowLeftRight,
  ArrowRight,
  ExternalLink,
  Loader2,
  Radio,
  MapPin,
  Play,
  RefreshCw,
  Settings2,
  WifiOff,
} from "lucide-react"
import { useLanguage } from "@/components/language-provider"
import { useRadioContext } from "@/contexts/radio-context"

// MP3Quran live-tv channels 3 and 4.
const LIVE_STREAMS = [
  { id: "quran", english: "Quran TV", location: "Makkah", mosque: "Al-Masjid al-Haram", city: "مكة المكرمة", title: "المسجد الحرام", source: "قناة القرآن الكريم", channelId: 3 },
  { id: "sunnah", english: "Sunnah TV", location: "Madinah", mosque: "The Prophet’s Mosque", city: "المدينة المنورة", title: "المسجد النبوي", source: "قناة السنة النبوية", channelId: 4 },
] as const

const LIVE_AUDIO_ID = -1

type Stream = typeof LIVE_STREAMS[number]
type Playback = "loading" | "ready" | "playing" | "paused" | "failed"
const QUALITIES = [
  { value: "720", label: "720p HD", en: "720p HD" },
  { value: "auto", label: "تلقائي", en: "Auto" },
  { value: "384", label: "384p", en: "384p" },
  { value: "256", label: "256p", en: "256p" },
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
  state,
  setState,
  onSwitchSource,
}: {
  stream: Stream
  quality: Quality
  state: Playback
  setState: React.Dispatch<React.SetStateAction<Playback>>
  onSwitchSource: () => void
}) {
  const video = React.useRef<HTMLVideoElement>(null)
  const en = useLanguage().language === "en"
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
      setState(previous => previous === "paused" || (previous === "playing" && !el.paused) ? previous : "ready")
    }
    function playing() {
      ready()
      if (closed) return
      setState("playing")
      syncAudio()
    }
    function paused() {
      window.clearTimeout(timer)
      setState("paused")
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
  }, [stream, quality, setActiveRadio, syncAudio, setState])

  return (
    <div className="relative aspect-video w-full bg-slate-950 text-white">
      <video
        ref={video}
        controls
        muted
        autoPlay
        playsInline
        aria-label={en ? stream.mosque : stream.title}
        className={quality === "720" ? "size-full object-contain" : "size-full object-fill"}
        onVolumeChange={syncAudio}
      />
      {state !== "failed" && (
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 bg-gradient-to-b from-black/85 to-transparent px-3 pb-6 pt-3 sm:p-5 sm:pb-12">
          <div className="text-start text-xs leading-relaxed text-white/90 sm:text-sm">
            <strong className="block text-sm text-white sm:text-lg">{en ? stream.english : stream.source}</strong>
            {en ? stream.mosque : stream.title}
          </div>
          {state === "playing" && <span className="inline-flex items-center gap-1.5 rounded-full bg-black/50 px-2.5 py-1 text-xs font-bold">
            <span className="size-2 rounded-full bg-rose-500" />{en ? "LIVE" : "مباشر"}
          </span>}
        </div>
      )}
      {state === "loading" && (
        <div role="status" className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 bg-slate-950/45 text-sm font-semibold">
          <Loader2 className="size-5 animate-spin" aria-hidden="true" /> {en ? "Connecting…" : "جارٍ الاتصال بالقناة…"}
        </div>
      )}
      {state === "failed" && (
        <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950/95 px-4 text-center">
          <WifiOff className="size-7 text-slate-300" aria-hidden="true" />
          <div className="space-y-1">
            <strong className="block text-base">{en ? "Stream unavailable" : "تعذّر تشغيل البث"}</strong>
            <p className="m-0 text-xs text-slate-300 sm:text-sm">{en ? "Switch servers or open the source below." : "جرّب خادمًا آخر أو افتح المصدر أدناه."}</p>
          </div>
          <button
            type="button"
            onClick={onSwitchSource}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-extrabold text-slate-900 shadow-md transition hover:bg-slate-100 active:scale-95 sm:text-sm"
          >
            <ArrowLeftRight className="size-4" aria-hidden="true" />
            <span>{isPrimarySource(quality) ? (en ? "Try backup" : "جرّب الخادم الاحتياطي") : (en ? "Try primary" : "جرّب الخادم الأساسي")}</span>
          </button>
        </div>
      )}
    </div>
  )
}

export function LivePlayer({ onBack }: { onBack?: () => void }) {
  const { language, dir } = useLanguage()
  const en = language === "en"
  const [state, setState] = React.useState<Playback>("loading")
  const [activeId, setActiveId] = React.useState<string>(LIVE_STREAMS[0].id)
  const [quality, setQuality] = React.useState<Quality>("720")
  const [lastBackupQuality, setLastBackupQuality] = React.useState<Exclude<Quality, "720">>("auto")
  const [revision, setRevision] = React.useState(0)
  const active = LIVE_STREAMS.find((s) => s.id === activeId) ?? LIVE_STREAMS[0]
  const primaryActive = isPrimarySource(quality)

  const selectStream = (id: string) => {
    if (id === active.id) return
    setState("loading")
    setActiveId(id)
    setRevision(0)
  }

  const handleQualityChange = (next: Quality) => {
    if (next === quality) return
    setState("loading")
    if (next !== "720") setLastBackupQuality(next)
    setQuality(next)
  }

  const handleSwitchSource = () => {
    handleQualityChange(primaryActive ? lastBackupQuality : "720")
  }

  const status = {
    loading: en ? "Connecting" : "جارٍ الاتصال",
    ready: en ? "Ready" : "جاهز للتشغيل",
    playing: en ? "Now playing" : "يُعرض الآن",
    paused: en ? "Paused" : "متوقف مؤقتًا",
    failed: en ? "Disconnected" : "تعذّر الاتصال",
  }[state]
  const server = primaryActive ? (en ? "Primary server" : "الخادم الأساسي") : (en ? "Backup server" : "الخادم الاحتياطي")
  const action = "flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-[var(--tint)] px-2 text-sm font-bold hover:brightness-95"

  return (
    <section dir={dir} aria-labelledby="live-player-heading" className="mx-auto w-full max-w-3xl space-y-4 pb-24 text-foreground">
      {onBack && <button className={action} onClick={onBack}>
        <ArrowRight size={18} className="ltr:rotate-180" />{en ? "Back to library" : "العودة إلى المكتبة"}
      </button>}
      <div className="overflow-hidden rounded-3xl border bg-card shadow-sm">
        <LiveFrame key={active.id + quality + revision} stream={active} quality={quality}
          state={state} setState={setState} onSwitchSource={handleSwitchSource} />
        <div className="flex flex-wrap items-center gap-1.5 p-2 sm:gap-3 sm:p-3">
          <button type="button" className={action + " flex-1 leading-tight"} aria-label={en ? "Switch stream" : "تغيير البث"}
            title={en ? "Switch stream" : "تغيير البث"} aria-describedby="current-server" onClick={handleSwitchSource}>
            <ArrowLeftRight size={16} aria-hidden />
            <span id="current-server">{server}</span>
          </button>
          <label className={action + " relative"}>
            <Settings2 size={16} aria-hidden />
            <span className="sr-only">{en ? "Stream quality" : "جودة البث"}</span>
            <select id="live-quality" dir="ltr" aria-label={en ? "Stream quality" : "جودة البث"}
              value={quality} onChange={e => handleQualityChange(e.target.value as Quality)}
              className="min-h-11 cursor-pointer bg-transparent text-xs font-bold">
              {QUALITIES.map(item => <option className="bg-card" key={item.value} value={item.value}>{en ? item.en : item.label}</option>)}
            </select>
          </label>
          <button type="button" className={action + " size-11"} title={en ? "Reload" : "تحديث البث"}
            onClick={() => { setState("loading"); setRevision(r => r + 1) }}>
            <RefreshCw size={17} aria-hidden /><span className="sr-only">{en ? "Reload" : "تحديث البث"}</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-1 px-1">
        <h2 id="live-player-heading" className="flex items-center gap-2 text-lg font-bold">
          <Radio size={20} className="text-primary" />{en ? "Two Holy Mosques" : "بث الحرمين الشريفين"}
        </h2>
        <a className="flex min-h-11 items-center gap-1 text-sm text-primary" href={`https://www.mp3quran.net/ar/live/${active.channelId}`}
          target="_blank" rel="noopener noreferrer">{en ? "Open source" : "فتح المصدر"}<ExternalLink size={15} /></a>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {LIVE_STREAMS.map(stream => {
          const selected = active.id === stream.id
          const live = selected && state === "playing"
          const city = en ? stream.location : stream.city
          const mosque = en ? stream.mosque : stream.title
          return (
            <button key={stream.id} type="button" aria-label={city} aria-describedby={stream.id + "-info"}
              aria-pressed={selected} onClick={() => selectStream(stream.id)}
              className={`flex w-full items-start gap-3 rounded-3xl border p-4 text-start shadow-sm transition-colors ${selected
                ? "border-[#c6a469] bg-gradient-to-bl from-[#fff6e3] to-card dark:from-[#382c1d]"
                : "border-border bg-card hover:bg-[var(--tint)]"}`}>
              <span className={`grid size-10 shrink-0 place-items-center rounded-2xl ${selected ? "bg-[#ecd3a0]/50 text-[#865616] dark:text-[#ffdfa0]" : "bg-[var(--tint)] text-primary"}`}>
                <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden>
                  {stream.id === "quran"
                    ? <path d="m3 6 9-3 9 3v13l-9 3-9-3ZM3 6l9 3 9-3M3 10l9 3 9-3M12 9v13m5-8v6" />
                    : <path d="M2 21h20M3 21V7l1-4 1 4v14m14 0V7l1-4 1 4v14M5 14h14M7 14c-2-5 4-6 5-9 1 3 7 4 5 9M12 5V2m-2 19v-3a2 2 0 1 1 4 0v3" />}
                </svg>
              </span>
              <span className="min-w-0 flex-1" id={stream.id + "-info"}>
                <strong className="block text-lg leading-relaxed">{en ? stream.english : stream.source}</strong>
                <span className="my-1 flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1"><MapPin size={13} />{city}</span>
                  {selected && <span aria-live="polite" className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-bold ${live
                    ? "bg-[#b62d43] text-white" : "bg-[var(--tint)] text-foreground"}`}>
                    <span className={`size-1.5 rounded-full bg-current ${live ? "motion-safe:animate-pulse" : ""}`} />
                    {status}
                  </span>}
                </span>
                <span className="block text-sm leading-6 text-muted-foreground">
                  {en ? "Live coverage from " + mosque : "نقل مباشر من " + mosque + " في " + city}
                </span>
              </span>
              {!selected && <Play size={17} className="mt-1 shrink-0 text-primary" aria-hidden />}
            </button>
          )
        })}
      </div>
    </section>
  )
}
