import { egyptCities, type City } from "@/lib/egypt-prayer-cities"

export const KAABA_LAT = 21.422487
export const KAABA_LNG = 39.826206

export const QIBLA_LOCATION_STORAGE_KEY = "tmanina_qibla_location_v1"
const PRAYER_CITY_STORAGE_KEY = "selectedPrayerCity"

export interface SavedQiblaLocation {
  latitude: number
  longitude: number
  label: string
  source: "gps" | "city"
  cityKey?: City
  accuracy?: number
  updatedAt: number
}

const toRad = (deg: number) => (deg * Math.PI) / 180
const toDeg = (rad: number) => (rad * 180) / Math.PI

/**
 * Great-circle initial bearing from (lat, lng) to the Holy Kaaba in degrees [0, 360).
 */
export function calculateQiblaBearing(latitude: number, longitude: number): number {
  const phi1 = toRad(latitude)
  const phi2 = toRad(KAABA_LAT)
  const dLambda = toRad(KAABA_LNG - longitude)

  const y = Math.sin(dLambda) * Math.cos(phi2)
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda)

  const bearing = (toDeg(Math.atan2(y, x)) + 360) % 360
  return Math.round(bearing * 10) / 10
}

/**
 * Haversine distance from (lat, lng) to the Holy Kaaba in kilometers.
 */
export function calculateDistanceToKaabaKm(latitude: number, longitude: number): number {
  const R = 6371
  const dLat = toRad(KAABA_LAT - latitude)
  const dLng = toRad(KAABA_LNG - longitude)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(latitude)) * Math.cos(toRad(KAABA_LAT)) * Math.sin(dLng / 2) ** 2
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return Math.round(R * c)
}

/**
 * Shortest signed angular difference from `currentHeading` to `targetBearing` in (-180, 180].
 * Positive means turn right (clockwise); negative means turn left (counter-clockwise).
 */
export function shortestAngleDelta(currentHeading: number, targetBearing: number): number {
  const raw = ((targetBearing - currentHeading + 540) % 360) - 180
  return Math.round(raw)
}

export function getCompassDirectionLabel(degrees: number): string {
  const normalized = ((degrees % 360) + 360) % 360
  const labels = [
    "الشمال",
    "الشمال الشرقي",
    "الشرق",
    "الجنوب الشرقي",
    "الجنوب",
    "الجنوب الغربي",
    "الغرب",
    "الشمال الغربي",
  ]
  const index = Math.round(normalized / 45) % 8
  return labels[index]
}

export function findNearestEgyptCity(latitude: number, longitude: number): City {
  const entries = Object.entries(egyptCities) as Array<[City, (typeof egyptCities)[City]]>
  let bestCity: City = "cairo"
  let bestDist = Number.POSITIVE_INFINITY

  for (const [key, info] of entries) {
    const dLat = toRad(info.latitude - latitude)
    const dLng = toRad(info.longitude - longitude)
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(latitude)) * Math.cos(toRad(info.latitude)) * Math.sin(dLng / 2) ** 2
    const dist = 2 * 6371 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
    if (dist < bestDist) {
      bestDist = dist
      bestCity = key
    }
  }
  return bestCity
}

export function loadInitialQiblaLocation(): SavedQiblaLocation {
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(QIBLA_LOCATION_STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SavedQiblaLocation>
        if (
          typeof parsed.latitude === "number" &&
          Number.isFinite(parsed.latitude) &&
          typeof parsed.longitude === "number" &&
          Number.isFinite(parsed.longitude) &&
          typeof parsed.label === "string"
        ) {
          return {
            latitude: parsed.latitude,
            longitude: parsed.longitude,
            label: parsed.label,
            source: parsed.source === "gps" ? "gps" : "city",
            cityKey: parsed.cityKey,
            accuracy: parsed.accuracy,
            updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : Date.now(),
          }
        }
      }
    } catch {
      // ignore
    }

    // Fall back to the city selected in Prayer Times so both stay synchronized
    try {
      const savedCity = window.localStorage.getItem(PRAYER_CITY_STORAGE_KEY)
      if (savedCity && Object.prototype.hasOwnProperty.call(egyptCities, savedCity)) {
        const cityKey = savedCity as City
        const info = egyptCities[cityKey]
        return {
          latitude: info.latitude,
          longitude: info.longitude,
          label: `${info.name}، مصر`,
          source: "city",
          cityKey,
          updatedAt: Date.now(),
        }
      }
    } catch {
      // ignore
    }
  }

  const cairo = egyptCities.cairo
  return {
    latitude: cairo.latitude,
    longitude: cairo.longitude,
    label: `${cairo.name}، مصر`,
    source: "city",
    cityKey: "cairo",
    updatedAt: Date.now(),
  }
}

export function saveQiblaLocation(location: SavedQiblaLocation) {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(QIBLA_LOCATION_STORAGE_KEY, JSON.stringify(location))
    if (location.cityKey && Object.prototype.hasOwnProperty.call(egyptCities, location.cityKey)) {
      window.localStorage.setItem(PRAYER_CITY_STORAGE_KEY, location.cityKey)
      window.dispatchEvent(new Event("tmanina-city-updated"))
    }
  } catch {
    // ignore
  }
}
