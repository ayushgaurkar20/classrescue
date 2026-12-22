import type {
  ClassEntry,
  PeriodId,
  PeriodSlot,
  RoomMeta,
  ScheduleConfig,
} from "./types";

export const PERIODS: PeriodSlot[] = [
  { id: "10-11", label: "10:00 – 11:00", start: 10, end: 11 },
  { id: "11-12", label: "11:00 – 12:00", start: 11, end: 12 },
  { id: "12-1", label: "12:00 – 1:00", start: 12, end: 13 },
];

export const PERIOD_MAP: Record<PeriodId, PeriodSlot> = {
  "10-11": PERIODS[0],
  "11-12": PERIODS[1],
  "12-1": PERIODS[2],
};

export const CLASSES: string[] = ["SY-A", "SY-B"];

export const TEACHERS: string[] = ["Patil", "Kulkarni", "Joshi", "Deshmukh"];

export const ROOMS: RoomMeta[] = [
  { name: "301", isLab: false, label: "Room 301" },
  { name: "302", isLab: false, label: "Room 302" },
  { name: "303", isLab: false, label: "Room 303" },
  { name: "Lab 1", isLab: true, label: "Lab 1" },
  { name: "Lab 2", isLab: true, label: "Lab 2" },
];

export const ROOM_MAP: Record<string, RoomMeta> = Object.fromEntries(
  ROOMS.map((r) => [r.name, r])
);

export const DEFAULT_CONFIG: ScheduleConfig = {
  periods: PERIODS,
  classes: CLASSES,
  teachers: TEACHERS,
  rooms: ROOMS,
  customTeachers: [],
};

export function cloneDefaultConfig(): ScheduleConfig {
  return {
    periods: PERIODS.map((p) => ({ ...p })),
    classes: [...CLASSES],
    teachers: [...TEACHERS],
    rooms: ROOMS.map((r) => ({ ...r })),
    customTeachers: [],
  };
}

/**
 * Extra free periods explicitly declared in the problem statement:
 * "Free only in these periods: Joshi 10-12, Deshmukh 11-1, Kulkarni 12-1,
 *  Room 303 10-1, Lab 1 12-1."
 */
export const TEACHER_FREE_PERIODS: Record<string, PeriodId[]> = {
  Patil: [],
  Joshi: ["10-11", "11-12"],
  Deshmukh: ["11-12", "12-1"],
  Kulkarni: ["12-1"],
};

export const ROOM_FREE_PERIODS: Record<string, PeriodId[]> = {
  "301": [],
  "302": [],
  "303": ["10-11", "11-12", "12-1"],
  "Lab 1": ["12-1"],
  "Lab 2": [],
};

export const INITIAL_TIMETABLE: ClassEntry[] = [
  {
    id: "sy-a-dsa",
    className: "SY-A",
    subject: "DSA",
    isLab: false,
    period: "10-11",
    teacher: "Patil",
    room: "301",
    originalPeriod: "10-11",
    originalTeacher: "Patil",
    originalRoom: "301",
    previous: null,
    status: "ok",
    repairedEarlierFix: false,
    fixReason: null,
    unfixedReason: null,
    changeHistory: [],
  },
  {
    id: "sy-a-dbms-lab",
    className: "SY-A",
    subject: "DBMS Lab",
    isLab: true,
    period: "11-12",
    teacher: "Kulkarni",
    room: "Lab 2",
    originalPeriod: "11-12",
    originalTeacher: "Kulkarni",
    originalRoom: "Lab 2",
    previous: null,
    status: "ok",
    repairedEarlierFix: false,
    fixReason: null,
    unfixedReason: null,
    changeHistory: [],
  },
  {
    id: "sy-b-dsa",
    className: "SY-B",
    subject: "DSA",
    isLab: false,
    period: "11-12",
    teacher: "Patil",
    room: "302",
    originalPeriod: "11-12",
    originalTeacher: "Patil",
    originalRoom: "302",
    previous: null,
    status: "ok",
    repairedEarlierFix: false,
    fixReason: null,
    unfixedReason: null,
    changeHistory: [],
  },
  {
    id: "sy-b-maths",
    className: "SY-B",
    subject: "Maths",
    isLab: false,
    period: "12-1",
    teacher: "Joshi",
    room: "302",
    originalPeriod: "12-1",
    originalTeacher: "Joshi",
    originalRoom: "302",
    previous: null,
    status: "ok",
    repairedEarlierFix: false,
    fixReason: null,
    unfixedReason: null,
    changeHistory: [],
  },
];

export function cloneInitialTimetable(): ClassEntry[] {
  return INITIAL_TIMETABLE.map((entry) => ({
    ...entry,
    previous: entry.previous ? { ...entry.previous } : null,
    changeHistory: [...entry.changeHistory],
  }));
}

export interface SampleMessage {
  step: number;
  text: string;
  hint: string;
}

export const SAMPLE_MESSAGES: SampleMessage[] = [
  {
    step: 1,
    text: "Patil sir is on leave after 11",
    hint: "Substitutes Deshmukh for SY-B DSA",
  },
  {
    step: 2,
    text: "Lab 2 PCs are down today",
    hint: "Moves SY-A DBMS Lab to Lab 1, 12-1",
  },
  {
    step: 3,
    text: "Deshmukh is absent today",
    hint: "Repairs earlier fix using Joshi",
  },
  {
    step: 4,
    text: "Joshi is also absent today",
    hint: "Flags SY-B DSA & Maths unfixed",
  },
  {
    step: 5,
    text: "Patil sir is on leave",
    hint: "Asks for missing time (reset first)",
  },
];

export function formatHourNumber(h: number): string {
  const whole = Math.floor(h);
  const mins = Math.round((h - whole) * 60);
  const h12 = whole > 12 ? whole - 12 : whole === 0 ? 12 : whole;
  if (mins === 0) return String(h12);
  return `${h12}:${String(mins).padStart(2, "0")}`;
}

export function formatHour24(h: number): string {
  const whole = Math.floor(h);
  const mins = Math.round((h - whole) * 60);
  return `${String(whole).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

export function formatPeriodLabel(start: number, end: number): string {
  const fmt = (h: number) => {
    const whole = Math.floor(h);
    const mins = Math.round((h - whole) * 60);
    const h12 = whole > 12 ? whole - 12 : whole === 0 ? 12 : whole;
    return `${h12}:${String(mins).padStart(2, "0")}`;
  };
  return `${fmt(start)} – ${fmt(end)}`;
}

export function formatPeriodId(start: number, end: number): string {
  return `${formatHourNumber(start)}-${formatHourNumber(end)}`;
}

export function formatHourRange(from: number, to: number): string {
  if (from === 10 && to === 13) return "10–1 (all day)";
  return `${formatHourNumber(from)}–${formatHourNumber(to)}`;
}

export function formatClockRange(from: number, to: number): string {
  const fmt = (h: number) => {
    const whole = Math.floor(h);
    const mins = Math.round((h - whole) * 60);
    const h12 = whole > 12 ? whole - 12 : whole === 0 ? 12 : whole;
    return `${h12}:${String(mins).padStart(2, "0")}`;
  };
  return `${fmt(from)}–${fmt(to)}`;
}

/**
 * Human-readable summary of parsed outages, e.g.
 * "Patil unavailable, 11:00–1:00"
 */
export function formatUnderstood(
  outages: Array<{ type: "teacher" | "room"; name: string; from: number; to: number }>
): string {
  if (!outages || outages.length === 0) return "";
  return outages
    .map((o) => `${o.name} unavailable, ${formatClockRange(o.from, o.to)}`)
    .join("; ");
}

export function getTodayDateISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatFullDateLabel(dateISO: string): string {
  const [y, m, d] = dateISO.split("-").map(Number);
  if (!y || !m || !d) return dateISO;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function getWeekdayName(dateISO: string): string {
  const [y, m, d] = dateISO.split("-").map(Number);
  if (!y || !m || !d) return "";
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString("en-IN", { weekday: "long" });
}

export function shiftDateISO(dateISO: string, deltaDays: number): string {
  const [y, m, d] = dateISO.split("-").map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, "0");
  const nd = String(dt.getDate()).padStart(2, "0");
  return `${ny}-${nm}-${nd}`;
}

export function parseTimeToHour(timeStr: string): number {
  const [hh, mm] = timeStr.split(":").map(Number);
  return (hh || 0) + (mm || 0) / 60;
}
