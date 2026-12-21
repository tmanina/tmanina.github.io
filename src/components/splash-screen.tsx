"use client"

import * as React from "react"
import { TmaninaMark } from "@/components/tmanina-mark"
import styles from "./splash-screen.module.css"

interface SplashScreenProps {
  onFinish: () => void
}

export function SplashScreen({ onFinish }: SplashScreenProps) {
  const [isExiting, setIsExiting] = React.useState(false)

  const onFinishRef = React.useRef(onFinish)

  React.useEffect(() => {
    onFinishRef.current = onFinish
  }, [onFinish])

  React.useEffect(() => {
    // Mark splash as seen on first visit
    const seen = localStorage.getItem("splashSeen")
    if (seen === "true") {
      onFinishRef.current()
      return
    }

    // Start exit animation slightly before the total duration
    const exitTimer = setTimeout(() => {
      setIsExiting(true)
    }, 1500)

    // Complete and unmount
    const finishTimer = setTimeout(() => {
      localStorage.setItem("splashSeen", "true")
      onFinishRef.current()
    }, 2000)

    return () => {
      clearTimeout(exitTimer)
      clearTimeout(finishTimer)
    }
  }, [])

  return (
    <div className={`${styles.splashContainer} ${isExiting ? styles.splashExit : ""}`}>
      <div className={styles.contentWrapper}>
        <div className={styles.iconWrapper}>
          <TmaninaMark className={styles.mainIcon} />
        </div>

        <h1 className={styles.title}>طمأنينة</h1>

        <div className={styles.divider}></div>

        <p className={styles.subtitle}>
          رفيقك في رحلة التقرب إلى الله
        </p>
      </div>
    </div>
  )
}
