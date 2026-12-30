import { validPoint, validZone, type PrayerPlace } from "./qibla"

// Compact GeoNames cities15000 extract, CC BY 4.0. GPS stays on the device.
const namesByRow = new WeakMap<string[], string[]>()
let directory: string[][] | undefined
async function cities() {
  return (directory ??= (await import("./prayer-places.json")).default.flatMap((block) =>
    block.split("\n").map((line) => line.split("|")),
  ))
}

const normalize = (v: string) =>
  v
    .normalize("NFD")
    .toLowerCase()
    .replace(/[\u0300-\u036f\u064b-\u065f\sـ-]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/^توكيو$/, "طوكيو")
function fromRow([name, arabic, countryCode, timeZone, lat, lon]: string[]): PrayerPlace {
  let country = countryCode
  try {
    country = new Intl.DisplayNames("ar", { type: "region" }).of(countryCode) || country
  } catch {}
  return {
    label: (arabic || name) + "، " + country,
    countryCode,
    timeZone,
    latitude: +lat,
    longitude: +lon,
    updatedAt: Date.now(),
    source: "city",
  }
}

export async function nearestPlace(
  latitude: number,
  longitude: number,
  accuracy: number,
): Promise<PrayerPlace> {
  if (!validPoint(latitude, longitude)) throw Error("Invalid coordinates")
  let best = Infinity
  let closest: string[] | undefined
  const rad = Math.PI / 180
  for (const row of await cities()) {
    const lat = +row[4],
      lon = +row[5]
    const score =
      Math.sin(((lat - latitude) * rad) / 2) ** 2 +
      Math.cos(lat * rad) * Math.cos(latitude * rad) * Math.sin(((lon - longitude) * rad) / 2) ** 2
    if (score < best) {
      best = score
      closest = row
    }
  }
  if (!closest) throw Error("Empty city index")
  const place = fromRow(closest)
  return {
    ...place,
    latitude,
    longitude,
    accuracy: Math.round(accuracy),
    source: "gps",
    timeZone: validZone(place.timeZone) ? place.timeZone : Intl.DateTimeFormat().resolvedOptions().timeZone,
  }
}

export async function localPlaces(input: string) {
  const query = normalize(input)
  if (query.length < 2) return []
  const exact: string[][] = [],
    prefix: string[][] = []
  for (const row of await cities()) {
    let names = namesByRow.get(row)
    if (!names) {
      names = [normalize(row[0]), normalize(row[1])]
      namesByRow.set(row, names)
    }
    if (names.includes(query)) exact.push(row)
    else if (prefix.length < 8 && names.some((n) => n.startsWith(query))) prefix.push(row)
  }
  return [...exact, ...prefix]
    .slice(0, 8)
    .map(fromRow)
    .filter((p) => validZone(p.timeZone))
}

export async function onlinePlaces(input: string, signal: AbortSignal): Promise<PrayerPlace[]> {
  const url = new URL("https://geocoding-api.open-meteo.com/v1/search")
  url.search = new URLSearchParams({ name: input.trim(), language: "ar", count: "10" }).toString()
  const response = await fetch(url, { signal, credentials: "omit" })
  if (!response.ok) throw Error("Search unavailable")
  const data = await response.json()
  if (!Array.isArray(data?.results)) return []
  return data.results.flatMap((r: Record<string, unknown>) => {
    const { latitude, longitude, timezone, name, country_code } = r
    if (
      typeof latitude !== "number" ||
      typeof longitude !== "number" ||
      !validPoint(latitude, longitude) ||
      !validZone(timezone) ||
      typeof name !== "string" ||
      !name.trim() ||
      typeof country_code !== "string" ||
      !/^[A-Z]{2}$/.test(country_code)
    )
      return []
    const label = [...new Set([name, r.admin1, r.country].filter((v) => typeof v === "string" && v))]
      .join("، ")
      .slice(0, 150)
    return [
      {
        latitude,
        longitude,
        label,
        timeZone: timezone,
        countryCode: country_code,
        source: "city",
        updatedAt: Date.now(),
      },
    ]
  })
}
