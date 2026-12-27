import { expect, it } from "vitest"
import { egyptCities } from "@/lib/egypt-prayer-cities"
import { civil } from "./dates"
import { checkedTimes } from "./source"

const n = civil(2026, 12, 28)
const example = {
  meta: { ...egyptCities.sohag, timezone: "Africa/Cairo", method: { id: 5 } },
  date: { gregorian: { date: "28-12-2026" }, hijri: { date: "19-07-1448", method: "UAQ" } },
  timings: {
    Fajr: "05:10 (EET)",
    Sunrise: "06:42",
    Dhuhr: "11:51",
    Asr: "14:49",
    Maghrib: "17:09",
    Isha: "18:28",
  },
}
it("verifies the Hijri date independently of valid prayer times", () => {
  expect(checkedTimes(example, n, "sohag")).toMatchObject({
    match: true,
    times: ["05:10", "06:42", "11:51", "14:49", "17:09", "18:28"],
  })
  const other = structuredClone(example)
  other.date.hijri.date = "18-07-1448"
  expect(checkedTimes(other, n, "sohag").match).toBe(false)
})
it("rejects incorrect date, coordinates, method and incomplete or disordered times", () => {
  expect(() => checkedTimes(example, n + 1, "sohag")).toThrow()
  expect(() => checkedTimes(example, n, "cairo")).toThrow()
  for (const bad of [
    null,
    { ...example, meta: { ...example.meta, method: { id: 4 } } },
    ...["", "25:00", "07:30"].map((Fajr) => ({
      ...example,
      timings: { ...example.timings, Fajr },
    })),
  ])
    expect(() => checkedTimes(bad, n, "sohag")).toThrow()
})
