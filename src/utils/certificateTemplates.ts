import type {
  AchieverRecord,
  CertificatePayload,
  CertificateTemplateKey,
  ExhibitionWork,
  PortalSection,
  StudentRecord,
} from "../types/portal";

export const STORAGE_KEY_CERT_TEMPLATE = "braah_cert_template_v1";

export const CERTIFICATE_TEMPLATE_OPTIONS: Array<{
  key: CertificateTemplateKey;
  label: string;
  subtitle: string;
}> = [
  {
    key: "auto",
    label: "تلقائي حسب القسم",
    subtitle: "براعة للأول · التحصيل للثاني · المعرض للثالث",
  },
  {
    key: "braah",
    label: "شهادة مبادرة براعة",
    subtitle: "شهادة تقدير وتفوّق — مسرّعات القراءة",
  },
  {
    key: "exhibition",
    label: "شهادة المعرض الافتراضي الذكي",
    subtitle: "شهادة شكر وإبداع — لغتي الخالدة",
  },
  {
    key: "achievement",
    label: "شهادة التحصيل الدراسي",
    subtitle: "شهادة تفوّق وتميّز — مادة لغتي الخالدة",
  },
];

export function resolveTemplateForSection(
  templateChoice: CertificateTemplateKey,
  section: PortalSection
): Exclude<CertificateTemplateKey, "auto"> {
  if (templateChoice !== "auto") return templateChoice;
  if (section === "exhibition") return "exhibition";
  if (section === "achievers") return "achievement";
  return "braah";
}

export function buildCertificateFromTemplate(params: {
  recipientName: string;
  code: string;
  section: PortalSection;
  templateChoice: CertificateTemplateKey;
  student?: StudentRecord;
  achiever?: AchieverRecord;
  work?: ExhibitionWork;
}): CertificatePayload {
  const { recipientName, code, section, templateChoice, student, achiever, work } =
    params;
  const effectiveWork = work ?? achiever?.attachedWork;
  const resolved =
    templateChoice === "auto" && achiever?.isAutoExhibition
      ? "exhibition"
      : resolveTemplateForSection(templateChoice, section);

  if (resolved === "exhibition") {
    const workDetails = effectiveWork
      ? `بمشاركتها الإبداعية «${effectiveWork.projectTitle}» ضمن ${
          effectiveWork.pavilionName || effectiveWork.category
        }`
      : "بمشاركتها الفاعلة وإثرائها أركان المعرض الافتراضي الذكي بأعمال لغوية رقمية متميزة";

    return {
      recipientName,
      code,
      section,
      template: "exhibition",
      heading: "شهادة شكر وإبداع",
      badgeText: "المعرض الافتراضي الذكي — لغتي الخالدة",
      introLine: "بكل فخر واعتزاز، نشكر الطالبة المبدعة:",
      reasonLine: `على تميّزها وإثرائها أركان المعرض الافتراضي الذكي ${workDetails}. بارك الله في موهبتكِ، وإلى مزيد من التألق!`,
      teacherTitle: "معلمة المادة",
    };
  }

  if (resolved === "achievement") {
    return {
      recipientName,
      code,
      section,
      template: "achievement",
      heading: "شهادة تفوّق وتميّز",
      badgeText: "التحصيل الدراسي — مادة لغتي الخالدة",
      introLine: "بكل فخر واعتزاز، نهنّئ الطالبة المتفوقة:",
      reasonLine:
        "على اجتهادها وحصولها على تقدير ممتاز وتحقيقها مستويات عليا في التحصيل الدراسي. مباركٌ لكِ هذا التفوق، وإلى قمم أعلى من النجاح!",
      teacherTitle: "معلمة المادة",
    };
  }

  const braahReason = student
    ? student.earlyCompleter
      ? `وذلك لكونها من أوائل اللاتي أتممن جميع موضوعات مسرّعات القراءة الخمسة في الوقت المحدد بدرجة كاملة (${student.score} / 25)، وتحقيقها نسبة إتقان بلغت (${student.avgAcc}%) بطلاقة وتميّز، سائلين الله لها دوام التفوق والريادة اللغوية.`
      : `وذلك لإتمامها جميع موضوعات مسرّعات القراءة الخمسة في الوقت المحدد بدرجة كاملة (${student.score} / 25)، وتحقيقها نسبة إتقان بلغت (${student.avgAcc}%) بطلاقة وتميّز، سائلين الله لها دوام التفوق والريادة اللغوية.`
    : "وذلك لتميّزها وإنجازها المتقن في مشاريع اللغة العربية ومبادرة «براعة»، سائلين الله لها دوام التفوق والريادة اللغوية.";

  return {
    recipientName,
    code,
    section,
    template: "braah",
    heading: "شهادة تقدير وتفوّق",
    badgeText: "مبادرة «براعة» ومسرّعات القراءة — اللغة العربية",
    introLine:
      "تسرّ معلمة اللغة العربية بالمتوسطة السادسة والسبعين أن تتقدّم بخالص التهنئة والتقدير للطالبة المبدعة:",
    reasonLine: braahReason,
    teacherTitle: "معلمة اللغة العربية",
  };
}
