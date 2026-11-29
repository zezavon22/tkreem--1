import confetti from "canvas-confetti";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  Lightbulb,
  Printer,
  Search,
  Sparkles,
  XCircle,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import {
  CLASS_NAMES,
  isExactStudentMatch,
  matchesStudentSearch,
  normalizeArabicText,
  PERIOD_LABELS,
  SEM_LABELS,
  TOPICS_LIST,
} from "../data/initialStudents";
import type {
  CertificatePayload,
  CertificateTemplateKey,
  ClassKey,
  ExhibitionWork,
  PeriodKey,
  SemesterKey,
  StudentRecord,
  YearKey,
} from "../types/portal";
import { downloadCertificateImage } from "../utils/certificateDownload";
import { buildCertificateFromTemplate } from "../utils/certificateTemplates";
import { CertificateCard } from "./CertificateCard";

interface StudentPortalProps {
  students: StudentRecord[];
  allClassStudents: Record<ClassKey, StudentRecord[]>;
  allExhibitionWorks?: ExhibitionWork[];
  year: YearKey;
  semester: SemesterKey;
  period: PeriodKey;
  classKey: ClassKey;
  certTemplate: CertificateTemplateKey;
  onOpenCertModal: (student: StudentRecord, resolvedClassKey?: ClassKey) => void;
  onOpenCustomCertModal?: (
    payload: CertificatePayload,
    resolvedClassKey?: ClassKey
  ) => void;
}

export function StudentPortal({
  students,
  allClassStudents,
  allExhibitionWorks = [],
  year,
  semester,
  period,
  classKey,
  certTemplate,
  onOpenCertModal,
  onOpenCustomCertModal,
}: StudentPortalProps) {
  const [firstNameQuery, setFirstNameQuery] = useState("");
  const [fatherQuery, setFatherQuery] = useState("");
  const [searchedResult, setSearchedResult] = useState<{
    code: string;
    classKey: ClassKey;
  } | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [searchNotice, setSearchNotice] = useState<string | null>(null);

  // Reset lookup result cleanly when switching year / semester / period / class
  useEffect(() => {
    setFirstNameQuery("");
    setFatherQuery("");
    setSearchedResult(null);
    setNotFound(false);
    setSearchNotice(null);
  }, [year, semester, period, classKey]);

  const foundClassKey = searchedResult ? searchedResult.classKey : classKey;
  const foundStudent = searchedResult
    ? (allClassStudents[searchedResult.classKey] ?? students).find(
        (st) => st.code === searchedResult.code
      ) ?? null
    : null;

  const attachedExhibitionWorks = foundStudent
    ? allExhibitionWorks.filter((w) => {
        if (w.code.toLowerCase() === foundStudent.code.toLowerCase()) return true;
        const sTokens = normalizeArabicText(foundStudent.name)
          .split(/\s+/)
          .filter((t) => t.length > 1 && t !== "بن" && t !== "بنت");
        const wTokens = normalizeArabicText(w.studentName)
          .split(/\s+/)
          .filter((t) => t.length > 1 && t !== "بن" && t !== "بنت");
        if (sTokens.length < 2 || wTokens.length < 2) return false;
        const sFirst = sTokens[0].replace(/^ال/, "");
        const sLast = sTokens[sTokens.length - 1].replace(/^ال/, "");
        const wFirst = wTokens[0].replace(/^ال/, "");
        const wLast = wTokens[wTokens.length - 1].replace(/^ال/, "");
        return sFirst === wFirst && sLast === wLast;
      })
    : [];

  const className = CLASS_NAMES[classKey];

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    const raw = [firstNameQuery.trim(), fatherQuery.trim()]
      .filter(Boolean)
      .join(" ")
      .trim();
    if (!raw) return;

    if (raw.length < 3) {
      setSearchedResult(null);
      setNotFound(false);
      setSearchNotice(
        "يرجى كتابة اسمكِ واسم والدكِ أو العائلة (3 أحرف على الأقل) لتظهر نتيجتكِ مباشرة."
      );
      return;
    }

    const searchPoolOrder: ClassKey[] = [
      classKey,
      ...(["2-6", "2-5", "2-4"] as ClassKey[]).filter((c) => c !== classKey),
    ];

    const activePool = allClassStudents[classKey] ?? students;
    const activeExact = activePool.filter((st) =>
      isExactStudentMatch(st.name, st.code, raw)
    );
    const activeMatches =
      activeExact.length > 0
        ? activeExact
        : activePool.filter((st) =>
            matchesStudentSearch(st.name, st.code, raw)
          );

    let resolvedMatches: Array<{ student: StudentRecord; cls: ClassKey }> =
      activeMatches.map((student) => ({ student, cls: classKey }));

    // If not found in currently selected class, automatically look across the other classes
    if (resolvedMatches.length === 0) {
      const otherCandidates: Array<{ student: StudentRecord; cls: ClassKey }> = [];
      const otherExact: Array<{ student: StudentRecord; cls: ClassKey }> = [];

      for (const cls of searchPoolOrder.slice(1)) {
        const list = allClassStudents[cls] ?? [];
        for (const st of list) {
          if (isExactStudentMatch(st.name, st.code, raw)) {
            otherExact.push({ student: st, cls });
          } else if (matchesStudentSearch(st.name, st.code, raw)) {
            otherCandidates.push({ student: st, cls });
          }
        }
      }

      resolvedMatches = otherExact.length > 0 ? otherExact : otherCandidates;
    }

    if (resolvedMatches.length === 0) {
      setSearchedResult(null);
      setSearchNotice(null);
      setNotFound(true);
      return;
    }

    if (resolvedMatches.length > 1) {
      setSearchedResult(null);
      setNotFound(false);
      setSearchNotice(
        "توجد أكثر من طالبة بهذا الاسم؛ أضيفي اسم والدكِ أو العائلة في الخانة الثانية لتظهر نتيجتكِ وحدكِ مباشرة."
      );
      return;
    }

    const chosen = resolvedMatches[0];
    setNotFound(false);
    setSearchNotice(null);
    setSearchedResult({ code: chosen.student.code, classKey: chosen.cls });

    if (chosen.student.cert) {
      confetti({
        particleCount: 95,
        spread: 75,
        colors: ["#D81B60", "#8B5CF6", "#D4AF37", "#F472B6"],
        origin: { y: 0.6 },
      });
    }
  }

  function renderFollowUpCard(student: StudentRecord, resolvedClassKey: ClassKey) {
    const resolvedClassName = CLASS_NAMES[resolvedClassKey];
    const topicKeys =
      Object.keys(student.topics || {}).length > 0
        ? Object.keys(student.topics)
        : [...TOPICS_LIST];

    const missingList =
      student.missingTopics && student.missingTopics.length > 0
        ? student.missingTopics
        : topicKeys.filter((t) => !student.topics || (student.topics[t] || 0) === 0);

    const lateList = student.lateTopics || [];

    let adviceTitle = "بطاقة متابعة الإنجاز في مسرّعات القراءة";
    let adviceBody = "";

    if (student.completed === 0) {
      adviceTitle = "تنبيه عاجل: لم يُرصد لكِ أي تسليم صحيح حتى الآن";
      adviceBody =
        "ابنتي الغالية، رصيدكِ الحالي (0 / 25 درجة). بادري بالدخول إلى منصة Microsoft Teams وإتمام القراءة الصوتية للموضوعات الخمسة والضغط على زر (تسليم / Turn in) قبل إغلاق الرصد النهائي.";
    } else if (missingList.length > 0) {
      adviceTitle = `تبقّى لكِ ${missingList.length} ${
        missingList.length === 1 ? "موضوع واحد فقط" : "موضوعات"
      } لإكمال الدرجة الكاملة`;
      adviceBody = `أحسنتِ فيما أنجزتِه! لإكمال رصيدكِ إلى (25 / 25)، أتمّي قراءة: ${missingList.join(
        "، "
      )} في منصة Teams، ولا تنسي الضغط على زر (تسليم / Turn in) بعد التسجيل.`;
    } else if (student.lateCount > 0 && student.avgAcc >= 80) {
      adviceTitle = "أداء قرائي متقن (25/25) — تنبيه حول موعد التسليم";
      adviceBody = `ما شاء الله! أتممتِ جميع الموضوعات بدقة عالية (${student.avgAcc}%)، ولكن وجود تأخر في تسليم (${student.lateCount}) ${
        student.lateCount === 1 ? "موضوع" : "موضوعات"
      } حال دون ترشحكِ لشهادة التفوق في هذه الفترة. احرصي على التسليم في الوقت المحدد في المهام القادمة لتنالي الشهادة بإذن الله.`;
    } else {
      adviceTitle = "أتممتِ جميع الموضوعات (25/25) — نطمح لرفع دقة القراءة";
      adviceBody = `نشكر لكِ إتمام الموضوعات الخمسة. متوسط دقتكِ الحالي (${student.avgAcc}%)؛ ندعوكِ في المرات القادمة للاستماع للنموذج الصوتي قبل التسجيل والتمهّل في نطق الحركات والالتزام بالموعد المحدد للوصول إلى قائمة التكريم (80% فأعلى مع 0 تأخير).`;
    }

    return (
      <div className="max-w-3xl mx-auto bg-gradient-to-br from-pink-50/70 via-white to-purple-50/70 border border-pink-200 rounded-3xl p-6 md:p-8 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-pink-100 pb-4">
          <div className="space-y-1">
            <p className="text-xs font-extrabold text-pinkVibrant">
              {adviceTitle}
            </p>
            <h3 className="text-2xl font-black text-mauveDeep">{student.name}</h3>
            <p className="text-xs text-slate-500 font-medium">
              الصف: {resolvedClassName} · {SEM_LABELS[semester]} ({PERIOD_LABELS[period]}) · الرمز:{" "}
              <span className="font-mono">{student.code}</span>
            </p>
          </div>

          <div className="bg-white border border-pink-200 rounded-2xl px-5 py-3 text-center shrink-0 tabular-nums">
            <div className="text-xs font-bold text-slate-500">درجتكِ الحالية</div>
            <div className="text-3xl font-black text-pinkVibrant">
              {student.score}{" "}
              <span className="text-base font-bold text-slate-400">/ 25</span>
            </div>
            <div className="text-xs font-bold text-mauveDeep mt-0.5">
              متوسط الدقة: {student.avgAcc}% · التأخيرات: {student.lateCount}
            </div>
          </div>
        </div>

        <div className="bg-white border border-pink-200 rounded-2xl p-4 text-sm md:text-base text-slate-700 leading-relaxed">
          {adviceBody}
        </div>

        {(missingList.length > 0 || lateList.length > 0) && (
          <div className="flex flex-wrap gap-4 text-xs font-bold text-slate-700">
            {missingList.length > 0 && (
              <div>
                <span className="text-pinkVibrant font-extrabold">
                  الموضوعات الناقصة:{" "}
                </span>
                <span>{missingList.join("، ")}</span>
              </div>
            )}
            {lateList.length > 0 && (
              <div>
                <span className="text-mauveDeep font-extrabold">
                  الموضوعات المتأخرة:{" "}
                </span>
                <span>{lateList.join("، ")}</span>
              </div>
            )}
          </div>
        )}

        <div className="space-y-3">
          <h4 className="font-extrabold text-sm text-mauveDeep">
            تفصيل إنجازكِ في الموضوعات الخمسة (5 درجات لكل موضوع):
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {topicKeys.map((topic) => {
              const acc = student.topics?.[topic] ?? 0;
              const isMissing = acc === 0;
              const isLate = lateList.includes(topic);
              const isWeak = acc > 0 && acc < 70;

              let cardStyle = "border-purple-200 bg-mauveSoft/40";
              let statusText = `مُنجز · دقة ${acc}%`;
              let textTone = "text-mauveDeep";

              if (isMissing) {
                cardStyle = "border-pink-300 bg-pinkSoft/60";
                statusText = "غير مُنجز (0 / 5)";
                textTone = "text-pinkVibrant";
              } else if (isWeak) {
                cardStyle = "border-amber-300 bg-amber-50/80";
                statusText = `مُنجز · دقة ${acc}% (تحتاج تحسين)`;
                textTone = "text-amber-800";
              }

              return (
                <div
                  key={topic}
                  className={`border ${cardStyle} rounded-2xl p-3.5 flex flex-col justify-between gap-2 text-right`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-xs md:text-sm text-slate-800">
                      {topic}
                    </span>
                    {isMissing ? (
                      <XCircle className="w-4 h-4 text-pinkVibrant shrink-0" />
                    ) : isWeak ? (
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-mauveDeep shrink-0" />
                    )}
                  </div>
                  <div className={`text-xs font-bold tabular-nums ${textTone}`}>
                    {statusText}
                  </div>
                  {isLate && (
                    <div className="text-[11px] font-extrabold text-pinkVibrant inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      <span>تسليم متأخر</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-mauveSoft/60 border border-purple-200 rounded-2xl p-3.5 text-xs text-mauveDeep font-bold flex items-center gap-2.5">
          <Lightbulb className="w-4 h-4 shrink-0 text-pinkVibrant" />
          <span>
            تذكير مهم: بعد الانتهاء من التسجيل الصوتي في مسرّعات القراءة بـ Teams، اضغطي دائماً على زر (تسليم / Turn in) لضمان رصد درجتكِ في الموعد المحدد.
          </span>
        </div>
      </div>
    );
  }

  return (
    <section
      id="student-portal"
      className="bg-white rounded-3xl shadow-sm border border-purple-200 p-6 md:p-10 space-y-6"
    >
      <div className="text-center max-w-2xl mx-auto space-y-2">
        <p className="text-xs font-extrabold text-mauveDeep inline-flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-pinkVibrant" />
          <span>استعلام مباشر للطالبات · بدون تسجيل دخول</span>
        </p>
        <h2 className="text-2xl md:text-3xl font-black text-mauveDeep">
          استعلمي عن تقييمكِ وشهادتكِ باسمكِ مباشرة
        </h2>
        <p className="text-slate-600 text-sm md:text-base">
          أدخلي <strong>اسمكِ الأول</strong> و<strong>اسم والدكِ أو العائلة</strong> فقط (بدون تسجيل دخول)، وستظهر بطاقة تقييمكِ أو شهادتكِ فوراً.
        </p>
      </div>

      <form
        onSubmit={handleSearch}
        className="max-w-2xl mx-auto grid grid-cols-1 sm:grid-cols-12 gap-3"
      >
        <div className="sm:col-span-4">
          <label htmlFor="student-first-name-input" className="sr-only">
            اسم الطالبة الأول
          </label>
          <input
            id="student-first-name-input"
            type="text"
            required
            value={firstNameQuery}
            onChange={(e) => setFirstNameQuery(e.target.value)}
            placeholder="اسمكِ الأول (مثلاً: مريم)"
            className="w-full min-h-[48px] bg-lavenderLight border border-purple-200 focus:border-pinkVibrant rounded-2xl px-4 py-3 text-base font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-pinkVibrant/25 transition"
          />
        </div>

        <div className="sm:col-span-4">
          <label htmlFor="student-father-name-input" className="sr-only">
            اسم الأب أو العائلة
          </label>
          <input
            id="student-father-name-input"
            type="text"
            value={fatherQuery}
            onChange={(e) => setFatherQuery(e.target.value)}
            placeholder="اسم الأب / العائلة (مثلاً: الرفاعي)"
            className="w-full min-h-[48px] bg-lavenderLight border border-purple-200 focus:border-pinkVibrant rounded-2xl px-4 py-3 text-base font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-pinkVibrant/25 transition"
          />
        </div>

        <button
          type="submit"
          className="sm:col-span-4 min-h-[48px] bg-gradient-to-l from-pinkVibrant to-mauveDeep hover:opacity-95 text-white font-extrabold px-6 py-3 rounded-2xl shadow-sm transition inline-flex items-center justify-center gap-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pinkVibrant whitespace-nowrap"
        >
          <Search className="w-4 h-4 shrink-0" />
          <span>عرض التقييم أو الشهادة</span>
        </button>
      </form>

      {searchNotice && (
        <div className="max-w-xl mx-auto bg-amber-50 border border-amber-200 rounded-2xl p-4 text-center text-sm font-bold text-amber-900">
          {searchNotice}
        </div>
      )}

      {notFound && (
        <div className="max-w-xl mx-auto bg-pink-50 border border-pink-200 rounded-2xl p-6 text-center space-y-2">
          <Search className="w-7 h-7 text-pinkVibrant mx-auto" />
          <h3 className="font-extrabold text-lg text-pinkVibrant">
            لم يتم العثور على الطالبة في ({className} · {PERIOD_LABELS[period]})
          </h3>
          <p className="text-sm text-slate-600">
            تأكدي من كتابة الاسم الأول واسم الأب / العائلة بشكل صحيح أو اختيار العام والفترة المناسبة من الأعلى.
          </p>
        </div>
      )}

      {foundStudent && foundClassKey !== classKey && (
        <div className="max-w-3xl mx-auto bg-purple-50 border border-purple-200 rounded-2xl px-4 py-2.5 text-center text-xs md:text-sm font-extrabold text-mauveDeep">
          تم العثور على نتيجتكِ تلقائياً في الصف{" "}
          <span className="text-pinkVibrant">{CLASS_NAMES[foundClassKey]}</span>
        </div>
      )}

      {foundStudent && foundStudent.cert && (() => {
        const certPayload = buildCertificateFromTemplate({
          recipientName: foundStudent.name,
          code: foundStudent.code,
          section: "braah",
          templateChoice: certTemplate,
          student: foundStudent,
        });
        return (
          <div className="max-w-3xl mx-auto space-y-4 pt-2">
            <div className="bg-gradient-to-l from-pinkSoft to-mauveSoft border border-pink-300 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-white text-pinkVibrant flex items-center justify-center shrink-0 border border-goldWarm">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-mauveDeep text-base md:text-lg">
                    مبارك لكِ يا {foundStudent.name}!
                  </h3>
                  <p className="text-xs md:text-sm text-slate-700">
                    {foundStudent.earlyCompleter
                      ? "من أوائل اللاتي أتممن مشاريع براعة كاملة في الوقت المحدد بإتقان مميز."
                      : "استحققتِ شهادة التقدير والتفوّق لإتمامكِ المشروع كاملاً في الوقت المحدد بإتقان مميز."}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    downloadCertificateImage(
                      certPayload,
                      year,
                      semester,
                      period,
                      foundClassKey
                    )
                  }
                  className="min-h-[42px] bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold px-4 py-2.5 rounded-xl text-sm shadow-sm inline-flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 whitespace-nowrap"
                >
                  <Download className="w-4 h-4" />
                  <span>حفظ الشهادة</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenCertModal(foundStudent, foundClassKey)}
                  className="min-h-[42px] bg-gradient-to-l from-pinkVibrant to-mauveDeep hover:opacity-95 text-white font-extrabold px-5 py-2.5 rounded-xl text-sm shadow-sm inline-flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pinkVibrant whitespace-nowrap"
                >
                  <Printer className="w-4 h-4" />
                  <span>طباعة / PDF</span>
                </button>
              </div>
            </div>

            <CertificateCard
              payload={certPayload}
              year={year}
              semester={semester}
              period={period}
              classKey={foundClassKey}
            />
          </div>
        );
      })()}

      {foundStudent && !foundStudent.cert && (
        <div className="pt-2">{renderFollowUpCard(foundStudent, foundClassKey)}</div>
      )}

      {foundStudent && attachedExhibitionWorks.length > 0 && (
        <div className="max-w-3xl mx-auto bg-gradient-to-l from-purple-50 via-white to-pink-50 border-2 border-pink-200 rounded-3xl p-5 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-pinkSoft text-pinkVibrant flex items-center justify-center shrink-0 border border-goldWarm/50">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-extrabold text-pinkVibrant">
                شهادات مرفقة تلقائياً من المعرض الافتراضي الذكي
              </p>
              <h4 className="font-black text-mauveDeep text-sm md:text-base">
                لديكِ ({attachedExhibitionWorks.length}) شهادة إبداع لمشاركتكِ في المعرض الأساسي
              </h4>
            </div>
          </div>

          <div className="space-y-2.5">
            {attachedExhibitionWorks.map((work) => {
              const exhPayload = buildCertificateFromTemplate({
                recipientName: work.studentName,
                code: work.code,
                section: "exhibition",
                templateChoice: "exhibition",
                work,
              });
              const resolvedWorkClass = work.classKey ?? foundClassKey;
              return (
                <div
                  key={work.id}
                  className="bg-white border border-purple-200 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-black text-sm text-mauveDeep truncate">
                      {work.projectTitle}
                    </div>
                    <div className="text-xs font-bold text-pinkVibrant truncate">
                      {work.pavilionName || work.category}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        downloadCertificateImage(
                          exhPayload,
                          year,
                          semester,
                          period,
                          resolvedWorkClass
                        )
                      }
                      className="min-h-[38px] bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold px-3.5 py-1.5 rounded-xl text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>حفظ الشهادة</span>
                    </button>
                    {onOpenCustomCertModal && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenCustomCertModal(exhPayload, resolvedWorkClass)
                        }
                        className="min-h-[38px] bg-gradient-to-l from-pinkVibrant to-mauveDeep text-white font-extrabold px-3.5 py-1.5 rounded-xl text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>عرض / طباعة</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
