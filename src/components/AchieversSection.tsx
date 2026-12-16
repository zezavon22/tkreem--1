import confetti from "canvas-confetti";
import {
  Award,
  CheckCircle2,
  Copy,
  Crown,
  Download,
  Plus,
  Printer,
  ScrollText,
  Search,
  Sparkles,
  Trash2,
  UserPlus,
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  CLASS_NAMES,
  isExactStudentMatch,
  matchesStudentSearch,
  PERIOD_LABELS,
  SECTION_LOGOS,
  SEM_LABELS,
  YEAR_LABELS,
} from "../data/initialStudents";
import type {
  AchieverRecord,
  CertificatePayload,
  CertificateTemplateKey,
  ClassKey,
  PeriodKey,
  SemesterKey,
  StudentRecord,
  YearKey,
} from "../types/portal";
import { downloadCertificateImage } from "../utils/certificateDownload";
import { buildCertificateFromTemplate } from "../utils/certificateTemplates";
import { CertificateCard } from "./CertificateCard";
import { CertificateTemplateSwitcher } from "./CertificateTemplateSwitcher";

interface AchieversSectionProps {
  achievers: AchieverRecord[];
  allClassAchievers?: Record<ClassKey, AchieverRecord[]>;
  braahCertStudents: StudentRecord[];
  teacherOpen: boolean;
  canPreviewAllCerts: boolean;
  year: YearKey;
  semester: SemesterKey;
  period: PeriodKey;
  classKey: ClassKey;
  certTemplate: CertificateTemplateKey;
  onChangeCertTemplate: (next: CertificateTemplateKey) => void;
  onAddAchiever: (item: AchieverRecord) => void;
  onUpdateAchiever: (id: string, patch: Partial<AchieverRecord>) => void;
  onDeleteAchiever: (id: string) => void;
  onSyncFromBraah: () => void;
  onOpenCertModal: (payload: CertificatePayload, resolvedClassKey?: ClassKey) => void;
  onNotify: (msg: string) => void;
}

export function buildAchieverCertificatePayload(
  achiever: AchieverRecord,
  templateChoice: CertificateTemplateKey = "achievement"
): CertificatePayload {
  return buildCertificateFromTemplate({
    recipientName: achiever.name,
    code: achiever.code,
    section: "achievers",
    templateChoice,
    achiever,
  });
}

export function AchieversSection({
  achievers,
  allClassAchievers,
  braahCertStudents,
  teacherOpen,
  canPreviewAllCerts,
  year,
  semester,
  period,
  classKey,
  certTemplate,
  onChangeCertTemplate,
  onAddAchiever,
  onUpdateAchiever,
  onDeleteAchiever,
  onSyncFromBraah,
  onOpenCertModal,
  onNotify,
}: AchieversSectionProps) {
  const [firstNameQuery, setFirstNameQuery] = useState("");
  const [fatherQuery, setFatherQuery] = useState("");
  const [searchedMatch, setSearchedMatch] = useState<{
    id: string;
    classKey: ClassKey;
  } | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [searchNotice, setSearchNotice] = useState<string | null>(null);

  const [newName, setNewName] = useState("");
  const [newCode, setNewCode] = useState("");
  const [newTrack, setNewTrack] = useState("الدرجة الكاملة في اللغة العربية");
  const [newScoreLabel, setNewScoreLabel] = useState("100 / 100");
  const [newPercentage, setNewPercentage] = useState("100");

  useEffect(() => {
    setFirstNameQuery("");
    setFatherQuery("");
    setSearchedMatch(null);
    setNotFound(false);
    setSearchNotice(null);
  }, [year, semester, period, classKey]);

  const className = CLASS_NAMES[classKey];
  const termContext = `${SEM_LABELS[semester]} · ${PERIOD_LABELS[period]} · ${YEAR_LABELS[year]}`;

  const avgPercentage = useMemo(() => {
    if (achievers.length === 0) return "0.0";
    const sum = achievers.reduce((acc, item) => acc + item.percentage, 0);
    return (sum / achievers.length).toFixed(1);
  }, [achievers]);

  const topPercentage = useMemo(() => {
    if (achievers.length === 0) return "0";
    return Math.max(...achievers.map((a) => a.percentage)).toString();
  }, [achievers]);

  const resolvedPool = useMemo(() => {
    const base: Record<ClassKey, AchieverRecord[]> = {
      "2-6": allClassAchievers?.["2-6"] ?? (classKey === "2-6" ? achievers : []),
      "2-5": allClassAchievers?.["2-5"] ?? (classKey === "2-5" ? achievers : []),
      "2-4": allClassAchievers?.["2-4"] ?? (classKey === "2-4" ? achievers : []),
    };
    base[classKey] = achievers;
    return base;
  }, [allClassAchievers, achievers, classKey]);

  const foundResult = useMemo(() => {
    if (!searchedMatch) return null;
    const list = resolvedPool[searchedMatch.classKey] ?? [];
    const item = list.find((a) => a.id === searchedMatch.id);
    if (!item) return null;
    return { achiever: item, classKey: searchedMatch.classKey };
  }, [searchedMatch, resolvedPool]);

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    const raw = [firstNameQuery.trim(), fatherQuery.trim()]
      .filter(Boolean)
      .join(" ")
      .trim();
    if (!raw) return;

    if (raw.length < 3) {
      setSearchedMatch(null);
      setNotFound(false);
      setSearchNotice(
        "يرجى كتابة اسمكِ الأول واسم والدكِ أو العائلة (3 أحرف على الأقل)."
      );
      return;
    }

    const searchOrder: ClassKey[] = [
      classKey,
      ...(["2-6", "2-5", "2-4"] as ClassKey[]).filter((c) => c !== classKey),
    ];

    const allTagged: Array<{ item: AchieverRecord; cls: ClassKey }> = [];
    for (const cls of searchOrder) {
      for (const item of resolvedPool[cls] ?? []) {
        allTagged.push({ item, cls });
      }
    }

    const exactMatches = allTagged.filter(({ item }) =>
      isExactStudentMatch(item.name, item.code, raw)
    );
    const matches =
      exactMatches.length > 0
        ? exactMatches
        : allTagged.filter(({ item }) =>
            matchesStudentSearch(item.name, item.code, raw)
          );

    if (matches.length === 0) {
      setSearchedMatch(null);
      setSearchNotice(null);
      setNotFound(true);
      return;
    }

    if (matches.length > 1) {
      const firstMatch = matches[0].item;
      const normFirst = firstMatch.name.trim().split(/\s+/).slice(0, 2).join(" ");
      const sameStudent = matches.every(
        ({ item }) =>
          item.code.toLowerCase() === firstMatch.code.toLowerCase() ||
          item.name.trim().split(/\s+/).slice(0, 2).join(" ") === normFirst
      );
      if (!sameStudent) {
        setSearchedMatch(null);
        setNotFound(false);
        setSearchNotice(
          "توجد أكثر من طالبة مطابقة؛ أضيفي اسم والدكِ أو العائلة في الخانة الثانية لتظهر نتيجتكِ مباشرة."
        );
        return;
      }
    }

    const chosen = matches[0];
    setNotFound(false);
    setSearchNotice(null);
    setSearchedMatch({ id: chosen.item.id, classKey: chosen.cls });
    confetti({
      particleCount: 95,
      spread: 75,
      colors: ["#D81B60", "#8B5CF6", "#D4AF37", "#F472B6"],
      origin: { y: 0.6 },
    });
  }

  function handleCreateAchiever(e: FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;

    const code =
      newCode.trim().toUpperCase() ||
      `A${Math.floor(100000 + Math.random() * 900000)}`;
    const pct = Math.min(100, Math.max(0, parseFloat(newPercentage) || 100));

    onAddAchiever({
      id: `ach_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      code,
      track: newTrack.trim() || "التفوق في اللغة العربية",
      scoreLabel: newScoreLabel.trim() || `${pct}%`,
      percentage: pct,
    });

    setNewName("");
    setNewCode("");
  }

  function handleCopyAchieversPraise() {
    if (achievers.length === 0) {
      onNotify("لا توجد متفوقات مضافات في هذه الفترة حالياً");
      return;
    }
    const list = achievers
      .map((a, i) => `${i + 1}. ${a.name} — ${a.track} (${a.percentage}%)`)
      .join("\n");
    const msg = `👑 لوحة تكريم المتفوقات في اللغة العربية — الصف (${className}) 👑\n(${termContext})\n\nنبارك لطالباتنا المتفوقات:\n${list}\n\nمعلمة اللغة العربية: أ. بسمة الردادي · قائدة المدرسة: أ. منال رحيم`;

    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(msg).then(
        () => onNotify("تم نسخ قائمة المتفوقات لنشرها في Teams"),
        () => onNotify("تعذر النسخ التلقائي للحافظة")
      );
    }
  }

  return (
    <div className="space-y-8">
      {/* KPIs */}
      <section
        aria-label="إحصاءات قسم المتفوقات"
        className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums"
      >
        <div className="bg-white rounded-3xl p-5 border border-pink-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-pinkSoft text-pinkVibrant flex items-center justify-center shrink-0 border border-goldWarm/40">
            <Crown className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-bold text-slate-500">
              المتفوقات المكرّمات
            </div>
            <div className="text-2xl font-black text-pinkVibrant">
              {achievers.length}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-purple-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-mauveSoft text-mauveDeep flex items-center justify-center shrink-0">
            <Award className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-bold text-slate-500">
              متوسط نسبة التفوق
            </div>
            <div className="text-2xl font-black text-mauveDeep">
              {avgPercentage}%
            </div>
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-pink-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-fuchsia-100 text-fuchsia-700 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-bold text-slate-500">
              أعلى معدل تفوق
            </div>
            <div className="text-2xl font-black text-fuchsia-700">
              {topPercentage}%
            </div>
          </div>
        </div>
      </section>

      {/* Teacher Management for Achievers */}
      {teacherOpen && (
        <section
          id="teacher-panel"
          className="bg-white rounded-3xl shadow-md border-2 border-pink-300 p-6 md:p-8 space-y-6"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-pink-100 pb-4">
            <div className="space-y-1">
              <p className="text-xs font-extrabold text-pinkVibrant">
                لوحة تحكم المعلمة · قسم تكريم المتفوقات
              </p>
              <h2 className="text-xl md:text-2xl font-black text-mauveDeep">
                إدارة قائمة المتفوقات في {className} ({termContext})
              </h2>
            </div>

            {braahCertStudents.length > 0 && (
              <button
                type="button"
                onClick={onSyncFromBraah}
                className="min-h-[42px] bg-gradient-to-l from-pinkVibrant to-mauveDeep hover:opacity-95 text-white px-4 py-2 rounded-xl text-xs md:text-sm font-bold inline-flex items-center gap-2 shadow-sm transition whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4" />
                <span>
                  استيراد المتفوقات من قسم براعة ({braahCertStudents.length})
                </span>
              </button>
            )}
          </div>

          <CertificateTemplateSwitcher
            value={certTemplate}
            onChange={onChangeCertTemplate}
          />

          <form
            onSubmit={handleCreateAchiever}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 bg-lavenderLight border border-purple-200 rounded-2xl p-4"
          >
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="اسم الطالبة المتفوقة *"
              className="lg:col-span-2 bg-white border border-purple-200 rounded-xl px-3.5 py-2.5 text-sm font-bold focus:outline-none focus:border-pinkVibrant"
            />
            <input
              type="text"
              value={newCode}
              onChange={(e) => setNewCode(e.target.value)}
              placeholder="الرمز الوزاري (اختياري)"
              className="bg-white border border-purple-200 rounded-xl px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:border-pinkVibrant"
            />
            <input
              type="text"
              value={newTrack}
              onChange={(e) => setNewTrack(e.target.value)}
              placeholder="مسار التفوق"
              className="bg-white border border-purple-200 rounded-xl px-3.5 py-2.5 text-sm font-bold focus:outline-none focus:border-pinkVibrant"
            />
            <input
              type="text"
              value={newScoreLabel}
              onChange={(e) => setNewScoreLabel(e.target.value)}
              placeholder="الدرجة (مثال 100/100)"
              className="bg-white border border-purple-200 rounded-xl px-3.5 py-2.5 text-sm font-bold focus:outline-none focus:border-pinkVibrant"
            />
            <div className="flex gap-2">
              <input
                type="number"
                min={0}
                max={100}
                step="0.1"
                value={newPercentage}
                onChange={(e) => setNewPercentage(e.target.value)}
                placeholder="%"
                className="w-20 bg-white border border-purple-200 rounded-xl px-2.5 py-2.5 text-sm font-bold text-center focus:outline-none focus:border-pinkVibrant"
              />
              <button
                type="submit"
                className="flex-1 bg-pinkVibrant hover:bg-pink-700 text-white font-extrabold rounded-xl px-4 py-2.5 text-sm inline-flex items-center justify-center gap-1.5 transition"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة</span>
              </button>
            </div>
          </form>

          {achievers.length > 0 && (
            <div className="overflow-x-auto max-h-80 rounded-2xl border border-purple-200">
              <table className="w-full text-right text-sm border-collapse tabular-nums">
                <thead className="bg-gradient-to-l from-pinkVibrant to-mauveDeep text-white sticky top-0">
                  <tr>
                    <th className="p-3 font-bold">اسم الطالبة</th>
                    <th className="p-3 font-bold">الرمز</th>
                    <th className="p-3 font-bold">مسار التفوق</th>
                    <th className="p-3 text-center font-bold">الدرجة</th>
                    <th className="p-3 text-center font-bold">النسبة %</th>
                    <th className="p-3 text-center font-bold">إجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-purple-100 bg-white">
                  {achievers.map((item) => (
                    <tr key={item.id} className="hover:bg-pink-50/40">
                      <td className="p-3 font-bold">
                        {item.isAutoExhibition ? (
                          <span className="font-bold text-mauveDeep">
                            {item.name}
                          </span>
                        ) : (
                          <input
                            type="text"
                            value={item.name}
                            onChange={(e) =>
                              onUpdateAchiever(item.id, { name: e.target.value })
                            }
                            className="bg-transparent border-b border-transparent focus:border-pinkVibrant focus:outline-none w-full font-bold"
                          />
                        )}
                      </td>
                      <td className="p-3 font-mono text-xs text-slate-500">
                        {item.code}
                      </td>
                      <td className="p-3">
                        {item.isAutoExhibition ? (
                          <span className="text-xs font-bold text-pinkVibrant">
                            {item.track}
                          </span>
                        ) : (
                          <input
                            type="text"
                            value={item.track}
                            onChange={(e) =>
                              onUpdateAchiever(item.id, { track: e.target.value })
                            }
                            className="bg-transparent border-b border-transparent focus:border-pinkVibrant focus:outline-none w-full text-xs font-bold text-slate-700"
                          />
                        )}
                      </td>
                      <td className="p-3 text-center font-bold text-mauveDeep">
                        {item.scoreLabel}
                      </td>
                      <td className="p-3 text-center font-bold text-pinkVibrant">
                        {item.percentage}%
                      </td>
                      <td className="p-3 text-center">
                        {item.isAutoExhibition ? (
                          <span className="text-[11px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-lg whitespace-nowrap">
                            مربوطة تلقائياً
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onDeleteAchiever(item.id)}
                            aria-label={`حذف ${item.name}`}
                            className="text-rose-600 hover:text-rose-800 p-1.5 rounded-lg hover:bg-rose-50 transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Honor Board */}
      <section className="bg-gradient-to-br from-pink-50 via-purple-50 to-white rounded-3xl p-6 md:p-8 border border-pink-200 shadow-sm space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <img
              src={SECTION_LOGOS.achievers}
              alt="شعار قسم تكريم المتفوقات في اللغة العربية"
              referrerPolicy="no-referrer"
              className="w-20 h-20 rounded-full object-contain bg-white p-1 border-2 border-goldWarm shadow-sm shrink-0"
            />
            <div className="space-y-1.5">
              <p className="text-xs font-bold text-pinkVibrant">
                تكريم المتفوقات في اللغة العربية · {termContext}
              </p>
              <h2 className="text-2xl md:text-3xl font-black text-mauveDeep">
                منصة تكريم متفوقات{" "}
                <span className="text-pinkVibrant">{className}</span>
              </h2>
            </div>
          </div>

          {canPreviewAllCerts && (
            <button
              type="button"
              onClick={handleCopyAchieversPraise}
              className="min-h-[44px] bg-gradient-to-l from-pinkVibrant to-mauveDeep hover:opacity-95 text-white font-extrabold px-5 py-2.5 rounded-2xl text-sm inline-flex items-center justify-center gap-2 shadow-sm transition shrink-0 whitespace-nowrap"
            >
              <Copy className="w-4 h-4" />
              <span>نسخ قائمة المتفوقات لـ Teams</span>
            </button>
          )}
        </div>

        {achievers.length === 0 ? (
          <div className="bg-white border border-pink-200 rounded-2xl p-8 text-center space-y-3">
            <Crown className="w-10 h-10 text-pinkVibrant mx-auto" />
            <h3 className="font-extrabold text-lg text-mauveDeep">
              قائمة متفوقات ({className} · {PERIOD_LABELS[period]})
            </h3>
            <p className="text-sm text-slate-600 max-w-xl mx-auto">
              {canPreviewAllCerts
                ? "افتحي «لوحة المعلمة» بالأعلى لإضافة أسماء المتفوقات يدوياً أو استيراد المتفوقات المكرّمات مباشرة من قسم مشاريع براعة."
                : "ستظهر أسماء المتفوقات المكرّمات وشهادات التفوق هنا فور اعتمادها من قِبل معلمة اللغة العربية."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {achievers.map((item, idx) => (
              <article
                key={item.id}
                className="bg-white border border-pink-200 hover:border-pinkVibrant rounded-2xl p-5 flex flex-col justify-between gap-4 transition shadow-sm"
              >
                <div className="flex items-start gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-pinkVibrant to-mauveRich text-white flex items-center justify-center shadow-sm float-badge shrink-0 border border-goldWarm/70">
                    <Crown className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-pinkVibrant">
                      وسام التفوق #{idx + 1}
                    </p>
                    <h3 className="font-black text-lg text-mauveDeep leading-tight truncate">
                      {item.name}
                    </h3>
                    <p className="text-xs text-slate-600 font-bold mt-0.5 truncate">
                      {item.track}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-b border-purple-100 py-2.5 text-xs font-extrabold tabular-nums">
                  <span className="text-mauveDeep">
                    النتيجة: {item.scoreLabel}
                  </span>
                  <span aria-hidden="true" className="text-pink-300">
                    ·
                  </span>
                  <span className="text-pinkVibrant">
                    المعدل: {item.percentage}%
                  </span>
                </div>

                {canPreviewAllCerts ? (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenCertModal(
                        buildAchieverCertificatePayload(item, certTemplate),
                        classKey
                      )
                    }
                    className="min-h-[42px] w-full bg-gradient-to-l from-pinkVibrant to-mauveDeep hover:opacity-95 text-white font-extrabold py-2.5 px-4 rounded-xl text-xs md:text-sm transition inline-flex items-center justify-center gap-2 shadow-sm whitespace-nowrap"
                  >
                    <ScrollText className="w-4 h-4" />
                    <span>عرض وطباعة شهادة التفوق</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      document
                        .getElementById("achievers-search-box")
                        ?.scrollIntoView({ behavior: "smooth", block: "center" });
                      window.setTimeout(() => {
                        document
                          .getElementById("achiever-first-name-input")
                          ?.focus();
                      }, 320);
                    }}
                    className="min-h-[40px] w-full bg-pinkSoft/70 hover:bg-pinkSoft text-mauveDeep border border-pink-200 font-bold py-2 px-3 rounded-xl text-xs transition inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <ScrollText className="w-3.5 h-3.5 text-pinkVibrant" />
                    <span>استعلمي باسمكِ بالأسفل لتحميل شهادتكِ</span>
                  </button>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Private Search Portal */}
      <section
        id="achievers-search-box"
        className="bg-white rounded-3xl shadow-sm border border-purple-200 p-6 md:p-10 space-y-6"
      >
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <h2 className="text-2xl md:text-3xl font-black text-mauveDeep">
            استعلام الطالبة عن شهادة التفوق (بدون تسجيل دخول)
          </h2>
          <p className="text-slate-600 text-sm md:text-base">
            أدخلي اسمكِ الأول واسم والدكِ أو العائلة لتظهر شهادتكِ وطباعتها مباشرة.
          </p>
        </div>

        <form
          onSubmit={handleSearch}
          className="max-w-2xl mx-auto grid grid-cols-1 sm:grid-cols-12 gap-3"
        >
          <input
            id="achiever-first-name-input"
            type="text"
            required
            value={firstNameQuery}
            onChange={(e) => setFirstNameQuery(e.target.value)}
            placeholder="اسمكِ الأول (مثلاً: مريم)"
            className="sm:col-span-4 min-h-[48px] bg-lavenderLight border border-purple-200 focus:border-pinkVibrant rounded-2xl px-4 py-3 text-base font-bold text-slate-800 focus:outline-none"
          />
          <input
            type="text"
            value={fatherQuery}
            onChange={(e) => setFatherQuery(e.target.value)}
            placeholder="اسم الأب / العائلة (مثلاً: الرفاعي)"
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
            لم يتم العثور على الطالبة ضمن قائمة المتفوقات في الفصول الثلاثة ({PERIOD_LABELS[period]}).
          </div>
        )}

        {foundResult && (() => {
          const { achiever: foundAchiever, classKey: resolvedClass } = foundResult;
          const resolvedClassName = CLASS_NAMES[resolvedClass];
          const achieverPayload = buildAchieverCertificatePayload(
            foundAchiever,
            certTemplate
          );
          return (
            <div className="max-w-3xl mx-auto space-y-4 pt-2">
              <div className="bg-gradient-to-l from-pinkSoft to-mauveSoft border border-pink-300 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-white text-pinkVibrant flex items-center justify-center shrink-0 border border-goldWarm">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-black text-mauveDeep text-base md:text-lg">
                      تهانينا يا {foundAchiever.name}!
                    </h3>
                    <p className="text-xs md:text-sm text-slate-700">
                      تم تكريمكِ ضمن متفوقات الصف{" "}
                      <span className="font-extrabold text-pinkVibrant">
                        {resolvedClassName}
                      </span>{" "}
                      في مسار {foundAchiever.track}.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      downloadCertificateImage(
                        achieverPayload,
                        year,
                        semester,
                        period,
                        resolvedClass
                      )
                    }
                    className="min-h-[42px] bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold px-4 py-2.5 rounded-xl text-sm shadow-sm inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    <Download className="w-4 h-4" />
                    <span>حفظ الشهادة</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenCertModal(achieverPayload, resolvedClass)}
                    className="min-h-[42px] bg-gradient-to-l from-pinkVibrant to-mauveDeep text-white font-extrabold px-5 py-2.5 rounded-xl text-sm shadow-sm inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    <Printer className="w-4 h-4" />
                    <span>طباعة / PDF</span>
                  </button>
                </div>
              </div>

              <CertificateCard
                payload={achieverPayload}
                year={year}
                semester={semester}
                period={period}
                classKey={resolvedClass}
              />
            </div>
          );
        })()}
      </section>
    </div>
  );
}
