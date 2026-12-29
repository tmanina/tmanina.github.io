import { afterEach, expect, it, vi } from "vitest"
import { fullText, paginate, sendCard } from "./share-card"

const file = new File(["x"], "card.png", {type:"image/png"})
const canvas = document.createElement("canvas")
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  delete document.documentElement.dataset.pushEnv
})

it("keeps every line in order across cards and copies real text instead of font glyphs", () => {
  const lines = Array.from({length:50}, (_, i) => ({value:String(i),font:"serif",height:93,color:"black"}))
  const pages = paginate(lines, 500)
  expect(pages.flat()).toEqual(lines)
  expect(pages.every(p => p.length <= 5)).toBe(true)
  expect(fullText({title:"المرجع",quote:"الآية",printed:{family:"qcf",glyphs:"abc"},text:"الشرح",source:"المصدر"}))
    .toBe("المرجع\n\nالآية\n\nالشرح\n\nالمصدر")
})

it("opens Android's chooser and handles a cancelled save separately", async () => {
  document.documentElement.dataset.pushEnv = "testing"
  const write = vi.fn().mockResolvedValueOnce({}).mockResolvedValueOnce({cancelled:true})
  vi.stubGlobal("Capacitor", {getPlatform:()=>"android",Plugins:{CalendarFiles:{write}}})
  vi.spyOn(canvas,"toDataURL").mockReturnValue("data:image/jpeg;base64,abcd")
  await sendCard(canvas,file,true)
  expect(write).toHaveBeenCalledWith({share:true,pdf:false,library:true,data:"abcd"})
  expect(await sendCard(canvas,file,false)).toBe("")
  expect(write).toHaveBeenLastCalledWith(expect.objectContaining({share:false}))
})

it("leaves cancellation to the UI without downloading a file", async () => {
  const share = vi.fn().mockRejectedValue(new DOMException("Cancelled","AbortError"))
  vi.stubGlobal("navigator",{share,canShare:()=>true})
  const click = vi.spyOn(HTMLAnchorElement.prototype,"click")
  await expect(sendCard(canvas,file,true)).rejects.toMatchObject({name:"AbortError"})
  expect(share).toHaveBeenCalledWith({files:[file]})
  expect(click).not.toHaveBeenCalled()
})
