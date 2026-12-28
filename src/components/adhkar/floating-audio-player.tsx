"use client"

import { createPortal } from "react-dom"
import styles from "./player.module.css"
import * as React from "react"
import {
  ChevronDown,
  ChevronUp,
  GripVertical,
  Headphones,
  Loader2,
  PanelBottom,
  PanelTop,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
  X,
} from "lucide-react"
import { adhkarAudio, type AdhkarAudioState } from "@/lib/adhkar-audio"

export type ExpandedDock = "top" | "bottom"
export type MiniSlot =
  | "top-right"
  | "top-left"
  | "middle-right"
  | "middle-left"
  | "bottom-right"
  | "bottom-left"

interface SavedPosition {
  expandedDock: ExpandedDock
  miniSlot: MiniSlot
  minimized: boolean
}

const POS_STORAGE_KEY = "tmanina_audio_player_pos_v1"

const DEFAULT_POS: SavedPosition = {
  expandedDock: "bottom",
  miniSlot: "bottom-left",
  minimized: false,
}

function loadSavedPosition(): SavedPosition {
  if (typeof window === "undefined") return DEFAULT_POS
  try {
    const raw = window.localStorage.getItem(POS_STORAGE_KEY)
    if (!raw) return DEFAULT_POS
    const parsed = JSON.parse(raw) as Partial<SavedPosition>
    return {
      expandedDock: parsed.expandedDock === "top" ? "top" : "bottom",
      miniSlot:
        parsed.miniSlot &&
        [
          "top-right",
          "top-left",
          "middle-right",
          "middle-left",
          "bottom-right",
          "bottom-left",
        ].includes(parsed.miniSlot)
          ? parsed.miniSlot
          : "bottom-left",
      minimized: Boolean(parsed.minimized),
    }
  } catch {
    return DEFAULT_POS
  }
}

function savePosition(pos: SavedPosition) {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(pos))
  } catch {
    // ignore
  }
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "00:00"
  const total = Math.floor(sec)
  const mins = Math.floor(total / 60)
  const secs = total % 60
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`
}

// Observe the actual navigation edges, including the device's safe-area padding.
function usePlayerBounds(active: boolean) {
  const [bounds, setBounds] = React.useState({ top: 72, bottom: 84, height: 0 })
  React.useLayoutEffect(() => {
    if (!active) return
    const header = document.querySelector("header.sticky")
    const nav = document.querySelector(".bottom-nav")
    function measure() {
      const top = Math.ceil(header?.getBoundingClientRect().bottom ?? 0) + 8
      const bottom = Math.ceil(window.innerHeight - (nav?.getBoundingClientRect().top ?? window.innerHeight)) + 8
      setBounds({ top, bottom, height: Math.max(0, window.innerHeight - top - bottom) })
    }
    measure()
    const observer = new ResizeObserver(measure)
    if (header) observer.observe(header, { box: "border-box" })
    if (nav) observer.observe(nav, { box: "border-box" })
    window.addEventListener("resize", measure)
    return () => {
      observer.disconnect()
      window.removeEventListener("resize", measure)
    }
  }, [active])
  return bounds
}

/**
 * Computes the nearest calculated safe viewport anchor slot from pointer drop coordinates.
 */
export function computeNearestMiniSlot(
  x: number,
  y: number,
  viewportWidth: number,
  viewportHeight: number
): MiniSlot {
  const horiz = x >= viewportWidth / 2 ? "right" : "left"
  const ratioY = viewportHeight > 0 ? y / viewportHeight : 0.8
  const vert = ratioY < 0.34 ? "top" : ratioY > 0.66 ? "bottom" : "middle"
  return `${vert}-${horiz}` as MiniSlot
}

/**
 * Premium draggable floating audio player for Adhkar & Duas.
 * - Expanded mode: dockable to Top or Bottom (drag handle or toggle button) with scrub bar, ±10s, speed, and optional loop.
 * - Minimized mode: compact floating pill with free placement and a saved fallback slot.
 */
export function FloatingAudioPlayer() {
  const [audioState, setAudioState] = React.useState<AdhkarAudioState>(() => adhkarAudio.getState())
  const [pos, setPos] = React.useState<SavedPosition>(DEFAULT_POS)

  // Vertical drag state for expanded dock (top / bottom)
  const [expandedDragY, setExpandedDragY] = React.useState<number | null>(null)
  const expandedStartY = React.useRef<number>(0)

  // Free 2D drag state for minimized pill
  const [miniDragCoords, setMiniDragCoords] = React.useState<{ x: number; y: number } | null>(null)
  const miniOffset = React.useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 })
  const pillRef = React.useRef<HTMLDivElement | null>(null)

  React.useEffect(() => {
    setPos(loadSavedPosition())
    return adhkarAudio.subscribe(setAudioState)
  }, [])

  const updatePos = React.useCallback((patch: Partial<SavedPosition>) => {
    setPos((prev) => {
      const next = { ...prev, ...patch }
      savePosition(next)
      return next
    })
  }, [])

  const bounds = usePlayerBounds(Boolean(audioState.activeId))
  const compact = bounds.height < 360
  const [expandedOnShort, setExpandedOnShort] = React.useState(false)
  React.useLayoutEffect(() => {
    setExpandedOnShort(false)
  }, [compact, audioState.activeId])
  React.useLayoutEffect(() => {
    setMiniDragCoords(null)
    setExpandedDragY(null)
  }, [bounds, Boolean(audioState.activeId)])

  if (!audioState.activeId || !bounds.height) return null
  const minimized = compact ? !expandedOnShort : pos.minimized
  function minimize(value: boolean) {
    if (compact) setExpandedOnShort(!value)
    else updatePos({ minimized: value })
  }
  const bottomDock = pos.expandedDock === "bottom"
  const dock = bottomDock ? { bottom: bounds.bottom } : { top: bounds.top }
  const miniY = pos.miniSlot.startsWith("middle")
    ? { top: bounds.top + bounds.height / 2, transform: "translateY(-50%)" }
    : pos.miniSlot.startsWith("top") ? { top: bounds.top } : { bottom: bounds.bottom }
  const miniX = pos.miniSlot.endsWith("left") ? { left: 8 } : { right: 8 }


  const speedLabel = `${audioState.playbackRate}x`

  // --- Expanded Vertical Drag Handlers ---
  const onExpandedPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    expandedStartY.current = e.clientY
    setExpandedDragY(0)
  }

  const onExpandedPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (expandedDragY === null) return
    const delta = e.clientY - expandedStartY.current
    const room = Math.max(0, bounds.height - (e.currentTarget.parentElement?.offsetHeight ?? bounds.height))
    setExpandedDragY(bottomDock ? Math.max(-room, Math.min(0, delta)) : Math.min(room, Math.max(0, delta)))
  }

  const onExpandedPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (expandedDragY === null) return
    const delta = e.clientY - expandedStartY.current
    if (pos.expandedDock === "bottom" && delta < -55) {
      updatePos({ expandedDock: "top" })
    } else if (pos.expandedDock === "top" && delta > 55) {
      updatePos({ expandedDock: "bottom" })
    }
    setExpandedDragY(null)
  }

  // --- Minimized Pill 2D Drag Handlers ---
  const onMiniPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    const rect = pillRef.current?.getBoundingClientRect()
    if (!rect) return
    miniOffset.current = {
      dx: e.clientX - rect.left,
      dy: e.clientY - rect.top,
    }
    setMiniDragCoords({ x: rect.left, y: rect.top })
  }

  const onMiniPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
    const rect = pillRef.current?.getBoundingClientRect()
    const w = rect?.width ?? 240
    const h = rect?.height ?? 56
    const safe = bounds
    const maxX = Math.max(8, window.innerWidth - w - 8)
    const minY = safe.top
    const maxY = Math.max(minY, minY + safe.height - h)
    const nextX = Math.max(8, Math.min(maxX, e.clientX - miniOffset.current.dx))
    const nextY = Math.max(minY, Math.min(maxY, e.clientY - miniOffset.current.dy))
    setMiniDragCoords({ x: nextX, y: nextY })
  }

  const onMiniPointerUp = () => {
    if (!miniDragCoords) return
    const nearest = computeNearestMiniSlot(
      miniDragCoords.x + (pillRef.current?.offsetWidth ?? 0) / 2,
      miniDragCoords.y - bounds.top + (pillRef.current?.offsetHeight ?? 0) / 2,
      window.innerWidth,
      bounds.height
    )
    updatePos({ miniSlot: nearest })
  }

  // --- Minimized Floating Pill ---
  if (minimized) {
    const isDragging = miniDragCoords !== null
    return createPortal(
      <div
        role="region" aria-label="المشغّل المصغّر"
        ref={pillRef}
        dir="rtl"
        style={{
          ...(isDragging ? { left: miniDragCoords.x, top: miniDragCoords.y } : { ...miniX, ...miniY }),
          maxHeight: bounds.height,
        }}
        className={`${styles.player} ${styles.pill} fixed flex items-center gap-1 rounded-full border px-1.5 py-1`}
      >
        {/* Drag Grip */}
        <button
          type="button"
          onPointerDown={onMiniPointerDown}
          onPointerMove={onMiniPointerMove}
          onPointerUp={onMiniPointerUp}
          onPointerCancel={() => setMiniDragCoords(null)}
          title="اسحب لنقل المشغّل لأي مكان"
          aria-label="اسحب لنقل المشغّل"
          className="grid size-8 shrink-0 touch-none place-items-center rounded-full text-[hsl(var(--muted-foreground))] hover:bg-[var(--tint)] cursor-grab active:cursor-grabbing"
        >
          <GripVertical className="size-4" />
        </button>

        {/* Headphone + Title */}
        <button
          type="button"
          onClick={() => minimize(false)}
          className="flex min-w-0 items-center gap-1 text-start"
          title="توسيع المشغّل"
        >
          <Headphones className={`size-4 shrink-0 text-[hsl(var(--primary))] ${audioState.isPlaying ? "animate-pulse" : ""}`} />
          <span className="truncate text-sm font-bold leading-6">
            {audioState.title}
          </span>
          <ChevronUp className="size-4 shrink-0 text-[hsl(var(--muted-foreground))]" />
        </button>

        {/* Play/Pause */}
        <button
          type="button"
          onClick={() => adhkarAudio.togglePause()}
          aria-label={audioState.isPlaying ? "إيقاف مؤقت" : "تشغيل"}
          style={{ boxShadow: `0 0 0 2px hsl(var(--card))`, background: `conic-gradient(hsl(var(--primary)) ${audioState.progress * 100}%, hsl(var(--border)) 0)` }}
          className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--tint)] text-[var(--ink)] transition hover:bg-[var(--action)] hover:text-white dark:bg-[hsl(var(--primary)/0.2)] dark:text-[hsl(var(--primary))]"
        >
          <span className="grid size-8 place-items-center rounded-full bg-[hsl(var(--card))] text-[hsl(var(--primary))]">
          {audioState.isLoading ? (
            <Loader2 className="size-4 animate-spin" />
          ) : audioState.isPlaying ? (
            <Pause className="size-4" />
          ) : (
            <Play className="size-4 fill-current translate-x-[-1px]" />
          )}
          </span>
        </button>

        {/* Close */}
        <button
          type="button"
          onClick={() => adhkarAudio.stop()}
          aria-label="إغلاق المشغّل الصوتي"
          className="grid size-8 shrink-0 place-items-center rounded-full text-[hsl(var(--muted-foreground))] transition hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-400"
        >
          <X className="size-4" />
        </button>
      </div>, document.body
    )
  }

  return createPortal(
    <div
      dir="rtl" role="region" aria-label="مشغّل الصوت"
      style={{ ...dock, maxHeight: bounds.height, transform: `translateY(${expandedDragY ?? 0}px)` }}
      className={`${styles.player} ${compact ? styles.compact : ""} fixed inset-x-2 mx-auto max-w-md rounded-3xl border px-3 pb-3 sm:px-4`}
    >
      {/* Vertical Drag Handle */}
      <div
        onPointerDown={onExpandedPointerDown}
        onPointerMove={onExpandedPointerMove}
        onPointerUp={onExpandedPointerUp}
        onPointerCancel={() => setExpandedDragY(null)}
        title="اسحب للأعلى أو الأسفل لتغيير موضع المشغّل"
        className="mx-auto mb-1 flex w-24 touch-none cursor-grab justify-center py-2 active:cursor-grabbing"
      >
        <span className="h-1 w-10 rounded-full bg-[hsl(var(--border))]" />
      </div>

      {/* Header Row */}
      <div className={styles.heading}>
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="grid size-10 shrink-0 place-items-center rounded-2xl bg-[var(--tint)] text-[var(--ink)] dark:bg-[hsl(var(--primary)/0.18)] dark:text-[hsl(var(--primary))]">
            <Headphones className={`size-5 ${audioState.isPlaying ? "animate-pulse" : ""}`} />
          </div>
          <div className="min-w-0">
            <p className="text-base font-extrabold leading-6">
              {audioState.title}
            </p>
            <p className="text-xs font-semibold leading-5 text-[hsl(var(--muted-foreground))]">
              {audioState.sectionLabel}
              {audioState.totalTracks > 1
                ? ` · المقطع ${audioState.currentTrack.toLocaleString("ar-EG")} من ${audioState.totalTracks.toLocaleString("ar-EG")}`
                : ""}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {/* Switch Top / Bottom Dock */}
          <button
            type="button"
            onClick={() =>
              updatePos({
                expandedDock: pos.expandedDock === "bottom" ? "top" : "bottom",
              })
            }
            title={pos.expandedDock === "bottom" ? "نقل المشغّل للأعلى" : "نقل المشغّل للأسفل"}
            aria-label={pos.expandedDock === "bottom" ? "نقل المشغّل للأعلى" : "نقل المشغّل للأسفل"}
            className="grid size-9 place-items-center rounded-full text-[hsl(var(--muted-foreground))] transition hover:bg-[var(--tint)] hover:text-[hsl(var(--primary))]"
          >
            {pos.expandedDock === "bottom" ? (
              <PanelTop className="size-4" />
            ) : (
              <PanelBottom className="size-4" />
            )}
          </button>

          {/* Minimize to Floating Pill */}
          <button
            type="button"
            onClick={() => minimize(true)}
            title="تصغير إلى شريط عائم قابل للنقل"
            aria-label="تصغير المشغّل"
            className="grid size-9 place-items-center rounded-full text-[hsl(var(--muted-foreground))] transition hover:bg-[var(--tint)] hover:text-[hsl(var(--foreground))]"
          >
            {pos.expandedDock === "bottom" ? (
              <ChevronDown className="size-5" />
            ) : (
              <ChevronUp className="size-5" />
            )}
          </button>

          {/* Close */}
          <button
            type="button"
            onClick={() => adhkarAudio.stop()}
            title="إغلاق المشغّل"
            aria-label="إغلاق المشغّل"
            className="grid size-9 place-items-center rounded-full bg-rose-500/10 text-rose-600 transition hover:bg-rose-500/20 dark:text-rose-400"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>

      {/* Seek Scrubber & Timestamps */}
      <div className={styles.timeline}>
        <input
          type="range"
          dir="ltr"
          min={0}
          max={audioState.duration > 0 ? audioState.duration : 100}
          step={0.2}
          value={audioState.duration > 0 ? audioState.currentTime : 0}
          onChange={(e) => adhkarAudio.seekTo(Number(e.target.value))}
          aria-label="شريط تقدم الصوت"
          disabled={!audioState.duration}
          style={{ background: `linear-gradient(to right, hsl(var(--primary)) ${audioState.progress * 100}%, hsl(var(--border)) 0) center / 100% 5px no-repeat` }}
          className="block h-6 w-full cursor-pointer appearance-none accent-[hsl(var(--primary))]"
        />
        <div className="flex items-center justify-between text-[11px] font-bold tabular-nums text-[hsl(var(--muted-foreground))]" dir="ltr">
          <span>{formatTime(audioState.currentTime)}</span>
          <span>{formatTime(audioState.duration)}</span>
        </div>
      </div>

      {/* Bottom Controls Row */}
      <div dir="ltr" className={styles.controls}>
        {/* Optional Loop Toggle */}
        <button
          type="button"
          onClick={() => adhkarAudio.toggleLoop()}
          aria-pressed={audioState.loop}
          title={audioState.loop ? "التكرار التلقائي مفعّل" : "تشغيل التكرار التلقائي"}
          aria-label="تبديل التكرار التلقائي"
          className={`grid size-10 place-items-center rounded-full transition active:scale-95 ${
            audioState.loop
              ? "bg-[var(--tint)] text-[hsl(var(--primary))] ring-1 ring-[hsl(var(--primary)/0.4)]"
              : "text-[hsl(var(--muted-foreground))] hover:bg-[var(--tint)] hover:text-[hsl(var(--foreground))]"
          }`}
        >
          <Repeat className="size-5" />
        </button>
        {/* Seek -10s */}
        <button
          type="button"
          onClick={() => adhkarAudio.seekBy(-10)}
          title="رجوع 10 ثوانٍ"
          aria-label="رجوع 10 ثوانٍ"
          className="relative grid size-10 place-items-center rounded-full text-[hsl(var(--foreground))] transition hover:bg-[var(--tint)] active:scale-95"
        >
          <RotateCcw className="size-5" />
          <span className="absolute text-[9px] font-extrabold">10</span>
        </button>

        {/* Center Play / Pause */}
        <button
          type="button"
          onClick={() => adhkarAudio.togglePause()}
          aria-label={audioState.isPlaying ? "إيقاف مؤقت" : "تشغيل"}
          className="grid size-12 place-items-center rounded-full bg-[var(--action)] text-white shadow-md transition active:scale-95 dark:bg-[hsl(var(--primary))] dark:text-[#1c1608]"
        >
          {audioState.isLoading ? (
            <Loader2 className="size-5 animate-spin" />
          ) : audioState.isPlaying ? (
            <Pause className="size-5" />
          ) : (
            <Play className="size-5 fill-current translate-x-[-1px]" />
          )}
        </button>

        {/* Seek +10s */}
        <button
          type="button"
          onClick={() => adhkarAudio.seekBy(10)}
          title="تقديم 10 ثوانٍ"
          aria-label="تقديم 10 ثوانٍ"
          className="relative grid size-10 place-items-center rounded-full text-[hsl(var(--foreground))] transition hover:bg-[var(--tint)] active:scale-95"
        >
          <RotateCw className="size-5" />
          <span className="absolute text-[9px] font-extrabold">10</span>
        </button>

        {/* Speed Button */}
        <button
          type="button"
          onClick={() => adhkarAudio.cycleSpeed()}
          title="تغيير سرعة القراءة"
          aria-label={`سرعة التشغيل ${speedLabel}`}
          className="inline-flex h-9 min-w-[44px] items-center justify-center rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-2.5 text-xs font-extrabold text-[hsl(var(--foreground))] transition hover:bg-[var(--tint)]"
        >
          {speedLabel}
        </button>

      </div>
    </div>, document.body
  )
}
