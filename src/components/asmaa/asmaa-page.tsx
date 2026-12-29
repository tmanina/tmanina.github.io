"use client"
import { useBackStep } from "@/components/use-back-step"
import { EditionHeader, EditionImage, EditionToast } from "../library-edition"
import ui from "../reading.module.css"
import {
  Search,
  Heart,
  ArrowRight,
  BookOpen,
  Plus,
  RotateCcw,
  Share2,
  ExternalLink,
  Sparkles,
  Layers,
} from "lucide-react"
import s from "../library-edition.module.css"
import { normalizeArabic } from "../quran-reader/mushaf-index"

import * as React from "react"
import { asmaaData } from "./asmaa-data"
import type { AsmaaItem } from "./asmaa-data"

const trustedSources = [
  {
    title: "شرح حديث: إن لله تسعة وتسعين اسمًا",
    publisher: "الدرر السنية",
    href: "https://dorar.net/hadith/sharh/113822",
  },
  {
    title: "صحة حديث: إن لله تسعة وتسعين اسمًا",
    publisher: "موقع الشيخ ابن باز",
    href: "https://binbaz.org.sa/fatwas/8972/%D9%85%D8%A7-%D8%B5%D8%AD%D8%A9-%D8%AD%D8%AF%D9%8A%D8%AB-%D8%A7%D9%86-%D9%84%D9%84%D9%87-%D8%AA%D8%B3%D8%B9%D8%A9-%D9%88%D8%AA%D8%B3%D8%B9%D9%8A%D9%86-%D8%A7%D8%B3%D9%85%D8%A7",
  },
  {
    title: "أسماء الله الحسنى لا تنحصر بعدد معين",
    publisher: "إسلام ويب",
    href: "https://www.islamweb.net/ar/fatwa/97032/%D8%A3%D8%B3%D9%85%D8%A7%D8%A1-%D8%A7%D9%84%D9%84%D9%87-%D8%A7%D9%84%D8%AD%D8%B3%D9%86%D9%89-%D9%84%D8%A7-%D8%AA%D9%86%D8%AD%D8%B5%D8%B1-%D8%A8%D8%B9%D8%AF%D8%AF-%D9%85%D8%B9%D9%8A%D9%86",
  },
]

const explanationPrinciples = [
  {
    title: "الإحصاء ليس عدًّا فقط",
    body: "يدخل في إحصاء الأسماء حفظها، وفهم معانيها، وتدبر آثارها، والعمل بما تقتضيه من تعظيم الله ودعائه بها.",
  },
  {
    title: "الأسماء باب معرفة الله",
    body: "كل اسم من أسماء الله يدل على كمال يليق بالله سبحانه، فيزداد به العبد تعظيمًا ومحبة ورجاء وخوفًا.",
  },
  {
    title: "الدعاء بها من العمل بها",
    body: "من الانتفاع بالاسم أن يدعو العبد ربه به دعاء يناسب معناه، مع الأدب والافتقار وحسن الظن بالله.",
  },
]

function buildNameInsights(item: AsmaaItem) {
  return [
    {
      title: "المعنى العقدي",
      body: `يدل اسم ${item.name} على معنى من معاني الكمال لله تعالى: ${item.meaning}. وهذا المعنى يثبت لله على وجه يليق بجلاله، بلا تشبيه ولا تمثيل ولا نقص.`,
    },
    {
      title: "أثر الإيمان بالاسم",
      body: "كلما فهم العبد هذا الاسم ازداد قلبه تعلقًا بالله، واستحضر أن أمره كله بيد ربه، فيظهر أثر ذلك في الدعاء والتوكل وحسن العبادة.",
    },
    {
      title: "تأمل عملي",
      body: item.verse
        ? `اقرأ الشاهد القرآني المرتبط بهذا الاسم، ثم اسأل نفسك: ما الصفة التي يعرّفني الله بها هنا؟ وكيف يظهر أثرها في عبادتي وسلوكي اليوم؟`
        : "تأمل المعنى المختصر، ثم اربطه بموقف عملي من يومك: دعاء، شكر، صبر، توبة، أو حسن توكل.",
    },
    {
      title: "دعاء مناسب",
      body: `اللهم إني أسألك باسمك ${item.name} أن تملأ قلبي بمعرفتك وتعظيمك، وأن تجعلني ممن يدعوك بأسمائك الحسنى ويعمل بما يرضيك.`,
    },
  ]
}

function getFavs(): number[] {
  try {
    const raw = localStorage.getItem("asmaa-favorites")
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function toggleFav(id: number): number[] {
  const favs = getFavs()
  const idx = favs.indexOf(id)
  const next = idx === -1 ? [...favs, id] : favs.filter((f) => f !== id)
  localStorage.setItem("asmaa-favorites", JSON.stringify(next))
  return next
}

const TASBIH_KEY = "asmaa-tasbih"

function getCounts(): Record<number, number> {
  try {
    const raw = localStorage.getItem(TASBIH_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

function incrementCount(id: number): Record<number, number> {
  const counts = getCounts()
  counts[id] = (counts[id] || 0) + 1
  localStorage.setItem(TASBIH_KEY, JSON.stringify(counts))
  return { ...counts }
}

function resetCount(id: number): Record<number, number> {
  const counts = getCounts()
  delete counts[id]
  localStorage.setItem(TASBIH_KEY, JSON.stringify(counts))
  return { ...counts }
}

export function AsmaaPage({ onBack }: { onBack: () => void }) {
  const [selected, setSelected] = React.useState<AsmaaItem | null>(null)
  const previousScroll = React.useRef<number | null>(null)
  const [favs, setFavs] = React.useState<number[]>([])
  const [showFavsOnly, setShowFavsOnly] = React.useState(false)
  const [query, setQuery] = React.useState("")

  React.useEffect(() => {
    if (!selected) {
      setFavs(getFavs())
      if (previousScroll.current !== null) window.scrollTo({ top: previousScroll.current, behavior: "instant" })
    } else window.scrollTo({ top: 0, behavior: "instant" })
  }, [selected])

  useBackStep(!!selected, () => setSelected(null))
  if (selected)
    return (
      <div className={s.edition}>
        <AsmaaDetail item={selected} onBack={() => setSelected(null)} />
      </div>
    )

  const normalizedQuery = normalizeArabic(query).toLowerCase()
  const filtered = normalizedQuery
    ? asmaaData.filter((item) => {
        return (
          normalizeArabic(item.name).includes(normalizedQuery) ||
          String(item.id) === normalizedQuery ||
          normalizeArabic(item.meaning).includes(normalizedQuery) ||
          item.transliteration.toLowerCase().includes(normalizedQuery)
        )
      })
    : asmaaData
  const display = showFavsOnly ? filtered.filter((a) => favs.includes(a.id)) : filtered

  return (
    <div className={s.edition + " space-y-5"}>
      <button className={ui.back} onClick={onBack}>
        <ArrowRight size={17} />
        رجوع للمكتبة
      </button>
      <EditionHeader
        title="أسماء الله الحسنى"
        count={asmaaData.length + " اسمًا · " + favs.length + " في المفضلة"}
        subtitle="اختر اسمًا لتقرأ معناه وتتأمل دلالته."
      />
      <label className={s.search}>
        <Search size={18} />
        <input
          type="search"
          placeholder="ابحث بالاسم أو المعنى أو الرقم…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <div className={s.filters}>
        <button aria-pressed={!showFavsOnly} onClick={() => setShowFavsOnly(false)}>
          الكل · {filtered.length}
        </button>
        <button aria-pressed={showFavsOnly} onClick={() => setShowFavsOnly(true)}>
          <Heart size={17} />
          المفضلة · {filtered.filter((a) => favs.includes(a.id)).length}
        </button>
      </div>
      {showFavsOnly && !favs.length ? (
        <div className="rounded-2xl border border-dashed border-border bg-card py-12 text-center text-muted-foreground">
          <i className="fas fa-heart-crack text-4xl mb-3 block" />
          <p>لم تضف أسماء إلى المفضلة بعد</p>
        </div>
      ) : display.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card py-12 text-center text-muted-foreground">
          <i className="fas fa-magnifying-glass text-4xl mb-3 block" />
          <p>لا توجد نتائج مطابقة لهذا البحث</p>
        </div>
      ) : (
        <div className={s.names}>
          {display.map((item) => (
            <button
              className={s.name}
              key={item.id}
              onClick={() => {
                previousScroll.current = window.scrollY
                setSelected(item)
              }}
            >
              <span className={s.tag}>
                {item.id}
                {favs.includes(item.id) && <Heart size={14} fill="currentColor" />}
              </span>
              <strong>{item.name}</strong>
              <small dir="ltr">{item.transliteration}</small>
              <p>{item.meaning}</p>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function AsmaaDetail({ item, onBack }: { item: AsmaaItem; onBack: () => void }) {
  const [count, setCount] = React.useState(0)
  const [favs, setFavs] = React.useState<number[]>([])
  const [notice, setNotice] = React.useState<"copied" | "failed" | null>(null)

  React.useEffect(() => {
    const counts = getCounts()
    setCount(counts[item.id] || 0)
    setFavs(getFavs())
  }, [item.id])

  const handleCount = () => {
    const next = incrementCount(item.id)
    setCount(next[item.id] || 0)
  }

  const handleReset = () => {
    const next = resetCount(item.id)
    setCount(next[item.id] || 0)
  }

  const isFav = favs.includes(item.id)

  const handleFav = () => {
    const next = toggleFav(item.id)
    setFavs(next)
  }

  const shareText = `﷽\n${item.name} (${item.transliteration})\n${item.meaning}\n${item.verse || ""}\n\nمن أسماء الله الحسنى - تطبيق طمأنينة`

  const handleShare = async () => {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: item.name, text: shareText })
        return
      } catch (error) {
        if ((error as Error).name === "AbortError") return
      }
    }
    try {
      await navigator.clipboard.writeText(shareText)
      setNotice("copied")
    } catch {
      setNotice("failed")
    }
  }

  const nameInsights = buildNameInsights(item)

  return (
    <div className={ui.stack}>
      <div className={ui.between}>
        <button className={ui.back} onClick={onBack}>
          <ArrowRight size={17} />
          رجوع للأسماء
        </button>
        <div className={ui.icons}>
          <button
            className={s.heart}
            onClick={handleFav}
            aria-label={isFav ? "إزالة من المفضلة" : "أضف إلى المفضلة"}
            aria-pressed={isFav}
          >
            <Heart size={19} fill={isFav ? "currentColor" : "none"} />
          </button>
          <EditionImage title="أسماء الله الحسنى" text={item.name} source={item.meaning} />
          <button className={s.heart} onClick={handleShare} aria-label="مشاركة">
            <Share2 size={18} />
          </button>
        </div>
      </div>
      <header className={s.hero + " " + ui.nameHero}>
        <div className={ui.ordinal}>
          أسماء الله الحسنى · {item.id} من {asmaaData.length}
        </div>
        <h2>{item.name}</h2>
        <span lang="en" dir="ltr">
          {item.transliteration}
        </span>
        <p>{item.meaning}</p>
      </header>
      <div className={ui.columns}>
        <div className={ui.stack}>
          {item.verse && (
            <section className={ui.paper}>
              <h3>
                <BookOpen />
                شاهد من القرآن
              </h3>
              <p className={ui.witness}>{item.verse}</p>
            </section>
          )}
          <div className={ui.counter}>
            <button onClick={handleCount} aria-label="تسبيحة">
              <Plus size={20} />
              تسبيحة <b aria-live="polite">{count}</b>
            </button>
            <button onClick={handleReset} disabled={!count} aria-label="إعادة ضبط عدد التسبيح">
              <RotateCcw size={19} />
            </button>
          </div>
          <section className={ui.paper}>
            <h3>
              <Layers />
              شرح أعمق للاسم
            </h3>
            {nameInsights.map((insight, i) => (
              <div className={ui.insight} key={insight.title}>
                <h4>
                  <span>{i + 1}</span>
                  {insight.title}
                </h4>
                <p>{insight.body}</p>
              </div>
            ))}
          </section>
        </div>
        <aside className={ui.stack}>
          <section className={ui.paper}>
            <h3>
              <Sparkles />
              طريقة الانتفاع
            </h3>
            <p className={ui.description}>
              المقصود بإحصاء أسماء الله ليس مجرد العد فقط، بل حفظها وفهم معانيها والعمل بما تقتضيه من تعظيم
              الله ودعائه بها.
            </p>
            <details className={ui.fold}>
              <summary>منهج موثوق في الفهم</summary>
              {explanationPrinciples.map((principle) => (
                <div key={principle.title} className={ui.insight}>
                  <h4>{principle.title}</h4>
                  <p>{principle.body}</p>
                </div>
              ))}
            </details>
          </section>
          <section className={ui.paper}>
            <h3>
              <BookOpen />
              مصادر موثوقة
            </h3>
            {trustedSources.map((source) => (
              <a
                key={source.href}
                href={source.href}
                target="_blank"
                rel="noopener noreferrer"
                className={ui.link}
              >
                <span>
                  {source.title}
                  <small>{source.publisher}</small>
                </span>
                <ExternalLink size={16} />
              </a>
            ))}
          </section>
        </aside>
      </div>
      <EditionToast
        message={notice === "failed" ? "تعذرت المشاركة والنسخ" : "تم نسخ النص، يمكنك لصقه الآن"}
        variant={notice === "failed" ? "error" : "success"}
        isVisible={notice !== null}
        onClose={() => setNotice(null)}
      />
    </div>
  )
}
