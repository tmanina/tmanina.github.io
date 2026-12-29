import { fireEvent, render, screen } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { VerseTafsir } from "./verse-tafsir"

const props = {
  verse: "2:43", night: false, favorite: false,
  load: async () => ({ text: "نص الاختبار", family: "test", glyphs: "" }),
  move: vi.fn(), close: vi.fn(), read: vi.fn(), openChapter: vi.fn(), copy: vi.fn(), toggle: vi.fn(), error: vi.fn(),
}
const response = (id: number, key: string, text: string) => ({
  ok: true, json: async () => ({ tafsir: { resource_id: id, verses: { [key]: {} }, text } }),
})
const button = (name: string) => screen.getByRole("button", { name })
afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

it("keeps attribution on copy and remembers the selected source", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(response(16, "2:43", "<p>شرح</p>"))
    .mockResolvedValue(response(91, "2:43", "<b>اختبار</b>")))
  const view = render(<VerseTafsir {...props} />)
  await screen.findByText("شرح")
  fireEvent.click(button("السعدي"))
  await screen.findByText("اختبار")
  fireEvent.click(button("نسخ الآية والتفسير"))
  expect(props.copy).toHaveBeenCalledWith(expect.stringContaining("تفسير السعدي\n\nاختبار"))
  view.unmount()
  render(<VerseTafsir {...props} />)
  await screen.findByText("اختبار")
  expect(button("السعدي").getAttribute("aria-pressed")).toBe("true")
})

it("rejects mismatched verses and supports retry after network errors", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(response(16,"2:44","خطأ"))
    .mockRejectedValueOnce(new Error()).mockResolvedValueOnce(response(16,"2:43","نجاح")))
  render(<VerseTafsir {...props} />)
  for (let i = 0; i < 2; i++) {
    fireEvent.click(await screen.findByText("إعادة المحاولة"))
  }
  await screen.findByText("نجاح")
  expect(screen.queryByText("خطأ")).toBeNull()
})
