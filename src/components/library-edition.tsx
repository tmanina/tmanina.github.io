"use client"

import { openShare } from "@/lib/share-card"
import { createPortal } from "react-dom"
import { Share2, Sparkles } from "lucide-react"
import { FloatingToast } from "@/components/floating-toast"
import s from "./library-edition.module.css"

// Keep reading notifications above the sticky header and animated media panels.
export function EditionToast(props: React.ComponentProps<typeof FloatingToast>) {
  if (!props.isVisible) return null
  return createPortal(
    <div className={s.toast}>
      <FloatingToast {...props} />
    </div>,
    document.body,
  )
}

export function EditionHeader({
  title,
  count,
  subtitle,
}: {
  title: string
  count: string
  subtitle: string
}) {
  return (
    <header className={s.hero}>
      <div className={s.kicker}>
        <Sparkles size={16} />
        {count}
      </div>
      <h2>{title}</h2>
      <p>{subtitle}</p>
    </header>
  )
}

type ImageData = { title: string; text: string; source: string }
export function EditionImage(props: ImageData) {
  return (
    <button type="button" aria-label={"مشاركة · " + props.title} className={s.heart} onClick={() => openShare(props)}>
      <Share2 size={19} />
    </button>
  )
}