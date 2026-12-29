import { expect, it } from "vitest"
import { readers } from "./verse-playback"
import { hasWordTimings, wordTimings } from "./word-timings"

it("loads seven ordered word pairs for 2:43 from each indexed reader", async () => {
  const indexed = readers.filter(hasWordTimings)
  expect(indexed).toHaveLength(25)
  for (const reader of indexed) {
    const times = await wordTimings(reader, "2:43")
    expect(times, reader[0]).toHaveLength(14)
    expect(
      times?.every(
        (t, i) => Number.isFinite(t) && t >= 0 && (!i || (i % 2 ? t > times[i - 1] : t >= times[i - 1])),
      ),
    ).toBe(true)
  }
}, 30000)

it("does not shift a later verse into a missing slot", async () => {
  const reader = readers.find((r) => r[0] === "Saood_ash-Shuraym_128kbps")!
  expect(await wordTimings(reader, "12:76")).toBeUndefined()
  expect(await wordTimings(reader, "12:77")).toBeDefined()
})

it("keeps whole-verse highlighting for the ten readers without matching tables", async () => {
  const remaining = readers.filter(r => !hasWordTimings(r))
  expect(remaining).toHaveLength(10)
  for (const reader of remaining) {
    expect(await wordTimings(reader, "2:43")).toBeUndefined()
  }
})
