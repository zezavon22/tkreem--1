import { ScrollText } from "lucide-react";
import type { CertificateTemplateKey } from "../types/portal";
import { CERTIFICATE_TEMPLATE_OPTIONS } from "../utils/certificateTemplates";

interface CertificateTemplateSwitcherProps {
  value: CertificateTemplateKey;
  onChange: (next: CertificateTemplateKey) => void;
}

export function CertificateTemplateSwitcher({
  value,
  onChange,
}: CertificateTemplateSwitcherProps) {
  return (
    <div className="bg-gradient-to-l from-pink-50/80 via-white to-purple-50/80 border border-pink-200 rounded-2xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ScrollText className="w-4 h-4 text-pinkVibrant shrink-0" />
          <h3 className="font-extrabold text-sm md:text-base text-mauveDeep">
            قالب الشهادة المعتمد للعرض والطباعة والحفظ:
          </h3>
        </div>
        <span className="text-[11px] font-bold text-slate-500">
          يمكنكِ التبديل بين القوالب الثلاثة في أي وقت
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {CERTIFICATE_TEMPLATE_OPTIONS.map((opt) => {
          const isActive = value === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              onClick={() => onChange(opt.key)}
              className={`rounded-xl p-3 text-right border transition space-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pinkVibrant ${
                isActive
                  ? "bg-gradient-to-l from-pinkVibrant to-mauveDeep text-white border-goldWarm shadow-sm"
                  : "bg-white text-mauveDeep border-purple-200 hover:border-pinkVibrant"
              }`}
            >
              <div className="font-black text-xs md:text-sm">{opt.label}</div>
              <div
                className={`text-[11px] leading-snug ${
                  isActive ? "text-pink-100" : "text-slate-500"
                }`}
              >
                {opt.subtitle}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
