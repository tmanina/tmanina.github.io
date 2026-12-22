import { TOTAL_PAGES, surahNames, getJuzNumber, toArabicNumeral } from "@/components/quran-reader/utils"
import { SURAH_INDEX } from "@/components/quran-reader/mushaf-index"

export const KHATMA_STORAGE_KEY = "tmanina_khatma_state_v1"
export const KHATMA_EVENT = "tmanina-khatma-updated"
export const MIN_READ_DWELL_MS = 25_000 // 25 seconds of active visible reading to count a page

export type KhatmaPlanId =
  | "sahaba"
  | "five"
  | "six"
  | "ten"
  | "fifteen"
  | "thirty"
  | "sixty"
  | "custom"

export interface KhatmaDayAssignment {
  day: number
  title: string
  subtitle: string
  startPage: number
  endPage: number
  letter?: string
  surahRange?: string
}

export interface KhatmaPlanMeta {
  id: KhatmaPlanId
  name: string
  shortName: string
  days: number
  badge?: string
  description: string
}

export interface KhatmaReminderSettings {
  enabled: boolean
  time: string // "HH:MM"
  lastNotifiedDate?: string // "YYYY-MM-DD"
}

export interface KhatmaState {
  planId: KhatmaPlanId
  customDays: number
  startedAt: string // "YYYY-MM-DD"
  /** Unique Mushaf pages (1..604) genuinely read in the current Khatma */
  readPages: number[]
  /** Daily log mapping YYYY-MM-DD -> unique pages read on that date */
  dailyLog: Record<string, number[]>
  completedKhatmas: number
  reminder: KhatmaReminderSettings
}

/**
 * Authentic 7-day Tahzib of the Companions (تحزيب الصحابة — فمي بشوق)
 * Narrated by Aws ibn Hudhayfah (رضي الله عنه) in Musnad Ahmad, Sunan Abi Dawud, and Ibn Majah:
 * 3, 5, 7, 9, 11, 13 surahs, then Hizb al-Mufassal (from Surah Qaf to An-Nas).
 */
export const SAHABA_SCHEDULE: readonly KhatmaDayAssignment[] = [
  {
    day: 1,
    letter: "ف",
    title: "اليوم الأول — ٣ سور",
    subtitle: "الفاتحة والبقرة إلى النساء",
    surahRange: "الفاتحة ← النساء",
    startPage: 1,
    endPage: 105,
  },
  {
    day: 2,
    letter: "م",
    title: "اليوم الثاني — ٥ سور",
    subtitle: "من سورة المائدة إلى التوبة",
    surahRange: "المائدة ← التوبة",
    startPage: 106,
    endPage: 207,
  },
  {
    day: 3,
    letter: "ي",
    title: "اليوم الثالث — ٧ سور",
    subtitle: "من سورة يونس إلى النحل",
    surahRange: "يونس ← النحل",
    startPage: 208,
    endPage: 281,
  },
  {
    day: 4,
    letter: "ب",
    title: "اليوم الرابع — ٩ سور",
    subtitle: "من سورة الإسراء إلى الفرقان",
    surahRange: "الإسراء ← الفرقان",
    startPage: 282,
    endPage: 366,
  },
  {
    day: 5,
    letter: "ش",
    title: "اليوم الخامس — ١١ سورة",
    subtitle: "من سورة الشعراء إلى يس",
    surahRange: "الشعراء ← يس",
    startPage: 367,
    endPage: 445,
  },
  {
    day: 6,
    letter: "و",
    title: "اليوم السادس — ١٣ سورة",
    subtitle: "من سورة الصافات إلى الحجرات",
    surahRange: "الصافات ← الحجرات",
    startPage: 446,
    endPage: 517,
  },
  {
    day: 7,
    letter: "ق",
    title: "اليوم السابع — حزب المفصّل",
    subtitle: "من سورة ق إلى سورة الناس",
    surahRange: "ق ← الناس",
    startPage: 518,
    endPage: 604,
  },
]

export const KHATMA_PLANS: readonly KhatmaPlanMeta[] = [
  {
    id: "sahaba",
    name: "ختمة الصحابة (فمي بشوق)",
    shortName: "ختمة الصحابة",
    days: 7,
    badge: "سُنّة الصحابة",
    description: "التحزيب المأثور عن الصحابة في ٧ أيام: ٣، ٥، ٧، ٩، ١١، ١٣ سورة، ثم المفصّل.",
  },
  {
    id: "five",
    name: "ختمة مكثفة في ٥ أيام",
    shortName: "٥ أيام",
    days: 5,
    description: "٦ أجزاء يوميًا (~١٢١ صفحة) لختمة سريعة مباركة.",
  },
  {
    id: "six",
    name: "ختمة في ٦ أيام",
    shortName: "٦ أيام",
    days: 6,
    description: "٥ أجزاء يوميًا (~١٠١ صفحة) لإتمام الختمة خلال ٦ أيام.",
  },
  {
    id: "ten",
    name: "ختمة ١٠ أيام",
    shortName: "١٠ أيام",
    days: 10,
    description: "٣ أجزاء يوميًا (~٦١ صفحة) — مثالية للعشر الأواخر.",
  },
  {
    id: "fifteen",
    name: "ختمة ١٥ يومًا",
    shortName: "١٥ يومًا",
    days: 15,
    description: "جزءان يوميًا (~٤١ صفحة) — ختمتان في الشهر.",
  },
  {
    id: "thirty",
    name: "ختمة الشهر (٣٠ يومًا)",
    shortName: "٣٠ يومًا",
    days: 30,
    badge: "الأكثر شيوعًا",
    description: "جزء واحد يوميًا (~٢٠ صفحة) — ٤ صفحات بعد كل صلاة.",
  },
  {
    id: "sixty",
    name: "ختمة شهرين (٦٠ يومًا)",
    shortName: "٦٠ يومًا",
    days: 60,
    description: "حزب واحد يوميًا (~١٠ صفحات) — صفحتان بعد كل صلاة.",
  },
  {
    id: "custom",
    name: "مدة مخصصة",
    shortName: "مخصص",
    days: 30,
    description: "اختر عدد الأيام الذي يناسبك (من ٣ إلى ٣٦٥ يومًا) ويحسب النظام وردك تلقائيًا.",
  },
]

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, "0")
  const d = String(date.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

export function getSurahIdForPage(page: number): number {
  let result = 1
  for (const s of SURAH_INDEX) {
    if (s.page <= page) result = s.id
    else break
  }
  return result
}

export function getPlanDays(planId: KhatmaPlanId, customDays: number): number {
  if (planId === "custom") {
    return Math.min(365, Math.max(3, Math.round(customDays || 30)))
  }
  return KHATMA_PLANS.find(p => p.id === planId)?.days ?? 30
}

export function getPlanDisplayName(planId: KhatmaPlanId, customDays: number): string {
  if (planId === "custom") {
    return `خطة ${toArabicNumeral(getPlanDays("custom", customDays))} يومًا`
  }
  return KHATMA_PLANS.find(p => p.id === planId)?.name ?? "ختمة الشهر (٣٠ يومًا)"
}

export function buildKhatmaSchedule(planId: KhatmaPlanId, customDays: number): KhatmaDayAssignment[] {
  if (planId === "sahaba") {
    return SAHABA_SCHEDULE.map(item => ({ ...item }))
  }
  const days = getPlanDays(planId, customDays)
  const schedule: KhatmaDayAssignment[] = []
  for (let i = 0; i < days; i++) {
    const startPage = Math.floor((i * TOTAL_PAGES) / days) + 1
    const endPage = i === days - 1 ? TOTAL_PAGES : Math.floor(((i + 1) * TOTAL_PAGES) / days)
    const clampedEnd = Math.max(startPage, Math.min(TOTAL_PAGES, endPage))
    const startSurah = surahNames[getSurahIdForPage(startPage)]
    const endSurah = surahNames[getSurahIdForPage(clampedEnd)]
    schedule.push({
      day: i + 1,
      title: `اليوم ${toArabicNumeral(i + 1)}`,
      subtitle:
        startSurah === endSurah
          ? `سورة ${startSurah} · الجزء ${toArabicNumeral(getJuzNumber(startPage))}`
          : `من ${startSurah} إلى ${endSurah}`,
      startPage,
      endPage: clampedEnd,
    })
  }
  return schedule
}

function canUseStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined"
}

export function createDefaultKhatmaState(): KhatmaState {
  // Respect legacy plan choice if present
  let initialPlan: KhatmaPlanId = "thirty"
  if (canUseStorage()) {
    try {
      const legacy = window.localStorage.getItem("quran_completion_plan")
      if (legacy === "seven") initialPlan = "sahaba"
    } catch {
      // ignore
    }
  }
  return {
    planId: initialPlan,
    customDays: 20,
    startedAt: getLocalDateKey(),
    readPages: [],
    dailyLog: {},
    completedKhatmas: 0,
    reminder: {
      enabled: false,
      time: "20:00",
    },
  }
}

export function loadKhatmaState(): KhatmaState {
  if (!canUseStorage()) return createDefaultKhatmaState()
  try {
    const raw = window.localStorage.getItem(KHATMA_STORAGE_KEY)
    if (!raw) return createDefaultKhatmaState()
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== "object") return createDefaultKhatmaState()

    const validPlans = new Set<KhatmaPlanId>(KHATMA_PLANS.map(p => p.id))
    const planId: KhatmaPlanId = validPlans.has(parsed.planId) ? parsed.planId : "thirty"
    const customDays =
      typeof parsed.customDays === "number" && Number.isFinite(parsed.customDays)
        ? Math.min(365, Math.max(3, Math.round(parsed.customDays)))
        : 20
    const startedAt = typeof parsed.startedAt === "string" ? parsed.startedAt : getLocalDateKey()
    const rawPages: unknown[] = Array.isArray(parsed.readPages) ? parsed.readPages : []
    const readPages: number[] = Array.from(
      new Set(
        rawPages.filter(
          (p): p is number => typeof p === "number" && Number.isInteger(p) && p >= 1 && p <= TOTAL_PAGES
        )
      )
    ).sort((a, b) => a - b)

    const dailyLog: Record<string, number[]> = {}
    if (parsed.dailyLog && typeof parsed.dailyLog === "object") {
      for (const [k, v] of Object.entries(parsed.dailyLog)) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(k) && Array.isArray(v)) {
          const clean: number[] = Array.from(
            new Set(
              (v as unknown[]).filter(
                (p): p is number => typeof p === "number" && Number.isInteger(p) && p >= 1 && p <= TOTAL_PAGES
              )
            )
          ).sort((a, b) => a - b)
          if (clean.length) dailyLog[k] = clean
        }
      }
    }

    const completedKhatmas =
      typeof parsed.completedKhatmas === "number" && parsed.completedKhatmas >= 0
        ? Math.floor(parsed.completedKhatmas)
        : 0

    const reminder: KhatmaReminderSettings = {
      enabled: Boolean(parsed.reminder?.enabled),
      time:
        typeof parsed.reminder?.time === "string" && /^\d{2}:\d{2}$/.test(parsed.reminder.time)
          ? parsed.reminder.time
          : "20:00",
      lastNotifiedDate:
        typeof parsed.reminder?.lastNotifiedDate === "string" ? parsed.reminder.lastNotifiedDate : undefined,
    }

    return {
      planId,
      customDays,
      startedAt,
      readPages,
      dailyLog,
      completedKhatmas,
      reminder,
    }
  } catch {
    return createDefaultKhatmaState()
  }
}

export function saveKhatmaState(state: KhatmaState): void {
  if (!canUseStorage()) return
  try {
    window.localStorage.setItem(KHATMA_STORAGE_KEY, JSON.stringify(state))
    // Keep legacy key softly synced for any component reading quran_completion_plan
    const legacyKey = state.planId === "sahaba" ? "seven" : "thirty"
    window.localStorage.setItem("quran_completion_plan", legacyKey)
    window.dispatchEvent(new Event(KHATMA_EVENT))
  } catch {
    // ignore storage failures
  }
}

/**
 * Record a genuinely read page (called only after MIN_READ_DWELL_MS of active visible reading).
 * Deduplicates pages in readPages and dailyLog.
 */
export function recordReadPage(
  state: KhatmaState,
  page: number,
  dateKey = getLocalDateKey()
): { state: KhatmaState; newlyRecordedToday: boolean; newlyRecordedInKhatma: boolean; khatmaJustCompleted: boolean } {
  if (!Number.isInteger(page) || page < 1 || page > TOTAL_PAGES) {
    return { state, newlyRecordedToday: false, newlyRecordedInKhatma: false, khatmaJustCompleted: false }
  }

  const alreadyInKhatma = state.readPages.includes(page)
  const todayPages = state.dailyLog[dateKey] ?? []
  const alreadyToday = todayPages.includes(page)

  if (alreadyInKhatma && alreadyToday) {
    return { state, newlyRecordedToday: false, newlyRecordedInKhatma: false, khatmaJustCompleted: false }
  }

  const nextReadPages = alreadyInKhatma ? state.readPages : [...state.readPages, page].sort((a, b) => a - b)
  const nextTodayPages = alreadyToday ? todayPages : [...todayPages, page].sort((a, b) => a - b)
  const khatmaJustCompleted = !alreadyInKhatma && nextReadPages.length === TOTAL_PAGES

  const nextState: KhatmaState = {
    ...state,
    readPages: nextReadPages,
    dailyLog: {
      ...state.dailyLog,
      [dateKey]: nextTodayPages,
    },
    completedKhatmas: khatmaJustCompleted ? state.completedKhatmas + 1 : state.completedKhatmas,
  }

  return {
    state: nextState,
    newlyRecordedToday: !alreadyToday,
    newlyRecordedInKhatma: !alreadyInKhatma,
    khatmaJustCompleted,
  }
}

/** Mark an entire page range (e.g., today's Wird read from a physical Mushaf) as read */
export function markPageRangeRead(
  state: KhatmaState,
  startPage: number,
  endPage: number,
  dateKey = getLocalDateKey()
): KhatmaState {
  const from = Math.max(1, Math.min(TOTAL_PAGES, Math.min(startPage, endPage)))
  const to = Math.max(1, Math.min(TOTAL_PAGES, Math.max(startPage, endPage)))
  const readSet = new Set(state.readPages)
  const todaySet = new Set(state.dailyLog[dateKey] ?? [])
  const wasComplete = readSet.size >= TOTAL_PAGES

  for (let p = from; p <= to; p++) {
    readSet.add(p)
    todaySet.add(p)
  }

  const nextReadPages = Array.from(readSet).sort((a, b) => a - b)
  const justCompleted = !wasComplete && nextReadPages.length >= TOTAL_PAGES

  return {
    ...state,
    readPages: nextReadPages,
    dailyLog: {
      ...state.dailyLog,
      [dateKey]: Array.from(todaySet).sort((a, b) => a - b),
    },
    completedKhatmas: justCompleted ? state.completedKhatmas + 1 : state.completedKhatmas,
  }
}

export interface KhatmaSummary {
  planName: string
  totalDays: number
  schedule: KhatmaDayAssignment[]
  readCount: number
  remainingCount: number
  overallPercent: number
  currentDayIndex: number
  todayAssignment: KhatmaDayAssignment
  todayTargetPages: number
  todayReadInAssignment: number
  todayTotalPagesRead: number
  todayPercent: number
  isTodayComplete: boolean
  nextUnreadPage: number
  streakDays: number
  last7Days: { dateKey: string; label: string; count: number }[]
  estimatedFinishLabel: string
}

export function computeKhatmaSummary(state: KhatmaState, today = new Date()): KhatmaSummary {
  const todayKey = getLocalDateKey(today)
  const schedule = buildKhatmaSchedule(state.planId, state.customDays)
  const readSet = new Set(state.readPages)
  const readCount = readSet.size
  const remainingCount = Math.max(0, TOTAL_PAGES - readCount)
  const overallPercent = Math.min(100, Math.round((readCount / TOTAL_PAGES) * 100))

  // Active day assignment = first day that still has unread pages (or last day if complete)
  let currentDayIndex = schedule.findIndex(day => {
    for (let p = day.startPage; p <= day.endPage; p++) {
      if (!readSet.has(p)) return true
    }
    return false
  })
  if (currentDayIndex === -1) currentDayIndex = schedule.length - 1

  const todayAssignment = schedule[currentDayIndex]
  const todayTargetPages = todayAssignment.endPage - todayAssignment.startPage + 1
  let todayReadInAssignment = 0
  let nextUnreadPage = todayAssignment.startPage
  let foundUnread = false

  for (let p = todayAssignment.startPage; p <= todayAssignment.endPage; p++) {
    if (readSet.has(p)) {
      todayReadInAssignment++
    } else if (!foundUnread) {
      nextUnreadPage = p
      foundUnread = true
    }
  }
  if (!foundUnread) {
    // Everything in current assignment is read -> point to first unread anywhere or page 1
    nextUnreadPage = 1
    for (let p = 1; p <= TOTAL_PAGES; p++) {
      if (!readSet.has(p)) {
        nextUnreadPage = p
        break
      }
    }
  }

  const todayTotalPagesRead = (state.dailyLog[todayKey] ?? []).length
  const todayPercent = Math.min(100, Math.round((todayReadInAssignment / Math.max(1, todayTargetPages)) * 100))
  const isTodayComplete = todayReadInAssignment >= todayTargetPages || todayTotalPagesRead >= todayTargetPages

  // Calculate consecutive reading streak (ending today or yesterday)
  let streakDays = 0
  const cursor = new Date(today)
  const hasToday = (state.dailyLog[getLocalDateKey(cursor)]?.length ?? 0) > 0
  if (!hasToday) cursor.setDate(cursor.getDate() - 1)
  while ((state.dailyLog[getLocalDateKey(cursor)]?.length ?? 0) > 0) {
    streakDays++
    cursor.setDate(cursor.getDate() - 1)
  }

  // Last 7 days bar chart data
  const dayNames = ["أحد", "إثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"]
  const last7Days: { dateKey: string; label: string; count: number }[] = []
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(today)
    d.setDate(d.getDate() - offset)
    const key = getLocalDateKey(d)
    last7Days.push({
      dateKey: key,
      label: offset === 0 ? "اليوم" : dayNames[d.getDay()],
      count: state.dailyLog[key]?.length ?? 0,
    })
  }

  // Estimated finish date based on remaining days in plan
  const avgPagesPerDay = Math.max(1, TOTAL_PAGES / schedule.length)
  const remainingDays = Math.ceil(remainingCount / avgPagesPerDay)
  const finishDate = new Date(today)
  finishDate.setDate(finishDate.getDate() + Math.max(0, remainingDays - (isTodayComplete ? 0 : 1)))
  let estimatedFinishLabel = ""
  try {
    estimatedFinishLabel =
      remainingCount === 0
        ? "مكتملة بحمد الله"
        : new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "long" }).format(finishDate)
  } catch {
    estimatedFinishLabel = `${toArabicNumeral(remainingDays)} يوم`
  }

  return {
    planName: getPlanDisplayName(state.planId, state.customDays),
    totalDays: schedule.length,
    schedule,
    readCount,
    remainingCount,
    overallPercent,
    currentDayIndex,
    todayAssignment,
    todayTargetPages,
    todayReadInAssignment,
    todayTotalPagesRead,
    todayPercent,
    isTodayComplete,
    nextUnreadPage,
    streakDays,
    last7Days,
    estimatedFinishLabel,
  }
}

/** Display a Khatma reminder notification if browser permission is granted */
export async function showKhatmaNotification(title: string, body: string): Promise<boolean> {
  if (typeof window === "undefined" || typeof Notification === "undefined") return false
  if (Notification.permission !== "granted") return false
  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.ready.catch(() => null)
      if (reg && typeof reg.showNotification === "function") {
        await reg.showNotification(title, {
          body,
          icon: "/icon-192x192.png",
          badge: "/icon-192x192.png",
          tag: "tmanina-khatma-reminder",
        })
        return true
      }
    }
    new Notification(title, {
      body,
      icon: "/icon-192x192.png",
      badge: "/icon-192x192.png",
      tag: "tmanina-khatma-reminder",
    })
    return true
  } catch {
    return false
  }
}

export function formatTime12Ar(time24: string): string {
  const [hStr, mStr] = time24.split(":")
  const h = Number(hStr)
  const m = Number(mStr)
  if (!Number.isFinite(h) || !Number.isFinite(m)) return time24
  const period = h >= 12 ? "م" : "ص"
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${toArabicNumeral(h12)}:${String(m).padStart(2, "0").replace(/\d/g, d => "٠١٢٣٤٥٦٧٨٩"[Number(d)])} ${period}`
}
