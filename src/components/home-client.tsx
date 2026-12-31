"use client"

import type { Recitation } from "./assistant-commands"

import { LanguageWelcome } from "./language-choice"
import { useLanguage } from "@/components/language-provider"
import { useTextMushaf } from "@/components/quran-reader/use-text-mushaf"
import { connectWidgets, homeWidgets } from "@/lib/home-widgets"
import { useTheme } from "@/components/theme-provider"
import { returnToList, useAndroidBack } from "./use-back-step"
import { useInterfaceFont } from "@/components/use-appearance"
import { InterfaceUpdates } from "@/components/interface-updates"
import { isAndroidTest, listenForReminder } from "@/lib/android-test"
import * as React from "react"
import { OpeningReminder } from "./opening-reminder"
import { VerseLandscape } from "@/components/tmanina-mark"
import { ChartNoAxesCombined, ChevronLeft } from "lucide-react"
import { DailyShortcuts } from "@/components/navigation-shortcuts"
import dynamic from "next/dynamic"
import { Header } from "@/components/header"
import { InstallPrompt, useInstallation } from "@/components/install-prompt"
import { SplashScreen } from "@/components/splash-screen"
import { BottomNav } from "@/components/bottom-nav"
import { DhikrCounter } from "@/components/dhikr-counter"
import { TasbihCircle } from "@/components/tasbih-circle"
import { AdhkarList } from "@/components/adhkar-list"
import { RadioProvider } from "@/contexts/radio-context"
import { useRouter, useSearchParams } from "next/navigation"

const IslamicCalendar = dynamic(() => import("@/components/islamic-calendar").then(m => m.IslamicCalendar), { loading: () => <div className="w-8 h-8 border-4 border-border border-t-[hsl(var(--primary))] rounded-full animate-spin mx-auto mt-10" /> })
const Dashboard = dynamic(() => import("@/components/dashboard").then(m => m.Dashboard), { loading: L })
const PrayerTimes = dynamic(() => import("@/components/prayer-times").then(m => m.PrayerTimes), { loading: L })
const QiblaCompass = dynamic(() => import("@/components/qibla-compass").then(m => m.QiblaCompass), { loading: L })
const AppSettings = dynamic(() => import("@/components/app-settings").then(m => m.AppSettings), { ssr: false })
const About = dynamic(() => import("@/components/about").then(m => m.About), { loading: L })
const SharePage = dynamic(() => import("@/components/share-page").then(m => m.SharePage), { loading: L })
const AudioQuran = dynamic(() => import("@/components/audio-quran").then(m => m.AudioQuran), { loading: L })
const MediaPage = dynamic(() => import("@/components/media-page").then(m => m.MediaPage), { loading: L })
const RadioPlayer = dynamic(() => import("./radio-player").then(m => m.RadioPlayer), { loading: L })
const MiniRadioPlayer = dynamic(() => import("@/components/mini-radio-player").then(m => m.MiniRadioPlayer), { loading: L })
const QuranCompletionPlan = dynamic(() => import("@/components/quran-completion-plan").then(m => m.QuranCompletionPlan), { loading: L })
const WidgetGallery = dynamic(() => import("@/components/widget-gallery").then(m => m.WidgetGallery), { loading: L })
const KhatmaPage = dynamic(() => import("@/components/khatma-page").then(m => m.KhatmaPage), { loading: L })
const RamadanBanner = dynamic(() => import("@/components/ramadan-banner").then(m => m.RamadanBanner), { loading: () => null })
const RamadanPage = dynamic(() => import("@/components/ramadan-page").then(m => m.RamadanPage), { loading: L })
const AdhkarReminders = dynamic(() => import("@/components/adhkar-reminders").then(m => m.AdhkarReminders), { loading: L })
const NextPrayerWidget = dynamic(() => import("@/components/next-prayer-widget").then(m => m.NextPrayerWidget), { loading: L })
const HadithSearch = dynamic(() => import("@/components/hadith-search").then(m => m.HadithSearch), { loading: () => null })
const UpdateNotification = dynamic(() => import("@/components/update-notification").then(m => m.UpdateNotification), { loading: () => null })
const PrayerTakbirWatcher = dynamic(() => import("@/components/prayer-takbir-watcher").then(m => m.PrayerTakbirWatcher), { loading: () => null })

function L() {
  return <div className="w-8 h-8 border-4 border-border border-t-[hsl(var(--primary))] rounded-full animate-spin mx-auto mt-10" />
}

export function HomeClient() {
  const { t, configured } = useLanguage()
  const [welcome, setWelcome] = React.useState(false)
  useInterfaceFont()
  useAndroidBack()
  const install = useInstallation()
  const [installFromMenu, setInstallFromMenu] = React.useState(false)
  const [showSplash, setShowSplash] = React.useState(true)
  const router = useRouter()
  const searchParams = useSearchParams()
  const activeTab = searchParams.get("view") || "home"
  const sectionId = searchParams.get("id")
  const [moreOpen, setMoreOpen] = React.useState(false)
  const [widgetsOpen, setWidgetsOpen] = React.useState(false)
  const [settingsOpen, setSettingsOpen] = React.useState(false)
  const [calendarMode,setCalendarMode]=React.useState<"events"|"graph"|null>(null)
  const [center,setCenter]=React.useState(false)
  const [target, setTarget] = React.useState<"reminders" | "hadith-search" | null>(null)
  const currentTab = moreOpen ? "more" : activeTab
  const [recitation, setRecitation] = React.useState<Recitation>()
  const [hasTrack, setHasTrack] = React.useState(false)
  const [hasRadio,setHasRadio] = React.useState(false)
  const radioPage=activeTab==="media" && sectionId==="radio"
  const stories = activeTab==="media" && (sectionId==="sahaba"||sectionId==="prophets")
  const audioPage = activeTab === "media" && sectionId === "audio"
  React.useEffect(() => { if (!audioPage) setRecitation(undefined) }, [audioPage])
  const compact = activeTab==="khatma" || activeTab==="about" || (activeTab==="media" && !sectionId) || radioPage || hasRadio || activeTab==="dashboard" || (activeTab === "media" && ["dua", "asmaa", "ruqyah", "sunnah"].includes(sectionId ?? "")) || stories || activeTab === "prayer-times" || hasTrack || moreOpen || activeTab === "calendar" || (activeTab === "adhkar-list" && !sectionId) || activeTab === "qibla" ||
    (activeTab === "media" && (sectionId === "live" || sectionId === "audio"))
  const [showLibraryBadge, setShowLibraryBadge] = React.useState(false)
  React.useEffect(() => {
    const key = 'libraryUpdatesBadge_v2'
    const stored = localStorage.getItem(key)
    const now = Date.now()
    if (!stored) {
      localStorage.setItem(key, now.toString())
      setShowLibraryBadge(true)
      return
    }
    const saved = parseInt(stored, 10)
    const diffDays = (now - saved) / (1000 * 60 * 60 * 24)
    if (diffDays < 3) {
      setShowLibraryBadge(true)
    } else {
      setShowLibraryBadge(false)
    }
  }, [])

  // More is an in-app panel. Keep the existing view/id links underneath it.
  React.useEffect(() => {
    const restorePanel = () => {
      setMoreOpen(window.location.hash === "#more")
      setWidgetsOpen(window.location.hash === "#widgets" && !!homeWidgets())
      setCenter(window.location.hash === "#reminders")
    }
    restorePanel()
    window.addEventListener("popstate", restorePanel)
    return () => window.removeEventListener("popstate", restorePanel)
  }, [searchParams])

  const closeMore = React.useCallback(() => {
    setMoreOpen(false)
    if (window.history.state?.openedMore) {
      window.history.back()
    } else {
      router.replace(window.location.pathname + window.location.search, { scroll: false })
    }
  }, [router])

  React.useEffect(() => {
    if (!moreOpen) return
    const closePanel = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented && !document.querySelector('[role="dialog"]')) {
        closeMore()
      }
    }
    window.addEventListener("keydown", closePanel)
    return () => window.removeEventListener("keydown", closePanel)
  }, [moreOpen, closeMore])

  // The prayer and reminder cards load asynchronously, so wait for their refs.
  const focusShortcut = React.useCallback((element: HTMLElement | null) => {
    if (!element) return
    requestAnimationFrame(() => {
      element.focus({ preventScroll: true })
      element.scrollIntoView({ block: "center", behavior: "instant" })
      setTarget(null)
    })
  }, [])

  const setActiveTab = (tab: string, id?: string) => {
    setWidgetsOpen(false)
    if (tab === "widgets" && homeWidgets()) {
      window.history.pushState(null, "", "#widgets")
      setMoreOpen(false)
      setWidgetsOpen(true)
      window.scrollTo(0, 0)
      return
    }
    if (tab === "settings") { setSettingsOpen(true); return }
    if (tab === "more") {
      if (!moreOpen) {
        window.history.pushState({ ...window.history.state, openedMore: true }, "", "#more")
        setMoreOpen(true)
      }
      window.scrollTo({ top: 0, behavior: "instant" })
      return
    }

    const showCenter=tab==="reminder-center"
    setCenter(showCenter)
    if(tab==="reminder-center")tab="prayer-times"
    setCalendarMode(tab==="calendar-graph"?"graph":tab==="calendar-events"?"events":null)
    if(tab==="calendar-graph"||tab==="calendar-events")tab="calendar"
    const shortcut = tab === "reminders" || tab === "hadith-search" ? tab : null
    const view = shortcut ? "home" : tab
    setTarget(shortcut)
    setMoreOpen(false)
    if (activeTab === view && sectionId === (id ?? null)) {
      if (showCenter !== center || (moreOpen && showCenter) || widgetsOpen) {
        const url=window.location.pathname+window.location.search+(showCenter?"#reminders":"")
        if(moreOpen)window.history.replaceState(window.history.state,"",url)
        else window.history.pushState(window.history.state,"",url)
      } else if (moreOpen) closeMore()
    } else {
      const params = new URLSearchParams({ view })
      if (id) params.set("id", id)
      router.push(view === "home" ? "/" : `?${params}`+(showCenter?"#reminders":""), { scroll: !shortcut })
    }
    if (!shortcut) window.scrollTo({ top: 0, behavior: "instant" })
  }

  const { theme } = useTheme()
  React.useEffect(() => {
    void homeWidgets()?.configure({ dark: theme === "dark" }).catch(() => {})
  }, [theme])
  const widgetReader = useTextMushaf()
  const widgetNavigate = React.useRef(setActiveTab)
  widgetNavigate.current = (tab, id) => {
    if (tab === "widget-reader") {
      setWidgetsOpen(false)
      setMoreOpen(false)
      widgetReader.openReader({ khatmaMode: id === "resume" })
    } else setActiveTab(tab, id)
  }
  React.useEffect(() => connectWidgets((tab, id) => widgetNavigate.current(tab, id)), [])

  const randomAyahs = React.useMemo(() => [
    { ayah: "أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ", source: "(الرعد: 28)" },
    { ayah: "وَمَن يَتَّقِ اللَّهَ يَجْعَل لَّهُ مَخْرَجًا", source: "(الطلاق: 2)" },
    { ayah: "إِنَّ مَعَ الْعُسْرِ يُسْرًا", source: "(الشرح: 6)" },
    { ayah: "فَاذْكُرُونِي أَذْكُرْكُمْ", source: "(البقرة: 152)" },
    { ayah: "وَهُوَ مَعَكُمْ أَيْنَ مَا كُنتُمْ", source: "(الحديد: 4)" }
  ], [])

  const [currentAyah, setCurrentAyah] = React.useState(randomAyahs[0])
  const [assistantSlot, setAssistantSlot] = React.useState<HTMLDivElement | null>(null)

  React.useEffect(() => {
    setCurrentAyah(randomAyahs[Math.floor(Math.random() * randomAyahs.length)])
  }, [randomAyahs])

  React.useEffect(() => {
    if (isAndroidTest()) return listenForReminder()
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').then((registration) => {
        if (!registration) return
        setInterval(() => {
          void registration.update().catch(() => {})
        }, 60000)
        navigator.serviceWorker.addEventListener('controllerchange', () => {
          console.log('New version available, reloading...')
          window.location.reload()
        })
      })
    }
  }, [])

  // Quietly refresh Web Push schedule on app open so KV TTL & timezone stay synced
  React.useEffect(() => {
    if (!isAndroidTest() && (typeof Notification === "undefined" || Notification.permission !== "granted")) return
    import("@/lib/web-push").then(({ syncPushRemindersWithServer }) => {
      void syncPushRemindersWithServer()
    }).catch(() => {})
  }, [])

  // Background daily Khatma reminder checker (respects explicit user Notification permission)
  React.useEffect(() => {
    if (isAndroidTest()) return
    let cancelled = false
    const checkReminder = async () => {
      if (cancelled || typeof Notification === "undefined" || Notification.permission !== "granted") return
      const { computeKhatmaSummary, getLocalDateKey, loadKhatmaState, saveKhatmaState, showKhatmaNotification } = await import("@/lib/khatma")
      const { toArabicNumeral } = await import("@/components/quran-reader/utils")
      const state = loadKhatmaState()
      if (!state.reminder.enabled) return
      const todayKey = getLocalDateKey()
      if (state.reminder.lastNotifiedDate === todayKey) return

      const summary = computeKhatmaSummary(state)
      if (summary.isTodayComplete) return

      const [hours, minutes] = state.reminder.time.split(":").map(Number)
      const now = new Date()
      const target = new Date(now)
      target.setHours(hours || 0, minutes || 0, 0, 0)
      const diffMs = now.getTime() - target.getTime()
      // Fire if scheduled time arrived within the last 3 hours
      if (diffMs >= 0 && diffMs < 3 * 60 * 60 * 1000) {
        const shown = await showKhatmaNotification(
          "حان موعد وردك القرآني 📖",
          `ورد اليوم (${summary.planName}): ص ${toArabicNumeral(summary.todayAssignment.startPage)} ← ${toArabicNumeral(summary.todayAssignment.endPage)} — افتح المصحف الآن.`
        )
        if (shown) {
          saveKhatmaState({
            ...state,
            reminder: { ...state.reminder, lastNotifiedDate: todayKey },
          })
        }
      }
    }
    void checkReminder()
    const timer = window.setInterval(() => { void checkReminder() }, 60_000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [])

  if (showSplash) {
    return <SplashScreen onFinish={() => {
      setWelcome(activeTab === "home" && !searchParams.toString() && !window.location.hash)
      setShowSplash(false)
    }} />
  }

  if (welcome && !configured) return <LanguageWelcome finish={() => setWelcome(false)} />

  return (
    <RadioProvider>
    <div className="min-h-screen flex flex-col">
      <InterfaceUpdates>{activeTab !== "calendar" && <Header
        assistantSlot={currentTab === "home" && !widgetsOpen ? assistantSlot : null}
        readPage={page => widgetReader.openReader({ page })}
        recite={request => { setRecitation(request); setActiveTab("media", "audio") }}
        activeTab={currentTab} sectionId={sectionId} navigate={setActiveTab} />}</InterfaceUpdates>
      {settingsOpen && <AppSettings close={() => setSettingsOpen(false)} />}
      {widgetReader.reader}
      <OpeningReminder home={!widgetReader.reader && currentTab==="home" && !target && !widgetsOpen} blocked={install.visible}/>
      <UpdateNotification />
      <PrayerTakbirWatcher />

      <main className="flex-1">
        <div className="max-w-5xl mx-auto pt-4 px-4" style={{
          paddingBottom: 'calc(6rem + env(safe-area-inset-bottom, 0px))',
          zIndex: activeTab === "media" && searchParams.get("id") === "quran" ? 12000 : undefined,
          position: activeTab === "media" && searchParams.get("id") === "quran" ? 'relative' : undefined
        }}>
          <MiniRadioPlayer openCalendar={() => setActiveTab("calendar")} hideWhenIdle={compact || widgetsOpen} dedicatedPlayer={hasRadio || hasTrack} />
          {activeTab !== "calendar" && <BottomNav onInstall={install.phase === "standalone" ? undefined : () => { setInstallFromMenu(true); install.show() }}
            installLabel={install.phase === "installed" ? t("فتح التطبيق") : install.phase === "installing" ? t("جاري التثبيت…") : t("تثبيت التطبيق")}
            activeTab={widgetsOpen ? "widgets" : currentTab} onTabChange={setActiveTab} hasLibraryBadge={showLibraryBadge} />}

          {widgetsOpen && <WidgetGallery back={() => window.history.back()} />}
          <div className="tab-content" hidden={moreOpen || widgetsOpen}>
            {activeTab === "home" && (
              <div className="home-layout grid grid-cols-1 gap-4 animate-fade-in lg:grid-cols-3">
                <section className="home-hero-card relative isolate flex flex-col items-center justify-center overflow-hidden text-center lg:col-span-2">
                  <VerseLandscape />
                  <h1 className="text-sm font-bold text-[#193c60] dark:text-[var(--on-ink)]">
                    {t("مرحباً بك في تطبيق طمأنينة")}
                  </h1>
                  <p lang="ar" dir="rtl" className="home-verse">{currentAyah.ayah}</p>
                  <p lang="ar" dir="rtl" className="verse-source">{currentAyah.source}</p>
                  <div ref={setAssistantSlot} className="mt-3 flex min-h-11 items-center justify-center" />
                </section>

                <section className="daily-shortcuts lg:col-span-3">
                  <div className="mb-2 flex items-center justify-between">
                    <h2 className="text-lg font-bold">{t("اختصارات اليوم")}</h2>
                    <button type="button" onClick={() => setActiveTab("dashboard")}
                      className="flex min-h-10 items-center gap-1.5 rounded-lg px-2 text-sm font-bold text-[hsl(var(--primary))] hover:bg-[var(--tint)]">
                      <ChartNoAxesCombined size={17} aria-hidden="true" />
                      {t("نشاطي")}
                      <ChevronLeft className="ltr:rotate-180" size={15} aria-hidden="true" />
                    </button>
                  </div>
                  <DailyShortcuts navigate={setActiveTab} showLibraryBadge={showLibraryBadge} />
                </section>

                <RamadanBanner onOpen={() => setActiveTab("ramadan")} />

                <div className="lg:col-start-3 lg:row-start-1">
                  <NextPrayerWidget onQibla={() => setActiveTab("qibla")} />
                </div>
                <div className="lg:col-span-3">
                  <HadithSearch inputRef={target === "hadith-search" ? focusShortcut : undefined} />
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:col-span-3">
                  <QuranCompletionPlan onOpenKhatma={() => setActiveTab("khatma")} />
                  <AdhkarReminders sectionRef={target === "reminders" ? focusShortcut : undefined} />
                </div>
                <div className="lg:col-span-3">
                  <TasbihCircle open={()=>setActiveTab("tasbih")} />
                </div>
              </div>
            )}

            {activeTab === "adhkar-list" && (
              <div className="animate-fade-in">
                <AdhkarList navigate={setActiveTab} />
              </div>
            )}

            {activeTab === "tasbih" && (
              <div className="animate-fade-in">
                <div className="flex justify-center">
                  <div className="w-full max-w-4xl">
                    <DhikrCounter />
                  </div>
                </div>
              </div>
            )}

            {activeTab === "prayer-times" && (
              <div className="animate-fade-in">
                <PrayerTimes openCenter={center} onReminderNavigate={setActiveTab} country="EG" city="Cairo" onOpenQibla={() => setActiveTab("qibla")} />
              </div>
            )}

            {activeTab === "qibla" && (
              <div className="animate-fade-in">
                <QiblaCompass />
              </div>
            )}

            {activeTab === "calendar" && (
              <IslamicCalendar mode={calendarMode} close={() => setActiveTab(calendarMode==="events"?"reminder-center":calendarMode?"prayer-times":"home")} />
            )}

            {activeTab === "share" && (
              <div className="animate-fade-in">
                <SharePage />
              </div>
            )}

            {activeTab === "dashboard" && (
              <div className="animate-fade-in">
                <Dashboard />
              </div>
            )}

            {activeTab === "about" && (
              <div className="animate-fade-in">
                <About navigate={setActiveTab} />
              </div>
            )}

            {(audioPage || stories || hasTrack) && (
              <AudioQuran request={recitation} consume={() => setRecitation(undefined)} visible={(audioPage||stories) && !moreOpen} library={stories?player=><MediaPage player={player}/>:undefined} onTrack={setHasTrack}
                onOpen={section => setActiveTab("media",section)} onBack={() => returnToList("media", router)} />
            )}
            {(radioPage || hasRadio) && <RadioPlayer visible={radioPage && !moreOpen} onTrack={setHasRadio}
              onOpen={()=>setActiveTab("media","radio")} onBack={() => returnToList("media", router)} />}
            {activeTab === "media" && !radioPage && !audioPage && !stories && (
              <div className="animate-fade-in">
                <MediaPage />
              </div>
            )}

            {activeTab === "khatma" && (
              <div className="animate-fade-in">
                <KhatmaPage onBack={() => setActiveTab("home")} />
              </div>
            )}

            {activeTab === "ramadan" && (
              <div className="animate-fade-in">
                <RamadanPage onBack={() => setActiveTab("home")} onNavigate={setActiveTab} />
              </div>
            )}
          </div>
        </div>
      </main>

      {install.visible && (currentTab === "home" || (currentTab === "more" && installFromMenu)) && <InstallPrompt install={install} />}
    </div>
    </RadioProvider>
  )
}
