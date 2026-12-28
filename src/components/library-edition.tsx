"use client"
import { createPortal } from "react-dom"
import { useState } from "react"
import { Image as Picture, Sparkles, Loader2 } from "lucide-react"
import { FloatingToast } from "@/components/floating-toast"
import { isAndroidTest } from "@/lib/android-test"
import { markPaths } from "@/components/tmanina-mark"
import { drawCornerFlourish, drawIslamicDivider, wrapCanvasText, downloadBlob } from "@/lib/share-image"
import s from "./library-edition.module.css"

// Keep reading notifications above the sticky header and animated media panels.
export function EditionToast(props: React.ComponentProps<typeof FloatingToast>) {
  if (!props.isVisible) return null
  return createPortal(
    <div className={s.toast}>
      <FloatingToast {...props} />
    </div>,
    document.body,
  )
}

export function EditionHeader({
  title,
  count,
  subtitle,
}: {
  title: string
  count: string
  subtitle: string
}) {
  return (
    <header className={s.hero}>
      <div className={s.kicker}>
        <Sparkles size={16} />
        {count}
      </div>
      <h2>{title}</h2>
      <p>{subtitle}</p>
    </header>
  )
}

type ImageData = { title: string; text: string; source: string }
export async function exportEditionImage({ title, text, source }: ImageData) {
  const canvas = document.createElement("canvas")
  const ctx = canvas.getContext("2d")
  if (!ctx) throw Error()
  const font =
    "LibraryHafs, " +
    getComputedStyle(document.body).getPropertyValue("--font-amiri").trim().replace(/^$/, "serif") +
    ", serif"
  await document.fonts.load("58px LibraryHafs", text)
  const measure = (value: string, size: number) => {
    ctx.font = size + "px " + font
    return wrapCanvasText(ctx, value, 1140)
  }
  const mainSize = text.length < 95 ? 76 : text.length < 380 ? 60 : 48
  const groups = [
    { lines: measure(title, 53), size: 53, color: "#155345" },
    { lines: measure(text, mainSize), size: mainSize, color: "#152820" },
    { lines: measure(source, 44), size: 44, color: "#735523" },
  ]
  const content = groups.reduce((n, g) => n + g.lines.length * g.size * 1.85, 0)
  canvas.width = 1440
  canvas.height = Math.ceil(Math.max(1080, content + 505))
  if (canvas.height > 8192) throw Error()
  const h = canvas.height,
    gold = "#b38d48"
  ctx.fillStyle = "#fffaf0"
  ctx.fillRect(0, 0, 1440, h)
  ctx.strokeStyle = gold
  ctx.lineWidth = 2
  ctx.strokeRect(38, 38, 1364, h - 76)
  for (const x of [1, -1] as const)
    for (const y of [1, -1] as const)
      drawCornerFlourish(ctx, x === 1 ? 51 : 1389, y === 1 ? 51 : h - 51, 102, x, y, gold)
  ctx.direction = "rtl"
  ctx.textBaseline = "middle"
  ctx.textAlign = "center"
  let y = (h - content - 290) / 2
  for (const [i, g] of groups.entries()) {
    ctx.font = g.size + "px " + font
    ctx.fillStyle = g.color
    for (const line of g.lines) {
      ctx.fillText(line, 720, y + g.size * 0.925, 1160)
      y += g.size * 1.85
    }
    if (i < 2) {
      drawIslamicDivider(ctx, 720, y + 38, 460, gold)
      y += 76
    }
  }
  ctx.fillStyle = "#155345"
  ctx.font = "bold 54px sans-serif"
  ctx.textAlign = "right"
  const right = (1440 + ctx.measureText("طمأنينة").width + 98) / 2
  ctx.fillText("طمأنينة", right - 98, h - 141)
  ctx.translate(right - 72, h - 177)
  ctx.scale(1.5, 1.5)
  for (const path of markPaths) ctx.fill(new Path2D(path), "evenodd")
  if (isAndroidTest()) {
    const native = window as unknown as {
      Capacitor: { Plugins: { CalendarFiles: { write: (o: object) => Promise<void> } } }
    }
    await native.Capacitor.Plugins.CalendarFiles.write({
      data: canvas.toDataURL("image/jpeg", 0.95).split(",")[1],
      pdf: false,
      share: true,
      library: true,
    })
    return "تم فتح المشاركة"
  }
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(Error())), "image/png"),
  )
  const files = [new File([blob], "Tmanina.png", { type: blob.type })]
  if (navigator.share && navigator.canShare?.({ files })) {
    await navigator.share({ files, title })
    return "تمت المشاركة"
  }
  downloadBlob(blob, "Tmanina.png")
  return "تم حفظ الصورة"
}
export function EditionImage(props: ImageData) {
  const [toast, setToast] = useState("")
  const [busy, setBusy] = useState(false)
  async function share() {
    setBusy(true)
    try {
      setToast(await exportEditionImage(props))
    } catch (e) {
      if ((e as Error).name !== "AbortError") setToast("تعذّر إنشاء الصورة")
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <button
        type="button"
        aria-label={"مشاركة كصورة · " + props.title}
        disabled={busy}
        className={s.heart}
        onClick={() => void share()}
      >
        {busy ? <Loader2 className="animate-spin" size={19} /> : <Picture size={19} />}
      </button>
      {toast &&
        createPortal(
          <FloatingToast
            variant={toast.startsWith("تعذّر") ? "error" : "success"}
            message={toast}
            isVisible
            onClose={() => setToast("")}
          />,
          document.body,
        )}
    </>
  )
}
