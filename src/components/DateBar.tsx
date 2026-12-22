"use client";

import React, { useEffect, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import {
  formatFullDateLabel,
  getTodayDateISO,
  shiftDateISO,
} from "@/lib/data";

interface DateBarProps {
  selectedDate: string;
  onDateChange: (nextDate: string) => void;
  hasSavedCustom: boolean;
  stats: {
    total: number;
    changed: number;
    unfixed: number;
  };
}

export function DateBar({
  selectedDate,
  onDateChange,
  hasSavedCustom,
  stats,
}: DateBarProps) {
  const [liveTime, setLiveTime] = useState<string>("");
  const todayISO = getTodayDateISO();
  const isToday = selectedDate === todayISO;

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setLiveTime(
        now.toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        })
      );
    };
    tick();
    const id = setInterval(tick, 30000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      {/* Left: single date selector */}
      <div className="flex items-center gap-2 min-w-0">
        <div className="inline-flex items-center rounded-lg border border-zinc-200 bg-white p-0.5 shrink-0">
          <button
            type="button"
            onClick={() => onDateChange(shiftDateISO(selectedDate, -1))}
            className="h-7 w-7 inline-flex items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 transition-colors duration-150 cursor-pointer"
            title="Previous day"
            aria-label="Previous day"
          >
            <ChevronLeft className="w-4 h-4" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={() => onDateChange(shiftDateISO(selectedDate, 1))}
            className="h-7 w-7 inline-flex items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 transition-colors duration-150 cursor-pointer"
            title="Next day"
            aria-label="Next day"
          >
            <ChevronRight className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        <label className="relative inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 px-3 h-8 cursor-pointer transition-colors duration-150 min-w-0 focus-within:ring-2 focus-within:ring-zinc-900/10">
          <CalendarDays className="w-4 h-4 text-zinc-500 shrink-0" strokeWidth={1.5} />
          <span className="text-[14px] font-medium text-zinc-900 truncate">
            {formatFullDateLabel(selectedDate)}
          </span>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => {
              if (e.target.value) onDateChange(e.target.value);
            }}
            className="absolute inset-0 opacity-0 cursor-pointer"
            aria-label="Choose schedule date"
          />
        </label>

        {!isToday && (
          <button
            type="button"
            onClick={() => onDateChange(todayISO)}
            className="h-8 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 px-3 text-[12px] font-medium text-zinc-700 transition-colors duration-150 cursor-pointer shrink-0"
          >
            Today
          </button>
        )}

        {hasSavedCustom && (
          <span className="hidden sm:inline text-[12px] text-zinc-500 shrink-0">
            Saved locally
          </span>
        )}
      </div>

      {/* Right: compact inline summary replacing 4 bulky KPI template boxes */}
      <div className="flex items-center gap-4 text-[13px] text-zinc-600 tabular-nums">
        <div className="flex items-center gap-3 font-mono text-[12px]">
          <span>
            <span className="font-medium text-zinc-900">{stats.total}</span>{" "}
            <span className="font-sans text-zinc-500">classes</span>
          </span>
          <span className="text-zinc-300">/</span>
          <span>
            <span
              className={
                stats.changed > 0
                  ? "font-medium text-amber-700"
                  : "font-medium text-zinc-900"
              }
            >
              {stats.changed}
            </span>{" "}
            <span className="font-sans text-zinc-500">changed</span>
          </span>
          <span className="text-zinc-300">/</span>
          <span>
            <span
              className={
                stats.unfixed > 0
                  ? "font-medium text-red-700"
                  : "font-medium text-zinc-900"
              }
            >
              {stats.unfixed}
            </span>{" "}
            <span className="font-sans text-zinc-500">unfixed</span>
          </span>
        </div>

        {liveTime && (
          <span className="hidden sm:inline font-mono text-[12px] text-zinc-400 pl-3 border-l border-zinc-200">
            {liveTime}
          </span>
        )}
      </div>
    </div>
  );
}
