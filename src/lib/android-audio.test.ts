import { afterEach, describe, expect, it, vi } from "vitest"
import { nativeAudio, type ListeningState } from "./android-audio"

function setup() {
  document.documentElement.dataset.pushEnv = "testing"
  const control = vi.fn(async (_options: Record<string, unknown>) => {})
  const remove = vi.fn()
  let send!: (state: ListeningState) => void
  const addListener = (_name: string, cb: typeof send) => { send = cb; return { remove } }
  vi.stubGlobal("Capacitor", {getPlatform: () => "android", Plugins: {Listening: {control, addListener}}})
  const audio = nativeAudio(() => ({ title: "إذاعة القرآن", artist: "طمأنينة", live: true }))!
  audio.src = "https://example.invalid/one"
  return { audio, control, remove, report: (state: Partial<ListeningState>) => send({
    owner: String(control.mock.calls[0][0].owner), playing: true, loading: false, error: false,
    ended: false, position: 1000, duration: 45000, ...state,
  }) }
}

afterEach(() => {
  delete document.documentElement.dataset.pushEnv
  vi.unstubAllGlobals()
})

describe("TEST native audio", () => {
  it("leaves browsers on their own media player", () => {
    expect(nativeAudio(() => ({title: "", artist: ""}))).toBeNull()
  })
  it("syncs shade actions, track changes, and seek without restarting after pause", async () => {
    const {audio, report, control} = setup()
    await audio.play()
    expect(control.mock.calls[0][0]).toMatchObject({title:"إذاعة القرآن", live:true})
    report({})
    expect(audio.currentTime).toBe(1)
    audio.currentTime = 17
    expect(control.mock.calls[1][0]).toMatchObject({action:"seek", position:17000})
    report({ playing:false })
    expect(audio.paused).toBe(true)
    report({})
    expect(audio.paused).toBe(false)
    report({owner:"another"})
    expect(audio.paused).toBe(true)
    expect(control).toHaveBeenCalledTimes(2)
  })
  it("detaches the UI without interrupting playback and supports explicit stop", async () => {
    const {audio, remove, control} = setup()
    await audio.play()
    audio.detach()
    expect(remove).toHaveBeenCalledOnce()
    expect(control).toHaveBeenCalledOnce()
    audio.src = ""
    expect(control.mock.calls[1][0]).toMatchObject({action:"stop"})
  })
})

it("keeps the same sleep deadline over track changes and clears it when cancelled", async () => {
  const { audio, control } = setup()
  await audio.play()
  const deadline = Date.now() + 60000
  audio.setSleepDeadline(deadline)
  expect(control.mock.calls[1][0]).toMatchObject({action:"sleep", sleepAt:deadline})
  audio.src = "https://example.invalid/two"
  await audio.play()
  expect(control.mock.calls[2][0]).toMatchObject({action:"play", sleepAt:deadline})
  audio.setSleepDeadline(0)
  expect(control.mock.calls[3][0]).toMatchObject({action:"sleep", sleepAt:0})
  await audio.play()
  expect(control.mock.calls[4][0]).not.toHaveProperty("sleepAt")
})
