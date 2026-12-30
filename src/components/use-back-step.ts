"use client"

import { useEffect, useRef } from "react"
import { isAndroidTest } from "@/lib/android-test"

type Step = { back: () => void; priority: number }
const steps = new Set<Step>()

function topStep() {
  let top: Step | undefined
  for (const step of steps) if (!top || top.priority <= step.priority) top = step
  return top
}

// A single same-URL entry protects local views. The router still owns actual pages.
const marker = "tmaninaLocalStep"
let protectedUrl = ""
function arm() {
  if (!steps.size || isAndroidTest() || history.state?.[marker]) return
  protectedUrl = location.href
  history.pushState({ ...history.state, [marker]: true }, "", protectedUrl)
}

function popped() {
  if (location.href !== protectedUrl || history.state?.[marker]) return
  protectedUrl = ""
  topStep()?.back()
  // Let React remove the closed layer before checking for another one.
  setTimeout(arm, 0)
}

// Closing the last browser overlay pops its temporary entry asynchronously.
// Wait for that pop before pushing a destination so it cannot undo navigation.
export function afterClosingStep(navigate: () => void) {
  if (isAndroidTest() || steps.size !== 1 || protectedUrl !== location.href || !history.state?.[marker]) {
    navigate()
    return
  }
  const origin = location.href
  const finish = () => {
    window.removeEventListener("popstate", finish)
    window.clearTimeout(timer)
    if (location.href === origin) navigate()
  }
  const timer = window.setTimeout(finish, 1000)
  window.addEventListener("popstate", finish, { once: true })
}

export function useBackStep(active: boolean, back: () => void, priority = 0) {
  const callback = useRef(back)
  callback.current = back
  useEffect(() => {
    if (!active) return
    const step = { back: () => callback.current(), priority }
    steps.add(step)
    if (!isAndroidTest()) {
      window.addEventListener("popstate", popped)
      queueMicrotask(arm)
    }
    return () => {
      steps.delete(step)
      if (steps.size) return
      window.removeEventListener("popstate", popped)
      queueMicrotask(() => {
        if (!steps.size && protectedUrl === location.href && history.state?.[marker]) {
          protectedUrl = ""
          history.back()
        }
      })
    }
  }, [active, priority])
}

type App = {
  addListener(event: "backButton", listener: (event: { canGoBack: boolean }) => void):
    Promise<{ remove(): Promise<void> }>
  minimizeApp(): Promise<void>
}

export function useAndroidBack() {
  useEffect(() => {
    if (!isAndroidTest()) return
    const app = (window as Window & { Capacitor?: { Plugins?: { App?: App } } }).Capacitor?.Plugins?.App
    if (!app?.addListener) return
    let disposed = false
    const handle = app.addListener("backButton", ({ canGoBack }) => {
      if (disposed) return
      const current = topStep()
      if (current && current.priority > 20) {
        current.back()
        return
      }
      const dialogs = document.querySelectorAll<HTMLDialogElement>("dialog[open]")
      const modal = dialogs[dialogs.length - 1]
      if (modal) {
        if (modal.dispatchEvent(new Event("cancel", { cancelable: true }))) modal.close()
        return
      }
      const panels = document.querySelectorAll<HTMLElement>('[role="dialog"],[role="alertdialog"]')
      const panel = panels[panels.length - 1]
      if (panel) {
        panel.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }))
        return
      }
      if (current && location.hash !== "#more") current.back()
      else if (canGoBack) history.back()
      else void app.minimizeApp()
    })
    return () => {
      disposed = true
      void handle.then(listener => listener.remove())
    }
  }, [])
}

// Reuse the actual parent entry when available so Back never reopens the child.
export function returnToList(view: "media" | "adhkar-list", router: { replace(url: string): void }) {
  const navigation = (window as Window & {
    navigation?: { currentEntry?: { index: number }; entries(): { url?: string }[] }
  }).navigation
  const previous = navigation?.entries()[(navigation.currentEntry?.index ?? 0) - 1]?.url
  if (previous) {
    const url = new URL(previous)
    if (url.origin === location.origin && url.pathname === location.pathname &&
        url.searchParams.get("view") === view && !url.searchParams.has("id") && !url.hash) {
      history.back()
      return
    }
  }
  router.replace(`?view=${view}`)
}
