import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { RadioProvider, useRadioContext } from "@/contexts/radio-context"
import { VersePlayer } from "./verse-player"
import { readers } from "./verse-playback"

function Station() {
  const { setActiveRadio } = useRadioContext()
  return <button onClick={() => setActiveRadio(12, true)}>station</button>
}

function mount() {
  const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined)
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {})
  const notify = vi.fn()
  const highlight = vi.fn()
  const view = render(<RadioProvider><Station />
    <VersePlayer pageKeys={["2:43","2:44"]} selected={["2:44","2:43"]}
      follow={vi.fn()} highlight={highlight} notify={notify} close={vi.fn()} />
  </RadioProvider>)
  return { audio: view.container.querySelector("audio")!, play, notify, highlight }
}
const click = (name: string) => fireEvent.click(screen.getByRole("button",{name}))
afterEach(() => {
  vi.useRealTimers()
  localStorage.removeItem("mushaf-verse-reader-v1")
})

it("plays in page order and yields to a new station", () => {
  const {audio, highlight} = mount()
  fireEvent.change(screen.getByLabelText("قارئ الآيات"), {target:{value:readers[1][0]}})
  click("تشغيل التلاوة")
  expect(audio.src).toContain(readers[1][0]+"/002043.mp3")
  fireEvent.playing(audio)
  fireEvent.ended(audio)
  expect(audio.src).toContain("/002044.mp3")
  expect(highlight).toHaveBeenLastCalledWith("2:44")
  click("station")
  expect(audio.hasAttribute("src")).toBe(false)
})

it("waits between repetitions and cancels the next one on pause", () => {
  vi.useFakeTimers()
  const { audio, play } = mount()
  click("التكرار واستمرار التلاوة")
  click("3")
  click("3 ث")
  click("تشغيل التلاوة")
  fireEvent.ended(audio)
  act(() => { vi.advanceTimersByTime(2999) })
  expect(play).toHaveBeenCalledTimes(1)
  act(() => { vi.advanceTimersByTime(1) })
  expect(play).toHaveBeenCalledTimes(2)
  fireEvent.ended(audio)
  click("إيقاف التلاوة مؤقتًا")
  act(() => { vi.advanceTimersByTime(4000) })
  expect(play).toHaveBeenCalledTimes(2)
})

it("reports network failures once and permits retry", () => {
  const {audio, notify, play} = mount()
  click("تشغيل التلاوة")
  fireEvent.error(audio)
  fireEvent.error(audio)
  expect(notify).toHaveBeenCalledTimes(1)
  click("تشغيل التلاوة")
  expect(play).toHaveBeenCalledTimes(2)
})

it("sends verse metadata to Android and ignores a stale ended event", () => {
  const previous = document.documentElement.dataset.pushEnv
  document.documentElement.dataset.pushEnv = "testing"
  type State = import("@/lib/android-audio").ListeningState
  let report!: (state: State) => void
  const control = vi.fn(async (_options: Record<string, unknown>) => {})
  const addListener = (_event: string, cb: typeof report) => {
    report = cb
    return { remove: vi.fn() }
  }
  vi.stubGlobal("Capacitor", {getPlatform: () => "android", Plugins: {Listening: {control, addListener}}})
  try {
    const {play} = mount()
    click("تشغيل التلاوة")
    expect(play).not.toHaveBeenCalled()
    const first = control.mock.calls[0][0]
    expect(first).toMatchObject({action:"play", artist: readers[0][1], title:expect.stringContaining("٤٣")})
    const ended = {owner:String(first.owner), playing:false, ended:true, position:9000, duration:9000, loading:false, error:false}
    act(() => report({...ended, playing:true, ended:false}))
    act(() => report({...ended, ended:false}))
    click("تشغيل التلاوة")
    expect(control).toHaveBeenLastCalledWith(expect.objectContaining({owner:first.owner, action:"play"}))
    act(() => { report(ended); report(ended) })
    expect(control).toHaveBeenCalledTimes(3)
    expect(control).toHaveBeenLastCalledWith(expect.objectContaining({url:expect.stringContaining("002044.mp3")}))
  } finally {
    vi.unstubAllGlobals()
    if (previous === undefined) delete document.documentElement.dataset.pushEnv
    else document.documentElement.dataset.pushEnv = previous
  }
})

it("defaults to Minshawy while respecting an explicit reader preference", () => {
  mount()
  expect(screen.getByLabelText("قارئ الآيات")).toHaveValue("Minshawy_Murattal_128kbps")
  click("التكرار واستمرار التلاوة")
  expect(screen.getByText("يحتاج اتصالًا بالإنترنت")).toBeVisible()
  expect(screen.getByText("EveryAyah")).not.toBeVisible()
  click("تلاوة متصلة")
  expect(screen.getByRole("button", {name:"تلاوة متصلة"})).toHaveAttribute("aria-pressed","true")
})

it("loads a saved choice instead of replacing it with the new default", () => {
  localStorage.setItem("mushaf-verse-reader-v1", "Yasser_Ad-Dussary_128kbps")
  mount()
  expect(screen.getByLabelText("قارئ الآيات")).toHaveValue("Yasser_Ad-Dussary_128kbps")
})

it.each(["لنهاية الصفحة", "لنهاية السورة", "تلاوة متصلة"])("keeps the current verse and position when switching to %s", async mode => {
  const { audio, play, highlight } = mount()
  click("تشغيل التلاوة")
  fireEvent.playing(audio)
  fireEvent.ended(audio)
  fireEvent.playing(audio)
  audio.currentTime = 7
  click("التكرار واستمرار التلاوة")
  click(mode)
  click(mode)
  expect(audio.currentTime).toBe(7)
  expect(audio.src).toContain("002044.mp3")
  expect(audio.pause).not.toHaveBeenCalled()
  expect(play).toHaveBeenCalledTimes(2)
  expect(highlight).toHaveBeenCalledTimes(2)
  await act(async () => { fireEvent.ended(audio) })
  if (mode === "لنهاية الصفحة") expect(audio.hasAttribute("src")).toBe(false)
  else expect(audio.src).toContain("002045.mp3")
})

it("keeps the Android player alive when extending a single verse to the page", async () => {
  const previous = document.documentElement.dataset.pushEnv
  document.documentElement.dataset.pushEnv = "testing"
  type State = import("@/lib/android-audio").ListeningState
  let report!: (state: State) => void
  const control = vi.fn(async (_options: Record<string, unknown>) => {})
  const addListener = (_event: string, cb: typeof report) => {
    report = cb
    return { remove: vi.fn() }
  }
  vi.stubGlobal("Capacitor", {getPlatform: () => "android", Plugins: {Listening: {control, addListener}}})
  try {
    render(<RadioProvider><VersePlayer pageKeys={["2:43","2:44"]} selected={["2:43"]}
      follow={vi.fn()} highlight={vi.fn()} notify={vi.fn()} close={vi.fn()} /></RadioProvider>)
    click("تشغيل التلاوة")
    const state = {owner:String(control.mock.calls[0][0].owner), playing:true, ended:false, position:5000, duration:9000, loading:false, error:false}
    act(() => report(state))
    click("التكرار واستمرار التلاوة")
    click("لنهاية السورة")
    click("لنهاية الصفحة")
    expect(control).toHaveBeenCalledTimes(1)
    await act(async () => report({...state, playing:false, ended:true, position:9000}))
    expect(control).toHaveBeenCalledTimes(2)
    expect(control).toHaveBeenLastCalledWith(expect.objectContaining({action:"play", url:expect.stringContaining("002044.mp3")}))
  } finally {
    vi.unstubAllGlobals()
    if (previous === undefined) delete document.documentElement.dataset.pushEnv
    else document.documentElement.dataset.pushEnv = previous
  }
})
