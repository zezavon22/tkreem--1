import type {
  AchieverRecord,
  AllAchieversMap,
  AllRecordsMap,
  ClassKey,
  ExhibitionSyncSettings,
  PeriodKey,
  PortalSection,
  SemesterKey,
  StudentRecord,
  YearKey,
} from "../types/portal";

export const TOPICS_LIST: readonly string[] = [
  "التخطيط",
  "الصدقة والكوب",
  "التعاون",
  "قيمة التواضع",
  "الضيف الثقيل",
];

export const CLASS_NAMES: Record<ClassKey, string> = {
  "2-6": "ثاني / 6",
  "2-5": "ثاني / 5",
  "2-4": "ثاني / 4",
};

export const YEAR_LABELS: Record<YearKey, string> = {
  "1448": "عام ١٤٤٨ هـ",
  "1449": "عام ١٤٤٩ هـ",
  "1450": "عام ١٤٥٠ هـ",
};

export const SEM_LABELS: Record<SemesterKey, string> = {
  sem1: "الفصل الدراسي الأول",
  sem2: "الفصل الدراسي الثاني",
};

export const PERIOD_LABELS: Record<PeriodKey, string> = {
  p1: "الفترة الأولى",
  p2: "الفترة الثانية",
};

export const DEFAULT_BANNER_SRC =
  "/assets/aistudio/_______________42dfe297.jpeg";

export const LOGO_SRC =
  "/assets/aistudio/____________06d7900b.jpeg";

export const SECTION_LOGOS: Record<PortalSection, string> = {
  braah: "/assets/aistudio/____________06d7900b.jpeg",
  achievers: "/assets/aistudio/________________e07962bc.jpeg",
  exhibition: "/assets/aistudio/_____________7f3a3e92.jpeg",
};

export const SMART_EXHIBITION_URL = "https://artifex-arabica.lovable.app";
export const SMART_EXHIBITION_LOVABLE_PROJECT_URL =
  "https://lovable.dev/projects/557444c3-2bfc-41d1-a13a-8b1bbb14e0dd";

export const STORAGE_KEY_RECORDS = "braah_reading_portal_v3_hierarchical";
export const STORAGE_KEY_ACHIEVERS = "braah_achievers_v1_hierarchical";
export const STORAGE_KEY_EXHIBITION = "braah_exhibition_v1_hierarchical";
export const STORAGE_KEY_EXHIBITION_URL = "braah_exhibition_portal_url_v1";
export const STORAGE_KEY_EXHIBITION_SETTINGS = "braah_exhibition_settings_v1";
export const STORAGE_KEY_EXHIBITION_CHEERS = "braah_exhibition_cheers_v1";
export const STORAGE_KEY_BANNER = "braah_custom_hero_banner";

export const DEFAULT_EXHIBITION_SETTINGS: ExhibitionSyncSettings = {
  exhibitionUrl: SMART_EXHIBITION_URL,
  autoSyncEnabled: true,
  autoAttachCertificates: true,
  syncIntervalSeconds: 45,
  lastSyncedAt: null,
};

export function loadExhibitionSettings(): ExhibitionSyncSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_EXHIBITION_SETTINGS);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ExhibitionSyncSettings>;
      return {
        exhibitionUrl:
          parsed.exhibitionUrl && /^https?:\/\//i.test(parsed.exhibitionUrl)
            ? parsed.exhibitionUrl
            : SMART_EXHIBITION_URL,
        autoSyncEnabled: parsed.autoSyncEnabled ?? true,
        autoAttachCertificates: parsed.autoAttachCertificates ?? true,
        syncIntervalSeconds:
          typeof parsed.syncIntervalSeconds === "number" &&
          parsed.syncIntervalSeconds >= 15
            ? parsed.syncIntervalSeconds
            : 45,
        lastSyncedAt:
          typeof parsed.lastSyncedAt === "string" ? parsed.lastSyncedAt : null,
      };
    }
    const legacyUrl = localStorage.getItem(STORAGE_KEY_EXHIBITION_URL);
    if (legacyUrl && /^https?:\/\//i.test(legacyUrl)) {
      return {
        ...DEFAULT_EXHIBITION_SETTINGS,
        exhibitionUrl: legacyUrl,
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return { ...DEFAULT_EXHIBITION_SETTINGS };
}

export function saveExhibitionSettings(next: ExhibitionSyncSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY_EXHIBITION_SETTINGS, JSON.stringify(next));
    localStorage.setItem(STORAGE_KEY_EXHIBITION_URL, next.exhibitionUrl);
  } catch {
    // Ignore storage write errors
  }
}

export const EXHIBITION_CATEGORIES = [
  "القصص التفاعلية الرقمية",
  "المجلات والصحف الإلكترونية",
  "الخط العربي والتصميم الرقمي",
  "البودكاست والإلقاء الصوتي",
  "المبادرات والبرمجيات اللغوية",
] as const;

export const SECTION_LABELS = {
  braah: "مشاريع براعة ومسرّعات التعلم",
  achievers: "تكريم المتفوقات",
  exhibition: "المعرض الافتراضي الذكي لإبداعات اللغة العربية الرقمية",
} as const;

export function getContextKey(
  year: YearKey,
  sem: SemesterKey,
  period: PeriodKey,
  cls: ClassKey
): string {
  return `${year}_${sem}_${period}_${cls}`;
}

export function isCertificateEligible(
  completed: number,
  avgAcc: number,
  lateCount: number
): boolean {
  return completed >= 5 && avgAcc >= 80 && lateCount === 0;
}

export function sortStudents(list: StudentRecord[]): StudentRecord[] {
  return [...list].sort(
    (a, b) =>
      Number(b.cert) - Number(a.cert) ||
      Number(Boolean(b.earlyCompleter)) - Number(Boolean(a.earlyCompleter)) ||
      b.score - a.score ||
      b.avgAcc - a.avgAcc
  );
}

export function normalizeArabicText(value: string): string {
  return value
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .trim()
    .toLowerCase();
}

function stripArabicArticle(word: string): string {
  return word.startsWith("ال") && word.length > 3 ? word.slice(2) : word;
}

function tokenizeArabicName(value: string): string[] {
  return normalizeArabicText(value)
    .replace(/[^\u0621-\u064A0-9a-zA-Z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter((w) => w.length > 0 && w !== "بن" && w !== "بنت");
}

export function isExactStudentMatch(
  studentName: string,
  studentCode: string,
  rawQuery: string
): boolean {
  const raw = rawQuery.trim();
  if (!raw) return false;
  if (studentCode.toLowerCase() === raw.toLowerCase()) return true;

  const normName = normalizeArabicText(studentName);
  const normQuery = normalizeArabicText(raw);
  if (normName === normQuery) return true;

  const qTokens = tokenizeArabicName(raw);
  const nTokens = tokenizeArabicName(studentName);
  if (qTokens.length >= 2 && qTokens.length === nTokens.length) {
    return qTokens.every(
      (qt, idx) => stripArabicArticle(nTokens[idx]) === stripArabicArticle(qt)
    );
  }
  return false;
}

export function matchesStudentSearch(
  studentName: string,
  studentCode: string,
  rawQuery: string
): boolean {
  const raw = rawQuery.trim();
  if (!raw) return false;

  const lowerRaw = raw.toLowerCase();
  const lowerCode = studentCode.toLowerCase();
  if (lowerCode === lowerRaw || lowerCode.includes(lowerRaw)) return true;
  if (/^\d{3,}$/.test(raw) && lowerCode.endsWith(raw)) return true;

  const normName = normalizeArabicText(studentName);
  const normQuery = normalizeArabicText(raw);
  if (normName.includes(normQuery)) return true;

  const qTokens = tokenizeArabicName(raw);
  const nTokens = tokenizeArabicName(studentName);
  if (qTokens.length === 0 || nTokens.length === 0) return false;

  return qTokens.every((qt) => {
    const qtBase = stripArabicArticle(qt);
    return nTokens.some((nt) => {
      const ntBase = stripArabicArticle(nt);
      if (nt === qt || (qtBase.length >= 2 && ntBase === qtBase)) return true;
      if (qt.length >= 2 && nt.startsWith(qt)) return true;
      if (qtBase.length >= 3 && ntBase.startsWith(qtBase)) return true;
      return false;
    });
  });
}

export const INITIAL_2_6_STUDENTS: StudentRecord[] = [
  {
    name: "مريم الرفاعي",
    code: "S4739120",
    completed: 5,
    score: 25,
    avgAcc: 81,
    lateCount: 0,
    lateTopics: [],
    missingTopics: [],
    cert: true,
    earlyCompleter: true,
    topics: {
      "موضوع 1": 97,
      "موضوع 2": 67,
      "موضوع 3": 75,
      "موضوع 4": 83,
      "موضوع 5": 83,
    },
  },
  {
    name: "ايلاف الحازمي",
    code: "S3766857",
    completed: 5,
    score: 25,
    avgAcc: 86.6,
    lateCount: 0,
    lateTopics: [],
    missingTopics: [],
    cert: true,
    topics: {
      "موضوع 1": 97,
      "موضوع 2": 88,
      "موضوع 3": 87,
      "موضوع 4": 86,
      "موضوع 5": 75,
    },
  },
  {
    name: "لمار العمري",
    code: "S4719697",
    completed: 5,
    score: 25,
    avgAcc: 84.6,
    lateCount: 0,
    lateTopics: [],
    missingTopics: [],
    cert: true,
    topics: {
      "موضوع 1": 85,
      "موضوع 2": 76,
      "موضوع 3": 83,
      "موضوع 4": 87,
      "موضوع 5": 92,
    },
  },
  {
    name: "رنيم فارس الصاعدي",
    code: "S9315957",
    completed: 5,
    score: 25,
    avgAcc: 82.4,
    lateCount: 0,
    lateTopics: [],
    missingTopics: [],
    cert: true,
    topics: {
      "موضوع 1": 84,
      "موضوع 2": 78,
      "موضوع 3": 85,
      "موضوع 4": 83,
      "موضوع 5": 82,
    },
  },
  {
    name: "يمنى الجهني",
    code: "S5003839",
    completed: 5,
    score: 25,
    avgAcc: 80.4,
    lateCount: 0,
    lateTopics: [],
    missingTopics: [],
    cert: true,
    topics: {
      "موضوع 1": 64,
      "موضوع 2": 83,
      "موضوع 3": 85,
      "موضوع 4": 82,
      "موضوع 5": 88,
    },
  },
  {
    name: "روانا الصاعدي",
    code: "S3211325",
    completed: 5,
    score: 25,
    avgAcc: 80,
    lateCount: 0,
    lateTopics: [],
    missingTopics: [],
    cert: true,
    topics: {
      "موضوع 1": 89,
      "موضوع 2": 76,
      "موضوع 3": 77,
      "موضوع 4": 84,
      "موضوع 5": 74,
    },
  },
  {
    name: "رتيل العوفي",
    code: "S4876258",
    completed: 5,
    score: 25,
    avgAcc: 87.4,
    lateCount: 1,
    lateTopics: [],
    missingTopics: [],
    cert: false,
    topics: {
      "موضوع 1": 98,
      "موضوع 2": 79,
      "موضوع 3": 90,
      "موضوع 4": 86,
      "موضوع 5": 84,
    },
  },
  {
    name: "ريلاف الحسيني",
    code: "S2759781",
    completed: 5,
    score: 25,
    avgAcc: 83,
    lateCount: 3,
    lateTopics: [],
    missingTopics: [],
    cert: false,
    topics: {
      "موضوع 1": 91,
      "موضوع 2": 77,
      "موضوع 3": 80,
      "موضوع 4": 87,
      "موضوع 5": 80,
    },
  },
  {
    name: "s5081095",
    code: "S5081095",
    completed: 5,
    score: 25,
    avgAcc: 78.2,
    lateCount: 0,
    lateTopics: [],
    missingTopics: [],
    cert: false,
    topics: {
      "موضوع 1": 53,
      "موضوع 2": 79,
      "موضوع 3": 85,
      "موضوع 4": 84,
      "موضوع 5": 90,
    },
  },
  {
    name: "راما الرحيلي",
    code: "S4504188",
    completed: 5,
    score: 25,
    avgAcc: 77.4,
    lateCount: 1,
    lateTopics: [],
    missingTopics: [],
    cert: false,
    topics: {
      "موضوع 1": 80,
      "موضوع 2": 72,
      "موضوع 3": 78,
      "موضوع 4": 83,
      "موضوع 5": 74,
    },
  },
  {
    name: "ديما الحربي",
    code: "S3342829",
    completed: 5,
    score: 25,
    avgAcc: 76.8,
    lateCount: 5,
    lateTopics: [],
    missingTopics: [],
    cert: false,
    topics: {
      "موضوع 1": 97,
      "موضوع 2": 83,
      "موضوع 3": 86,
      "موضوع 4": 36,
      "موضوع 5": 82,
    },
  },
  {
    name: "وسن سحاري",
    code: "S4306196",
    completed: 5,
    score: 25,
    avgAcc: 74,
    lateCount: 0,
    lateTopics: [],
    missingTopics: [],
    cert: false,
    topics: {
      "موضوع 1": 90,
      "موضوع 2": 57,
      "موضوع 3": 80,
      "موضوع 4": 69,
      "موضوع 5": 74,
    },
  },
  {
    name: "جوري الحربي",
    code: "S5410097",
    completed: 5,
    score: 25,
    avgAcc: 72,
    lateCount: 5,
    lateTopics: [],
    missingTopics: [],
    cert: false,
    topics: {
      "موضوع 1": 53,
      "موضوع 2": 66,
      "موضوع 3": 81,
      "موضوع 4": 82,
      "موضوع 5": 78,
    },
  },
  {
    name: "ريتال العوفي",
    code: "S3573273",
    completed: 5,
    score: 25,
    avgAcc: 72,
    lateCount: 0,
    lateTopics: [],
    missingTopics: [],
    cert: false,
    topics: {
      "موضوع 1": 97,
      "موضوع 2": 0,
      "موضوع 3": 87,
      "موضوع 4": 84,
      "موضوع 5": 92,
    },
  },
  {
    name: "سارا الهلالي",
    code: "S4661439",
    completed: 5,
    score: 25,
    avgAcc: 69.8,
    lateCount: 5,
    lateTopics: [],
    missingTopics: [],
    cert: false,
    topics: {
      "موضوع 1": 30,
      "موضوع 2": 70,
      "موضوع 3": 84,
      "موضوع 4": 85,
      "موضوع 5": 80,
    },
  },
  {
    name: "ليلاس الحجيلي",
    code: "S5489176",
    completed: 5,
    score: 25,
    avgAcc: 61.4,
    lateCount: 0,
    lateTopics: [],
    missingTopics: [],
    cert: false,
    topics: {
      "موضوع 1": 67,
      "موضوع 2": 73,
      "موضوع 3": 0,
      "موضوع 4": 85,
      "موضوع 5": 82,
    },
  },
  {
    name: "وتين خال حمدي",
    code: "S2575344",
    completed: 5,
    score: 25,
    avgAcc: 61.2,
    lateCount: 5,
    lateTopics: [],
    missingTopics: [],
    cert: false,
    topics: {
      "موضوع 1": 45,
      "موضوع 2": 82,
      "موضوع 3": 89,
      "موضوع 4": 90,
      "موضوع 5": 0,
    },
  },
  {
    name: "لينا بابصيل",
    code: "S4068442",
    completed: 5,
    score: 25,
    avgAcc: 55.2,
    lateCount: 5,
    lateTopics: [],
    missingTopics: [],
    cert: false,
    topics: {
      "موضوع 1": 12,
      "موضوع 2": 64,
      "موضوع 3": 63,
      "موضوع 4": 72,
      "موضوع 5": 65,
    },
  },
  {
    name: "s9405395",
    code: "S9405395",
    completed: 5,
    score: 25,
    avgAcc: 54.8,
    lateCount: 4,
    lateTopics: [],
    missingTopics: [],
    cert: false,
    topics: {
      "موضوع 1": 92,
      "موضوع 2": 0,
      "موضوع 3": 88,
      "موضوع 4": 0,
      "موضوع 5": 94,
    },
  },
  {
    name: "ميان الرحيلي",
    code: "S3021966",
    completed: 5,
    score: 25,
    avgAcc: 0,
    lateCount: 5,
    lateTopics: [],
    missingTopics: [],
    cert: false,
    topics: {
      "موضوع 1": 0,
      "موضوع 2": 0,
      "موضوع 3": 0,
      "موضوع 4": 0,
      "موضوع 5": 0,
    },
  },
  {
    name: "ألين العمري",
    code: "S3119267",
    completed: 4,
    score: 20,
    avgAcc: 66.5,
    lateCount: 0,
    lateTopics: [],
    missingTopics: ["موضوع 1"],
    cert: false,
    topics: {
      "موضوع 2": 10,
      "موضوع 3": 83,
      "موضوع 4": 82,
      "موضوع 5": 91,
    },
  },
  {
    name: "سرى الحجيلي",
    code: "S5865742",
    completed: 4,
    score: 20,
    avgAcc: 62.5,
    lateCount: 3,
    lateTopics: [],
    missingTopics: ["موضوع 5"],
    cert: false,
    topics: {
      "موضوع 1": 0,
      "موضوع 2": 81,
      "موضوع 3": 84,
      "موضوع 4": 85,
    },
  },
  {
    name: "s9699471",
    code: "S9699471",
    completed: 3,
    score: 15,
    avgAcc: 58.7,
    lateCount: 0,
    lateTopics: [],
    missingTopics: ["موضوع 1", "موضوع 3"],
    cert: false,
    topics: {
      "موضوع 2": 0,
      "موضوع 4": 90,
      "موضوع 5": 86,
    },
  },
  {
    name: "رفيف الفريدي",
    code: "S2756909",
    completed: 1,
    score: 5,
    avgAcc: 88,
    lateCount: 0,
    lateTopics: [],
    missingTopics: ["موضوع 1", "موضوع 2", "موضوع 3", "موضوع 4"],
    cert: false,
    topics: {
      "موضوع 5": 88,
    },
  },
  {
    name: "تالا الرحيلي",
    code: "S2898193",
    completed: 1,
    score: 5,
    avgAcc: 87,
    lateCount: 0,
    lateTopics: [],
    missingTopics: ["موضوع 1", "موضوع 2", "موضوع 3", "موضوع 4"],
    cert: false,
    topics: {
      "موضوع 5": 87,
    },
  },
  {
    name: "اسماء العطوي",
    code: "S5964229",
    completed: 1,
    score: 5,
    avgAcc: 87,
    lateCount: 0,
    lateTopics: [],
    missingTopics: ["موضوع 1", "موضوع 2", "موضوع 4", "موضوع 5"],
    cert: false,
    topics: {
      "موضوع 3": 87,
    },
  },
  {
    name: "تالا العوفي",
    code: "S2849104",
    completed: 1,
    score: 5,
    avgAcc: 50,
    lateCount: 0,
    lateTopics: [],
    missingTopics: ["موضوع 2", "موضوع 3", "موضوع 4", "موضوع 5"],
    cert: false,
    topics: {
      "موضوع 1": 50,
    },
  },
];

export const INITIAL_2_5_STUDENTS: StudentRecord[] = [
  {
    name: "ريماس المحروق",
    code: "S3828656",
    completed: 5,
    score: 25,
    avgAcc: 84.4,
    lateCount: 0,
    lateTopics: [],
    missingTopics: [],
    cert: true,
    topics: {
      "موضوع 1": 95,
      "موضوع 2": 70,
      "موضوع 3": 87,
      "موضوع 4": 87,
      "موضوع 5": 83,
    },
  },
  {
    name: "جوري الرحيلي",
    code: "S5772928",
    completed: 5,
    score: 25,
    avgAcc: 80.6,
    lateCount: 4,
    lateTopics: [],
    missingTopics: [],
    cert: false,
    topics: {
      "موضوع 1": 84,
      "موضوع 2": 66,
      "موضوع 3": 83,
      "موضوع 4": 82,
      "موضوع 5": 88,
    },
  },
  {
    name: "جوانا بنت الرحيلي الحربي",
    code: "S9732583",
    completed: 5,
    score: 25,
    avgAcc: 74.2,
    lateCount: 0,
    lateTopics: [],
    missingTopics: [],
    cert: false,
    topics: {
      "موضوع 1": 72,
      "موضوع 2": 69,
      "موضوع 3": 84,
      "موضوع 4": 70,
      "موضوع 5": 76,
    },
  },
  {
    name: "سما السهلي",
    code: "S5146352",
    completed: 5,
    score: 25,
    avgAcc: 68.4,
    lateCount: 0,
    lateTopics: [],
    missingTopics: [],
    cert: false,
    topics: {
      "موضوع 1": 53,
      "موضوع 2": 84,
      "موضوع 3": 87,
      "موضوع 4": 62,
      "موضوع 5": 56,
    },
  },
  {
    name: "فرح العمري",
    code: "S4356419",
    completed: 5,
    score: 25,
    avgAcc: 67,
    lateCount: 4,
    lateTopics: [],
    missingTopics: [],
    cert: false,
    topics: {
      "موضوع 1": 4,
      "موضوع 2": 76,
      "موضوع 3": 83,
      "موضوع 4": 87,
      "موضوع 5": 85,
    },
  },
  {
    name: "وتين الأحمدي",
    code: "S5301692",
    completed: 5,
    score: 25,
    avgAcc: 65.4,
    lateCount: 5,
    lateTopics: [],
    missingTopics: [],
    cert: false,
    topics: {
      "موضوع 1": 92,
      "موضوع 2": 0,
      "موضوع 3": 79,
      "موضوع 4": 86,
      "موضوع 5": 70,
    },
  },
  {
    name: "تولين الحربي",
    code: "S5446651",
    completed: 5,
    score: 25,
    avgAcc: 60.2,
    lateCount: 5,
    lateTopics: [],
    missingTopics: [],
    cert: false,
    topics: {
      "موضوع 1": 1,
      "موضوع 2": 67,
      "موضوع 3": 75,
      "موضوع 4": 80,
      "موضوع 5": 78,
    },
  },
  {
    name: "دانه السراني",
    code: "S5344936",
    completed: 5,
    score: 25,
    avgAcc: 59.2,
    lateCount: 5,
    lateTopics: [],
    missingTopics: [],
    cert: false,
    topics: {
      "موضوع 1": 26,
      "موضوع 2": 6,
      "موضوع 3": 89,
      "موضوع 4": 84,
      "موضوع 5": 91,
    },
  },
  {
    name: "صبا الجهني",
    code: "S5794771",
    completed: 5,
    score: 25,
    avgAcc: 56.6,
    lateCount: 0,
    lateTopics: [],
    missingTopics: [],
    cert: false,
    topics: {
      "موضوع 1": 1,
      "موضوع 2": 68,
      "موضوع 3": 70,
      "موضوع 4": 73,
      "موضوع 5": 71,
    },
  },
  {
    name: "ميرال الجابري",
    code: "S4209138",
    completed: 5,
    score: 25,
    avgAcc: 46.8,
    lateCount: 5,
    lateTopics: [],
    missingTopics: [],
    cert: false,
    topics: {
      "موضوع 1": 3,
      "موضوع 2": 60,
      "موضوع 3": 47,
      "موضوع 4": 74,
      "موضوع 5": 50,
    },
  },
  {
    name: "دانيه الحازمي",
    code: "S2948138",
    completed: 4,
    score: 20,
    avgAcc: 78.5,
    lateCount: 4,
    lateTopics: [],
    missingTopics: ["موضوع 1"],
    cert: false,
    topics: {
      "موضوع 2": 79,
      "موضوع 3": 77,
      "موضوع 4": 84,
      "موضوع 5": 74,
    },
  },
  {
    name: "جمانه الحاج احمد",
    code: "S5952334",
    completed: 4,
    score: 20,
    avgAcc: 67,
    lateCount: 0,
    lateTopics: [],
    missingTopics: ["موضوع 5"],
    cert: false,
    topics: {
      "موضوع 1": 36,
      "موضوع 2": 69,
      "موضوع 3": 84,
      "موضوع 4": 79,
    },
  },
  {
    name: "حور الحجيلي",
    code: "S5190798",
    completed: 4,
    score: 20,
    avgAcc: 56.2,
    lateCount: 0,
    lateTopics: [],
    missingTopics: ["موضوع 2"],
    cert: false,
    topics: {
      "موضوع 1": 8,
      "موضوع 3": 86,
      "موضوع 4": 79,
      "موضوع 5": 52,
    },
  },
  {
    name: "همس الحربي",
    code: "S2697592",
    completed: 4,
    score: 20,
    avgAcc: 45.8,
    lateCount: 1,
    lateTopics: [],
    missingTopics: ["موضوع 3"],
    cert: false,
    topics: {
      "موضوع 1": 2,
      "موضوع 2": 56,
      "موضوع 4": 69,
      "موضوع 5": 56,
    },
  },
  {
    name: "جوري الرفيعي",
    code: "S5638628",
    completed: 3,
    score: 15,
    avgAcc: 84,
    lateCount: 0,
    lateTopics: [],
    missingTopics: ["موضوع 3", "موضوع 5"],
    cert: false,
    topics: {
      "موضوع 1": 93,
      "موضوع 2": 75,
      "موضوع 4": 84,
    },
  },
  {
    name: "دانه الحريبي",
    code: "S5191884",
    completed: 2,
    score: 10,
    avgAcc: 82.5,
    lateCount: 0,
    lateTopics: [],
    missingTopics: ["موضوع 1", "موضوع 2", "موضوع 3"],
    cert: false,
    topics: {
      "موضوع 4": 86,
      "موضوع 5": 79,
    },
  },
  {
    name: "ميرال العمري",
    code: "S5860257",
    completed: 2,
    score: 10,
    avgAcc: 82.5,
    lateCount: 0,
    lateTopics: [],
    missingTopics: ["موضوع 2", "موضوع 3", "موضوع 4"],
    cert: false,
    topics: {
      "موضوع 1": 83,
      "موضوع 5": 82,
    },
  },
  {
    name: "s95210398",
    code: "S95210398",
    completed: 2,
    score: 10,
    avgAcc: 61,
    lateCount: 0,
    lateTopics: [],
    missingTopics: ["موضوع 3", "موضوع 4", "موضوع 5"],
    cert: false,
    topics: {
      "موضوع 1": 56,
      "موضوع 2": 66,
    },
  },
  {
    name: "فرح الرحيلي",
    code: "S2450781",
    completed: 2,
    score: 10,
    avgAcc: 40.5,
    lateCount: 2,
    lateTopics: [],
    missingTopics: ["موضوع 2", "موضوع 3", "موضوع 4"],
    cert: false,
    topics: {
      "موضوع 1": 4,
      "موضوع 5": 77,
    },
  },
  {
    name: "سلمى الرفاعي",
    code: "S5866173",
    completed: 1,
    score: 5,
    avgAcc: 98,
    lateCount: 0,
    lateTopics: [],
    missingTopics: ["موضوع 2", "موضوع 3", "موضوع 4", "موضوع 5"],
    cert: false,
    topics: {
      "موضوع 1": 98,
    },
  },
  {
    name: "ريتال البلوي",
    code: "S5096159",
    completed: 1,
    score: 5,
    avgAcc: 87,
    lateCount: 0,
    lateTopics: [],
    missingTopics: ["موضوع 1", "موضوع 2", "موضوع 3", "موضوع 4"],
    cert: false,
    topics: {
      "موضوع 5": 87,
    },
  },
  {
    name: "دانه الحربي",
    code: "S4844125",
    completed: 1,
    score: 5,
    avgAcc: 55,
    lateCount: 0,
    lateTopics: [],
    missingTopics: ["موضوع 2", "موضوع 3", "موضوع 4", "موضوع 5"],
    cert: false,
    topics: {
      "موضوع 1": 55,
    },
  },
];

export const INITIAL_2_4_STUDENTS: StudentRecord[] = [
  {
    name: "s96720323",
    code: "S96720323",
    completed: 5,
    score: 25,
    avgAcc: 78.4,
    lateCount: 0,
    lateTopics: [],
    missingTopics: [],
    cert: false,
    topics: {
      "موضوع 1": 49,
      "موضوع 2": 79,
      "موضوع 3": 83,
      "موضوع 4": 89,
      "موضوع 5": 92,
    },
  },
  {
    name: "حور البلادي",
    code: "S5262825",
    completed: 5,
    score: 25,
    avgAcc: 76.4,
    lateCount: 4,
    lateTopics: [],
    missingTopics: [],
    cert: false,
    topics: {
      "موضوع 1": 48,
      "موضوع 2": 73,
      "موضوع 3": 82,
      "موضوع 4": 88,
      "موضوع 5": 91,
    },
  },
  {
    name: "ندى اللهيبي",
    code: "S4845349",
    completed: 5,
    score: 25,
    avgAcc: 68.8,
    lateCount: 0,
    lateTopics: [],
    missingTopics: [],
    cert: false,
    topics: {
      "موضوع 1": 23,
      "موضوع 2": 79,
      "موضوع 3": 86,
      "موضوع 4": 86,
      "موضوع 5": 70,
    },
  },
  {
    name: "الين الحربي",
    code: "S5285444",
    completed: 5,
    score: 25,
    avgAcc: 66.6,
    lateCount: 1,
    lateTopics: [],
    missingTopics: [],
    cert: false,
    topics: {
      "موضوع 1": 20,
      "موضوع 2": 77,
      "موضوع 3": 81,
      "موضوع 4": 79,
      "موضوع 5": 76,
    },
  },
  {
    name: "لين العتيبي",
    code: "S4786845",
    completed: 5,
    score: 25,
    avgAcc: 54.2,
    lateCount: 3,
    lateTopics: [],
    missingTopics: [],
    cert: false,
    topics: {
      "موضوع 1": 99,
      "موضوع 2": 81,
      "موضوع 3": 0,
      "موضوع 4": 91,
      "موضوع 5": 0,
    },
  },
  {
    name: "s8547917",
    code: "S8547917",
    completed: 3,
    score: 15,
    avgAcc: 83,
    lateCount: 0,
    lateTopics: [],
    missingTopics: ["موضوع 3", "موضوع 5"],
    cert: false,
    topics: {
      "موضوع 1": 84,
      "موضوع 2": 81,
      "موضوع 4": 84,
    },
  },
  {
    name: "روز الحربي",
    code: "S5503325",
    completed: 2,
    score: 10,
    avgAcc: 54.5,
    lateCount: 1,
    lateTopics: [],
    missingTopics: ["موضوع 2", "موضوع 3", "موضوع 5"],
    cert: false,
    topics: {
      "موضوع 1": 26,
      "موضوع 4": 83,
    },
  },
  {
    name: "شادن الحربي",
    code: "S2523532",
    completed: 2,
    score: 10,
    avgAcc: 39.5,
    lateCount: 1,
    lateTopics: [],
    missingTopics: ["موضوع 1", "موضوع 3", "موضوع 4"],
    cert: false,
    topics: {
      "موضوع 2": 79,
      "موضوع 5": 0,
    },
  },
  {
    name: "وريف السهلي",
    code: "S3834788",
    completed: 2,
    score: 10,
    avgAcc: 0,
    lateCount: 2,
    lateTopics: [],
    missingTopics: ["موضوع 1", "موضوع 2", "موضوع 4"],
    cert: false,
    topics: {
      "موضوع 3": 0,
      "موضوع 5": 0,
    },
  },
  {
    name: "دانية الحازمي",
    code: "S2700167",
    completed: 1,
    score: 5,
    avgAcc: 84,
    lateCount: 0,
    lateTopics: [],
    missingTopics: ["موضوع 1", "موضوع 2", "موضوع 3", "موضوع 5"],
    cert: false,
    topics: {
      "موضوع 4": 84,
    },
  },
  {
    name: "s936874",
    code: "S936874",
    completed: 1,
    score: 5,
    avgAcc: 0,
    lateCount: 1,
    lateTopics: [],
    missingTopics: ["موضوع 1", "موضوع 3", "موضوع 4", "موضوع 5"],
    cert: false,
    topics: {
      "موضوع 2": 0,
    },
  },
  {
    name: "صفيه هريش",
    code: "S3354548",
    completed: 1,
    score: 5,
    avgAcc: 0,
    lateCount: 1,
    lateTopics: [],
    missingTopics: ["موضوع 1", "موضوع 3", "موضوع 4", "موضوع 5"],
    cert: false,
    topics: {
      "موضوع 2": 0,
    },
  },
];

export function buildInitialStore(): AllRecordsMap {
  return {
    "1448_sem1_p1_2-6": JSON.parse(
      JSON.stringify(INITIAL_2_6_STUDENTS)
    ) as StudentRecord[],
    "1448_sem1_p1_2-5": JSON.parse(
      JSON.stringify(INITIAL_2_5_STUDENTS)
    ) as StudentRecord[],
    "1448_sem1_p1_2-4": JSON.parse(
      JSON.stringify(INITIAL_2_4_STUDENTS)
    ) as StudentRecord[],
  };
}

const PERIOD_1_TOP_2_4_NAMES: string[] = [
  "العنود سلطان طلال البلوي",
  "ألين حمد هليل الحربي",
  "الين طارق مطيع الحربي",
  "تالين طلال محمد المغذوي",
  "تولين كمال مسفر الأحمدي",
  "جنا بدر صالح الصائغ",
  "جوانا احمد بن خضر البكري",
  "جوانا بنت محمد بن فرج الرحيلي",
  "حنين مسعد سالم الجهني",
  "حور سلمان بن معتق البلادي",
  "دانية حسام بن محمد علي الحازمي",
  "دانيه عوض عايد الرحيلي",
  "رغد باسم سلمي الحازمي",
  "رفيف حامد بن سند الحربي",
  "روز عبيد الله بن غويلي الجابري",
  "روز فهد بن سالم المخلفي",
  "روز وائل عيد الحربي",
  "ريتاج حسام غازي الحربي",
  "سمية محمد ابن عقيل الغامدي",
  "شادن نايف بن عطا الله الحربي",
  "صبا ناصر بن اسماعيل مدني",
  "غدي ناير بن دهيس الجهني",
  "غنى احمد سليم الحجوري",
  "المار فارس رزيق الجابري",
  "لمى عاصم بن عبد الكريم العوفي",
  "لين عوض ناصر العتيبي",
  "ميار معوض عيد العمري",
  "ميرا عيد احمد الجهني",
  "ندى عبد الرحمن عياد اللهيبي",
  "وريف عمر سويعد السهلي",
  "وسن بنت عبد العزيز بن عايد المخلفي الحربي",
];

const PERIOD_1_TOP_2_5_NAMES: string[] = [
  "اسماء فيصل عوده العطوي",
  "الاء ناصر عايض السهلي",
  "أماني مساعد بن سعيد الجابري",
  "اميره نشمي عيد الصاعدي",
  "تولين احمد مفلح الحربي",
  "جمانه عبد الله عبد الودود الحاج احمد",
  "جوري خالد غالب الرفيعي",
  "جوري سلطان منور الرحيلي",
  "حور محمد فهد الحجيلي",
  "دانه فواز طايل الحريبي",
  "دانه محمد مقبول السراني",
  "دانيه عصام بن سليمان الحازمي",
  "ربى مخلد ضيف الله الجابري",
  "رتيل احمد علي نحاس",
  "رهف ثامر بن سعود السهلي",
  "ريتال طارق بن عبد الرزاق البلوي",
  "ريماس ايات المحروق",
  "سلمى محمد احمد الرفاعي",
  "سما محمد بن مطر السهلي",
  "فرح عبد القادر بن محمد العمري",
  "فرح فهد بن سعد الرحيلي",
  "لجين محمد صالح بن سفر العلوي",
  "ليان بنت عمر بن اسماعيل المحلفي الشهري",
  "ميرال راكان بشير الجابري",
  "نادين هاني مساعد الحربي",
  "همس عدنان بن سليمان الحربي",
  "وتين عماد بن ابراهيم الأحمدي",
  "يارا حمزه محمد عثمان علي",
];

const PERIOD_1_TOP_2_6_NAMES: string[] = [
  "الين بنت سلطان بن سعد النجدي",
  "ألين يوسف بن فهد العمري",
  "إيلاف محمد بن بنيه الحازمي",
  "تالا ابراهيم بن احمد الرحيلي",
  "تالا سالم بن سعد العوفي",
  "جوري منصور هليل الحربي",
  "ديما سلطان صياف الحربي",
  "راما نايف عويض الرحيلي",
  "رتيل عبد المحسن عواد العوفي",
  "رفيدة عبد الرحمن مهدي بلوافي",
  "رفيف جمال بن شالح الفريدي",
  "رنيم فارس صويدر الصاعدي",
  "روانا محمد حبيب الصاعدي",
  "ريتال فهد حجيج العوفي",
  "ريلاف بندر محيسن الحسيني",
  "سارا عمر بن حميد الهلالي",
  "سدين ناصر علي الشريف",
  "سرى احمد بن سليم الحجيلي",
  "غنى عبد الله صالح الحربي",
  "لمار عبد الحكيم بن مشيعل العمري",
  "ليلاس رائد بن ابراهيم بن فايز الحجيلي",
  "لينا مهند عبد العزيز بابصيل",
  "مريم عمار مرعي الرفاعي",
  "ميان وليد بن فواز الرحيلي",
  "وتين بنت يوسف بن سند الصبحي الحربي",
  "وتين علي احمد خال حمدي",
  "وسن يحي حسين سحاري",
  "يمنى محمود بن محمد الجهني",
];

function buildExamAchievers(
  names: string[],
  classTag: string
): AchieverRecord[] {
  return names.map((name, idx) => ({
    id: `ach_exam_p1_${classTag}_${idx + 1}`,
    name,
    code: `E1448-${classTag}-${String(idx + 1).padStart(2, "0")}`,
    track: "التفوق الدراسي - اختبار الفترة الأولى (لغتي الخالدة)",
    scoreLabel: "20 / 20",
    percentage: 100,
  }));
}

export const INITIAL_2_4_ACHIEVERS: AchieverRecord[] = [
  ...INITIAL_2_4_STUDENTS.filter((s) => s.cert).map((s) => ({
    id: `ach_braah_${s.code}`,
    name: s.name,
    code: s.code,
    track: s.earlyCompleter
      ? "من أوائل المنجزات لمشاريع براعة ومسرّعات التعلم"
      : "التفوق في مسرّعات القراءة ومشاريع براعة",
    scoreLabel: `${s.score} / 25`,
    percentage: s.avgAcc,
  })),
  ...buildExamAchievers(PERIOD_1_TOP_2_4_NAMES, "24"),
];

export const INITIAL_2_5_ACHIEVERS: AchieverRecord[] = [
  ...INITIAL_2_5_STUDENTS.filter((s) => s.cert).map((s) => ({
    id: `ach_braah_${s.code}`,
    name: s.name,
    code: s.code,
    track: s.earlyCompleter
      ? "من أوائل المنجزات لمشاريع براعة ومسرّعات التعلم"
      : "التفوق في مسرّعات القراءة ومشاريع براعة",
    scoreLabel: `${s.score} / 25`,
    percentage: s.avgAcc,
  })),
  ...buildExamAchievers(PERIOD_1_TOP_2_5_NAMES, "25"),
];

export const INITIAL_2_6_ACHIEVERS: AchieverRecord[] = [
  ...INITIAL_2_6_STUDENTS.filter((s) => s.cert).map((s) => ({
    id: `ach_braah_${s.code}`,
    name: s.name,
    code: s.code,
    track: s.earlyCompleter
      ? "من أوائل المنجزات لمشاريع براعة ومسرّعات التعلم"
      : "التفوق في مسرّعات القراءة ومشاريع براعة",
    scoreLabel: `${s.score} / 25`,
    percentage: s.avgAcc,
  })),
  ...buildExamAchievers(PERIOD_1_TOP_2_6_NAMES, "26"),
];

export function buildInitialAchieversStore(): AllAchieversMap {
  return {
    "1448_sem1_p1_2-4": JSON.parse(
      JSON.stringify(INITIAL_2_4_ACHIEVERS)
    ) as AchieverRecord[],
    "1448_sem1_p1_2-5": JSON.parse(
      JSON.stringify(INITIAL_2_5_ACHIEVERS)
    ) as AchieverRecord[],
    "1448_sem1_p1_2-6": JSON.parse(
      JSON.stringify(INITIAL_2_6_ACHIEVERS)
    ) as AchieverRecord[],
  };
}
