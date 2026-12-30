import { cardInk, drawCardFrame, drawCardDivider } from "@/lib/share-image"
import { isAndroidTest, reminderPermission } from "@/lib/android-test"
import { clock, prayers, parts, type Row, type Occasion } from "./dates"

type Local = {
  getPending(): Promise<{ notifications: { id: number }[] }>
  schedule(options: { notifications: object[] }): Promise<unknown>
  cancel(options: { notifications: { id: number }[] }): Promise<unknown>
}
type Files = {
  write(options: { data: string; pdf: boolean; share: boolean }): Promise<{ cancelled?: boolean }>
}
const plugins = () =>
  (
    window as unknown as Window & {
      Capacitor: { Plugins: { LocalNotifications: Local; CalendarFiles: Files } }
    }
  ).Capacitor.Plugins
const firstId = 42000
async function pending() {
  return (await plugins().LocalNotifications.getPending()).notifications
    .filter((v) => v.id >= firstId && v.id < firstId + 1000)
    .map(({ id }) => ({ id }))
}
export async function hasAlerts() {
  return (await pending()).length > 0
}
function dates(n: number) {
  const { d, m, y } = parts(n, false)
  return [new Date(y, m - 1, d - 1, 20), new Date(y, m - 1, d, 7)]
}
export async function eventAlerts(events: Occasion[], on: boolean) {
  const api = plugins().LocalNotifications
  const remove = async () => {
    const notifications = await pending()
    if (notifications.length) await api.cancel({ notifications })
  }
  if (!on) return remove()
  if ((await reminderPermission(true)) !== "granted") throw Error("permission")
  const notifications = events
    .flatMap((e, i) =>
      dates(e.n).map((date, j) => ({
        id: firstId + 2 * i + j,
        title: (j ? "اليوم · " : "غدًا · ") + e.title,
        body: "طمأنينة · التقويم الهجري",
        smallIcon: "ic_listening",
        largeIcon: "test_mark",
        extra: { url: "/?view=calendar" },
        schedule: { at: date.toISOString(), allowWhileIdle: true },
      })),
    )
    .filter((item) => Date.parse(item.schedule.at) > Date.now())
  try {
    await api.schedule({ notifications })
  } catch (err) {
    await remove()
    throw err
  }
}
function download(blob: Blob, name: string) {
  const link = document.createElement("a")
  link.href = URL.createObjectURL(blob)
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
export function exportEvents(events: Occasion[]) {
  const stamp = (date: Date) => date.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "")
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Tmanina//Calendar//AR"]
  for (const e of events) {
    const [night, morning] = dates(e.n)
    const date = (n: number) => stamp(new Date(n * 86400000)).slice(0, 8)
    lines.push(
      "BEGIN:VEVENT",
      "UID:" + e.n + "-" + e.group + "@tmanina.github.io",
      "DTSTAMP:" + stamp(new Date()),
      "DTSTART;VALUE=DATE:" + date(e.n),
      "DTEND;VALUE=DATE:" + date(e.n + 1),
      "SUMMARY:" + e.title,
    )
    for (const t of [night, morning])
      if (t.getTime() > Date.now())
        lines.push(
          "BEGIN:VALARM",
          "TRIGGER;VALUE=DATE-TIME:" + stamp(t),
          "ACTION:DISPLAY",
          "DESCRIPTION:" + e.title,
          "END:VALARM",
        )
    lines.push("END:VEVENT")
  }
  lines.push("END:VCALENDAR", "")
  download(new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" }), "Tmanina.ics")
}

// A single A4 page embeds the rendered table so Arabic shaping is preserved offline.
export function pdfPage(jpeg: Uint8Array) {
  const pieces: BlobPart[] = []
  const offsets: number[] = []
  let length = 0
  function add(part: string | Uint8Array) {
    const bytes = typeof part === "string" ? new TextEncoder().encode(part) : part
    pieces.push(new Uint8Array(bytes).buffer)
    length += bytes.length
  }
  function object(body: string) {
    offsets.push(length)
    add(offsets.length + " 0 obj\n" + body + "\n")
  }
  add("%PDF-1.4\n")
  object("<< /Type /Catalog /Pages 2 0 R >>\nendobj")
  object("<< /Type /Pages /Count 1 /Kids [3 0 R] >>\nendobj")
  object(
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Table 4 0 R >> >> /Contents 5 0 R >>\nendobj",
  )
  object(
    "<< /Type /XObject /Subtype /Image /Width 1600 /Height 2264 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " +
      jpeg.length +
      " >>\nstream",
  )
  add(jpeg)
  add("\nendstream\nendobj\n")
  const command = "q 595 0 0 842 0 0 cm /Table Do Q\n"
  object("<< /Length " + command.length + " >>\nstream\n" + command + "endstream\nendobj")
  const start = length
  add("xref\n0 6\n0000000000 65535 f \n")
  for (const at of offsets) add(String(at).padStart(10, "0") + " 00000 n \n")
  add("trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" + start + "\n%%EOF\n")
  return new Blob(pieces, { type: "application/pdf" })
}
function sheet(rows: Row[], title: string, pdf: boolean) {
  const canvas = document.createElement("canvas")
  canvas.width = 1600
  canvas.height = 2264
  const ctx = canvas.getContext("2d")!
  ctx.direction = "rtl"
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  if (pdf) {
    ctx.fillStyle = "#fffdfa"
    ctx.fillRect(0, 0, 1600, 2264)
    ctx.fillStyle = "#15314c"
    ctx.fillRect(0, 0, 1600, 184)
    ctx.fillStyle = "#eed19b"
    ctx.font = "bold 40px sans-serif"
    ctx.fillText("طمأنينة   ✦   مواقيت الصلاة", 800, 50)
    ctx.fillStyle = "white"
    ctx.font = "bold 55px sans-serif"
    ctx.fillText(title, 800, 122)
  } else {
    drawCardFrame(ctx)
    ctx.fillStyle = cardInk.blue
    ctx.font = "bold 46px sans-serif"
    ctx.fillText("مواقيت الصلاة   ·   " + title, 800, 106, 1230)
    drawCardDivider(ctx, 169)
    ctx.save()
    ctx.translate(800, 205)
    ctx.scale(0.94, 0.9)
    ctx.translate(-800, -205)
  }
  const draw = (values: string[], y: number, header = false) => {
    ctx.font = (header ? "bold " : "") + "32px sans-serif"
    values.forEach((v, i) => {
      ctx.fillStyle = header ? "#163451" : i === 4 ? "#965717" : "#142c42"
      ctx.fillText(v, 1480 - i * 170, y, 160)
    })
  }
  ctx.fillStyle = "#f2e3c7"
  ctx.fillRect(35, 205, 1530, 70)
  draw(["اليوم", "هجري", "ميلادي", ...prayers], 240, true)
  rows.forEach((r, i) => {
    const y = 275 + i * 60
    ctx.fillStyle = pdf ? (i % 2 ? "#f1f5f8" : "#ffffff") : (i % 2 ? "#f6eddc" : cardInk.paper)
    ctx.fillRect(35, y, 1530, 60)
    draw([r.day, String(r.h), "\u200e" + r.g, ...r.times.map(clock)], y + 30)
  })
  if (!pdf) ctx.restore()
  ctx.fillStyle = pdf ? "#15314c" : cardInk.source
  ctx.font = "32px sans-serif"
  ctx.fillText("التوقيت المحلي للمدينة   ·   تقويم أم القرى", 800, pdf ? 2194 : 2000)
  return canvas.toDataURL("image/jpeg", 0.94)
}
export async function saveSchedule(rows: Row[], title: string, pdf: boolean, share: boolean) {
  const data = sheet(rows, title, pdf).split(",")[1]
  const jpeg = Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
  const blob = pdf ? pdfPage(jpeg) : new Blob([jpeg], { type: "image/jpeg" })
  if (isAndroidTest()) {
    const encoded = pdf
      ? await new Promise<string>((resolve, reject) => {
          const reader = new FileReader()
          reader.onload = () => resolve(String(reader.result).split(",")[1])
          reader.onerror = reject
          reader.readAsDataURL(blob)
        })
      : data
    const result = await plugins().CalendarFiles.write({ data: encoded, pdf, share })
    return share || result.cancelled ? "" : "تم حفظ الجدول"
  }
  const name = "Tmanina-" + rows[0].n + (pdf ? ".pdf" : ".jpg")
  if (share && navigator.share) {
    const files = [new File([blob], name, { type: blob.type })]
    if (navigator.canShare?.({ files })) {
      await navigator.share({ files, title })
      return ""
    }
  }
  download(blob, name)
  return share ? "المشاركة غير مدعومة هنا، بدأ تنزيل الملف" : "بدأ تنزيل الجدول"
}
