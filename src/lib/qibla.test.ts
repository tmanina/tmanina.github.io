import { describe, expect, it } from "vitest"
import {
  calculateDistanceToKaabaKm,
  calculateQiblaBearing,
  findNearestEgyptCity,
  getCompassDirectionLabel,
  shortestAngleDelta,
} from "./qibla"

describe("Qibla calculation engine", () => {
  it("computes accurate Qibla bearing for Cairo (~136° SE)", () => {
    const bearing = calculateQiblaBearing(30.0444, 31.2357)
    expect(bearing).toBeGreaterThan(134)
    expect(bearing).toBeLessThan(138)
    expect(getCompassDirectionLabel(bearing)).toBe("الجنوب الشرقي")
  })

  it("computes accurate Qibla bearing for Alexandria (~135° SE) and Aswan (~112° ESE)", () => {
    const alex = calculateQiblaBearing(31.2001, 29.9187)
    expect(alex).toBeGreaterThan(133)
    expect(alex).toBeLessThan(137)

    const aswan = calculateQiblaBearing(24.0889, 32.8998)
    expect(aswan).toBeGreaterThan(108)
    expect(aswan).toBeLessThan(116)
  })

  it("computes realistic distance to Kaaba in km", () => {
    const cairoDist = calculateDistanceToKaabaKm(30.0444, 31.2357)
    expect(cairoDist).toBeGreaterThan(1250)
    expect(cairoDist).toBeLessThan(1320)
  })

  it("computes shortest signed angle delta across 0/360 wraparound", () => {
    expect(shortestAngleDelta(350, 10)).toBe(20)
    expect(shortestAngleDelta(10, 350)).toBe(-20)
    expect(shortestAngleDelta(136, 136)).toBe(0)
  })

  it("maps GPS coordinates to the nearest Egyptian governorate", () => {
    expect(findNearestEgyptCity(30.05, 31.24)).toBe("cairo")
    expect(findNearestEgyptCity(31.21, 29.92)).toBe("alexandria")
  })
})
