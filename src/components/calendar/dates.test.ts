import { describe, expect, it } from "vitest"
import { civil, events, month, parts, row, start } from "./dates"

describe("calendar", () => {
  it("maps the reference day, spans the new year and supports leap dates", () => {
    const n = civil(2026, 12, 28)
    expect(parts(n)).toEqual({ d: 19, m: 7, y: 1448 })
    expect(month(n).first).toBe(civil(2026, 12, 10))
    expect(month(n).last).toBe(civil(2027, 1, 8))
    expect(month(civil(2024, 2, 29), false).days.length).toBe(29)
    expect(row(n, "sohag").times).toHaveLength(6)
    expect(row(n, "sohag").times).not.toEqual(row(n, "cairo").times)
  })
  it("round-trips every Hijri month start across the conversion range", () => {
    for (let y = 1300; y <= 1600; y++)
      for (let m = 1; m <= 12; m++) {
        const first = start(y, m)
        expect(parts(first)).toEqual({ y, m, d: 1 })
        expect([29, 30]).toContain(start(y, m + 1) - first)
      }
  })
  it("avoids voluntary fasting labels during Ramadan and on tashriq", () => {
    const list = events(1448)
    expect(list.find((e) => e.title.includes("الإسراء"))?.n).toBe(civil(2027, 1, 5))
    expect(
      list.some(
        (e) =>
          e.group === 3 && (parts(e.n).m === 9 || (parts(e.n).m === 12 && parts(e.n).d === 13)),
      ),
    ).toBe(false)
  })
})
