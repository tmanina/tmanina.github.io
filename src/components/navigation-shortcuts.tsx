"use client"

import * as React from "react"
import {
  Bell, BookMarked, BookOpen, CalendarDays, ChartNoAxesCombined, ChevronLeft,
  CircleDot, Clock, Compass, Download, HandHeart, Headphones, Home, Info,
  Library, Menu, Moon, Radio, Share2, Sun, type LucideIcon,
} from "lucide-react"
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { useTheme } from "@/components/theme-provider"
import { TmaninaMark } from "@/components/tmanina-mark"
import { cn } from "@/lib/utils"

export type Navigate = (tab: string, id?: string) => void

const tones = {
  gold: "dark:bg-[#33270e] dark:text-[#eac367]",
  amber: "dark:bg-[#432c16] dark:text-[#ffbf57]",
  violet: "dark:bg-[#24213b] dark:text-[#b5afff]",
  rose: "dark:bg-[#3c0e1e] dark:text-[#fa86a5]",
}

interface Shortcut {
  tab: string
  id?: string
  label: string
  description?: string
  icon: LucideIcon
  tone?: keyof typeof tones
}

const activity: Shortcut = {
  tab: "dashboard", label: "لوحة النشاط", description: "تابع إنجازات اليوم وتقرير الأسبوع",
  icon: ChartNoAxesCombined, tone: "amber",
}
const mushaf: Shortcut = { tab: "media", id: "mushaf", label: "المصحف الرقمي", description: "قراءة الصفحات", icon: BookMarked, tone: "amber" }
const calendar: Shortcut = { tab: "calendar", label: "التقويم", description: "الهجري والميلادي", icon: CalendarDays, tone: "violet" }
const shortcuts: Shortcut[] = [
  mushaf,
  { tab: "media", id: "audio", label: "القرآن الصوتي", description: "استماع للتلاوات", icon: Headphones, tone: "rose" },
  { tab: "qibla", label: "اتجاه القبلة", description: "ضمن مواقيت الصلاة", icon: Compass },
  calendar,
  { tab: "tasbih", label: "التسبيح", description: "السبحة الإلكترونية", icon: CircleDot },
  { tab: "media", id: "dua", label: "مكتبة الأدعية", description: "أدعية من القرآن والسنة", icon: HandHeart, tone: "amber" },
]
const sections: Shortcut[] = [
  { tab: "home", label: "الرئيسية", icon: Home },
  { tab: "adhkar-list", label: "الأذكار", icon: BookOpen },
  mushaf,
  { tab: "prayer-times", label: "مواقيت الصلاة", icon: Clock },
  { tab: "media", label: "المكتبة الإسلامية", icon: Library, tone: "violet" },
  { tab: "media", id: "radio", label: "الإذاعة", icon: Radio, tone: "rose" },
]
const tracking: Shortcut[] = [
  activity,
  { tab: "reminders", label: "مواعيد تذكير الأذكار", icon: Bell, tone: "amber" },
  calendar,
]

function IconTile({ icon: Icon, tone = "gold", small }: Pick<Shortcut, "icon" | "tone"> & { small?: boolean }) {
  return (
    <span className={cn(
      "flex shrink-0 items-center justify-center rounded-xl bg-[var(--tint)] text-[hsl(var(--primary))]",
      small ? "size-[34px]" : "size-[38px]", tones[tone]
    )}>
      <Icon size={small ? 18 : 21} strokeWidth={1.8} aria-hidden="true" />
    </span>
  )
}

interface CardProps extends Omit<Shortcut, "tab" | "id"> {
  onClick: () => void
  row?: boolean
  className?: string
}

export function ShortcutCard({ label, description, icon, tone, onClick, row, className }: CardProps) {
  return (
    <button
      type="button"
      className={cn(
        "relative flex gap-3 rounded-[18px] border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-3 text-right hover:border-[hsl(var(--primary))] active:scale-[0.98]",
        row ? "items-center" : "flex-col justify-between gap-1.5 md:p-5",
        className
      )}
      onClick={onClick}
    >
      <IconTile icon={icon} tone={tone} />
      <span className="flex flex-col gap-1">
        <span className="font-bold leading-6">{label}</span>
        <span className="text-xs leading-5 text-muted-foreground">{description}</span>
      </span>
      <ChevronLeft className={cn("size-4 shrink-0 text-muted-foreground", row ? "ms-auto" : "absolute left-3 top-6 md:top-8")} aria-hidden="true" />
    </button>
  )
}

export function MoreShortcuts({ navigate, onInstall }: { navigate: Navigate; onInstall: () => void }) {
  return (
    <section className="more-shortcuts">
      <ShortcutCard {...activity} onClick={() => navigate(activity.tab)} row className="w-full py-3.5 dark:border-[var(--action)] dark:bg-[#0a0906]" />
      <h2 className="mb-2.5 mt-4 text-lg font-bold">اختصارات سريعة</h2>
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-4">
        {shortcuts.map(item => (
          <ShortcutCard key={item.label} {...item} onClick={() => navigate(item.tab, item.id)} />
        ))}
      </div>
      <div className="mt-3 flex items-center justify-center gap-3 border-t border-border pt-1 text-[13px] text-muted-foreground">
        <button type="button" onClick={() => navigate("share")} className="flex min-h-11 items-center gap-2 hover:text-foreground">
          <Share2 size={16} /> مشاركة التطبيق
        </button>
        <span className="h-4 border-s border-border" />
        <button type="button" onClick={onInstall} className="flex min-h-11 items-center gap-2 hover:text-foreground">
          <Download size={16} /> تثبيت التطبيق
        </button>
      </div>
    </section>
  )
}

interface MenuProps {
  activeTab: string
  sectionId: string | null
  navigate: Navigate
}

export function NavigationMenu({ activeTab, sectionId, navigate }: MenuProps) {
  const [open, setOpen] = React.useState(false)
  const { theme, toggle } = useTheme()
  const dark = theme === "dark"
  const currentMedia = sections.find(item => item.id === sectionId)?.id

  function menuRow(item: Shortcut) {
    const active = activeTab === item.tab && (activeTab !== "media" || currentMedia === item.id)
    return (
      <button
        type="button"
        key={item.label}
        aria-current={active ? "page" : undefined}
        className={cn("flex min-h-[50px] w-full items-center gap-3 rounded-xl px-2 text-start font-semibold",
          active ? "bg-[var(--tint)] dark:bg-[#404040]" : "hover:bg-[var(--tint)]")}
        onClick={() => {
          setOpen(false)
          navigate(item.tab, item.id)
        }}
      >
        <IconTile icon={item.icon} tone={item.tone} small />
        {item.label}
        {active
          ? <span className="ms-auto me-2 size-2 rounded-full bg-[hsl(var(--primary))]" />
          : <ChevronLeft className="ms-auto size-4 text-muted-foreground" aria-hidden="true" />}
      </button>
    )
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger className="flex size-10 items-center justify-center rounded-xl hover:bg-[var(--tint)]" aria-label="فتح القائمة">
        <Menu size={23} />
      </SheetTrigger>
      <SheetContent
        side="right" dir="rtl" aria-describedby={undefined}
        className="w-[89vw] max-w-[350px] overflow-y-auto overscroll-contain border-border p-0 pb-[max(1rem,env(safe-area-inset-bottom))] sm:max-w-[350px] dark:border-[hsl(var(--warm-border))]"
      >
        <div className="relative flex h-16 items-center justify-center dark:bg-[#111]">
          <TmaninaMark className="absolute right-4 size-8 text-[hsl(var(--primary))]" />
          <SheetTitle className="text-xl font-bold">القائمة</SheetTitle>
        </div>
        <div className="px-4">
          <button type="button" onClick={toggle} aria-label={dark ? "تبديل إلى الوضع النهاري" : "تبديل إلى الوضع الليلي"}
            className="flex min-h-11 w-full items-center gap-2 rounded-xl bg-[var(--tint)] px-3 text-sm">
            {dark ? <Moon size={18} /> : <Sun size={18} />}
            {dark ? "الوضع الليلي" : "الوضع النهاري"}
            <span className="ms-auto flex items-center gap-2 text-muted-foreground">
              {dark ? <Sun size={18} /> : <Moon size={18} />}
              {dark ? "نهاري" : "ليلي"}
            </span>
          </button>
          <h3 className="mb-1 mt-3 px-1 text-sm font-bold text-[hsl(var(--primary))]">الأقسام</h3>
          {sections.map(menuRow)}
          <h3 className="mb-1 mt-2 border-t border-border px-1 pt-3 text-sm font-bold text-[hsl(var(--primary))]">المتابعة والتذكيرات</h3>
          {tracking.map(menuRow)}
          <div className="mt-2 border-t border-border pt-2">
            {menuRow({ tab: "about", label: "عن طمأنينة", icon: Info })}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
