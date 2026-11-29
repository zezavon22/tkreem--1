import { useEffect, useState } from "react";
import {
  CLASS_NAMES,
  PERIOD_LABELS,
  SECTION_LOGOS,
  SEM_LABELS,
  YEAR_LABELS,
} from "../data/initialStudents";
import type {
  CertificatePayload,
  ClassKey,
  PeriodKey,
  SemesterKey,
  StudentRecord,
  YearKey,
} from "../types/portal";

interface CertificateCardProps {
  student?: StudentRecord;
  payload?: CertificatePayload;
  year: YearKey;
  semester: SemesterKey;
  period: PeriodKey;
  classKey: ClassKey;
}

export function buildBraahCertificatePayload(
  student: StudentRecord
): CertificatePayload {
  return {
    recipientName: student.name,
    code: student.code,
    section: "braah",
    template: "braah",
    heading: "شهادة تقدير وتفوّق",
    badgeText: "مبادرة «براعة» ومسرّعات القراءة — اللغة العربية",
    introLine:
      "تسرّ معلمة اللغة العربية بالمتوسطة السادسة والسبعين أن تتقدّم بخالص التهنئة والتقدير للطالبة المبدعة:",
    reasonLine: student.earlyCompleter
      ? `وذلك لكونها من أوائل اللاتي أتممن جميع موضوعات مسرّعات القراءة الخمسة في الوقت المحدد بدرجة كاملة (${student.score} / 25)، وتحقيقها نسبة إتقان بلغت (${student.avgAcc}%) بطلاقة وتميّز، سائلين الله لها دوام التفوق والريادة اللغوية.`
      : `وذلك لإتمامها جميع موضوعات مسرّعات القراءة الخمسة في الوقت المحدد بدرجة كاملة (${student.score} / 25)، وتحقيقها نسبة إتقان بلغت (${student.avgAcc}%) بطلاقة وتميّز، سائلين الله لها دوام التفوق والريادة اللغوية.`,
    teacherTitle: "معلمة اللغة العربية",
  };
}

export function CertificateCard({
  student,
  payload,
  year,
  semester,
  period,
  classKey,
}: CertificateCardProps) {
  const className = CLASS_NAMES[classKey];
  const [logoError, setLogoError] = useState(false);

  const data: CertificatePayload | null =
    payload ?? (student ? buildBraahCertificatePayload(student) : null);

  const logoSectionKey = data
    ? data.template === "achievement"
      ? "achievers"
      : data.template === "exhibition"
      ? "exhibition"
      : data.template === "braah"
      ? "braah"
      : data.section
    : "braah";

  const sectionLogoSrc = SECTION_LOGOS[logoSectionKey];

  useEffect(() => {
    setLogoError(false);
  }, [sectionLogoSrc]);

  if (!data) return null;

  const introText =
    data.introLine ??
    "تسرّ معلمة اللغة العربية بالمتوسطة السادسة والسبعين أن تتقدّم بخالص التهنئة والتقدير للطالبة المبدعة:";
  const teacherRoleTitle = data.teacherTitle ?? "معلمة اللغة العربية";

  return (
    <div className="certificate-frame rounded-2xl p-6 md:p-10 text-center space-y-5">
      <div className="certificate-corner top-3 right-3 border-t-4 border-r-4 rounded-tr-lg" />
      <div className="certificate-corner top-3 left-3 border-t-4 border-l-4 rounded-tl-lg" />
      <div className="certificate-corner bottom-3 right-3 border-b-4 border-r-4 rounded-br-lg" />
      <div className="certificate-corner bottom-3 left-3 border-b-4 border-l-4 rounded-bl-lg" />

      {!logoError && (
        <div className="flex justify-center">
          <img
            src={sectionLogoSrc}
            alt={data.badgeText}
            referrerPolicy="no-referrer"
            onError={() => setLogoError(true)}
            className="w-24 h-24 md:w-28 md:h-28 rounded-full object-contain bg-white p-1 border-2 border-goldWarm shadow-sm"
          />
        </div>
      )}

      <div className="space-y-1.5">
        <p className="text-xs md:text-sm font-bold text-mauveDeep">
          المملكة العربية السعودية · وزارة التعليم · المتوسطة السادسة والسبعون
        </p>
        <p className="text-xs md:text-sm font-extrabold text-pinkVibrant">
          {data.badgeText}
        </p>
      </div>

      <h3 className="font-serif text-3xl md:text-5xl font-bold text-mauveDeep pt-1">
        {data.heading}
      </h3>

      <p className="text-slate-600 text-sm md:text-lg max-w-2xl mx-auto leading-relaxed">
        {introText}
      </p>

      <div className="py-1.5">
        <div className="inline-block border-b-2 border-goldWarm px-8 pb-2">
          <span className="font-serif text-2xl md:text-4xl font-bold text-pinkVibrant">
            {data.recipientName}
          </span>
        </div>
        <div className="text-xs md:text-sm font-bold text-mauveDeep mt-2.5 flex flex-wrap items-center justify-center gap-2">
          <span>الصف: {className}</span>
          <span aria-hidden="true">·</span>
          <span>{YEAR_LABELS[year]}</span>
          <span aria-hidden="true">·</span>
          <span>
            {SEM_LABELS[semester]} ({PERIOD_LABELS[period]})
          </span>
        </div>
      </div>

      <p className="text-slate-700 text-sm md:text-base max-w-2xl mx-auto leading-relaxed tabular-nums">
        {data.reasonLine}
      </p>

      <div className="grid grid-cols-2 gap-6 pt-5 max-w-xl mx-auto border-t border-pink-200/80 text-center">
        <div>
          <div className="text-xs text-slate-500 font-bold">
            {teacherRoleTitle}
          </div>
          <div className="font-serif text-lg md:text-xl font-bold text-pinkVibrant mt-1">
            أ. بسمة الردادي
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500 font-bold">قائدة المدرسة</div>
          <div className="font-serif text-lg md:text-xl font-bold text-mauveDeep mt-1">
            أ. منال رحيم
          </div>
        </div>
      </div>
    </div>
  );
}
