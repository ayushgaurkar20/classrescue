"use client";

import React, { useEffect, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Clock } from "lucide-react";
import {
  formatFullDateLabel,
  getTodayDateISO,
  shiftDateISO,
} from "@/lib/data";

interface DateBarProps {
  selectedDate: string;
  onDateChange: (nextDate: string) => void;
  hasSavedCustom: boolean;
}

export function DateBar({
  selectedDate,
  onDateChange,
  hasSavedCustom,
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
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200/90 bg-white px-3.5 py-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
      {/* Left: prev / date display / next */}
      <div className="flex items-center gap-2 min-w-0">
        <div className="inline-flex items-center rounded-lg border border-neutral-200 bg-neutral-50/70 p-0.5 shrink-0">
          <button
            type="button"
            onClick={() => onDateChange(shiftDateISO(selectedDate, -1))}
            className="p-1.5 rounded-md text-neutral-600 hover:bg-white hover:text-neutral-950 hover:shadow-xs transition-all cursor-pointer"
            title="Previous day"
            aria-label="Previous day"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDateChange(shiftDateISO(selectedDate, 1))}
            className="p-1.5 rounded-md text-neutral-600 hover:bg-white hover:text-neutral-950 hover:shadow-xs transition-all cursor-pointer"
            title="Next day"
            aria-label="Next day"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <label className="relative inline-flex items-center gap-2 rounded-lg border border-transparent hover:border-neutral-200 hover:bg-neutral-50 px-2 py-1 cursor-pointer transition-colors min-w-0">
          <CalendarDays className="w-4 h-4 text-neutral-500 shrink-0" />
          <span className="text-[13.5px] font-semibold tracking-[-0.01em] text-neutral-950 truncate">
            {formatFullDateLabel(selectedDate)}
          </span>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => {
              if (e.target.value) onDateChange(e.target.value);
            }}
            className="sr-only"
            aria-label="Pick schedule date"
          />
        </label>

        {isToday ? (
          <span className="hidden sm:inline-flex items-center rounded-full bg-neutral-900 px-2 py-0.5 text-[10.5px] font-medium text-white shrink-0">
            Today
          </span>
        ) : (
          <button
            type="button"
            onClick={() => onDateChange(todayISO)}
            className="inline-flex items-center rounded-full border border-neutral-200 bg-white hover:bg-neutral-50 px-2.5 py-0.5 text-[11px] font-medium text-neutral-700 transition-colors cursor-pointer shrink-0"
          >
            Back to Today
          </button>
        )}

        {hasSavedCustom && (
          <span className="hidden md:inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10.5px] font-medium text-amber-800 shrink-0">
            Saved
          </span>
        )}
      </div>

      {/* Right: live clock & date input shortcut */}
      <div className="flex items-center gap-2.5 shrink-0">
        {liveTime && (
          <span className="inline-flex items-center gap-1.5 font-mono text-[11.5px] text-neutral-500 tabular-nums">
            <Clock className="w-3.5 h-3.5 text-neutral-400" />
            {liveTime}
          </span>
        )}
        <input
          type="date"
          value={selectedDate}
          onChange={(e) => {
            if (e.target.value) onDateChange(e.target.value);
          }}
          className="rounded-lg border border-neutral-200 bg-neutral-50/60 hover:bg-white px-2.5 py-1 font-mono text-[11.5px] text-neutral-700 focus:border-neutral-900 focus:bg-white focus:outline-none cursor-pointer"
          aria-label="Choose date"
        />
      </div>
    </div>
  );
}
