import { getEgyptDateKey, calculatePrayerTimings } from "@/lib/prayer-timings"
import { resolvePlace, type PrayerCity } from "@/lib/qibla"

// Integer civil days avoid DST gaps when stepping through a month.
const dayMs = 86400000
export const weekdays = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"]
export const lunar = [
  "محرم",
  "صفر",
  "ربيع الأول",
  "ربيع الآخر",
  "جمادى الأولى",
  "جمادى الآخرة",
  "رجب",
  "شعبان",
  "رمضان",
  "شوال",
  "ذو القعدة",
  "ذو الحجة",
]
export const solar = [
  "يناير",
  "فبراير",
  "مارس",
  "أبريل",
  "مايو",
  "يونيو",
  "يوليو",
  "أغسطس",
  "سبتمبر",
  "أكتوبر",
  "نوفمبر",
  "ديسمبر",
]
const formatter = new Intl.DateTimeFormat("en-GB-u-ca-islamic-umalqura", {
  timeZone: "UTC",
  day: "numeric",
  month: "numeric",
  year: "numeric",
})
export const civil = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d) / dayMs
export function egyptToday(zone = "Africa/Cairo") {
  const [d, m, y] = getEgyptDateKey(new Date(), zone).split("-").map(Number)
  return civil(y, m, d)
}
export function parts(n: number, hijri = true) {
  const date = new Date(n * dayMs)
  if (!hijri) return { d: date.getUTCDate(), m: date.getUTCMonth() + 1, y: date.getUTCFullYear() }
  const v = Object.fromEntries(formatter.formatToParts(date).map((x) => [x.type, Number(x.value)]))
  return { d: v.day, m: v.month, y: v.year }
}
export function start(y: number, m: number, hijri = true) {
  if (!hijri) return civil(y, m, 1)
  const target = y * 12 + m - 1
  // Estimate the middle to avoid skipping a short month near a boundary.
  let n = civil(2026, 12, 24) + Math.round((target - 1448 * 12 - 6) * 29.53059)
  for (let i = 0; i < 8; i++) {
    const a = parts(n)
    const delta = target - (a.y * 12 + a.m - 1)
    if (!delta) return n - a.d + 1
    n += Math.round(delta * 29.53) + 15 - a.d
  }
  throw new Error("Hijri date unsupported")
}
export const weekday = (n: number) => weekdays[new Date(n * dayMs).getUTCDay()]
export function label(n: number, hijri = true) {
  const { d, m, y } = parts(n, hijri)
  return d + " " + (hijri ? lunar : solar)[m - 1] + " " + y + (hijri ? " هـ" : "")
}
export function month(n: number, hijri = true) {
  const { d, m, y } = parts(n, hijri)
  const first = n - d + 1
  const last = start(y, m + 1, hijri) - 1
  const a = parts(first, !hijri),
    b = parts(last, !hijri)
  const names = hijri ? solar : lunar
  return {
    first,
    last,
    title: (hijri ? lunar : solar)[m - 1] + " " + y + (hijri ? " هـ" : ""),
    subtitle:
      names[a.m - 1] +
      (a.y !== b.y ? " " + a.y : "") +
      " – " +
      names[b.m - 1] +
      " " +
      b.y +
      (hijri ? "" : " هـ"),
    days: Array.from({ length: last - first + 1 }, (_, i) => first + i),
  }
}
export const prayers = ["الفجر", "الشروق", "الظهر", "العصر", "المغرب", "العشاء"]
export function row(n: number, city: PrayerCity) {
  const g = parts(n, false),
    h = parts(n)
  const values = calculatePrayerTimings([g.d, g.m, g.y].join("-"), resolvePlace(city))
  return {
    n,
    day: weekday(n),
    h: h.d,
    g: g.d + "/" + g.m,
    times: [values.fajr, values.sunrise, values.dhuhr, values.asr, values.maghrib, values.isha],
  }
}
export type Row = ReturnType<typeof row>
export function clock(value: string) {
  if (value === "--:--") return value
  const [h, m] = value.split(":")
  return (Number(h) % 12 || 12) + ":" + m + (Number(h) < 12 ? " ص" : " م")
}
export const groups = ["الكل", "الأعياد والمواسم", "سنن الصيام", "الأيام البيض", "مواسم الخير"]
type Entry = [number, number, number, number, string, string, string]
const annual: Entry[] = [
  [
    1,
    1,
    1,
    21977,
    "رأس السنة الهجرية",
    "بداية شهر محرّم وأول شهور السنة الهجرية.",
    "محرّم من الأشهر الحرم الأربعة.",
  ],
  [
    1,
    9,
    2,
    21976,
    "تاسوعاء",
    "التاسع من شهر محرّم، يسبق يوم عاشوراء.",
    "يمكن صيامه مع يوم عاشوراء.",
  ],
  [
    1,
    10,
    2,
    21972,
    "عاشوراء",
    "اليوم العاشر من محرّم، وفيه نجّى الله موسى وقومه.",
    "يُستحب صيامه، ويُرجى به تكفير ذنوب السنة الماضية.",
  ],
  [
    3,
    12,
    1,
    11192,
    "ذكرى المولد النبوي",
    "التاريخ المشهور لذكرى مولد النبي ﷺ.",
    "فرصة لقراءة السيرة والتأمل في أخلاق النبي ﷺ.",
  ],
  [
    7,
    27,
    1,
    14336,
    "ذكرى الإسراء والمعراج",
    "ذكرى الإسراء بالنبي ﷺ من المسجد الحرام إلى المسجد الأقصى والمعراج إلى السماوات العلا.",
    "فُرضت الصلاة في المعراج. هذا هو التاريخ المشهور للذكرى، وفي تحديد الليلة خلاف.",
  ],
  [
    8,
    15,
    4,
    16719,
    "ليلة النصف من شعبان",
    "تبدأ من مغرب يوم ١٤ شعبان.",
    "اقترب رمضان، تفقّد ما عليك من قضاء الصيام.",
  ],
  [
    9,
    1,
    4,
    21734,
    "بداية شهر رمضان",
    "بداية شهر الصيام والقرآن.",
    "خطّط لورد يومي من القرآن وتابع إعلان ثبوت الهلال.",
  ],
  [
    9,
    21,
    4,
    11079,
    "العشر الأواخر من رمضان",
    "تبدأ ليلة الحادي والعشرين من مغرب يوم ٢٠ رمضان.",
    "تحرّ ليلة القدر في الليالي الوترية من العشر الأواخر.",
  ],
  [
    10,
    1,
    1,
    2316,
    "عيد الفطر",
    "أول أيام شوال بعد تمام رمضان.",
    "من سننه التكبير وصلاة العيد. لا يُصام يوم العيد.",
  ],
  [
    10,
    2,
    2,
    15994,
    "الست من شوال",
    "بداية وقت صيام ستة أيام من شوال بعد العيد.",
    "يجوز تفريق الأيام الستة خلال الشهر.",
  ],
  [
    12,
    1,
    4,
    23929,
    "عشر ذي الحجة",
    "بداية الأيام العشرة الأولى من ذي الحجة.",
    "أكثر من الذكر والتكبير والعمل الصالح.",
  ],
  [
    12,
    9,
    2,
    23981,
    "يوم عرفة",
    "يقف الحجاج بعرفة في اليوم التاسع من ذي الحجة.",
    "يُستحب صيامه لغير الحاج.",
  ],
  [
    12,
    10,
    1,
    20817,
    "عيد الأضحى",
    "يوم النحر، ويليه ثلاثة أيام التشريق.",
    "من شعائره صلاة العيد والأضحية. لا يُصام يوم العيد.",
  ],
  [
    12,
    11,
    1,
    17250,
    "أيام التشريق",
    "الحادي عشر والثاني عشر والثالث عشر من ذي الحجة.",
    "أيام أكل وشرب وذكر لله.",
  ],
]
export function events(year: number) {
  const result: {
    n: number
    group: number
    reference: number
    title: string
    info: string
    note: string
  }[] = []
  for (const y of [year, year + 1]) {
    for (const [m, d, group, reference, title, info, note] of annual)
      result.push({ n: start(y, m) + d - 1, group, reference, title, info, note })
    for (let m = 1; m <= 12; m++) {
      if (m === 9) continue
      const first = start(y, m)
      for (const d of [13, 14, 15]) {
        if (m === 12 && d === 13) continue
        result.push({
          n: first + d - 1,
          group: 3,
          reference: 12420,
          title: "الأيام البيض · " + d + " " + lunar[m - 1],
          info: "سُمّيت الأيام البيض لاكتمال ضوء القمر في لياليها.",
          note: "يُستحب صيام ثلاثة أيام من كل شهر. لا يدخل يوم التشريق في صيام التطوع.",
        })
      }
    }
  }
  return result.sort((a, b) => a.n - b.n)
}
export type Occasion = ReturnType<typeof events>[number]

export function referenceUrl(id: number) {
  return (
    "https://www.dar-alifta.org/ar/" + (id === 2316 ? "fatwaresearch" : "fatwa") + "/details/" + id
  )
}
