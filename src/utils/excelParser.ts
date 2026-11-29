import {
  CLASS_NAMES,
  isCertificateEligible,
  normalizeArabicText,
  sortStudents,
  TOPICS_LIST,
} from "../data/initialStudents";
import type {
  ClassKey,
  PeriodKey,
  SemesterKey,
  StudentRecord,
  YearKey,
} from "../types/portal";

interface RawStudentBuilder {
  name: string;
  code: string;
  topics: Record<string, number>;
  accList: number[];
  explicitCompleted?: number;
  explicitAvgAcc?: number;
  explicitLateCount?: number;
  lateCount: number;
  lateTopics: string[];
  missingTopics: string[];
}

function toWesternDigits(value: string): string {
  return value
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/٫/g, ".")
    .replace(/٪/g, "%");
}

function parseFlexibleNumber(val: unknown): number | null {
  if (typeof val === "number") {
    return Number.isFinite(val) ? val : null;
  }
  if (typeof val !== "string") return null;
  const cleaned = toWesternDigits(val)
    .replace(/[%،,]/g, "")
    .trim();
  if (!cleaned) return null;
  const match = cleaned.match(/-?\d+(\.\d+)?/);
  if (!match) return null;
  const num = parseFloat(match[0]);
  return Number.isFinite(num) ? num : null;
}

function parseAccuracyValue(val: unknown): number {
  const num = parseFlexibleNumber(val);
  if (num === null || num < 0) return 0;
  if (num > 0 && num <= 1) {
    return Math.round(num * 100);
  }
  return Math.min(100, Math.round(num));
}

function normalizeHeader(h: unknown): string {
  return normalizeArabicText(toWesternDigits(String(h ?? "")))
    .replace(/[_/\\|()[\]:.-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractStudentCode(raw: unknown): string | null {
  const str = toWesternDigits(String(raw ?? "")).trim();
  if (!str) return null;
  const sMatch = str.match(/S\d{4,}/i);
  if (sMatch) return sMatch[0].toUpperCase();
  const digitsMatch = str.match(/\d{4,}/);
  if (digitsMatch) return `S${digitsMatch[0]}`;
  if (/^[a-z0-9_-]{3,}$/i.test(str)) return str.toUpperCase();
  return null;
}

interface ColumnMap {
  nameIdx: number;
  firstNameIdx: number;
  lastNameIdx: number;
  codeIdx: number;
  topicIdx: number;
  accIdx: number;
  completedIdx: number;
  scoreIdx: number;
  lateIdx: number;
  statusIdx: number;
}

function detectColumns(headerRow: unknown[]): ColumnMap {
  const cols: ColumnMap = {
    nameIdx: -1,
    firstNameIdx: -1,
    lastNameIdx: -1,
    codeIdx: -1,
    topicIdx: -1,
    accIdx: -1,
    completedIdx: -1,
    scoreIdx: -1,
    lateIdx: -1,
    statusIdx: -1,
  };

  headerRow.forEach((cell, idx) => {
    const h = normalizeHeader(cell);
    if (!h) return;

    if (
      cols.firstNameIdx === -1 &&
      (h === "first name" || h === "firstname" || h === "الاسم الاول")
    ) {
      cols.firstNameIdx = idx;
      return;
    }
    if (
      cols.lastNameIdx === -1 &&
      (h === "last name" || h === "lastname" || h === "اسم العايله" || h === "اللقب")
    ) {
      cols.lastNameIdx = idx;
      return;
    }

    if (
      cols.nameIdx === -1 &&
      (h === "student" ||
        h === "student name" ||
        h === "full name" ||
        h === "display name" ||
        h === "learner" ||
        h === "name" ||
        h.includes("اسم الطالب") ||
        h.includes("الاسم الكامل") ||
        h === "الاسم" ||
        h === "الطالبه" ||
        h === "الطالب" ||
        h.includes("student name") ||
        h.includes("full name"))
    ) {
      cols.nameIdx = idx;
      return;
    }

    if (
      cols.codeIdx === -1 &&
      (h === "code" ||
        h === "id" ||
        h === "student id" ||
        h === "email" ||
        h === "email address" ||
        h === "mail" ||
        h === "upn" ||
        h === "username" ||
        h === "account" ||
        h.includes("رقم الحساب") ||
        h.includes("الرمز") ||
        h.includes("الحساب") ||
        h.includes("البريد") ||
        h.includes("السجل") ||
        h.includes("المعرف"))
    ) {
      cols.codeIdx = idx;
      return;
    }

    if (
      cols.topicIdx === -1 &&
      (h === "assignment" ||
        h === "reading passage" ||
        h === "passage" ||
        h === "title" ||
        h === "topic" ||
        h === "task" ||
        h.includes("الموضوع") ||
        h.includes("الواجب") ||
        h.includes("العنوان") ||
        h.includes("النص"))
    ) {
      cols.topicIdx = idx;
      return;
    }

    if (
      cols.completedIdx === -1 &&
      (h === "completed" ||
        h === "completed assignments" ||
        h === "submissions" ||
        h === "turned in" ||
        h.includes("المنجز") ||
        h.includes("الموضوعات المنجزه") ||
        h.includes("عدد الموضوعات") ||
        h.includes("عدد الواجبات") ||
        h.includes("الانجاز"))
    ) {
      cols.completedIdx = idx;
      return;
    }

    if (
      cols.accIdx === -1 &&
      (h.includes("accuracy") ||
        h.includes("correct") ||
        h.includes("percentage") ||
        h.includes("percent") ||
        h.includes("الدقه") ||
        h.includes("الاتقان") ||
        h.includes("النسبه"))
    ) {
      cols.accIdx = idx;
      return;
    }

    if (
      cols.scoreIdx === -1 &&
      (h === "score" ||
        h === "points" ||
        h === "grade" ||
        h.includes("الدرجه") ||
        h.includes("المجموع"))
    ) {
      cols.scoreIdx = idx;
      return;
    }

    if (
      cols.lateIdx === -1 &&
      (h === "late" ||
        h === "is late" ||
        h === "turned in late" ||
        h === "late submissions" ||
        h.includes("التاخير") ||
        h.includes("متاخر"))
    ) {
      cols.lateIdx = idx;
      return;
    }

    if (
      cols.statusIdx === -1 &&
      (h === "status" ||
        h === "state" ||
        h === "الحاله" ||
        h.includes("حاله التسليم"))
    ) {
      cols.statusIdx = idx;
    }
  });

  return cols;
}

function sheetToDetectedTable(
  XLSX: typeof import("xlsx"),
  sheet: import("xlsx").WorkSheet
): { cols: ColumnMap; rows: unknown[][] } {
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: "",
    raw: true,
  });

  if (!matrix || matrix.length === 0) {
    return {
      cols: detectColumns([]),
      rows: [],
    };
  }

  let bestHeaderIdx = 0;
  let bestCols = detectColumns(matrix[0] ?? []);
  let bestScore = -1;

  const limit = Math.min(20, matrix.length);
  for (let r = 0; r < limit; r++) {
    const row = matrix[r];
    if (!Array.isArray(row)) continue;
    const candidate = detectColumns(row);
    let score = 0;
    if (candidate.nameIdx !== -1) score += 4;
    if (candidate.firstNameIdx !== -1) score += 3;
    if (candidate.accIdx !== -1) score += 2;
    if (candidate.topicIdx !== -1) score += 2;
    if (candidate.codeIdx !== -1) score += 2;
    if (candidate.completedIdx !== -1) score += 2;
    if (candidate.lateIdx !== -1 || candidate.statusIdx !== -1) score += 1;

    if (score > bestScore) {
      bestScore = score;
      bestHeaderIdx = r;
      bestCols = candidate;
    }
  }

  return {
    cols: bestCols,
    rows: matrix.slice(bestHeaderIdx + 1),
  };
}

function getRowName(row: unknown[], cols: ColumnMap): string {
  if (cols.nameIdx !== -1) {
    const val = String(row[cols.nameIdx] ?? "").trim();
    if (val) return val;
  }
  if (cols.firstNameIdx !== -1 || cols.lastNameIdx !== -1) {
    const first =
      cols.firstNameIdx !== -1 ? String(row[cols.firstNameIdx] ?? "").trim() : "";
    const last =
      cols.lastNameIdx !== -1 ? String(row[cols.lastNameIdx] ?? "").trim() : "";
    const combined = `${first} ${last}`.trim();
    if (combined) return combined;
  }
  return "";
}

function parseLateInfo(
  row: unknown[],
  cols: ColumnMap
): { count: number; isLateFlag: boolean } {
  const rawLate =
    cols.lateIdx !== -1 ? row[cols.lateIdx] : cols.statusIdx !== -1 ? row[cols.statusIdx] : "";

  const num = parseFlexibleNumber(rawLate);
  if (num !== null && cols.lateIdx !== -1) {
    const clamped = Math.min(5, Math.max(0, Math.round(num)));
    return { count: clamped, isLateFlag: clamped > 0 };
  }

  const str = normalizeArabicText(toWesternDigits(String(rawLate ?? ""))).trim();
  const statusStr =
    cols.statusIdx !== -1
      ? normalizeArabicText(toWesternDigits(String(row[cols.statusIdx] ?? ""))).trim()
      : "";

  const combined = `${str} ${statusStr}`.trim();

  const explicitNotLate =
    !combined ||
    combined === "0" ||
    combined === "-" ||
    combined === "no" ||
    combined === "false" ||
    combined === "لا" ||
    combined.includes("not late") ||
    combined.includes("no late") ||
    combined.includes("on time") ||
    combined.includes("in time") ||
    combined.includes("غير متاخر") ||
    combined.includes("ليس متاخر") ||
    combined.includes("بدون تاخير") ||
    combined.includes("لا يوجد تاخير") ||
    combined.includes("في الوقت") ||
    combined.includes("ملتزم");

  if (explicitNotLate) {
    return { count: 0, isLateFlag: false };
  }

  const isLate =
    combined === "v" ||
    combined === "true" ||
    combined === "yes" ||
    combined === "نعم" ||
    combined.includes("late") ||
    combined.includes("متاخر") ||
    combined.includes("تاخير");

  return { count: isLate ? 1 : 0, isLateFlag: isLate };
}

export async function parseTeamsInsightsWorkbook(
  buffer: ArrayBuffer
): Promise<StudentRecord[]> {
  const XLSX = await import("xlsx");
  const workbook = XLSX.read(buffer, { type: "array", codepage: 65001 });

  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new Error("EMPTY_WORKBOOK");
  }

  const parsedSheets = workbook.SheetNames.map((name) => ({
    name,
    ...sheetToDetectedTable(XLSX, workbook.Sheets[name]),
  }));

  const rpSheet =
    parsedSheets.find(
      (s) =>
        s.name.toLowerCase().includes("reading") &&
        (s.cols.nameIdx !== -1 || s.cols.firstNameIdx !== -1)
    ) ||
    parsedSheets.find(
      (s) =>
        (s.cols.nameIdx !== -1 || s.cols.firstNameIdx !== -1) &&
        (s.cols.accIdx !== -1 || s.cols.completedIdx !== -1 || s.cols.scoreIdx !== -1)
    ) ||
    parsedSheets.find(
      (s) =>
        (s.cols.nameIdx !== -1 || s.cols.firstNameIdx !== -1) &&
        s.rows.length > 0
    );

  if (!rpSheet || rpSheet.rows.length === 0) {
    throw new Error("NO_VALID_HEADER_OR_ROWS");
  }

  const assignSheet = parsedSheets.find(
    (s) =>
      s.name !== rpSheet.name &&
      (s.name.toLowerCase().includes("assign") ||
        s.cols.lateIdx !== -1 ||
        s.cols.statusIdx !== -1) &&
      (s.cols.nameIdx !== -1 || s.cols.firstNameIdx !== -1 || s.cols.codeIdx !== -1)
  );

  const studentMap: Record<string, RawStudentBuilder> = {};
  const codeToKey: Record<string, string> = {};
  const seenTopics = new Set<string>();

  const cols = rpSheet.cols;
  const isSummaryLayout =
    cols.topicIdx === -1 && (cols.completedIdx !== -1 || cols.scoreIdx !== -1);

  rpSheet.rows.forEach((row, idx) => {
    if (!Array.isArray(row)) return;
    const rawName = getRowName(row, cols);
    if (!rawName) return;

    const normKey = normalizeArabicText(rawName);
    const extractedCode =
      cols.codeIdx !== -1 ? extractStudentCode(row[cols.codeIdx]) : null;

    if (!studentMap[normKey]) {
      const code =
        extractedCode ||
        `S${Math.floor(1000000 + ((idx * 7919 + normKey.length * 131) % 8999999))}`;
      studentMap[normKey] = {
        name: rawName,
        code,
        topics: {},
        accList: [],
        lateCount: 0,
        lateTopics: [],
        missingTopics: [],
      };
    } else if (extractedCode) {
      studentMap[normKey].code = extractedCode;
    }

    if (extractedCode) {
      codeToKey[extractedCode.toUpperCase()] = normKey;
    }

    const st = studentMap[normKey];

    if (isSummaryLayout) {
      const compVal =
        cols.completedIdx !== -1
          ? parseFlexibleNumber(row[cols.completedIdx])
          : null;
      if (compVal !== null) {
        st.explicitCompleted = Math.min(5, Math.max(0, Math.round(compVal)));
      } else if (cols.scoreIdx !== -1) {
        const sc = parseFlexibleNumber(row[cols.scoreIdx]);
        if (sc !== null) {
          st.explicitCompleted = Math.min(5, Math.max(0, Math.round(sc / 5)));
        }
      }

      if (cols.accIdx !== -1) {
        const accVal = parseFlexibleNumber(row[cols.accIdx]);
        if (accVal !== null) {
          const normalizedAcc =
            accVal > 0 && accVal <= 1 ? accVal * 100 : accVal;
          st.explicitAvgAcc = Number(
            Math.min(100, Math.max(0, normalizedAcc)).toFixed(1)
          );
        }
      }

      const lateInfo = parseLateInfo(row, cols);
      if (cols.lateIdx !== -1 || cols.statusIdx !== -1) {
        st.explicitLateCount = lateInfo.count;
        st.lateCount = lateInfo.count;
      }
      return;
    }

    const acc = cols.accIdx !== -1 ? parseAccuracyValue(row[cols.accIdx]) : 0;
    const topicName =
      cols.topicIdx !== -1 && String(row[cols.topicIdx] ?? "").trim()
        ? String(row[cols.topicIdx]).trim()
        : `موضوع ${Object.keys(st.topics).length + 1}`;

    seenTopics.add(topicName);
    st.topics[topicName] = acc;
    if (acc > 0) {
      st.accList.push(acc);
    }

    if (cols.lateIdx !== -1 || cols.statusIdx !== -1) {
      const lateInfo = parseLateInfo(row, cols);
      if (lateInfo.isLateFlag) {
        st.lateCount += lateInfo.count;
        if (!st.lateTopics.includes(topicName)) {
          st.lateTopics.push(topicName);
        }
      }
    }
  });

  if (assignSheet) {
    const aCols = assignSheet.cols;
    assignSheet.rows.forEach((row) => {
      if (!Array.isArray(row)) return;
      const aName = getRowName(row, aCols);
      const aCode =
        aCols.codeIdx !== -1 ? extractStudentCode(row[aCols.codeIdx]) : null;

      const targetKey =
        (aName && studentMap[normalizeArabicText(aName)]
          ? normalizeArabicText(aName)
          : undefined) ||
        (aCode ? codeToKey[aCode.toUpperCase()] : undefined);

      if (!targetKey || !studentMap[targetKey]) return;

      const st = studentMap[targetKey];
      if (aCode) {
        st.code = aCode;
      }

      const lateInfo = parseLateInfo(row, aCols);
      if (lateInfo.isLateFlag) {
        st.lateCount += lateInfo.count;
        const tName =
          aCols.topicIdx !== -1 ? String(row[aCols.topicIdx] ?? "").trim() : "";
        if (tName && !st.lateTopics.includes(tName)) {
          st.lateTopics.push(tName);
        }
      }
    });
  }

  const referenceTopics =
    seenTopics.size > 0 ? Array.from(seenTopics) : [...TOPICS_LIST];

  const builders = Object.values(studentMap);
  if (builders.length === 0) {
    throw new Error("NO_STUDENTS_PARSED");
  }

  const parsed: StudentRecord[] = builders.map((st) => {
    const completed =
      st.explicitCompleted !== undefined
        ? st.explicitCompleted
        : Math.min(5, st.accList.length);
    const score = completed * 5;
    const avgAcc =
      st.explicitAvgAcc !== undefined
        ? st.explicitAvgAcc
        : st.accList.length > 0
        ? Number(
            (st.accList.reduce((a, b) => a + b, 0) / st.accList.length).toFixed(1)
          )
        : 0.0;

    const lateCount =
      st.explicitLateCount !== undefined
        ? st.explicitLateCount
        : Math.min(5, st.lateCount);

    const missingTopics = isSummaryLayout
      ? []
      : referenceTopics.filter((topic) => !st.topics[topic] || st.topics[topic] === 0);

    const cert = isCertificateEligible(completed, avgAcc, lateCount);

    return {
      name: st.name,
      code: st.code,
      completed,
      score,
      avgAcc,
      lateCount,
      lateTopics: st.lateTopics,
      missingTopics,
      cert,
      topics: st.topics,
    };
  });

  return sortStudents(parsed);
}

export function parsePastedStudentRows(
  rawText: string,
  classKey: ClassKey
): StudentRecord[] {
  const lines = toWesternDigits(rawText)
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const parsed: StudentRecord[] = lines.map((line, idx) => {
    const parts = line.split(/\t|,|\|/).map((p) => p.trim());
    const name = parts[0] || `طالبة ${idx + 1}`;
    const rawCode = parts[1] || "";
    const code = rawCode.toUpperCase().startsWith("S")
      ? rawCode.toUpperCase()
      : `S${classKey.replace("-", "")}${1000 + idx}`;
    const completed = Math.min(
      5,
      Math.max(0, parseInt(parts[2] ?? "0", 10) || 0)
    );
    const avgAcc = Number(
      (parseFlexibleNumber(parts[3] ?? "0") ?? 0).toFixed(1)
    );
    const lateCount = Math.min(
      5,
      Math.max(0, parseInt(parts[4] ?? "0", 10) || 0)
    );
    const score = completed * 5;
    const cert = isCertificateEligible(completed, avgAcc, lateCount);

    return {
      name,
      code,
      completed,
      score,
      avgAcc,
      lateCount,
      cert,
      topics: {},
    };
  });

  return sortStudents(parsed);
}

export function exportStudentsToCSV(
  students: StudentRecord[],
  year: YearKey,
  sem: SemesterKey,
  period: PeriodKey,
  classKey: ClassKey
): void {
  const className = CLASS_NAMES[classKey];
  const headers = [
    "اسم الطالبة",
    "الرمز",
    "الموضوعات المنجزة",
    "الدرجة من 25",
    "متوسط الدقة %",
    "مرات التأخير",
    "مستحقة للشهادة",
  ];
  const rows = students.map((s) => [
    `"${s.name.replace(/"/g, '""')}"`,
    s.code,
    s.completed,
    s.score,
    s.avgAcc,
    s.lateCount,
    s.cert ? "نعم" : "لا",
  ]);

  const csvContent =
    "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `تكريم_براعة_${year}_${sem}_${period}_${className.replace(/\s+/g, "_")}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
