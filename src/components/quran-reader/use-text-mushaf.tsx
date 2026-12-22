"use client"

import dynamic from "next/dynamic"
import { useEffect, useRef, useState } from "react"

const TextMushaf = dynamic(() => import("@/components/quran-reader/text-mushaf"), { ssr: false })

export interface OpenMushafOptions {
  page?: number
  khatmaMode?: boolean
}

export function useTextMushaf() {
  const [session, setSession] = useState<OpenMushafOptions | null>(null)
  const ownsFullscreen = useRef(false)
  const open = session !== null

  useEffect(() => {
    if (!open) return
    return () => {
      if (ownsFullscreen.current && document.fullscreenElement === document.documentElement) {
        document.exitFullscreen().catch(() => {})
      }
      ownsFullscreen.current = false
    }
  }, [open])

  function openReader(options?: OpenMushafOptions | unknown) {
    const normalized: OpenMushafOptions =
      options && typeof options === "object" && ("page" in options || "khatmaMode" in options)
        ? (options as OpenMushafOptions)
        : {}
    setSession(normalized)
    if (!document.fullscreenElement) {
      ownsFullscreen.current = true
      document.documentElement.requestFullscreen?.().catch(() => { ownsFullscreen.current = false })
    }
  }

  return {
    openReader,
    reader: session && (
      <TextMushaf
        initialPage={session.page}
        khatmaMode={session.khatmaMode}
        onExit={() => setSession(null)}
      />
    ),
  }
}
