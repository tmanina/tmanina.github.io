import { isAndroidTest } from "@/lib/android-test"

type Feedback = { tap(options: { goal: boolean }): Promise<void> }

export function dhikrFeedback(goal: boolean, pattern: number | number[], enabled?: boolean) {
  if (typeof window === "undefined") return
  try {
    if (!(enabled ?? (localStorage.getItem("vibrationEnabled") !== "false"))) return
    const native = (window as Window & { Capacitor?: { Plugins?: { DhikrFeedback?: Feedback } } })
      .Capacitor?.Plugins?.DhikrFeedback
    if (native && isAndroidTest()) {
      void native.tap({ goal }).catch(() => {})
    } else {
      navigator.vibrate?.(pattern)
    }
  } catch {
    // Feedback is optional. Counting must work even without device support.
  }
}
