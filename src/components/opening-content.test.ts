import { it, expect } from "vitest"
import cards from "./opening-cards.json"
import base from "./lesson-index.json"
import extra from "./additional-lessons.json"

it("keeps opening references, page destinations and explanations complete", () => {
  for (const verse of cards.verses) {
    expect(verse.ref).toMatch(/^\d+:\d+$/)
    expect(verse.page).toBeGreaterThanOrEqual(1)
    expect(verse.page).toBeLessThanOrEqual(604)
  }
  for (const item of cards.hadiths) {
    expect(item.grade).toBe("صحيح")
    expect(item.source).toBeTruthy()
  }
  for (const group of [cards.verses, cards.hadiths]) {
    expect(group.length).toBeGreaterThan(1)
    expect(new Set(group.map(item => item.ref)).size).toBe(group.length)
    expect(group.every(item=>item.details && item.text)).toBe(true)
  }
})

it("only adds distinct HTTPS streams from the reviewed collections", () => {
  const all = [...base, ...extra].flat()
  expect(new Set(all.map(item=>item.audio)).size).toBe(all.length)
  for(const item of extra.flat()) {
    expect(item.audio).toMatch(/^https:\/\/(archive\.org\/download\/www\.arabp2p\.com_202506|d1\.islamhouse\.com\/data\/ar)\//)
  }
})
