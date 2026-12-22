import { PERIODS, ROOMS, TEACHERS } from "./data";
import type {
  Outage,
  OutageType,
  ParseResponse,
  PeriodSlot,
  RoomMeta,
  ScheduleConfig,
} from "./types";

function buildLookups(config?: ScheduleConfig) {
  const teachers =
    config?.teachers && config.teachers.length > 0 ? config.teachers : TEACHERS;
  const rooms =
    config?.rooms && config.rooms.length > 0 ? config.rooms : ROOMS;
  const periods =
    config?.periods && config.periods.length > 0
      ? [...config.periods].sort((a, b) => a.start - b.start)
      : PERIODS;

  const minHour = Math.min(...periods.map((p) => p.start));
  const maxHour = Math.max(...periods.map((p) => p.end));

  const teacherLookup = new Map<string, string>(
    teachers.map((t) => [t.toLowerCase(), t])
  );

  const roomLookup = new Map<string, string>();
  for (const r of rooms) {
    roomLookup.set(r.name.toLowerCase(), r.name);
    roomLookup.set(r.name.toLowerCase().replace(/\s+/g, ""), r.name);
    roomLookup.set(r.name.toLowerCase().replace(/\s+/g, "-"), r.name);
    roomLookup.set(r.label.toLowerCase(), r.name);
    if (r.isLab) {
      const num = r.name.replace(/\D+/g, "");
      if (num) {
        roomLookup.set(`computer lab ${num}`, r.name);
        roomLookup.set(`pc lab ${num}`, r.name);
        roomLookup.set(`lab${num}`, r.name);
        roomLookup.set(`lab ${num}`, r.name);
        roomLookup.set(`lab-${num}`, r.name);
      }
    } else {
      roomLookup.set(`room ${r.name}`.toLowerCase(), r.name);
      roomLookup.set(`rm ${r.name}`.toLowerCase(), r.name);
      roomLookup.set(`classroom ${r.name}`.toLowerCase(), r.name);
    }
  }

  return {
    teachers,
    rooms,
    periods,
    minHour,
    maxHour,
    teacherLookup,
    roomLookup,
  };
}

const STOPWORDS = new Set([
  "i", "we", "he", "she", "they", "the", "a", "an", "is", "are", "was", "were",
  "be", "been", "on", "in", "at", "to", "from", "for", "of", "and", "or", "but",
  "not", "no", "also", "today", "tomorrow", "now", "only", "after", "before",
  "till", "until", "since", "all", "day", "full", "whole", "entire", "morning",
  "afternoon", "leave", "absent", "unavailable", "out", "off", "busy", "sick",
  "down", "broken", "closed", "locked", "maintenance", "repair", "outage",
  "power", "pc", "pcs", "computer", "computers", "system", "systems",
  "projector", "ac", "sir", "madam", "mam", "ma'am", "prof", "professor", "dr",
  "mr", "mrs", "ms", "miss", "room", "classroom", "lab", "laboratory", "period",
  "periods", "class", "classes", "lecture", "lectures", "slot", "slots",
  "meeting", "emergency", "workshop", "working", "won't", "cannot", "can't",
  "issue", "issues", "problem", "under", "due", "will", "has", "have", "had",
  "there", "here", "this", "that", "please", "help", "need", "fix", "move",
  "reschedule", "cancel", "cancelled", "onwards", "starting", "both", "neither",
  "sy", "sy-a", "sy-b", "dsa", "dbms", "maths", "monday", "tuesday",
  "wednesday", "thursday", "friday", "saturday", "sunday",
]);

function normalizeHour(raw: number, minHour: number, maxHour: number): number | null {
  if (raw >= 1 && raw <= 6 && maxHour >= 13) return raw + 12;
  if (raw >= minHour - 1 && raw <= maxHour + 1) return raw;
  return null;
}

export function extractTimeRange(
  text: string,
  minHour = 10,
  maxHour = 13,
  periods: PeriodSlot[] = PERIODS
): { from: number; to: number } | null {
  const s = text.toLowerCase();

  if (
    /\b(today|all\s+day|full\s+day|whole\s+day|entire\s+day|all\s+periods|for\s+the\s+day|this\s+day|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/.test(
      s
    )
  ) {
    const narrow = extractSpecificRange(s, minHour, maxHour, periods);
    if (narrow) return narrow;
    return { from: minHour, to: maxHour };
  }

  return extractSpecificRange(s, minHour, maxHour, periods);
}

function extractSpecificRange(
  s: string,
  minHour: number,
  maxHour: number,
  periods: PeriodSlot[]
): { from: number; to: number } | null {
  // Explicit numeric range: "10-11", "11 to 12", "10–1", "1-2", "9-10"
  const rangeMatch = s.match(
    /\b(\d{1,2})(?::00)?\s*(?:am|pm)?\s*(?:-|–|—|to)\s*(\d{1,2})(?::00)?\s*(?:am|pm)?\b/
  );
  if (rangeMatch) {
    const a = normalizeHour(Number(rangeMatch[1]), minHour, maxHour);
    const b = normalizeHour(Number(rangeMatch[2]), minHour, maxHour);
    if (a !== null && b !== null && a < b) {
      return { from: Math.max(minHour, a), to: Math.min(maxHour, b) };
    }
  }

  // "after 11", "from 11", "11 onwards"
  const afterMatch = s.match(
    /\b(?:after|from|starting(?:\s+at)?|since|post)\s*(\d{1,2})(?::00)?\s*(?:am|pm)?\b|\b(\d{1,2})(?::00)?\s*(?:am|pm)?\s+onwards?\b/
  );
  if (afterMatch) {
    const h = normalizeHour(Number(afterMatch[1] ?? afterMatch[2]), minHour, maxHour);
    if (h !== null && h < maxHour) {
      return { from: Math.max(minHour, h), to: maxHour };
    }
  }

  // "before 12", "till 12", "until 11"
  const beforeMatch = s.match(
    /\b(?:before|till|until|up\s+to|upto)\s*(\d{1,2})(?::00)?\s*(?:am|pm)?\b/
  );
  if (beforeMatch) {
    const h = normalizeHour(Number(beforeMatch[1]), minHour, maxHour);
    if (h !== null && h > minHour) {
      return { from: minHour, to: Math.min(maxHour, h) };
    }
  }

  if (/\b(first|1st)\s+(period|slot|lecture|class)\b/.test(s) && periods[0]) {
    return { from: periods[0].start, to: periods[0].end };
  }
  if (/\b(second|2nd)\s+(period|slot|lecture|class)\b/.test(s) && periods[1]) {
    return { from: periods[1].start, to: periods[1].end };
  }
  if (/\b(third|3rd)\s+(period|slot|lecture|class)\b/.test(s) && periods[2]) {
    return { from: periods[2].start, to: periods[2].end };
  }
  if (/\blast\s+(period|slot|lecture|class)\b/.test(s) && periods.length > 0) {
    const last = periods[periods.length - 1];
    return { from: last.start, to: last.end };
  }

  const atMatch = s.match(/\b(?:at|during)\s*(\d{1,2})(?::00)?\s*(?:am|pm)?\b/);
  if (atMatch) {
    const h = normalizeHour(Number(atMatch[1]), minHour, maxHour);
    if (h !== null && h < maxHour) {
      return { from: Math.max(minHour, h), to: Math.min(maxHour, h + 1) };
    }
  }

  return null;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function detectUnknownEntities(
  text: string,
  matchedEntities: Set<string>,
  teacherLookup: Map<string, string>,
  roomLookup: Map<string, string>
): string[] {
  const unknown: string[] = [];
  const seen = new Set<string>();

  const pushUnknown = (label: string) => {
    const key = label.toLowerCase();
    if (!seen.has(key) && !matchedEntities.has(key)) {
      seen.add(key);
      unknown.push(label);
    }
  };

  for (const m of text.matchAll(/\blab[\s-]*(\d+[a-z]?)\b/gi)) {
    const normalized = `lab ${m[1].toLowerCase()}`;
    if (!roomLookup.has(normalized)) {
      pushUnknown(`Lab ${m[1]}`);
    }
  }

  for (const m of text.matchAll(/\b(?:room|rm|classroom)\s+(\d{3,4}[a-z]?)\b/gi)) {
    if (!roomLookup.has(m[1].toLowerCase())) {
      pushUnknown(`Room ${m[1]}`);
    }
  }

  for (const m of text.matchAll(/\b([2-9]\d{2})\b/g)) {
    if (!roomLookup.has(m[1].toLowerCase())) {
      pushUnknown(`Room ${m[1]}`);
    }
  }

  for (const m of text.matchAll(/\b([A-Za-z]{2,})\s+(?:sir|ma'am|mam|madam|prof\.?)\b/gi)) {
    const candidate = m[1];
    if (
      !STOPWORDS.has(candidate.toLowerCase()) &&
      !teacherLookup.has(candidate.toLowerCase())
    ) {
      pushUnknown(candidate);
    }
  }

  for (const m of text.matchAll(/\b(?:prof\.?|dr\.?|mr\.?|mrs\.?|ms\.?)\s+([A-Za-z]{2,})\b/gi)) {
    const candidate = m[1];
    if (
      !STOPWORDS.has(candidate.toLowerCase()) &&
      !teacherLookup.has(candidate.toLowerCase())
    ) {
      pushUnknown(candidate);
    }
  }

  if (matchedEntities.size === 0 && unknown.length === 0) {
    const subjectMatch = text.match(
      /^\s*([A-Z][a-z]{2,})(?:\s+(?:is|are|will|has|won't|can't))\b/
    );
    if (subjectMatch) {
      const candidate = subjectMatch[1];
      if (
        !STOPWORDS.has(candidate.toLowerCase()) &&
        !teacherLookup.has(candidate.toLowerCase())
      ) {
        pushUnknown(candidate);
      }
    }
  }

  return unknown;
}

export function parseRuleBased(
  message: string,
  config?: ScheduleConfig
): ParseResponse {
  const { teachers, rooms, periods, minHour, maxHour, teacherLookup, roomLookup } =
    buildLookups(config);
  const trimmed = message.trim();

  if (!trimmed) {
    return {
      outages: [],
      clarify:
        'Please describe the problem (for example: "Patil sir is on leave after 11" or "Lab 2 PCs are down today").',
      source: "fallback",
    };
  }

  const lower = trimmed.toLowerCase();
  const matchedEntities: Array<{ type: OutageType; name: string }> = [];
  const matchedKeys = new Set<string>();

  for (const teacher of teachers) {
    const re = new RegExp(`\\b${escapeRegExp(teacher)}\\b`, "i");
    if (re.test(trimmed)) {
      matchedEntities.push({ type: "teacher", name: teacher });
      matchedKeys.add(teacher.toLowerCase());
    }
  }

  for (const room of rooms) {
    const num = room.name.replace(/\D+/g, "");
    const variants =
      room.isLab && num
        ? [`lab\\s*-?\\s*${num}`, escapeRegExp(room.name)]
        : [`(?:room|rm|classroom)?\\s*${escapeRegExp(room.name)}`];
    const re = new RegExp(`\\b(?:${variants.join("|")})\\b`, "i");
    if (re.test(lower)) {
      matchedEntities.push({ type: "room", name: room.name });
      matchedKeys.add(room.name.toLowerCase());
    }
  }

  const unknowns = detectUnknownEntities(
    trimmed,
    matchedKeys,
    teacherLookup,
    roomLookup
  );
  if (unknowns.length > 0) {
    return {
      outages: [],
      clarify: `Unknown name${unknowns.length > 1 ? "s" : ""}: ${unknowns.join(
        ", "
      )}. Known teachers: ${teachers.join(", ")}. Known rooms: ${rooms
        .map((r: RoomMeta) => r.name)
        .join(", ")}.`,
      source: "fallback",
      error: `Unknown entity: ${unknowns.join(", ")}`,
    };
  }

  if (matchedEntities.length === 0) {
    return {
      outages: [],
      clarify: `I couldn't find a known teacher or room in that message. Please mention one of the teachers (${teachers.join(
        ", "
      )}) or rooms (${rooms
        .map((r: RoomMeta) => r.name)
        .join(", ")}) and the time period.`,
      source: "fallback",
    };
  }

  const range = extractTimeRange(trimmed, minHour, maxHour, periods);
  if (!range) {
    const names = matchedEntities.map((e) => e.name).join(" and ");
    return {
      outages: [],
      clarify: `Which time period is ${names} unavailable? (e.g., "today", "after 11", or one of: ${periods
        .map((p) => p.id)
        .join(", ")})`,
      source: "fallback",
    };
  }

  const outages: Outage[] = matchedEntities.map((e) => ({
    type: e.type,
    name: e.name,
    from: range.from,
    to: range.to,
  }));

  return {
    outages,
    clarify: null,
    source: "fallback",
  };
}

export function validateParsedPayload(
  raw: unknown,
  originalMessage: string,
  source: "gemini" | "fallback",
  config?: ScheduleConfig
): ParseResponse {
  const { teachers, rooms, periods, minHour, maxHour, teacherLookup, roomLookup } =
    buildLookups(config);

  if (!raw || typeof raw !== "object") {
    return parseRuleBased(originalMessage, config);
  }

  const obj = raw as { outages?: unknown; clarify?: unknown };
  const clarifyStr =
    typeof obj.clarify === "string" && obj.clarify.trim().length > 0
      ? obj.clarify.trim()
      : null;

  const rawOutages = Array.isArray(obj.outages) ? obj.outages : [];
  const validOutages: Outage[] = [];
  const invalidNames: string[] = [];

  for (const item of rawOutages) {
    if (!item || typeof item !== "object") continue;
    const rec = item as {
      type?: unknown;
      name?: unknown;
      from?: unknown;
      to?: unknown;
    };

    const type = rec.type === "teacher" || rec.type === "room" ? rec.type : null;
    const nameStr = typeof rec.name === "string" ? rec.name.trim() : "";

    if (!type || !nameStr) continue;

    let canonical: string | null = null;
    if (type === "teacher") {
      canonical =
        teacherLookup.get(
          nameStr
            .toLowerCase()
            .replace(/\s+(sir|ma'am|mam|madam|prof\.?)$/i, "")
            .replace(/^(prof\.?|dr\.?|mr\.?|mrs\.?|ms\.?)\s+/i, "")
            .trim()
        ) ?? null;
    } else {
      canonical = roomLookup.get(nameStr.toLowerCase()) ?? null;
    }

    if (!canonical) {
      invalidNames.push(nameStr);
      continue;
    }

    const fromNum =
      typeof rec.from === "number" ? normalizeHour(rec.from, minHour, maxHour) : null;
    const toNum =
      typeof rec.to === "number" ? normalizeHour(rec.to, minHour, maxHour) : null;

    if (fromNum === null || toNum === null || fromNum >= toNum) {
      return {
        outages: [],
        clarify: `Which time period is ${canonical} unavailable? (e.g., "today", "after 11", or one of: ${periods
          .map((p) => p.id)
          .join(", ")})`,
        source,
      };
    }

    validOutages.push({
      type,
      name: canonical,
      from: Math.max(minHour, fromNum),
      to: Math.min(maxHour, toNum),
    });
  }

  if (invalidNames.length > 0) {
    return {
      outages: [],
      clarify: `Unknown name${invalidNames.length > 1 ? "s" : ""}: ${invalidNames.join(
        ", "
      )}. Known teachers: ${teachers.join(", ")}. Known rooms: ${rooms
        .map((r) => r.name)
        .join(", ")}.`,
      source,
      error: `Unknown entity: ${invalidNames.join(", ")}`,
    };
  }

  if (clarifyStr && validOutages.length === 0) {
    return { outages: [], clarify: clarifyStr, source };
  }

  if (validOutages.length === 0) {
    const fallback = parseRuleBased(originalMessage, config);
    return { ...fallback, source };
  }

  return {
    outages: validOutages,
    clarify: null,
    source,
  };
}

export function buildGeminiSystemPrompt(config?: ScheduleConfig): string {
  const { teachers, rooms, periods, minHour, maxHour } = buildLookups(config);
  return [
    "You extract timetable outage events for a college timetable coordinator.",
    `The college day runs from ${minHour} to ${maxHour} (periods: ${periods
      .map((p) => p.id)
      .join(", ")}; 1pm = 13, 2pm = 14, etc.).`,
    `Valid teachers ONLY: ${teachers.join(", ")}.`,
    `Valid rooms ONLY: ${rooms.map((r) => r.name).join(", ")}.`,
    "",
    "Return ONLY valid JSON with shape:",
    '{"outages": [{"type": "teacher" | "room", "name": string, "from": number, "to": number}], "clarify": string | null}',
    "",
    "Rules:",
    `- "today" / "all day" / "full day" => from: ${minHour}, to: ${maxHour}.`,
    `- "after 11" / "from 11" / "11 onwards" => from: 11, to: ${maxHour}.`,
    '- Strip titles like "sir", "ma\'am", "prof", "Room". Use exact canonical names.',
    "- If the message names a teacher or room NOT in the valid lists, return outages: [] and set clarify explaining it is unknown and listing the valid names.",
    '- If the message does NOT specify any time or period (e.g. "Patil sir is on leave"), return outages: [] and set clarify asking which time/period.',
    "- Never invent teachers, rooms, or assume a time range that was not stated.",
  ].join("\n");
}
