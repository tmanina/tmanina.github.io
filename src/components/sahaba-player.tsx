"use client"

import { useState } from "react"
import { Heart, Pause, Play, Search } from "lucide-react"
import { normalizeArabic } from "./quran-reader/mushaf-index"
import { EditionHeader, EditionImage } from "./library-edition"
import { sahabaSeries } from "./sahaba-data"
import type { StoryControls } from "./audio-quran"
import s from "./library-edition.module.css"

const groups = ["الكل", "الصحابة", "الصحابيات", "التابعون", "مواقف", "المفضلة"]
function category(title: string) {
  if (title.startsWith("الصحابية")) return "الصحابيات"
  if (title.startsWith("التابعي")) return "التابعون"
  if (title.startsWith("يوم ")) return "مواقف"
  return "الصحابة"
}
export function SahabaPlayer({ player }: { player: StoryControls }) {
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState(groups[0])
  const search = normalizeArabic(query).replace(/ /g, "")
  const items = sahabaSeries.items
    .map((item, index) => ({ ...item, index }))
    .filter(
      (item) =>
        (filter === groups[0] ||
          (filter === "المفضلة" ? player.likes.includes(item.id) : filter === category(item.title))) &&
        normalizeArabic(item.title).replace(/ /g, "").includes(search),
    )
  return (
    <section dir="rtl" className={s.edition}>
      <EditionHeader
        title="حياة الصحابة"
        count={sahabaSeries.items.length + " تسجيلًا صوتيًا"}
        subtitle="سِيَر الصحابة والصحابيات والتابعين"
      />
      <label className={s.search}>
        <Search size={20} />
        <input
          type="search"
          aria-label="بحث في حياة الصحابة"
          placeholder="ابحث بالاسم أو الموقف…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <div className={s.filters}>
        {groups.map((g) => (
          <button key={g} aria-pressed={filter === g} onClick={() => setFilter(g)}>
            {g === "المفضلة" && <Heart size={16} />}
            {g}
            {g === "المفضلة" ? " · " + player.likes.length : ""}
          </button>
        ))}
      </div>
      {!items.length && <p className="p-6 text-center">لا توجد تسجيلات مطابقة</p>}
      <div className={s.grid}>
        {items.map(({ title, id, index, audio }) => {
          const liked = player.likes.includes(id),
            current = player.url === audio,
            playing = current && player.playing
          return (
            <article className={s.card} key={id} data-current={current}>
              <button className={s.row} onClick={() => player.select("sahaba", index)}>
                <span className={s.icon}>{id.toLocaleString("ar-EG")}</span>
                <span className={s.title}>{title}</span>
              </button>
              <div className={s.tools}>
                <button
                  className={s.play}
                  onClick={() => player.select("sahaba", index)}
                  aria-label={(playing ? "إيقاف مؤقت " : "استماع ") + title}
                >
                  {playing ? <Pause size={16} /> : <Play size={16} fill="currentColor" />}
                  {playing ? "إيقاف مؤقت" : current ? "متابعة" : "استماع"}
                </button>
                <div className="flex gap-2">
                  <EditionImage
                    title="حياة الصحابة"
                    text={title}
                    source={"تسجيل صوتي  ·  " + id.toLocaleString("ar-EG")}
                  />
                  <button
                    className={s.heart}
                    aria-label={"تفضيل " + title}
                    aria-pressed={liked}
                    onClick={() => player.favorite(id)}
                  >
                    <Heart size={19} fill={liked ? "currentColor" : "none"} />
                  </button>
                </div>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}
