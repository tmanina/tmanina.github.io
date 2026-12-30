"use client"

import { useLanguage } from "@/components/language-provider"
import { useEffect, useRef, useState } from "react"
import { ChevronLeft, ChevronRight, Copy, Download, Images, Share2, X } from "lucide-react"
import { FloatingToast } from "@/components/floating-toast"
import { useBackStep } from "@/components/use-back-step"
import { copyPng } from "@/lib/copy-image"
import { fullText, png, prepareCard, sendCard, shareEvent, type ShareContent } from "@/lib/share-card"
import s from "./content-share.module.css"

export function ContentShare() {
  const [item, setItem] = useState<ShareContent>()
  useEffect(() => {
    const open = (e: Event) => setItem((e as CustomEvent<ShareContent>).detail)
    window.addEventListener(shareEvent, open)
    return () => window.removeEventListener(shareEvent, open)
  }, [])
  return item ? <Preview item={item} close={() => setItem(undefined)} /> : null
}

function Preview({ item, close }: { item: ShareContent; close: () => void }) {
  const { t, dir } = useLanguage()
  const dialog = useRef<HTMLDialogElement>(null)
  const image = useRef<HTMLDivElement>(null)
  const [card, setCard] = useState<Awaited<ReturnType<typeof prepareCard>>>()
  const [page, setPage] = useState(0)
  const [preview, setPreview] = useState<{ canvas: HTMLCanvasElement; file: File; page: number }>()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [notice, setNotice] = useState({ message: "", error: false })
  useBackStep(true, close, 90)
  useEffect(() => {
    const node = dialog.current!
    node.showModal()
    let active = true
    prepareCard(item).then(result => { if (active) setCard(result) })
      .catch(() => { if (active) setFailed(true) })
    return () => { active = false; node.close() }
  }, [item])
  useEffect(() => {
    if (!card) return
    let active = true
    async function draw() {
      const canvas = card!.render(page)
      canvas.setAttribute("aria-label", item.title)
      image.current!.replaceChildren(canvas)
      const blob = await png(canvas)
      if (active) setPreview({ canvas, file: new File([blob], "Tmanina-" + (page + 1) + ".png", { type: "image/png" }), page })
    }
    draw().catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [card, page, item.title])
  const ready = preview?.page === page && !failed && !busy
  async function act(mode: "share" | "save" | "text" | "image") {
    setBusy(true)
    try {
      let message = ""
      if (mode === "text") {
        await navigator.clipboard.writeText(fullText(item))
        message = "تم نسخ النص كاملًا"
      } else if (ready && preview) {
        if (mode === "image") {
          if (!await copyPng(async () => preview.file)) throw Error()
          message = "تم نسخ الصورة"
        } else message = await sendCard(preview.canvas, preview.file, mode === "share")
      }
      setNotice({ message, error: false })
    } catch (e) {
      if ((e as Error).name !== "AbortError") setNotice({ message: {
        image: "تعذّر نسخ الصورة، جرّب حفظها أو مشاركتها",
        text: "تعذّر نسخ النص، تحقّق من إذن الحافظة",
        share: "تعذّرت المشاركة، يمكنك حفظ الصورة",
        save: "تعذّر حفظ الصورة، جرّب المشاركة",
      }[mode], error: true })
    } finally { setBusy(false) }
  }
  return (
    <dialog ref={dialog} dir={dir} className={s.sheet} aria-label={t("مشاركة من طمأنينة")}
      onCancel={e => { e.preventDefault(); close() }} onClick={e => { if (e.target === e.currentTarget) close() }}>
      <section>
        <header><Share2 size={19} /><strong>{t("مشاركة")}</strong><button onClick={close} aria-label={t("إغلاق المشاركة")}><X /></button></header>
        <div className={s.paper} ref={image} />
        {failed ? <p role="status">تعذّر تجهيز الصورة. يمكنك نسخ النص كاملًا.</p> : !card && <p role="status">{t("جارٍ تجهيز الصورة…")}</p>}
        {card && card.count > 1 && <nav aria-label={t("صور المشاركة")}>
          <button disabled={busy || !page} onClick={() => setPage(page - 1)} aria-label={t("الصورة السابقة")}><ChevronRight /></button>
          <span aria-live="polite">{t("الصورة")} {page + 1} من {card.count}</span>
          <button disabled={busy || page === card.count - 1} onClick={() => setPage(page + 1)} aria-label={t("الصورة التالية")}><ChevronLeft /></button>
        </nav>}
        <div className={s.actions}>
          <button disabled={!ready} onClick={() => act("share")}><Share2 />{t("مشاركة الصورة")}</button>
          <button disabled={busy} onClick={() => act("text")}><Copy />{t("نسخ النص")}</button>
          <button disabled={!ready} onClick={() => act("image")}><Images />{t("نسخ الصورة")}</button>
          <button disabled={!ready} onClick={() => act("save")}><Download />{t("حفظ الصورة")}</button>
        </div>
        <FloatingToast message={notice.message} variant={notice.error ? "error" : "success"}
          isVisible={!!notice.message} onClose={() => setNotice({ message: "", error: false })} />
      </section>
    </dialog>
  )
}
