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
