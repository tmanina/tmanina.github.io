import { useEffect, useRef, useState } from "react"
import { ChevronDown, Info, LoaderCircle, Pause, Play, Repeat, X } from "lucide-react"
import { useListening } from "@/components/use-listening"
import { useRadioContext, VERSE_PLAYER_ID as owner } from "@/contexts/radio-context"
import { advance, playlist, readers, verseUrl, type Reader, type Scope } from "./verse-playback"
import { surahNames, toArabicNumeral } from "./utils"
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
  highlight: (key: string) => void
  notify: (message: string, error?: boolean) => void
  close: () => void
}

export function VersePlayer({ pageKeys, selected, follow, highlight, notify, close }: Props) {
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
  const { audioRef, browserRef, native } = useListening({
    metadata: () => ({ title: session.current?.title || "القرآن الكريم", artist: reader[1] }),
    playing, pause: paused, ended, error: fail,
  })
  const running = phase === "playing" || phase === "loading" || phase === "gap"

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
      <button type="button" onClick={close} aria-label="إلغاء التحديد"><X /></button>
    </div>
    {title && <div className={s.verseStatus}>
      <span>{phase === "gap" ? "ردّد الآن" : title}</span>
      {repeat !== 1 && <bdi>{pass} / {repeat === Infinity ? "∞" : repeat}</bdi>}
    </div>}
    {running && !options && <p className={s.scopeHint}>المس الصفحة لإخفاء الأدوات أو إظهارها</p>}
    {options && <div className={s.verseOptions}>
      <div><span>تكرار الآية</span>{[1,3,5,10,Infinity].map(n =>
        <button type="button" key={n} aria-pressed={repeat === n} aria-label={n === Infinity ? "تكرار مستمر" : undefined}
          onClick={() => { reset(); setRepeat(n) }}>{n === Infinity ? "∞" : n}</button>)}</div>
      {repeat > 1 && <div><span>فاصل للحفظ</span>{[0,3,5,10].map(n =>
        <button type="button" key={n} aria-pressed={gap === n} onClick={() => { reset(); setGap(n) }}>{n ? n + " ث" : "بلا"}</button>)}</div>}
      <div className={s.verseScopes}>{(["selection","page","surah","continuous"] as const).map(mode =>
        <button type="button" key={mode} aria-pressed={scope === mode} onClick={() => { reset(); setScope(mode) }}>
          {mode === "page" ? "لنهاية الصفحة" : mode === "surah" ? "لنهاية السورة" : mode === "continuous" ? "تلاوة متصلة" : selected.length > 1 ? "المحدّد" : "الآية فقط"}
        </button>)}</div>
      {scope === "continuous" && <p className={s.scopeHint}>تقليب تلقائي ومتابعة من سورة لأخرى حتى آخر المصحف</p>}
      <details className={s.audioInfo}>
        <summary><Info aria-hidden="true" size={14} /> يحتاج اتصالًا بالإنترنت</summary>
        <span>مصدر تلاوات الآيات · <bdi>EveryAyah</bdi></span>
      </details>
    </div>}
  </>
}
