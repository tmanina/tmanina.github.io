import { describe, it, expect, beforeEach } from "vitest"
import {
  buildKhatmaSchedule,
  computeKhatmaSummary,
  createDefaultKhatmaState,
  formatTime12Ar,
  KHATMA_STORAGE_KEY,
  loadKhatmaState,
  markPageRangeRead,
  recordReadPage,
  SAHABA_SCHEDULE,
  saveKhatmaState,
} from "./khatma"
import { TOTAL_PAGES } from "@/components/quran-reader/utils"

describe("khatma engine", () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it("Sahaba 7-day schedule covers pages 1..604 contiguously without gaps", () => {
    expect(SAHABA_SCHEDULE).toHaveLength(7)
    expect(SAHABA_SCHEDULE.map(d => d.letter).join("")).toBe("فميبشوق")
    expect(SAHABA_SCHEDULE[0].startPage).toBe(1)
    expect(SAHABA_SCHEDULE[6].endPage).toBe(TOTAL_PAGES)
    for (let i = 1; i < SAHABA_SCHEDULE.length; i++) {
      expect(SAHABA_SCHEDULE[i].startPage).toBe(SAHABA_SCHEDULE[i - 1].endPage + 1)
    }
  })

  it("builds contiguous 1..604 schedules for 5, 6, 30, and custom day counts", () => {
    for (const [planId, customDays, expectedDays] of [
      ["five", 30, 5],
      ["six", 30, 6],
      ["thirty", 30, 30],
      ["custom", 14, 14],
    ] as const) {
      const schedule = buildKhatmaSchedule(planId, customDays)
      expect(schedule).toHaveLength(expectedDays)
      expect(schedule[0].startPage).toBe(1)
      expect(schedule[schedule.length - 1].endPage).toBe(TOTAL_PAGES)
      for (let i = 1; i < schedule.length; i++) {
        expect(schedule[i].startPage).toBe(schedule[i - 1].endPage + 1)
      }
    }
  })

  it("deduplicates recorded pages and tracks daily reading log and streaks", () => {
    let state = createDefaultKhatmaState()
    const r1 = recordReadPage(state, 1, "2026-12-21")
    expect(r1.newlyRecordedInKhatma).toBe(true)
    expect(r1.newlyRecordedToday).toBe(true)
    state = r1.state

    // Recording same page on same day is a no-op
    const rDup = recordReadPage(state, 1, "2026-12-21")
    expect(rDup.newlyRecordedInKhatma).toBe(false)
    expect(rDup.newlyRecordedToday).toBe(false)

    // Next day reading page 2 extends streak to 2 days
    const r2 = recordReadPage(state, 2, "2026-12-22")
    state = r2.state
    const summary = computeKhatmaSummary(state, new Date("2026-12-22T12:00:00"))
    expect(summary.readCount).toBe(2)
    expect(summary.streakDays).toBe(2)
    expect(summary.nextUnreadPage).toBe(3)
  })

  it("advances to day 2 when day 1 range is completed", () => {
    let state = createDefaultKhatmaState()
    state = { ...state, planId: "sahaba" }
    state = markPageRangeRead(state, 1, 105, "2026-12-22")
    const summary = computeKhatmaSummary(state, new Date("2026-12-22T12:00:00"))
    expect(summary.currentDayIndex).toBe(1)
    expect(summary.todayAssignment.letter).toBe("م")
    expect(summary.nextUnreadPage).toBe(106)
  })

  it("loads and persists khatma state safely with fallback on corrupt storage", () => {
    const state = {
      ...createDefaultKhatmaState(),
      planId: "six" as const,
      readPages: [1, 2, 3],
      reminder: { enabled: true, time: "19:00" },
    }
    saveKhatmaState(state)
    expect(loadKhatmaState()).toMatchObject({
      planId: "six",
      readPages: [1, 2, 3],
      reminder: { enabled: true, time: "19:00" },
    })

    window.localStorage.setItem(KHATMA_STORAGE_KEY, "{broken-json")
    expect(loadKhatmaState().readPages).toEqual([])
  })

  it("formats 24h time in Arabic 12h format", () => {
    expect(formatTime12Ar("05:30")).toBe("٥:٣٠ ص")
    expect(formatTime12Ar("20:00")).toBe("٨:٠٠ م")
  })
})
