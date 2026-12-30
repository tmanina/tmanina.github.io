import { loadInitialQiblaLocation } from "@/lib/qibla"
import { toArabicNumeral } from "@/components/quran-reader/utils"

export const RAMADAN_STORAGE_KEY = "tmanina_ramadan_prep_v1"
export const RAMADAN_EVENT = "tmanina-ramadan-updated"

export type RamadanPhase = "countdown" | "ramadan" | "eid" | "hidden"

export interface HijriDateParts {
  day: number
  month: number
  year: number
}

export interface RamadanSeasonInfo {
  phase: RamadanPhase
  hijri: HijriDateParts
  hijriMonthName: string
  hijriFormatted: string
  /** Days left until 1 Ramadan (when phase === "countdown") */
  daysUntilRamadan: number
  /** Current day of Ramadan 1..30 (when phase === "ramadan") */
  ramadanDay: number
  /** Current day of Eid 1..3 (when phase === "eid") */
  eidDay: number
  /** True if today is Monday (1) or Thursday (4) in Cairo timezone */
  isSunnahFastingWeekday: boolean
  /** True if today is one of the White Days (13, 14, 15 Hijri) */
  isWhiteDay: boolean
  /** True if in the last 10 nights of Ramadan */
  isLastTenNights: boolean
  /** True if an odd night in the last 10 nights of Ramadan */
  isOddLastTenDay: boolean
}

export interface RamadanTaskItem {
  id: string
  title: string
  subtitle: string
  virtue: string
  category: "worship" | "character" | "fasting"
  actionLabel?: string
  actionTab?: "khatma" | "adhkar-list" | "tasbih" | "prayer-times" | "mushaf"
}

export interface RamadanPrepState {
  /** YYYY-MM-DD -> array of completed task IDs */
  dailyTasks: Record<string, string[]>
  /** YYYY-MM-DD -> array of voluntary fasting tags logged ("mon-thu" | "white-days" | "shaban") */
  fastingDays: Record<string, boolean>
}

export const HIJRI_MONTH_NAMES: Record<number, string> = {
  1: "محرم",
  2: "صفر",
  3: "ربيع الأول",
  4: "ربيع الآخر",
  5: "جمادى الأولى",
  6: "جمادى الآخرة",
  7: "رجب",
  8: "شعبان",
  9: "رمضان",
  10: "شوال",
  11: "ذو القعدة",
  12: "ذو الحجة",
}

export const RAMADAN_DAILY_TASKS: readonly RamadanTaskItem[] = [
  {
    id: "quran-wird",
    title: "ورد القرآن الكريم اليومي",
    subtitle: "قراءة متأنّية بتدبّر وخشوع لبناء عادة الختمة",
    virtue: "﴿شَهْرُ رَمَضَانَ الَّذِي أُنزِلَ فِيهِ الْقُرْآنُ﴾",
    category: "worship",
    actionLabel: "خطة الختمة",
    actionTab: "khatma",
  },
  {
    id: "adhkar",
    title: "أذكار الصباح والمساء",
    subtitle: "التحصين اليومي وطمأنينة القلب في مطلع اليوم وختامه",
    virtue: "﴿أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ﴾",
    category: "worship",
    actionLabel: "الأذكار",
    actionTab: "adhkar-list",
  },
  {
    id: "rawatib",
    title: "الصلوات في وقتها والسنن الرواتب",
    subtitle: "المحافظة على الفرائض و١٢ ركعة سُنة في اليوم والليلة",
    virtue: "مَن صلّى اثنتي عشرة ركعةً بُني له بهنّ بيتٌ في الجنة",
    category: "worship",
    actionLabel: "المواقيت",
    actionTab: "prayer-times",
  },
  {
    id: "qiyam",
    title: "قيام الليل والوتر",
    subtitle: "تعويد النفس على الخلوة والمناجاة ولو بركعتين قبل النوم",
    virtue: "أفضل الصلاة بعد الفريضة صلاة الليل",
    category: "worship",
  },
  {
    id: "duha",
    title: "صلاة الضحى",
    subtitle: "ركعتان على الأقل شكرًا لله في صدر النهار",
    virtue: "تُجزئ صدقةً عن كل مَفْصِل في الجسد",
    category: "worship",
  },
  {
    id: "sadaqah",
    title: "صدقة يومية ولو يسيرة",
    subtitle: "تصدّق بمالٍ أو طعامٍ أو إغاثة ملهوف أو كلمة طيبة",
    virtue: "الصدقة تُطفئ الخطيئة كما يُطفئ الماء النار",
    category: "character",
  },
  {
    id: "silat-rahim",
    title: "صلة الرحم وبر الوالدين",
    subtitle: "اتصال أو زيارة أو رسالة محبّة تصل بها أهلك وأقاربك",
    virtue: "مَن أحبّ أن يُبسط له في رزقه ويُنسأ له في أثره فليصل رحمه",
    category: "character",
  },
  {
    id: "istighfar",
    title: "الاستغفار وتنقية القلب وحفظ اللسان",
    subtitle: "الإكثار من الاستغفار والتوبة وترك الغيبة والشحناء",
    virtue: "طوبى لمن وجد في صحيفته استغفارًا كثيرًا",
    category: "character",
    actionLabel: "السبحة",
    actionTab: "tasbih",
  },
  {
    id: "dua-ramadan",
    title: "الدعاء ببلوغ رمضان والبركة فيه",
    subtitle: "اللهم بلّغنا رمضان وأعنّا فيه على الصيام والقيام وتلاوة القرآن",
    virtue: "كان السلف يدعون الله ستة أشهر أن يبلّغهم رمضان",
    category: "worship",
  },
]

function createHijriFormatter(zone: string) {
  try {
    return new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", {
      timeZone: zone,
      day: "numeric",
      month: "numeric",
      year: "numeric",
    })
  } catch {
    return new Intl.DateTimeFormat("en-u-ca-islamic", {
      timeZone: zone,
      day: "numeric",
      month: "numeric",
      year: "numeric",
    })
  }
}

export function getHijriParts(date: Date): HijriDateParts {
  const parts = createHijriFormatter(loadInitialQiblaLocation().timeZone).formatToParts(date)
  const map = Object.fromEntries(parts.map(p => [p.type, p.value]))
  return {
    day: Number(map.day) || 1,
    month: Number(map.month) || 1,
    year: Number(map.year) || 1448,
  }
}

export function getCairoDateKey(date = new Date()): string {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: loadInitialQiblaLocation().timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
  return fmt.format(date)
}

/**
 * Compute exact Ramadan seasonal phase dynamically from the Hijri date:
 * - Months 7 (Rajab) & 8 (Sha'ban) -> "countdown" (exact days remaining until 1 Ramadan)
 * - Month 9 (Ramadan, days 1..30) -> "ramadan" (1 Ramadan .. 30 Ramadan)
 * - Month 10 (Shawwal, days 1..3) -> "eid" (Eid al-Fitr celebration)
 * - Rest of the Hijri year -> "hidden" (card disappears automatically until next Rajab)
 */
export function getRamadanSeason(date = new Date()): RamadanSeasonInfo {
  const hijri = getHijriParts(date)
  const hijriMonthName = HIJRI_MONTH_NAMES[hijri.month] || ""
  const hijriFormatted = `${toArabicNumeral(hijri.day)} ${hijriMonthName} ${toArabicNumeral(hijri.year)} هـ`

  const weekdayShort = new Intl.DateTimeFormat("en-US", { timeZone: loadInitialQiblaLocation().timeZone, weekday: "short" }).format(date)
  const isSunnahFastingWeekday = weekdayShort === "Mon" || weekdayShort === "Thu"
  const isWhiteDay = hijri.day === 13 || hijri.day === 14 || hijri.day === 15

  let phase: RamadanPhase = "hidden"
  let daysUntilRamadan = 0
  let ramadanDay = 0
  let eidDay = 0

  if (hijri.month === 7 || hijri.month === 8) {
    phase = "countdown"
    // Step forward day-by-day (at most 65 days) to compute exact days until 1 Ramadan
    const cursor = new Date(date.getTime())
    for (let i = 1; i <= 70; i++) {
      cursor.setTime(cursor.getTime() + 24 * 60 * 60 * 1000)
      const nextHijri = getHijriParts(cursor)
      if (nextHijri.month === 9 && nextHijri.day === 1) {
        daysUntilRamadan = i
        break
      }
    }
    if (daysUntilRamadan === 0) {
      daysUntilRamadan = Math.max(1, (9 - hijri.month) * 30 - hijri.day + 1)
    }
  } else if (hijri.month === 9) {
    phase = "ramadan"
    ramadanDay = hijri.day
  } else if (hijri.month === 10 && hijri.day <= 3) {
    phase = "eid"
    eidDay = hijri.day
  }

  const isLastTenNights = phase === "ramadan" && ramadanDay >= 21
  const isOddLastTenDay = isLastTenNights && ramadanDay % 2 === 1

  return {
    phase,
    hijri,
    hijriMonthName,
    hijriFormatted,
    daysUntilRamadan,
    ramadanDay,
    eidDay,
    isSunnahFastingWeekday,
    isWhiteDay,
    isLastTenNights,
    isOddLastTenDay,
  }
}

export function formatDaysArabic(days: number): string {
  if (days === 1) return "يوم واحد على رمضان"
  if (days === 2) return "يومان على رمضان"
  if (days >= 3 && days <= 10) return "أيام على رمضان"
  return "يومًا على رمضان"
}

export function getRamadanStageLabel(ramadanDay: number): string {
  if (ramadanDay <= 10) return "العشر الأوائل · أيام الرحمة"
  if (ramadanDay <= 20) return "العشر الوسطى · أيام المغفرة"
  if (ramadanDay % 2 === 1) return "العشر الأواخر · ليلة وترية — تحرّوا ليلة القدر"
  return "العشر الأواخر · العتق من النار"
}

function canUseStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined"
}

export function createDefaultRamadanPrepState(): RamadanPrepState {
  return { dailyTasks: {}, fastingDays: {} }
}

export function loadRamadanPrepState(): RamadanPrepState {
  if (!canUseStorage()) return createDefaultRamadanPrepState()
  try {
    const raw = window.localStorage.getItem(RAMADAN_STORAGE_KEY)
    if (!raw) return createDefaultRamadanPrepState()
    const parsed = JSON.parse(raw)
    const dailyTasks: Record<string, string[]> = {}
    if (parsed?.dailyTasks && typeof parsed.dailyTasks === "object") {
      for (const [k, v] of Object.entries(parsed.dailyTasks)) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(k) && Array.isArray(v)) {
          dailyTasks[k] = v.filter((id): id is string => typeof id === "string")
        }
      }
    }
    const fastingDays: Record<string, boolean> = {}
    if (parsed?.fastingDays && typeof parsed.fastingDays === "object") {
      for (const [k, v] of Object.entries(parsed.fastingDays)) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(k) && v === true) {
          fastingDays[k] = true
        }
      }
    }
    return { dailyTasks, fastingDays }
  } catch {
    return createDefaultRamadanPrepState()
  }
}

export function saveRamadanPrepState(state: RamadanPrepState): void {
  if (!canUseStorage()) return
  try {
    window.localStorage.setItem(RAMADAN_STORAGE_KEY, JSON.stringify(state))
    window.dispatchEvent(new Event(RAMADAN_EVENT))
  } catch {
    // ignore storage failures
  }
}

export function toggleDailyRamadanTask(
  state: RamadanPrepState,
  taskId: string,
  dateKey = getCairoDateKey()
): RamadanPrepState {
  const current = state.dailyTasks[dateKey] ?? []
  const exists = current.includes(taskId)
  const nextList = exists ? current.filter(id => id !== taskId) : [...current, taskId]
  return {
    ...state,
    dailyTasks: {
      ...state.dailyTasks,
      [dateKey]: nextList,
    },
  }
}

export function toggleFastingDay(
  state: RamadanPrepState,
  dateKey = getCairoDateKey()
): RamadanPrepState {
  const nextFasting = { ...state.fastingDays }
  if (nextFasting[dateKey]) {
    delete nextFasting[dateKey]
  } else {
    nextFasting[dateKey] = true
  }
  return {
    ...state,
    fastingDays: nextFasting,
  }
}

export function computePrepStreak(state: RamadanPrepState, today = new Date()): number {
  let streak = 0
  const cursor = new Date(today.getTime())
  const todayCount = state.dailyTasks[getCairoDateKey(cursor)]?.length ?? 0
  if (todayCount === 0) cursor.setDate(cursor.getDate() - 1)
  while ((state.dailyTasks[getCairoDateKey(cursor)]?.length ?? 0) > 0) {
    streak++
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}
