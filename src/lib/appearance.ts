export const fontKey = "tmanina-ui-font-v1"
export const fonts = [
  { id: "amiri", name: "الأميري" },
  { id: "cairo", name: "القاهرة" },
  { id: "tajawal", name: "تجوّل" },
  { id: "naskh", name: "نوتو نسخ عربي" },
] as const
export const fontScript = `try{var f=localStorage.getItem("${fontKey}");if(${JSON.stringify(fonts.map((font) => font.id))}.includes(f))document.documentElement.dataset.uiFont=f}catch{}`
