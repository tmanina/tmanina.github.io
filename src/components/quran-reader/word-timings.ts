import type { Reader } from "./verse-playback"

// Reduced from quran-align and reciters-timing-data-V2. One string per surah,
// semicolon per verse (empty for ambiguous segments), millisecond start/end pairs.
const tables: Partial<Record<Reader[0], () => Promise<{ default: string[] }>>> = {
  Husary_128kbps: () => import("./timings/Husary_128kbps.json"),
  Alafasy_128kbps: () => import("./timings/Alafasy_128kbps.json"),
  Abdul_Basit_Murattal_64kbps: () => import("./timings/Abdul_Basit_Murattal_64kbps.json"),
  "Abdurrahmaan_As-Sudais_64kbps": () => import("./timings/Abdurrahmaan_As-Sudais_64kbps.json"),
  "Abu_Bakr_Ash-Shaatree_128kbps": () => import("./timings/Abu_Bakr_Ash-Shaatree_128kbps.json"),
  Ahmed_Neana_128kbps: () => import("./timings/Ahmed_Neana_128kbps.json"),
  Akram_AlAlaqimy_128kbps: () => import("./timings/Akram_AlAlaqimy_128kbps.json"),
  Ayman_Sowaid_64kbps: () => import("./timings/Ayman_Sowaid_64kbps.json"),
  "Khaalid_Abdullaah_al-Qahtaanee_192kbps": () =>
    import("./timings/Khaalid_Abdullaah_al-Qahtaanee_192kbps.json"),
  Ghamadi_40kbps: () => import("./timings/Ghamadi_40kbps.json"),
  "Saood_ash-Shuraym_128kbps": () => import("./timings/Saood_ash-Shuraym_128kbps.json"),
  Salah_Al_Budair_128kbps: () => import("./timings/Salah_Al_Budair_128kbps.json"),
  Salaah_AbdulRahman_Bukhatir_128kbps: () => import("./timings/Salaah_AbdulRahman_Bukhatir_128kbps.json"),
  Abdullah_Basfar_192kbps: () => import("./timings/Abdullah_Basfar_192kbps.json"),
  Muhsin_Al_Qasim_192kbps: () => import("./timings/Muhsin_Al_Qasim_192kbps.json"),
  Hudhaify_128kbps: () => import("./timings/Hudhaify_128kbps.json"),
  Ali_Jaber_64kbps: () => import("./timings/Ali_Jaber_64kbps.json"),
  Fares_Abbad_64kbps: () => import("./timings/Fares_Abbad_64kbps.json"),
  MaherAlMuaiqly128kbps: () => import("./timings/MaherAlMuaiqly128kbps.json"),
  Muhammad_Ayyoub_128kbps: () => import("./timings/Muhammad_Ayyoub_128kbps.json"),
  Mohammad_al_Tablaway_128kbps: () => import("./timings/Mohammad_al_Tablaway_128kbps.json"),
  Muhammad_Jibreel_128kbps: () => import("./timings/Muhammad_Jibreel_128kbps.json"),
  Nasser_Alqatami_128kbps: () => import("./timings/Nasser_Alqatami_128kbps.json"),
  Hani_Rifai_192kbps: () => import("./timings/Hani_Rifai_192kbps.json"),
}

export function hasWordTimings(reader: Reader) {
  return reader[0] === "Minshawy_Murattal_128kbps" || !!tables[reader[0]]
}

export async function wordTimings(reader: Reader, key: string) {
  if (reader[0] === "Minshawy_Murattal_128kbps") {
    const rows: Record<string, number[]> = (await import("./minshawy.json")).default
    return rows[key]
  }
  const [surah, ayah] = key.split(":").map(Number)
  const table = await tables[reader[0]]?.()
  const row = table?.default[surah - 1]?.split(";")[ayah - 1]
  return row ? row.split(",").map(Number) : undefined
}

// The same printed word may be recited more than once. Keep the playback
// order separate from the printed positions, including returns to earlier words.
export async function verseAlignment(reader: Reader, key: string, wordCount: number) {
  const times = await wordTimings(reader, key)
  if (!times || !wordCount) return
  let positions: number[] | undefined
  if (reader[0] === "Minshawy_Murattal_128kbps") {
    const repeats: Record<string, number[]> = (await import("./minshawy-positions.json")).default
    positions = repeats[key]
  }
  if (positions) {
    if (positions.length * 2 !== times.length || new Set(positions).size !== wordCount ||
        positions.some(p => p < 1 || p > wordCount)) return
  } else if (times.length !== wordCount * 2) return
  return { times, positions }
}
