import { expect, it, vi } from "vitest"
import { adhkarAudio } from "./adhkar-audio"

it("keeps the new recording active if the previous play promise rejects late", async () => {
  const audio = document.createElement("audio")
  audio.pause = vi.fn()
  audio.load = vi.fn()
  let interrupt!: () => void
  const pending = new Promise<void>((_, reject) => {
    interrupt = () => reject(new DOMException("Interrupted", "AbortError"))
  })
  audio.play = vi.fn().mockReturnValueOnce(pending).mockResolvedValue(undefined)
  vi.stubGlobal("Audio", vi.fn(() => audio))
  const onError = vi.fn()
  try {
    adhkarAudio.playSingle({ id: "a", title: "A", url: "/a.mp3", onError })
    adhkarAudio.playSingle({ id: "b", title: "B", url: "/b.mp3", onError })
    interrupt()
    await pending.catch(() => undefined)
    expect(adhkarAudio.getState().activeId).toBe("b")
    expect(onError).not.toHaveBeenCalled()
  } finally {
    adhkarAudio.stop()
    vi.unstubAllGlobals()
  }
})
