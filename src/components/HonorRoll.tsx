import { Award, Copy, Crown, ScrollText } from "lucide-react";
import {
  CLASS_NAMES,
  PERIOD_LABELS,
  SECTION_LOGOS,
  SEM_LABELS,
  YEAR_LABELS,
} from "../data/initialStudents";
import type {
  ClassKey,
  PeriodKey,
  SemesterKey,
  StudentRecord,
  YearKey,
} from "../types/portal";

interface HonorRollProps {
  certStudents: StudentRecord[];
  totalStudents: number;
  year: YearKey;
  semester: SemesterKey;
  period: PeriodKey;
  classKey: ClassKey;
  canPreviewAllCerts: boolean;
  onOpenCert: (student: StudentRecord) => void;
  onCopyTeamsPraise: () => void;
  onOpenTeacherPanel: () => void;
  onGoToInquiry: () => void;
}

export function HonorRoll({
  certStudents,
  totalStudents,
  year,
  semester,
  period,
  classKey,
  canPreviewAllCerts,
  onOpenCert,
  onCopyTeamsPraise,
  onOpenTeacherPanel,
  onGoToInquiry,
}: HonorRollProps) {
  const className = CLASS_NAMES[classKey];
  const termContext = `${SEM_LABELS[semester]} · ${PERIOD_LABELS[period]} · ${YEAR_LABELS[year]}`;

  return (
    <section
      id="honor-roll"
      className="bg-gradient-to-br from-pink-50 via-purple-50 to-white rounded-3xl p-6 md:p-8 border border-pink-200 shadow-sm space-y-6"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <img
            src={SECTION_LOGOS.braah}
            alt="شعار مشاريع براعة"
            referrerPolicy="no-referrer"
            className="w-20 h-20 rounded-full object-contain bg-white p-1 border-2 border-goldWarm shadow-sm shrink-0"
          />
          <div className="space-y-1">
            <p className="text-xs font-bold text-pinkVibrant">
              شروط التميز المعتمدة: إتمام 5/5 موضوعات · متوسط إتقان 80% فأعلى · 0 تأخيرات في التسليم
            </p>
            <h2 className="text-2xl md:text-3xl font-black text-mauveDeep leading-snug">
              لوحة شرف مبدعات{" "}
              <span className="text-pinkVibrant">{className}</span>
            </h2>
            <p className="text-xs md:text-sm font-bold text-slate-600">
              {termContext}
            </p>
          </div>
        </div>

        {canPreviewAllCerts && (
          <button
            type="button"
            onClick={onCopyTeamsPraise}
            className="min-h-[44px] bg-gradient-to-l from-pinkVibrant to-mauveDeep hover:opacity-95 text-white font-extrabold px-5 py-2.5 rounded-2xl text-sm inline-flex items-center justify-center gap-2 shadow-sm transition shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pinkVibrant whitespace-nowrap"
          >
            <Copy className="w-4 h-4" />
            <span>نسخ قائمة الثناء لنشرها في Teams</span>
          </button>
        )}
      </div>

      {certStudents.length === 0 ? (
        <div className="bg-white border border-pink-200 rounded-2xl p-8 text-center space-y-3">
          <Award className="w-10 h-10 text-pinkVibrant mx-auto" />
          <p className="font-extrabold text-lg text-mauveDeep">
            {totalStudents === 0 && canPreviewAllCerts
              ? `لم يتم رفع بيانات (${className} · ${PERIOD_LABELS[period]}) بعد`
              : `لا توجد شهادات مرصودة في (${className} · ${PERIOD_LABELS[period]}) حتى الآن`}
          </p>
          <p className="text-sm text-slate-600 max-w-xl mx-auto">
            {totalStudents === 0
              ? canPreviewAllCerts
                ? "يمكنكِ رفع بيانات هذا الفصل من لوحة المعلمة لتظهر التقييمات والشهادات فوراً."
                : "ستظهر التقييمات وشهادات التفوّق هنا فور اعتمادها من قِبل معلمة اللغة العربية."
              : `تم رصد تقييمات ${totalStudents} طالبة في هذا الفصل، ولا توجد حالياً طالبة مستوفية لجميع الشروط الثلاثة (5/5 موضوعات + إتقان 80% فأعلى + 0 تأخيرات).`}
          </p>
          {totalStudents === 0 && canPreviewAllCerts && (
            <div className="pt-1">
              <button
                type="button"
                onClick={onOpenTeacherPanel}
                className="min-h-[42px] bg-gradient-to-l from-pinkVibrant to-mauveDeep hover:opacity-95 text-white font-extrabold px-5 py-2 rounded-xl text-xs md:text-sm inline-flex items-center gap-2 shadow-sm transition"
              >
                <span>إضافة بيانات {className} من لوحة المعلمة</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {certStudents.map((st, idx) => (
            <article
              key={st.code}
              className={`rounded-2xl p-5 flex flex-col justify-between gap-4 transition shadow-sm border ${
                st.earlyCompleter
                  ? "bg-gradient-to-b from-amber-50/50 to-white border-goldWarm hover:border-pinkVibrant"
                  : "bg-white border-pink-200 hover:border-pinkVibrant"
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-pinkVibrant to-mauveRich text-white font-black text-lg flex items-center justify-center shadow-sm float-badge shrink-0 border border-goldWarm/70">
                  {st.earlyCompleter ? (
                    <Crown className="w-6 h-6 text-amber-200" />
                  ) : (
                    <Award className="w-6 h-6" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-pinkVibrant">
                    المركز #{idx + 1} ·{" "}
                    {st.earlyCompleter
                      ? "من أوائل اللاتي أتممن مشاريع براعة"
                      : "التزام كامل بالوقت"}
                  </p>
                  <h3 className="font-black text-lg text-mauveDeep leading-tight truncate">
                    {st.name}
                  </h3>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-b border-purple-100 py-2.5 text-xs font-extrabold tabular-nums">
                <span className="text-mauveDeep">الدرجة: {st.score} / 25</span>
                <span aria-hidden="true" className="text-pink-300">
                  ·
                </span>
                <span className="text-pinkVibrant">الإتقان: {st.avgAcc}%</span>
              </div>

              {canPreviewAllCerts ? (
                <button
                  type="button"
                  onClick={() => onOpenCert(st)}
                  className="min-h-[42px] w-full bg-gradient-to-l from-pinkVibrant to-mauveDeep hover:opacity-95 text-white font-extrabold py-2.5 px-4 rounded-xl text-xs md:text-sm transition inline-flex items-center justify-center gap-2 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pinkVibrant whitespace-nowrap"
                >
                  <ScrollText className="w-4 h-4" />
                  <span>عرض وطباعة الشهادة</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onGoToInquiry}
                  className="min-h-[40px] w-full bg-pinkSoft/70 hover:bg-pinkSoft text-mauveDeep border border-pink-200 font-bold py-2 px-3 rounded-xl text-xs transition inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <ScrollText className="w-3.5 h-3.5 text-pinkVibrant" />
                  <span>استعلمي باسمكِ لتحميل شهادتكِ</span>
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
