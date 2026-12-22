"use client";

import React, { useState } from "react";
import { ChevronDown, Clock, DoorOpen, Users } from "lucide-react";
import { ROOM_FREE_PERIODS, TEACHER_FREE_PERIODS } from "@/lib/data";
import { isBlockedByOutage } from "@/lib/solver";
import type {
  ClassEntry,
  Outage,
  PeriodId,
  ScheduleConfig,
} from "@/lib/types";

interface FreePoolPanelProps {
  timetable: ClassEntry[];
  activeOutages: Outage[];
  config: ScheduleConfig;
}

export function FreePoolPanel({
  timetable,
  activeOutages,
  config,
}: FreePoolPanelProps) {
  const [open, setOpen] = useState(false);
  const customTeacherSet = new Set(config.customTeachers ?? []);

  const getFreeTeachers = (periodId: PeriodId) => {
    return config.teachers.filter((t) => {
      if (!customTeacherSet.has(t)) {
        if (!(TEACHER_FREE_PERIODS[t] ?? []).includes(periodId)) return false;
      }
      if (
        isBlockedByOutage("teacher", t, periodId, activeOutages, config.periods)
      ) {
        return false;
      }
      const busy = timetable.some(
        (c) => c.status !== "unfixed" && c.period === periodId && c.teacher === t
      );
      return !busy;
    });
  };

  const getFreeRooms = (periodId: PeriodId) => {
    return config.rooms.filter((r) => {
      if (!r.custom) {
        if (!(ROOM_FREE_PERIODS[r.name] ?? []).includes(periodId)) return false;
      }
      if (
        isBlockedByOutage("room", r.name, periodId, activeOutages, config.periods)
      ) {
        return false;
      }
      const busy = timetable.some(
        (c) => c.status !== "unfixed" && c.period === periodId && c.room === r.name
      );
      return !busy;
    });
  };

  return (
    <div className="rounded-xl border border-neutral-200/90 bg-white overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-neutral-50/70 transition-colors cursor-pointer"
        aria-expanded={open}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Clock className="w-4 h-4 text-neutral-500 shrink-0" />
          <span className="text-[13px] font-medium text-neutral-900 truncate">
            Live free pool
          </span>
          <span className="hidden sm:inline text-[12px] text-neutral-400 truncate">
            Joshi 10–12 · Deshmukh 11–1 · Kulkarni 12–1 · 303 10–1 · Lab 1 12–1
          </span>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-neutral-400 shrink-0 transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div className="border-t border-neutral-100 p-4 bg-neutral-50/40">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {config.periods.map((p) => {
              const freeTeachers = getFreeTeachers(p.id);
              const freeRooms = getFreeRooms(p.id);
              return (
                <div
                  key={p.id}
                  className="rounded-lg border border-neutral-200/80 bg-white p-3"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-[12px] font-semibold text-neutral-900 tabular-nums">
                      {p.id}
                    </span>
                    <span className="text-[11px] text-neutral-400">
                      {freeTeachers.length + freeRooms.length} open
                    </span>
                  </div>

                  <div className="space-y-2">
                    <div>
                      <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider font-medium text-neutral-400 mb-1">
                        <Users className="w-3 h-3" />
                        Teachers
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {freeTeachers.length > 0 ? (
                          freeTeachers.map((t) => (
                            <span
                              key={t}
                              className="inline-flex items-center rounded-md bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-700"
                            >
                              {t}
                            </span>
                          ))
                        ) : (
                          <span className="text-[11px] text-neutral-400 italic">
                            None free
                          </span>
                        )}
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider font-medium text-neutral-400 mb-1">
                        <DoorOpen className="w-3 h-3" />
                        Rooms
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {freeRooms.length > 0 ? (
                          freeRooms.map((r) => (
                            <span
                              key={r.name}
                              className="inline-flex items-center rounded-md border border-neutral-200 bg-white px-2 py-0.5 text-[11px] font-mono text-neutral-700"
                            >
                              {r.name}
                            </span>
                          ))
                        ) : (
                          <span className="text-[11px] text-neutral-400 italic">
                            None free
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
