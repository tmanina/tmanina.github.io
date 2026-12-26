"use client"

import { useEffect, useRef } from "react"
import { nativeAudio, type AndroidAudio } from "@/lib/android-audio"

type Handlers = {
  metadata: ConstructorParameters<typeof AndroidAudio>[0]
  playing(): void
  pause(): void
  ended?(): void
  error?(): void
  time?(seconds: number, duration: number): void
}

export function useListening(handlers: Handlers) {
  const latest = useRef(handlers)
  latest.current = handlers
  const browserRef = useRef<HTMLAudioElement>(null)
  const nativeRef = useRef<AndroidAudio | null>(null)
  if (!nativeRef.current) nativeRef.current = nativeAudio(url => latest.current.metadata(url))
  const native = nativeRef.current
  useEffect(() => {
    if (!native) return
    const listeners: Record<string, () => void> = {
      playing: () => latest.current.playing(),
      pause: () => latest.current.pause(),
      ended: () => (latest.current.ended || latest.current.pause)(),
      error: () => (latest.current.error || latest.current.pause)(),
      timeupdate: () => latest.current.time?.(native.currentTime, native.duration),
    }
    for (const [name, fn] of Object.entries(listeners)) native.addEventListener(name, fn)
    return () => {
      native.detach()
      for (const [name, fn] of Object.entries(listeners)) native.removeEventListener(name, fn)
    }
  }, [native])
  return { browserRef, audioRef: native ? nativeRef : browserRef, native }
}
