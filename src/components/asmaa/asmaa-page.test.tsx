import { fireEvent, render, screen } from "@testing-library/react"
import { expect, it, vi } from "vitest"
import { AsmaaPage } from "./asmaa-page"

it("returns to filtered names and remembers favorites and counts", () => {
  const scroll = vi.spyOn(window, "scrollTo").mockImplementation(() => {})
  try {
    render(<AsmaaPage onBack={vi.fn()} />)
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Ar-Rahman" } })
    fireEvent.click(screen.getByText("Ar-Rahman"))
    fireEvent.click(screen.getByRole("button", { name: "تسبيحة" }))
    fireEvent.click(screen.getByRole("button", { name: "أضف إلى المفضلة" }))
    fireEvent.click(screen.getByRole("button", { name: "رجوع للأسماء" }))
    expect(screen.getByRole("searchbox")).toHaveValue("Ar-Rahman")
    fireEvent.click(screen.getByText("Ar-Rahman"))
    expect(screen.getByRole("button", { name: "إزالة من المفضلة" })).toHaveAttribute("aria-pressed", "true")
    expect(screen.getByRole("button", { name: "تسبيحة" })).toHaveTextContent("1")
  } finally {
    scroll.mockRestore()
  }
})
