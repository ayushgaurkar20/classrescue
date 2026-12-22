export type PeriodId = string;

export type OutageType = "teacher" | "room";

export interface PeriodSlot {
  id: PeriodId;
  label: string;
  start: number; // e.g. 9, 10, 11, 12, 13, 14 (supports decimals like 10.5)
  end: number; // e.g. 10, 11, 12, 13, 14, 15
}

export interface RoomMeta {
  name: string;
  isLab: boolean;
  label: string;
  /** True for user-added rooms (available in all periods unless booked/out) */
  custom?: boolean;
}

export interface ScheduleConfig {
  periods: PeriodSlot[];
  classes: string[];
  teachers: string[];
  rooms: RoomMeta[];
  /** Custom teachers added by user (available across all periods unless booked/out) */
  customTeachers?: string[];
  /** Selected date in YYYY-MM-DD format */
  date?: string;
}

export interface Outage {
  type: OutageType;
  name: string;
  from: number; // inclusive hour
  to: number; // exclusive hour
}

export interface ParseResponse {
  outages: Outage[];
  clarify: string | null;
  understood?: string | null;
  source?: "gemini" | "fallback";
  fallbackReason?: string;
  error?: string;
}

export type ClassStatus = "ok" | "changed" | "repaired" | "unfixed";

export interface SlotSnapshot {
  period: PeriodId;
  teacher: string;
  room: string;
}

export interface ClassEntry {
  id: string;
  className: string; // e.g. "SY-A", "SY-B"
  subject: string; // e.g. "DSA", "DBMS Lab", "Maths"
  isLab: boolean;
  // Current effective assignment
  period: PeriodId;
  teacher: string;
  room: string;
  // Baseline original assignment (immutable until user explicitly edits)
  originalPeriod: PeriodId;
  originalTeacher: string;
  originalRoom: string;
  // Previous assignment before the latest change (for struck-through diff display)
  previous: SlotSnapshot | null;
  // Status flags
  status: ClassStatus;
  repairedEarlierFix: boolean;
  fixReason: string | null;
  unfixedReason: string | null;
  changeHistory: string[];
  /** True when manually added by the coordinator */
  isCustom?: boolean;
}

export interface AffectedItem {
  classId: string;
  className: string;
  subject: string;
  isLab: boolean;
  status: "changed" | "repaired" | "unfixed";
  repairedEarlierFix: boolean;
  from: SlotSnapshot;
  to: SlotSnapshot | null; // null when unfixed
  original: SlotSnapshot;
  reason: string;
  rejectedOptions: string[];
}

export interface VerificationCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface VerificationResult {
  valid: boolean;
  checks: VerificationCheck[];
  errors: string[];
}

export interface RepairRequest {
  timetable: ClassEntry[];
  activeOutages: Outage[];
  newOutages: Outage[];
  config?: ScheduleConfig;
  dateLabel?: string;
}

export interface RepairResponse {
  timetable: ClassEntry[];
  activeOutages: Outage[];
  affected: AffectedItem[];
  unfixedClasses: string[];
  notice: string;
  verification: VerificationResult;
  repairedEarlierFixes: string[];
  summary: string;
}

export interface HistoryItem {
  id: string;
  message: string;
  understood: string | null;
  outages: Outage[];
  source: "gemini" | "fallback";
  timestamp: string;
  summary: string;
  affectedCount: number;
  unfixedCount: number;
}
