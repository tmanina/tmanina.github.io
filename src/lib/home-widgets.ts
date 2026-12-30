import { isAndroidTest } from "@/lib/android-test"

export type Style = { color: number; shape: number }
export type WidgetState = {
  enabled: boolean
  available: boolean
  styles: Style[]
  prayer: string
  at: number
  time: string
  pages: number
}
interface HomeWidgets {
  schedule(data: { times: number[]; zone: string; city: string }): Promise<void>
  progress(data: { pages: number }): Promise<void>
  configure(data: Partial<Style> & { dark?: boolean; kind?: number; enabled?: boolean; pin?: boolean }): Promise<WidgetState & { requested: boolean }>
  addListener(name: "openSection", cb: (data: { target: number }) => void): Promise<{ remove(): void }>
}

export function homeWidgets() {
  if (isAndroidTest()) return (window as Window & { Capacitor?: { Plugins?: { HomeWidgets?: HomeWidgets } } }).Capacitor?.Plugins?.HomeWidgets
}

export function connectWidgets(navigate: (view: string, id?: string) => void) {
  const plugin = homeWidgets()
  if (!plugin) return
  const handle = plugin.addListener("openSection", ({ target }) => {
    if (target === 0) navigate("prayer-times")
    if (target === 1 || target === 2) navigate("adhkar-list", target === 1 ? "morning" : "evening")
    if (target === 3) navigate("khatma")
  })
  let cleanup: (() => void) | undefined
  let disposed = false
  void import("@/lib/khatma").then(({ KHATMA_EVENT, loadKhatmaState, computeKhatmaSummary }) => {
    if (disposed) return
    const refresh = () => {
      const { readCount } = computeKhatmaSummary(loadKhatmaState())
      void plugin.progress({ pages: readCount }).catch(() => {})
    }
    refresh()
    window.addEventListener(KHATMA_EVENT, refresh)
    cleanup = () => window.removeEventListener(KHATMA_EVENT, refresh)
  })
  return () => {
    disposed = true
    cleanup?.()
    void handle.then(h => h.remove())
  }
}
