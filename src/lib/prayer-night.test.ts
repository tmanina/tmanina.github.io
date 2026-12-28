import { expect, it } from "vitest"
import { adjacentDay, nightTimes, prayerClock, prayerInstant } from "./prayer-night"
it("uses the following dawn across year and leap boundaries", () => {
  expect(adjacentDay("31-12-2026", 1)).toBe("01-01-2027")
  expect(adjacentDay("01-03-2024", -1)).toBe("29-02-2024")
  expect(nightTimes("31-12-2026", "17:15", "05:15")).toEqual({ middle: "23:15", third: "01:15" })
  expect(new Date(prayerInstant("28-12-2026", "05:10")).toISOString()).toBe(
    "2026-12-28T03:10:00.000Z",
  )
})
it("distinguishes noon and midnight", () => {
  expect(prayerClock("00:01")).toBe("12:01 ص")
  expect(prayerClock("12:01")).toBe("12:01 م")
  expect(prayerClock("18:40")).toBe("06:40 م")
})
