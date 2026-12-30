"use client"

import * as React from "react"
import { ArrowRight, Bell, BookOpen, Clock, MoonStar, Plus, Library, Radio, CircleDot, CalendarDays, Compass, LayoutGrid, Settings2, Timer, MapPin } from "lucide-react"
import s from "./widget-gallery.module.css"
import { useTheme } from "@/components/theme-provider"
import { FloatingToast } from "@/components/floating-toast"
import { reminderPermission } from "@/lib/android-test"
import { homeWidgets, type WidgetState } from "@/lib/home-widgets"

const themes = ["مثل التطبيق", "فاتح", "داكن"]
const types = ["الويدجت الشامل", "أذكار الصباح والمساء", "ختمتي", "التنقّل السريع", "المسبحة", "الإذاعة"]
const shortcuts = ["الأذكار", "المصحف", "المكتبة", "الإذاعة", "التسبيح", "التقويم", "القبلة", "المواقيت"]
const icons = [MoonStar, BookOpen, Library, Radio, CircleDot, CalendarDays, Compass, Clock]
const prayers = ["الفجر","الظهر","العصر","المغرب","العشاء"]
const tips = [
  "اضغط على التاريخ للتقويم، وعلى الصلاة للمواقيت. كبّر البطاقة القديمة لإظهار الصفّين.",
  "اضغط على اسم الفترة لفتح الأذكار أو بدّل الفترة. تابع الذكر الطويل على أجزاء ثم اضغط للعدّ.",
  "استأنف من آخر صفحة فتحتها في المصحف أو افتح خطة الختمة.",
  "اختر أربعة اختصارات، ويبقى العدّاد في الطرف.",
  "اضغط للعدّ أو تراجع خطوة. للتصفير اضغط مرتين خلال أربع ثوانٍ.",
  "تحكّم بمحطات القاهرة والمنشاوي والرقية. البث يحتاج اتصالًا بالإنترنت.",
]
const manual = "اضغط مطولًا على مساحة فارغة في الشاشة الرئيسية، ثم اختر الأدوات وابحث عن طمأنينة."

export function WidgetGallery({ back }: { back: () => void }) {
  const [data, setData] = React.useState<WidgetState>()
  const [kind, select] = React.useState(-1)
  const [hint, setHint] = React.useState<number | null>(null)
  const [message, setMessage] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [failed, setFailed] = React.useState(false)
  const { theme } = useTheme()
  const plugin = homeWidgets()
  React.useEffect(() => {
    const read = () => {
      if (!document.hidden) void plugin?.configure({}).then(setData).catch(() => setFailed(true))
    }
    read()
    document.addEventListener("visibilitychange", read)
    return () => document.removeEventListener("visibilitychange", read)
  }, [plugin])

  const [now, setNow] = React.useState(Date.now)
  React.useEffect(() => {
    if (!data?.at) return
    const timer = window.setInterval(() => {
      const current = Date.now()
      setNow(current)
      if (current >= data.at) {
        window.clearInterval(timer)
        void plugin?.configure({}).then(setData).catch(() => setFailed(true))
      }
    }, 1000)
    return () => window.clearInterval(timer)
  }, [data?.at, plugin])

  if (!plugin || failed) return <button onClick={back}>تعذّر فتح الويدجت · رجوع</button>
  if (!data) return <p role="status">جارٍ تحميل الأدوات…</p>
  const seconds = Math.max(0, Math.ceil((data.at - now) / 1000))
  const enabled = data.enabled && data.available
  const change = async (options: Parameters<typeof plugin.configure>[0]) => {
    setBusy(true)
    try {
      if (options.enabled && await reminderPermission(true) !== "granted") {
        setMessage("اسمح بإشعارات طمأنينة من إعدادات الهاتف")
        return
      }
      const updated = await plugin.configure(options)
      setData(updated)
      if (options.enabled && !updated.available) setMessage("فعّل قناة الصلاة القادمة في إعدادات إشعارات طمأنينة")
      if (options.pin) setHint(updated.requested ? null : options.kind ?? null)
    } catch {
      setMessage(options.pin ? manual : "تعذّر حفظ الاختيار، حاول مرة أخرى")
    } finally {
      setBusy(false)
    }
  }
  const timer = data.at ? [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(v=>String(v).padStart(2,"0")).join(":") : "—"
  const clock = new Date(now).toLocaleTimeString("ar-EG-u-nu-latn",{timeZone:data.zone, hour:"numeric",minute:"2-digit"})
  return <section className={s.gallery}>
    <header className={s.line}>
      <div className={s.logo}><LayoutGrid size={23}/></div>
      <div className="flex-1"><h1>الويدجت</h1><p>خصّص شاشتك الرئيسية</p></div>
      <button aria-label="رجوع" onClick={back}><ArrowRight size={20}/></button>
    </header>
    <div className={s.alert}>
      <Bell size={19}/>
      <span><strong>الصلاة في شريط الإشعارات</strong><br/><small>عدّ تنازلي صامت للصلاة القادمة</small></span>
      <button className={s.switch} role="switch" aria-label="إشعار الصلاة القادمة" aria-checked={enabled}
        disabled={busy} onClick={()=>change({enabled:!enabled})}/>
    </div>
    {[0,3,4,5,2,1].map(k=>{
      const style = data.styles[k]
      if (!style) return null
      const dark = style.color === 0 ? theme === "dark" : style.color === 2
      const keys = style.shortcuts || ""
      const controls = k===1 ? ["السابق","تابع الذكر","التالي"] : k===2 ? ["متابعة القراءة","خطة الختمة"] :
        k===4 ? ["تراجع","تسبيح +","تصفير"] : ["السابقة","تشغيل","التالية"]
      return <div key={k}>
        <div className={s.title}><h2>{types[k]}</h2><small dir="ltr">4 × {k===0?3:k===3?1:2}</small></div>
        <div className={s.card} data-dark={dark} data-square={!!style.shape} data-strip={k===3}>
          {k===0 && <>
            <div className={s.date}><span><CalendarDays size={15}/><b>{data.date}</b></span><b>{clock}</b></div>
            <div className={s.date}><span><MapPin size={14}/>{data.city}</span></div>
            <div className={s.clock}><span>الصلاة القادمة<b>{data.prayer || "المواقيت"}</b></span><span>الوقت المتبقي<b dir="ltr">{timer}</b></span></div>
            <div className={s.row}>{prayers.map((label,i)=><span key={label} className={label===data.prayer?s.selected:""}>{label}<b>{data.clocks?.[i] || "—"}</b></span>)}</div>
            <hr/>
          </>}
          {k===0 || k===3 ? <div className={s.row}>
            {keys.split("").map(key=>{
              const Icon=icons[Number(key)]
              return <span key={key}><Icon size={21}/>{shortcuts[Number(key)]}</span>
            })}
            {k===3 && <span className={s.selected}><Timer size={15}/>{data.prayer}<b className={s.short}>{timer}</b></span>}
          </div> : <>
            <div className={s.date}><b>{k===1?"أذكار الصباح":types[k]}</b>
              <span>{k===1?"المساء ←":k===2?data.pages+" / 604":k===4?"الدورة "+(1+Math.floor(data.counter/33)):"بث مباشر"}</span>
            </div>
            <div className={s.content}>{k===1?data.dhikr:k===2?data.reading:k===4?"سبحان الله · "+data.counter:data.station}</div>
            {(k===2||k===4) && <div className={s.bar}><div style={{width:100*(k===2?data.pages/604:(data.counter%33)/33)+"%"}}/></div>}
            <div className={s.tabs}>{controls.map((label,i)=><span key={label} className={i===(k===2?0:1)?s.selected:""}>{label}</span>)}</div>
          </>}
        </div>
        <div className={s.settings}>
          <button className={s.add} disabled={busy} aria-label={"إضافة "+types[k]} onClick={()=>change({kind:k,...style,pin:true})}><Plus size={18}/> إضافة للشاشة الرئيسية</button>
          <button className={s.edit} aria-expanded={kind===k} aria-label={"تخصيص "+types[k]} onClick={()=>select(kind===k?-1:k)}><Settings2 size={17}/> تخصيص</button>
        </div>
        {hint===k && <p className={s.help} role="status">{manual}</p>}
        {kind===k && <div className={s.panel}>
          <strong>المظهر</strong>
          <div className={s.choices}>{themes.map((name,i)=><button key={name} disabled={busy} aria-pressed={style.color===i} onClick={()=>change({kind:k,...style,color:i})}>{name}</button>)}</div>
          <div className={s.choices}>{["حواف دائرية","حواف مربّعة"].map((name,i)=><button key={name} disabled={busy} aria-pressed={style.shape===i} onClick={()=>change({kind:k,...style,shape:i})}>{name}</button>)}</div>
          {keys.split("").map((key,i)=><label key={i}>الاختصار {i+1}
            <select disabled={busy} value={key} onChange={e=>{
              const parts=keys.split("")
              const other=parts.indexOf(e.target.value)
              if(other>=0) parts[other]=key
              parts[i]=e.target.value
              void change({kind:k,...style,shortcuts:parts.join("")})
            }}>{shortcuts.map((name,index)=><option key={name} value={index}>{name}</option>)}</select>
          </label>)}
          <p className={s.help}>{tips[k]} يُحفظ التخصيص لكل الأدوات من نفس النوع.</p>
        </div>}
      </div>
    })}
    <details className={s.help}><summary>طريقة الإضافة يدويًا</summary>{manual}</details>
    <FloatingToast message={message} isVisible={!!message} onClose={()=>setMessage("")}/>
  </section>
}
