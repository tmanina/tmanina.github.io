import { markPaths } from "@/components/tmanina-mark"
import { drawIslamicDivider, shareCanvas, wrapCanvasText } from "@/lib/share-image"
import { landscape } from "./landscape"
import type { AdhkarItem } from "./types"

export async function shareDhikr(title: string, item: AdhkarItem, night: boolean, prefix: string) {
    const canvas = document.createElement("canvas")
    const ctx = canvas.getContext("2d")
    if (!ctx) return "unavailable"

    const styles = getComputedStyle(document.body)
    const amiri = styles.getPropertyValue("--font-amiri").trim() || "Amiri"
    const cairo = styles.getPropertyValue("--font-cairo").trim() || "Cairo"
    const heading = `800 54px ${cairo}, sans-serif`
    const note = `600 38px ${cairo}, sans-serif`
    const fontSize = item.zekr.length > 350 ? 56 : item.zekr.length < 110 ? 86 : 66
    const body = `${fontSize}px ${amiri}, serif`
    await Promise.all([heading, note, body].map(font => document.fonts.load(font, "طمأنينة").catch(() => [])))

    ctx.direction = "rtl"
    ctx.textBaseline = "middle"
    ctx.font = body
    const lines = item.zekr.trim().split(/\n+/).flatMap(line => wrapCanvasText(ctx, line, 920))
    // Keep a consistent baseline interval even when stacked marks extend above a line.
    let step = Math.round(fontSize * 1.75)
    let priorDescent = 0
    for (const line of lines) {
        const metrics = ctx.measureText(line)
        step = Math.max(step, Math.ceil(priorDescent + metrics.actualBoundingBoxAscent + 10))
        priorDescent = metrics.actualBoundingBoxDescent
    }
    ctx.font = note
    const notes = item.bless ? wrapCanvasText(ctx, item.bless, 882) : []
    const contentHeight = lines.length * step + (notes.length ? 84 + notes.length * 68 : 0)
    const height = Math.max(1350, 510 + contentHeight)
    canvas.width = 1080
    canvas.height = height
    ctx.direction = "rtl"
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"

    const { sky, ink, shapes } = landscape(night)
    const paper = night ? "#191c39" : "#fffbf1"
    const text = night ? "#fff8ec" : "#30201b"
    const accent = night ? "#f5cc8f" : "#915129"
    ctx.fillStyle = paper
    ctx.fillRect(0, 0, 1080, height)
    const wash = ctx.createLinearGradient(0, 0, 820, 0)
    wash.addColorStop(0, sky)
    wash.addColorStop(1, paper)
    ctx.fillStyle = wash
    ctx.fillRect(0, 0, 1080, 320)
    ctx.save()
    ctx.scale(2.5, 2.5)
    for (const { fill, d } of shapes) {
        ctx.fillStyle = fill
        ctx.fill(new Path2D(d))
    }
    ctx.fillStyle = ink
    ctx.fill(new Path2D("M80 101Q126 114 177 100T300 99T432 122V128H80Z"))
    ctx.restore()
    ctx.fillStyle = text
    ctx.font = heading
    ctx.fillText(title, 752, 105)
    ctx.fillStyle = accent
    ctx.font = note
    ctx.fillText(`عدد التكرارات  ·  ${item.repeat.toLocaleString("ar-EG")}`, 752, 198)

    let y = 320 + (height - 470 - contentHeight) / 2
    ctx.font = body
    ctx.fillStyle = text
    for (const line of lines) {
        ctx.fillText(line, 540, y + step / 2)
        y += step
    }
    if (notes.length) {
        drawIslamicDivider(ctx, 540, y + 42, 380, accent)
        y += 84
        ctx.fillStyle = accent
        ctx.font = note
        for (const line of notes) {
            ctx.fillText(line, 540, y + 34)
            y += 68
        }
    }

    ctx.strokeStyle = night ? "#91806e" : "#d5b896"
    ctx.lineWidth = 2
    ctx.strokeRect(24, 24, 1032, height - 48)
    ctx.font = `800 43px ${cairo}, sans-serif`
    ctx.fillStyle = accent
    ctx.fillText("طمأنينة", 498, height - 88)
    ctx.translate(598, height - 124)
    ctx.scale(1.42, 1.42)
    for (const path of markPaths) ctx.fill(new Path2D(path), "evenodd")
    return shareCanvas(canvas, title, `${prefix}-share.png`)
}
