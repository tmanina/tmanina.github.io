export type TakbirPrayerKey = "fajr" | "dhuhr" | "asr" | "maghrib" | "isha"

export const TAKBIR_SETTINGS_KEY = "tmanina_prayer_takbir_v1"
export const TAKBIR_EVENT = "tmanina-takbir-updated"
export const TAKBIR_TRIGGER_EVENT = "tmanina-takbir-triggered"

export const TAKBIR_AUDIO_REGULAR = "/audio/takbir.mp3"
export const TAKBIR_AUDIO_FAJR = "/audio/takbir-fajr.mp3"

export const TAKBIR_PRAYER_META: Record<
  TakbirPrayerKey,
  { name: string; audioUrl: string; phrase: string; isFajr?: boolean }
> = {
  fajr: {
    name: "الفجر",
    audioUrl: TAKBIR_AUDIO_FAJR,
    phrase: "الله أكبر، الله أكبر · الصلاة خير من النوم",
    isFajr: true,
  },
  dhuhr: {
    name: "الظهر",
    audioUrl: TAKBIR_AUDIO_REGULAR,
    phrase: "الله أكبر، الله أكبر",
  },
  asr: {
    name: "العصر",
    audioUrl: TAKBIR_AUDIO_REGULAR,
    phrase: "الله أكبر، الله أكبر",
  },
  maghrib: {
    name: "المغرب",
    audioUrl: TAKBIR_AUDIO_REGULAR,
    phrase: "الله أكبر، الله أكبر",
  },
  isha: {
    name: "العشاء",
    audioUrl: TAKBIR_AUDIO_REGULAR,
    phrase: "الله أكبر، الله أكبر",
  },
}

export const TAKBIR_PRAYER_ORDER: readonly TakbirPrayerKey[] = [
  "fajr",
  "dhuhr",
  "asr",
  "maghrib",
  "isha",
]

export interface TakbirSettings {
  enabled: boolean
  prayers: Record<TakbirPrayerKey, boolean>
  /** Prevent re-playing the same prayer on the same Egypt date: "DD-MM-YYYY:fajr" */
  lastPlayedKey?: string
}

export function createDefaultTakbirSettings(): TakbirSettings {
  return {
    enabled: false,
    prayers: {
      fajr: true,
      dhuhr: true,
      asr: true,
      maghrib: true,
      isha: true,
    },
  }
}

export function loadTakbirSettings(): TakbirSettings {
  if (typeof window === "undefined") return createDefaultTakbirSettings()
  try {
    const raw = window.localStorage.getItem(TAKBIR_SETTINGS_KEY)
    if (!raw) return createDefaultTakbirSettings()
    const parsed = JSON.parse(raw)
    const defaults = createDefaultTakbirSettings()
    return {
      enabled: Boolean(parsed?.enabled),
      prayers: {
        fajr: typeof parsed?.prayers?.fajr === "boolean" ? parsed.prayers.fajr : defaults.prayers.fajr,
        dhuhr: typeof parsed?.prayers?.dhuhr === "boolean" ? parsed.prayers.dhuhr : defaults.prayers.dhuhr,
        asr: typeof parsed?.prayers?.asr === "boolean" ? parsed.prayers.asr : defaults.prayers.asr,
        maghrib: typeof parsed?.prayers?.maghrib === "boolean" ? parsed.prayers.maghrib : defaults.prayers.maghrib,
        isha: typeof parsed?.prayers?.isha === "boolean" ? parsed.prayers.isha : defaults.prayers.isha,
      },
      lastPlayedKey: typeof parsed?.lastPlayedKey === "string" ? parsed.lastPlayedKey : undefined,
    }
  } catch {
    return createDefaultTakbirSettings()
  }
}

export function saveTakbirSettings(settings: TakbirSettings): void {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(TAKBIR_SETTINGS_KEY, JSON.stringify(settings))
    window.dispatchEvent(new Event(TAKBIR_EVENT))
  } catch {
    // ignore storage failures
  }
}

export function getTakbirAudioUrl(prayer: TakbirPrayerKey): string {
  return prayer === "fajr" ? TAKBIR_AUDIO_FAJR : TAKBIR_AUDIO_REGULAR
}

// Single shared Audio instance so previews and prayer alerts never overlap
let activeAudio: HTMLAudioElement | null = null

export function stopTakbirAudio(): void {
  if (!activeAudio) return
  try {
    activeAudio.pause()
    activeAudio.currentTime = 0
  } catch {
    // ignore
  }
  activeAudio = null
}

export async function playTakbirAudio(
  kind: "regular" | "fajr",
  onEnded?: () => void
): Promise<boolean> {
  if (typeof window === "undefined" || typeof Audio === "undefined") return false
  stopTakbirAudio()
  const src = kind === "fajr" ? TAKBIR_AUDIO_FAJR : TAKBIR_AUDIO_REGULAR
  try {
    const audio = new Audio(src)
    audio.preload = "auto"
    activeAudio = audio
    audio.addEventListener("ended", () => {
      if (activeAudio === audio) activeAudio = null
      onEnded?.()
    })
    audio.addEventListener("error", () => {
      if (activeAudio === audio) activeAudio = null
      onEnded?.()
    })
    await audio.play()
    return true
  } catch {
    activeAudio = null
    onEnded?.()
    return false
  }
}
