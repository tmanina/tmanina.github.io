// Extracted data and types from audio-quran.tsx for modularity and testability.

export interface Reciter {
    id: number
    name: string
    moshaf: Moshaf[]
    creditUrl?: string
    slug?: string
}

export interface Moshaf {
    id: number
    name: string
    server: string
    source?: { path: string; style: string }
    surah_total: number
    surah_list: string
}

// Surah names in Arabic (1-114)
export const surahNames: { [key: number]: string } = {
    1: "الفاتحة", 2: "البقرة", 3: "آل عمران", 4: "النساء", 5: "المائدة",
    6: "الأنعام", 7: "الأعراف", 8: "الأنفال", 9: "التوبة", 10: "يونس",
    11: "هود", 12: "يوسف", 13: "الرعد", 14: "إبراهيم", 15: "الحجر",
    16: "النحل", 17: "الإسراء", 18: "الكهف", 19: "مريم", 20: "طه",
    21: "الأنبياء", 22: "الحج", 23: "المؤمنون", 24: "النور", 25: "الفرقان",
    26: "الشعراء", 27: "النمل", 28: "القصص", 29: "العنكبوت", 30: "الروم",
    31: "لقمان", 32: "السجدة", 33: "الأحزاب", 34: "سبأ", 35: "فاطر",
    36: "يس", 37: "الصافات", 38: "ص", 39: "الزمر", 40: "غافر",
    41: "فصلت", 42: "الشورى", 43: "الزخرف", 44: "الدخان", 45: "الجاثية",
    46: "الأحقاف", 47: "محمد", 48: "الفتح", 49: "الحجرات", 50: "ق",
    51: "الذاريات", 52: "الطور", 53: "النجم", 54: "القمر", 55: "الرحمن",
    56: "الواقعة", 57: "الحديد", 58: "المجادلة", 59: "الحشر", 60: "الممتحنة",
    61: "الصف", 62: "الجمعة", 63: "المنافقون", 64: "التغابن", 65: "الطلاق",
    66: "التحريم", 67: "الملك", 68: "القلم", 69: "الحاقة", 70: "المعارج",
    71: "نوح", 72: "الجن", 73: "المزمل", 74: "المدثر", 75: "القيامة",
    76: "الإنسان", 77: "المرسلات", 78: "النبأ", 79: "النازعات", 80: "عبس",
    81: "التكوير", 82: "الانفطار", 83: "المطففين", 84: "الانشقاق", 85: "البروج",
    86: "الطارق", 87: "الأعلى", 88: "الغاشية", 89: "الفجر", 90: "البلد",
    91: "الشمس", 92: "الليل", 93: "الضحى", 94: "الشرح", 95: "التين",
    96: "العلق", 97: "القدر", 98: "البينة", 99: "الزلزلة", 100: "العاديات",
    101: "القارعة", 102: "التكاثر", 103: "العصر", 104: "الهمزة", 105: "الفيل",
    106: "قريش", 107: "الماعون", 108: "الكوثر", 109: "الكافرون", 110: "النصر",
    111: "المسد", 112: "الإخلاص", 113: "الفلق", 114: "الناس"
}

// Storage keys
export const FAVORITE_RECITERS_KEY = "quran-favorite-reciters"
export const FAVORITE_SURAHS_KEY = "quran-favorite-surahs"

// API endpoints
export const RECITERS_API_URL = "https://www.mp3quran.net/api/v3/reciters?language=ar"

/**
 * Format time in MM:SS format.
 */
export function formatTime(seconds: number): string {
    if (isNaN(seconds)) return "00:00"
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`
}

/**
 * Get the list of surah IDs from a moshaf's surah_list string.
 */
export function getSurahList(moshaf: Moshaf): number[] {
    return [...new Set(moshaf.surah_list.split(",").map(Number).filter(id => Number.isInteger(id) && id >= 1 && id <= 114))]
}

/**
 * Format a surah number with leading zeros (001, 002, etc.)
 */
export function formatSurahId(surahId: number): string {
    return surahId.toString().padStart(3, "0")
}

/**
 * Build the audio URL for a specific surah from a moshaf server.
 */
export function buildAudioUrl(server: string, surahId: number): string {
    return `${server}${server.startsWith("https://cdn.islamic.network/") ? surahId : formatSurahId(surahId)}.mp3`
}

// Stable negative ids keep the two catalogs' favorites independent.
// Verified full-surah editions (not verse-by-verse or translation streams).
const additions: Record<string, number> = {
  "ar.ahmadsulaiman": -1, "ar.hamadsinan": -2, "ar.azizalili": -3,
  "ar.ilhantok": -4, "ar.mohamedhassan": -5, "ar.muhammadanwarshahat": -6,
  "ar.muhammadsulaimanpatel": -7, "ar.shahriarparhizgar": -8,
}
export function mergeEditions(primary: Reciter[], editions: unknown): Reciter[] {
  const result = [...primary]
  if (!Array.isArray(editions)) return result
  const key = (s:string) => s.normalize("NFKD").replace(/[\s\u064b-\u065fـ]/g,"").replace(/ی/g,"ي").replace(/ک/g,"ك")
  const names = new Set(primary.map(r=>key(r.name)))
  for (const entry of editions) {
    const id = additions[entry?.identifier]
    if (!Number.isInteger(id) || entry.type !== "surahbysurah" || entry.format !== "audio" ||
        entry.language !== "ar" || typeof entry.name !== "string" || !entry.name.trim() ||
        names.has(key(entry.name)) || result.some(r=>r.id===id)) continue
    names.add(key(entry.name))
    result.push({id, name:entry.name,moshaf:[{id,name:"تلاوة · AlQuran Cloud",
      server:"https://cdn.islamic.network/quran/audio-surah/128/"+entry.identifier+"/",
      surah_total:114,surah_list:Array.from({length:114},(_,i)=>i+1).join(",")}]})
  }
  return result
}
