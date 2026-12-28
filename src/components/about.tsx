"use client"

import { BookOpen, CalendarDays, ChevronLeft, Compass, Heart, MoonStar, Sunrise } from "lucide-react"
import { PrayerBeads, type Navigate } from "@/components/navigation-shortcuts"
import { TmaninaMark, VerseLandscape } from "@/components/tmanina-mark"
import ed from "./library-edition.module.css"
import ui from "./collection.module.css"

const features = [
  { view: "adhkar-list", label: "أذكار الصباح والمساء", detail: "تابع تكرارات كل ذكر", Icon: Sunrise },
  { view: "prayer-times", label: "مواقيت الصلاة", detail: "اضبط التنبيهات حسب مدينتك", Icon: MoonStar },
  {
    view: "calendar",
    label: "التقويم الإسلامي",
    detail: "تابع التاريخ الهجري والميلادي",
    Icon: CalendarDays,
  },
  { view: "tasbih", label: "المسبحة", detail: "اختر ذكرًا وحدّد هدفك", Icon: PrayerBeads },
]

export function About({ navigate }: { navigate: Navigate }) {
  return (
    <div className={ed.edition}>
      <header className={ed.hero + " " + ui.about}>
        <VerseLandscape />
        <TmaninaMark className="mx-auto size-14 text-[#f6dfad]" />
        <h2>عن طمأنينة</h2>
        <p>رفيقك في الصلاة والذِّكر وقراءة القرآن</p>
      </header>
      <section className={ui.story}>
        <h3 className={ed.title}>من نحن</h3>
        <p>
          نجمع في طمأنينة ما تحتاجه من أول أذكار الصباح إلى ورد المساء. تقرأ وتستمع وتتابع عباداتك اليومية في
          مكان واحد.
        </p>
        <div className={ui.values}>
          <div>
            <h3 className={ed.title}>
              <Compass />
              رؤيتنا
            </h3>
            <p>أن يجد كل مسلم مساحة هادئة تعينه على الانتظام في عباداته.</p>
          </div>
          <div>
            <h3 className={ed.title}>
              <Heart />
              مهمتنا
            </h3>
            <p>أن نقرّب إليك الذِّكر والقراءة بأدوات سهلة تترك لك اختيار وقتك ووردك.</p>
          </div>
        </div>
      </section>
      <h3 className={ui.heading}>يومك مع طمأنينة</h3>
      <div className={ui.list}>
        {features.map(({ view, label, detail, Icon }) => (
          <button className={ui.entry} key={view} onClick={() => navigate(view)}>
            <span className={ed.icon}>
              <Icon size={22} />
            </span>
            <span>
              <strong>{label}</strong>
              <small>{detail}</small>
            </span>
            <ChevronLeft size={17} />
          </button>
        ))}
      </div>
      <footer className={ui.prayer}>
        <h3 className={ed.title}>دعواتكم</h3>
        <p>نسأل الله أن يتقبل منا ومنكم صالح الأعمال، وأن يجعل هذا العمل في ميزان حسناتنا</p>
        <button className={ed.play + " mx-auto mt-4"} onClick={() => navigate("media")}>
          <BookOpen size={18} />
          استكشف المكتبة
        </button>
      </footer>
    </div>
  )
}
