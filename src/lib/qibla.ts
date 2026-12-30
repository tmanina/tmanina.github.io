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
  timeZone?: string
  countryCode?: string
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
  const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda)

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
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(latitude)) * Math.cos(toRad(KAABA_LAT)) * Math.sin(dLng / 2) ** 2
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

export type PrayerPlace = SavedQiblaLocation & { timeZone: string; countryCode: string }
export type PrayerCity = City | PrayerPlace

export function resolvePlace(city: PrayerCity): PrayerPlace {
  if (typeof city !== "string") return city
  const { latitude, longitude, name } = egyptCities[city]
  return {
    latitude,
    longitude,
    label: name + "، مصر",
    cityKey: city,
    source: "city",
    timeZone: "Africa/Cairo",
    countryCode: "EG",
    updatedAt: 0,
  }
}

export function validZone(zone: unknown): zone is string {
  if (typeof zone !== "string" || !zone || zone.length > 80) return false
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone })
    return true
  } catch {
    return false
  }
}

export function validPoint(lat: number, lon: number) {
  return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180
}

export function loadInitialQiblaLocation(): PrayerPlace {
  let city: City | undefined
  try {
    const key = localStorage.getItem(PRAYER_CITY_STORAGE_KEY)
    if (key && Object.prototype.hasOwnProperty.call(egyptCities, key)) city = key as City
    const loc: SavedQiblaLocation | null = JSON.parse(
      localStorage.getItem(QIBLA_LOCATION_STORAGE_KEY) || "null",
    )
    if (loc && validPoint(loc.latitude, loc.longitude) && typeof loc.label === "string" && loc.label.trim()) {
      if (validZone(loc.timeZone) && loc.countryCode && /^[A-Z]{2}$/.test(loc.countryCode)) {
        if (
          loc.source === "city" &&
          loc.cityKey &&
          Object.prototype.hasOwnProperty.call(egyptCities, loc.cityKey)
        ) {
          return { ...resolvePlace(loc.cityKey), updatedAt: loc.updatedAt }
        }
        return { ...loc, cityKey: undefined, timeZone: loc.timeZone, countryCode: loc.countryCode }
      }
      if (loc.source === "gps") {
        const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
        return {
          ...loc,
          cityKey: undefined,
          label: "موقع محفوظ",
          timeZone: zone,
          countryCode: zone === "Africa/Cairo" ? "EG" : "ZZ",
        }
      }
      if (!city && loc.cityKey && Object.prototype.hasOwnProperty.call(egyptCities, loc.cityKey))
        city = loc.cityKey
    }
  } catch {
    /* Missing or invalid legacy selection. */
  }
  return resolvePlace(city ?? "cairo")
}

export function saveQiblaLocation(location: PrayerPlace) {
  if (!validPoint(location.latitude, location.longitude) || !validZone(location.timeZone))
    throw Error("Invalid place")
  localStorage.setItem(QIBLA_LOCATION_STORAGE_KEY, JSON.stringify({ ...location, updatedAt: Date.now() }))
  if (location.cityKey) localStorage.setItem(PRAYER_CITY_STORAGE_KEY, location.cityKey)
  else localStorage.removeItem(PRAYER_CITY_STORAGE_KEY)
  window.dispatchEvent(new Event("tmanina-city-updated"))
}
