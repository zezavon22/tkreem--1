import {
  AlertCircle,
  ArrowUpDown,
  CheckCircle2,
  ClipboardPaste,
  Crown,
  Download,
  FileSpreadsheet,
  HardDriveDownload,
  HardDriveUpload,
  Image as ImageIcon,
  KeyRound,
  Lock,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";
import { useState, type ChangeEvent, type FormEvent } from "react";
import {
  CLASS_NAMES,
  isCertificateEligible,
  PERIOD_LABELS,
  SEM_LABELS,
  YEAR_LABELS,
} from "../data/initialStudents";
import type {
  CertificateTemplateKey,
  ClassKey,
  ExhibitionSyncSettings,
  PeriodKey,
  SemesterKey,
  StudentRecord,
  YearKey,
} from "../types/portal";
import {
  exportStudentsToCSV,
  parsePastedStudentRows,
  parseTeamsInsightsWorkbook,
} from "../utils/excelParser";
import { CertificateTemplateSwitcher } from "./CertificateTemplateSwitcher";
import { ExhibitionSettingsCard } from "./ExhibitionSettingsCard";

interface TeacherDashboardProps {
  isOpen: boolean;
  students: StudentRecord[];
  year: YearKey;
  semester: SemesterKey;
  period: PeriodKey;
  classKey: ClassKey;
  classCounts: Record<ClassKey, { total: number; certs: number }>;
  certTemplate: CertificateTemplateKey;
  onChangeCertTemplate: (next: CertificateTemplateKey) => void;
  onReplaceStudents: (nextStudents: StudentRecord[], message: string) => void;
  onBatchImportClasses: (
    entries: Array<{ classKey: ClassKey; students: StudentRecord[] }>
  ) => void;
  onUpdateStudent: (
    index: number,
    patch: Partial<
      Pick<
        StudentRecord,
        "name" | "code" | "completed" | "avgAcc" | "lateCount" | "earlyCompleter"
      >
    >
  ) => void;
  onAddStudent: (student: StudentRecord) => void;
  onDeleteStudent: (index: number) => void;
  onSortStudents: () => void;
  onRefreshClass26: () => void;
  onResetAll: () => void;
  onExportFullBackup: () => void;
  onImportFullBackup: (jsonText: string) => void;
  onBannerUpload: (dataUrl: string) => void;
  onResetBanner: () => void;
  onLockTeacher: () => void;
  onChangeTeacherPin: (newPin: string) => void;
  onNotify: (msg: string) => void;
  exhibitionSettings: ExhibitionSyncSettings;
  syncedWorksCount: number;
  isSyncingExhibition: boolean;
  syncError: string | null;
  onUpdateExhibitionSettings: (patch: Partial<ExhibitionSyncSettings>) => void;
  onSyncExhibitionNow: () => void;
}

export function TeacherDashboard({
  isOpen,
  students,
  year,
  semester,
  period,
  classKey,
  classCounts,
  certTemplate,
  onChangeCertTemplate,
  onReplaceStudents,
  onBatchImportClasses,
  onUpdateStudent,
  onAddStudent,
  onDeleteStudent,
  onSortStudents,
  onRefreshClass26,
  onResetAll,
  onExportFullBackup,
  onImportFullBackup,
  onBannerUpload,
  onResetBanner,
  onLockTeacher,
  onChangeTeacherPin,
  onNotify,
  exhibitionSettings,
  syncedWorksCount,
  isSyncingExhibition,
  syncError,
  onUpdateExhibitionSettings,
  onSyncExhibitionNow,
}: TeacherDashboardProps) {
  const [pasteText, setPasteText] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const [showPinForm, setShowPinForm] = useState(false);
  const [nextPin, setNextPin] = useState("");
  const [isImporting, setIsImporting] = useState(false);
  const [importStatus, setImportStatus] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [batchStatus, setBatchStatus] = useState<
    Partial<Record<ClassKey, string>>
  >({});

  const [newName, setNewName] = useState("");
  const [newCode, setNewCode] = useState("");
  const [newCompleted, setNewCompleted] = useState("5");
  const [newAvgAcc, setNewAvgAcc] = useState("90");
  const [newLate, setNewLate] = useState("0");

  if (!isOpen) return null;

  const className = CLASS_NAMES[classKey];
  const contextLabel = `${YEAR_LABELS[year]} — ${SEM_LABELS[semester]} — ${PERIOD_LABELS[period]} — ${className}`;

  function handleExcelFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    setImportStatus(null);

    const isCsv = file.name.toLowerCase().endsWith(".csv");
    const reader = new FileReader();

    reader.onload = async (ev) => {
      try {
        const result = ev.target?.result;
        let buffer: ArrayBuffer;

        if (typeof result === "string") {
          const parsedFromText = parsePastedStudentRows(result, classKey);
          if (parsedFromText.length === 0) {
            throw new Error("EMPTY_CSV");
          }
          buffer = new TextEncoder().encode(result).buffer;
        } else if (result instanceof ArrayBuffer) {
          buffer = result;
        } else {
          throw new Error("UNREADABLE_FILE");
        }

        const parsed = await parseTeamsInsightsWorkbook(buffer);
        if (parsed.length === 0) {
          throw new Error("NO_STUDENTS_PARSED");
        }

        const certsCount = parsed.filter((s) => s.cert).length;
        const msg = `تم استيراد ${parsed.length} طالبة (منهن ${certsCount} مستحقة للشهادة) إلى ${className} بنجاح`;
        setImportStatus({ type: "success", text: msg });
        onReplaceStudents(parsed, msg);
      } catch (err) {
        const errCode = err instanceof Error ? err.message : "";
        const errorText =
          errCode === "NO_VALID_HEADER_OR_ROWS" || errCode === "NO_STUDENTS_PARSED"
            ? "لم يتم التعرف على أعمدة الأسماء في الملف. تأكدي من وجود عمود باسم (اسم الطالبة / Student / Name) وعمود الدقة أو المنجز، أو استخدمي مربع اللصق السريع."
            : "تعذر قراءة ملف الإكسل (.xlsx / .xls / .csv). تأكدي أن الملف غير محمي بكلمة مرور أو جرّبي تصديره بصيغة CSV ولصقه.";
        setImportStatus({ type: "error", text: errorText });
        onNotify(errorText);
      } finally {
        setIsImporting(false);
      }
    };

    reader.onerror = () => {
      setIsImporting(false);
      const msg = "تعذر فتح الملف من المتصفح، يرجى المحاولة مرة أخرى";
      setImportStatus({ type: "error", text: msg });
      onNotify(msg);
    };

    if (isCsv) {
      reader.readAsArrayBuffer(file);
    } else {
      reader.readAsArrayBuffer(file);
    }
    e.target.value = "";
  }

  function detectClassKeyFromFileName(
    fileName: string,
    fallbackOrderIdx: number
  ): ClassKey {
    const normalized = fileName
      .replace(/[٦]/g, "6")
      .replace(/[٥]/g, "5")
      .replace(/[٤]/g, "4");
    if (/(?:2[\s\-_/]*6|ثاني[\s\-_/]*6|(?:^|[^\d])6(?:[^\d]|$))/.test(normalized)) {
      return "2-6";
    }
    if (/(?:2[\s\-_/]*5|ثاني[\s\-_/]*5|(?:^|[^\d])5(?:[^\d]|$))/.test(normalized)) {
      return "2-5";
    }
    if (/(?:2[\s\-_/]*4|ثاني[\s\-_/]*4|(?:^|[^\d])4(?:[^\d]|$))/.test(normalized)) {
      return "2-4";
    }
    const order: ClassKey[] = ["2-6", "2-5", "2-4"];
    return order[fallbackOrderIdx % order.length];
  }

  async function handleMultiExcelFiles(e: ChangeEvent<HTMLInputElement>) {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    setIsImporting(true);
    setImportStatus(null);

    const files = Array.from(fileList).slice(0, 3);
    const entries: Array<{ classKey: ClassKey; students: StudentRecord[] }> = [];
    const nextBatchStatus: Partial<Record<ClassKey, string>> = {};
    const usedKeys = new Set<ClassKey>();

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        let targetCls = detectClassKeyFromFileName(file.name, i);
        if (usedKeys.has(targetCls)) {
          const fallback = (["2-6", "2-5", "2-4"] as ClassKey[]).find(
            (k) => !usedKeys.has(k)
          );
          if (fallback) targetCls = fallback;
        }
        usedKeys.add(targetCls);

        const buffer = await file.arrayBuffer();
        const parsed = await parseTeamsInsightsWorkbook(buffer);
        if (parsed.length > 0) {
          entries.push({ classKey: targetCls, students: parsed });
          nextBatchStatus[targetCls] = `${CLASS_NAMES[targetCls]}: ${parsed.length} طالبة`;
        }
      }

      if (entries.length === 0) {
        throw new Error("NO_STUDENTS_PARSED");
      }

      onBatchImportClasses(entries);
      setBatchStatus((prev) => ({ ...prev, ...nextBatchStatus }));
      setImportStatus({
        type: "success",
        text: `تم استيراد ${entries.length} ملفات دفعة واحدة: (${Object.values(
          nextBatchStatus
        ).join(" · ")})`,
      });
    } catch {
      const msg =
        "تعذر قراءة أحد الملفات المحددة. تأكدي من صلاحية ملفات الإكسل (.xlsx / .xls / .csv) أو اختاري كل فصل من الخانات المخصصة.";
      setImportStatus({ type: "error", text: msg });
      onNotify(msg);
    } finally {
      setIsImporting(false);
      e.target.value = "";
    }
  }

  async function handleClassSlotFile(
    targetCls: ClassKey,
    e: ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    try {
      const buffer = await file.arrayBuffer();
      const parsed = await parseTeamsInsightsWorkbook(buffer);
      if (parsed.length === 0) {
        throw new Error("NO_STUDENTS_PARSED");
      }
      onBatchImportClasses([{ classKey: targetCls, students: parsed }]);
      setBatchStatus((prev) => ({
        ...prev,
        [targetCls]: `${parsed.length} طالبة (${parsed.filter((s) => s.cert).length} شهادة)`,
      }));
    } catch {
      onNotify(`تعذر قراءة ملف فصل (${CLASS_NAMES[targetCls]})، تأكدي من أعمدة الملف`);
    } finally {
      setIsImporting(false);
      e.target.value = "";
    }
  }

  function handlePasteImport() {
    const trimmed = pasteText.trim();
    if (!trimmed) {
      onNotify("الرجاء لصق بيانات الطالبات أولاً");
      return;
    }
    const parsed = parsePastedStudentRows(trimmed, classKey);
    if (parsed.length === 0) {
      onNotify("لم يتم العثور على صفوف صالحة في النص الملصق");
      return;
    }
    setPasteText("");
    setImportStatus({
      type: "success",
      text: `تمت معالجة ${parsed.length} طالبة من الجدول الملصق وتحديث القائمة بنجاح`,
    });
    onReplaceStudents(
      parsed,
      `تم تحديث بيانات الفترة الحالية لـ ${parsed.length} طالبة`
    );
  }

  function handleManualAdd(e: FormEvent) {
    e.preventDefault();
    const trimmedName = newName.trim();
    if (!trimmedName) return;

    const comp = Math.min(5, Math.max(0, parseInt(newCompleted, 10) || 0));
    const acc = Number(
      Math.min(100, Math.max(0, parseFloat(newAvgAcc) || 0)).toFixed(1)
    );
    const late = Math.min(5, Math.max(0, parseInt(newLate, 10) || 0));
    const code =
      newCode.trim().toUpperCase() ||
      `S${classKey.replace("-", "")}${Math.floor(1000 + Math.random() * 8999)}`;

    onAddStudent({
      name: trimmedName,
      code,
      completed: comp,
      score: comp * 5,
      avgAcc: acc,
      lateCount: late,
      cert: isCertificateEligible(comp, acc, late),
      topics: {},
    });

    setNewName("");
    setNewCode("");
  }

  function handleBannerFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result;
      if (typeof dataUrl === "string") {
        onBannerUpload(dataUrl);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  function handleBackupFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = ev.target?.result;
      if (typeof content === "string") {
        onImportFullBackup(content);
      }
    };
    reader.readAsText(file, "utf-8");
    e.target.value = "";
  }

  return (
    <section
      id="teacher-panel"
      className="bg-white rounded-3xl shadow-md border-2 border-pink-300 p-6 md:p-8 space-y-6"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-pink-100 pb-4">
        <div className="space-y-1">
          <p className="text-xs font-extrabold text-pinkVibrant">
            لوحة تحكم المعلمة · أ. بسمة الردادي
          </p>
          <h2 className="text-xl md:text-2xl font-black text-mauveDeep">
            إدارة بيانات:{" "}
            <span className="text-pinkVibrant">{contextLabel}</span>
          </h2>
          <p className="text-xs md:text-sm text-slate-500">
            يُحفظ كل مسار زمني وفترة وصف تلقائياً في المتصفح؛ ارفعِي ملف Teams Insights (.xlsx) أو عدّلي الأسماء والدرجات والتأخيرات لتحديث لوحة الشرف فوراً.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="min-h-[40px] bg-pinkSoft hover:bg-pink-200/80 text-pinkVibrant px-4 py-2 rounded-xl text-xs md:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition whitespace-nowrap">
            <ImageIcon className="w-4 h-4" />
            <span>تغيير صورة البانر</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleBannerFile}
            />
          </label>

          <button
            type="button"
            onClick={onResetBanner}
            className="min-h-[40px] bg-purple-50 hover:bg-purple-100 text-mauveDeep px-3.5 py-2 rounded-xl text-xs md:text-sm font-bold transition whitespace-nowrap"
          >
            استعادة البانر الأصلي
          </button>

          <button
            type="button"
            onClick={() =>
              exportStudentsToCSV(students, year, semester, period, classKey)
            }
            className="min-h-[40px] bg-mauveDeep hover:bg-purple-900 text-white px-4 py-2 rounded-xl text-xs md:text-sm font-bold inline-flex items-center gap-2 transition whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>تصدير CSV</span>
          </button>

          <button
            type="button"
            onClick={onExportFullBackup}
            className="min-h-[40px] bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 px-4 py-2 rounded-xl text-xs md:text-sm font-bold inline-flex items-center gap-2 transition whitespace-nowrap"
          >
            <HardDriveDownload className="w-4 h-4" />
            <span>نسخة احتياطية شاملة</span>
          </button>

          <label className="min-h-[40px] bg-purple-50 hover:bg-purple-100 text-mauveDeep border border-purple-200 px-4 py-2 rounded-xl text-xs md:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition whitespace-nowrap">
            <HardDriveUpload className="w-4 h-4" />
            <span>استعادة نسخة</span>
            <input
              type="file"
              accept=".json"
              className="hidden"
              onChange={handleBackupFile}
            />
          </label>

          <button
            type="button"
            onClick={onRefreshClass26}
            className="min-h-[40px] bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 px-4 py-2 rounded-xl text-xs md:text-sm font-bold inline-flex items-center gap-2 transition whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            <span>تحديث بيانات ثاني / 6</span>
          </button>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="min-h-[40px] bg-pink-50 hover:bg-pink-100 text-pinkVibrant border border-pink-200 px-4 py-2 rounded-xl text-xs md:text-sm font-bold inline-flex items-center gap-2 transition whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              <span>استعادة البيانات الافتراضية</span>
            </button>
          ) : (
            <div className="inline-flex items-center gap-1.5 bg-rose-50 border border-rose-300 rounded-xl px-2.5 py-1">
              <span className="text-xs font-extrabold text-rose-700">
                تأكيد الاستعادة؟
              </span>
              <button
                type="button"
                onClick={() => {
                  onResetAll();
                  setConfirmReset(false);
                }}
                className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold px-2.5 py-1 rounded-lg transition"
              >
                نعم
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold px-2.5 py-1 rounded-lg border border-slate-200 transition"
              >
                إلغاء
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowPinForm((prev) => !prev)}
            className="min-h-[40px] bg-white hover:bg-purple-50 text-mauveDeep border border-purple-200 px-3.5 py-2 rounded-xl text-xs md:text-sm font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap"
          >
            <KeyRound className="w-4 h-4 text-pinkVibrant" />
            <span>تغيير رمز المعلمة</span>
          </button>

          <button
            type="button"
            onClick={onLockTeacher}
            className="min-h-[40px] bg-slate-800 hover:bg-slate-900 text-white px-3.5 py-2 rounded-xl text-xs md:text-sm font-bold inline-flex items-center gap-1.5 transition whitespace-nowrap"
          >
            <Lock className="w-4 h-4" />
            <span>قفل لوحة المعلمة</span>
          </button>
        </div>
      </div>

      {showPinForm && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const cleaned = nextPin.trim();
            if (cleaned.length < 4) {
              onNotify("يجب أن يتكون رمز المعلمة من 4 أحرف أو أرقام على الأقل");
              return;
            }
            onChangeTeacherPin(cleaned);
            setNextPin("");
            setShowPinForm(false);
          }}
          className="bg-purple-50 border border-purple-200 rounded-2xl p-4 flex flex-wrap items-center gap-3"
        >
          <span className="text-xs md:text-sm font-extrabold text-mauveDeep">
            تعيين رمز دخول جديد للوحة المعلمة:
          </span>
          <input
            type="password"
            required
            minLength={4}
            value={nextPin}
            onChange={(e) => setNextPin(e.target.value)}
            placeholder="أدخلي الرمز الجديد (4 أرقام فأكثر)"
            className="bg-white border border-purple-200 rounded-xl px-3.5 py-2 text-sm font-bold focus:outline-none focus:border-pinkVibrant"
          />
          <button
            type="submit"
            className="bg-pinkVibrant hover:bg-pink-700 text-white text-xs md:text-sm font-extrabold px-4 py-2 rounded-xl transition"
          >
            حفظ الرمز
          </button>
          <button
            type="button"
            onClick={() => {
              setShowPinForm(false);
              setNextPin("");
            }}
            className="bg-white text-slate-600 border border-slate-200 text-xs font-bold px-3 py-2 rounded-xl"
          >
            إلغاء
          </button>
        </form>
      )}

      <CertificateTemplateSwitcher
        value={certTemplate}
        onChange={onChangeCertTemplate}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* استيراد Excel من Teams */}
        <div className="bg-gradient-to-br from-pink-50/70 to-purple-50/70 border-2 border-dashed border-pinkVibrant/40 rounded-2xl p-6 text-center space-y-3 hover:border-pinkVibrant transition">
          <div className="w-12 h-12 bg-white text-pinkVibrant rounded-2xl flex items-center justify-center mx-auto shadow-sm border border-pink-100">
            <FileSpreadsheet className="w-6 h-6" />
          </div>
          <h3 className="font-extrabold text-lg text-mauveDeep">
            1. استيراد ملف Teams Insights (.xlsx / .xls / .csv)
          </h3>
          <div className="inline-block bg-white border border-pink-200 rounded-xl px-3 py-1 text-xs font-extrabold text-pinkVibrant">
            سيُحفظ الملف في: الصف {className}
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            اختاري ملف الإكسل الخاص بالصف{" "}
            <strong className="text-mauveDeep">{className}</strong> ليتم قراءة الأسماء ونسب الإتقان والتأخيرات تلقائياً (أو ارفعي كل فصل من خانته المخصصة بالأسفل).
          </p>
          <label className="min-h-[44px] inline-flex items-center gap-2 bg-gradient-to-l from-pinkVibrant to-mauveDeep hover:opacity-95 text-white font-bold px-5 py-2.5 rounded-xl cursor-pointer shadow-sm transition whitespace-nowrap">
            <Upload className="w-4 h-4" />
            <span>
              {isImporting ? "جاري قراءة الملف..." : "اختيار ملف Excel (.xlsx)"}
            </span>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              disabled={isImporting}
              onChange={handleExcelFile}
            />
          </label>

          {importStatus && (
            <div
              className={`rounded-xl p-3 text-xs font-bold flex items-start gap-2 text-right ${
                importStatus.type === "success"
                  ? "bg-emerald-50 border border-emerald-200 text-emerald-800"
                  : "bg-rose-50 border border-rose-200 text-rose-800"
              }`}
            >
              {importStatus.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              )}
              <span>{importStatus.text}</span>
            </div>
          )}
        </div>

        {/* اللصق السريع */}
        <div className="bg-lavenderLight border border-purple-200 rounded-2xl p-6 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-extrabold text-base md:text-lg text-mauveDeep inline-flex items-center gap-2">
              <ClipboardPaste className="w-4 h-4 text-pinkVibrant" />
              <span>2. أو لصق الصفوف مباشرة من الجدول</span>
            </h3>
            <span className="text-[11px] text-slate-500 font-medium">
              الاسم | الرمز | المنجز | الدقة% | التأخير
            </span>
          </div>
          <textarea
            rows={4}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            className="w-full rounded-xl border border-purple-200 bg-white p-3 text-xs font-mono focus:ring-2 focus:ring-pinkVibrant focus:outline-none"
            placeholder={"مثال:\nسارة الأحمدي\tS1234567\t5\t88.5\t0\nنورة الحربي\tS7654321\t4\t76.0\t1"}
          />
          <button
            type="button"
            onClick={handlePasteImport}
            className="min-h-[42px] w-full bg-pinkVibrant hover:bg-pink-700 text-white font-extrabold py-2.5 rounded-xl text-sm shadow-sm transition"
          >
            معالجة البيانات وتحديث الفترة الحالية فوراً
          </button>
        </div>
      </div>

      {/* استيراد الفصول الثلاثة دفعة واحدة */}
      <div className="bg-gradient-to-l from-purple-50 via-white to-pink-50 border border-purple-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-1">
            <h3 className="font-extrabold text-base md:text-lg text-mauveDeep">
              3. استيراد ملفات الفصول الثلاثة دفعة واحدة (ثاني / 6 · ثاني / 5 · ثاني / 4)
            </h3>
            <p className="text-xs text-slate-600">
              يمكنكِ تحديد 3 ملفات إكسل معاً في خطوة واحدة (يُفضل أن يحتوي اسم الملف على رقم الفصل 6 أو 5 أو 4)، أو رفع ملف كل فصل من خانته مباشرة.
            </p>
          </div>

          <label className="min-h-[42px] inline-flex items-center gap-2 bg-gradient-to-l from-pinkVibrant to-mauveDeep hover:opacity-95 text-white font-extrabold px-5 py-2 rounded-xl cursor-pointer shadow-sm transition whitespace-nowrap shrink-0 text-xs md:text-sm">
            <Upload className="w-4 h-4" />
            <span>اختيار عدة ملفات معاً (حتى 3 ملفات)</span>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              multiple
              disabled={isImporting}
              className="hidden"
              onChange={handleMultiExcelFiles}
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {(["2-6", "2-5", "2-4"] as ClassKey[]).map((cls) => {
            const counts = classCounts[cls];
            const statusLine =
              batchStatus[cls] ||
              (counts.total > 0
                ? `${counts.total} طالبة · ${counts.certs} شهادة`
                : "لم يُرفع بعد — اختاري ملف (.xlsx)");
            return (
              <label
                key={cls}
                className="bg-white border border-pink-200 hover:border-pinkVibrant rounded-xl p-3.5 flex items-center justify-between gap-2 cursor-pointer transition"
              >
                <div className="min-w-0">
                  <div className="font-black text-sm text-mauveDeep">
                    الصف {CLASS_NAMES[cls]}
                  </div>
                  <div className="text-[11px] font-bold text-pinkVibrant truncate">
                    {statusLine}
                  </div>
                </div>
                <span className="bg-pinkSoft text-pinkVibrant text-xs font-extrabold px-3 py-1.5 rounded-lg shrink-0">
                  رفع
                </span>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  disabled={isImporting}
                  className="hidden"
                  onChange={(e) => handleClassSlotFile(cls, e)}
                />
              </label>
            );
          })}
        </div>
      </div>

      {/* إعدادات ربط المعرض الأساسي والتحديث التلقائي */}
      <ExhibitionSettingsCard
        settings={exhibitionSettings}
        syncedCount={syncedWorksCount}
        isSyncing={isSyncingExhibition}
        syncError={syncError}
        onUpdateSettings={onUpdateExhibitionSettings}
        onSyncNow={onSyncExhibitionNow}
      />

      {/* إضافة طالبة جديدة يدوياً */}
      <form
        onSubmit={handleManualAdd}
        className="bg-lavenderLight border border-purple-200 rounded-2xl p-4 space-y-3"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-extrabold text-sm md:text-base text-mauveDeep">
            إضافة طالبة جديدة يدوياً إلى {className}
          </h3>
          <span className="text-[11px] font-bold text-slate-500">
            تُحفظ فوراً في المتصفح
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <input
            type="text"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="اسم الطالبة *"
            className="lg:col-span-2 bg-white border border-purple-200 rounded-xl px-3.5 py-2 text-sm font-bold focus:outline-none focus:border-pinkVibrant"
          />
          <input
            type="text"
            value={newCode}
            onChange={(e) => setNewCode(e.target.value)}
            placeholder="الرمز الوزاري (اختياري)"
            className="bg-white border border-purple-200 rounded-xl px-3.5 py-2 text-sm font-mono focus:outline-none focus:border-pinkVibrant"
          />
          <input
            type="number"
            min={0}
            max={5}
            value={newCompleted}
            onChange={(e) => setNewCompleted(e.target.value)}
            placeholder="المنجز (0-5)"
            title="عدد الموضوعات المنجزة (0-5)"
            className="bg-white border border-purple-200 rounded-xl px-3 py-2 text-sm font-bold text-center focus:outline-none focus:border-pinkVibrant"
          />
          <input
            type="number"
            min={0}
            max={100}
            step="0.1"
            value={newAvgAcc}
            onChange={(e) => setNewAvgAcc(e.target.value)}
            placeholder="الإتقان %"
            title="نسبة الإتقان %"
            className="bg-white border border-purple-200 rounded-xl px-3 py-2 text-sm font-bold text-center focus:outline-none focus:border-pinkVibrant"
          />
          <div className="flex gap-2">
            <input
              type="number"
              min={0}
              max={5}
              value={newLate}
              onChange={(e) => setNewLate(e.target.value)}
              placeholder="التأخير"
              title="عدد التأخيرات"
              className="w-20 bg-white border border-purple-200 rounded-xl px-2.5 py-2 text-sm font-bold text-center focus:outline-none focus:border-pinkVibrant"
            />
            <button
              type="submit"
              className="flex-1 bg-pinkVibrant hover:bg-pink-700 text-white font-extrabold rounded-xl px-4 py-2 text-sm inline-flex items-center justify-center gap-1.5 transition"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة</span>
            </button>
          </div>
        </div>
      </form>

      {/* جدول إدارة الطالبات */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-extrabold text-base text-mauveDeep">
            قائمة طالبات الفترة المختارة (تعديل مباشر للأسماء والمنجز والإتقان والتأخيرات)
          </h3>
          <div className="flex items-center gap-3">
            {students.length > 1 && (
              <button
                type="button"
                onClick={onSortStudents}
                className="text-xs font-extrabold text-mauveDeep hover:text-pinkVibrant bg-purple-50 hover:bg-pinkSoft px-3 py-1.5 rounded-lg border border-purple-200 inline-flex items-center gap-1.5 transition"
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
                <span>ترتيب حسب التفوق</span>
              </button>
            )}
            <span className="text-xs font-bold text-pinkVibrant tabular-nums">
              {students.length} طالبة
            </span>
          </div>
        </div>

        <div className="overflow-x-auto max-h-96 rounded-2xl border border-purple-200">
          <table className="w-full text-right text-sm border-collapse tabular-nums">
            <thead className="bg-gradient-to-l from-pinkVibrant to-mauveDeep text-white sticky top-0 z-10">
              <tr>
                <th className="p-3 font-bold">اسم الطالبة</th>
                <th className="p-3 font-bold">الرمز</th>
                <th className="p-3 text-center font-bold">المنجز (من 5)</th>
                <th className="p-3 text-center font-bold">الدرجة</th>
                <th className="p-3 text-center font-bold">الإتقان %</th>
                <th className="p-3 text-center font-bold">التأخير</th>
                <th className="p-3 text-center font-bold">أوائل براعة</th>
                <th className="p-3 text-center font-bold">الحالة</th>
                <th className="p-3 text-center font-bold">حذف</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-purple-100 bg-white">
              {students.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="p-8 text-center text-slate-500 font-bold"
                  >
                    لا توجد بيانات طالبات مسجلة في هذه الفترة بعد. ارفعِي ملف الإكسل أو أضيفي طالبة يدوياً بالأعلى.
                  </td>
                </tr>
              ) : (
                students.map((st, index) => {
                  const statusText = st.cert
                    ? "شهادة تفوق"
                    : st.completed === 5
                    ? "متمّة (تأخر أو دقة < 80%)"
                    : `متبقي ${5 - st.completed}`;
                  const statusTone = st.cert
                    ? "text-pinkVibrant font-extrabold"
                    : st.completed === 5
                    ? "text-mauveDeep font-bold"
                    : "text-rose-700 font-bold";

                  return (
                    <tr
                      key={`${index}_${st.code}`}
                      className="hover:bg-pink-50/40 transition-colors"
                    >
                      <td className="p-2.5 font-bold text-slate-800 min-w-[180px]">
                        <input
                          type="text"
                          value={st.name}
                          aria-label={`تعديل اسم ${st.name}`}
                          onChange={(e) =>
                            onUpdateStudent(index, { name: e.target.value })
                          }
                          className="bg-transparent border border-transparent hover:border-pink-300 focus:border-pinkVibrant focus:bg-white px-2 py-1 rounded-lg focus:outline-none w-full font-bold"
                        />
                      </td>
                      <td className="p-2.5 font-mono text-xs text-slate-600 min-w-[100px]">
                        <input
                          type="text"
                          value={st.code}
                          aria-label={`تعديل رمز ${st.name}`}
                          onChange={(e) =>
                            onUpdateStudent(index, { code: e.target.value })
                          }
                          className="bg-transparent border border-transparent hover:border-purple-300 focus:border-pinkVibrant focus:bg-white px-2 py-1 rounded-lg focus:outline-none w-24 font-mono text-xs"
                        />
                      </td>
                      <td className="p-2.5 text-center">
                        <input
                          type="number"
                          min={0}
                          max={5}
                          value={st.completed}
                          aria-label={`عدد المنجز للطالبة ${st.name}`}
                          onChange={(e) =>
                            onUpdateStudent(index, {
                              completed: parseInt(e.target.value, 10) || 0,
                            })
                          }
                          className="w-16 text-center border border-purple-200 rounded-lg py-1 font-bold text-mauveDeep bg-white focus:outline-none focus:border-pinkVibrant"
                        />
                      </td>
                      <td className="p-2.5 text-center font-extrabold text-mauveDeep">
                        {st.score}
                      </td>
                      <td className="p-2.5 text-center">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step="0.1"
                          value={st.avgAcc}
                          aria-label={`نسبة الإتقان للطالبة ${st.name}`}
                          onChange={(e) =>
                            onUpdateStudent(index, {
                              avgAcc: parseFloat(e.target.value) || 0,
                            })
                          }
                          className="w-20 text-center border border-purple-200 rounded-lg py-1 font-bold text-slate-800 bg-white focus:outline-none focus:border-pinkVibrant"
                        />
                      </td>
                      <td className="p-2.5 text-center">
                        <input
                          type="number"
                          min={0}
                          max={5}
                          value={st.lateCount}
                          aria-label={`عدد التأخيرات للطالبة ${st.name}`}
                          onChange={(e) =>
                            onUpdateStudent(index, {
                              lateCount: parseInt(e.target.value, 10) || 0,
                            })
                          }
                          className={`w-16 text-center border border-purple-200 rounded-lg py-1 font-bold focus:outline-none focus:border-pinkVibrant ${
                            st.lateCount > 0
                              ? "text-rose-700 bg-rose-50"
                              : "text-mauveDeep bg-mauveSoft/60"
                          }`}
                        />
                      </td>
                      <td className="p-2.5 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateStudent(index, {
                              earlyCompleter: !st.earlyCompleter,
                            })
                          }
                          title="تمييز الطالبة ضمن أوائل اللاتي أتممن مشاريع براعة"
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-extrabold border transition ${
                            st.earlyCompleter
                              ? "bg-amber-50 border-goldWarm text-amber-800"
                              : "bg-white border-purple-200 text-slate-500 hover:border-pinkVibrant hover:text-pinkVibrant"
                          }`}
                        >
                          <Crown className="w-3.5 h-3.5" />
                          <span>{st.earlyCompleter ? "من الأوائل" : "تعيين"}</span>
                        </button>
                      </td>
                      <td className={`p-2.5 text-center text-xs ${statusTone}`}>
                        {statusText}
                      </td>
                      <td className="p-2.5 text-center">
                        <button
                          type="button"
                          onClick={() => onDeleteStudent(index)}
                          aria-label={`حذف ${st.name}`}
                          className="text-rose-600 hover:text-rose-800 p-1.5 rounded-lg hover:bg-rose-50 transition"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
