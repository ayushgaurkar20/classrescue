import { NextRequest, NextResponse } from "next/server";
import { ROOMS, TEACHERS, cloneInitialTimetable } from "@/lib/data";
import { repairTimetable } from "@/lib/solver";
import type { ClassEntry, Outage, RepairRequest, ScheduleConfig } from "@/lib/types";

export const runtime = "nodejs";

function isValidOutage(o: unknown, config?: ScheduleConfig): o is Outage {
  if (!o || typeof o !== "object") return false;
  const rec = o as Record<string, unknown>;
  const teachers =
    config?.teachers && config.teachers.length > 0 ? config.teachers : TEACHERS;
  const roomNames = (
    config?.rooms && config.rooms.length > 0 ? config.rooms : ROOMS
  ).map((r) => r.name);
  const periods = config?.periods && config.periods.length > 0 ? config.periods : null;
  const minHour = periods ? Math.min(...periods.map((p) => p.start)) : 10;
  const maxHour = periods ? Math.max(...periods.map((p) => p.end)) : 13;

  if (rec.type !== "teacher" && rec.type !== "room") return false;
  if (typeof rec.name !== "string") return false;
  if (rec.type === "teacher" && !teachers.includes(rec.name)) return false;
  if (rec.type === "room" && !roomNames.includes(rec.name)) return false;
  if (typeof rec.from !== "number" || typeof rec.to !== "number") return false;
  if (rec.from < minHour || rec.to > maxHour || rec.from >= rec.to) return false;
  return true;
}

export async function POST(req: NextRequest) {
  let body: Partial<RepairRequest>;

  try {
    body = (await req.json()) as Partial<RepairRequest>;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const config = body.config;
  const dateLabel =
    typeof body.dateLabel === "string" && body.dateLabel.trim()
      ? body.dateLabel.trim()
      : undefined;

  const timetable: ClassEntry[] =
    Array.isArray(body.timetable) && body.timetable.length > 0
      ? body.timetable
      : cloneInitialTimetable();

  const activeOutages: Outage[] = Array.isArray(body.activeOutages)
    ? body.activeOutages.filter((o) => isValidOutage(o, config))
    : [];

  const rawNewOutages = Array.isArray(body.newOutages) ? body.newOutages : [];
  const invalidNew = rawNewOutages.filter((o) => !isValidOutage(o, config));

  if (invalidNew.length > 0) {
    const teachers = config?.teachers ?? TEACHERS;
    const rooms = (config?.rooms ?? ROOMS).map((r) => r.name);
    return NextResponse.json(
      {
        error: `Rejected invalid or unknown outage entry. Valid teachers: ${teachers.join(
          ", "
        )}. Valid rooms: ${rooms.join(", ")}.`,
      },
      { status: 400 }
    );
  }

  const result = repairTimetable(
    timetable,
    activeOutages,
    rawNewOutages as Outage[],
    config,
    dateLabel
  );

  return NextResponse.json(result, { status: 200 });
}
