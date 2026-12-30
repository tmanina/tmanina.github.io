import english from "./locales/en"

export const languageKey = "tmanina-ui-language-v1"

// Only interface labels are looked up. Arabic is the source and fallback.
export const languages = [
  { id: "ar", name: "العربية", dir: "rtl", sample: "ع", messages: {} },
  { id: "en", name: "English", dir: "ltr", sample: "Aa", messages: english },
] as const

export type Language = (typeof languages)[number]["id"]
export function languageFor(id: string | null) {
  return languages.find(language => language.id === id) ?? languages[0]
}

export function translator(language: ReturnType<typeof languageFor>) {
  const messages: Readonly<Record<string, string>> = language.messages
  return (label: string) => Object.prototype.hasOwnProperty.call(messages, label) ? messages[label] : label
}
