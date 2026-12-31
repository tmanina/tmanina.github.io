import { useEffect, useRef, useState } from "react"
import { ArrowDownToLine, ArrowUpToLine, ChevronDown, Info, LoaderCircle, Pause, Play, Repeat, X } from "lucide-react"
import { useListening } from "@/components/use-listening"
import { useRadioContext, VERSE_PLAYER_ID as owner } from "@/contexts/radio-context"
import { isAndroidTest } from "@/lib/android-test"
import { advance, playlist, readers, verseUrl, type Reader, type Scope } from "./verse-playback"
import { surahNames, toArabicNumeral } from "./utils"
import { hasWordTimings, verseAlignment } from "./word-timings"
import s from "./text-mushaf.module.css"

const preference = "mushaf-verse-reader-v1"
function savedReader(): Reader {
  try {
    const id = localStorage.getItem(preference)
    return readers.find(r => r[0] === id) ?? readers[0]
  } catch { return readers[0] }
}

type Props = {
  pageKeys: string[]
  selected: string[]
  follow: (key: string, signal: AbortSignal) => Promise<void>
  reciting?: string
  wordCount?: number
  onWord?: (position: number | null) => void
  highlight: (key: string) => void
  notify: (message: string, error?: boolean) => void
  moveSheet?: () => void
  sheetAtTop?: boolean
  close: () => void
}

export function VersePlayer({ pageKeys, selected, follow, reciting, wordCount, onWord, highlight, notify, close, moveSheet, sheetAtTop }: Props) {
  const [reader, setReader] = useState(savedReader)
  const [options, setOptions] = useState(false)
  const [scope, setScope] = useState<Scope>("selection")
  const [repeat, setRepeat] = useState(1)
  const [gap, setGap] = useState(0)
  const [phase, setPhase] = useState<"idle" | "loading" | "playing" | "paused" | "gap">("idle")
  const [title, setTitle] = useState("")
  const [pass, setPass] = useState(1)
  const session = useRef<{ keys: string[]; index: number; pass: number; title: string } | null>(null)
  const pending = useRef<AbortController | undefined>(undefined)
  const delay = useRef<number | undefined>(undefined)
  const { activeRadioId, activeIsPlaying, setActiveRadio } = useRadioContext()
  const sampledAt = useRef(0)
  const { audioRef, browserRef, native } = useListening({
    metadata: () => ({ title: session.current?.title || "القرآن الكريم", artist: reader[1] }),
    time: () => { sampledAt.current = performance.now() },
    playing, pause: paused, ended, error: fail,
  })
  const running = phase === "playing" || phase === "loading" || phase === "gap"

  const [alignment, setAlignment] = useState<{reader: Reader; key: string; times: number[]; positions?: number[]}>()
  const currentTiming = alignment && alignment.reader === reader && alignment.key === reciting ? alignment : undefined
  useEffect(() => {
    setAlignment(undefined)
    if (!reciting || !wordCount || !onWord) return
    let active = true
    verseAlignment(reader, reciting, wordCount).then(result => {
      if (result && active) setAlignment({reader, key: reciting, ...result})
    }).catch(() => { /* Keep whole-verse highlighting when timings are unavailable. */ })
    return () => { active = false }
  }, [reader, reciting, wordCount, onWord])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio || !onWord || !currentTiming || !wordCount || phase !== "playing") return
    const { times, positions } = currentTiming
    let previous: number | null = null
    function tick() {
      if (!audio || !times || !onWord) return
      // Android reports the position about once per second. Never extrapolate
      // through buffering, a pause or a stale sample after backgrounding.
      const age = native ? performance.now() - sampledAt.current : 0
      const duration = audio.duration * 1000
      let position: number | null = null
      if (!audio.paused && audio.readyState >= 3 && age < 1250 && Number.isFinite(duration)
        && times[times.length - 1] <= duration + 150) {
        const ms = audio.currentTime * 1000 + age
        position = 0
        for (let i = 0; i < times.length; i += 2) {
          if (ms < times[i]) break
          if (ms < times[i + 1]) { position = positions?.[i / 2] ?? i / 2 + 1; break }
        }
      }
      if (previous !== position) {
        previous = position
        onWord(position)
      }
    }
    tick()
    const timer = window.setInterval(tick, 40)
    return () => {
      window.clearInterval(timer)
      onWord(null)
    }
  }, [audioRef, native, currentTiming, wordCount, phase, onWord])

  function cancelPending() {
    pending.current?.abort()
    window.clearTimeout(delay.current)
  }

  function reset() {
    cancelPending()
    session.current = null
    if (native) native.src = ""
    else {
      browserRef.current?.pause()
      browserRef.current?.removeAttribute("src")
    }
    highlight("")
    setPhase("idle")
    setTitle("")
    if (activeRadioId === owner) setActiveRadio(null, false)
  }

  function fail() {
    if (!session.current) return
    reset()
    notify("تعذّر تشغيل الآية. تحقّق من الاتصال أو اختر قارئًا آخر.", true)
  }

  function playing() {
    if (!session.current) return
    setPhase("playing")
    setActiveRadio(owner, true)
  }

  function paused() {
    if (session.current && audioRef.current?.paused && !audioRef.current.ended && phase === "playing") {
      setPhase("paused")
    }
  }

  async function start(resume = false) {
    const audio = audioRef.current
    const current = session.current
    if (!audio || !current) return
    cancelPending()
    const controller = new AbortController()
    pending.current = controller
    const key = current.keys[current.index]
    const [chapter, number] = key.split(":").map(Number)
    current.title = "سورة " + surahNames[chapter] + " · الآية " + toArabicNumeral(number)
    setTitle(current.title)
    setPass(current.pass)
    setPhase("loading")
    setActiveRadio(owner, true)
    try {
      if (!resume) {
        if (scope !== "selection") await follow(key, controller.signal)
        if (controller.signal.aborted) return
        highlight(key)
        audio.src = verseUrl(reader, key)
      }
      await audio.play()
    } catch {
      if (!controller.signal.aborted) fail()
    }
  }

  function ended() {
    const current = session.current
    if (!current || pending.current?.signal.aborted) return
    const next = advance(current.keys, current.index, current.pass, repeat, gap)
    if (!next) {
      reset()
      return
    }
    current.index = next.index
    current.pass = next.pass
    if (next.delay) {
      setPhase("gap")
      delay.current = window.setTimeout(() => void start(), next.delay)
    } else void start()
  }

  function changeScope(mode: Scope) {
    if (mode === scope) return
    const current = session.current
    if (current) {
      // Only replace the queue. The current audio, word timing and repeat pass stay live.
      const key = current.keys[current.index]
      const index = pageKeys.indexOf(key)
      const remaining = index < 0 ? [key] : pageKeys.slice(index)
      current.keys = playlist(remaining, mode === "selection" ? [key, ...selected] : [key], mode)
      current.index = 0
    }
    setScope(mode)
  }

  // The user may choose page mode while the next page is still loading.
  useEffect(() => {
    const current = session.current
    if (scope !== "page" || !current || current.keys.length !== 1) return
    const index = pageKeys.indexOf(current.keys[0])
    if (index >= 0) current.keys = pageKeys.slice(index)
  }, [pageKeys, scope])

  function toggle() {
    if (running) {
      cancelPending()
      audioRef.current?.pause()
      setPhase("paused")
      return
    }
    setOptions(false)
    if (!session.current) {
      const keys = playlist(pageKeys, selected, scope)
      if (!keys.length) return
      session.current = { keys, index: 0, pass: 1, title: "" }
    }
    const current = session.current
    const audio = audioRef.current
    void start(!!audio && !audio.ended && audio.src === verseUrl(reader, current.keys[current.index]))
  }

  useEffect(() => {
    const audio = audioRef.current
    return () => {
      cancelPending()
      if (!session.current) return
      session.current = null
      audio?.pause()
      audio?.removeAttribute("src")
      highlight("")
      setActiveRadio(null, false)
    }
  }, [])

  useEffect(() => {
    if (activeIsPlaying && activeRadioId !== owner && session.current) reset()
  }, [activeRadioId, activeIsPlaying])

  useEffect(() => {
    if (native || !title || activeRadioId !== owner || typeof MediaMetadata === "undefined" || !("mediaSession" in navigator)) return
    const media = navigator.mediaSession
    media.metadata = new MediaMetadata({ title, artist: reader[1], album: "طمأنينة", artwork: [{src:"/icon-512x512.png", sizes:"512x512", type:"image/png"}] })
    media.playbackState = running ? "playing" : "paused"
    media.setActionHandler("pause", running ? toggle : null)
    media.setActionHandler("play", running ? null : toggle)
    media.setActionHandler("stop", reset)
    return () => {
      media.metadata = null
      media.playbackState = "none"
      for (const action of ["play", "pause", "stop"] as const) media.setActionHandler(action, null)
    }
  }, [native, title, phase, activeRadioId, reader, repeat, gap, scope])

  return <>
    {!native && <audio ref={browserRef} preload="none" onPlaying={playing} onPause={paused} onEnded={ended} onError={fail} />}
    <div className={s.selectionHead}>
      <button type="button" aria-label={running ? "إيقاف التلاوة مؤقتًا" : "تشغيل التلاوة"} className={s.versePlay} onClick={toggle}>
        {phase === "loading" ? <LoaderCircle className="motion-safe:animate-spin" /> : running ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
      </button>
      <label className={s.readerChoice}>
        <select aria-label="قارئ الآيات" value={reader[0]} onChange={e => {
          const choice = readers.find(r => r[0] === e.target.value)
          if (!choice) return
          reset()
          setReader(choice)
          try { localStorage.setItem(preference, choice[0]) } catch { /* Private browsing */ }
        }}>
          {readers.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
        <ChevronDown aria-hidden="true" />
      </label>
      <button type="button" onClick={() => setOptions(!options)} aria-label="التكرار واستمرار التلاوة"
        aria-expanded={options} className={s.repeatBtn} data-active={options || repeat !== 1 || scope !== "selection"}>
        <Repeat />
        {repeat !== 1 && <small>{repeat === Infinity ? "∞" : repeat}</small>}
      </button>
      {moveSheet && !reciting && (
        <button type="button" onClick={moveSheet}
          aria-label={sheetAtTop ? "نقل أدوات التحديد لأسفل" : "نقل أدوات التحديد لأعلى"}>
          {sheetAtTop ? <ArrowDownToLine /> : <ArrowUpToLine />}
        </button>
      )}
      <button type="button" onClick={close} aria-label="إلغاء التحديد"><X /></button>
    </div>
    {title && <div className={s.verseStatus}>
      <span>{phase === "gap" ? "ردّد الآن" : title}</span>
      {repeat !== 1 && <bdi>{pass} / {repeat === Infinity ? "∞" : repeat}</bdi>}
    </div>}
    {running && !options && !isAndroidTest() && <p className={s.scopeHint}>المس الصفحة لإخفاء الأدوات أو إظهارها</p>}
    {options && <div className={s.verseOptions}>
      <div><span>تكرار الآية</span>{[1,3,5,10,Infinity].map(n =>
        <button type="button" key={n} aria-pressed={repeat === n} aria-label={n === Infinity ? "تكرار مستمر" : undefined}
          onClick={() => { reset(); setRepeat(n) }}>{n === Infinity ? "∞" : n}</button>)}</div>
      {repeat > 1 && <div><span>فاصل للحفظ</span>{[0,3,5,10].map(n =>
        <button type="button" key={n} aria-pressed={gap === n} onClick={() => { reset(); setGap(n) }}>{n ? n + " ث" : "بلا"}</button>)}</div>}
      <div className={s.verseScopes}>{(["selection","page","surah","continuous"] as const).map(mode =>
        <button type="button" key={mode} aria-pressed={scope === mode} onClick={() => changeScope(mode)}>
          {mode === "page" ? "لنهاية الصفحة" : mode === "surah" ? "لنهاية السورة" : mode === "continuous" ? "تلاوة متصلة" : selected.length > 1 ? "المحدّد" : "الآية فقط"}
        </button>)}</div>
      {scope === "continuous" && <p className={s.scopeHint}>تقليب تلقائي ومتابعة من سورة لأخرى حتى آخر المصحف</p>}
      <details className={s.audioInfo}>
        <summary><Info aria-hidden="true" size={14} /> يحتاج اتصالًا بالإنترنت</summary>
        <span>مصدر تلاوات الآيات · <bdi>EveryAyah</bdi></span>
        <span>توقيت الكلمات بتنسيق مختصر · <a href="https://github.com/cpfair/quran-align/releases/tag/release-2016-11-24" target="_blank" rel="noreferrer">cpfair/quran-align</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a></span>
        <span>توقيتات إضافية · <a href="https://github.com/yazanbaker94/reciters-timing-data-V2" target="_blank" rel="noreferrer">Yazan Baker</a></span>
        {reader[0] === "Minshawy_Murattal_128kbps" && <span>توقيتات مكمّلة للمنشاوي · <a href="https://quran.com" target="_blank" rel="noreferrer">Quran.com</a></span>}
        {!hasWordTimings(reader) && <span>تُظلّل الآية كاملة لهذا القارئ لعدم توفّر توقيت الكلمات.</span>}
      </details>
    </div>}
  </>
}
