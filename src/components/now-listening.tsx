"use client"

import { useEffect, useState } from "react"
import { Headphones, Pause, Play, Square } from "lucide-react"
import { listeningBridge, type ListeningState } from "@/lib/android-audio"

export function NowListening() {
  const [track, setTrack] = useState<ListeningState>()
  useEffect(() => {
    const plugin = listeningBridge()
    if (!plugin) return
    const handle = plugin.addListener("state", setTrack)
    const refresh = () => { void plugin.control({ action: "status" }).catch(() => {}) }
    refresh()
    document.addEventListener("visibilitychange", refresh)
    return () => {
      document.removeEventListener("visibilitychange", refresh)
      void handle.remove()
    }
  }, [])
  if (!track?.owner || track.ended) return null
  const active = track.playing || track.loading
  const command = (action: string) => {
    void listeningBridge()?.control({ action, owner: track.owner }).catch(() => setTrack({ ...track, error: true }))
  }
  return (
    <section aria-label="المشغّل الحالي" dir="rtl"
      className="relative mb-4 flex items-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-l from-[#143654] to-[#0b2139] p-3 text-white shadow-md dark:ring-1 dark:ring-white/15">
      <img src="/testing/icon-192.png" className="size-11 shrink-0 rounded-xl" alt="" />
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center gap-1 text-xs font-semibold text-[#fada96]">
          <Headphones size={14} />
          {track.error ? "تعذّر التشغيل" : track.loading ? "جارٍ التحميل…" : track.playing ? track.live ? "بث مباشر" : "تستمع الآن" : "متوقف مؤقتًا"}
        </div>
        <p className="m-0 line-clamp-2 text-sm font-bold leading-6">{track.title}</p>
        {!track.live && <p className="m-0 truncate text-xs text-white/80">{track.artist}</p>}
      </div>
      <button type="button" aria-label={active ? "إيقاف مؤقت" : "استئناف الصوت"} onClick={() => command(active ? "pause" : "resume")}
        className="grid size-11 shrink-0 place-items-center rounded-full bg-[#fada96] text-[#102b45]">
        {active ? <Pause size={19} fill="currentColor" /> : <Play size={19} fill="currentColor" />}
      </button>
      <button type="button" aria-label="إيقاف وإغلاق المشغل" onClick={() => command("stop")}
        className="grid size-11 shrink-0 place-items-center rounded-full bg-white/10"><Square size={15} fill="currentColor" /></button>
      {!track.live && track.duration > 0 && <div className="absolute inset-x-0 bottom-0 h-1 bg-white/15">
        <div className="h-full bg-[#fada96]" style={{width: Math.min(100, track.position * 100 / track.duration) + "%"}} />
      </div>}
    </section>
  )
}
