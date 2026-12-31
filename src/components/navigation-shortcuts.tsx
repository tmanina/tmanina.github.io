"use client"

import { useLanguage } from "@/components/language-provider"
import { homeWidgets } from "@/lib/home-widgets"
import { LayoutGrid } from "lucide-react"
import { InterfaceUpdateCard } from "@/components/interface-updates"
import * as React from "react"
import {
  Bell, BookMarked, BookOpen, CalendarDays, ChartNoAxesCombined, ChevronLeft,
  createLucideIcon, Clock, Compass, Download, ExternalLink, FileText, HandHeart, Headphones, Home, Info,
  LibraryBig, Mail, Settings2, ShieldCheck, Menu, Moon, MoonStar, Radio, RadioTower, Search, Share2, Sun, Sunrise, type LucideIcon,
} from "lucide-react"
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { useTextMushaf } from "@/components/quran-reader/use-text-mushaf"
import { useTheme } from "@/components/theme-provider"
import { cn } from "@/lib/utils"

export type Navigate = (tab: string, id?: string) => void

const tones = {
  blue: "bg-[#e6f1fa] text-[#2d6689] dark:bg-[#33270e] dark:text-[#eac367]",
  teal: "bg-[#e0f3f1] text-[#256a6b] dark:bg-[#24213b] dark:text-[#b5afff]",
  sand: "bg-[#f3efe7] text-[#62543f] dark:bg-[#24213b] dark:text-[#b5afff]",
  gold: "bg-[#f7eed7] text-[#906618] dark:bg-[#33270e] dark:text-[#eac367]",
  amber: "bg-[#faeddc] text-[#a35424] dark:bg-[#432c16] dark:text-[#ffbf57]",
  violet: "bg-[#eeecfa] text-[#60529a] dark:bg-[#24213b] dark:text-[#b5afff]",
  rose: "bg-[#fae9ec] text-[#a44059] dark:bg-[#3c0e1e] dark:text-[#fa86a5]",
}

export type IconTone = keyof typeof tones

interface Shortcut {
  tab: string
  id?: string
  label: string
  description?: string
  icon: LucideIcon
  tone?: IconTone
}

export const PrayerBeads = createLucideIcon("PrayerBeads", [
  ["circle", { key: "beads", cx: "12", cy: "10", r: "7.5", strokeWidth: "3.1", strokeDasharray: "0.1 3.827", fill: "none" }],
  ["path", { key: "tassel", d: "M12 17.5V20m-1.5 2 1.5-2 1.5 2" }],
])

const settings: Shortcut = { tab: "settings", label: "الإعدادات", description: "اللغة والخط والمظهر والصوت", icon: Settings2, tone: "gold" }
const activity: Shortcut = {
  tab: "dashboard", label: "لوحة النشاط", description: "تابع إنجازات اليوم وتقرير الأسبوع",
  icon: ChartNoAxesCombined, tone: "amber",
}
const mushaf: Shortcut = { tab: "media", id: "mushaf", label: "المصحف الرقمي", description: "قراءة الصفحات", icon: BookMarked, tone: "blue" }
const calendar: Shortcut = { tab: "calendar", label: "التقويم", description: "الهجري والميلادي", icon: CalendarDays, tone: "teal" }
const qibla: Shortcut = { tab: "qibla", label: "اتجاه القبلة", description: "بوصلة واقعية بـ GPS", icon: Compass, tone: "blue" }
const liveStream: Shortcut = { tab: "media", id: "live", label: "البث المباشر", description: "بث المسجد الحرام والنبوي", icon: RadioTower, tone: "rose" }
const shortcuts: Shortcut[] = [
  mushaf,
  liveStream,
  { tab: "media", id: "audio", label: "القرآن الصوتي", description: "تلاوات ودروس صوتية", icon: Headphones, tone: "rose" },
  qibla,
  calendar,
  { tab: "tasbih", label: "التسبيح", description: "السبحة الإلكترونية", icon: PrayerBeads, tone: "teal" },
  { tab: "media", id: "dua", label: "مكتبة الأدعية", description: "أدعية من القرآن والسنة", icon: HandHeart, tone: "amber" },
]
const sections: Shortcut[] = [
  { tab: "home", label: "الرئيسية", icon: Home, tone: "blue" },
  { tab: "adhkar-list", label: "الأذكار", icon: BookOpen },
  mushaf,
  { tab: "prayer-times", label: "مواقيت الصلاة", icon: Clock, tone: "blue" },
  { tab: "media", label: "المكتبة الإسلامية", icon: LibraryBig, tone: "sand" },
  liveStream,
  { tab: "media", id: "radio", label: "الإذاعة", icon: Radio, tone: "rose" },
]
const tracking: Shortcut[] = [
  { ...activity, tone: "violet" },
  { tab: "reminder-center", label: "تذكيرات", icon: Bell, tone: "amber" },
  calendar,
  qibla,
]

const dailyShortcuts: Shortcut[] = [
  { tab: "adhkar-list", id: "morning", label: "ورد الصباح", icon: Sunrise, tone: "amber" },
  { tab: "adhkar-list", id: "evening", label: "ورد المساء", icon: MoonStar, tone: "violet" },
  { ...mushaf, label: "المصحف", id: "text-preview" },
  { tab: "reminder-center", label: "تذكيرات", icon: Bell, tone: "amber" },
  { tab: "media", id: "audio", label: "التلاوات", icon: Headphones, tone: "rose" },
  { tab: "media", label: "المكتبة", icon: LibraryBig, tone: "gold" },
]

export function DailyShortcuts({ navigate, showLibraryBadge }: { navigate: Navigate; showLibraryBadge: boolean }) {
  const { t } = useLanguage()
  const { reader, openReader } = useTextMushaf()
  return (
    <div className="grid grid-cols-3 gap-2.5 md:grid-cols-6 md:gap-3">
      {reader}
      {dailyShortcuts.map(item => (
        <button key={item.label} type="button" className="home-action-card relative flex flex-col items-center justify-center gap-2 text-center" onClick={item.id === "text-preview" ? openReader : () => navigate(item.tab, item.id)}>
          {showLibraryBadge && item.tab === "media" && !item.id && <span className="library-new-badge">{t("جديد")}</span>}
          <IconTile icon={item.icon} tone={item.tone} />
          <span className="w-full text-center">{t(item.label)}</span>
        </button>
      ))}
    </div>
  )
}

export function IconTile({ icon: Icon, tone = "blue", small }: Pick<Shortcut, "icon" | "tone"> & { small?: boolean }) {
  return (
    <span className={cn(
      "shortcut-icon flex shrink-0 items-center justify-center rounded-2xl",
      small ? "size-[30px] rounded-[9px]" : "size-11", tones[tone]
    )}>
      <Icon size={small ? 18 : 25} strokeWidth={1.7} fill="currentColor" fillOpacity={0.12} aria-hidden="true" />
    </span>
  )
}

interface CardProps extends Omit<Shortcut, "tab" | "id"> {
  onClick: () => void
  row?: boolean
  className?: string
}

export function ShortcutCard({ label, description, icon, tone, onClick, row, className }: CardProps) {
  const { t } = useLanguage()
  return (
    <button
      type="button"
      className={cn(
        "shortcut-card relative flex gap-3 rounded-[18px] border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-3 text-start hover:border-[hsl(var(--primary))] active:scale-[0.98]",
        row ? "items-center" : "flex-col justify-between gap-1.5 md:p-5",
        className
      )}
      onClick={onClick}
    >
      <IconTile icon={icon} tone={tone} />
      <span className="flex flex-col gap-1">
        <span className="font-bold leading-6">{t(label)}</span>
        <span className="text-xs leading-5 text-muted-foreground">{description && t(description)}</span>
      </span>
      <ChevronLeft className={cn("size-4 shrink-0 text-muted-foreground ltr:rotate-180", row ? "ms-auto" : "absolute end-3 top-6 md:top-8")} aria-hidden="true" />
    </button>
  )
}

export function MoreShortcuts({ navigate, onInstall, installLabel }: { navigate: Navigate; onInstall?: () => void; installLabel: string }) {
  const { t } = useLanguage()
  return (
    <section className="more-shortcuts">
      <ShortcutCard {...activity} onClick={() => navigate(activity.tab)} row className="w-full border-border bg-[var(--tint)] py-3.5 dark:border-[var(--action)] dark:bg-[#0a0906]" />
      <ShortcutCard {...settings} onClick={() => navigate(settings.tab)} row className="mt-2 w-full" />
      {homeWidgets() && <ShortcutCard label="الويدجت" description="خصّص الشاشة الرئيسية وإشعار الصلاة" icon={LayoutGrid} tone="teal" onClick={() => navigate("widgets")} row className="mt-2 w-full" />}
      <h2 className="mb-2.5 mt-4 text-lg font-bold">{t("اختصارات سريعة")}</h2>
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-4">
        {shortcuts.map(item => (
          <ShortcutCard key={item.label} {...item} onClick={() => navigate(item.tab, item.id)} />
        ))}
      </div>
      <div className="mt-3 flex items-center justify-center gap-3 border-t border-border pt-1 text-[13px] text-muted-foreground">
        <button type="button" onClick={() => navigate("share")} className="flex min-h-11 items-center gap-2 hover:text-foreground">
          <Share2 size={16} /> {t("مشاركة التطبيق")}
        </button>
        {onInstall && <>
          <span className="h-4 border-s border-border" />
          <button type="button" onClick={onInstall} className="flex min-h-11 items-center gap-2 hover:text-foreground">
            <Download size={16} /> {installLabel}
          </button>
        </>}
      </div>
    </section>
  )
}

interface MenuProps {
  activeTab: string
  sectionId: string | null
  navigate: Navigate
}

const testInfoLinks = [
  { path: "sources", label: "المصادر والتراخيص", icon: FileText, tone: "blue" },
  { path: "privacy", label: "سياسة الخصوصية", icon: ShieldCheck, tone: "teal" },
  { path: "support", label: "التواصل والدعم", icon: Mail, tone: "gold" },
] as const

export function NavigationMenu({ activeTab, sectionId, navigate }: MenuProps) {
  const { dir, t } = useLanguage()
  const [open, setOpen] = React.useState(false)
  const pendingNavigation = React.useRef<(() => void) | null>(null)
  const { theme, toggle } = useTheme()
  const dark = theme === "dark"
  const isTesting = open && document.documentElement.dataset.pushEnv === "testing"
  const showApk = isTesting && !("Capacitor" in window)
  const currentMedia = sections.find(item => item.id === sectionId)?.id

  function selectDestination(tab: string, id?: string) {
    // Wait for the modal focus trap to release before focusing a shortcut.
    pendingNavigation.current = () => navigate(tab, id)
    setOpen(false)
  }

  function menuRow(item: Shortcut) {
    const active = activeTab === item.tab && (activeTab !== "media" || currentMedia === item.id)
    return (
      <button
        type="button"
        key={item.label}
        aria-current={active ? "page" : undefined}
        className={cn("flex min-h-11 w-full items-center gap-2.5 rounded-xl px-2 text-start text-[15px] font-bold sm:text-base",
          active ? "bg-[var(--tint)] dark:bg-[#404040]" : "hover:bg-[var(--tint)]")}
        onClick={() => selectDestination(item.tab, item.id)}
      >
        <IconTile icon={item.icon} tone={item.tone} small />
        {t(item.label)}
        {active && <span className="ms-auto me-1 size-1.5 rounded-full bg-[hsl(var(--primary))]" />}
      </button>
    )
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger className="flex size-10 items-center justify-center rounded-full hover:bg-[var(--tint)] data-[state=open]:bg-[var(--tint)]" aria-label={t("فتح القائمة")}>
        <Menu size={23} />
      </SheetTrigger>
      <SheetContent
        side={dir === "rtl" ? "left" : "right"} dir={dir} aria-describedby={undefined}
        onCloseAutoFocus={event => {
          if (!pendingNavigation.current) return
          event.preventDefault()
          pendingNavigation.current()
          pendingNavigation.current = null
        }}
        className="inset-y-auto flex flex-col gap-0 rtl:left-3 ltr:right-3 top-14 h-auto max-h-[calc(100dvh-9.5rem-env(safe-area-inset-bottom,0px))] w-[68vw] min-w-[238px] max-w-[320px] overflow-hidden rounded-[18px] border border-border bg-[hsl(var(--card))] p-0 shadow-2xl sm:max-w-[320px] lg:rtl:left-[calc(50%_-_31rem)] lg:ltr:right-[calc(50%_-_31rem)] dark:bg-black"
      >
        <div className="flex min-h-[50px] shrink-0 items-center justify-between gap-1 border-b border-border bg-background pe-9 ps-3 dark:bg-[#141414]">
          <SheetTitle className="text-[15px] font-bold max-[379px]:text-[12px] whitespace-nowrap">{t("القائمة السريعة")}</SheetTitle>
          <button type="button" onClick={toggle} aria-label={dark ? t("تبديل إلى الوضع النهاري") : t("تبديل إلى الوضع الليلي")}
            className="flex items-center gap-1.5 rounded-xl border border-border bg-[var(--tint)] px-1.5 py-1 text-xs font-bold dark:bg-[#292929]">
            <span className="flex items-center gap-1 rounded-lg bg-card px-1.5 py-1">
              {dark ? <Moon size={15} className="text-[hsl(var(--primary))]" /> : <Sun size={15} className="text-[#94620e]" />}
              {dark ? t("داكن") : t("فاتح")}
            </span>
            {dark ? <Sun size={15} /> : <Moon size={15} />}
          </button>
        </div>
        <div className="overflow-y-auto overscroll-contain p-2">
          <InterfaceUpdateCard />
          {showApk && (
            <div className="mb-3">
            <a
              href="/downloads/Tmanina-TEST-26.apk"
              download="Tmanina-TEST-26.apk"
              className="mb-2 flex min-h-14 items-center gap-2.5 rounded-xl border border-border bg-[var(--tint)] px-2 py-2 hover:text-[hsl(var(--primary))] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
            >
              <IconTile icon={Download} tone="teal" small />
              <span className="flex flex-col gap-0.5">
                <span className="text-[15px] font-bold">{t("تحميل التطبيق")}</span>
                <span className="text-xs text-muted-foreground">{t("أندرويد ·")} <bdi dir="ltr">APK 26</bdi></span>
              </span>
            </a>
            <p className="px-1 text-xs leading-5 text-muted-foreground">
              {t("قد يفحص أندرويد التطبيق قبل التثبيت. انتظر النتيجة، وأوقف التثبيت إذا ظهر تحذير خطر.")}
            </p>
            </div>
          )}
          <button type="button" onClick={() => selectDestination("hadith-search")}
            className="flex min-h-11 w-full items-center gap-2 rounded-xl border border-border bg-background px-2 font-bold dark:bg-[var(--ink)]">
            <span className="flex size-7 items-center justify-center rounded-lg bg-[var(--tint)] dark:bg-[var(--action)]"><Search size={17} /></span>
            {t("البحث في الأحاديث")}
          </button>
          <h3 className="mt-1 px-2 text-sm font-bold leading-6 text-muted-foreground dark:text-[hsl(var(--primary))]">{t("الأقسام")}</h3>
          {sections.map(menuRow)}
          <h3 className="mt-1 border-t border-border px-2 pt-1 text-sm font-bold leading-6 text-muted-foreground dark:text-[hsl(var(--primary))]">{t("المتابعة والأدوات")}</h3>
          {tracking.map(menuRow)}
          <div className="mt-1 border-t border-border pt-1">
            {menuRow(settings)}
            {menuRow({ tab: "about", label: "عن طمأنينة", icon: Info, tone: "sand" })}
            {isTesting && testInfoLinks.map(({ path, label, icon, tone }) => (
              <a
                key={path}
                href={`https://tmanina-official.pages.dev/${path}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-11 items-center gap-2.5 rounded-xl px-2 text-start text-[15px] font-bold hover:bg-[var(--tint)] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary sm:text-base"
              >
                <IconTile icon={icon} tone={tone} small />
                {t(label)}
                <ExternalLink aria-hidden="true" size={15} className="ms-auto shrink-0 text-muted-foreground" />
              </a>
            ))}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
