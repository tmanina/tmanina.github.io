"use client"

import { useEffect, useState } from "react"
import { LayoutGrid, List } from "lucide-react"
import { useLanguage } from "@/components/language-provider"

export function useSectionLayout(section: "library" | "adhkar") {
  const key = "tmanina-layout-" + section + "-v1"
  const [grid, setGrid] = useState(true)
  const { language } = useLanguage()
  const en = language === "en"
  useEffect(() => {
    try { setGrid(localStorage.getItem(key) !== "list") } catch { /* Storage disabled */ }
  }, [key])
  const switcher = (
    <div role="group" aria-label={en ? "Section layout" : "طريقة عرض الأقسام"}
      className="inline-flex shrink-0 rounded-2xl bg-[var(--tint)] p-1">
      {[LayoutGrid, List].map((Icon, index) => {
        const tiles = index === 0
        const label = tiles ? (en ? "Grid" : "عرض شبكي") : (en ? "List" : "عرض قائمة")
        return <button key={label} type="button" title={label} aria-label={label} aria-pressed={grid === tiles}
          className="grid h-10 w-11 place-items-center rounded-xl text-muted-foreground aria-pressed:bg-[#1b486a] aria-pressed:text-white dark:aria-pressed:bg-[#ecd09a] dark:aria-pressed:text-[#221b11]"
          onClick={() => {
            setGrid(tiles)
            try { localStorage.setItem(key, tiles ? "grid" : "list") } catch { /* Keep in memory */ }
          }}><Icon size={20} aria-hidden /></button>
      })}
    </div>
  )
  return { grid, switcher }
}
