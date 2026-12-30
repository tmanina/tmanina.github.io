import { isAndroidTest } from "@/lib/android-test"

type Voice = {
  listen: (options: { language: string }) => Promise<{ text: string }>
  phoneDictation: (options: { language: string }) => Promise<{ text: string }>
  cancel: () => Promise<void>
}

export function localVoice() {
  if (!isAndroidTest()) return
  const cap = (
    window as Window & {
      Capacitor?: { Plugins?: { LocalVoice?: Voice }; isPluginAvailable?: (name: string) => boolean }
    }
  ).Capacitor
  if (cap?.isPluginAvailable && !cap.isPluginAvailable("LocalVoice")) return
  return cap?.Plugins?.LocalVoice
}
