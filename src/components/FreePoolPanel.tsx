"use client";

import React, { useState } from "react";
import { ChevronDown, Clock } from "lucide-react";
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
    <div className="rounded-xl border border-zinc-200 bg-white overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full h-12 flex items-center justify-between gap-3 px-4 text-left hover:bg-[#f7f7f5] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:bg-[#f7f7f5]"
        aria-expanded={open}
      >
        <div className="flex items-center gap-3 min-w-0">
          <Clock className="w-4 h-4 text-zinc-500 shrink-0" strokeWidth={1.5} />
          <span className="text-[13px] font-medium text-zinc-900 shrink-0">
            Free pool
          </span>
          <span className="hidden sm:inline text-[12px] text-zinc-500 font-mono truncate">
            Joshi 10–12, Deshmukh 11–1, Kulkarni 12–1, 303 10–1, Lab 1 12–1
          </span>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-zinc-400 shrink-0 transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
          strokeWidth={1.5}
        />
      </button>

      {open && (
        <div className="border-t border-zinc-200 p-4 bg-[#f7f7f5]">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {config.periods.map((p) => {
              const freeTeachers = getFreeTeachers(p.id);
              const freeRooms = getFreeRooms(p.id);
              return (
                <div
                  key={p.id}
                  className="rounded-lg border border-zinc-200 bg-white p-3 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[13px] font-medium text-zinc-900 tabular-nums">
                      {p.id}
                    </span>
                    <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                      {freeTeachers.length + freeRooms.length} open
                    </span>
                  </div>

                  <div>
                    <div className="text-[12px] text-zinc-500 mb-1">
                      Teachers
                    </div>
                    <div className="text-[12px] text-zinc-800">
                      {freeTeachers.length > 0
                        ? freeTeachers.join(", ")
                        : "None"}
                    </div>
                  </div>

                  <div>
                    <div className="text-[12px] text-zinc-500 mb-1">Rooms</div>
                    <div className="text-[12px] font-mono text-zinc-800">
                      {freeRooms.length > 0
                        ? freeRooms.map((r) => r.name).join(", ")
                        : "None"}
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
