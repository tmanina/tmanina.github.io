"use client"

import { useLanguage } from "@/components/language-provider"
import * as React from "react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { MoreShortcuts, type Navigate } from "@/components/navigation-shortcuts"
import { Home, BookOpen, Clock, LibraryBig, LayoutGrid } from "lucide-react"
interface NavItem {
  id: string
  label: string
  icon: React.ElementType
}

const MAIN_ITEMS: NavItem[] = [
  { id: "home", label: "الرئيسية", icon: Home },
  { id: "adhkar-list", label: "الأذكار", icon: BookOpen },
  { id: "prayer-times", label: "المواقيت", icon: Clock },
  { id: "media", label: "المكتبة", icon: LibraryBig },
  { id: "more", label: "المزيد", icon: LayoutGrid },
]

interface BottomNavProps {
  activeTab: string
  onTabChange: Navigate
  hasLibraryBadge?: boolean
  onInstall?: () => void
  installLabel: string
}

export function BottomNav({ activeTab, onTabChange, hasLibraryBadge = false, onInstall, installLabel }: BottomNavProps) {
  const { t } = useLanguage()
  return (
    <>
      {activeTab === "more" && <MoreShortcuts navigate={onTabChange} onInstall={onInstall} installLabel={installLabel} />}
      <nav
        className="bottom-nav fixed bottom-0 left-0 right-0 z-[9999] bg-card"
        style={{
          paddingBottom: "max(env(safe-area-inset-bottom, 0px), 0.375rem)",
          paddingLeft: "env(safe-area-inset-left, 0px)",
          paddingRight: "env(safe-area-inset-right, 0px)",
          borderTop: "1px solid hsl(var(--border))",
        }}
        role="navigation"
        aria-label={t("التنقل الرئيسي")}
      >
        <div className="flex items-center justify-around h-[68px] px-1 max-w-lg mx-auto">
          {MAIN_ITEMS.map((item) => {
            const Icon = item.icon
            const isActive = activeTab === item.id || (item.id === "more" && activeTab === "widgets")
            return (
              <Button
                key={item.id}
                variant="ghost"
                onClick={() => onTabChange(item.id)}
                className={cn(
                  "relative flex-col gap-1.5 min-w-0 flex-1 h-full rounded-xl px-0 [&_svg]:size-[22px]",
                  isActive
                    ? "text-[hsl(var(--primary))] hover:bg-transparent"
                    : "text-muted-foreground hover:text-foreground active:scale-95"
                )}
                aria-current={isActive ? "page" : undefined}
                aria-label={t(item.label)}
              >
                <div className="relative inline-flex items-center justify-center">
                  <Icon strokeWidth={isActive ? 2 : 1.7} fill="currentColor" fillOpacity={isActive ? 0.16 : 0.04} aria-hidden="true" />
                  {item.id === "media" && hasLibraryBadge && (
                    <span className="absolute -top-1 -end-1 flex h-2.5 w-2.5" aria-label={t("محتوى جديد في المكتبة")}>
                      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[hsl(var(--primary))] border border-background shadow-sm" />
                    </span>
                  )}
                </div>
                <span className={cn(
                  "text-xs font-medium leading-tight",
                  isActive ? "font-semibold" : ""
                )}>
                  {t(item.label)}
                </span>
              </Button>
            )
          })}
        </div>
      </nav>
    </>
  )
}
