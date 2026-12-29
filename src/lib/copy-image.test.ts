import { afterEach, expect, it, vi } from "vitest"
import { copyPng } from "./copy-image"

const render = async () => new Blob(["PNG"], { type: "image/png" })

afterEach(() => {
  vi.unstubAllGlobals()
  delete document.documentElement.dataset.pushEnv
})

function android(copyImage: () => Promise<void>) {
  document.documentElement.dataset.pushEnv = "testing"
  vi.stubGlobal("Capacitor", { getPlatform: () => "android", Plugins: { CalendarFiles: { copyImage } } })
}

it("copies PNG data through Android without a browser clipboard", async () => {
  const copy = vi.fn(async () => {})
  android(copy)
  await expect(copyPng(render)).resolves.toBe(true)
  expect(copy).toHaveBeenCalledWith({ data: btoa("PNG") })
})

it("propagates Android failures so readers can report them", async () => {
  android(async () => { throw new Error("blocked") })
  await expect(copyPng(render)).rejects.toThrow("blocked")
})

it("starts a browser write synchronously with a pending PNG", async () => {
  const write = vi.fn(async (_items: unknown[]) => {})
  vi.stubGlobal("navigator", { clipboard: { write } })
  vi.stubGlobal("ClipboardItem", class {
    constructor(public data: Record<string, Promise<Blob>>) {}
  })
  const png = render()
  const result = copyPng(() => png)
  expect(write).toHaveBeenCalledWith([{ data: { "image/png": png } }])
  await expect(result).resolves.toBe(true)
})

it("lets readers offer a fallback if copying is unsupported", async () => {
  vi.stubGlobal("ClipboardItem", undefined)
  const draw = vi.fn(render)
  await expect(copyPng(draw)).resolves.toBe(false)
  expect(draw).not.toHaveBeenCalled()
})
