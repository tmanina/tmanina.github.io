"use client"

import dynamic from "next/dynamic"
import { useEffect, useRef, useState } from "react"

const TextMushaf = dynamic(() => import("@/components/quran-reader/text-mushaf"), { ssr: false })

export function useTextMushaf() {
  const [open, setOpen] = useState(false)
  const ownsFullscreen = useRef(false)

  useEffect(() => {
    if (!open) return
    return () => {
      if (ownsFullscreen.current && document.fullscreenElement === document.documentElement) {
        document.exitFullscreen().catch(() => {})
      }
      ownsFullscreen.current = false
    }
  }, [open])

  function openReader() {
    setOpen(true)
    if (!document.fullscreenElement) {
      ownsFullscreen.current = true
      document.documentElement.requestFullscreen?.().catch(() => { ownsFullscreen.current = false })
    }
  }

  return { openReader, reader: open && <TextMushaf onExit={() => setOpen(false)} /> }
}
