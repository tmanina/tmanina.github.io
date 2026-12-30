"use client"

import { useEffect, useState } from "react"
import { loadInitialQiblaLocation, QIBLA_LOCATION_STORAGE_KEY } from "@/lib/qibla"

export function usePrayerPlace() {
  const [place, setPlace] = useState(loadInitialQiblaLocation)
  useEffect(() => {
    const sync = (e: Event) => {
      if (
        e instanceof StorageEvent &&
        e.key &&
        e.key !== QIBLA_LOCATION_STORAGE_KEY &&
        e.key !== "selectedPrayerCity"
      )
        return
      setPlace(loadInitialQiblaLocation())
    }
    window.addEventListener("storage", sync)
    window.addEventListener("tmanina-city-updated", sync)
    return () => {
      window.removeEventListener("storage", sync)
      window.removeEventListener("tmanina-city-updated", sync)
    }
  }, [])
  return place
}
