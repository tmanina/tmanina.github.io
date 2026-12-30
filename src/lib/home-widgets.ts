import { isAndroidTest } from "@/lib/android-test"

export type Style = { color: number; shape: number; shortcuts?: string }
export type WidgetState = {
  enabled: boolean
  available: boolean
  styles: Style[]
  prayer: string
  at: number
  time: string
  date: string
  zone: string
  city: string
  clocks: string[]
  counter: number
  station: string
  dhikr: string
  reading: string
  pages: number
}
type Entry = { zekr: string; repeat: number }
interface HomeWidgets {
  devotions?(data: { morning: Entry[]; evening: Entry[] }): Promise<void>
  schedule(data: { times: number[]; zone: string; city: string }): Promise<void>
  progress(data: { pages: number; reading: string }): Promise<void>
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
    if (target === 4) navigate("adhkar-list")
    if (target === 5) navigate("widget-reader")
    if (target === 6) navigate("media")
    if (target === 7) navigate("media", "radio")
    if (target === 8) navigate("tasbih")
    if (target === 9) navigate("calendar")
    if (target === 10) navigate("qibla")
    if (target === 11) navigate("widget-reader", "resume")
  })
  let cleanup: (() => void) | undefined
  let disposed = false
  if (plugin.devotions) {
    void Promise.all([import("@/components/adhkar/morning-adhkar-data"), import("@/components/adhkar/evening-adhkar-data")])
      .then(([morning, evening]) => {
        if (disposed) return
        const select = ({ zekr, repeat }: Entry) => ({ zekr, repeat })
        return plugin.devotions?.({
          morning: morning.morningAdhkarConfig.data.map(select),
          evening: evening.eveningAdhkarConfig.data.map(select),
        })
      }).catch(() => {})
  }
  void Promise.all([import("@/lib/khatma"), import("@/components/quran-reader/mushaf-storage"), import("@/components/quran-reader/utils")])
    .then(([{ KHATMA_EVENT, loadKhatmaState, computeKhatmaSummary, getSurahIdForPage }, { loadLastPage }, { surahNames }]) => {
    if (disposed) return
    const refresh = () => {
      const { readCount } = computeKhatmaSummary(loadKhatmaState())
      const page = loadLastPage()
      const reading = "سورة " + surahNames[getSurahIdForPage(page)] + " · ص " + page
      void plugin.progress({ pages: readCount, reading }).catch(() => {})
    }
    refresh()
    window.addEventListener(KHATMA_EVENT, refresh)
    window.addEventListener("widget-reading-page", refresh)
    cleanup = () => {
      window.removeEventListener(KHATMA_EVENT, refresh)
      window.removeEventListener("widget-reading-page", refresh)
    }
  })
  return () => {
    disposed = true
    cleanup?.()
    void handle.then(h => h.remove())
  }
}
