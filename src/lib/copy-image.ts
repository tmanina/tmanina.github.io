import { isAndroidTest } from "@/lib/android-test"

type ImageClipboard = { copyImage?: (input: { data: string }) => Promise<void> }

function nativeClipboard() {
  if (!isAndroidTest()) return
  return (window as Window & {
    Capacitor?: { Plugins?: { CalendarFiles?: ImageClipboard } }
  }).Capacitor?.Plugins?.CalendarFiles
}

function base64(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(",")[1])
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

// Readers supply only the PNG renderer. Call during the tap to retain browser activation.
// False means no clipboard API. A rejected write must never be reported as a copy.
export async function copyPng(render: () => Promise<Blob>): Promise<boolean> {
  const clipboard = nativeClipboard()
  if (clipboard?.copyImage) {
    await clipboard.copyImage({ data: await base64(await render()) })
    return true
  }
  if (typeof ClipboardItem === "undefined" || typeof navigator === "undefined" ||
      typeof navigator.clipboard?.write !== "function") return false
  await navigator.clipboard.write([new ClipboardItem({ "image/png": render() })])
  return true
}
