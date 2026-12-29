import { useEffect } from "react"

// Keep the display awake only for the lifetime of a visible Mushaf reader.
export function useMushafWakeLock() {
  useEffect(() => {
    if (!navigator.wakeLock?.request) return

    let lock: WakeLockSentinel | undefined
    let pending = false
    let active = true

    async function acquire() {
      if (!active || document.visibilityState !== "visible" || pending || (lock && !lock.released)) return
      pending = true
      try {
        const next = await navigator.wakeLock.request("screen")
        if (!active || document.visibilityState !== "visible") {
          await next.release()
        } else {
          lock = next
        }
      } catch {
        // System power policies may deny a request. Retry on the next visible session.
      } finally {
        pending = false
      }
    }

    function release() {
      const current = lock
      lock = undefined
      if (current && !current.released) void current.release().catch(() => {})
    }

    function sync() {
      if (document.visibilityState === "visible") void acquire()
      else release()
    }

    function hide() {
      active = false
      release()
    }

    function show() {
      active = true
      sync()
    }

    document.addEventListener("visibilitychange", sync)
    window.addEventListener("pagehide", hide)
    window.addEventListener("pageshow", show)
    sync()
    return () => {
      document.removeEventListener("visibilitychange", sync)
      window.removeEventListener("pagehide", hide)
      window.removeEventListener("pageshow", show)
      hide()
    }
  }, [])
}
