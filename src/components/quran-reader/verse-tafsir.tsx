"use client"

import { useEffect, useRef, useState } from "react"
import { BookOpen, BookOpenText, ChevronLeft, ChevronRight, Copy, Heart, Maximize2, Minimize2, Share2, Type, X } from "lucide-react"
import { SURAH_INDEX } from "./mushaf-index"
import { surahNames, toArabicNumeral } from "./utils"
import s from "./verse-tafsir.module.css"

const sources = [
  [16, "الميسّر", "التفسير الميسّر"],
  [91, "السعدي", "تفسير السعدي"],
  [14, "ابن كثير", "تفسير ابن كثير"],
  [15, "الطبري", "تفسير الطبري"],
] as const
const preference = "mushaf-tafsir-source-v1"
function preferredSource() {
  try { return sources.find(item => item[0] === Number(localStorage.getItem(preference))) ?? sources[0] }
  catch { return sources[0] }
}

type Passage = { text: string; glyphs: string; family: string }
type Props = {
  night: boolean
  verse: string
  move: (key: string) => void
  close: () => void
  openChapter: () => void
  read: () => void
  load: (key: string, signal: AbortSignal) => Promise<Passage>
  favorite: boolean
  toggle: (text: string) => void
  copy: (text: string) => void
  error: (message: string) => void
}

async function explanation(key: string, id: number, signal: AbortSignal) {
  const chapter = key.split(":")[0]
  let html: unknown
  // Reuse the full chapter reader's saved commentary when present.
  try {
    const saved = JSON.parse(localStorage.getItem(`tafsir_v3_${chapter}_${id}`) || "null")
    if (Date.now() - saved?.timestamp <= 30 * 86400000) {
      html = saved.data.tafsirs.find((row: {verse_key: string}) => row.verse_key === key)?.text
    }
  } catch { /* Corrupt or unavailable storage. */ }
  if (typeof html !== "string" || !html.trim()) {
    const response = await fetch(`https://api.quran.com/api/v4/tafsirs/${id}/by_ayah/${key}?language=ar`, { signal })
    if (!response.ok) throw new Error()
    const { tafsir } = await response.json()
    if (tafsir?.resource_id !== id || !tafsir.verses?.[key]) throw new Error()
    html = tafsir.text
  }
  if (typeof html !== "string") throw new Error()
  const doc = new DOMParser().parseFromString(html, "text/html")
  doc.querySelectorAll("script,style").forEach(node => node.remove())
  doc.querySelectorAll("br,p,li,h2,h3,h4").forEach(node => node.after("\n"))
  return doc.body.textContent?.trim() || ""
}

export function VerseTafsir({ night, verse, move, close, openChapter, read, load, favorite, toggle, copy, error }: Props) {
  const [source, setSource] = useState(preferredSource)
  const [expanded, setExpanded] = useState(false)
  const [size, setSize] = useState(0)
  const [retry, setRetry] = useState(0)
  const [passage, setPassage] = useState<{ key: string; data?: Passage }>()
  const [result, setResult] = useState<{ key: string; text?: string }>()
  const key = verse + "/" + source[0]
  const current = passage?.key === verse ? passage.data : undefined
  const text = result?.key === key ? result.text : undefined
  const [chapter, number] = verse.split(":").map(Number)
  const reference = "سورة " + surahNames[chapter] + " · الآية " + toArabicNumeral(number)
  const content = current && text ? [current.text, reference, source[2], text].join("\n\n") : ""
  const scroll = useRef<HTMLDivElement>(null)
  const start = useRef<number | null>(null)
  const dismiss = useRef<HTMLButtonElement>(null)
  useEffect(() => { dismiss.current?.focus({ preventScroll: true }) }, [])
  useEffect(() => {
    const controller = new AbortController()
    setPassage(undefined)
    load(verse, controller.signal).then(data => {
      if (!controller.signal.aborted) setPassage({ key: verse, data })
    }).catch(() => { if (!controller.signal.aborted) setPassage({ key: verse }) })
    return () => controller.abort()
  }, [verse, load, retry])
  useEffect(() => {
    const controller = new AbortController()
    if (scroll.current) scroll.current.scrollTop = 0
    setResult(undefined)
    explanation(verse, source[0], controller.signal).then(value => {
      if (!controller.signal.aborted) setResult({ key, text: value })
    }).catch(() => { if (!controller.signal.aborted) setResult({ key }) })
    return () => controller.abort()
  }, [key, source, verse, retry])

  async function share() {
    if (!navigator.share) return copy(content)
    try { await navigator.share({ title: reference, text: content }) }
    catch (e) { if ((e as Error).name !== "AbortError") error("تعذّرت المشاركة، يمكنك نسخ النص") }
  }
  const failed = (passage?.key === verse && !current) || (result?.key === key && !text)
  return (
    <div className={s.shade} onClick={e => { if (e.target === e.currentTarget) close() }}>
      <section className={s.sheet} data-night={night} data-full={expanded} role="dialog" aria-label="تفسير الآية" aria-modal="true">
        <header className={s.header}
          onPointerDown={e => {
            if (!e.isPrimary || (e.target as HTMLElement).closest("button")) return
            start.current = e.clientY
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerCancel={() => { start.current = null }}
          onPointerUp={e => {
            if (start.current === null || !e.isPrimary) return
            const dy = e.clientY - start.current
            start.current = null
            if (dy < -35) setExpanded(true)
            if (dy > 65) expanded ? setExpanded(false) : close()
          }}>
          <BookOpen size={21} /><strong>تفسير الآية</strong>
          <button aria-label="حجم خط التفسير" onClick={() => setSize(v => (v + 1) % 3)}><Type /></button>
          <button aria-label={expanded ? "تصغير" : "توسيع"} onClick={() => setExpanded(!expanded)}>{expanded ? <Minimize2 /> : <Maximize2 />}</button>
          <button ref={dismiss} aria-label="إغلاق التفسير" onClick={close}><X /></button>
        </header>
        <div ref={scroll} className={s.scroll}>
          <div className={s.verse}>
            <div aria-live="polite">{reference}</div>
            {current && <p aria-label={current.text} style={{ fontFamily: current.family }}>{current.glyphs || current.text}</p>}
          </div>
          <div className={s.tabs} role="group" aria-label="مصادر التفسير">
            {sources.map(item => <button key={item[0]} aria-pressed={source === item} onClick={() => {
              setSource(item)
              try { localStorage.setItem(preference, String(item[0])) } catch { /* Session only. */ }
            }}>{item[1]}</button>)}
          </div>
          <div className={s.actions}>
            <strong>{source[2]}</strong>
            <button aria-label="تفضيل الآية" aria-pressed={favorite} disabled={!current} onClick={() => current && toggle(current.text)}><Heart fill={favorite ? "currentColor" : "none"} /></button>
            <button aria-label="نسخ الآية والتفسير" disabled={!content} onClick={() => copy(content)}><Copy /></button>
            <button aria-label={typeof navigator.share === "function" ? "مشاركة الآية والتفسير" : "نسخ للمشاركة"} disabled={!content} onClick={share}><Share2 /></button>
          </div>
          {failed ? <div role="status">{text === "" ? "لا يتوفر نص لهذا التفسير." : "تعذّر التحميل. تحقّق من الاتصال."}
            <button onClick={() => setRetry(n => n + 1)}>إعادة المحاولة</button></div>
            : !content ? <div role="status">جارٍ التحميل…</div>
            : <p className={s.body} style={{ fontSize: [21, 24, 27][size] }}>{text}</p>}
          <button className={s.chapter} onClick={openChapter}><BookOpenText /> تفسير السورة كاملة <ChevronLeft /></button>
        </div>
        <footer className={s.footer}>
          <button disabled={number <= 1} onClick={() => move(chapter + ":" + (number - 1))}><ChevronRight />السابقة</button>
          <button onClick={read} aria-label="فتح الآية في المصحف"><BookOpen />المصحف</button>
          <button disabled={number >= SURAH_INDEX[chapter - 1].versesCount} onClick={() => move(chapter + ":" + (number + 1))}>التالية<ChevronLeft /></button>
        </footer>
      </section>
    </div>
  )
}
