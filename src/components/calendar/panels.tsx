import { useState, useEffect } from "react"
import {
  Bell,
  BellRing,
  BookOpen,
  ChartLine,
  Check,
  Clock3,
  Copy,
  Download,
  FileText,
  MoonStar,
  Search,
  Share2,
  Table2,
  X,
} from "lucide-react"
import { isAndroidTest } from "@/lib/android-test"
import { resolvePlace, type PrayerCity } from "@/lib/qibla"
import {
  clock,
  groups,
  label,
  lunar,
  month,
  parts,
  prayers,
  solar,
  start,
  weekday,
  type Occasion,
  referenceUrl,
  type Row,
} from "./dates"
import { eventAlerts, hasAlerts, saveSchedule, exportEvents } from "./output"
import s from "./calendar.module.css"

type Actions = { show: (n: number) => void; notify: (text: string) => void }
const clean = (v: string) => v.replace(/[أإآ]/g, "ا").replace(/[ً-ْ]/g, "").trim()
export function Occasions({
  all,
  today,
  show,
  notify,
}: Actions & { all: Occasion[]; today: number }) {
  const [group, setGroup] = useState(0)
  const [search, setSearch] = useState("")
  const [alerts, setAlerts] = useState(false)
  const [busy, setBusy] = useState(false)
  const native = isAndroidTest()
  useEffect(() => {
    if (native)
      void hasAlerts()
        .then(setAlerts)
        .catch(() => notify("تعذّر التحقق من تذكيرات المناسبات"))
  }, [native, notify])
  async function toggle() {
    if (!native) {
      exportEvents(all)
      notify("استورد الملف في تقويم الهاتف لتفعيل التذكيرات")
      return
    }
    setBusy(true)
    try {
      await eventAlerts(all, !alerts)
      setAlerts(!alerts)
      notify(
        alerts
          ? "أُلغيت تذكيرات المناسبات"
          : "فُعّلت تذكيرات المناسبات للسنة الهجرية القادمة من اليوم",
      )
    } catch {
      notify("تعذّرت جدولة التذكيرات. راجع إذن الإشعارات.")
    } finally {
      setBusy(false)
    }
  }
  const list = all.filter(
    (e) =>
      (!group || e.group === group) &&
      clean(e.title + " " + label(e.n) + " " + groups[e.group]).includes(clean(search)),
  )
  return (
    <>
      <div className={s.feature}>
        <strong>
          <MoonStar size={20} />
          المناسبات الإسلامية والأيام الفاضلة
        </strong>
        <p>دليل المواسم والأعياد وسنن الصيام خلال ٣٥٥ يومًا من اليوم.</p>
        <div className={s.line}>
          <small>
            عشية المناسبة ٨ مساءً
            <br />
            وصباحها ٧ صباحًا
          </small>
          <button className={s.gold} disabled={busy} onClick={toggle}>
            {alerts ? <BellRing size={16} /> : <Bell size={16} />}
            {busy
              ? "جارٍ الحفظ…"
              : native
                ? alerts
                  ? "الإشعارات مفعّلة"
                  : "تفعيل الإشعارات"
                : "إضافة للتقويم"}
          </button>
        </div>
      </div>
      <div className={s.chips}>
        {groups.map((v, i) => (
          <button key={v} aria-pressed={i === group} onClick={() => setGroup(i)}>
            {v}
          </button>
        ))}
      </div>
      <div className={s.search}>
        <Search size={18} />
        <input
          placeholder="ابحث في المناسبات والأيام الفاضلة"
          aria-label="بحث المناسبات"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {search && (
          <button aria-label="مسح البحث" onClick={() => setSearch("")}>
            <X size={17} />
          </button>
        )}
      </div>
      <div className={s.cards}>
        {list.map((e) => (
          <article key={e.n + e.title}>
            <div className={s.line}>
              <span data-category={e.group} className={s.tag}>{groups[e.group]}</span>
              {[2, 3].includes(e.group) && <small>صيام مستحب</small>}
              <small>
                {e.n === today
                  ? "اليوم"
                  : e.n === today + 1
                    ? "غدًا"
                    : "بعد " + (e.n - today) + " يوم"}
              </small>
            </div>
            <h3>{e.title}</h3>
            <b>{label(e.n)}</b>
            <p>
              {weekday(e.n)}، {label(e.n, false)}
            </p>
            <p>{e.info}</p>
            <aside>
              <BookOpen size={16} /> {e.note}
              <a
                className={s.source}
                href={referenceUrl(e.reference)}
                target="_blank"
                rel="noopener noreferrer"
              >
                دار الإفتاء المصرية · {e.reference} ↗
              </a>
              {e.group === 3 && (
                <a
                  className={s.source}
                  href={referenceUrl(11109)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  حكم صيام أيام التشريق ↗
                </a>
              )}
            </aside>
            <button onClick={() => show(e.n)}>
              <Clock3 size={16} />
              عرض مواقيت هذا اليوم
            </button>
          </article>
        ))}
      </div>
      {!list.length && <p className={s.note}>لا توجد مناسبات مطابقة. جرّب كلمة أخرى.</p>}
      <p className={s.note}>المواعيد تقريبية حتى إعلان ثبوت الهلال.</p>
    </>
  )
}

export function Converter({
  active,
  setActive,
  show,
  calendar,
  back,
}: Pick<Actions, "show"> & {
  active: number
  setActive: (n: number) => void
  calendar: () => void
  back: () => void
}) {
  const [from, setFrom] = useState(false)
  return (
    <>
      {[false, true].map((h) => {
        const { d, m, y } = parts(active, h)
        const days = (y: number, m: number) => start(y, m + 1, h) - start(y, m, h)
        const type = h ? "الهجري" : "الميلادي"
        const years = h ? 1340 : 1922
        const field = (name: string, value: number, opts: string[], base = 1) => (
          <select
            aria-label={name + " " + type}
            value={value}
            disabled={h !== from}
            onChange={(e) => {
              const v = Number(e.target.value)
              const year = name === "عام" ? v : y,
                mo = name === "شهر" ? v : m
              setActive(start(year, mo, h) + Math.min(name === "يوم" ? v : d, days(year, mo)) - 1)
            }}
          >
            {opts.map((o, i) => (
              <option key={i} value={base + i}>
                {o}
              </option>
            ))}
          </select>
        )
        return (
          <div className={s.convert} key={type} data-active={from === h}>
            <label>
              <input
                type="radio"
                name="conversion"
                checked={from === h}
                onChange={() => setFrom(h)}
              />{" "}
              من {type}
            </label>
            <div>
              {field(
                "يوم",
                d,
                Array.from({ length: days(y, m) }, (_, i) => String(i + 1)),
              )}
              {field("شهر", m, h ? lunar : solar)}
              {field(
                "عام",
                y,
                Array.from({ length: Math.max(years + 190, y) - Math.min(y, years) + 1 }, (_, i) =>
                  String(i + Math.min(y, years)),
                ),
                Math.min(y, years),
              )}
            </div>
            <b>
              {weekday(active)}، {label(active, h)}
            </b>
          </div>
        )
      })}
      <p className={s.note}>التحويل تلقائي حسب تقويم أم القرى، وقد يختلف يومًا أو يومين.</p>
      <button className={s.primary} onClick={() => show(active)}>
        <Clock3 size={17} />
        مواقيت هذا اليوم
      </button>
      <div className={s.segment}>
        <button onClick={calendar}>عرض في التقويم</button>
        <button onClick={back}>العودة لليوم</button>
      </div>
    </>
  )
}
const colors = ["#7e8fda", "#d28a25", "#2597a6", "#b37156", "#9970c4", "#609755"]
export function Timetable({
  initialGraph=false,
  period,
  rows,
  remote,
  city,
  today,
  show,
  notify,
}: Actions & {
  initialGraph?:boolean
  period: ReturnType<typeof month>
  rows: Row[]
  remote: boolean
  city: PrayerCity
  today: number
}) {
  const [graph, setGraph] = useState(initialGraph)
  const [series, setSeries] = useState(0)
  const [picked, pick] = useState(today)

  const title =
    period.title + " · " + resolvePlace(city).label + (remote ? " · AlAdhan" : " · حساب محلي")
  const values = rows.map((r) => {
    const [h, m] = r.times[series].split(":").map(Number)
    return h * 60 + m
  })
  const min = Math.min(...values) - 2,
    max = Math.max(...values) + 2
  const selected = rows.find((r) => r.n === picked) || rows[0]
  const point = (i: number) => [
    16 + (i * 288) / (rows.length - 1),
    15 + ((max - values[i]) * 110) / (max - min),
  ]
  async function output(pdf: boolean, share: boolean) {
    try {
      const saved = await saveSchedule(rows, title, pdf, share)
      if (saved) notify(saved)
    } catch (err) {
      if ((err as Error).name !== "AbortError") notify("تعذّر تصدير الجدول. جرّب حفظ الملف أولًا.")
    }
  }
  async function copy() {
    const text = [
      title,
      ["اليوم", "هجري", "ميلادي", ...prayers].join(" | "),
      ...rows.map((r) => [r.day, r.h, r.g, ...r.times.map(clock)].join(" | ")),
    ].join("\n")
    try {
      await navigator.clipboard.writeText(text)
      notify("تم نسخ مواقيت الشهر")
    } catch {
      notify("تعذّر النسخ. راجع إذن الحافظة.")
    }
  }
  return (
    <>
      <div className={s.segment}>
        <button aria-pressed={!graph} onClick={() => setGraph(false)}>
          <Table2 size={17} />
          جدول
        </button>
        <button aria-pressed={graph} onClick={() => setGraph(true)}>
          <ChartLine size={17} />
          مخطط
        </button>
      </div>
      <div className={s.exports}>
        <button onClick={() => output(false, true)}>
          <Share2 />
          مشاركة كصورة
        </button>
        <button onClick={() => output(false, false)}>
          <Download />
          حفظ صورة
        </button>
        <button onClick={() => output(true, true)}>
          <FileText />
          مشاركة PDF
        </button>
        <button onClick={() => output(true, false)}>
          <Download />
          حفظ PDF
        </button>
        <button onClick={copy}>
          <Copy />
          نسخ
        </button>
      </div>
      {graph ? (
        <div className={s.graph}>
          <div className={s.chips}>
            {prayers.map((v, i) => (
              <button key={v} aria-pressed={series === i} onClick={() => setSeries(i)}>
                {series === i && <Check size={15} />}
                {v}
              </button>
            ))}
          </div>
          <div className={s.line}>
            <b>{label(selected.n)}</b>
            <b>
              {prayers[series]} · {clock(selected.times[series])}
            </b>
          </div>
          {values.every(Number.isFinite) ? <svg
            viewBox="0 0 320 152"
            role="img"
            aria-label={"تغيّر موعد " + prayers[series] + " خلال الشهر"}
          >
            {[15, 70, 125].map((y) => (
              <line key={y} x1="10" x2="310" y1={y} y2={y} stroke="currentColor" opacity=".12" />
            ))}
            <polyline
              points={rows.map((_, i) => point(i).join(",")).join(" ")}
              fill="none"
              stroke={colors[series]}
              strokeWidth="2.5"
            />
            {rows.map((r, i) => (
              <g key={r.n} onClick={() => pick(r.n)}>
                <circle
                  cx={point(i)[0]}
                  cy={point(i)[1]}
                  r={selected === r ? 5 : 2.5}
                  fill={colors[series]}
                />
                <rect x={point(i)[0] - 5} width="10" height="130" fill="transparent" />
                {(i % 5 === 0 || i === rows.length - 1) && (
                  <text
                    x={point(i)[0]}
                    y="146"
                    fill="currentColor"
                    textAnchor="middle"
                    fontSize="10"
                  >
                    {i + 1}
                  </text>
                )}
              </g>
            ))}
          </svg> : <p>المخطط غير متاح لغياب بعض المواقيت في هذا الشهر. راجع الجهة المحلية.</p>}
          <input
            dir="ltr"
            aria-label="اختيار يوم المخطط"
            type="range"
            min={period.first}
            max={period.last}
            value={selected.n}
            onChange={(e) => pick(Number(e.target.value))}
          />
          <button className={s.primary} onClick={() => show(selected.n)}>
            عرض صلوات اليوم المحدد
          </button>
        </div>
      ) : (
        <>
          <p className={s.hint}>اسحب أفقيًا لباقي الصلوات أو اضغط على اليوم للتفاصيل</p>
          <div className={s.table} tabIndex={0} key={period.first}>
            <table aria-label={"مواقيت " + title}>
              <thead>
                <tr>
                  {["اليوم", "هجري", "ميلادي", ...prayers].map((v) => (
                    <th key={v}>{v}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r.n}
                    aria-current={r.n === today ? "date" : undefined}
                    onClick={() => show(r.n)}
                  >
                    <td>
                      <button>{r.day}</button>
                    </td>
                    <td>{r.h}</td>
                    <td>
                      <bdi dir="ltr">{r.g}</bdi>
                    </td>
                    {r.times.map((v, i) => (
                      <td key={i}>{clock(v)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <p className={s.note}>
        المواقيت حسب إحداثيات {resolvePlace(city).label} والتوقيت المحلي. قد تختلف دقائق عن الأذان المحلي.
      </p>
    </>
  )
}
