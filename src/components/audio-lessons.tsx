import { useState } from "react"
import { ArrowRight, BookOpen, ChevronLeft, Heart, Pause, Play, Search } from "lucide-react"
import { normalizeArabic } from "./quran-reader/mushaf-index"
import index from "./lesson-index.json"
import s from "./recitation.module.css"

// Titles and streams verified against binbaz.org.sa series 29, 9, 92 and islamhouse.com/ar/audios/{id}.
const speaker = "الشيخ عبد العزيز بن باز"
export const courses = [
  {
    name: "شرح رياض الصالحين",
    about: "من أبواب الإخلاص والنية والمواظبة على العمل الصالح.",
    id: 29,
    speaker,
    items: index[0],
  },
  {
    name: "تفسير سورة البقرة",
    about: "مجالس في تفسير القرآن العظيم لابن كثير، من فضل سورة البقرة إلى تفسير آياتها.",
    id: 9,
    speaker,
    items: index[1],
  },
  {
    name: "شرح صحيح مسلم",
    about: "مختارات من الشرح الأول، تشمل أحاديث في الصدقة والصيام والحج.",
    id: 92,
    speaker,
    items: index[2],
  },
  {
    name: "متون ودروس صوتية",
    about: "مختارات من المتون العلمية في الحديث والتجويد والعقيدة واللغة العربية.",
    id: 2842940,
    items: index[3],
    speaker: "الشيخ عبد المحسن بن محمد القاسم",
  },
]
export type Lesson = { course: number; index: number }
export function AudioLessons({
  active,
  playing,
  onSelect,
  back,
}: {
  active: Lesson | null
  playing: boolean
  onSelect: (item: Lesson) => void
  back: () => void
}) {
  const [house, setHouse] = useState(active?.course === 3)
  const [selected, choose] = useState<number | null>(active?.course ?? null)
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
  const matches = course?.items
    .map((item, i) => ({ ...item, i }))
    .filter((item) => normalizeArabic(item.title).includes(normalizeArabic(query)))
  return (
    <>
      <div className={s.filters}>
        {[false, true].map((value) => (
          <button
            key={String(value)}
            className="grow"
            aria-pressed={house === value}
            onClick={() => {
              setHouse(value)
              choose(null)
              search("")
            }}
          >
            <BookOpen size={16} />
            {value ? "إسلام هاوس" : "سلاسل مختارة"}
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
          <h2>{course?.name || (house ? "صوتيات إسلام هاوس" : "سلاسل مختارة")}</h2>
          <p>
            {course
              ? course.speaker
              : house
                ? courses[3].speaker
                : "من المكتبة الصوتية للشيخ ابن باز"}
          </p>
        </div>
        <span className={s.symbol}>
          {course ? course.items.length : house ? index[3].length : 3}
        </span>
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
          ? courses
              .map((c, i) => ({ c, i }))
              .sort((a, b) => Number(likes.includes(b.c.id)) - Number(likes.includes(a.c.id)))
              .map(({ c, i }) => {
                if (house !== (i === 3)) return null
                const liked = likes.includes(c.id)
                return (
                  <article key={c.id} data-fav={liked}>
                    <button className={s.item} onClick={() => choose(i)}>
                      <span className={s.symbol}>
                        <BookOpen size={20} />
                      </span>
                      <div className={s.copy}>
                        <h3>{c.name}</h3>
                        <small>{c.items.length} درسًا</small>
                        <small>{house ? "القاسم" : "ابن باز"}</small>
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
      <a
        className="block py-4 text-center underline"
        target="_blank"
        rel="noopener noreferrer"
        href={
          house
            ? "https://islamhouse.com/ar/audios/ar/1?sort=date"
            : "https://binbaz.org.sa/audios/kind/1"
        }
      >
        {house ? "كل الصوتيات على إسلام هاوس" : "المكتبة الصوتية الكاملة على موقع الشيخ"}
      </a>
    </>
  )
}
