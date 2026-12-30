import { normalizeArabic, SURAH_INDEX } from "./quran-reader/mushaf-index"
import { computeKhatmaSummary, loadKhatmaState } from "@/lib/khatma"
import { loadInitialQiblaLocation } from "@/lib/qibla"
import { calculatePrayerTimings, getEgyptDateKey } from "@/lib/prayer-timings"
import { adjacentDay, prayerClock, prayerInstant } from "@/lib/prayer-night"

export type Recitation = { surah: number; reader: string }
export type Control = "pause" | "resume" | { minutes: number } | { station: number }
type Command =
  | { kind: "open"; view: string; id?: string }
  | { kind: "page"; page?: number }
  | { kind: "audio"; request: Recitation }
  | { kind: "control"; action: Control }
  | { kind: "theme"; theme: "light" | "dark" }
  | { kind: "answer"; text: string }

const sections: [RegExp, string, string?][] = [
  [/^(اذكار|ورد) (الصباح|الصبح)$|^morning adhkar$/, "adhkar-list", "morning"],
  [/^(اذكار|ورد) (المساء|المسا)|^evening adhkar$/, "adhkar-list", "evening"],
  [/^اذكار النوم|^bedtime adhkar$/, "adhkar-list", "sleep"],
  [/^اذكار بعد الصلاه/, "adhkar-list", "prayer"],
  [/^(ال)?اذكار$|^adhkar$/, "adhkar-list"],
  [/^(ال)?قبله$|^qibla$/, "qibla"],
  [/^(ال)?(سبحه|مسبحه|تسبيح)$|^tasbih$/, "tasbih"],
  [/^(ال)?(مواقيت|مواعيد|اوقات)( الصلاه)?$|^prayer times$/, "prayer-times"],
  [/^(ال)?ختمه|^وردي$|^khatma$/, "khatma"],
  [/^(ال)?تقويم|^calendar$/, "calendar"],
  [/^(ال)?(تذكيرات|تنبيهات)|^reminders$/, "reminder-center"],
  [/^(ال)?نشاط|^احصائيات|^activity$/, "dashboard"],
  [/^(ال)?اعدادات|^settings$/, "settings"],
  [/^(ال)?رئيسيه|^home$/, "home"],
  [/^(ال)?مكتبه|^library$/, "media"],
  [/^(ال)?(تلاوات|قراء)|^recitations$/, "media", "audio"],
  [/^(ال)?(راديو|اذاع)|^radio$/, "media", "radio"],
  [/^(ال)?رقيه|^ruqyah$/, "media", "ruqyah"],
  [/^اسماء الله/, "media", "asmaa"],
  [/^(ال)?سنن/, "media", "sunnah"],
  [/^(ال)?ادعيه|^dua$/, "media", "dua"],
  [/^(ال)?احاديث|^hadith$/, "media", "hadiths"],
  [/^قصص الانبياء/, "media", "prophets"],
  [/^(قصص )?الصحابه/, "media", "sahaba"],
  [/^(ال)?بودكاست|^podcast$/, "media", "podcast"],
  [/^(ال)?بث المباشر/, "media", "live"],
  [/^(ال)?تفسير/, "media", "mushaf-tafsir"],
]
const prayers = { فجر: "fajr", ظهر: "dhuhr", عصر: "asr", مغرب: "maghrib", عشاء: "isha" } as const
function answer(text: string): Command {
  return { kind: "answer", text }
}

function prayerAnswer(name: keyof typeof prayers, now: Date) {
  const city = loadInitialQiblaLocation()
  const day = getEgyptDateKey(now, city.timeZone)
  for (const date of [day, adjacentDay(day, 1)]) {
    const clock = calculatePrayerTimings(date, city)[prayers[name]]
    const minutes = Math.ceil((prayerInstant(date, clock, city.timeZone) - now.getTime()) / 60000)
    if (minutes >= 0)
      return answer(
        `${city.label} · ال${name} ${date === day ? "اليوم" : "غدًا"} ${prayerClock(clock)}. المتبقي ${Math.floor(minutes / 60)} س و${minutes % 60} د حسب الحساب المحلي.`,
      )
  }
  return answer("تعذّر حساب الموعد في موقعك الحالي.")
}

function duration(value: string) {
  const known: Record<string, number> = {
    "ربع ساعه": 15,
    "تلت ساعه": 20,
    "ثلث ساعه": 20,
    "نص ساعه": 30,
    "نصف ساعه": 30,
    ساعه: 60,
    "ساعه ونص": 90,
    ساعتين: 120,
    "half an hour": 30,
  }
  if (Object.prototype.hasOwnProperty.call(known, value)) return known[value]
  const m = value.match(/^(\d+|خمس|عشر|عشرين|تلاتين|ثلاثين) *(دقيقه|دقايق|دقائق|minutes?|min|ساعات|hours?)$/)
  if (!m) return 0
  const words: Record<string, number> = { خمس: 5, عشر: 10, عشرين: 20, تلاتين: 30, ثلاثين: 30 }
  return (words[m[1]] || Number(m[1])) * (/ساعات|hour/.test(m[2]) ? 60 : 1)
}

export function parseCommand(input: string, now = new Date()): Command | undefined {
  const q = normalizeArabic(
    input
      .toLowerCase()
      .replace(/[٠-٩۰-۹]/g, (d) => String(d.charCodeAt(0) & 15))
      .replace(/[ـ؟،!.?,]/g, ""),
  )
    .replace(/^(?:يا طمانينه |ممكن |لو سمحت |من فضلك |عايز |عاوز )+/, "")
    .replace(/ (لو سمحت|من فضلك)$/, "")
  if (/^(لا |مش |متشغل|ما تشغل|ازاي |كيف |هل )/.test(q)) return
  if (/^(فين وصلت|وصلت (لفين|فين|لكام)|انا فين|تقدم|باقي كام).*ختم/.test(q)) {
    const summary = computeKhatmaSummary(loadKhatmaState(), now)
    return answer(
      summary.remainingCount
        ? `قرأت ${summary.readCount} من 604 صفحة (${summary.overallPercent}٪). الصفحة التالية ${summary.nextUnreadPage}.`
        : "أتممت الختمة بحمد الله.",
    )
  }
  const prayer = q.match(
    /^(?:فاضل كام علي|باقي (?:كام|قد ايه) علي|كم باقي علي|امتي|موعد|ميعاد) (?:صلاه |اذان )?(?:ال)?(فجر|ظهر|عصر|مغرب|عشاء)$/,
  )
  if (prayer) return prayerAnswer(prayer[1] as keyof typeof prayers, now)
  const timer = q.match(
    /^(?:(?:وقف|اقفل|اوقف|اطفي)(?: الصوت| الراديو| التلاوه)? بعد|(?:اضبط |ظبط |اعمل )?(?:ال)?مؤقت(?: النوم)?(?: لمده)?|stop after) (.+)$/,
  )
  if (timer) {
    const minutes = duration(timer[1])
    return minutes > 0 && minutes <= 1440
      ? { kind: "control", action: { minutes } }
      : answer("حدّد مدة من دقيقة إلى 1440 دقيقة، مثل «وقف بعد نص ساعة».")
  }
  if (/^(الغي? (ال)?مؤقت|cancel timer)$/.test(q)) return { kind: "control", action: { minutes: 0 } }
  if (/^((وقف|اقفل|اوقف|اطفي)( الصوت| الراديو| التلاوه| التشغيل)?|stop|pause)$/.test(q))
    return { kind: "control", action: "pause" }
  if (/^((كمل|استكمل|استئناف)( الصوت| التلاوه| التشغيل)?|resume)$/.test(q))
    return { kind: "control", action: "resume" }
  if (/^((خلي|حول|غير|فعل|شغل)( التطبيق| الثيم)?( للوضع| الوضع)? )?(دارك|ليلي|داكن|dark mode)$/.test(q))
    return { kind: "theme", theme: "dark" }
  if (/^((خلي|حول|غير|فعل|شغل)( التطبيق| الثيم)?( للوضع| الوضع)? )?(لايت|نهاري|فاتح|light mode)$/.test(q))
    return { kind: "theme", theme: "light" }

  const play = /^(?:شغل|سمع|اسمع|play)(?:ي|لي|ني| لي)? /
  const target = q.replace(play, "").replace(/^(?:افتح|وديني|اعرض|روح|open)(?:ي|لي| لي)? (?:علي |الي )?/, "")
  if (play.test(q)) {
    if (/^(?:ال)?(?:راديو|اذاعه)(?: القران(?: الكريم)?)?(?: من القاهره| القاهره)?$|^radio$/.test(target))
      return { kind: "control", action: { station: 0 } }
    if (/^(?:ال)?(?:راديو|اذاعه) المنشاوي$/.test(target)) return { kind: "control", action: { station: 1 } }
    if (/^(?:ال)?رقيه(?: الشرعيه)?$/.test(target)) return { kind: "control", action: { station: 2 } }
  }
  if (/^(المصحف|القران|القران الكريم|mushaf)$/.test(target) && !play.test(q)) return { kind: "page" }
  const page = target.match(/^(?:(?:المصحف|القران|mushaf) )?(?:صفحه|الصفحه|page) (?:رقم )?(\d+)$/)
  if (page)
    return +page[1] >= 1 && +page[1] <= 604 ? { kind: "page", page: +page[1] } : answer("رقم الصفحة من 1 إلى 604.")
  if (play.test(q) || /^(سوره|صوره|surah) /.test(target)) {
    const parts = target
      .replace(/^(سوره|صوره|surah) (رقم )?/, "")
      .replace(/ لل(منشاوي|حصري|عفاسي|سوديس|شريم)$/, " بصوت ال$1")
      .split(/ (?:بصوت|للقارئ|للشيخ|بقراءه|by) /)
    if (parts[0] === "ياسين" || parts[0] === "يا سين") parts[0] = "يس"
    const surah = SURAH_INDEX.find((s) => s.normalizedName === parts[0] || String(s.id) === parts[0])
    if (!surah || parts.length > 2) return answer("اكتب اسم السورة أو رقمها، مثل «شغّل سورة الكهف بصوت المنشاوي».")
    return play.test(q) || parts[1]
      ? { kind: "audio", request: { surah: surah.id, reader: parts[1] || "" } }
      : { kind: "page", page: surah.page }
  }
  const section = sections.find(([pattern]) => pattern.test(target))
  if (section) return { kind: "open", view: section[1], id: section[2] }
}
