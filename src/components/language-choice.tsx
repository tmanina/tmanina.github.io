"use client"

import { useState } from "react"
import { Check, Globe2 } from "lucide-react"
import { languages, type Language } from "@/lib/languages"
import { useLanguage } from "./language-provider"
import { emblemPath, emblemSize } from "@/lib/tmanina-emblem"
import s from "./app-settings.module.css"

export function LanguageChoices({ selected, choose }: { selected: Language; choose: (id: Language) => void }) {
  return (
    <div className={s.languages} role="group" aria-labelledby="language-title">
      {languages.map(({ id, name, sample, dir }) => (
        <button key={id} type="button" lang={id} dir={dir} aria-pressed={selected === id} onClick={() => choose(id)}>
          <b aria-hidden="true">{sample}</b>
          <span>{name}</span>
          <i>{selected === id && <Check size={13} strokeWidth={3} />}</i>
        </button>
      ))}
    </div>
  )
}

export function LanguageWelcome({ finish }: { finish: () => void }) {
  const { language, setLanguage } = useLanguage()
  const [selected, choose] = useState(language)
  return (
    <section className={s.welcome} dir="rtl" aria-labelledby="language-title">
      <div className={s.intro}>
        <header>
          <svg viewBox={`0 0 ${emblemSize} ${emblemSize}`} aria-hidden="true">
            <path fill="currentColor" fillRule="evenodd" d={emblemPath} />
          </svg>
          <div>طمأنينة</div>
        </header>
        <div className={s.introBody}>
          <h1 id="language-title">اللغة <Globe2 size={21} aria-hidden="true" /> <span lang="en">Language</span></h1>
          <LanguageChoices selected={selected} choose={choose} />
          <p>يظلّ القرآن والأذكار والكتب بالعربية.</p>
          <p lang="en" dir="ltr">The Quran, adhkar and books stay in Arabic.</p>
          <button type="button" className={s.continue} onClick={() => { setLanguage(selected); finish() }}>
            متابعة <span aria-hidden="true">·</span> <span lang="en">Continue</span>
          </button>
        </div>
      </div>
    </section>
  )
}
