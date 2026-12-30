"use client"

import { useLanguage } from "@/components/language-provider"
import { usePrayerPlace } from "./use-prayer-place"
import * as React from "react"
import { CalendarDays } from "lucide-react"

export function Today({ className }: { className: string }) {
  const { language } = useLanguage()
  const { timeZone } = usePrayerPlace()
  const [date, setDate] = React.useState(() => new Date())
  React.useEffect(() => {
    const interval = window.setInterval(() => setDate(new Date()), 60000)
    return () => window.clearInterval(interval)
  }, [])

  const options: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric", numberingSystem: "latn", timeZone }
  return (
    <span className={`flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-xs font-semibold ${className}`}>
      <span className="flex items-center gap-1.5">
        <CalendarDays size={15} aria-hidden="true" />
        {date.toLocaleDateString(language === "ar" ? "ar-EG" : language, { ...options, weekday: "long" })}
      </span>
      <span>
        <span className="me-1.5" aria-hidden="true">•</span>
        {date.toLocaleDateString(language + "-u-ca-islamic", options)}
      </span>
    </span>
  )
}
