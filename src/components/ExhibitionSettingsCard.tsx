import {
  CheckCircle2,
  ExternalLink,
  Link2,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import {
  SMART_EXHIBITION_LOVABLE_PROJECT_URL,
  SMART_EXHIBITION_URL,
} from "../data/initialStudents";
import type { ExhibitionSyncSettings } from "../types/portal";

interface ExhibitionSettingsCardProps {
  settings: ExhibitionSyncSettings;
  syncedCount: number;
  isSyncing: boolean;
  syncError: string | null;
  onUpdateSettings: (patch: Partial<ExhibitionSyncSettings>) => void;
  onSyncNow: () => void;
}

export function ExhibitionSettingsCard({
  settings,
  syncedCount,
  isSyncing,
  syncError,
  onUpdateSettings,
  onSyncNow,
}: ExhibitionSettingsCardProps) {
  const [urlInput, setUrlInput] = useState(settings.exhibitionUrl);
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    setUrlInput(settings.exhibitionUrl);
  }, [settings.exhibitionUrl]);

  function handleSaveUrl(e: FormEvent) {
    e.preventDefault();
    const cleaned = urlInput.trim();
    if (!cleaned || !/^https?:\/\//i.test(cleaned)) return;
    onUpdateSettings({ exhibitionUrl: cleaned });
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 3000);
  }

  const formattedTime = settings.lastSyncedAt
    ? new Date(settings.lastSyncedAt).toLocaleTimeString("ar-SA", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  return (
    <div className="bg-gradient-to-l from-purple-50 via-white to-pink-50 border border-purple-200 rounded-2xl p-5 space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-extrabold text-pinkVibrant">
            <Link2 className="w-4 h-4" />
            <span>إعدادات الموقع المحفوظة · الربط والتحديث التلقائي للمعرض</span>
          </div>
          <h3 className="font-extrabold text-base md:text-lg text-mauveDeep">
            ربط المعرض الأساسي وإصدار الشهادات تلقائياً في منصة التكريم
          </h3>
          <p className="text-xs text-slate-600">
            يبقى هذا الرابط محفوظاً في إعدادات الموقع؛ وفور إضافة الطالبات أعمالهن واعتمادها في المعرض الأساسي تُجلب تلقائياً وتُنشأ لهن الشهادات وتُرفق في هذه المنصة.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={isSyncing}
            onClick={onSyncNow}
            className="min-h-[40px] bg-gradient-to-l from-pinkVibrant to-mauveDeep hover:opacity-95 disabled:opacity-70 text-white font-extrabold px-4 py-2 rounded-xl text-xs md:text-sm inline-flex items-center gap-2 shadow-sm transition whitespace-nowrap"
          >
            <RefreshCw
              className={`w-4 h-4 ${isSyncing ? "animate-spin" : ""}`}
            />
            <span>
              {isSyncing ? "جاري التحديث..." : "تحديث الأعمال والشهادات الآن"}
            </span>
          </button>

          <a
            href={SMART_EXHIBITION_LOVABLE_PROJECT_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[40px] bg-white border border-purple-200 hover:border-pinkVibrant text-mauveDeep font-bold px-3.5 py-2 rounded-xl text-xs inline-flex items-center gap-1.5 transition whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5 text-pinkVibrant" />
            <span>إدارة المعرض في Lovable</span>
          </a>
        </div>
      </div>

      <form onSubmit={handleSaveUrl} className="flex flex-col sm:flex-row gap-2">
        <input
          type="url"
          required
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          placeholder={SMART_EXHIBITION_URL}
          dir="ltr"
          className="flex-1 bg-white border border-purple-200 rounded-xl px-3.5 py-2.5 text-xs md:text-sm font-bold text-slate-800 focus:outline-none focus:border-pinkVibrant"
        />
        <button
          type="submit"
          className="bg-pinkVibrant hover:bg-pink-700 text-white font-extrabold px-5 py-2.5 rounded-xl text-xs md:text-sm transition whitespace-nowrap"
        >
          حفظ الرابط في إعدادات الموقع
        </button>
        {settings.exhibitionUrl !== SMART_EXHIBITION_URL && (
          <button
            type="button"
            onClick={() => {
              setUrlInput(SMART_EXHIBITION_URL);
              onUpdateSettings({ exhibitionUrl: SMART_EXHIBITION_URL });
            }}
            className="bg-white border border-purple-200 text-mauveDeep font-bold px-3.5 py-2.5 rounded-xl text-xs transition whitespace-nowrap"
          >
            استعادة الرابط الأساسي
          </button>
        )}
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <label className="bg-white border border-purple-200 rounded-xl p-3 flex items-center justify-between gap-3 cursor-pointer">
          <div>
            <div className="text-xs md:text-sm font-extrabold text-mauveDeep">
              التحديث التلقائي للأعمال من المعرض الأساسي
            </div>
            <div className="text-[11px] text-slate-500">
              يتحقق دورياً وعند فتح الصفحة من أي أعمال جديدة أضافتها الطالبات
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.autoSyncEnabled}
            onChange={(e) =>
              onUpdateSettings({ autoSyncEnabled: e.target.checked })
            }
            className="w-5 h-5 accent-pinkVibrant cursor-pointer shrink-0"
          />
        </label>

        <label className="bg-white border border-purple-200 rounded-xl p-3 flex items-center justify-between gap-3 cursor-pointer">
          <div>
            <div className="text-xs md:text-sm font-extrabold text-mauveDeep">
              إنشاء وإرفاق الشهادات تلقائياً في منصة التكريم
            </div>
            <div className="text-[11px] text-slate-500">
              يصدر شهادة الإبداع لكل طالبة ويرفقها في قوائم التكريم والاستعلام
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.autoAttachCertificates}
            onChange={(e) =>
              onUpdateSettings({ autoAttachCertificates: e.target.checked })
            }
            className="w-5 h-5 accent-pinkVibrant cursor-pointer shrink-0"
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
        <div className="inline-flex items-center gap-2 font-bold text-emerald-700">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>
            الأعمال المربوطة حالياً: {syncedCount} عمل وشهادة جاهزة
            {formattedTime ? ` · آخر تحديث تلقائي: ${formattedTime}` : ""}
          </span>
        </div>

        {savedToast && (
          <span className="font-extrabold text-pinkVibrant inline-flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5" />
            <span>تم حفظ الرابط وتفعيل التحديث التلقائي!</span>
          </span>
        )}

        {syncError && (
          <span className="font-bold text-amber-700">{syncError}</span>
        )}
      </div>
    </div>
  );
}
