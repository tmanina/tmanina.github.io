import { SURAH_INDEX } from "./mushaf-index"

export const readers = [
  ["Minshawy_Murattal_128kbps", "محمد صديق المنشاوي"],
  ["Yasser_Ad-Dussary_128kbps", "ياسر الدوسري"],
  ["ahmed_ibn_ali_al_ajamy_128kbps", "أحمد العجمي"],
  ["Husary_128kbps", "محمود خليل الحصري"],
  ["Alafasy_128kbps", "مشاري العفاسي"],
  ["Abdul_Basit_Murattal_64kbps", "عبد الباسط عبد الصمد"],
  ["Abdurrahmaan_As-Sudais_64kbps", "عبد الرحمن السديس"],
  ["Abu_Bakr_Ash-Shaatree_128kbps", "أبو بكر الشاطري"],
  ["Ahmed_Neana_128kbps", "أحمد نعينع"],
  ["Akram_AlAlaqimy_128kbps", "أكرم العلاقمي"],
  ["Ayman_Sowaid_64kbps", "أيمن سويد"],
  ["Khaalid_Abdullaah_al-Qahtaanee_192kbps", "خالد القحطاني"],
  ["khalefa_al_tunaiji_64kbps", "خليفة الطنيجي"],
  ["Ghamadi_40kbps", "سعد الغامدي"],
  ["Saood_ash-Shuraym_128kbps", "سعود الشريم"],
  ["Sahl_Yassin_128kbps", "سهل ياسين"],
  ["Salah_Al_Budair_128kbps", "صلاح البدير"],
  ["Salaah_AbdulRahman_Bukhatir_128kbps", "صلاح بوخاطر"],
  ["Abdullah_Basfar_192kbps", "عبد الله بصفر"],
  ["Abdullaah_3awwaad_Al-Juhaynee_128kbps", "عبد الله عواد الجهني"],
  ["Abdullah_Matroud_128kbps", "عبد الله مطرود"],
  ["Muhsin_Al_Qasim_192kbps", "عبد المحسن القاسم"],
  ["Hudhaify_128kbps", "علي الحذيفي"],
  ["Ali_Jaber_64kbps", "علي جابر"],
  ["Ali_Hajjaj_AlSuesy_128kbps", "علي حجاج السويسي"],
  ["Fares_Abbad_64kbps", "فارس عباد"],
  ["MaherAlMuaiqly128kbps", "ماهر المعيقلي"],
  ["Muhammad_Ayyoub_128kbps", "محمد أيوب"],
  ["Mohammad_al_Tablaway_128kbps", "محمد الطبلاوي"],
  ["Muhammad_Jibreel_128kbps", "محمد جبريل"],
  ["Muhammad_AbdulKareem_128kbps", "محمد عبد الكريم"],
  ["mahmoud_ali_al_banna_32kbps", "محمود علي البنا"],
  ["Nasser_Alqatami_128kbps", "ناصر القطامي"],
  ["Hani_Rifai_192kbps", "هاني الرفاعي"],
  ["Yaser_Salamah_128kbps", "ياسر سلامة"],
] as const
export type Reader = typeof readers[number]
export type Scope = "selection" | "page" | "surah" | "continuous"

export function verseUrl(reader: Reader, key: string) {
  const file = key.split(":").map(n => n.padStart(3, "0")).join("")
  return "https://everyayah.com/data/" + reader[0] + "/" + file + ".mp3"
}

export function playlist(page: string[], selected: string[], scope: Scope) {
  const ordered = Array.from(new Set(page))
  const chosen = ordered.filter(k => selected.includes(k))
  if (!chosen.length || scope === "selection") return chosen
  if (scope === "page") return ordered.slice(ordered.indexOf(chosen[0]))
  const [chapter, first] = chosen[0].split(":").map(Number)
  const last = SURAH_INDEX.find(item => item.id === chapter)?.versesCount
  if (!last || first < 1 || first > last) return []
  const keys = Array.from({ length: last - first + 1 }, (_, i) => chapter + ":" + (first + i))
  if (scope === "continuous") {
    for (const { id, versesCount } of SURAH_INDEX) {
      if (id <= chapter) continue
      for (let n = 1; n <= versesCount; n++) keys.push(id + ":" + n)
    }
  }
  return keys
}

export function advance(keys: string[], index: number, pass: number, repeat: number, gap: number) {
  if (repeat === Infinity || pass < repeat) return { index, pass: pass + 1, delay: gap * 1000 }
  return index + 1 < keys.length ? { index: index + 1, pass: 1, delay: 0 } : null
}
