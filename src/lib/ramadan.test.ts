import { describe, it, expect, beforeEach } from "vitest"
import {
  computePrepStreak,
  createDefaultRamadanPrepState,
  formatDaysArabic,
  getRamadanSeason,
  loadRamadanPrepState,
  RAMADAN_STORAGE_KEY,
  saveRamadanPrepState,
  toggleDailyRamadanTask,
  toggleFastingDay,
} from "./ramadan"

describe("ramadan seasonal lifecycle", () => {
  it("shows countdown during Rajab with exact days until Ramadan and White Day detection", () => {
    const info = getRamadanSeason(new Date("2026-12-23T12:00:00+02:00"))
    expect(info.phase).toBe("countdown")
    expect(info.hijri.month).toBe(7)
    expect(info.hijri.day).toBe(14)
    expect(info.daysUntilRamadan).toBe(47)
    expect(info.isWhiteDay).toBe(true)
  })

  it("transitions to 1 Ramadan automatically on the first day of Ramadan", () => {
    const info = getRamadanSeason(new Date("2027-02-08T12:00:00+02:00"))
    expect(info.phase).toBe("ramadan")
    expect(info.ramadanDay).toBe(1)
    expect(info.isLastTenNights).toBe(false)
  })

  it("detects odd nights in the last ten nights of Ramadan", () => {
    const info = getRamadanSeason(new Date("2027-03-06T12:00:00+02:00"))
    expect(info.phase).toBe("ramadan")
    expect(info.ramadanDay).toBe(27)
    expect(info.isLastTenNights).toBe(true)
    expect(info.isOddLastTenDay).toBe(true)
  })

  it("transitions to Eid al-Fitr on 1 Shawwal and hides automatically after 3 Shawwal", () => {
    const eid = getRamadanSeason(new Date("2027-03-09T12:00:00+02:00"))
    expect(eid.phase).toBe("eid")
    expect(eid.eidDay).toBe(1)

    const afterEid = getRamadanSeason(new Date("2027-03-15T12:00:00+02:00"))
    expect(afterEid.phase).toBe("hidden")
  })

  it("formats Arabic day counts grammatically", () => {
    expect(formatDaysArabic(1)).toBe("يوم واحد على رمضان")
    expect(formatDaysArabic(2)).toBe("يومان على رمضان")
    expect(formatDaysArabic(7)).toBe("أيام على رمضان")
    expect(formatDaysArabic(47)).toBe("يومًا على رمضان")
  })
})

describe("ramadan preparation persistence", () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it("toggles daily worship tasks, fasting days, and computes streaks safely", () => {
    let state = createDefaultRamadanPrepState()
    state = toggleDailyRamadanTask(state, "quran-wird", "2026-12-22")
    state = toggleDailyRamadanTask(state, "quran-wird", "2026-12-23")
    state = toggleDailyRamadanTask(state, "adhkar", "2026-12-23")
    state = toggleFastingDay(state, "2026-12-23")
    saveRamadanPrepState(state)

    const loaded = loadRamadanPrepState()
    expect(loaded.dailyTasks["2026-12-23"]).toEqual(["quran-wird", "adhkar"])
    expect(loaded.fastingDays["2026-12-23"]).toBe(true)
    expect(computePrepStreak(loaded, new Date("2026-12-23T12:00:00+02:00"))).toBe(2)

    window.localStorage.setItem(RAMADAN_STORAGE_KEY, "{invalid")
    expect(loadRamadanPrepState()).toEqual({ dailyTasks: {}, fastingDays: {} })
  })
})
