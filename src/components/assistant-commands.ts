import { findMedia, suggestSection, type Destination, type SearchResult } from "./assistant-search"
import { normalizeArabic, SURAH_INDEX } from "./quran-reader/mushaf-index"
import { computeKhatmaSummary, loadKhatmaState } from "@/lib/khatma"
import { loadInitialQiblaLocation } from "@/lib/qibla"
import { calculatePrayerTimings, getEgyptDateKey } from "@/lib/prayer-timings"
import { adjacentDay, prayerClock, prayerInstant } from "@/lib/prayer-night"

export type Recitation = Destination
export type Control = "pause" | "resume" | { minutes: number } | { station: number }
type Command =
  | SearchResult
  | { kind: "open"; view: string; id?: string }
  | { kind: "page"; page?: number }
  | { kind: "audio"; request: { reader: string; surah: number } }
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
  const m = value.match(
    /^(\d+|خمس|عشر|عشرين|تلاتين|ثلاثين) *(دقيقه|دقايق|دقائق|minutes?|min|ساعات|hours?)$/,
  )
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
    .replace(
      /^(?:يا طمانينه |انا (?=عا)|عايزه |عاوزه |please |can you |could you |ممكن |لو سمحت |من فضلك |عايز |عاوز )+/,
      "",
    )
    .replace(/ (لو سمحت|من فضلك|please)$/, "")
    .replace(/^مش عارف (?:ايه|اسمه ايه) /, "")
    .replace(/^(?:تشغللي|تشغلي|تشغل) /, "شغل ")
  if (/^(لا |مش |do not |don.t |dont |متشغل|ما تشغل|ازاي |كيف |هل )/.test(q)) return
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
  if (
    /^((خلي|حول|غير|فعل|شغل)( التطبيق| الثيم)?( للوضع| الوضع)? )?(دارك|ليلي|داكن|dark mode)$/.test(
      q,
    )
  )
    return { kind: "theme", theme: "dark" }
  if (
    /^((خلي|حول|غير|فعل|شغل)( التطبيق| الثيم)?( للوضع| الوضع)? )?(لايت|نهاري|فاتح|light mode)$/.test(
      q,
    )
  )
    return { kind: "theme", theme: "light" }

  const play = /^(?:شغل|سمع|اسمع|play|listen to)(?:ي|لي|ني| لي)? /
  const target = q
    .replace(play, "")
    .replace(/^(?:افتح|وديني|اعرض|روح|هات|جيب|وريني|show me|open)(?:ي|لي| لي)? (?:علي |الي )?/, "")
  if (play.test(q)) {
    if (
      /^(?:ال)?(?:راديو|اذاعه)(?: القران(?: الكريم)?)?(?: من القاهره| القاهره)?$|^radio$/.test(
        target,
      )
    )
      return { kind: "control", action: { station: 0 } }
    if (/^(?:ال)?(?:راديو|اذاعه) المنشاوي$/.test(target))
      return { kind: "control", action: { station: 1 } }
    if (/^(?:ال)?رقيه(?: الشرعيه)?$/.test(target))
      return { kind: "control", action: { station: 2 } }
  }
  if (/^(المصحف|القران|القران الكريم|mushaf)$/.test(target) && !play.test(q))
    return { kind: "page" }
  const page = target.match(/^(?:(?:المصحف|القران|mushaf) )?(?:صفحه|الصفحه|page) (?:رقم )?(\d+)$/)
  if (page)
    return +page[1] >= 1 && +page[1] <= 604
      ? { kind: "page", page: +page[1] }
      : answer("رقم الصفحة من 1 إلى 604.")
  const explicitSurah = /^(سوره|صوره|surah) /.test(target)
  if (play.test(q) || explicitSurah) {
    const parts = target
      .replace(/^(سوره|صوره|surah) (رقم )?/, "")
      .replace(/ لل(منشاوي|حصري|عفاسي|سوديس|شريم)$/, " بصوت ال$1")
      .split(/ (?:بصوت|للقارئ|للشيخ|بقراءه|by) /)
    if (parts.length === 1 && play.test(q)) {
      const named = SURAH_INDEX.find(
        (s) => parts[0].startsWith(s.normalizedName + " ") && s.normalizedName.length >= 3,
      )
      if (named) {
        const suffix = parts[0].slice(named.normalizedName.length + 1)
        const found = findMedia(suffix)
        if (found?.kind === "browse" && "reader" in found.request)
          return { kind: "audio", request: { reader: found.request.reader, surah: named.id } }
      }
    }
    if (parts[0] === "ياسين" || parts[0] === "يا سين") parts[0] = "يس"
    const english: Record<string, string> = {
      kahf: "الكهف",
      maryam: "مريم",
      baqarah: "البقره",
      fatiha: "الفاتحه",
      yaseen: "يس",
      yasin: "يس",
      mulk: "الملك",
      rahman: "الرحمن",
      ikhlas: "الاخلاص",
      nas: "الناس",
      falaq: "الفلق",
      yusuf: "يوسف",
    }
    const title = parts[0].replace(/^al[ -]/, "")
    if (Object.prototype.hasOwnProperty.call(english, title)) parts[0] = english[title]
    const surah = SURAH_INDEX.find(
      (s) => s.normalizedName === parts[0] || String(s.id) === parts[0],
    )
    if (!surah && !explicitSurah && parts.length === 1) {
      const result = findMedia(target)
      if (result) return result
    }
    if (!surah || parts.length > 2)
      return answer("اكتب اسم السورة أو رقمها، مثل «شغّل سورة الكهف بصوت المنشاوي».")
    if (parts[1]) {
      const result = findMedia(parts[1])
      if (result?.kind === "suggest") {
        const choices = result.choices.flatMap((item) =>
          "reader" in item.request
            ? [{ ...item, request: { reader: item.request.reader, surah: surah.id } }]
            : [],
        )
        if (choices.length) return { kind: "suggest", choices }
      }
      if (
        result?.kind === "browse" &&
        "reader" in result.request &&
        (/[a-z]/.test(parts[1]) || /^(القارئ|الشيخ) /.test(parts[1]))
      )
        parts[1] = result.request.reader
    }
    return play.test(q) || parts[1]
      ? { kind: "audio", request: { surah: surah.id, reader: parts[1] || "" } }
      : { kind: "page", page: surah.page }
  }
  const section = sections.find(([pattern]) => pattern.test(target))
  if (
    !section ||
    section[2] === "mushaf-tafsir" ||
    section[2] === "prophets" ||
    section[2] === "audio"
  ) {
    const result = findMedia(target)
    if (result) return result
  }
  if (section) return { kind: "open", view: section[1], id: section[2] }
  return suggestSection(target)
}
