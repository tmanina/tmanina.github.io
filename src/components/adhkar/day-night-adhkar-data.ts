import { type AdhkarConfig } from "./types"

/**
 * Authentic Day & Night Adhkar chapters sourced verbatim from Hisn al-Muslim
 * (https://www.hisnmuslim.com/api/ar/) with verified HTTPS per-dhikr and
 * full-chapter audio URLs.
 */

export const wakingAdhkarConfig: AdhkarConfig = {
  id: "waking",
  title: "أذكار الاستيقاظ من النوم",
  subtitle: "عند الانتباه من النوم",
  icon: "sunrise",
  gradient: "linear-gradient(135deg, #f59e0b, #fbbf24)",
  audioUrl: "https://www.hisnmuslim.com/audio/ar/ar_7esn_AlMoslem_by_Doors_002.mp3",
  data: [
    {
      zekr: "الْحَمْدُ للَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا، وَإِلَيْهِ النُّشُورُ.",
      repeat: 1,
      bless: "رواه البخاري (6312) ومسلم (2711).",
      audioUrl: "https://www.hisnmuslim.com/audio/ar/1.mp3",
    },
    {
      zekr: "لاَ إِلَهَ إِلاَّ اللَّهُ وَحْدَهُ لاَ شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، سُبْحَانَ اللَّهِ، وَالْحَمْدُ للَّهِ، وَلاَ إِلَهَ إِلاَّ اللَّهُ، وَاللَّهُ أَكْبَرُ، وَلاَ حَوْلَ وَلاَ قُوَّةَ إِلاَّ بِاللَّهِ الْعَلِيِّ الْعَظِيمِ، رَبِّ اغْفِرْ لِي.",
      repeat: 1,
      bless: "من تعارّ من الليل فقالها ثم قال اللهم اغفر لي أو دعا استجيب له، فإن توضأ وصلى قُبلت صلاته — رواه البخاري (1154).",
      audioUrl: "https://www.hisnmuslim.com/audio/ar/2.mp3",
    },
    {
      zekr: "الْحَمْدُ لِلَّهِ الَّذِي عَافَانِي فِي جَسَدِي، وَرَدَّ عَلَيَّ رُوحِي، وَأَذِنَ لِي بِذِكْرِهِ.",
      repeat: 1,
      bless: "رواه الترمذي (3401).",
      audioUrl: "https://www.hisnmuslim.com/audio/ar/3.mp3",
    },
    {
      zekr: "﴿إِنَّ فِي خَلْقِ السَّمَاوَاتِ وَالْأَرْضِ وَاخْتِلَافِ اللَّيْلِ وَالنَّهَارِ لَآيَاتٍ لِّأُولِي الْأَلْبَابِ ۝ الَّذِينَ يَذْكُرُونَ اللَّهَ قِيَامًا وَقُعُودًا وَعَلَىٰ جُنُوبِهِمْ وَيَتَفَكَّرُونَ فِي خَلْقِ السَّمَاوَاتِ وَالْأَرْضِ رَبَّنَا مَا خَلَقْتَ هَٰذَا بَاطِلًا سُبْحَانَكَ فَقِنَا عَذَابَ النَّارِ﴾ — آخر عشر آيات من سورة آل عمران (190-200).",
      repeat: 1,
      bless: "كان النبي ﷺ إذا استيقظ من الليل مسح النوم عن وجهه وقرأ العشر الآيات الخواتم من سورة آل عمران — متفق عليه.",
      audioUrl: "https://www.hisnmuslim.com/audio/ar/4.mp3",
    },
  ],
}

export const turningNightAdhkarConfig: AdhkarConfig = {
  id: "turning-night",
  title: "الدعاء إذا تقلب ليلاً",
  subtitle: "عند التقلب على الفراش ليلاً",
  icon: "moon-star",
  gradient: "linear-gradient(135deg, #4f46e5, #6366f1)",
  audioUrl: "https://www.hisnmuslim.com/audio/ar/ar_7esn_AlMoslem_by_Doors_030.mp3",
  data: [
    {
      zekr: "لاَ إِلَهَ إِلاَّ اللَّهُ الْوَاحِدُ الْقَهَّارُ، رَبُّ السَّمَاوَاتِ وَالْأَرْضِ وَمَا بَيْنَهُمَا الْعَزِيزُ الْغَفَّارُ.",
      repeat: 1,
      bless: "رواه النسائي في عمل اليوم والليلة والحاكم وصححه.",
      audioUrl: "https://www.hisnmuslim.com/audio/ar/112.mp3",
    },
  ],
}

export const nightFearAdhkarConfig: AdhkarConfig = {
  id: "night-fear",
  title: "دعاء الفزع في النوم",
  subtitle: "ومن بُلي بالوحشة والأرق",
  icon: "shield",
  gradient: "linear-gradient(135deg, #0f766e, #14b8a6)",
  audioUrl: "https://www.hisnmuslim.com/audio/ar/ar_7esn_AlMoslem_by_Doors_031.mp3",
  data: [
    {
      zekr: "أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ غَضَبِهِ وَعِقَابِهِ، وَشَرِّ عِبَادِهِ، وَمِنْ هَمَزَاتِ الشَّيَاطِينِ وَأَنْ يَحْضُرُونِ.",
      repeat: 1,
      bless: "رواه أبو داود (3893) والترمذي (3528).",
      audioUrl: "https://www.hisnmuslim.com/audio/ar/113.mp3",
    },
  ],
}

export const dreamsAdhkarConfig: AdhkarConfig = {
  id: "dreams",
  title: "ما يفعل من رأى الرؤيا أو الحلم",
  subtitle: "آداب الرؤيا الصالحة والحلم المكروه",
  icon: "sparkles",
  gradient: "linear-gradient(135deg, #7c3aed, #8b5cf6)",
  audioUrl: "https://www.hisnmuslim.com/audio/ar/ar_7esn_AlMoslem_by_Doors_032.mp3",
  data: [
    {
      zekr: "ينفث عن يساره ثلاثاً، ويستعيذ بالله من الشيطان ومن شر ما رأى ثلاث مرات، ولا يحدّث بها أحداً، ويتحوّل عن جنبه الذي كان عليه.",
      repeat: 3,
      bless: "رواه مسلم (2261، 2262) — فإنها لن تضره بإذن الله.",
      audioUrl: "https://www.hisnmuslim.com/audio/ar/114.mp3",
    },
    {
      zekr: "ويقوم يصلي إن أراد ذلك.",
      repeat: 1,
      bless: "رواه مسلم (2263).",
      audioUrl: "https://www.hisnmuslim.com/audio/ar/115.mp3",
    },
  ],
}

export const adhanAdhkarConfig: AdhkarConfig = {
  id: "adhan",
  title: "أذكار الأذان",
  subtitle: "عند سماع المؤذن وبعده",
  icon: "volume",
  gradient: "linear-gradient(135deg, #0284c7, #38bdf8)",
  audioUrl: "https://www.hisnmuslim.com/audio/ar/ar_7esn_AlMoslem_by_Doors_016.mp3",
  data: [
    {
      zekr: "يقول مثل ما يقول المؤذن إلا في «حيّ على الصلاة» و«حيّ على الفلاح» فيقول: لاَ حَوْلَ وَلاَ قُوَّةَ إِلاَّ بِاللَّهِ.",
      repeat: 1,
      bless: "رواه البخاري (611) ومسلم (385).",
      audioUrl: "https://www.hisnmuslim.com/audio/ar/22.mp3",
    },
    {
      zekr: "وَأَنَا أَشْهَدُ أَنْ لاَ إِلَهَ إِلاَّ اللَّهُ وَحْدَهُ لاَ شَرِيكَ لَهُ وَأَنَّ مُحَمَّداً عَبْدُهُ وَرَسُولُهُ، رَضِيتُ بِاللَّهِ رَبَّاً، وَبِمُحَمَّدٍ رَسُولاً، وَبِالْإِسْلاَمِ دِيناً.",
      repeat: 1,
      bless: "يقول ذلك عقب تشهّد المؤذن؛ غُفر له ذنبه — رواه مسلم (386).",
      audioUrl: "https://www.hisnmuslim.com/audio/ar/23.mp3",
    },
    {
      zekr: "اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ، كَمَا صَلَّيْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ، إِنَّكَ حَمِيدٌ مَجِيدٌ.",
      repeat: 1,
      bless: "يصلّي على النبي ﷺ بعد فراغه من إجابة المؤذن — رواه مسلم (384).",
      audioUrl: "https://www.hisnmuslim.com/audio/ar/24.mp3",
    },
    {
      zekr: "اللَّهُمَّ رَبَّ هَذِهِ الدَّعْوَةِ التَّامَّةِ، وَالصَّلاَةِ الْقَائِمَةِ، آتِ مُحَمَّداً الْوَسِيلَةَ وَالْفَضِيلَةَ، وَابْعَثْهُ مَقَاماً مَحْمُوداً الَّذِي وَعَدْتَهُ، إِنَّكَ لاَ تُخْلِفُ الْمِيعَادَ.",
      repeat: 1,
      bless: "حلّت له شفاعة النبي ﷺ يوم القيامة — رواه البخاري (614).",
      audioUrl: "https://www.hisnmuslim.com/audio/ar/25.mp3",
    },
    {
      zekr: "يدعو لنفسه بين الأذان والإقامة فإن الدعاء حينئذٍ لا يُرد.",
      repeat: 1,
      bless: "رواه أبو داود (521) والترمذي (212).",
      audioUrl: "https://www.hisnmuslim.com/audio/ar/26.mp3",
    },
  ],
}

export const wuduAdhkarConfig: AdhkarConfig = {
  id: "wudu",
  title: "أذكار الوضوء",
  subtitle: "قبل الوضوء وبعد الفراغ منه",
  icon: "droplets",
  gradient: "linear-gradient(135deg, #0ea5e9, #0284c7)",
  data: [
    {
      zekr: "بِسْمِ اللَّهِ.",
      repeat: 1,
      bless: "يقال قبل البدء بالوضوء — رواه أبو داود (101) وابن ماجه (397).",
      audioUrl: "https://www.hisnmuslim.com/audio/ar/12.mp3",
    },
    {
      zekr: "أَشْهَدُ أَنْ لاَ إِلَهَ إِلاَّ اللَّهُ وَحْدَهُ لاَ شَرِيكَ لَهُ وَأَشْهَدُ أَنَّ مُحَمَّداً عَبْدُهُ وَرَسُولُهُ.",
      repeat: 1,
      bless: "فُتحت له أبواب الجنة الثمانية يدخل من أيها شاء — رواه مسلم (234).",
      audioUrl: "https://www.hisnmuslim.com/audio/ar/13.mp3",
    },
    {
      zekr: "اللَّهُمَّ اجْعَلْنِي مِنَ التَّوَّابِينَ وَاجْعَلْنِي مِنَ الْمُتَطَهِّرِينَ.",
      repeat: 1,
      bless: "يقال بعد الفراغ من الوضوء — رواه الترمذي (55).",
      audioUrl: "https://www.hisnmuslim.com/audio/ar/14.mp3",
    },
    {
      zekr: "سُبْحَانَكَ اللَّهُمَّ وَبِحَمْدِكَ، أَشْهَدُ أَنْ لاَ إِلَهَ إِلاَّ أَنْتَ، أَسْتَغْفِرُكَ وَأَتُوبُ إِلَيْكَ.",
      repeat: 1,
      bless: "رواه النسائي في عمل اليوم والليلة.",
      audioUrl: "https://www.hisnmuslim.com/audio/ar/15.mp3",
    },
  ],
}

export const homeAdhkarConfig: AdhkarConfig = {
  id: "home",
  title: "أذكار المنزل",
  subtitle: "عند الخروج من المنزل وعند الدخول",
  icon: "home",
  gradient: "linear-gradient(135deg, #d97706, #b45309)",
  data: [
    {
      zekr: "بِسْمِ اللَّهِ، تَوَكَّلْتُ عَلَى اللَّهِ، وَلاَ حَوْلَ وَلاَ قُوَّةَ إِلاَّ بِاللَّهِ.",
      repeat: 1,
      bless: "عند الخروج من المنزل: يُقال له هُديت وكُفيت ووُقيت وتنحّى عنه الشيطان — رواه أبو داود (5095) والترمذي (3426).",
      audioUrl: "https://www.hisnmuslim.com/audio/ar/16.mp3",
    },
    {
      zekr: "اللَّهُمَّ إِنِّي أَعُوذُ بِكَ أَنْ أَضِلَّ، أَوْ أُضَلَّ، أَوْ أَزِلَّ، أَوْ أُزَلَّ، أَوْ أَظْلِمَ، أَوْ أُظْلَمَ، أَوْ أَجْهَلَ، أَوْ يُجْهَلَ عَلَيَّ.",
      repeat: 1,
      bless: "عند الخروج من المنزل — رواه أبو داود (5094) والترمذي (3427).",
      audioUrl: "https://www.hisnmuslim.com/audio/ar/17.mp3",
    },
    {
      zekr: "بِسْمِ اللَّهِ وَلَجْنَا، وَبِسْمِ اللَّهِ خَرَجْنَا، وَعَلَى اللَّهِ رَبِّنَا تَوَكَّلْنَا، ثم ليسلّم على أهله.",
      repeat: 1,
      bless: "عند دخول المنزل — رواه أبو داود (5096) ومسلم (2018).",
      audioUrl: "https://www.hisnmuslim.com/audio/ar/18.mp3",
    },
  ],
}

export const mosqueAdhkarConfig: AdhkarConfig = {
  id: "mosque",
  title: "أذكار المسجد",
  subtitle: "الذهاب والدخول والخروج من المسجد",
  icon: "landmark",
  gradient: "linear-gradient(135deg, #059669, #10b981)",
  data: [
    {
      zekr: "اللَّهُمَّ اجْعَلْ فِي قَلْبِي نُوراً، وَفِي لِسَانِي نُوراً، وَفِي سَمْعِي نُوراً، وَفِي بَصَرِي نُوراً، وَمِنْ فَوْقِي نُوراً، وَمِنْ تَحْتِي نُوراً، وَعَنْ يَمِينِي نُوراً، وَعَنْ شِمَالِي نُوراً، وَمِنْ أَمَامِي نُوراً، وَمِنْ خَلْفِي نُوراً، وَاجْعَلْ فِي نَفْسِي نُوراً، وَأَعْظِمْ لِي نُوراً، وَعَظِّمْ لِي نُوراً، وَاجْعَلْ لِي نُوراً، وَاجْعَلْنِي نُوراً.",
      repeat: 1,
      bless: "دعاء الذهاب إلى المسجد — متفق عليه (البخاري 6316 ومسلم 763).",
      audioUrl: "https://www.hisnmuslim.com/audio/ar/19.mp3",
    },
    {
      zekr: "أَعُوذُ بِاللَّهِ الْعَظِيمِ، وَبِوَجْهِهِ الْكَرِيمِ، وَسُلْطَانِهِ الْقَدِيمِ، مِنَ الشَّيْطَانِ الرَّجِيمِ. بِسْمِ اللَّهِ، وَالصَّلاَةُ وَالسَّلاَمُ عَلَى رَسُولِ اللَّهِ، اللَّهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ.",
      repeat: 1,
      bless: "عند دخول المسجد بالرجل اليمنى — رواه أبو داود (466) ومسلم (713).",
      audioUrl: "https://www.hisnmuslim.com/audio/ar/20.mp3",
    },
    {
      zekr: "بِسْمِ اللَّهِ وَالصَّلاَةُ وَالسَّلاَمُ عَلَى رَسُولِ اللَّهِ، اللَّهُمَّ إِنِّي أَسْأَلُكَ مِنْ فَضْلِكَ، اللَّهُمَّ اعْصِمْنِي مِنَ الشَّيْطَانِ الرَّجِيمِ.",
      repeat: 1,
      bless: "عند الخروج من المسجد بالرجل اليسرى — رواه مسلم (713) وابن ماجه (773).",
      audioUrl: "https://www.hisnmuslim.com/audio/ar/21.mp3",
    },
  ],
}
