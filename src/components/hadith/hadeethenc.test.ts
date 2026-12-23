import { afterEach, describe, expect, it, vi } from "vitest"
import { getTopicPage, getTranslation, searchHadiths, toTopicHadith } from "./hadeethenc"

const signal = new AbortController().signal
const row = { id: "42", hadeeth: "نصّ الاختبار", explanation: "شرح الاختبار", hints: ["فائدة"], translations: ["en"] }

afterEach(() => { vi.unstubAllGlobals() })

describe("HadeethEnc", () => {
  it("keeps the original text and binds the reference to its own ID", () => {
    const { item, entry, english } = toTopicHadith(row)
    expect(item.ar.text).toBe(row.hadeeth)
    expect(entry?.sourceUrl).toBe("https://hadeethenc.com/ar/browse/hadith/42")
    expect(entry?.benefits).toEqual(row.hints)
    expect(english).toBe(true)
  })

  it("rejects invalid IDs and missing Arabic content", () => {
    expect(() => toTopicHadith({ ...row, id: "../" })).toThrow()
    expect(() => toTopicHadith({ ...row, hadeeth: null })).toThrow()
  })

  it("treats a 204 search as empty and safely encodes the query", async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: true, status: 204 })
    vi.stubGlobal("fetch", fetch)
    expect(await searchHadiths("أ & ب", signal)).toEqual([])
    expect(new URL(fetch.mock.calls[0][0]).searchParams.get("phrase")).toBe("أ & ب")
  })

  it("preserves the requested order even when the batch is reversed", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => [row, { ...row, id: "7" }] }))
    const page = await getTopicPage({ title: "test", ids: ["7", "42"] }, 1, signal)
    expect(page.rows.map(v => v.item.hadithNumber)).toEqual(["7", "42"])
  })

  it("never pairs a translation with a different hadith", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => row }))
    await expect(getTranslation("7", signal)).rejects.toThrow()
  })
})
