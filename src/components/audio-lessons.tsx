import { useBackStep } from "@/components/use-back-step"
import { useState } from "react"
import { ArrowRight, BookOpen, ChevronLeft, Heart, Pause, Play, Search } from "lucide-react"
import { normalizeArabic } from "./quran-reader/mushaf-index"
import extra from "./additional-lessons.json"
import index from "./lesson-index.json"
import s from "./recitation.module.css"

// Titles and streams verified against binbaz.org.sa series 29, 9, 92 and islamhouse.com/ar/audios/{id}.
const speaker = "الشيخ عبد العزيز بن باز"
const categories = [
  "الكل",
  "تفسير القرآن الكريم",
  "السيرة النبوية",
  "قصص الأنبياء",
  "الحديث والشروح",
  "المتون العلمية",
  "الدروس والمواعظ",
]
const sha = "الشيخ محمد متولي الشعراوي"
const archive = "https://archive.org/details/www.arabp2p.com_202506"
const islam = "https://islamhouse.com/ar/audios/"
export const courses = [
  {
    name: "شرح رياض الصالحين",
    about: "من أبواب الإخلاص والنية والمواظبة على العمل الصالح.",
    id: 29,
    speaker,
    items: index[0],
    category: categories[4],
    source: "https://binbaz.org.sa/audios/kind/1",
  },
  {
    name: "تفسير سورة البقرة",
    about: "مجالس في تفسير القرآن العظيم لابن كثير، من فضل سورة البقرة إلى تفسير آياتها.",
    id: 9,
    speaker,
    items: index[1],
    category: categories[1],
    source: "https://binbaz.org.sa/audios/kind/1",
  },
  {
    name: "شرح صحيح مسلم",
    about: "مختارات من الشرح الأول، تشمل أحاديث في الصدقة والصيام والحج.",
    id: 92,
    speaker,
    items: index[2],
    category: categories[4],
    source: "https://binbaz.org.sa/audios/kind/1",
  },
  {
    name: "متون ودروس صوتية",
    about: "مختارات من المتون العلمية في الحديث والتجويد والعقيدة واللغة العربية.",
    id: 2842940,
    items: index[3],
    category: categories[5],
    source: islam + "ar/1?sort=date",
    speaker: "الشيخ عبد المحسن بن محمد القاسم",
  },
  {
    name: "قصص الأنبياء",
    speaker: sha,
    about: "من قصة آدم عليه السلام إلى عيسى عليه السلام، في مجالس صوتية للشيخ الشعراوي.",
    items: extra[0],
    id: 14001,
    category: categories[3],
    source: archive,
  },
  {
    name: "دروس وخواطر الشيخ الشعراوي",
    speaker: sha,
    about: "مختارات في الحج والقضاء والقدر والإعجاز في القرآن.",
    items: extra[1],
    id: 14002,
    category: categories[6],
    source: archive,
  },
  {
    name: "الشمائل المحمدية",
    speaker: "الإمام الترمذي",
    about: "قراءة صوتية في صفات النبي ﷺ وأخلاقه وآدابه.",
    items: extra[2],
    id: 424462,
    category: categories[4],
    source: islam + "424462/",
  },
  {
    name: "صحيح السيرة النبوية",
    speaker: "إبراهيم محمد العلي",
    about: "الكتاب المسموع في سيرة النبي ﷺ في سبعة أجزاء.",
    items: extra[3],
    id: 2805375,
    category: categories[2],
    source: islam + "2805375/",
  },
  {
    name: "متون الشيخ ياسر سلامة",
    speaker: "الشيخ ياسر سلامة",
    about: "العقيدة الطحاوية وسلّم الوصول والشاطبية وتحفة الأطفال.",
    items: extra[4],
    id: 8322,
    category: categories[5],
    source: "https://islamhouse.com/ar/author/8322",
  },
]
export type Lesson = { course: number; index: number }
export function AudioLessons({
  initialCourseId,
  active,
  playing,
  onSelect,
  back,
}: {
  initialCourseId?: number
  active: Lesson | null
  playing: boolean
  onSelect: (item: Lesson) => void
  back: () => void
}) {
  const [filter, setFilter] = useState(categories[0])
  const visible = courses
    .map((_, i) => i)
    .sort((a, b) => Number(courses[b].speaker === sha) - Number(courses[a].speaker === sha))
    .map((i) => ({ c: courses[i], i }))
    .filter(
      ({ c }) =>
        filter === categories[0] ||
        c.category === filter ||
        (filter === "إسلام هاوس" && c.source.startsWith("https://islamhouse.com/")),
    )
  const [selected, choose] = useState<number | null>(() => {
    if (initialCourseId === undefined) return active?.course ?? null
    const i = courses.findIndex(c => c.id === initialCourseId)
    return i < 0 ? null : i
  })
  const [query, search] = useState("")
  const [likes, setLikes] = useState<number[]>(() => {
    try {
      const a = JSON.parse(localStorage.getItem("liked-lesson-series") || "[]")
      return Array.isArray(a) ? a : []
    } catch {
      return []
    }
  })
  const course = selected === null ? null : courses[selected]
  useBackStep(!!course, () => { choose(null); search("") })
  const matches = course?.items
    .map((item, i) => ({ ...item, i }))
    .filter((item) => normalizeArabic(item.title).includes(normalizeArabic(query)))
  return (
    <>
      <div className={s.filters}>
        {[...categories, "إسلام هاوس"].map((value) => (
          <button
            key={String(value)}
            className="grow"
            aria-pressed={filter === value}
            onClick={() => {
              setFilter(value)
              choose(null)
              search("")
            }}
          >
            <BookOpen size={16} />
            {value}
          </button>
        ))}
      </div>
      <div className={s.heading}>
        <button
          aria-label={course ? "رجوع للسلاسل" : "رجوع للمكتبة"}
          onClick={() => {
            if (course) {
              choose(null)
              search("")
            } else back()
          }}
        >
          <ArrowRight />
        </button>
        <div className={s.copy}>
          <h2>{course?.name || (filter === categories[0] ? "سلاسل مختارة" : filter)}</h2>
          <p>{course?.speaker || "اختر سلسلة للاستماع إلى دروسها"}</p>
        </div>
        <span className={s.symbol}>{course ? course.items.length : visible.length}</span>
      </div>
      {course && (
        <label className={s.search}>
          <Search />
          <input
            type="search"
            placeholder="ابحث في دروس السلسلة"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
      )}
      <div className={s.list}>
        {!course
          ? visible
              .sort((a, b) => Number(likes.includes(b.c.id)) - Number(likes.includes(a.c.id)))
              .map(({ c, i }) => {
                const liked = likes.includes(c.id)
                return (
                  <article key={c.id} data-fav={liked}>
                    <button className={s.item} onClick={() => choose(i)}>
                      <span className={s.symbol}>
                        <BookOpen size={20} />
                      </span>
                      <div className={s.copy}>
                        <h3>{c.name}</h3>
                        <small>{c.items.length} تسجيل</small>
                        <small>{c.speaker.replace("الشيخ ", "")}</small>
                      </div>
                      <ChevronLeft size={16} />
                    </button>
                    <button
                      className={s.heart}
                      aria-label={"تفضيل " + c.name}
                      aria-pressed={liked}
                      onClick={() => {
                        const ids = liked ? likes.filter((x) => x !== c.id) : [...likes, c.id]
                        setLikes(ids)
                        try {
                          localStorage.setItem("liked-lesson-series", JSON.stringify(ids))
                        } catch {}
                      }}
                    >
                      <Heart />
                    </button>
                    <p className="basis-full px-2 pb-3">{c.about}</p>
                  </article>
                )
              })
          : matches?.map(({ id, title, i }) => {
              const current = active?.course === selected && active?.index === i
              return (
                <article key={id} data-current={current}>
                  <button
                    className={s.item}
                    onClick={() => onSelect({ course: selected!, index: i })}
                  >
                    <span className={s.symbol}>
                      {current && playing ? <Pause size={18} /> : <Play size={18} />}
                    </span>
                    <div className={s.copy}>{title}</div>
                  </button>
                </article>
              )
            })}
      </div>
      {matches?.length === 0 && <p>لا توجد دروس مطابقة.</p>}
      {course && (
        <a
          className="block py-4 text-center underline"
          target="_blank"
          rel="noopener noreferrer"
          href={course.source}
        >
          مصدر التسجيلات
        </a>
      )}
    </>
  )
}
