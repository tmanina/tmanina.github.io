"use client"

import * as React from "react"
import { TmaninaMark } from "@/components/tmanina-mark"
import { Sun, Moon, Bell, CalendarDays } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { ThemeToggle } from "@/components/theme-toggle"
import dynamic from "next/dynamic"
import { NavigationMenu, type Navigate } from "@/components/navigation-shortcuts"

const FloatingChat = dynamic(() => import("@/components/floating-chat").then(m => m.FloatingChat), { loading: () => null })

function Today() {
  const [date, setDate] = React.useState(() => new Date())
  React.useEffect(() => {
    const interval = window.setInterval(() => setDate(new Date()), 60000)
    return () => window.clearInterval(interval)
  }, [])

  const options: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric", numberingSystem: "latn", timeZone: "Africa/Cairo" }
  return (
    <div className="mx-auto mt-2 flex w-fit max-w-full items-center gap-1.5 rounded-full border border-[hsl(var(--border))] bg-[hsl(var(--card))] px-3 py-1.5 text-xs font-semibold dark:border-[hsl(var(--warm-border))] dark:bg-[var(--ink)] dark:text-[var(--on-ink)]">
      <CalendarDays size={15} aria-hidden="true" />
      {date.toLocaleDateString("ar-EG", { ...options, weekday: "long" })}
      <span>•</span>
      {date.toLocaleDateString("ar-SA-u-ca-islamic", options)}
    </div>
  )
}

type AdhkarPeriod = "morning" | "evening" | "sleep" | null

interface HeaderProps {
  activeTab: string
  sectionId: string | null
  navigate: Navigate
}

export function Header({ activeTab, sectionId, navigate }: HeaderProps) {
  const title = activeTab === "more" ? "المزيد" : activeTab === "adhkar-list" && !sectionId ? "الأذكار" : null
  const [scrolled, setScrolled] = React.useState(false)
  const [adhkarNotification, setAdhkarNotification] = React.useState<AdhkarPeriod>(null)
  const [showNotification, setShowNotification] = React.useState(false)
  const [notificationDropdownOpen, setNotificationDropdownOpen] = React.useState(false)
  const dropdownRef = React.useRef<HTMLDivElement>(null)
  const buttonRef = React.useRef<HTMLButtonElement>(null)

  React.useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 10)
    }
    window.addEventListener("scroll", handleScroll)
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  React.useEffect(() => {
    if (!notificationDropdownOpen) return
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current && !dropdownRef.current.contains(event.target as Node) &&
        buttonRef.current && !buttonRef.current.contains(event.target as Node)
      ) {
        setNotificationDropdownOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [notificationDropdownOpen])

  React.useEffect(() => {
    if (!notificationDropdownOpen) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setNotificationDropdownOpen(false)
    }
    document.addEventListener("keydown", handleKey)
    return () => document.removeEventListener("keydown", handleKey)
  }, [notificationDropdownOpen])

  React.useEffect(() => {
    const checkAdhkarTime = () => {
      const now = new Date()
      const hour = now.getHours()
      const today = now.toDateString()

      const lastMorningRead = localStorage.getItem("lastMorningAdhkarRead")
      const lastEveningRead = localStorage.getItem("lastEveningAdhkarRead")
      const lastSleepRead = localStorage.getItem("lastSleepAdhkarRead")

      if (hour >= 6 && hour < 12) {
        if (lastMorningRead !== today) {
          setAdhkarNotification("morning")
          setShowNotification(true)
        } else {
          setAdhkarNotification(null)
          setShowNotification(false)
        }
      } else if (hour >= 15 && hour < 19) {
        if (lastEveningRead !== today) {
          setAdhkarNotification("evening")
          setShowNotification(true)
        } else {
          setAdhkarNotification(null)
          setShowNotification(false)
        }
      } else if (hour >= 23 || hour < 2) {
        if (lastSleepRead !== today) {
          setAdhkarNotification("sleep")
          setShowNotification(true)
        } else {
          setAdhkarNotification(null)
          setShowNotification(false)
        }
      } else {
        setAdhkarNotification(null)
        setShowNotification(false)
      }
    }

    checkAdhkarTime()
    const interval = setInterval(checkAdhkarTime, 60000)
    return () => clearInterval(interval)
  }, [])

  const handleNotificationClick = () => {
    if (!adhkarNotification) return

    navigate("adhkar-list", adhkarNotification)
    setShowNotification(false)
  }

  const notificationConfig = {
    morning: { text: "لا تنسَ أذكار الصباح", icon: Sun, color: "var(--action)", time: "وقت الصباح" },
    evening: { text: "لا تنسَ أذكار المساء", icon: Moon, color: "var(--action)", time: "وقت المساء" },
    sleep: { text: "لا تنسَ أذكار النوم", icon: Moon, color: "var(--action)", time: "وقت النوم" },
  } as const

  const notif = adhkarNotification ? notificationConfig[adhkarNotification] : null
  const NotifIcon = notif?.icon

  return (
    <>
      <header
        className={cn(
          "sticky top-0 z-50 w-full transition-all duration-300 bg-background",
          scrolled ? "shadow-sm" : ""
        )}
        style={{
          borderBottom: scrolled ? "1px solid hsl(var(--border))" : "1px solid transparent",
        }}
      >
        <div className="relative flex items-center justify-between h-16 px-3 sm:px-4 max-w-5xl mx-auto">
          <button type="button" onClick={() => navigate("home")} className="flex items-center gap-2 text-right" aria-label="طمأنينة - الرئيسية">
            <TmaninaMark className={cn("text-[hsl(var(--primary))]", title ? "size-8" : "size-9 sm:size-10")} />
            {!title && <span className="flex flex-col">
              <span className="text-3xl font-bold leading-none text-foreground" style={{ fontFamily: "var(--font-amiri), serif" }}>
                طمأنينة
              </span>
              <span className="text-[0.6rem] text-muted-foreground leading-tight hidden sm:block">
                رفيقك الروحاني
              </span>
            </span>}
          </button>
          {title && <h1 className="absolute left-1/2 -translate-x-1/2 text-xl font-bold">{title}</h1>}

          <div className="flex items-center gap-0.5 sm:gap-1.5">
            {!title && <ThemeToggle />}
            {!title && <div className="relative">
              <Button
                ref={buttonRef}
                variant="ghost"
                size="icon"
                onClick={() => setNotificationDropdownOpen(!notificationDropdownOpen)}
                className="text-muted-foreground hover:text-foreground active:scale-90 size-9"
                aria-expanded={notificationDropdownOpen}
                aria-label="الإشعارات"
              >
                <Bell className="size-[18px]" />
                {showNotification && adhkarNotification && (
                  <span
                    className="absolute -top-0.5 -right-0.5 size-4 rounded-full flex items-center justify-center text-[9px] font-bold text-white"
                    style={{
                      backgroundColor: notificationConfig[adhkarNotification].color,
                      boxShadow: "0 0 0 2px hsl(var(--background))",
                    }}
                  >
                    1
                  </span>
                )}
              </Button>

              {showNotification && adhkarNotification && notificationDropdownOpen && (
                <div
                  ref={dropdownRef}
                  className="absolute top-full -left-20 xl:-left-10 mt-2 w-[320px] max-w-[90vw] rounded-xl shadow-2xl overflow-hidden animate-fade-in-up bg-card"
                  style={{ border: "1px solid hsl(var(--border))" }}
                  role="menu"
                >
                  <Button
                    variant="ghost"
                    onClick={() => {
                      handleNotificationClick()
                      setNotificationDropdownOpen(false)
                    }}
                    className="w-full justify-start gap-3 px-4 py-3 text-right h-auto text-card-foreground hover:bg-muted"
                    role="menuitem"
                  >
                    <div
                      className="flex items-center justify-center size-10 rounded-full shrink-0"
                      style={{ backgroundColor: notificationConfig[adhkarNotification].color }}
                    >
                      {NotifIcon && <NotifIcon className="size-5 text-white" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold text-card-foreground">
                        {notificationConfig[adhkarNotification].text}
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {notificationConfig[adhkarNotification].time}
                      </div>
                    </div>
                  </Button>
                </div>
              )}
            </div>}
            <FloatingChat compact={!!title} />
            <NavigationMenu activeTab={activeTab} sectionId={sectionId} navigate={navigate} />
          </div>
        </div>
      </header>
      {title && <Today />}
    </>
  )
}
