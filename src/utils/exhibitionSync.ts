import {
  isExactStudentMatch,
  normalizeArabicText,
  SMART_EXHIBITION_URL,
} from "../data/initialStudents";
import type {
  AllRecordsMap,
  ClassKey,
  ExhibitionCategory,
  ExhibitionWork,
  YearKey,
} from "../types/portal";

const MAIN_GALLERY_API_BASE = "https://fgsqfboclvmopyaeorvv.supabase.co";
const MAIN_GALLERY_ANON_KEY =
  "sb_publishable_jZs88rWo8zWf236ej9XoFA_UdeNZJpf";

interface RemoteAcademicYear {
  id: string;
  year_hijri: string;
  is_active?: boolean;
}

interface RemotePavilion {
  id: string;
  name: string;
  slug: string;
  description?: string;
}

interface RemoteSubmission {
  id: string;
  year_id?: string | null;
  pavilion_id?: string | null;
  student_name: string;
  grade?: string | null;
  class_room?: string | null;
  title: string;
  work_type?: string | null;
  description?: string | null;
  ai_tool?: string | null;
  learning_outcome?: string | null;
  file_url?: string | null;
  external_url?: string | null;
  status: string;
  likes_count?: number | null;
  created_at?: string | null;
}

const signedMediaCache = new Map<string, string>();

function toWesternDigits(value: string): string {
  return value.replace(/[٠-٩]/g, (d) =>
    String("٠١٢٣٤٥٦٧٨٩".indexOf(d))
  );
}

export function resolveClassKeyFromRoom(
  classRoom?: string | null
): ClassKey | undefined {
  if (!classRoom) return undefined;
  const cleaned = toWesternDigits(classRoom)
    .replace(/هـ|ه/g, "5")
    .replace(/[\\:]/g, "/")
    .trim();

  if (
    /(?:^|[^\d])(?:2[\s/\-_]*6|6[\s/\-_]*2)(?:[^\d]|$)/.test(cleaned) ||
    cleaned === "6"
  ) {
    return "2-6";
  }
  if (
    /(?:^|[^\d])(?:2[\s/\-_]*5|5[\s/\-_]*2)(?:[^\d]|$)/.test(cleaned) ||
    cleaned === "5" ||
    /ثاني\s*\/?\s*5/.test(cleaned)
  ) {
    return "2-5";
  }
  if (
    /(?:^|[^\d])(?:2[\s/\-_]*4|4[\s/\-_]*2)(?:[^\d]|$)/.test(cleaned) ||
    cleaned === "4"
  ) {
    return "2-4";
  }
  return undefined;
}

function resolveYearKeyFromHijri(yearHijri?: string | null): YearKey {
  if (!yearHijri) return "1448";
  const digits = toWesternDigits(yearHijri);
  if (digits.includes("1450")) return "1450";
  if (digits.includes("1449")) return "1449";
  return "1448";
}

function mapPavilionToCategory(
  pavilion?: RemotePavilion
): ExhibitionCategory {
  if (!pavilion) return "المبادرات والبرمجيات اللغوية";
  const slug = (pavilion.slug || "").toLowerCase();
  const name = pavilion.name || "";

  if (
    slug === "stories" ||
    slug === "literary" ||
    name.includes("القصص") ||
    name.includes("الأدبي")
  ) {
    return "القصص التفاعلية الرقمية";
  }
  if (slug === "presentations" || name.includes("العروض")) {
    return "المجلات والصحف الإلكترونية";
  }
  if (
    slug === "ai-designs" ||
    slug === "ai-images" ||
    slug === "paper-projects" ||
    name.includes("التصاميم") ||
    name.includes("الصور") ||
    name.includes("الورقية")
  ) {
    return "الخط العربي والتصميم الرقمي";
  }
  if (
    slug === "videos" ||
    slug === "recitation" ||
    name.includes("الفيديوهات") ||
    name.includes("الإلقاء")
  ) {
    return "البودكاست والإلقاء الصوتي";
  }
  return "المبادرات والبرمجيات اللغوية";
}

function findMatchedStudentCode(
  studentName: string,
  classKey: ClassKey | undefined,
  allRecords: AllRecordsMap
): string | null {
  const cleanedName = studentName.trim();
  if (!cleanedName) return null;

  const candidateLists = Object.entries(allRecords)
    .filter(([k]) => !classKey || k.endsWith(`_${classKey}`))
    .flatMap(([, list]) => list);

  const exact = candidateLists.find((st) =>
    isExactStudentMatch(st.name, st.code, cleanedName)
  );
  if (exact) return exact.code;

  const normGalleryTokens = normalizeArabicText(cleanedName)
    .split(/\s+/)
    .filter((t) => t.length > 1 && t !== "بن" && t !== "بنت");
  if (normGalleryTokens.length < 2) return null;

  const first = normGalleryTokens[0].replace(/^ال/, "");
  const last = normGalleryTokens[normGalleryTokens.length - 1].replace(/^ال/, "");

  const tokenMatch = candidateLists.find((st) => {
    const tokens = normalizeArabicText(st.name)
      .split(/\s+/)
      .filter((t) => t.length > 1 && t !== "بن" && t !== "بنت");
    if (tokens.length < 2) return false;
    const sFirst = tokens[0].replace(/^ال/, "");
    const sLast = tokens[tokens.length - 1].replace(/^ال/, "");
    return sFirst === first && sLast === last;
  });

  return tokenMatch?.code ?? null;
}

async function fetchJson<T>(url: string, apiKey: string): Promise<T> {
  const response = await fetch(url, {
    headers: {
      apikey: apiKey,
      Authorization: `Bearer ${apiKey}`,
    },
  });
  if (!response.ok) {
    throw new Error(`HTTP_${response.status}`);
  }
  return (await response.json()) as T;
}

export interface ExhibitionSyncResult {
  works: ExhibitionWork[];
  pavilionsCount: number;
  syncedAt: string;
}

export async function fetchSyncedExhibitionWorks(params: {
  exhibitionUrl: string;
  allRecords: AllRecordsMap;
  cheersMap: Record<string, number>;
}): Promise<ExhibitionSyncResult> {
  const { exhibitionUrl, allRecords, cheersMap } = params;
  const targetUrl =
    exhibitionUrl && /^https?:\/\//i.test(exhibitionUrl)
      ? exhibitionUrl.replace(/\/+$/, "")
      : SMART_EXHIBITION_URL;

  const [years, pavilions, submissions] = await Promise.all([
    fetchJson<RemoteAcademicYear[]>(
      `${MAIN_GALLERY_API_BASE}/rest/v1/academic_years?select=id,year_hijri,is_active`,
      MAIN_GALLERY_ANON_KEY
    ).catch(() => [] as RemoteAcademicYear[]),
    fetchJson<RemotePavilion[]>(
      `${MAIN_GALLERY_API_BASE}/rest/v1/pavilions?select=id,name,slug,description&order=sort_order.asc`,
      MAIN_GALLERY_ANON_KEY
    ).catch(() => [] as RemotePavilion[]),
    fetchJson<RemoteSubmission[]>(
      `${MAIN_GALLERY_API_BASE}/rest/v1/submissions?select=id,year_id,pavilion_id,student_name,grade,class_room,title,work_type,description,ai_tool,learning_outcome,file_url,external_url,status,likes_count,created_at&status=in.(approved,featured)&order=created_at.desc&limit=500`,
      MAIN_GALLERY_ANON_KEY
    ),
  ]);

  const yearLookup = new Map<string, YearKey>();
  for (const y of years) {
    yearLookup.set(y.id, resolveYearKeyFromHijri(y.year_hijri));
  }

  const pavilionLookup = new Map<string, RemotePavilion>();
  for (const p of pavilions) {
    pavilionLookup.set(p.id, p);
  }

  const works: ExhibitionWork[] = submissions.map((sub) => {
    const pavilion = sub.pavilion_id
      ? pavilionLookup.get(sub.pavilion_id)
      : undefined;
    const classKey = resolveClassKeyFromRoom(sub.class_room);
    const yearKey = (sub.year_id && yearLookup.get(sub.year_id)) || "1448";
    const cleanName = sub.student_name.trim().replace(/\s+/g, " ");
    const matchedCode = findMatchedStudentCode(cleanName, classKey, allRecords);
    const externalUrl =
      sub.external_url && /^https?:\/\//i.test(sub.external_url.trim())
        ? sub.external_url.trim()
        : undefined;

    const descParts = [
      sub.description?.trim(),
      sub.learning_outcome?.trim()
        ? `نواتج التعلم: ${sub.learning_outcome.trim()}`
        : "",
      sub.ai_tool?.trim() ? `الأداة: ${sub.ai_tool.trim()}` : "",
    ].filter(Boolean);

    const remoteLikes = typeof sub.likes_count === "number" ? sub.likes_count : 0;
    const localExtraCheers = cheersMap[sub.id] ?? 0;

    return {
      id: sub.id,
      studentName: cleanName,
      code: matchedCode || `EXH-${sub.id.slice(0, 6).toUpperCase()}`,
      projectTitle: sub.title.trim() || "عمل إبداعي رقمي",
      category: mapPavilionToCategory(pavilion),
      pavilionName: pavilion?.name,
      description:
        descParts.join(" · ") ||
        "إبداع رقمي معتمد في المعرض الافتراضي الذكي لمادة لغتي الخالدة.",
      projectUrl: externalUrl || targetUrl,
      filePath: sub.file_url || undefined,
      cheers: remoteLikes + localExtraCheers,
      source: "synced",
      aiTool: sub.ai_tool?.trim() || undefined,
      learningOutcome: sub.learning_outcome?.trim() || undefined,
      classRoomLabel: sub.class_room?.trim() || undefined,
      classKey,
      yearKey,
      status: sub.status === "featured" ? "featured" : "approved",
      createdAt: sub.created_at || undefined,
    };
  });

  return {
    works,
    pavilionsCount: pavilions.length,
    syncedAt: new Date().toISOString(),
  };
}

export async function resolveExhibitionMediaUrl(
  filePath?: string
): Promise<string | null> {
  if (!filePath) return null;
  if (/^https?:\/\//i.test(filePath)) return filePath;
  const cached = signedMediaCache.get(filePath);
  if (cached) return cached;

  try {
    const encodedPath = filePath
      .split("/")
      .map((seg) => encodeURIComponent(seg))
      .join("/");
    const res = await fetch(
      `${MAIN_GALLERY_API_BASE}/storage/v1/object/sign/submissions/${encodedPath}`,
      {
        method: "POST",
        headers: {
          apikey: MAIN_GALLERY_ANON_KEY,
          Authorization: `Bearer ${MAIN_GALLERY_ANON_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ expiresIn: 3600 }),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { signedURL?: string };
    if (!data.signedURL) return null;
    const fullUrl = data.signedURL.startsWith("http")
      ? data.signedURL
      : `${MAIN_GALLERY_API_BASE}/storage/v1${data.signedURL}`;
    signedMediaCache.set(filePath, fullUrl);
    return fullUrl;
  } catch {
    return null;
  }
}
