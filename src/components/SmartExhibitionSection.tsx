import confetti from "canvas-confetti";
import {
  BookOpen,
  Download,
  ExternalLink,
  Eye,
  Heart,
  Layers,
  Mic,
  MonitorPlay,
  Newspaper,
  Palette,
  Plus,
  Printer,
  RefreshCw,
  ScrollText,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  CLASS_NAMES,
  EXHIBITION_CATEGORIES,
  isExactStudentMatch,
  matchesStudentSearch,
  normalizeArabicText,
  PERIOD_LABELS,
  SECTION_LOGOS,
  SEM_LABELS,
  SMART_EXHIBITION_LOVABLE_PROJECT_URL,
  SMART_EXHIBITION_URL,
  YEAR_LABELS,
} from "../data/initialStudents";
import type {
  CertificatePayload,
  CertificateTemplateKey,
  ClassKey,
  ExhibitionCategory,
  ExhibitionSyncSettings,
  ExhibitionWork,
  PeriodKey,
  SemesterKey,
  YearKey,
} from "../types/portal";
import { downloadCertificateImage } from "../utils/certificateDownload";
import { buildCertificateFromTemplate } from "../utils/certificateTemplates";
import { resolveExhibitionMediaUrl } from "../utils/exhibitionSync";
import { CertificateCard } from "./CertificateCard";
import { CertificateTemplateSwitcher } from "./CertificateTemplateSwitcher";
import { ExhibitionSettingsCard } from "./ExhibitionSettingsCard";

interface SmartExhibitionSectionProps {
  classWorks: ExhibitionWork[];
  allWorksPool: ExhibitionWork[];
  teacherOpen: boolean;
  canPreviewAllCerts: boolean;
  year: YearKey;
  semester: SemesterKey;
  period: PeriodKey;
  classKey: ClassKey;
  certTemplate: CertificateTemplateKey;
  exhibitionSettings: ExhibitionSyncSettings;
  syncedWorksCount: number;
  isSyncingExhibition: boolean;
  syncError: string | null;
  onUpdateExhibitionSettings: (patch: Partial<ExhibitionSyncSettings>) => void;
  onSyncExhibitionNow: () => void;
  onChangeCertTemplate: (next: CertificateTemplateKey) => void;
  onAddWork: (work: ExhibitionWork) => void;
  onDeleteWork: (id: string) => void;
  onCheerWork: (id: string) => void;
  onOpenCertModal: (
    payload: CertificatePayload,
    resolvedClassKey?: ClassKey
  ) => void;
}

export function buildExhibitionCertificatePayload(
  work: ExhibitionWork,
  templateChoice: CertificateTemplateKey = "exhibition"
): CertificatePayload {
  return buildCertificateFromTemplate({
    recipientName: work.studentName,
    code: work.code,
    section: "exhibition",
    templateChoice,
    work,
  });
}

function getCategoryIcon(category: ExhibitionCategory) {
  switch (category) {
    case "القصص التفاعلية الرقمية":
      return <BookOpen className="w-5 h-5" />;
    case "المجلات والصحف الإلكترونية":
      return <Newspaper className="w-5 h-5" />;
    case "الخط العربي والتصميم الرقمي":
      return <Palette className="w-5 h-5" />;
    case "البودكاست والإلقاء الصوتي":
      return <Mic className="w-5 h-5" />;
    case "المبادرات والبرمجيات اللغوية":
      return <Layers className="w-5 h-5" />;
  }
}

function areWorksSameStudent(items: ExhibitionWork[]): boolean {
  if (items.length <= 1) return true;
  const sig = (w: ExhibitionWork) => {
    const tokens = normalizeArabicText(w.studentName)
      .split(/\s+/)
      .filter((t) => t.length > 0 && t !== "بن" && t !== "بنت");
    if (tokens.length === 0) return w.code.toLowerCase();
    const first = tokens[0].replace(/^ال/, "");
    const last = tokens[tokens.length - 1].replace(/^ال/, "");
    return `${first}|${last}`;
  };
  const baseSig = sig(items[0]);
  return items.every((w) => sig(w) === baseSig);
}

export function SmartExhibitionSection({
  classWorks,
  allWorksPool,
  teacherOpen,
  canPreviewAllCerts,
  year,
  semester,
  period,
  classKey,
  certTemplate,
  exhibitionSettings,
  syncedWorksCount,
  isSyncingExhibition,
  syncError,
  onUpdateExhibitionSettings,
  onSyncExhibitionNow,
  onChangeCertTemplate,
  onAddWork,
  onDeleteWork,
  onCheerWork,
  onOpenCertModal,
}: SmartExhibitionSectionProps) {
  const [viewScope, setViewScope] = useState<"class" | "all">("class");
  const [activeCategory, setActiveCategory] = useState<
    ExhibitionCategory | "الكل"
  >("الكل");
  const [showEmbed, setShowEmbed] = useState(true);
  const [firstNameQuery, setFirstNameQuery] = useState("");
  const [fatherQuery, setFatherQuery] = useState("");
  const [matchedWorks, setMatchedWorks] = useState<ExhibitionWork[]>([]);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [searchNotice, setSearchNotice] = useState<string | null>(null);

  const [previewModal, setPreviewModal] = useState<{
    title: string;
    studentName: string;
    mediaUrl: string | null;
    fallbackUrl?: string;
    loading: boolean;
  } | null>(null);

  const [studentName, setStudentName] = useState("");
  const [code, setCode] = useState("");
  const [projectTitle, setProjectTitle] = useState("");
  const [category, setCategory] = useState<ExhibitionCategory>(
    "القصص التفاعلية الرقمية"
  );
  const [description, setDescription] = useState("");
  const [projectUrl, setProjectUrl] = useState("");

  useEffect(() => {
    setFirstNameQuery("");
    setFatherQuery("");
    setMatchedWorks([]);
    setSelectedMatchId(null);
    setNotFound(false);
    setSearchNotice(null);
    setActiveCategory("الكل");
  }, [year, semester, period, classKey]);

  const className = CLASS_NAMES[classKey];
  const termContext = `${SEM_LABELS[semester]} · ${PERIOD_LABELS[period]} · ${YEAR_LABELS[year]}`;
  const exhibitionUrl = exhibitionSettings.exhibitionUrl || SMART_EXHIBITION_URL;

  const displayedPool = useMemo(() => {
    if (viewScope === "all") return allWorksPool;
    return classWorks.length > 0 ? classWorks : allWorksPool;
  }, [viewScope, classWorks, allWorksPool]);

  const filteredWorks = useMemo(() => {
    if (activeCategory === "الكل") return displayedPool;
    return displayedPool.filter((w) => w.category === activeCategory);
  }, [displayedPool, activeCategory]);

  const totalCheers = useMemo(
    () => displayedPool.reduce((sum, w) => sum + w.cheers, 0),
    [displayedPool]
  );

  const uniqueCreators = useMemo(
    () => new Set(displayedPool.map((w) => normalizeArabicText(w.studentName))).size,
    [displayedPool]
  );

  const foundWork = useMemo(() => {
    if (matchedWorks.length === 0) return null;
    return (
      matchedWorks.find((w) => w.id === selectedMatchId) ?? matchedWorks[0]
    );
  }, [matchedWorks, selectedMatchId]);

  const manualWorks = useMemo(
    () => classWorks.filter((w) => w.source !== "synced"),
    [classWorks]
  );

  function handleCreateWork(e: FormEvent) {
    e.preventDefault();
    const sName = studentName.trim();
    const pTitle = projectTitle.trim();
    if (!sName || !pTitle) return;

    const cleanUrl = projectUrl.trim();
    const safeUrl =
      cleanUrl && /^https?:\/\//i.test(cleanUrl) ? cleanUrl : undefined;

    onAddWork({
      id: `exh_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      studentName: sName,
      code:
        code.trim().toUpperCase() ||
        `E${Math.floor(100000 + Math.random() * 900000)}`,
      projectTitle: pTitle,
      category,
      description:
        description.trim() ||
        "عمل إبداعي رقمي متميز يوظّف مهارات اللغة العربية بأسلوب عصري تفاعلي.",
      projectUrl: safeUrl,
      cheers: 0,
      source: "manual",
      classKey,
      yearKey: year,
    });

    setStudentName("");
    setCode("");
    setProjectTitle("");
    setDescription("");
    setProjectUrl("");
  }

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    const raw = [firstNameQuery.trim(), fatherQuery.trim()]
      .filter(Boolean)
      .join(" ")
      .trim();
    if (!raw) return;

    if (raw.length < 3) {
      setMatchedWorks([]);
      setSelectedMatchId(null);
      setNotFound(false);
      setSearchNotice(
        "يرجى كتابة اسمكِ الأول واسم والدكِ أو العائلة (3 أحرف على الأقل)."
      );
      return;
    }

    const normQuery = normalizeArabicText(raw);

    const searchIn = (pool: ExhibitionWork[]) => {
      const exact = pool.filter((w) =>
        isExactStudentMatch(w.studentName, w.code, raw)
      );
      if (exact.length > 0) return exact;
      return pool.filter(
        (w) =>
          matchesStudentSearch(w.studentName, w.code, raw) ||
          normalizeArabicText(w.projectTitle).includes(normQuery)
      );
    };

    let matches = searchIn(classWorks);
    if (matches.length === 0) {
      matches = searchIn(allWorksPool);
    }

    if (matches.length === 0) {
      setMatchedWorks([]);
      setSelectedMatchId(null);
      setSearchNotice(null);
      setNotFound(true);
      return;
    }

    if (matches.length > 1 && !areWorksSameStudent(matches)) {
      setMatchedWorks([]);
      setSelectedMatchId(null);
      setNotFound(false);
      setSearchNotice(
        "يوجد أكثر من طالبة مطابقة؛ أضيفي اسم والدكِ أو العائلة في الخانة الثانية لتظهر شهادتكِ مباشرة."
      );
      return;
    }

    setNotFound(false);
    setSearchNotice(null);
    setMatchedWorks(matches);
    setSelectedMatchId(matches[0].id);
    confetti({
      particleCount: 95,
      spread: 75,
      colors: ["#D81B60", "#8B5CF6", "#D4AF37", "#F472B6"],
      origin: { y: 0.6 },
    });
  }

  async function handleOpenMediaPreview(work: ExhibitionWork) {
    if (!work.filePath) {
      setPreviewModal({
        title: work.projectTitle,
        studentName: work.studentName,
        mediaUrl: null,
        fallbackUrl: work.projectUrl || exhibitionUrl,
        loading: false,
      });
      return;
    }

    setPreviewModal({
      title: work.projectTitle,
      studentName: work.studentName,
      mediaUrl: null,
      fallbackUrl: work.projectUrl || exhibitionUrl,
      loading: true,
    });

    const signed = await resolveExhibitionMediaUrl(work.filePath);
    setPreviewModal({
      title: work.projectTitle,
      studentName: work.studentName,
      mediaUrl: signed,
      fallbackUrl: work.projectUrl || exhibitionUrl,
      loading: false,
    });
  }

  return (
    <div className="space-y-8">
      {/* Official Smart Virtual Exhibition Portal Card */}
      <section
        aria-label="بوابة المعرض الافتراضي الذكي الرسمية"
        className="bg-gradient-to-l from-pink-50 via-white to-purple-50 rounded-3xl p-6 md:p-8 border-2 border-pink-200 shadow-sm space-y-5"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <img
              src={SECTION_LOGOS.exhibition}
              alt="شعار المعرض الافتراضي الذكي"
              referrerPolicy="no-referrer"
              className="w-20 h-20 rounded-full object-contain bg-white p-1 border-2 border-goldWarm shadow-sm shrink-0"
            />
            <div className="space-y-1.5">
              <p className="text-xs font-extrabold text-pinkVibrant">
                الرابط المحفوظ للمعرض الأساسي · تحديث تلقائي للشهادات والإبداعات
              </p>
              <h2 className="text-xl md:text-2xl font-black text-mauveDeep">
                المعرض الافتراضي الذكي — بوابة التجوّل والعرض المباشر
              </h2>
              <p className="text-xs md:text-sm text-slate-600 leading-relaxed max-w-2xl">
                مربوط تلقائياً بالمعرض الأساسي؛ فور رفع الطالبات لأعمالهن واعتمادها تُحدّث هذه الصفحة وتصدر شهادات الإبداع والتميّز الرقمي تلقائياً.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              disabled={isSyncingExhibition}
              onClick={onSyncExhibitionNow}
              className="min-h-[44px] bg-white border border-pink-200 hover:border-pinkVibrant text-pinkVibrant font-extrabold px-4 py-2.5 rounded-2xl text-xs md:text-sm inline-flex items-center gap-2 transition whitespace-nowrap"
            >
              <RefreshCw
                className={`w-4 h-4 ${isSyncingExhibition ? "animate-spin" : ""}`}
              />
              <span>
                {isSyncingExhibition ? "جاري التحديث..." : "تحديث الأعمال"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowEmbed((prev) => !prev)}
              className="min-h-[44px] bg-white border border-purple-200 hover:border-mauveDeep text-mauveDeep font-extrabold px-4 py-2.5 rounded-2xl text-xs md:text-sm inline-flex items-center gap-2 transition whitespace-nowrap"
            >
              <MonitorPlay className="w-4 h-4 text-pinkVibrant" />
              <span>
                {showEmbed ? "إخفاء المعاينة المباشرة" : "معاينة المعرض هنا"}
              </span>
            </button>

            <a
              href={exhibitionUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] bg-gradient-to-l from-pinkVibrant to-mauveDeep hover:opacity-95 text-white font-extrabold px-5 py-2.5 rounded-2xl text-xs md:text-sm inline-flex items-center gap-2 shadow-sm transition whitespace-nowrap"
            >
              <ExternalLink className="w-4 h-4" />
              <span>زيارة المعرض الافتراضي الذكي</span>
            </a>

            {teacherOpen && (
              <a
                href={SMART_EXHIBITION_LOVABLE_PROJECT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] bg-amber-50 border border-amber-300 hover:bg-amber-100 text-amber-900 font-extrabold px-4 py-2.5 rounded-2xl text-xs md:text-sm inline-flex items-center gap-2 shadow-xs transition whitespace-nowrap"
              >
                <ExternalLink className="w-4 h-4 text-amber-700" />
                <span>مشروع المعرض في Lovable (للمعلمة)</span>
              </a>
            )}
          </div>
        </div>

        {showEmbed && (
          <div className="space-y-2 pt-2">
            <div className="w-full aspect-video rounded-2xl overflow-hidden border-2 border-purple-200 bg-white shadow-inner">
              <iframe
                src={exhibitionUrl}
                title="المعرض الافتراضي الذكي لإبداعات اللغة العربية الرقمية"
                className="w-full h-full border-0"
                loading="lazy"
                allowFullScreen
              />
            </div>
            <p className="text-xs text-slate-500 text-center">
              في حال عدم ظهور المعاينة داخل الإطار بسبب إعدادات المتصفح، يمكنكِ{" "}
              <a
                href={exhibitionUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-extrabold text-pinkVibrant underline hover:text-mauveDeep"
              >
                فتح المعرض الافتراضي الذكي في نافذة مستقلة
              </a>
              .
            </p>
          </div>
        )}
      </section>

      {/* KPIs */}
      <section
        aria-label="إحصاءات المعرض الافتراضي الذكي"
        className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums"
      >
        <div className="bg-white rounded-3xl p-5 border border-pink-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-pinkSoft text-pinkVibrant flex items-center justify-center shrink-0 border border-goldWarm/40">
            <Sparkles className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-bold text-slate-500">
              الأعمال المعتمدة والشهادات الصادرة
            </div>
            <div className="text-2xl font-black text-pinkVibrant">
              {displayedPool.length}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-purple-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-mauveSoft text-mauveDeep flex items-center justify-center shrink-0">
            <Palette className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-bold text-slate-500">
              المبدعات المشاركات
            </div>
            <div className="text-2xl font-black text-mauveDeep">
              {uniqueCreators}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-pink-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
            <Heart className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-bold text-slate-500">
              تفاعلات التشجيع والإعجاب
            </div>
            <div className="text-2xl font-black text-rose-600">
              {totalCheers}
            </div>
          </div>
        </div>
      </section>

      {/* Teacher Management for Smart Exhibition */}
      {teacherOpen && (
        <section
          id="teacher-panel"
          className="bg-white rounded-3xl shadow-md border-2 border-pink-300 p-6 md:p-8 space-y-6"
        >
          <div className="space-y-1 border-b border-pink-100 pb-4">
            <p className="text-xs font-extrabold text-pinkVibrant">
              لوحة تحكم المعلمة · المعرض الافتراضي الذكي
            </p>
            <h2 className="text-xl md:text-2xl font-black text-mauveDeep">
              إدارة ربط المعرض وإبداعات الطالبات في {className} ({termContext})
            </h2>
          </div>

          <CertificateTemplateSwitcher
            value={certTemplate}
            onChange={onChangeCertTemplate}
          />

          <ExhibitionSettingsCard
            settings={exhibitionSettings}
            syncedCount={syncedWorksCount}
            isSyncing={isSyncingExhibition}
            syncError={syncError}
            onUpdateSettings={onUpdateExhibitionSettings}
            onSyncNow={onSyncExhibitionNow}
          />

          <form
            onSubmit={handleCreateWork}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 bg-lavenderLight border border-purple-200 rounded-2xl p-4"
          >
            <input
              type="text"
              required
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              placeholder="اسم الطالبة المبدعة *"
              className="bg-white border border-purple-200 rounded-xl px-3.5 py-2.5 text-sm font-bold focus:outline-none focus:border-pinkVibrant"
            />
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="الرمز الوزاري (اختياري)"
              className="bg-white border border-purple-200 rounded-xl px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:border-pinkVibrant"
            />
            <select
              value={category}
              onChange={(e) =>
                setCategory(e.target.value as ExhibitionCategory)
              }
              className="bg-white border border-purple-200 rounded-xl px-3.5 py-2.5 text-sm font-bold text-mauveDeep focus:outline-none focus:border-pinkVibrant"
            >
              {EXHIBITION_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={projectTitle}
              onChange={(e) => setProjectTitle(e.target.value)}
              placeholder="عنوان العمل الإبداعي الرقمي *"
              className="bg-white border border-purple-200 rounded-xl px-3.5 py-2.5 text-sm font-bold focus:outline-none focus:border-pinkVibrant"
            />
            <input
              type="url"
              value={projectUrl}
              onChange={(e) => setProjectUrl(e.target.value)}
              placeholder={`رابط العمل (مثال: ${SMART_EXHIBITION_URL})`}
              className="bg-white border border-purple-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-pinkVibrant"
            />
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="وصف مختصر للإبداع الرقمي"
              className="bg-white border border-purple-200 rounded-xl px-3.5 py-2.5 text-sm font-bold focus:outline-none focus:border-pinkVibrant"
            />
            <div className="md:col-span-2 lg:col-span-3 flex justify-end">
              <button
                type="submit"
                className="min-h-[42px] bg-gradient-to-l from-pinkVibrant to-mauveDeep hover:opacity-95 text-white font-extrabold rounded-xl px-6 py-2.5 text-sm inline-flex items-center gap-2 shadow-sm transition"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة عمل يدوي إضافي للمعرض</span>
              </button>
            </div>
          </form>

          {manualWorks.length > 0 && (
            <div className="overflow-x-auto max-h-72 rounded-2xl border border-purple-200">
              <table className="w-full text-right text-sm border-collapse">
                <thead className="bg-gradient-to-l from-pinkVibrant to-mauveDeep text-white sticky top-0">
                  <tr>
                    <th className="p-3 font-bold">الطالبة</th>
                    <th className="p-3 font-bold">العمل الإبداعي</th>
                    <th className="p-3 font-bold">المسار الرقمي</th>
                    <th className="p-3 text-center font-bold">حذف</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-purple-100 bg-white">
                  {manualWorks.map((w) => (
                    <tr key={w.id} className="hover:bg-pink-50/40">
                      <td className="p-3 font-bold text-mauveDeep">
                        {w.studentName}
                      </td>
                      <td className="p-3 font-bold text-slate-800">
                        {w.projectTitle}
                      </td>
                      <td className="p-3 text-xs font-bold text-pinkVibrant">
                        {w.category}
                      </td>
                      <td className="p-3 text-center">
                        <button
                          type="button"
                          onClick={() => onDeleteWork(w.id)}
                          aria-label={`حذف ${w.projectTitle}`}
                          className="text-rose-600 hover:text-rose-800 p-1.5 rounded-lg hover:bg-rose-50 transition"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Virtual Exhibition Gallery */}
      <section className="bg-gradient-to-br from-pink-50 via-purple-50 to-white rounded-3xl p-6 md:p-8 border border-pink-200 shadow-sm space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2">
            <p className="text-xs font-bold text-pinkVibrant">
              المعرض الافتراضي الذكي لإبداعات الطالبات باللغة العربية الرقمية ·{" "}
              {termContext}
            </p>
            <h2 className="text-2xl md:text-3xl font-black text-mauveDeep">
              أجنحة الإبداع الرقمي —{" "}
              <span className="text-pinkVibrant">
                {viewScope === "all" || classWorks.length === 0
                  ? "جميع الفصول المربوطة"
                  : `الصف ${className}`}
              </span>
            </h2>
          </div>

          {allWorksPool.length > 0 && (
            <div className="inline-flex items-center gap-2 bg-white border border-purple-200 p-1 rounded-2xl shrink-0">
              <button
                type="button"
                onClick={() => setViewScope("class")}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition whitespace-nowrap ${
                  viewScope === "class" && classWorks.length > 0
                    ? "bg-gradient-to-l from-pinkVibrant to-mauveDeep text-white shadow-xs"
                    : "text-mauveDeep hover:bg-pinkSoft/60"
                }`}
              >
                الصف {className} ({classWorks.length})
              </button>
              <button
                type="button"
                onClick={() => setViewScope("all")}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition whitespace-nowrap ${
                  viewScope === "all" || classWorks.length === 0
                    ? "bg-gradient-to-l from-pinkVibrant to-mauveDeep text-white shadow-xs"
                    : "text-mauveDeep hover:bg-purple-50"
                }`}
              >
                جميع أعمال المعرض ({allWorksPool.length})
              </button>
            </div>
          )}
        </div>

        {/* Category Filter Bar */}
        <div
          role="tablist"
          aria-label="تصنيفات المعرض الافتراضي"
          className="flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeCategory === "الكل"}
            onClick={() => setActiveCategory("الكل")}
            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs md:text-sm transition whitespace-nowrap ${
              activeCategory === "الكل"
                ? "font-extrabold bg-gradient-to-l from-pinkVibrant to-mauveDeep text-white shadow-sm"
                : "font-bold bg-white border border-pink-200 text-mauveDeep hover:bg-pinkSoft/60"
            }`}
          >
            الكل ({displayedPool.length})
          </button>

          {EXHIBITION_CATEGORIES.map((cat) => {
            const count = displayedPool.filter((w) => w.category === cat).length;
            const isActive = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveCategory(cat)}
                className={`min-h-[40px] px-4 py-2 rounded-xl text-xs md:text-sm transition whitespace-nowrap inline-flex items-center gap-1.5 ${
                  isActive
                    ? "font-extrabold bg-gradient-to-l from-pinkVibrant to-mauveDeep text-white shadow-sm"
                    : "font-bold bg-white border border-purple-200 text-mauveDeep hover:bg-mauveSoft/60"
                }`}
              >
                {getCategoryIcon(cat)}
                <span>
                  {cat} ({count})
                </span>
              </button>
            );
          })}
        </div>

        {filteredWorks.length === 0 ? (
          <div className="bg-white border border-pink-200 rounded-2xl p-8 text-center space-y-3">
            <Sparkles className="w-10 h-10 text-pinkVibrant mx-auto" />
            <h3 className="font-extrabold text-lg text-mauveDeep">
              أجنحة المعرض الافتراضي الذكي — ({className})
            </h3>
            <p className="text-sm text-slate-600 max-w-xl mx-auto">
              {isSyncingExhibition
                ? "جاري جلب الأعمال المعتمدة من المعرض الأساسي وإصدار الشهادات تلقائياً..."
                : "ستُعرض إبداعات الطالبات الرقمية وشهادات الإبداع هنا فور اعتمادها في المعرض الأساسي."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredWorks.map((work) => {
              const resolvedClass = work.classKey ?? classKey;
              return (
                <article
                  key={work.id}
                  className="bg-white border border-pink-200 hover:border-pinkVibrant rounded-2xl p-5 flex flex-col justify-between gap-4 transition shadow-sm"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-pinkVibrant to-mauveRich text-white flex items-center justify-center shrink-0 border border-goldWarm/70">
                          {getCategoryIcon(work.category)}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[11px] font-extrabold text-pinkVibrant truncate">
                            {work.pavilionName || work.category}
                          </p>
                          <h3 className="font-black text-base md:text-lg text-mauveDeep leading-snug truncate">
                            {work.projectTitle}
                          </h3>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <p className="font-extrabold text-slate-700">
                        إبداع الطالبة:{" "}
                        <span className="text-pinkVibrant">
                          {work.studentName}
                        </span>
                      </p>
                      {(work.classKey || work.classRoomLabel) && (
                        <span className="font-bold text-mauveDeep bg-mauveSoft/70 px-2.5 py-0.5 rounded-lg">
                          {work.classKey
                            ? CLASS_NAMES[work.classKey]
                            : `فصل ${work.classRoomLabel}`}
                        </span>
                      )}
                    </div>

                    <p className="text-xs md:text-sm text-slate-600 leading-relaxed line-clamp-3">
                      {work.description}
                    </p>
                  </div>

                  <div className="space-y-2.5 pt-2 border-t border-purple-100">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onCheerWork(work.id)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-pinkSoft/70 hover:bg-pinkSoft text-pinkVibrant text-xs font-extrabold inline-flex items-center gap-1.5 transition tabular-nums"
                      >
                        <Heart className="w-3.5 h-3.5" />
                        <span>تشجيع ({work.cheers})</span>
                      </button>

                      {work.filePath ? (
                        <button
                          type="button"
                          onClick={() => handleOpenMediaPreview(work)}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-mauveSoft/70 hover:bg-mauveSoft text-mauveDeep text-xs font-extrabold inline-flex items-center gap-1.5 transition"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>معاينة العمل</span>
                        </button>
                      ) : (
                        work.projectUrl && (
                          <a
                            href={work.projectUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-mauveSoft/70 hover:bg-mauveSoft text-mauveDeep text-xs font-extrabold inline-flex items-center gap-1.5 transition"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>معاينة العمل</span>
                          </a>
                        )
                      )}
                    </div>

                    {canPreviewAllCerts ? (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenCertModal(
                            buildExhibitionCertificatePayload(work, certTemplate),
                            resolvedClass
                          )
                        }
                        className="min-h-[42px] w-full bg-gradient-to-l from-pinkVibrant to-mauveDeep hover:opacity-95 text-white font-extrabold py-2.5 px-4 rounded-xl text-xs md:text-sm transition inline-flex items-center justify-center gap-2 shadow-sm whitespace-nowrap"
                      >
                        <ScrollText className="w-4 h-4" />
                        <span>عرض وطباعة شهادة الإبداع الرقمي</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          document
                            .getElementById("exhibition-search-box")
                            ?.scrollIntoView({
                              behavior: "smooth",
                              block: "center",
                            });
                          window.setTimeout(() => {
                            document
                              .getElementById("exhibition-first-name-input")
                              ?.focus();
                          }, 320);
                        }}
                        className="min-h-[40px] w-full bg-pinkSoft/70 hover:bg-pinkSoft text-mauveDeep border border-pink-200 font-bold py-2 px-3 rounded-xl text-xs transition inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                      >
                        <ScrollText className="w-3.5 h-3.5 text-pinkVibrant" />
                        <span>استعلمي باسمكِ بالأسفل لتحميل شهادتكِ</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Private Search in Exhibition */}
      <section
        id="exhibition-search-box"
        className="bg-white rounded-3xl shadow-sm border border-purple-200 p-6 md:p-10 space-y-6"
      >
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <p className="text-xs font-extrabold text-mauveDeep inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-pinkVibrant" />
            <span>استعلام تلقائي مباشر · بدون تسجيل دخول</span>
          </p>
          <h2 className="text-2xl md:text-3xl font-black text-mauveDeep">
            استعلام المبدعة عن شهادة المعرض الافتراضي الذكي
          </h2>
          <p className="text-slate-600 text-sm md:text-base">
            أدخلي اسمكِ الأول واسم والدكِ أو العائلة لتظهر شهادة الإبداع الصادرة تلقائياً عن مشاركتكِ في المعرض الأساسي.
          </p>
        </div>

        <form
          onSubmit={handleSearch}
          className="max-w-2xl mx-auto grid grid-cols-1 sm:grid-cols-12 gap-3"
        >
          <input
            id="exhibition-first-name-input"
            type="text"
            required
            value={firstNameQuery}
            onChange={(e) => setFirstNameQuery(e.target.value)}
            placeholder="اسمكِ الأول (أو عنوان العمل)"
            className="sm:col-span-4 min-h-[48px] bg-lavenderLight border border-purple-200 focus:border-pinkVibrant rounded-2xl px-4 py-3 text-base font-bold text-slate-800 focus:outline-none"
          />
          <input
            type="text"
            value={fatherQuery}
            onChange={(e) => setFatherQuery(e.target.value)}
            placeholder="اسم الأب / العائلة"
            className="sm:col-span-4 min-h-[48px] bg-lavenderLight border border-purple-200 focus:border-pinkVibrant rounded-2xl px-4 py-3 text-base font-bold text-slate-800 focus:outline-none"
          />
          <button
            type="submit"
            className="sm:col-span-4 min-h-[48px] bg-gradient-to-l from-pinkVibrant to-mauveDeep hover:opacity-95 text-white font-extrabold px-6 py-3 rounded-2xl shadow-sm transition inline-flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Search className="w-4 h-4" />
            <span>عرض الشهادة</span>
          </button>
        </form>

        {searchNotice && (
          <div className="max-w-xl mx-auto bg-amber-50 border border-amber-200 rounded-2xl p-4 text-center text-sm font-bold text-amber-900">
            {searchNotice}
          </div>
        )}

        {notFound && (
          <div className="max-w-xl mx-auto bg-pink-50 border border-pink-200 rounded-2xl p-5 text-center text-sm font-bold text-pinkVibrant">
            لم يتم العثور على عمل مشارك مطابق في المعرض الافتراضي. تأكدي من اعتماد العمل في المعرض الأساسي ومن كتابة الاسم الأول واسم العائلة.
          </div>
        )}

        {foundWork && (() => {
          const resolvedCertClass = foundWork.classKey ?? classKey;
          const workPayload = buildExhibitionCertificatePayload(
            foundWork,
            certTemplate
          );
          return (
            <div className="max-w-3xl mx-auto space-y-4 pt-2">
              {matchedWorks.length > 1 && (
                <div className="bg-purple-50 border border-purple-200 rounded-2xl p-3.5 space-y-2">
                  <p className="text-xs font-extrabold text-mauveDeep">
                    لديكِ ({matchedWorks.length}) أعمال معتمدة في المعرض — اختاري العمل لعرض شهادته:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {matchedWorks.map((mw) => (
                      <button
                        key={mw.id}
                        type="button"
                        onClick={() => setSelectedMatchId(mw.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition ${
                          mw.id === foundWork.id
                            ? "bg-gradient-to-l from-pinkVibrant to-mauveDeep text-white shadow-xs"
                            : "bg-white border border-purple-200 text-mauveDeep hover:bg-pinkSoft/60"
                        }`}
                      >
                        {mw.projectTitle}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="bg-gradient-to-l from-pinkSoft to-mauveSoft border border-pink-300 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-white text-pinkVibrant flex items-center justify-center shrink-0 border border-goldWarm">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-black text-mauveDeep text-base md:text-lg">
                      أبدعتِ يا {foundWork.studentName}!
                    </h3>
                    <p className="text-xs md:text-sm text-slate-700">
                      عملكِ «{foundWork.projectTitle}» متألق ضمن{" "}
                      {foundWork.pavilionName || foundWork.category}.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      downloadCertificateImage(
                        workPayload,
                        year,
                        semester,
                        period,
                        resolvedCertClass
                      )
                    }
                    className="min-h-[42px] bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold px-4 py-2.5 rounded-xl text-sm shadow-sm inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    <Download className="w-4 h-4" />
                    <span>حفظ الشهادة</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenCertModal(workPayload, resolvedCertClass)
                    }
                    className="min-h-[42px] bg-gradient-to-l from-pinkVibrant to-mauveDeep text-white font-extrabold px-5 py-2.5 rounded-xl text-sm shadow-sm inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    <Printer className="w-4 h-4" />
                    <span>طباعة / PDF</span>
                  </button>
                </div>
              </div>

              <CertificateCard
                payload={workPayload}
                year={year}
                semester={semester}
                period={period}
                classKey={resolvedCertClass}
              />
            </div>
          );
        })()}
      </section>

      {/* Media Preview Modal */}
      {previewModal && (
        <div
          className="fixed inset-0 bg-purple-950/75 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`معاينة ${previewModal.title}`}
          onClick={() => setPreviewModal(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-3xl w-full p-5 shadow-2xl border-2 border-pink-200 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-pink-100 pb-3">
              <div>
                <h3 className="font-black text-lg text-mauveDeep">
                  {previewModal.title}
                </h3>
                <p className="text-xs font-bold text-pinkVibrant">
                  إبداع الطالبة: {previewModal.studentName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewModal(null)}
                aria-label="إغلاق"
                className="p-1.5 rounded-xl text-slate-500 hover:text-pinkVibrant hover:bg-pink-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {previewModal.loading ? (
              <div className="py-16 text-center text-sm font-bold text-mauveDeep">
                جاري تحميل معاينة العمل من المعرض الأساسي...
              </div>
            ) : previewModal.mediaUrl ? (
              <div className="rounded-2xl overflow-hidden bg-slate-50 border border-purple-100 max-h-[65vh] flex items-center justify-center">
                {/\.(mp4|webm|mov)(\?|$)/i.test(previewModal.mediaUrl) ? (
                  <video
                    src={previewModal.mediaUrl}
                    controls
                    className="max-h-[62vh] w-full"
                  />
                ) : /\.(mp3|wav|m4a|ogg)(\?|$)/i.test(previewModal.mediaUrl) ? (
                  <div className="p-8 w-full">
                    <audio
                      src={previewModal.mediaUrl}
                      controls
                      className="w-full"
                    />
                  </div>
                ) : /\.pdf(\?|$)/i.test(previewModal.mediaUrl) ? (
                  <iframe
                    src={previewModal.mediaUrl}
                    title={previewModal.title}
                    className="w-full h-[60vh] border-0"
                  />
                ) : (
                  <img
                    src={previewModal.mediaUrl}
                    alt={previewModal.title}
                    className="max-h-[62vh] w-auto object-contain"
                  />
                )}
              </div>
            ) : (
              <div className="py-10 text-center space-y-3">
                <p className="text-sm font-bold text-slate-600">
                  يمكنكِ استعراض تفاصيل العمل مباشرة عبر بوابة المعرض الأساسي.
                </p>
              </div>
            )}

            <div className="flex justify-end gap-2">
              {previewModal.fallbackUrl && (
                <a
                  href={previewModal.fallbackUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] bg-gradient-to-l from-pinkVibrant to-mauveDeep text-white font-extrabold px-4 py-2 rounded-xl text-xs md:text-sm inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>فتح في المعرض الأساسي</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => setPreviewModal(null)}
                className="min-h-[40px] bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-4 py-2 rounded-xl text-xs md:text-sm"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
