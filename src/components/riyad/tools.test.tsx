import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { Tools } from "./tools"
import type { Hadith } from "./hadith"
import { copyMatnImage, sharePageImage } from "./page-share"

vi.mock("./page-share", () => ({ copyMatnImage: vi.fn(), sharePageImage: vi.fn() }))

const item: Hadith = {
  id: 11, key: "11:0", number: "١", end: 11, part: "1", printed: 11, title: "",
  body: ["المتن"], notes: [], explanation: ["الشرح"], group: [],
}
const props = { page: item, size: 24, resize: vi.fn(), marked: false, bookmark: vi.fn(), notify: vi.fn() }
afterEach(() => { vi.clearAllMocks() })

it.each([2348, 9260] as const)("copies the selected matn in %i without sharing a page", async book => {
  vi.mocked(copyMatnImage).mockResolvedValueOnce(true)
  render(<Tools {...props} book={book} item={item} />)
  fireEvent.click(screen.getByRole("button", { name: "مشاركة الحديث" }))
  fireEvent.click(screen.getByRole("button", { name: "نسخ صورة المتن" }))
  await waitFor(() => expect(props.notify).toHaveBeenCalledWith("تم نسخ صورة المتن.", "success"))
  expect(copyMatnImage).toHaveBeenCalledWith(book, item)
  expect(sharePageImage).not.toHaveBeenCalled()
})

it("reports a blocked clipboard without claiming success", async () => {
  vi.mocked(copyMatnImage).mockRejectedValueOnce(new DOMException("blocked", "NotAllowedError"))
  render(<Tools {...props} book={9260} item={item} />)
  fireEvent.click(screen.getByRole("button", { name: "مشاركة الحديث" }))
  fireEvent.click(screen.getByRole("button", { name: "نسخ صورة المتن" }))
  await waitFor(() => expect(props.notify).toHaveBeenCalledWith(expect.stringContaining("تعذّر نسخ"), "warning"))
  expect(sharePageImage).not.toHaveBeenCalled()
})

it("still shares ordinary pages", async () => {
  vi.mocked(sharePageImage).mockResolvedValueOnce("downloaded")
  render(<Tools {...props} book={2348} />)
  fireEvent.click(screen.getByRole("button", { name: "مشاركة الصفحة" }))
  fireEvent.click(screen.getByRole("button", { name: "مشاركة كصورة" }))
  await waitFor(() => expect(props.notify).toHaveBeenCalledWith("تم تنزيل صورة الصفحة."))
  expect(copyMatnImage).not.toHaveBeenCalled()
})
