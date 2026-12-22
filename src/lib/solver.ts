import {
  DEFAULT_CONFIG,
  PERIODS,
  ROOM_FREE_PERIODS,
  ROOMS,
  TEACHER_FREE_PERIODS,
  TEACHERS,
  formatHourRange,
} from "./data";
import type {
  AffectedItem,
  ClassEntry,
  Outage,
  PeriodId,
  PeriodSlot,
  RepairResponse,
  RoomMeta,
  ScheduleConfig,
  SlotSnapshot,
  VerificationCheck,
  VerificationResult,
} from "./types";

function cloneEntry(entry: ClassEntry): ClassEntry {
  return {
    ...entry,
    previous: entry.previous ? { ...entry.previous } : null,
    changeHistory: [...entry.changeHistory],
  };
}

function resolveConfig(config?: ScheduleConfig) {
  const periods =
    config?.periods && config.periods.length > 0
      ? [...config.periods].sort((a, b) => a.start - b.start)
      : PERIODS;
  const teachers =
    config?.teachers && config.teachers.length > 0 ? config.teachers : TEACHERS;
  const rooms =
    config?.rooms && config.rooms.length > 0 ? config.rooms : ROOMS;
  const customTeachers = new Set<string>(config?.customTeachers ?? []);
  const periodMap = Object.fromEntries(periods.map((p) => [p.id, p]));
  const roomMap: Record<string, RoomMeta> = Object.fromEntries(
    rooms.map((r) => [r.name, r])
  );
  const periodIndex = (id: PeriodId) => periods.findIndex((p) => p.id === id);

  return {
    periods,
    teachers,
    rooms,
    customTeachers,
    periodMap,
    roomMap,
    periodIndex,
  };
}

export function isBlockedByOutage(
  type: "teacher" | "room",
  name: string,
  periodId: PeriodId,
  outages: Outage[],
  periods: PeriodSlot[] = PERIODS
): Outage | null {
  const slot = periods.find((p) => p.id === periodId);
  if (!slot) return null;
  for (const o of outages) {
    if (
      o.type === type &&
      o.name === name &&
      o.from <= slot.start &&
      slot.end <= o.to
    ) {
      return o;
    }
  }
  return null;
}

export function isTeacherAllowedInPeriod(
  teacher: string,
  periodId: PeriodId,
  entry: ClassEntry,
  config?: ScheduleConfig
): boolean {
  const { teachers, customTeachers } = resolveConfig(config);
  if (!teachers.includes(teacher)) return false;
  if (entry.originalTeacher === teacher && entry.originalPeriod === periodId) {
    return true;
  }
  // Custom user-added teachers are treated as available in any period unless booked/out.
  if (customTeachers.has(teacher)) return true;
  // Canonical teachers strictly respect their declared free periods.
  return (TEACHER_FREE_PERIODS[teacher] ?? []).includes(periodId);
}

export function isRoomAllowedInPeriod(
  room: string,
  periodId: PeriodId,
  entry: ClassEntry,
  config?: ScheduleConfig
): boolean {
  const { roomMap } = resolveConfig(config);
  const meta = roomMap[room];
  if (!meta) return false;
  if (entry.isLab && !meta.isLab) return false;
  if (!entry.isLab && meta.isLab) return false;
  if (entry.originalRoom === room && entry.originalPeriod === periodId) {
    return true;
  }
  // Custom user-added rooms are available in any period unless booked/out.
  if (meta.custom) return true;
  return (ROOM_FREE_PERIODS[room] ?? []).includes(periodId);
}

export function mergeOutages(existing: Outage[], incoming: Outage[]): Outage[] {
  const result: Outage[] = [];
  const seen = new Set<string>();
  for (const o of [...existing, ...incoming]) {
    const key = `${o.type}:${o.name}:${o.from}:${o.to}`;
    if (!seen.has(key)) {
      seen.add(key);
      result.push({ ...o });
    }
  }
  return result;
}

interface Candidate {
  period: PeriodId;
  teacher: string;
  room: string;
  score: number;
}

function getConflictCause(
  entry: ClassEntry,
  outages: Outage[],
  periods: PeriodSlot[]
): string[] {
  const causes: string[] = [];
  const teacherOut = isBlockedByOutage(
    "teacher",
    entry.teacher,
    entry.period,
    outages,
    periods
  );
  if (teacherOut) {
    causes.push(
      `${entry.teacher} is unavailable (${formatHourRange(
        teacherOut.from,
        teacherOut.to
      )})`
    );
  }
  const roomOut = isBlockedByOutage(
    "room",
    entry.room,
    entry.period,
    outages,
    periods
  );
  if (roomOut) {
    causes.push(
      `${entry.room} is unavailable (${formatHourRange(
        roomOut.from,
        roomOut.to
      )})`
    );
  }
  return causes;
}

function buildCandidates(
  entry: ClassEntry,
  placed: ClassEntry[],
  outages: Outage[],
  teacherLoad: Record<string, number>,
  config?: ScheduleConfig
): Candidate[] {
  const { periods, teachers, rooms, periodIndex } = resolveConfig(config);
  const origIdx = periodIndex(entry.originalPeriod);
  const currIdx = periodIndex(entry.period);
  const minPeriodIdx = Math.max(0, origIdx, currIdx);
  const candidates: Candidate[] = [];

  for (let pi = minPeriodIdx; pi < periods.length; pi++) {
    const p = periods[pi];
    const periodId = p.id;

    const classBusy = placed.some(
      (other) =>
        other.id !== entry.id &&
        other.className === entry.className &&
        other.period === periodId
    );
    if (classBusy) continue;

    for (const teacher of teachers) {
      if (isBlockedByOutage("teacher", teacher, periodId, outages, periods))
        continue;
      if (!isTeacherAllowedInPeriod(teacher, periodId, entry, config)) continue;
      const teacherBusy = placed.some(
        (other) =>
          other.id !== entry.id &&
          other.teacher === teacher &&
          other.period === periodId
      );
      if (teacherBusy) continue;

      for (const roomMeta of rooms) {
        const room = roomMeta.name;
        if (isBlockedByOutage("room", room, periodId, outages, periods))
          continue;
        if (!isRoomAllowedInPeriod(room, periodId, entry, config)) continue;
        const roomBusy = placed.some(
          (other) =>
            other.id !== entry.id &&
            other.room === room &&
            other.period === periodId
        );
        if (roomBusy) continue;

        const periodDelta = pi - Math.max(0, currIdx);
        const teacherChanged = teacher !== entry.teacher ? 1 : 0;
        const roomChanged = room !== entry.room ? 1 : 0;
        const load = teacherLoad[teacher] ?? 0;

        const score =
          periodDelta * 1000 +
          teacherChanged * 100 +
          roomChanged * 50 +
          load * 20;

        candidates.push({ period: periodId, teacher, room, score });
      }
    }
  }

  candidates.sort((a, b) => {
    if (a.score !== b.score) return a.score - b.score;
    const piDiff = periodIndex(a.period) - periodIndex(b.period);
    if (piDiff !== 0) return piDiff;
    const tDiff = a.teacher.localeCompare(b.teacher);
    if (tDiff !== 0) return tDiff;
    return a.room.localeCompare(b.room);
  });

  return candidates;
}

function buildReason(
  entry: ClassEntry,
  chosen: Candidate,
  causes: string[],
  wasEarlierFix: boolean,
  teacherLoadBefore: number,
  outages: Outage[],
  config?: ScheduleConfig
): string {
  const { periods, rooms } = resolveConfig(config);
  const parts: string[] = [];

  if (wasEarlierFix) {
    parts.push(
      `Earlier fix broken: ${causes.join(" and ")} (was covering for ${
        entry.originalTeacher
      }${entry.originalRoom !== entry.room ? ` in ${entry.originalRoom}` : ""}).`
    );
  } else {
    parts.push(`${causes.join(" and ")}.`);
  }

  const changes: string[] = [];
  if (chosen.teacher !== entry.teacher) {
    const loadNote =
      teacherLoadBefore === 0
        ? "no other classes today"
        : `${teacherLoadBefore} other class${
            teacherLoadBefore === 1 ? "" : "es"
          } today`;
    changes.push(`${chosen.teacher} replaces ${entry.teacher} (${loadNote})`);
  }
  if (chosen.room !== entry.room) {
    changes.push(
      `moved to ${chosen.room}${entry.isLab ? " (lab)" : ""} from ${entry.room}`
    );
  }
  if (chosen.period !== entry.period) {
    const samePeriodBlocked =
      entry.isLab &&
      rooms
        .filter((r) => r.isLab)
        .every(
          (r) =>
            !!isBlockedByOutage("room", r.name, entry.period, outages, periods) ||
            !isRoomAllowedInPeriod(r.name, entry.period, entry, config)
        );
    changes.push(
      `shifted ${entry.period} → ${chosen.period}${
        samePeriodBlocked
          ? " (no lab free in " + entry.period + ")"
          : " (later free slot)"
      }`
    );
  } else {
    changes.push(`kept in ${chosen.period}`);
  }

  if (wasEarlierFix) {
    parts.push(`Repaired: ${changes.join(", ")}.`);
  } else {
    parts.push(
      `${changes.join(", ").replace(/^./, (c) => c.toUpperCase())}.`
    );
  }

  return parts.join(" ");
}

function buildRejectedOptions(
  entry: ClassEntry,
  chosen: Candidate | null,
  outages: Outage[],
  placed: ClassEntry[],
  config?: ScheduleConfig
): string[] {
  const { periods, teachers, rooms, periodIndex } = resolveConfig(config);
  const reasons: string[] = [];
  const seen = new Set<string>();
  const add = (line: string) => {
    if (!seen.has(line)) {
      seen.add(line);
      reasons.push(line);
    }
  };

  const targetPeriod = entry.period;
  const startIdx = Math.max(
    0,
    periodIndex(entry.originalPeriod),
    periodIndex(entry.period)
  );

  // Explain why every other teacher in the original/current period wasn't chosen
  for (const t of teachers) {
    if (chosen && chosen.period === targetPeriod && chosen.teacher === t) continue;
    const tOut = isBlockedByOutage("teacher", t, targetPeriod, outages, periods);
    if (tOut) {
      add(`${t} (${targetPeriod}): unavailable (${formatHourRange(tOut.from, tOut.to)})`);
      continue;
    }
    const busy = placed.find(
      (o) => o.id !== entry.id && o.status !== "unfixed" && o.period === targetPeriod && o.teacher === t
    );
    if (busy) {
      add(`${t} (${targetPeriod}): teaching ${busy.className} ${busy.subject}`);
      continue;
    }
    if (!isTeacherAllowedInPeriod(t, targetPeriod, entry, config)) {
      add(`${t} (${targetPeriod}): not free in ${targetPeriod}`);
      continue;
    }
    if (chosen && chosen.period === targetPeriod && chosen.teacher !== t) {
      const candLoad = placed.filter(
        (o) => o.id !== entry.id && o.status !== "unfixed" && o.teacher === t
      ).length;
      const chosenLoad = placed.filter(
        (o) => o.id !== entry.id && o.status !== "unfixed" && o.teacher === chosen.teacher
      ).length;
      if (candLoad > chosenLoad) {
        add(
          `${t} (${targetPeriod}): higher load today (${candLoad} class${
            candLoad === 1 ? "" : "es"
          } vs ${chosenLoad} for ${chosen.teacher})`
        );
      } else {
        add(`${t} (${targetPeriod}): lower priority tie-break than ${chosen.teacher}`);
      }
    }
  }

  // Explain why rooms weren't chosen when room is blocked, lab-restricted, or changed
  const roomWasBlocked = Boolean(
    isBlockedByOutage("room", entry.room, targetPeriod, outages, periods)
  );
  if (roomWasBlocked || (chosen && chosen.room !== entry.room) || !chosen) {
    const nonLabNames: string[] = [];
    for (const r of rooms) {
      if (chosen && chosen.period === targetPeriod && chosen.room === r.name) continue;
      if (entry.isLab && !r.isLab) {
        nonLabNames.push(r.name);
        continue;
      }
      if (!entry.isLab && r.isLab) continue;
      const rOut = isBlockedByOutage("room", r.name, targetPeriod, outages, periods);
      if (rOut) {
        add(`${r.name} (${targetPeriod}): unavailable (${formatHourRange(rOut.from, rOut.to)})`);
        continue;
      }
      const busy = placed.find(
        (o) => o.id !== entry.id && o.status !== "unfixed" && o.period === targetPeriod && o.room === r.name
      );
      if (busy) {
        add(`${r.name} (${targetPeriod}): occupied by ${busy.className} ${busy.subject}`);
        continue;
      }
      if (!isRoomAllowedInPeriod(r.name, targetPeriod, entry, config)) {
        add(`${r.name} (${targetPeriod}): not free in ${targetPeriod}`);
      }
    }
    if (nonLabNames.length > 0 && entry.isLab) {
      add(`Rooms ${nonLabNames.join(", ")} (${targetPeriod}): not a lab`);
    }
  }

  // If unfixed or shifted later, explain later period blockers briefly
  if (!chosen) {
    for (let pi = startIdx + 1; pi < periods.length; pi++) {
      const p = periods[pi].id;
      const classBusy = placed.find(
        (o) => o.id !== entry.id && o.status !== "unfixed" && o.className === entry.className && o.period === p
      );
      if (classBusy) {
        add(`${p} slot: ${entry.className} already has ${classBusy.subject}`);
        continue;
      }
      const busyTeachers = teachers
        .filter((t) => !isBlockedByOutage("teacher", t, p, outages, periods))
        .map((t) => {
          const b = placed.find(
            (o) => o.id !== entry.id && o.status !== "unfixed" && o.period === p && o.teacher === t
          );
          if (b) return `${t} teaching ${b.className} ${b.subject}`;
          if (!isTeacherAllowedInPeriod(t, p, entry, config)) return `${t} not free`;
          return null;
        })
        .filter((x): x is string => x !== null);
      if (busyTeachers.length > 0) {
        add(`${p} slot: ${busyTeachers.join("; ")}`);
      }
    }
  }

  return reasons.slice(0, 8);
}

function buildUnfixedReason(
  entry: ClassEntry,
  causes: string[],
  wasEarlierFix: boolean,
  outages: Outage[],
  placed: ClassEntry[],
  config?: ScheduleConfig
): string {
  const { periods, teachers, rooms, periodIndex } = resolveConfig(config);
  const details: string[] = [];
  if (wasEarlierFix) {
    details.push(
      `Earlier fix broken: ${causes.join(" and ")} (original: ${
        entry.originalTeacher
      }, ${entry.originalRoom}, ${entry.originalPeriod}).`
    );
  } else {
    details.push(`${causes.join(" and ")}.`);
  }

  const startIdx = Math.max(
    0,
    periodIndex(entry.originalPeriod),
    periodIndex(entry.period)
  );
  const blockers: string[] = [];

  for (let pi = startIdx; pi < periods.length; pi++) {
    const p = periods[pi].id;
    const classBusyWith = placed.find(
      (o) =>
        o.id !== entry.id && o.className === entry.className && o.period === p
    );
    if (classBusyWith && p !== entry.period) {
      blockers.push(`${p}: ${entry.className} already has ${classBusyWith.subject}`);
      continue;
    }

    const validTeachers = teachers.filter(
      (t) =>
        !isBlockedByOutage("teacher", t, p, outages, periods) &&
        isTeacherAllowedInPeriod(t, p, entry, config) &&
        !placed.some((o) => o.id !== entry.id && o.teacher === t && o.period === p)
    );
    const validRooms = rooms.filter(
      (r) =>
        !isBlockedByOutage("room", r.name, p, outages, periods) &&
        isRoomAllowedInPeriod(r.name, p, entry, config) &&
        !placed.some(
          (o) => o.id !== entry.id && o.room === r.name && o.period === p
        )
    );

    if (validTeachers.length === 0) {
      blockers.push(`${p}: no free ${entry.isLab ? "lab " : ""}teacher`);
    } else if (validRooms.length === 0) {
      blockers.push(`${p}: no free ${entry.isLab ? "lab" : "room"}`);
    }
  }

  if (blockers.length > 0) {
    details.push(`Cannot reassign (${blockers.join("; ")}).`);
  } else {
    details.push(
      "No conflict-free replacement exists in the same or a later period."
    );
  }

  return details.join(" ");
}

/**
 * Independent verifier checking every constraint against the active schedule config.
 */
export function verifyTimetable(
  timetable: ClassEntry[],
  activeOutages: Outage[],
  config?: ScheduleConfig
): VerificationResult {
  const { periods, teachers, roomMap, periodIndex } = resolveConfig(config);
  const checks: VerificationCheck[] = [];
  const errors: string[] = [];

  const active = timetable.filter((c) => c.status !== "unfixed");

  // 1. No teacher double-booked
  const teacherSlots = new Map<string, ClassEntry>();
  const teacherConflicts: string[] = [];
  for (const c of active) {
    const key = `${c.period}::${c.teacher}`;
    const prev = teacherSlots.get(key);
    if (prev) {
      teacherConflicts.push(
        `${c.teacher} double-booked at ${c.period} (${prev.className} ${prev.subject} & ${c.className} ${c.subject})`
      );
    } else {
      teacherSlots.set(key, c);
    }
  }
  checks.push({
    id: "teacher-double-book",
    label: "No teacher double-booked",
    passed: teacherConflicts.length === 0,
    detail:
      teacherConflicts.length === 0
        ? "All active teachers teach at most 1 class per period."
        : teacherConflicts.join("; "),
  });
  errors.push(...teacherConflicts);

  // 2. No class double-booked
  const classSlots = new Map<string, ClassEntry>();
  const classConflicts: string[] = [];
  for (const c of active) {
    const key = `${c.period}::${c.className}`;
    const prev = classSlots.get(key);
    if (prev) {
      classConflicts.push(
        `${c.className} double-booked at ${c.period} (${prev.subject} & ${c.subject})`
      );
    } else {
      classSlots.set(key, c);
    }
  }
  checks.push({
    id: "class-double-book",
    label: "No class double-booked",
    passed: classConflicts.length === 0,
    detail:
      classConflicts.length === 0
        ? "Each batch attends at most 1 class per period."
        : classConflicts.join("; "),
  });
  errors.push(...classConflicts);

  // 3. No room double-booked
  const roomSlots = new Map<string, ClassEntry>();
  const roomConflicts: string[] = [];
  for (const c of active) {
    const key = `${c.period}::${c.room}`;
    const prev = roomSlots.get(key);
    if (prev) {
      roomConflicts.push(
        `${c.room} double-booked at ${c.period} (${prev.className} ${prev.subject} & ${c.className} ${c.subject})`
      );
    } else {
      roomSlots.set(key, c);
    }
  }
  checks.push({
    id: "room-double-book",
    label: "No room double-booked",
    passed: roomConflicts.length === 0,
    detail:
      roomConflicts.length === 0
        ? "All occupied rooms host a single class per period."
        : roomConflicts.join("; "),
  });
  errors.push(...roomConflicts);

  // 4. Lab requirement & no invented entities
  const labErrors: string[] = [];
  const entityErrors: string[] = [];
  for (const c of active) {
    if (!teachers.includes(c.teacher)) {
      entityErrors.push(
        `Unknown teacher "${c.teacher}" on ${c.className} ${c.subject}`
      );
    }
    const roomMeta = roomMap[c.room];
    if (!roomMeta) {
      entityErrors.push(
        `Unknown room "${c.room}" on ${c.className} ${c.subject}`
      );
    } else if (c.isLab && !roomMeta.isLab) {
      labErrors.push(
        `${c.className} ${c.subject} (lab) assigned to non-lab room ${c.room}`
      );
    }
  }
  checks.push({
    id: "lab-rooms",
    label: "Labs placed in lab rooms",
    passed: labErrors.length === 0,
    detail:
      labErrors.length === 0
        ? "Every active lab session is assigned to an actual lab."
        : labErrors.join("; "),
  });
  errors.push(...labErrors);

  checks.push({
    id: "known-entities",
    label: "No invented teachers or rooms",
    passed: entityErrors.length === 0,
    detail:
      entityErrors.length === 0
        ? "Every teacher and room exists in the college registry."
        : entityErrors.join("; "),
  });
  errors.push(...entityErrors);

  // 5. Availability & period order rules
  const availErrors: string[] = [];
  for (const c of active) {
    const tOut = isBlockedByOutage(
      "teacher",
      c.teacher,
      c.period,
      activeOutages,
      periods
    );
    if (tOut)
      availErrors.push(
        `${c.teacher} is unavailable for ${c.className} ${c.subject} at ${c.period}`
      );
    const rOut = isBlockedByOutage(
      "room",
      c.room,
      c.period,
      activeOutages,
      periods
    );
    if (rOut)
      availErrors.push(
        `${c.room} is unavailable for ${c.className} ${c.subject} at ${c.period}`
      );
    if (!isTeacherAllowedInPeriod(c.teacher, c.period, c, config)) {
      availErrors.push(`${c.teacher} is not listed as free at ${c.period}`);
    }
    if (!isRoomAllowedInPeriod(c.room, c.period, c, config)) {
      availErrors.push(`${c.room} is not listed as free at ${c.period}`);
    }
    const currIdx = periodIndex(c.period);
    const origIdx = periodIndex(c.originalPeriod);
    if (currIdx >= 0 && origIdx >= 0 && currIdx < origIdx) {
      availErrors.push(
        `${c.className} ${c.subject} moved earlier (${c.originalPeriod} → ${c.period})`
      );
    }
  }
  checks.push({
    id: "availability-respect",
    label: "Availability & period rules honored",
    passed: availErrors.length === 0,
    detail:
      availErrors.length === 0
        ? "All active assignments respect free slots, outages, and later-only moves."
        : availErrors.join("; "),
  });
  errors.push(...availErrors);

  return {
    valid: errors.length === 0,
    checks,
    errors,
  };
}

function generateStudentNotice(
  affected: AffectedItem[],
  unfixedClasses: string[],
  dateLabel?: string
): string {
  const header = dateLabel
    ? `📢 *Timetable Update — ${dateLabel}*`
    : "📢 *Timetable Update — Today*";
  const lines: string[] = [header];

  const fixed = affected.filter((a) => a.status !== "unfixed" && a.to);
  const unfixed = affected.filter((a) => a.status === "unfixed");

  if (fixed.length === 0 && unfixed.length === 0) {
    return dateLabel
      ? `No timetable changes required for ${dateLabel}. All classes run as scheduled.`
      : "No timetable changes required. All classes run as scheduled.";
  }

  if (fixed.length > 0) {
    lines.push("");
    for (const item of fixed) {
      const to = item.to!;
      const parts: string[] = [];
      if (to.period !== item.from.period) {
        parts.push(`moved from ${item.from.period} to ${to.period}`);
      } else {
        parts.push(`at ${to.period}`);
      }
      if (to.teacher !== item.from.teacher) {
        parts.push(`with ${to.teacher} (replacing ${item.from.teacher})`);
      } else {
        parts.push(`with ${to.teacher}`);
      }
      if (to.room !== item.from.room) {
        parts.push(`in ${to.room} (was ${item.from.room})`);
      } else {
        parts.push(`in ${to.room}`);
      }
      const repairTag = item.repairedEarlierFix ? " [Updated]" : "";
      lines.push(
        `• ${item.className} ${item.subject}${repairTag}: ${parts.join(", ")}.`
      );
    }
  }

  if (unfixed.length > 0) {
    lines.push("");
    lines.push("⚠️ *Needs Coordinator Confirmation:*");
    for (const item of unfixed) {
      lines.push(
        `• ${item.className} ${item.subject} (${item.from.period}, ${item.from.room}): currently unfixed — please wait for an updated schedule.`
      );
    }
  } else if (unfixedClasses.length > 0) {
    lines.push("");
    lines.push(`⚠️ Unfixed: ${unfixedClasses.join(", ")} — update to follow.`);
  }

  lines.push("");
  lines.push("— Timetable Coordinator");
  return lines.join("\n");
}

/**
 * Deterministic backtracking solver (no AI).
 */
export function repairTimetable(
  currentTimetable: ClassEntry[],
  existingOutages: Outage[],
  newOutages: Outage[],
  config?: ScheduleConfig,
  dateLabel?: string
): RepairResponse {
  const effectiveConfig = config ?? DEFAULT_CONFIG;
  const { periods, teachers, periodIndex } = resolveConfig(effectiveConfig);
  const activeOutages = mergeOutages(existingOutages, newOutages);
  const working = currentTimetable.map(cloneEntry);

  const conflictedIds = new Set<string>();
  const healthy: ClassEntry[] = [];
  const conflicted: ClassEntry[] = [];

  for (const entry of working) {
    const causes = getConflictCause(entry, activeOutages, periods);
    if (causes.length > 0 || entry.status === "unfixed") {
      conflictedIds.add(entry.id);
      conflicted.push(entry);
    } else {
      healthy.push(entry);
    }
  }

  conflicted.sort((a, b) => {
    if (a.isLab !== b.isLab) return a.isLab ? -1 : 1;
    const piDiff = periodIndex(a.period) - periodIndex(b.period);
    if (piDiff !== 0) return piDiff;
    const cDiff = a.className.localeCompare(b.className);
    if (cDiff !== 0) return cDiff;
    return a.subject.localeCompare(b.subject);
  });

  interface SearchResult {
    fixedCount: number;
    totalScore: number;
    assignments: Map<string, Candidate | null>;
  }

  let best: SearchResult = {
    fixedCount: -1,
    totalScore: Number.POSITIVE_INFINITY,
    assignments: new Map(),
  };

  function computeTeacherLoad(list: ClassEntry[]): Record<string, number> {
    const load: Record<string, number> = {};
    for (const t of teachers) load[t] = 0;
    for (const c of list) {
      if (c.status !== "unfixed") {
        load[c.teacher] = (load[c.teacher] ?? 0) + 1;
      }
    }
    return load;
  }

  function search(
    idx: number,
    placed: ClassEntry[],
    assignments: Map<string, Candidate | null>,
    fixedCount: number,
    totalScore: number
  ) {
    const remaining = conflicted.length - idx;
    if (fixedCount + remaining < best.fixedCount) return;

    if (idx === conflicted.length) {
      if (
        fixedCount > best.fixedCount ||
        (fixedCount === best.fixedCount && totalScore < best.totalScore)
      ) {
        best = {
          fixedCount,
          totalScore,
          assignments: new Map(assignments),
        };
      }
      return;
    }

    const entry = conflicted[idx];
    const teacherLoad = computeTeacherLoad(placed);
    const candidates = buildCandidates(
      entry,
      placed,
      activeOutages,
      teacherLoad,
      effectiveConfig
    );

    for (const cand of candidates) {
      const assignedEntry: ClassEntry = {
        ...entry,
        period: cand.period,
        teacher: cand.teacher,
        room: cand.room,
        status: "changed",
      };
      placed.push(assignedEntry);
      assignments.set(entry.id, cand);
      search(
        idx + 1,
        placed,
        assignments,
        fixedCount + 1,
        totalScore + cand.score
      );
      assignments.delete(entry.id);
      placed.pop();
    }

    assignments.set(entry.id, null);
    search(idx + 1, placed, assignments, fixedCount, totalScore + 10000);
    assignments.delete(entry.id);
  }

  if (conflicted.length > 0) {
    search(0, [...healthy], new Map(), 0, 0);
  } else {
    best = { fixedCount: 0, totalScore: 0, assignments: new Map() };
  }

  const placedForReasons: ClassEntry[] = [...healthy];
  for (const entry of conflicted) {
    const cand = best.assignments.get(entry.id) ?? null;
    if (cand) {
      placedForReasons.push({
        ...entry,
        period: cand.period,
        teacher: cand.teacher,
        room: cand.room,
        status: "changed",
      });
    }
  }

  const healthyLoad = computeTeacherLoad(healthy);
  const affected: AffectedItem[] = [];
  const repairedEarlierFixes: string[] = [];
  const unfixedClasses: string[] = [];

  const updatedTimetable: ClassEntry[] = working.map((entry) => {
    if (!conflictedIds.has(entry.id)) {
      return entry;
    }

    const causes = getConflictCause(entry, activeOutages, periods);
    const wasEarlierFix =
      entry.status === "changed" ||
      entry.status === "repaired" ||
      entry.period !== entry.originalPeriod ||
      entry.teacher !== entry.originalTeacher ||
      entry.room !== entry.originalRoom;

    const fromSnapshot: SlotSnapshot = {
      period: entry.period,
      teacher: entry.teacher,
      room: entry.room,
    };
    const originalSnapshot: SlotSnapshot = {
      period: entry.originalPeriod,
      teacher: entry.originalTeacher,
      room: entry.originalRoom,
    };

    const chosen = best.assignments.get(entry.id) ?? null;

    if (chosen) {
      const reason = buildReason(
        entry,
        chosen,
        causes,
        wasEarlierFix,
        healthyLoad[chosen.teacher] ?? 0,
        activeOutages,
        effectiveConfig
      );
      if (wasEarlierFix) {
        repairedEarlierFixes.push(`${entry.className} ${entry.subject}`);
      }
      const nextStatus = wasEarlierFix ? "repaired" : "changed";
      const toSnapshot: SlotSnapshot = {
        period: chosen.period,
        teacher: chosen.teacher,
        room: chosen.room,
      };
      affected.push({
        classId: entry.id,
        className: entry.className,
        subject: entry.subject,
        isLab: entry.isLab,
        status: nextStatus,
        repairedEarlierFix: wasEarlierFix,
        from: fromSnapshot,
        to: toSnapshot,
        original: originalSnapshot,
        reason,
        rejectedOptions: buildRejectedOptions(
          entry,
          chosen,
          activeOutages,
          placedForReasons,
          effectiveConfig
        ),
      });

      return {
        ...entry,
        previous: fromSnapshot,
        period: chosen.period,
        teacher: chosen.teacher,
        room: chosen.room,
        status: nextStatus,
        repairedEarlierFix: wasEarlierFix,
        fixReason: reason,
        unfixedReason: null,
        changeHistory: [...entry.changeHistory, reason],
      };
    }

    const unfixedReason = buildUnfixedReason(
      entry,
      causes.length > 0 ? causes : ["Previous outage still unresolved"],
      wasEarlierFix,
      activeOutages,
      placedForReasons,
      effectiveConfig
    );
    const label = `${entry.className} ${entry.subject}`;
    unfixedClasses.push(label);
    if (wasEarlierFix) {
      repairedEarlierFixes.push(label);
    }

    affected.push({
      classId: entry.id,
      className: entry.className,
      subject: entry.subject,
      isLab: entry.isLab,
      status: "unfixed",
      repairedEarlierFix: wasEarlierFix,
      from: fromSnapshot,
      to: null,
      original: originalSnapshot,
      reason: unfixedReason,
      rejectedOptions: buildRejectedOptions(
        entry,
        null,
        activeOutages,
        placedForReasons,
        effectiveConfig
      ),
    });

    return {
      ...entry,
      status: "unfixed",
      repairedEarlierFix: wasEarlierFix,
      unfixedReason,
      changeHistory: [...entry.changeHistory, unfixedReason],
    };
  });

  affected.sort((a, b) => {
    const order = { repaired: 0, changed: 1, unfixed: 2 };
    if (order[a.status] !== order[b.status])
      return order[a.status] - order[b.status];
    const piDiff = periodIndex(a.from.period) - periodIndex(b.from.period);
    if (piDiff !== 0) return piDiff;
    return a.className.localeCompare(b.className);
  });

  const verification = verifyTimetable(
    updatedTimetable,
    activeOutages,
    effectiveConfig
  );
  const notice = generateStudentNotice(affected, unfixedClasses, dateLabel);

  const fixedCount = affected.filter((a) => a.status !== "unfixed").length;
  let summary = "";
  if (affected.length === 0) {
    summary = "No classes affected by this update.";
  } else if (unfixedClasses.length === 0) {
    summary = `Resolved ${fixedCount} affected class${
      fixedCount === 1 ? "" : "es"
    }${
      repairedEarlierFixes.length > 0
        ? ` (repaired earlier fix for ${repairedEarlierFixes.join(", ")})`
        : ""
    }.`;
  } else if (fixedCount === 0) {
    summary = `Could not fix ${unfixedClasses.join(" and ")}.`;
  } else {
    summary = `Fixed ${fixedCount}, unable to fix ${unfixedClasses.join(" and ")}.`;
  }

  return {
    timetable: updatedTimetable,
    activeOutages,
    affected,
    unfixedClasses,
    notice,
    verification,
    repairedEarlierFixes,
    summary,
  };
}
