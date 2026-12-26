import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { TasbihCircle } from "./tasbih-circle"

const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }))
const advance = () => act(() => { vi.advanceTimersByTime(500) })

function finishDhikr() {
  const ring = screen.getByRole("button", { name: / — / })
  for (let i = 0; i < 3; i++) fireEvent.click(ring)
}

describe("Tasbih circle", () => {
  afterEach(() => { vi.useRealTimers() })

  it("skips completed adhkar after manual selection and finishes the round", () => {
    vi.useFakeTimers()
    render(<TasbihCircle />)
    finishDhikr()
    advance()
    press("أستغفر الله")
    finishDhikr()
    advance()
    expect(screen.getByRole("button", { name: /^الحمد لله — / })).toBeEnabled()
    for (let i = 0; i < 4; i++) {
      finishDhikr()
      advance()
    }
    press("أعد التسبيح")
    expect(screen.getByRole("button", { name: /^سبحان الله — / })).toBeEnabled()
  })

  it("cancels a pending move when the user resets", () => {
    vi.useFakeTimers()
    render(<TasbihCircle />)
    finishDhikr()
    press("إعادة تعيين حلقة التسبيح")
    advance()
    expect(screen.getByRole("button", { name: /^سبحان الله — / })).toBeEnabled()
  })
})
