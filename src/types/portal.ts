export type YearKey = "1448" | "1449" | "1450";
export type SemesterKey = "sem1" | "sem2";
export type PeriodKey = "p1" | "p2";
export type ClassKey = "2-6" | "2-5" | "2-4";
export type PortalSection = "braah" | "achievers" | "exhibition";

export interface StudentRecord {
  name: string;
  code: string;
  completed: number;
  score: number;
  avgAcc: number;
  lateCount: number;
  cert: boolean;
  earlyCompleter?: boolean;
  topics: Record<string, number>;
  lateTopics?: string[];
  missingTopics?: string[];
}

export interface AchieverRecord {
  id: string;
  name: string;
  code: string;
  track: string;
  scoreLabel: string;
  percentage: number;
  notes?: string;
  isAutoExhibition?: boolean;
  attachedWork?: ExhibitionWork;
}

export type ExhibitionCategory =
  | "القصص التفاعلية الرقمية"
  | "المجلات والصحف الإلكترونية"
  | "الخط العربي والتصميم الرقمي"
  | "البودكاست والإلقاء الصوتي"
  | "المبادرات والبرمجيات اللغوية";

export interface ExhibitionWork {
  id: string;
  studentName: string;
  code: string;
  projectTitle: string;
  category: ExhibitionCategory;
  description: string;
  projectUrl?: string;
  filePath?: string;
  cheers: number;
  source?: "synced" | "manual";
  pavilionName?: string;
  aiTool?: string;
  learningOutcome?: string;
  classRoomLabel?: string;
  classKey?: ClassKey;
  yearKey?: YearKey;
  status?: "approved" | "featured";
  createdAt?: string;
}

export interface ExhibitionSyncSettings {
  exhibitionUrl: string;
  autoSyncEnabled: boolean;
  autoAttachCertificates: boolean;
  syncIntervalSeconds: number;
  lastSyncedAt: string | null;
}

export type AllRecordsMap = Record<string, StudentRecord[]>;
export type AllAchieversMap = Record<string, AchieverRecord[]>;
export type AllExhibitionsMap = Record<string, ExhibitionWork[]>;

export type CertificateTemplateKey =
  | "auto"
  | "braah"
  | "exhibition"
  | "achievement";

export interface CertificatePayload {
  recipientName: string;
  code: string;
  section: PortalSection;
  template?: Exclude<CertificateTemplateKey, "auto">;
  heading: string;
  badgeText: string;
  introLine?: string;
  reasonLine: string;
  teacherTitle?: string;
}
