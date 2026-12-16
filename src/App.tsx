import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Crown,
  KeyRound,
  Lock,
  SlidersHorizontal,
  Sparkles,
  Target,
  Users,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AchieversSection } from "./components/AchieversSection";
import { CertificateModal } from "./components/CertificateModal";
import { HonorRoll } from "./components/HonorRoll";
import { SmartExhibitionSection } from "./components/SmartExhibitionSection";
import { StudentPortal } from "./components/StudentPortal";
import { TeacherDashboard } from "./components/TeacherDashboard";
import {
  buildInitialAchieversStore,
  buildInitialStore,
  CLASS_NAMES,
  DEFAULT_BANNER_SRC,
  getContextKey,
  INITIAL_2_4_ACHIEVERS,
  INITIAL_2_4_STUDENTS,
  INITIAL_2_5_ACHIEVERS,
  INITIAL_2_5_STUDENTS,
  INITIAL_2_6_ACHIEVERS,
  INITIAL_2_6_STUDENTS,
  isCertificateEligible,
  loadExhibitionSettings,
  normalizeArabicText,
  PERIOD_LABELS,
  saveExhibitionSettings,
  SECTION_LABELS,
  SECTION_LOGOS,
  SEM_LABELS,
  sortStudents,
  STORAGE_KEY_ACHIEVERS,
  STORAGE_KEY_BANNER,
  STORAGE_KEY_EXHIBITION,
  STORAGE_KEY_EXHIBITION_CHEERS,
  STORAGE_KEY_RECORDS,
  YEAR_LABELS,
} from "./data/initialStudents";
import type {
  AchieverRecord,
  AllAchieversMap,
  AllExhibitionsMap,
  AllRecordsMap,
  CertificatePayload,
  CertificateTemplateKey,
  ClassKey,
  ExhibitionSyncSettings,
  ExhibitionWork,
  PeriodKey,
  PortalSection,
  SemesterKey,
  StudentRecord,
  YearKey,
} from "./types/portal";
import {
  buildCertificateFromTemplate,
  STORAGE_KEY_CERT_TEMPLATE,
} from "./utils/certificateTemplates";
import { fetchSyncedExhibitionWorks } from "./utils/exhibitionSync";

function loadMapFromStorage<T>(key: string): Record<string, T[]> {
  try {
    const saved = localStorage.getItem(key);
    if (saved) {
      return JSON.parse(saved) as Record<string, T[]>;
    }
  } catch {
    // Ignore parse/storage errors gracefully
  }
  return {};
}

export default function App() {
  const [activeSection, setActiveSection] = useState<PortalSection>("braah");
  const [selectedYear, setSelectedYear] = useState<YearKey>("1448");
  const [selectedSem, setSelectedSem] = useState<SemesterKey>("sem1");
  const [selectedPeriod, setSelectedPeriod] = useState<PeriodKey>("p1");
  const [currentClassKey, setCurrentClassKey] = useState<ClassKey>("2-6");

  const [allRecords, setAllRecords] = useState<AllRecordsMap>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_RECORDS);
      if (saved) {
        const parsed = JSON.parse(saved) as AllRecordsMap;
        const DEC_2026_RECORDS_MIGRATION = "braah_migration_dec2026_v3";
        if (!localStorage.getItem(DEC_2026_RECORDS_MIGRATION)) {
          parsed["1448_sem1_p1_2-6"] = JSON.parse(
            JSON.stringify(INITIAL_2_6_STUDENTS)
          ) as StudentRecord[];
          parsed["1448_sem1_p1_2-5"] = JSON.parse(
            JSON.stringify(INITIAL_2_5_STUDENTS)
          ) as StudentRecord[];
          parsed["1448_sem1_p1_2-4"] = JSON.parse(
            JSON.stringify(INITIAL_2_4_STUDENTS)
          ) as StudentRecord[];
          localStorage.setItem(DEC_2026_RECORDS_MIGRATION, "1");
        }
        return parsed;
      }
    } catch {
      // Fallback to initial dataset
    }
    return buildInitialStore();
  });

  const [allAchievers, setAllAchievers] = useState<AllAchieversMap>(() => {
    const existing = loadMapFromStorage<AchieverRecord>(STORAGE_KEY_ACHIEVERS);
    const DEC_2026_ACHIEVERS_MIGRATION = "braah_migration_achievers_dec2026_v3";
    if (!localStorage.getItem(DEC_2026_ACHIEVERS_MIGRATION)) {
      const mergeClassAchievers = (
        prevList: AchieverRecord[] = [],
        freshList: AchieverRecord[]
      ): AchieverRecord[] => {
        const seenIds = new Set(freshList.map((item) => item.id));
        const seenCodes = new Set(
          freshList.map((item) => item.code.toUpperCase())
        );
        const customAdditions = prevList.filter(
          (item) =>
            !seenIds.has(item.id) && !seenCodes.has(item.code.toUpperCase())
        );
        return [...freshList, ...customAdditions];
      };

      existing["1448_sem1_p1_2-4"] = mergeClassAchievers(
        existing["1448_sem1_p1_2-4"],
        INITIAL_2_4_ACHIEVERS
      );
      existing["1448_sem1_p1_2-5"] = mergeClassAchievers(
        existing["1448_sem1_p1_2-5"],
        INITIAL_2_5_ACHIEVERS
      );
      existing["1448_sem1_p1_2-6"] = mergeClassAchievers(
        existing["1448_sem1_p1_2-6"],
        INITIAL_2_6_ACHIEVERS
      );

      try {
        localStorage.setItem(DEC_2026_ACHIEVERS_MIGRATION, "1");
      } catch {
        // ignore
      }
      return existing;
    }
    return Object.keys(existing).length > 0
      ? existing
      : buildInitialAchieversStore();
  });

  const [allExhibitions, setAllExhibitions] = useState<AllExhibitionsMap>(() =>
    loadMapFromStorage<ExhibitionWork>(STORAGE_KEY_EXHIBITION)
  );

  const [exhibitionSettings, setExhibitionSettings] =
    useState<ExhibitionSyncSettings>(() => loadExhibitionSettings());

  const [exhibitionCheersMap, setExhibitionCheersMap] = useState<
    Record<string, number>
  >(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_EXHIBITION_CHEERS);
      if (saved) return JSON.parse(saved) as Record<string, number>;
    } catch {
      // Ignore storage errors
    }
    return {};
  });

  const [syncedExhibitionWorks, setSyncedExhibitionWorks] = useState<
    ExhibitionWork[]
  >([]);
  const [isSyncingExhibition, setIsSyncingExhibition] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const lastAutoSyncAttemptRef = useRef<number>(0);

  const [bannerSrc, setBannerSrc] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_BANNER) || DEFAULT_BANNER_SRC;
    } catch {
      return DEFAULT_BANNER_SRC;
    }
  });
  const [bannerLoadFailed, setBannerLoadFailed] = useState(false);

  const [certTemplate, setCertTemplate] = useState<CertificateTemplateKey>(
    () => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY_CERT_TEMPLATE);
        if (
          saved === "auto" ||
          saved === "braah" ||
          saved === "exhibition" ||
          saved === "achievement"
        ) {
          return saved;
        }
      } catch {
        // Ignore storage errors
      }
      return "auto";
    }
  );

  const [teacherUnlocked, setTeacherUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem("braah_teacher_unlocked_v1") === "1";
    } catch {
      return false;
    }
  });
  const [teacherPin, setTeacherPin] = useState<string>(() => {
    try {
      return localStorage.getItem("braah_teacher_pin_v1") || "1448";
    } catch {
      return "1448";
    }
  });
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);

  const [teacherOpen, setTeacherOpen] = useState(false);
  const [modalCertificate, setModalCertificate] =
    useState<CertificatePayload | null>(null);
  const [modalClassKey, setModalClassKey] = useState<ClassKey | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [visitorCount] = useState<number>(() => {
    const STORAGE_KEY_VISITORS = "braah_visitor_counter_v1";
    const SESSION_FLAG = "braah_session_counted_v1";
    try {
      const current = parseInt(
        localStorage.getItem(STORAGE_KEY_VISITORS) || "0",
        10
      );
      const validCurrent = Number.isFinite(current) && current >= 0 ? current : 0;
      if (!sessionStorage.getItem(SESSION_FLAG)) {
        const next = validCurrent + 1;
        localStorage.setItem(STORAGE_KEY_VISITORS, String(next));
        sessionStorage.setItem(SESSION_FLAG, "1");
        return next;
      }
      return validCurrent || 1;
    } catch {
      return 1;
    }
  });

  const activeContextKey = getContextKey(
    selectedYear,
    selectedSem,
    selectedPeriod,
    currentClassKey
  );

  const currentStudents: StudentRecord[] = useMemo(
    () => allRecords[activeContextKey] ?? [],
    [allRecords, activeContextKey]
  );

  const allClassStudents: Record<ClassKey, StudentRecord[]> = useMemo(
    () => ({
      "2-6":
        allRecords[getContextKey(selectedYear, selectedSem, selectedPeriod, "2-6")] ??
        [],
      "2-5":
        allRecords[getContextKey(selectedYear, selectedSem, selectedPeriod, "2-5")] ??
        [],
      "2-4":
        allRecords[getContextKey(selectedYear, selectedSem, selectedPeriod, "2-4")] ??
        [],
    }),
    [allRecords, selectedYear, selectedSem, selectedPeriod]
  );

  const certStudents = useMemo(
    () => currentStudents.filter((s) => s.cert === true),
    [currentStudents]
  );

  const currentAchievers: AchieverRecord[] = useMemo(
    () => allAchievers[activeContextKey] ?? [],
    [allAchievers, activeContextKey]
  );

  const manualExhibitionWorks: ExhibitionWork[] = useMemo(
    () => allExhibitions[activeContextKey] ?? [],
    [allExhibitions, activeContextKey]
  );

  const allManualWorks: ExhibitionWork[] = useMemo(
    () => Object.values(allExhibitions).flat(),
    [allExhibitions]
  );

  const currentClassSyncedWorks: ExhibitionWork[] = useMemo(
    () =>
      syncedExhibitionWorks.filter(
        (w) =>
          (!w.yearKey || w.yearKey === selectedYear) &&
          w.classKey === currentClassKey
      ),
    [syncedExhibitionWorks, selectedYear, currentClassKey]
  );

  const currentExhibitionWorks: ExhibitionWork[] = useMemo(() => {
    const manualIds = new Set(manualExhibitionWorks.map((w) => w.id));
    return [
      ...manualExhibitionWorks,
      ...currentClassSyncedWorks.filter((w) => !manualIds.has(w.id)),
    ];
  }, [manualExhibitionWorks, currentClassSyncedWorks]);

  const allCombinedExhibitionWorks: ExhibitionWork[] = useMemo(() => {
    const seen = new Set<string>();
    const combined: ExhibitionWork[] = [];
    for (const w of [...allManualWorks, ...syncedExhibitionWorks]) {
      if (seen.has(w.id)) continue;
      seen.add(w.id);
      combined.push(w);
    }
    return combined;
  }, [allManualWorks, syncedExhibitionWorks]);

  const effectiveAchievers: AchieverRecord[] = useMemo(() => {
    if (!exhibitionSettings.autoAttachCertificates) {
      return currentAchievers;
    }

    const getNameSignature = (name: string) => {
      const tokens = normalizeArabicText(name)
        .split(/\s+/)
        .filter((t) => t.length > 1 && t !== "بن" && t !== "بنت");
      if (tokens.length < 2) return normalizeArabicText(name);
      return `${tokens[0].replace(/^ال/, "")}|${tokens[tokens.length - 1].replace(/^ال/, "")}`;
    };

    const existingCodes = new Set(
      currentAchievers.map((a) => a.code.toLowerCase())
    );
    const existingSigs = new Set(
      currentAchievers.map((a) => getNameSignature(a.name))
    );

    const attachedItems: AchieverRecord[] = [];
    for (const work of currentClassSyncedWorks) {
      const sig = getNameSignature(work.studentName);
      if (
        existingCodes.has(work.code.toLowerCase()) ||
        existingSigs.has(sig)
      ) {
        continue;
      }
      existingCodes.add(work.code.toLowerCase());
      existingSigs.add(sig);
      attachedItems.push({
        id: `sync_exh_${work.id}`,
        name: work.studentName,
        code: work.code,
        track: `المعرض الافتراضي الذكي · ${work.pavilionName || work.category}`,
        scoreLabel: "إبداع معتمد",
        percentage: 100,
        isAutoExhibition: true,
        attachedWork: work,
      });
    }

    return [...currentAchievers, ...attachedItems];
  }, [
    currentAchievers,
    currentClassSyncedWorks,
    exhibitionSettings.autoAttachCertificates,
  ]);

  const stats = useMemo(() => {
    const completedAll = currentStudents.filter((s) => s.completed === 5).length;
    const pending = currentStudents.filter((s) => s.completed < 5).length;
    const activeAcc = currentStudents.filter((s) => s.avgAcc > 0);
    const avgClassAcc =
      activeAcc.length > 0
        ? (
            activeAcc.reduce((sum, s) => sum + s.avgAcc, 0) / activeAcc.length
          ).toFixed(1)
        : "0.0";

    return {
      certs: certStudents.length,
      completedAll,
      avgClassAcc,
      pending,
    };
  }, [currentStudents, certStudents]);

  const classCounts = useMemo(() => {
    const map: Record<ClassKey, { total: number; certs: number }> = {
      "2-6": { total: 0, certs: 0 },
      "2-5": { total: 0, certs: 0 },
      "2-4": { total: 0, certs: 0 },
    };
    (["2-6", "2-5", "2-4"] as ClassKey[]).forEach((cls) => {
      const list =
        allRecords[getContextKey(selectedYear, selectedSem, selectedPeriod, cls)] ??
        [];
      map[cls] = {
        total: list.length,
        certs: list.filter((s) => s.cert).length,
      };
    });
    return map;
  }, [allRecords, selectedYear, selectedSem, selectedPeriod]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_RECORDS, JSON.stringify(allRecords));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [allRecords]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_ACHIEVERS, JSON.stringify(allAchievers));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [allAchievers]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY_EXHIBITION,
        JSON.stringify(allExhibitions)
      );
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [allExhibitions]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_CERT_TEMPLATE, certTemplate);
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [certTemplate]);

  useEffect(() => {
    saveExhibitionSettings(exhibitionSettings);
  }, [exhibitionSettings]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY_EXHIBITION_CHEERS,
        JSON.stringify(exhibitionCheersMap)
      );
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [exhibitionCheersMap]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 3500);
  }, []);

  const syncExhibitionNow = useCallback(
    async (isManual = false) => {
      lastAutoSyncAttemptRef.current = Date.now();
      setIsSyncingExhibition(true);
      setSyncError(null);
      try {
        const result = await fetchSyncedExhibitionWorks({
          exhibitionUrl: exhibitionSettings.exhibitionUrl,
          allRecords,
          cheersMap: exhibitionCheersMap,
        });
        setSyncedExhibitionWorks(result.works);
        setExhibitionSettings((prev) => ({
          ...prev,
          lastSyncedAt: result.syncedAt,
        }));
        if (isManual) {
          showToast(
            `تم تحديث ${result.works.length} عمل من المعرض الأساسي وإصدار الشهادات تلقائياً`
          );
        }
      } catch {
        setSyncError("تعذر الاتصال المؤقت بالمعرض الأساسي؛ سيتم إعادة المحاولة تلقائياً.");
        if (isManual) {
          showToast("تعذر تحديث المعرض حالياً، يرجى التأكد من الاتصال بالإنترنت");
        }
      } finally {
        setIsSyncingExhibition(false);
      }
    },
    [exhibitionSettings.exhibitionUrl, allRecords, exhibitionCheersMap, showToast]
  );

  useEffect(() => {
    void syncExhibitionNow(false);
    // Sync whenever the saved exhibition URL changes or on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exhibitionSettings.exhibitionUrl]);

  useEffect(() => {
    if (!exhibitionSettings.autoSyncEnabled) return;

    const intervalMs =
      Math.max(20, exhibitionSettings.syncIntervalSeconds || 45) * 1000;
    const timer = window.setInterval(() => {
      void syncExhibitionNow(false);
    }, intervalMs);

    const handleReturnFocus = () => {
      if (document.visibilityState === "hidden") return;
      if (Date.now() - lastAutoSyncAttemptRef.current < 15000) return;
      void syncExhibitionNow(false);
    };

    window.addEventListener("focus", handleReturnFocus);
    document.addEventListener("visibilitychange", handleReturnFocus);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", handleReturnFocus);
      document.removeEventListener("visibilitychange", handleReturnFocus);
    };
  }, [
    exhibitionSettings.autoSyncEnabled,
    exhibitionSettings.syncIntervalSeconds,
    syncExhibitionNow,
  ]);

  function handleUpdateExhibitionSettings(
    patch: Partial<ExhibitionSyncSettings>
  ) {
    setExhibitionSettings((prev) => ({ ...prev, ...patch }));
  }

  function handleSelectSection(section: PortalSection, shouldScroll = false) {
    setActiveSection(section);
    if (shouldScroll) {
      window.setTimeout(() => {
        document
          .getElementById("section-workspace")
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    }
  }

  function handleReplaceStudents(
    nextStudents: StudentRecord[],
    message: string
  ) {
    setAllRecords((prev) => ({
      ...prev,
      [activeContextKey]: nextStudents,
    }));
    showToast(message);
  }

  function handleBatchImportClasses(
    entries: Array<{ classKey: ClassKey; students: StudentRecord[] }>
  ) {
    if (entries.length === 0) return;
    setAllRecords((prev) => {
      const next = { ...prev };
      for (const entry of entries) {
        const key = getContextKey(
          selectedYear,
          selectedSem,
          selectedPeriod,
          entry.classKey
        );
        next[key] = entry.students;
      }
      return next;
    });
    const totalStudents = entries.reduce((sum, e) => sum + e.students.length, 0);
    const totalCerts = entries.reduce(
      (sum, e) => sum + e.students.filter((s) => s.cert).length,
      0
    );
    showToast(
      `تم استيراد ${entries.length} فصول (${totalStudents} طالبة · ${totalCerts} مستحقة للشهادة) بنجاح`
    );
  }

  function handleUpdateStudent(
    index: number,
    patch: Partial<
      Pick<
        StudentRecord,
        "name" | "code" | "completed" | "avgAcc" | "lateCount" | "earlyCompleter"
      >
    >
  ) {
    setAllRecords((prev) => {
      const list = [...(prev[activeContextKey] ?? [])];
      const target = list[index];
      if (!target) return prev;

      const nextCompleted =
        patch.completed !== undefined
          ? Math.min(5, Math.max(0, Math.round(patch.completed)))
          : target.completed;
      const nextAvgAcc =
        patch.avgAcc !== undefined
          ? Number(Math.min(100, Math.max(0, patch.avgAcc)).toFixed(1))
          : target.avgAcc;
      const nextLate =
        patch.lateCount !== undefined
          ? Math.min(5, Math.max(0, Math.round(patch.lateCount)))
          : target.lateCount;
      const nextScore = nextCompleted * 5;
      const nextCert = isCertificateEligible(nextCompleted, nextAvgAcc, nextLate);

      list[index] = {
        ...target,
        ...patch,
        completed: nextCompleted,
        score: nextScore,
        avgAcc: nextAvgAcc,
        lateCount: nextLate,
        lateTopics: nextLate === 0 ? [] : target.lateTopics,
        cert: nextCert,
      };
      return { ...prev, [activeContextKey]: list };
    });
  }

  function handleAddStudent(student: StudentRecord) {
    setAllRecords((prev) => ({
      ...prev,
      [activeContextKey]: [student, ...(prev[activeContextKey] ?? [])],
    }));
    showToast(`تمت إضافة الطالبة (${student.name}) وحفظها تلقائياً`);
  }

  function handleDeleteStudent(index: number) {
    let removedName = "";
    setAllRecords((prev) => {
      const list = [...(prev[activeContextKey] ?? [])];
      removedName = list[index]?.name ?? "";
      list.splice(index, 1);
      return { ...prev, [activeContextKey]: list };
    });
    showToast(removedName ? `تم حذف (${removedName}) من القائمة` : "تم الحذف");
  }

  function handleSortCurrentStudents() {
    setAllRecords((prev) => ({
      ...prev,
      [activeContextKey]: sortStudents(prev[activeContextKey] ?? []),
    }));
    showToast("تم ترتيب القائمة حسب الاستحقاق والدرجة");
  }

  function handleRefreshClass26() {
    setAllRecords((prev) => ({
      ...prev,
      "1448_sem1_p1_2-6": JSON.parse(
        JSON.stringify(INITIAL_2_6_STUDENTS)
      ) as StudentRecord[],
    }));
    showToast(
      "تم تحديث بيانات الصف (ثاني / 6) المعتمدة مع الإبقاء على فصلي (ثاني / 5) و(ثاني / 4) كما هما"
    );
  }

  function handleResetAll() {
    const fresh = buildInitialStore();
    setAllRecords(fresh);
    setAllAchievers(buildInitialAchieversStore());
    showToast("تمت استعادة البيانات الافتراضية المعتمدة بنجاح");
  }

  function handleExportFullBackup() {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      year: selectedYear,
      allRecords,
      allAchievers,
      allExhibitions,
      exhibitionSettings,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `braah_backup_${selectedYear}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`تم تنزيل نسخة احتياطية شاملة لجميع الأقسام لعام ${YEAR_LABELS[selectedYear]}`);
  }

  function handleImportFullBackup(jsonText: string) {
    try {
      const parsed = JSON.parse(jsonText) as {
        allRecords?: AllRecordsMap;
        allAchievers?: AllAchieversMap;
        allExhibitions?: AllExhibitionsMap;
        exhibitionSettings?: Partial<ExhibitionSyncSettings>;
      };
      if (parsed.allRecords && typeof parsed.allRecords === "object") {
        setAllRecords(parsed.allRecords);
      }
      if (parsed.allAchievers && typeof parsed.allAchievers === "object") {
        setAllAchievers(parsed.allAchievers);
      }
      if (parsed.allExhibitions && typeof parsed.allExhibitions === "object") {
        setAllExhibitions(parsed.allExhibitions);
      }
      if (
        parsed.exhibitionSettings &&
        typeof parsed.exhibitionSettings === "object"
      ) {
        setExhibitionSettings((prev) => ({
          ...prev,
          ...parsed.exhibitionSettings,
        }));
      }
      showToast("تمت استعادة النسخة الاحتياطية لجميع الأقسام بنجاح");
    } catch {
      showToast("ملف النسخة الاحتياطية غير صالح، تأكدي من اختيار ملف JSON صحيح");
    }
  }

  function handleAddAchiever(item: AchieverRecord) {
    setAllAchievers((prev) => ({
      ...prev,
      [activeContextKey]: [item, ...(prev[activeContextKey] ?? [])],
    }));
    showToast(`تمت إضافة المتفوقة (${item.name}) إلى لوحة التكريم`);
  }

  function handleUpdateAchiever(id: string, patch: Partial<AchieverRecord>) {
    setAllAchievers((prev) => {
      const list = prev[activeContextKey] ?? [];
      return {
        ...prev,
        [activeContextKey]: list.map((item) =>
          item.id === id ? { ...item, ...patch } : item
        ),
      };
    });
  }

  function handleDeleteAchiever(id: string) {
    setAllAchievers((prev) => ({
      ...prev,
      [activeContextKey]: (prev[activeContextKey] ?? []).filter(
        (item) => item.id !== id
      ),
    }));
    showToast("تم حذف الطالبة من قائمة المتفوقات");
  }

  function handleSyncAchieversFromBraah() {
    if (certStudents.length === 0) {
      showToast("لا توجد متفوقات مؤهلات في قسم براعة لهذه الفترة");
      return;
    }

    let addedCount = 0;
    setAllAchievers((prev) => {
      const existing = prev[activeContextKey] ?? [];
      const existingCodes = new Set(existing.map((e) => e.code.toLowerCase()));
      const existingNames = new Set(
        existing.map((e) => normalizeArabicText(e.name))
      );

      const newItems: AchieverRecord[] = [];
      for (const s of certStudents) {
        if (
          existingCodes.has(s.code.toLowerCase()) ||
          existingNames.has(normalizeArabicText(s.name))
        ) {
          continue;
        }
        newItems.push({
          id: `ach_braah_${s.code}_${Date.now()}`,
          name: s.name,
          code: s.code,
          track: "التفوق في مسرّعات القراءة ومشاريع براعة",
          scoreLabel: `${s.score} / 25`,
          percentage: s.avgAcc,
        });
      }

      addedCount = newItems.length;
      if (newItems.length === 0) return prev;
      return {
        ...prev,
        [activeContextKey]: [...existing, ...newItems],
      };
    });

    if (addedCount > 0) {
      showToast(`تم استيراد ${addedCount} متفوقة من قسم مشاريع براعة بنجاح`);
    } else {
      showToast("جميع متفوقات قسم براعة مدرجات بالفعل في هذه القائمة");
    }
  }

  function handleAddExhibitionWork(work: ExhibitionWork) {
    setAllExhibitions((prev) => ({
      ...prev,
      [activeContextKey]: [work, ...(prev[activeContextKey] ?? [])],
    }));
    showToast(`تم نشر عمل (${work.projectTitle}) في المعرض الافتراضي الذكي`);
  }

  function handleDeleteExhibitionWork(id: string) {
    setAllExhibitions((prev) => ({
      ...prev,
      [activeContextKey]: (prev[activeContextKey] ?? []).filter(
        (item) => item.id !== id
      ),
    }));
    showToast("تم حذف العمل من المعرض الافتراضي الذكي");
  }

  function handleCheerExhibitionWork(id: string) {
    const isSynced = syncedExhibitionWorks.some((w) => w.id === id);
    if (isSynced) {
      setExhibitionCheersMap((prev) => ({
        ...prev,
        [id]: (prev[id] ?? 0) + 1,
      }));
      setSyncedExhibitionWorks((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, cheers: item.cheers + 1 } : item
        )
      );
      return;
    }

    setAllExhibitions((prev) => ({
      ...prev,
      [activeContextKey]: (prev[activeContextKey] ?? []).map((item) =>
        item.id === id ? { ...item, cheers: item.cheers + 1 } : item
      ),
    }));
  }

  function handleBannerUpload(dataUrl: string) {
    setBannerSrc(dataUrl);
    setBannerLoadFailed(false);
    try {
      localStorage.setItem(STORAGE_KEY_BANNER, dataUrl);
      showToast("تم تحديث صورة الخلفية وحفظها في المتصفح بنجاح");
    } catch {
      showToast("تم عرض الخلفية بنجاح (حجم الصورة كبير للحفظ الدائم)");
    }
  }

  function handleResetBanner() {
    setBannerSrc(DEFAULT_BANNER_SRC);
    setBannerLoadFailed(false);
    try {
      localStorage.removeItem(STORAGE_KEY_BANNER);
    } catch {
      // ignore
    }
    showToast("تمت استعادة صورة الخلفية الرسمية للمبادرة");
  }

  function handleCopyTeamsPraise() {
    if (certStudents.length === 0) {
      showToast("لا توجد طالبات متفوقات في هذه الفترة حالياً");
      return;
    }

    const className = CLASS_NAMES[currentClassKey];
    const namesList = certStudents
      .map(
        (s, i) =>
          `${i + 1}. ${s.name}${
            s.earlyCompleter ? " — من أوائل المنجزات" : ""
          } (إتقان ${s.avgAcc}%)`
      )
      .join("\n");

    const message = `🌸 لوحة شرف مبدعات القراءة — الصف (${className}) 🌸\n(${YEAR_LABELS[selectedYear]} · ${SEM_LABELS[selectedSem]} · ${PERIOD_LABELS[selectedPeriod]})\n\nنبارك لطالباتنا المتفوقات اللاتي أتممن جميع موضوعات مسرّعات القراءة الخمسة في الوقت المحدد بدرجة كاملة (25/25) ونسبة إتقان 80% فأعلى:\n\n${namesList}\n\nمعلمة اللغة العربية: أ. بسمة الردادي · قائدة المدرسة: أ. منال رحيم`;

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(message).then(
        () => showToast("تم نسخ قائمة الثناء وأسماء المتفوقات لنشرها في Teams"),
        () => fallbackCopy(message)
      );
    } else {
      fallbackCopy(message);
    }
  }

  function fallbackCopy(text: string) {
    const tempArea = document.createElement("textarea");
    tempArea.value = text;
    document.body.appendChild(tempArea);
    tempArea.select();
    document.execCommand("copy");
    document.body.removeChild(tempArea);
    showToast("تم نسخ قائمة الثناء وأسماء المتفوقات لنشرها في Teams");
  }

  function openTeacherWithAuth() {
    if (!teacherUnlocked) {
      setPinInput("");
      setPinError(null);
      setPinModalOpen(true);
      return;
    }
    setTeacherOpen(true);
    window.setTimeout(() => {
      document
        .getElementById("teacher-panel")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  }

  function toggleTeacher() {
    if (!teacherUnlocked) {
      openTeacherWithAuth();
      return;
    }
    setTeacherOpen((prev) => {
      const next = !prev;
      if (next) {
        window.setTimeout(() => {
          document
            .getElementById("teacher-panel")
            ?.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 60);
      }
      return next;
    });
  }

  function handleLockTeacher() {
    setTeacherOpen(false);
    setTeacherUnlocked(false);
    try {
      sessionStorage.removeItem("braah_teacher_unlocked_v1");
    } catch {
      // ignore
    }
    showToast("تم قفل لوحة المعلمة بنجاح");
  }

  function handleChangeTeacherPin(newPin: string) {
    setTeacherPin(newPin);
    try {
      localStorage.setItem("braah_teacher_pin_v1", newPin);
    } catch {
      // ignore
    }
    showToast("تم تحديث رمز دخول المعلمة وحفظه بنجاح");
  }

  function handleVerifyTeacherPin(e: React.FormEvent) {
    e.preventDefault();
    if (pinInput.trim() === teacherPin) {
      setTeacherUnlocked(true);
      try {
        sessionStorage.setItem("braah_teacher_unlocked_v1", "1");
      } catch {
        // ignore
      }
      setPinModalOpen(false);
      setPinInput("");
      setPinError(null);
      setTeacherOpen(true);
      window.setTimeout(() => {
        document
          .getElementById("teacher-panel")
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 80);
    } else {
      setPinError("رمز المعلمة غير صحيح، يرجى المحاولة مرة أخرى.");
    }
  }

  const fullBreadcrumb = `${YEAR_LABELS[selectedYear]} · ${SEM_LABELS[selectedSem]} · ${PERIOD_LABELS[selectedPeriod]} · الصف ${CLASS_NAMES[currentClassKey]}`;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Toast Notification */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-5 left-1/2 -translate-x-1/2 z-50 no-print"
        >
          <div className="bg-gradient-to-l from-pinkVibrant to-mauveDeep text-white px-6 py-3 rounded-2xl shadow-xl border border-pink-200 flex items-center gap-2.5 font-bold text-sm md:text-base">
            <Award className="w-4 h-4 shrink-0 text-amber-200" />
            <span>{toastMsg}</span>
          </div>
        </div>
      )}

      {/* Top Navigation Bar */}
      <nav className="bg-white/95 backdrop-blur-md border-b border-pink-200/80 sticky top-0 z-40 no-print">
        <div className="max-w-6xl mx-auto px-4 md:px-6 py-3 flex items-center justify-between gap-4 md:gap-8">
          <div className="flex items-center gap-4 md:gap-6 text-xs sm:text-sm font-bold text-slate-600 overflow-x-auto">
            <button
              type="button"
              onClick={() => handleSelectSection("braah", true)}
              className={`transition-colors whitespace-nowrap shrink-0 ${
                activeSection === "braah"
                  ? "text-pinkVibrant font-extrabold"
                  : "hover:text-pinkVibrant"
              }`}
            >
              مشاريع براعة
            </button>
            <button
              type="button"
              onClick={() => handleSelectSection("achievers", true)}
              className={`transition-colors whitespace-nowrap shrink-0 ${
                activeSection === "achievers"
                  ? "text-pinkVibrant font-extrabold"
                  : "hover:text-pinkVibrant"
              }`}
            >
              تكريم المتفوقات
            </button>
            <button
              type="button"
              onClick={() => handleSelectSection("exhibition", true)}
              className={`transition-colors whitespace-nowrap shrink-0 ${
                activeSection === "exhibition"
                  ? "text-pinkVibrant font-extrabold"
                  : "hover:text-pinkVibrant"
              }`}
            >
              المعرض الافتراضي الذكي
            </button>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div
              title="إجمالي عدد زيارات المنصة"
              className="inline-flex items-center gap-1.5 bg-pinkSoft/80 border border-pink-200 text-mauveDeep px-3 py-1.5 rounded-xl text-xs font-extrabold tabular-nums whitespace-nowrap"
            >
              <Users className="w-3.5 h-3.5 text-pinkVibrant shrink-0" />
              <span>الزوار: {visitorCount}</span>
            </div>

            <button
              type="button"
              onClick={toggleTeacher}
              className="min-h-[40px] bg-gradient-to-l from-pinkVibrant to-mauveDeep hover:opacity-95 text-white px-4 py-2 rounded-xl font-extrabold text-xs md:text-sm shadow-sm transition inline-flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pinkVibrant"
            >
              {teacherUnlocked ? (
                <SlidersHorizontal className="w-4 h-4" />
              ) : (
                <Lock className="w-4 h-4" />
              )}
              <span>
                {teacherOpen && teacherUnlocked
                  ? "إغلاق لوحة المعلمة"
                  : "لوحة المعلمة"}
              </span>
            </button>
          </div>
        </div>
      </nav>

      {/* Hero Banner & Hierarchical Controls */}
      <header
        id="top"
        className="bg-gradient-to-b from-pink-50/80 via-purple-50/60 to-transparent border-b border-pink-200/70"
      >
        <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
          {/* 16:9 Full-Clarity Unobstructed Hero Banner Image */}
          <div className="w-full aspect-video rounded-3xl overflow-hidden shadow-md border-4 border-white bg-white">
            {!bannerLoadFailed ? (
              <img
                src={bannerSrc}
                alt="منصة تكريم الطالبات المنجزات لمشاريع القراءة باللغة العربية - مبادرة براعة"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center block"
                onError={() => setBannerLoadFailed(true)}
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center space-y-3 bg-gradient-to-r from-pink-100 via-white to-purple-100">
                <p className="text-xs font-extrabold text-pinkVibrant">
                  مبادرة براعة · المتوسطة السادسة والسبعون
                </p>
                <h1 className="font-serif text-2xl sm:text-4xl md:text-5xl font-bold text-mauveDeep">
                  مِنَصَّةُ تَكْرِيمِ الطَّالِبَاتِ المُنجِزَاتِ
                </h1>
                <p className="font-black text-lg sm:text-2xl text-pinkVibrant border-b-2 border-goldWarm pb-1">
                  لمشاريع القراءة باللغة العربية
                </p>
                <p className="text-slate-700 font-bold text-xs sm:text-base">
                  بإشراف أ. بسمة الردادي · اعتماد قائدة المدرسة أ. منال رحيم
                </p>
              </div>
            )}
          </div>

          {/* 3-Section Switcher */}
          <section
            aria-label="أقسام المنصة الثلاثة"
            className="grid grid-cols-1 md:grid-cols-3 gap-4"
          >
            <button
              type="button"
              onClick={() => handleSelectSection("braah")}
              className={`rounded-3xl p-5 text-center border-2 transition flex flex-col items-center justify-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pinkVibrant ${
                activeSection === "braah"
                  ? "bg-gradient-to-b from-pinkVibrant to-mauveDeep text-white border-goldWarm shadow-md"
                  : "bg-white text-mauveDeep border-pink-200 hover:border-pinkVibrant"
              }`}
            >
              <img
                src={SECTION_LOGOS.braah}
                alt="شعار مشاريع براعة"
                referrerPolicy="no-referrer"
                className="w-28 h-28 md:w-36 md:h-36 rounded-full object-contain bg-white p-1.5 border-2 border-goldWarm shadow-sm shrink-0"
              />
              <h2 className="font-black text-base md:text-lg leading-snug inline-flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 shrink-0" />
                <span>مشاريع براعة ومسرّعات التعلم</span>
              </h2>
            </button>

            <button
              type="button"
              onClick={() => handleSelectSection("achievers")}
              className={`rounded-3xl p-5 text-center border-2 transition flex flex-col items-center justify-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pinkVibrant ${
                activeSection === "achievers"
                  ? "bg-gradient-to-b from-pinkVibrant to-mauveDeep text-white border-goldWarm shadow-md"
                  : "bg-white text-mauveDeep border-pink-200 hover:border-pinkVibrant"
              }`}
            >
              <img
                src={SECTION_LOGOS.achievers}
                alt="شعار قسم تكريم المتفوقات"
                referrerPolicy="no-referrer"
                className="w-28 h-28 md:w-36 md:h-36 rounded-full object-contain bg-white p-1.5 border-2 border-goldWarm shadow-sm shrink-0"
              />
              <h2 className="font-black text-base md:text-lg leading-snug inline-flex items-center gap-1.5">
                <Crown className="w-4 h-4 shrink-0" />
                <span>تكريم المتفوقات</span>
              </h2>
            </button>

            <button
              type="button"
              onClick={() => handleSelectSection("exhibition")}
              className={`rounded-3xl p-5 text-center border-2 transition flex flex-col items-center justify-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pinkVibrant ${
                activeSection === "exhibition"
                  ? "bg-gradient-to-b from-pinkVibrant to-mauveDeep text-white border-goldWarm shadow-md"
                  : "bg-white text-mauveDeep border-pink-200 hover:border-pinkVibrant"
              }`}
            >
              <img
                src={SECTION_LOGOS.exhibition}
                alt="شعار المعرض الافتراضي الذكي"
                referrerPolicy="no-referrer"
                className="w-28 h-28 md:w-36 md:h-36 rounded-full object-contain bg-white p-1.5 border-2 border-goldWarm shadow-sm shrink-0"
              />
              <h2 className="font-black text-base md:text-lg leading-snug inline-flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>المعرض الافتراضي الذكي</span>
              </h2>
            </button>
          </section>

          {/* Hierarchical Temporal & Class Navigation */}
          <div
            id="hierarchy-controls"
            className="bg-white rounded-3xl p-5 md:p-6 shadow-sm border border-pink-200/90 space-y-5"
          >
            {/* Level 1: Academic Year */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-pink-100">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-pinkVibrant" />
                <span className="font-extrabold text-sm md:text-base text-mauveDeep">
                  1. السنة الدراسية:
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(["1448", "1449", "1450"] as YearKey[]).map((year) => {
                  const isActive = selectedYear === year;
                  return (
                    <button
                      key={year}
                      type="button"
                      onClick={() => setSelectedYear(year)}
                      className={`min-h-[40px] px-5 py-2 rounded-2xl text-sm transition whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pinkVibrant ${
                        isActive
                          ? "font-extrabold bg-gradient-to-l from-pinkVibrant to-mauveDeep text-white shadow-sm"
                          : "font-bold bg-pinkSoft/60 text-mauveDeep hover:bg-pinkSoft"
                      }`}
                    >
                      {YEAR_LABELS[year]}
                      {year === "1448" ? " (العام الحالي)" : ""}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Level 2: Two Main Semesters & Sub-periods */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* First Semester */}
              <div
                className={`rounded-2xl p-4 border-2 transition space-y-3 ${
                  selectedSem === "sem1"
                    ? "border-pinkVibrant bg-gradient-to-br from-pink-50/80 to-white"
                    : "border-pink-200 bg-white"
                }`}
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-black text-base md:text-lg text-pinkVibrant">
                    الفصل الدراسي الأول
                  </h2>
                  {selectedSem === "sem1" && (
                    <span className="text-xs font-extrabold text-pinkVibrant">
                      نشط حالياً
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {(["p1", "p2"] as PeriodKey[]).map((period) => {
                    const isActive =
                      selectedSem === "sem1" && selectedPeriod === period;
                    return (
                      <button
                        key={period}
                        type="button"
                        onClick={() => {
                          setSelectedSem("sem1");
                          setSelectedPeriod(period);
                        }}
                        className={`min-h-[42px] py-2 px-3 rounded-xl text-xs md:text-sm transition whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pinkVibrant ${
                          isActive
                            ? "font-extrabold bg-pinkVibrant text-white shadow-sm"
                            : "font-bold bg-white border border-pink-200 text-pinkVibrant hover:bg-pinkSoft/60"
                        }`}
                      >
                        {PERIOD_LABELS[period]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Second Semester */}
              <div
                className={`rounded-2xl p-4 border-2 transition space-y-3 ${
                  selectedSem === "sem2"
                    ? "border-mauveDeep bg-gradient-to-br from-purple-50/80 to-white"
                    : "border-purple-200 bg-white"
                }`}
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-black text-base md:text-lg text-mauveDeep">
                    الفصل الدراسي الثاني
                  </h2>
                  {selectedSem === "sem2" && (
                    <span className="text-xs font-extrabold text-mauveDeep">
                      نشط حالياً
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {(["p1", "p2"] as PeriodKey[]).map((period) => {
                    const isActive =
                      selectedSem === "sem2" && selectedPeriod === period;
                    return (
                      <button
                        key={period}
                        type="button"
                        onClick={() => {
                          setSelectedSem("sem2");
                          setSelectedPeriod(period);
                        }}
                        className={`min-h-[42px] py-2 px-3 rounded-xl text-xs md:text-sm transition whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mauveDeep ${
                          isActive
                            ? "font-extrabold bg-mauveDeep text-white shadow-sm"
                            : "font-bold bg-white border border-purple-200 text-mauveDeep hover:bg-mauveSoft/60"
                        }`}
                      >
                        {PERIOD_LABELS[period]}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Level 3: Class Selector & Active Breadcrumb */}
            <div className="pt-3 border-t border-purple-100 flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-2 flex-wrap justify-center">
                <span className="font-extrabold text-sm text-mauveDeep ml-1">
                  اختيار الصف:
                </span>
                {(["2-6", "2-5", "2-4"] as ClassKey[]).map((cls) => {
                  const isActive = currentClassKey === cls;
                  const clsKey = getContextKey(
                    selectedYear,
                    selectedSem,
                    selectedPeriod,
                    cls
                  );
                  const clsList = allRecords[clsKey] ?? [];
                  const clsCerts = clsList.filter((s) => s.cert).length;
                  const clsAchievers = allAchievers[clsKey] ?? [];
                  const badgeText =
                    activeSection === "achievers"
                      ? `(${clsAchievers.length} متفوقة)`
                      : clsList.length > 0
                      ? `(${clsCerts} شهادة)`
                      : "(غير محمّل)";
                  return (
                    <button
                      key={cls}
                      type="button"
                      onClick={() => setCurrentClassKey(cls)}
                      className={`min-h-[40px] px-4 py-2 rounded-xl text-sm transition whitespace-nowrap inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pinkVibrant ${
                        isActive
                          ? "font-extrabold bg-gradient-to-l from-pinkVibrant to-mauveRich text-white shadow-sm"
                          : "font-bold bg-mauveSoft text-mauveDeep hover:bg-purple-200/70"
                      }`}
                    >
                      <span>الصف {CLASS_NAMES[cls]}</span>
                      {(clsList.length > 0 ||
                        clsAchievers.length > 0 ||
                        teacherUnlocked) && (
                        <span
                          className={`text-[11px] tabular-nums ${
                            isActive ? "text-pink-100" : "text-pinkVibrant"
                          }`}
                        >
                          {badgeText}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <p className="text-xs md:text-sm font-extrabold text-mauveDeep text-center">
                القسم النشط:{" "}
                <span className="text-pinkVibrant">
                  {SECTION_LABELS[activeSection]}
                </span>{" "}
                · <span>{fullBreadcrumb}</span>
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        id="section-workspace"
        className="max-w-6xl w-full mx-auto px-4 py-8 space-y-10 flex-1"
      >
        {activeSection === "braah" && (
          <>
            {/* Teacher Panel (shown only after teacher unlocks) */}
            <TeacherDashboard
              isOpen={teacherUnlocked && teacherOpen}
              students={currentStudents}
              year={selectedYear}
              semester={selectedSem}
              period={selectedPeriod}
              classKey={currentClassKey}
              classCounts={classCounts}
              certTemplate={certTemplate}
              onChangeCertTemplate={setCertTemplate}
              onReplaceStudents={handleReplaceStudents}
              onBatchImportClasses={handleBatchImportClasses}
              onUpdateStudent={handleUpdateStudent}
              onAddStudent={handleAddStudent}
              onDeleteStudent={handleDeleteStudent}
              onSortStudents={handleSortCurrentStudents}
              onRefreshClass26={handleRefreshClass26}
              onResetAll={handleResetAll}
              onExportFullBackup={handleExportFullBackup}
              onImportFullBackup={handleImportFullBackup}
              onBannerUpload={handleBannerUpload}
              onResetBanner={handleResetBanner}
              onLockTeacher={handleLockTeacher}
              onChangeTeacherPin={handleChangeTeacherPin}
              onNotify={showToast}
              exhibitionSettings={exhibitionSettings}
              syncedWorksCount={syncedExhibitionWorks.length}
              isSyncingExhibition={isSyncingExhibition}
              syncError={syncError}
              onUpdateExhibitionSettings={handleUpdateExhibitionSettings}
              onSyncExhibitionNow={() => {
                void syncExhibitionNow(true);
              }}
            />

            {/* 4 Summary KPIs */}
            <section
              aria-label="إحصاءات الفترة والصف"
              className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums"
            >
              <div className="bg-white rounded-3xl p-5 border border-pink-200/80 shadow-xs flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-pinkSoft text-pinkVibrant flex items-center justify-center shrink-0 border border-goldWarm/40">
                  <Award className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-500">
                    نجمات الشهادات
                  </div>
                  <div className="text-2xl font-black text-pinkVibrant">
                    {stats.certs}
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-3xl p-5 border border-purple-200/80 shadow-xs flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-mauveSoft text-mauveDeep flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-500">
                    أتممن 5 موضوعات
                  </div>
                  <div className="text-2xl font-black text-mauveDeep">
                    {stats.completedAll}
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-3xl p-5 border border-pink-200/80 shadow-xs flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-fuchsia-100 text-fuchsia-700 flex items-center justify-center shrink-0">
                  <Target className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-500">
                    متوسط إتقان الفصل
                  </div>
                  <div className="text-2xl font-black text-fuchsia-700">
                    {stats.avgClassAcc}%
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-3xl p-5 border border-purple-200/80 shadow-xs flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                  <Clock className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-500">
                    قيد الاستكمال
                  </div>
                  <div className="text-2xl font-black text-rose-700">
                    {stats.pending}
                  </div>
                </div>
              </div>
            </section>

            {/* Public Honor Roll (Only Qualifying Top Achievers) */}
            <HonorRoll
              certStudents={certStudents}
              totalStudents={currentStudents.length}
              year={selectedYear}
              semester={selectedSem}
              period={selectedPeriod}
              classKey={currentClassKey}
              canPreviewAllCerts={teacherUnlocked}
              onOpenCert={(student) =>
                setModalCertificate(
                  buildCertificateFromTemplate({
                    recipientName: student.name,
                    code: student.code,
                    section: "braah",
                    templateChoice: certTemplate,
                    student,
                  })
                )
              }
              onCopyTeamsPraise={handleCopyTeamsPraise}
              onOpenTeacherPanel={openTeacherWithAuth}
              onGoToInquiry={() => {
                document
                  .getElementById("student-portal")
                  ?.scrollIntoView({ behavior: "smooth", block: "start" });
                window.setTimeout(() => {
                  document.getElementById("student-first-name-input")?.focus();
                }, 320);
              }}
            />

            {/* Private Student Inquiry Portal */}
            <StudentPortal
              students={currentStudents}
              allClassStudents={allClassStudents}
              allExhibitionWorks={allCombinedExhibitionWorks}
              year={selectedYear}
              semester={selectedSem}
              period={selectedPeriod}
              classKey={currentClassKey}
              certTemplate={certTemplate}
              onOpenCertModal={(student, resolvedClassKey) => {
                setModalClassKey(resolvedClassKey ?? currentClassKey);
                setModalCertificate(
                  buildCertificateFromTemplate({
                    recipientName: student.name,
                    code: student.code,
                    section: "braah",
                    templateChoice: certTemplate,
                    student,
                  })
                );
              }}
              onOpenCustomCertModal={(payload, resolvedClassKey) => {
                setModalClassKey(resolvedClassKey ?? currentClassKey);
                setModalCertificate(payload);
              }}
            />
          </>
        )}

        {activeSection === "achievers" && (
          <AchieversSection
            achievers={effectiveAchievers}
            braahCertStudents={certStudents}
            teacherOpen={teacherUnlocked && teacherOpen}
            canPreviewAllCerts={teacherUnlocked}
            year={selectedYear}
            semester={selectedSem}
            period={selectedPeriod}
            classKey={currentClassKey}
            certTemplate={certTemplate}
            onChangeCertTemplate={setCertTemplate}
            onAddAchiever={handleAddAchiever}
            onUpdateAchiever={handleUpdateAchiever}
            onDeleteAchiever={handleDeleteAchiever}
            onSyncFromBraah={handleSyncAchieversFromBraah}
            onOpenCertModal={setModalCertificate}
            onNotify={showToast}
          />
        )}

        {activeSection === "exhibition" && (
          <SmartExhibitionSection
            classWorks={currentExhibitionWorks}
            allWorksPool={allCombinedExhibitionWorks}
            teacherOpen={teacherUnlocked && teacherOpen}
            canPreviewAllCerts={teacherUnlocked}
            year={selectedYear}
            semester={selectedSem}
            period={selectedPeriod}
            classKey={currentClassKey}
            certTemplate={certTemplate}
            exhibitionSettings={exhibitionSettings}
            syncedWorksCount={syncedExhibitionWorks.length}
            isSyncingExhibition={isSyncingExhibition}
            syncError={syncError}
            onUpdateExhibitionSettings={handleUpdateExhibitionSettings}
            onSyncExhibitionNow={() => {
              void syncExhibitionNow(true);
            }}
            onChangeCertTemplate={setCertTemplate}
            onAddWork={handleAddExhibitionWork}
            onDeleteWork={handleDeleteExhibitionWork}
            onCheerWork={handleCheerExhibitionWork}
            onOpenCertModal={(payload, resolvedClassKey) => {
              setModalClassKey(resolvedClassKey ?? currentClassKey);
              setModalCertificate(payload);
            }}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="bg-gradient-to-l from-pinkVibrant via-purple-800 to-mauveDeep text-white py-6 mt-10 text-center text-xs md:text-sm border-t-4 border-goldWarm no-print">
        <div className="max-w-6xl mx-auto px-4 space-y-2">
          <p className="font-extrabold">
            المتوسطة السادسة والسبعون · منصة تكريم الطالبات المتفوقات والمنجزات للمشاريع الرقمية ومشاريع القراءة باللغة العربية (مبادرة براعة)
          </p>
          <p className="text-pink-100">
            إشراف معلمة اللغة العربية: أ. بسمة الردادي · قائدة المدرسة: أ. منال رحيم
          </p>
          <div className="pt-1 flex justify-center">
            <div className="inline-flex items-center gap-2 bg-white/15 border border-amber-200/60 px-4 py-1.5 rounded-xl text-xs font-extrabold text-amber-100 tabular-nums">
              <Users className="w-4 h-4 text-amber-200" />
              <span>عدد زوار المنصة: {visitorCount}</span>
            </div>
          </div>
        </div>
      </footer>

      {/* Certificate Print / PDF Modal */}
      <CertificateModal
        certificate={modalCertificate}
        year={selectedYear}
        semester={selectedSem}
        period={selectedPeriod}
        classKey={modalClassKey ?? currentClassKey}
        onClose={() => {
          setModalCertificate(null);
          setModalClassKey(null);
        }}
      />

      {/* Teacher PIN Access Modal */}
      {pinModalOpen && (
        <div
          className="fixed inset-0 bg-purple-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="دخول لوحة المعلمة"
          onClick={() => setPinModalOpen(false)}
        >
          <form
            onSubmit={handleVerifyTeacherPin}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border-2 border-pink-200 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-pink-100 pb-3">
              <div className="flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-pinkVibrant" />
                <h3 className="font-black text-lg text-mauveDeep">
                  دخول لوحة المعلمة
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPinModalOpen(false)}
                aria-label="إغلاق"
                className="text-slate-500 hover:text-pinkVibrant p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs md:text-sm text-slate-600 leading-relaxed">
              هذه اللوحة مخصصة للمعلمة (أ. بسمة الردادي) لإضافة الملفات وتعديل البيانات فقط. أدخلي الرمز السري للمتابعة.
            </p>

            <input
              type="password"
              required
              autoFocus
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value);
                setPinError(null);
              }}
              placeholder="الرمز السري للمعلمة..."
              className="w-full min-h-[46px] bg-lavenderLight border border-purple-200 focus:border-pinkVibrant rounded-2xl px-4 py-2.5 text-base font-bold text-slate-800 focus:outline-none"
            />

            {pinError && (
              <p className="text-xs font-extrabold text-rose-600">{pinError}</p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPinModalOpen(false)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="min-h-[42px] px-6 py-2 rounded-xl bg-gradient-to-l from-pinkVibrant to-mauveDeep text-white font-extrabold text-sm shadow-sm"
              >
                دخول
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
