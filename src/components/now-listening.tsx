"use client"

import { useLanguage } from "@/components/language-provider"
import { useEffect, useRef, useState, type ReactNode } from "react"
import { AudioLines, ChevronDown, Pause, Play, Radio, RotateCcw, RotateCw, X } from "lucide-react"
import { listeningBridge, type AndroidAudio, type ListeningState } from "@/lib/android-audio"
import { RecitationDock } from "./recitation-dock"
import s from "./recitation.module.css"

// Android can keep the session alive while the WebView is recreated during a call.
export function useRecoveredSession(native: AndroidAudio | null, dedicatedPlayer: boolean) {
  const [track, setTrack] = useState<ListeningState>()
  useEffect(() => {
    const plugin = listeningBridge()
    if (!plugin || dedicatedPlayer) {
      setTrack(undefined)
      return
    }
    const handle = plugin.addListener("state", state => {
      setTrack(state.owner && !state.ended && !native?.owns(state.owner) ? state : undefined)
    })
    const refresh = () => { void plugin.control({ action: "status" }).catch(() => {}) }
    refresh()
    document.addEventListener("visibilitychange", refresh)
    return () => {
      document.removeEventListener("visibilitychange", refresh)
      void handle.remove()
    }
  }, [native, dedicatedPlayer])
  return dedicatedPlayer ? undefined : track
}

function clock(ms: number) {
  const seconds = Math.floor(ms / 1000)
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0")
}

export function NowListening({ track, onError }: { track: ListeningState; onError: () => void }) {
  const { t } = useLanguage()
  const command = (action: string, position?: number) => {
    void listeningBridge()?.control({ action, owner: track.owner, position }).catch(onError)
  }
  const seekable = !track.live && track.duration > 0
  const active = track.playing || track.loading
  return (
    <CompactPlayer title={track.title || "طمأنينة"} artist={track.artist} live={track.live}
      playing={active} engaged
      status={track.error ? t("تعذّر التشغيل") : track.loading ? t("جارٍ التحميل…") : active ? track.live ? t("بث مباشر") : t("تستمع الآن") : t("متوقف مؤقتًا")}
      toggle={() => command(active ? "pause" : "resume")} close={() => command("stop")}
      source={track.owner.startsWith("way2:") && <a href="https://way2quran.com/ar" target="_blank" rel="noopener noreferrer" className={s.credit}>Way2Quran</a>}
      seek={seekable ? delta => command("seek", Math.max(0, Math.min(track.duration, track.position + delta))) : undefined}>
      {seekable && <div className={s.timeline} dir="ltr">
        <span>{clock(track.position)}</span>
        <input type="range" aria-label={t("موضع التشغيل")} min={0} max={track.duration} value={track.position}
          onChange={e => command("seek", e.currentTarget.valueAsNumber)} />
        <span>{clock(track.duration)}</span>
      </div>}
    </CompactPlayer>
  )
}

type CompactProps = {
  title: string
  artist?: string
  time?: string
  status: string
  live?: boolean
  playing: boolean
  engaged: boolean
  toggle: () => void
  close: () => void
  seek?: (delta: number) => void
  source?: ReactNode
  children?: ReactNode
}

export function CompactPlayer({ title, artist, time = "", status, live, playing, engaged, toggle, close, seek, source, children }: CompactProps) {
  const { dir, t } = useLanguage()
  const anchor = useRef<HTMLDivElement>(null)
  const [mini, minimize] = useState(false)
  const play = <button type="button" className={s.play} onClick={toggle}
    aria-label={live ? playing ? t("إيقاف الراديو") : t("تشغيل الراديو") : playing ? t("إيقاف مؤقت") : t("استئناف الصوت")}>
    {playing ? <Pause size={19} fill="currentColor" /> : <Play size={19} fill="currentColor" />}
  </button>
  const controls = <div className={s.controls} dir="ltr">
    {seek && <button type="button" aria-label={t("رجوع عشر ثوانٍ")} onClick={() => seek(-10000)}><RotateCcw /><i>10</i></button>}
    {play}
    {seek && <button type="button" aria-label={t("تقديم عشر ثوانٍ")} onClick={() => seek(10000)}><RotateCw /><i>10</i></button>}
  </div>
  return <>
    <div ref={anchor} hidden={engaged && mini}>
      <section aria-label={t("المشغّل الحالي")} dir={dir} className={s.dock + " " + s.compactPlayer}>
        <div className={s.compactHeading}>
          {live ? <Radio size={19} /> : <AudioLines size={19} />}
          <span role="status">{status}</span>
          {engaged && <>
            <button type="button" onClick={() => minimize(true)} aria-label={t("تصغير المشغّل")}><ChevronDown /></button>
            <button type="button" onClick={close} aria-label={t("إيقاف وإغلاق المشغل")}><X /></button>
          </>}
        </div>
        <div className={s.compactBody}>
          <div className={s.info}><b>{title}</b>{artist && <small>{artist}</small>}</div>
          {controls}
        </div>
        {children}
      </section>
      {source && <div className={s.playerSource}>{source}</div>}
    </div>
    {engaged && <RecitationDock anchor={anchor} mini={mini} minimize={minimize} close={close}
      title={title} artist={artist || status} time={time} radio={live} play={play} controls={controls} sourceLink={source} />}
  </>
}
