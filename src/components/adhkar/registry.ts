import { type AdhkarConfig, type AdhkarItem } from "./types"
import { morningAdhkarConfig } from "./morning-adhkar-data"
import { eveningAdhkarConfig } from "./evening-adhkar-data"
import { sleepAdhkarConfig } from "./sleep-adhkar-data"
import { prayerAdhkarConfig } from "./prayer-adhkar-data"
import {
  wakingAdhkarConfig,
  turningNightAdhkarConfig,
  nightFearAdhkarConfig,
  dreamsAdhkarConfig,
  adhanAdhkarConfig,
  wuduAdhkarConfig,
  homeAdhkarConfig,
  mosqueAdhkarConfig,
} from "./day-night-adhkar-data"
import { EXTRA_HISN_ADHKAR_CONFIGS } from "./hisn-extra-adhkar-data"

// IslamHouse recordings by Mishary Alafasy, items 92368 and 327603.
const DAILY_AUDIO = "https://d1.islamhouse.com/data/ar/ih_sounds/chain_01/Mishari_Raashid/Azkar_AlSba7_w_AlMsa/ar_1434_Azkar_"
const HISN_AUDIO = (id: number) => `https://www.hisnmuslim.com/audio/ar/${id}.mp3`
const QURAN_AFASY = (surah: number) =>
  `https://cdn.mp3quran.net/audio/mishary-alafasy/r1/${surah}.mp3`

/**
 * Matches an existing dhikr text to its verified Hisn al-Muslim / MP3Quran audio URL
 * without mutating any religious text in the source data files.
 */
function resolveDhikrAudioUrl(category: string, zekr: string, existing?: string): string | undefined {
  if (existing) return existing
  const clean = zekr.replace(/[\u064B-\u065F\u0670\u0640]/g, "")

  // The generic Hisn files for these formulas are not period-specific.
  // Do this before matching partial phrases such as the generic tahlil.
  if ((category === "morning" || category === "evening") && /أصبح|أمسي|أمسى/.test(clean)) return undefined

  if (clean.includes("آية الكرسي") || clean.includes("الحي القيوم لا تأخذه سنة")) return HISN_AUDIO(75)
  if (clean.includes("آمن الرسول بما") || clean.includes("امن الرسول بما")) return HISN_AUDIO(101)
  if (clean.includes("قل هو ٱلله أحد") || clean.includes("قل هو الله أحد")) return QURAN_AFASY(112)
  if (clean.includes("قل أعوذ برب ٱلفلق") || clean.includes("قل أعوذ برب الفلق")) return QURAN_AFASY(113)
  if (clean.includes("قل أعوذ برب ٱلناس") || clean.includes("قل أعوذ برب الناس")) return QURAN_AFASY(114)

  if (clean.includes("أصبحنا وأصبح الملك لله والحمد لله") || clean.includes("أمسينا وأمسى الملك لله والحمد لله")) return HISN_AUDIO(77)
  if (clean.includes("اللهم بك أصبحنا وبك أمسينا") || clean.includes("اللهم بك أمسينا وبك أصبحنا")) return HISN_AUDIO(78)
  if (clean.includes("أنت ربي لا إله إلا أنت") && clean.includes("خلقتني")) return HISN_AUDIO(79)
  if (clean.includes("أشهدك") && clean.includes("حملة عرشك")) return HISN_AUDIO(80)
  if (clean.includes("من نعمة أو بأحد من خلقك")) return HISN_AUDIO(81)
  if (clean.includes("عافني في بدني") || clean.includes("أعوذ بك من الكفر")) return HISN_AUDIO(82)
  if (clean.includes("حسبي الله لا إله إلا هو عليه توكلت")) return HISN_AUDIO(83)
  if (clean.includes("أسألك العفو والعافية في الدنيا والآخرة")) return HISN_AUDIO(84)
  if (clean.includes("عالم الغيب والشهادة فاطر السماوات")) return HISN_AUDIO(85)
  if (clean.includes("لا يضر مع اسمه شيء")) return HISN_AUDIO(86)
  if (clean.includes("رضيت بالله ربا وبالإسلام دينا")) return HISN_AUDIO(87)
  if (clean.includes("يا حي يا قيوم برحمتك أستغيث")) return HISN_AUDIO(88)
  if (clean.includes("رب العالمين") && clean.includes("فتحه") || clean.includes("فتحها")) return HISN_AUDIO(89)
  if (clean.includes("على فطرة الإسلام")) return HISN_AUDIO(90)
  if (clean.includes("سبحان الله وبحمده عدد خلقه")) return HISN_AUDIO(94)
  if (clean.includes("سبحان الله وبحمده.")) return HISN_AUDIO(91)
  if (clean.includes("أسألك علما نافعا ورزقا طيبا")) return HISN_AUDIO(95)
  if (clean.includes("أستغفر الله وأتوب إليه")) return HISN_AUDIO(96)
  if (clean.includes("أعوذ بكلمات الله التامات من شر ما خلق")) return HISN_AUDIO(97)
  if (clean.includes("اللهم صل على محمد")) return HISN_AUDIO(98)

  // Prayer Adhkar
  if (clean.includes("أنت السلام") && clean.includes("ومنك السلام")) return HISN_AUDIO(66)
  if (clean.includes("لا مانع لما أعطيت")) return HISN_AUDIO(67)
  if (clean.includes("مخلصين له الدين ولو كره الكافرون")) return HISN_AUDIO(68)
  if (clean.includes("سبحان الله، والحمد لله") && clean.includes("والله أكبر")) return HISN_AUDIO(69)
  if (clean.includes("يحيي ويميت وهو على كل شيء قدير")) return HISN_AUDIO(72)

  // Sleep Adhkar
  if (clean.includes("باسمك اللهم أموت وأحيا") || clean.includes("اللهم باسمك أحيا وباسمك أموت")) return HISN_AUDIO(105)
  if (clean.includes("أسلمت نفسي إليك")) return HISN_AUDIO(111)
  if (clean.includes("باسمك ربي وضعت جنبي")) return HISN_AUDIO(102)
  if (clean.includes("قني عذابك يوم تبعث عبادك") || clean.includes("أعوذ بك من عذابك يوم تبعث عبادك")) return HISN_AUDIO(104)
  if (clean.includes("فالق الحب والنوى")) return HISN_AUDIO(107)
  if (clean.includes("أطعمنا وسقانا وكفانا وآوانا")) return HISN_AUDIO(108)

  // Generic tahlil fallback
  if (clean.includes("وحده لا شريك له") && clean.includes("على كل شيء قدير")) return HISN_AUDIO(93)

  return undefined
}

function enrichConfig(
  id: string,
  base: AdhkarConfig,
  overrides: { subtitle?: string; audioUrl?: string; title?: string } = {}
): Omit<AdhkarCategoryEntry, "group"> {
  const data: AdhkarItem[] = base.data.map((item) => ({
    ...item,
    audioUrl: resolveDhikrAudioUrl(id, item.zekr, item.audioUrl),
  }))

  return {
    id,
    config: {
      ...base,
      id,
      title: overrides.title ?? base.title,
      subtitle: overrides.subtitle ?? base.subtitle,
      audioUrl: overrides.audioUrl ?? base.audioUrl,
      data,
    },
  }
}

export interface AdhkarCategoryEntry {
  id: string
  group: "day-night" | "hisn-more"
  config: AdhkarConfig
}

/**
 * Core 12 Day & Night Adhkar categories.
 * Preserves existing IDs (`morning`, `evening`, `sleep`, `prayer`) for full URL compatibility.
 */
export const DAY_NIGHT_CATEGORIES: AdhkarCategoryEntry[] = [
  { ...enrichConfig("morning", morningAdhkarConfig, {
    subtitle: "من الفجر حتى الشروق",
    audioUrl: DAILY_AUDIO + "AlSba7.mp3",
  }), group: "day-night" },
  { ...enrichConfig("evening", eveningAdhkarConfig, {
    subtitle: "من العصر حتى الغروب",
    audioUrl: DAILY_AUDIO + "AlMsa.mp3",
  }), group: "day-night" },
  { ...enrichConfig("sleep", sleepAdhkarConfig, {
    title: "أذكار النوم",
    subtitle: "قبل الخلود إلى النوم",
    audioUrl: "https://www.hisnmuslim.com/audio/ar/ar_7esn_AlMoslem_by_Doors_029.mp3",
  }), group: "day-night" },
  { ...enrichConfig("prayer", prayerAdhkarConfig, {
    subtitle: "الأذكار عقب الصلوات المكتوبة",
    audioUrl: "https://www.hisnmuslim.com/audio/ar/ar_7esn_AlMoslem_by_Doors_026.mp3",
  }), group: "day-night" },
  { ...enrichConfig("waking", wakingAdhkarConfig), group: "day-night" },
  { ...enrichConfig("turning-night", turningNightAdhkarConfig), group: "day-night" },
  { ...enrichConfig("night-fear", nightFearAdhkarConfig), group: "day-night" },
  { ...enrichConfig("dreams", dreamsAdhkarConfig), group: "day-night" },
  { ...enrichConfig("adhan", adhanAdhkarConfig), group: "day-night" },
  { ...enrichConfig("wudu", wuduAdhkarConfig), group: "day-night" },
  { ...enrichConfig("home", homeAdhkarConfig), group: "day-night" },
  { ...enrichConfig("mosque", mosqueAdhkarConfig), group: "day-night" },
]

export const EXTRA_HISN_CATEGORIES: AdhkarCategoryEntry[] = EXTRA_HISN_ADHKAR_CONFIGS.map((cfg) => ({
  id: cfg.id,
  group: "hisn-more",
  config: cfg,
}))

/**
 * Complete ordered Adhkar catalog (Day & Night + additional Hisn al-Muslim audio chapters).
 */
export const ADHKAR_CATEGORIES: AdhkarCategoryEntry[] = [
  ...DAY_NIGHT_CATEGORIES,
  ...EXTRA_HISN_CATEGORIES,
]

export function getAdhkarCategoryById(id: string | null | undefined): AdhkarCategoryEntry | undefined {
  if (!id) return undefined
  return ADHKAR_CATEGORIES.find((entry) => entry.id === id)
}

/**
 * Returns the ordered audio playlist for a category:
 * - If the category has a full-chapter audioUrl, plays that single seamless track.
 * - Otherwise, builds a sequential playlist from all items with verified audioUrl.
 */
export function getCategoryAudioPlaylist(config: AdhkarConfig): string[] {
  if (config.audioUrl) return [config.audioUrl]
  return config.data
    .map((item) => item.audioUrl)
    .filter((url): url is string => Boolean(url))
}

// Only these imported chapters store the API chapter title in "bless".
// Elsewhere it contains a reference or commentary, not a filter label.
export function getHisnTopics(config: AdhkarConfig): string[] {
  if (!EXTRA_HISN_CATEGORIES.some(entry => entry.id === config.id)) return []
  return Array.from(new Set(config.data.map(item => item.bless).filter(Boolean)))
}
