import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react"
import { createPortal } from "react-dom"
import { ChevronDown, ChevronUp, GripVertical, X } from "lucide-react"
import s from "./recitation.module.css"

type Props = {
  anchor: RefObject<HTMLDivElement | null>
  mini: boolean
  minimize: (v: boolean) => void
  close: () => void
  title: string
  artist: string
  creditUrl?: string
  play: ReactNode
  controls: ReactNode
  time: string
  radio?: boolean
}
export function RecitationDock({
  anchor,
  mini,
  minimize,
  close,
  title,
  artist,
  creditUrl,
  play,
  controls,
  time,
  radio,
}: Props) {
  const bar = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; y: number } | undefined>(undefined)
  const [visible, setVisible] = useState(false)
  const [bottom, setBottom] = useState(82)
  const [pos, setPos] = useState<{ left: number; top: number }>()
  function move(left: number, top: number, base = bottom) {
    const el = bar.current
    if (!el) return
    setPos({
      left: Math.max(6, Math.min(left, innerWidth - el.offsetWidth - 6)),
      top: Math.max(Math.max(6, document.querySelector("header.sticky")?.getBoundingClientRect().bottom ?? 0), Math.min(top, innerHeight - base - el.offsetHeight)),
    })
  }
  useEffect(() => {
    const nav = document.querySelector(".bottom-nav")
    const header = document.querySelector("header.sticky")
    function sync() {
      const edge = header?.getBoundingClientRect().bottom || 0
      const base = nav?.getBoundingClientRect()
      const floor = base?.height ? Math.max(10, innerHeight - base.top + 10) : 12
      setBottom(floor)
      setVisible((anchor.current?.getBoundingClientRect().bottom ?? Infinity) < edge + 32)
    }
    function resize() {
      sync()
      setPos(undefined)
    }
    const observer = new ResizeObserver(resize)
    if (nav) observer.observe(nav)
    if (anchor.current) observer.observe(anchor.current)
    sync()
    window.addEventListener("scroll", sync, true)
    window.addEventListener("resize", resize)
    return () => {
      observer.disconnect()
      window.removeEventListener("scroll", sync, true)
      window.removeEventListener("resize", resize)
    }
  }, [anchor, mini])
  useEffect(() => {
    if (!mini && !visible) return
    const button = document.getElementById("backToTopBtn")
    if (!button) return
    const before = button.style.visibility
    button.style.visibility = "hidden"
    return () => {
      button.style.visibility = before
    }
  }, [mini, visible])
  function expand() {
    minimize(false)
    window.scrollTo(0, 0)
  }
  if (!visible && !mini) return null
  return createPortal(
    <div
      ref={bar}
      dir="rtl"
      aria-label={radio?"شريط الإذاعة":"شريط التلاوة"}
      role="region"
      className={s.dock}
      data-mini={mini}
      style={mini && pos ? {...pos, right: "auto"} : { bottom }}
    >
      {mini && (
        <button
          aria-label="تحريك المشغّل"
          className={s.handle}
          onPointerDown={(e) => {
            const r = bar.current!.getBoundingClientRect()
            drag.current = { x: e.clientX - r.left, y: e.clientY - r.top }
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => {
            if (drag.current) move(e.clientX - drag.current.x, e.clientY - drag.current.y)
          }}
          onLostPointerCapture={() => (drag.current = undefined)}
          onKeyDown={(e) => {
            if (e.key.startsWith("Arrow")) {
              e.preventDefault()
              const r = bar.current!.getBoundingClientRect()
              move(
                r.left + (e.key === "ArrowLeft" ? -20 : e.key === "ArrowRight" ? 20 : 0),
                r.top + (e.key === "ArrowUp" ? -20 : e.key === "ArrowDown" ? 20 : 0),
              )
            }
          }}
        >
          <GripVertical size={19} />
        </button>
      )}
      {creditUrl ? (
        <div className={s.info}>
          <button onClick={expand} aria-label="عرض المشغّل الكامل">
            <b>{title}</b>
            {time && <small>{time}</small>}
          </button>
          <a href={creditUrl} className={s.credit} target="_blank" rel="noopener noreferrer">
            {artist} — <bdi>Way2Quran</bdi>
          </a>
        </div>
      ) : (
        <button className={s.info} onClick={expand} aria-label="عرض المشغّل الكامل">
          <b>{title}</b>
          <small>{time || artist}</small>
        </button>
      )}
      {mini ? play : controls}
      {mini ? (
        <>
          <button onClick={expand} aria-label="تكبير المشغّل">
            <ChevronUp />
          </button>
          <button className={s.close} onClick={close} aria-label={radio?"إغلاق الإذاعة":"إغلاق التلاوة"}>
            <X />
          </button>
        </>
      ) : (
        <button onClick={() => minimize(true)} aria-label="تصغير الشريط">
          <ChevronDown />
        </button>
      )}
    </div>,
    document.body,
  )
}
