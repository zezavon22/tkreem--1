import { Download, Printer, X } from "lucide-react";
import { useEffect, useState } from "react";
import type {
  CertificatePayload,
  ClassKey,
  PeriodKey,
  SemesterKey,
  YearKey,
} from "../types/portal";
import { downloadCertificateImage } from "../utils/certificateDownload";
import { CertificateCard } from "./CertificateCard";

interface CertificateModalProps {
  certificate: CertificatePayload | null;
  year: YearKey;
  semester: SemesterKey;
  period: PeriodKey;
  classKey: ClassKey;
  onClose: () => void;
}

export function CertificateModal({
  certificate,
  year,
  semester,
  period,
  classKey,
  onClose,
}: CertificateModalProps) {
  const [savingImage, setSavingImage] = useState(false);

  useEffect(() => {
    if (!certificate) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [certificate, onClose]);

  if (!certificate) return null;

  const activeCert = certificate;

  async function handleSaveImage() {
    setSavingImage(true);
    try {
      await downloadCertificateImage(activeCert, year, semester, period, classKey);
    } finally {
      setSavingImage(false);
    }
  }

  return (
    <div
      className="fixed inset-0 bg-purple-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-3 md:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={certificate.heading}
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-4xl w-full p-4 md:p-6 shadow-2xl border border-pink-200 space-y-4 my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-pink-100 pb-3 no-print">
          <h3 className="font-extrabold text-lg text-mauveDeep">
            معاينة {certificate.heading}
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={savingImage}
              onClick={handleSaveImage}
              className="min-h-[42px] bg-emerald-600 hover:bg-emerald-700 disabled:opacity-70 text-white font-bold px-4 py-2 rounded-xl text-sm inline-flex items-center gap-2 shadow transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>{savingImage ? "جاري الحفظ..." : "حفظ الشهادة (صورة)"}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[42px] bg-gradient-to-l from-pinkVibrant to-mauveDeep hover:opacity-95 text-white font-bold px-4 py-2 rounded-xl text-sm inline-flex items-center gap-2 shadow transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pinkVibrant whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة / حفظ PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] bg-pinkSoft hover:bg-pink-200 text-pinkVibrant font-bold px-4 py-2 rounded-xl text-sm inline-flex items-center gap-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pinkVibrant whitespace-nowrap"
            >
              <X className="w-4 h-4" />
              <span>إغلاق</span>
            </button>
          </div>
        </div>

        <div id="printable-certificate-area" className="p-1 md:p-2">
          <div className="w-full">
            <CertificateCard
              payload={certificate}
              year={year}
              semester={semester}
              period={period}
              classKey={classKey}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
