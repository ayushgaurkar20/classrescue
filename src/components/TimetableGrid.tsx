"use client";

import React from "react";
import {
  ArrowRight,
  Pencil,
  Plus,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import type { ClassEntry, PeriodId, ScheduleConfig } from "@/lib/types";

interface TimetableGridProps {
  timetable: ClassEntry[];
  config: ScheduleConfig;
  isLoading?: boolean;
  onAddClick: (period?: PeriodId, className?: string) => void;
  onEditClick: (entry: ClassEntry) => void;
  onRemoveClick: (entry: ClassEntry) => void;
  onCustomizeClick: () => void;
}

function ClassCard({
  entry,
  onEdit,
  onRemove,
}: {
  entry: ClassEntry;
  onEdit: (entry: ClassEntry) => void;
  onRemove: (entry: ClassEntry) => void;
}) {
  const isUnfixed = entry.status === "unfixed";
  const isChanged = entry.status === "changed" || entry.status === "repaired";
  const isRepaired = entry.status === "repaired";

  const prev = entry.previous;
  const teacherChanged = prev && prev.teacher !== entry.teacher;
  const roomChanged = prev && prev.room !== entry.room;
  const periodChanged = prev && prev.period !== entry.period;

  const origTeacherDiff =
    entry.originalTeacher !== entry.teacher &&
    (!prev || prev.teacher !== entry.originalTeacher);
  const origRoomDiff =
    entry.originalRoom !== entry.room &&
    (!prev || prev.room !== entry.originalRoom);

  return (
    <div
      className={[
        "group relative rounded-lg border p-3 transition-colors duration-150",
        isUnfixed
          ? "bg-red-50/70 border-red-200 border-l-2 border-l-red-600"
          : isChanged
          ? "bg-amber-50/60 border-amber-200 border-l-2 border-l-amber-600"
          : "bg-white border-zinc-200 hover:border-zinc-300",
      ].join(" ")}
    >
      {/* Top row: subject + quiet actions/status */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[14px] font-medium text-zinc-900 leading-5">
              {entry.subject}
            </span>
            {entry.isLab && (
              <span className="text-[11px] font-mono text-zinc-500 border border-zinc-200 rounded px-1">
                Lab
              </span>
            )}
          </div>
          {isUnfixed ? (
            <span className="inline-block mt-1 text-[11px] font-medium text-red-700">
              Unfixed
            </span>
          ) : isRepaired ? (
            <span className="inline-block mt-1 text-[11px] font-medium text-amber-800">
              Earlier fix repaired
            </span>
          ) : isChanged ? (
            <span className="inline-block mt-1 text-[11px] font-medium text-amber-800">
              Changed
            </span>
          ) : null}
        </div>

        {/* Compact edit / remove actions */}
        <div className="flex items-center gap-1 shrink-0 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity duration-150">
          <button
            type="button"
            onClick={() => onEdit(entry)}
            className="h-7 w-7 inline-flex items-center justify-center rounded-md text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/20"
            title={`Edit ${entry.className} ${entry.subject}`}
            aria-label={`Edit ${entry.className} ${entry.subject}`}
          >
            <Pencil className="w-4 h-4" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={() => onRemove(entry)}
            className="h-7 w-7 inline-flex items-center justify-center rounded-md text-zinc-400 hover:text-red-700 hover:bg-red-50 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600/20"
            title={`Remove ${entry.className} ${entry.subject}`}
            aria-label={`Remove ${entry.className} ${entry.subject}`}
          >
            <Trash2 className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {/* Period moved diff */}
      {periodChanged && prev && (
        <div className="mb-2 inline-flex items-center gap-1 rounded bg-amber-100/70 px-2 py-0.5 text-[12px] font-mono tabular-nums">
          <span className="line-through text-zinc-500">{prev.period}</span>
          <ArrowRight className="w-3 h-3 text-amber-700" strokeWidth={1.5} />
          <span className="font-medium text-amber-900">{entry.period}</span>
        </div>
      )}

      {/* Faculty & room rows */}
      <dl className="space-y-1 text-[13px] leading-5">
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-[12px] text-zinc-500 shrink-0">Faculty</dt>
          <dd className="flex items-center gap-1 flex-wrap justify-end text-right">
            {isUnfixed ? (
              <>
                <span className="line-through text-red-500">{entry.teacher}</span>
                <span className="text-[12px] font-medium text-red-700">
                  Needs cover
                </span>
              </>
            ) : teacherChanged && prev ? (
              <>
                <span className="line-through text-zinc-400">{prev.teacher}</span>
                <ArrowRight className="w-3 h-3 text-amber-700 shrink-0" strokeWidth={1.5} />
                <span className="font-medium text-amber-950">{entry.teacher}</span>
              </>
            ) : (
              <span className="text-zinc-900">{entry.teacher}</span>
            )}
          </dd>
        </div>

        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-[12px] text-zinc-500 shrink-0">Room</dt>
          <dd className="flex items-center gap-1 flex-wrap justify-end text-right font-mono tabular-nums text-[12px]">
            {roomChanged && prev ? (
              <>
                <span className="line-through text-zinc-400">{prev.room}</span>
                <ArrowRight className="w-3 h-3 text-amber-700 shrink-0" strokeWidth={1.5} />
                <span className="font-medium text-amber-950">{entry.room}</span>
              </>
            ) : (
              <span className={isUnfixed ? "text-red-700" : "text-zinc-700"}>
                {entry.room}
              </span>
            )}
          </dd>
        </div>
      </dl>

      {/* Baseline reference when repaired multiple times */}
      {(origTeacherDiff || origRoomDiff) && !isUnfixed && (
        <div className="mt-2 pt-2 border-t border-amber-200/70 text-[11px] font-mono text-amber-900/80 tabular-nums">
          Original: {entry.originalTeacher}, {entry.originalRoom}
        </div>
      )}

      {/* Unfixed note */}
      {isUnfixed && entry.unfixedReason && (
        <div className="mt-2 pt-2 border-t border-red-200 text-[12px] text-red-700">
          No conflict-free replacement available
        </div>
      )}
    </div>
  );
}

function MovedGhostCard({ entry }: { entry: ClassEntry }) {
  return (
    <div className="rounded-lg border border-dashed border-amber-300 bg-amber-50/30 p-3 text-[12px]">
      <div className="flex items-center justify-between gap-2">
        <span className="line-through text-zinc-400 truncate">
          {entry.subject} ({entry.originalRoom})
        </span>
        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-amber-800 tabular-nums shrink-0">
          <ArrowRight className="w-3 h-3" strokeWidth={1.5} />
          {entry.period}
        </span>
      </div>
      <div className="text-[11px] text-zinc-500 mt-1 font-mono tabular-nums">
        Moved to {entry.period} in {entry.room}
      </div>
    </div>
  );
}

export function TimetableGrid({
  timetable,
  config,
  isLoading = false,
  onAddClick,
  onEditClick,
  onRemoveClick,
  onCustomizeClick,
}: TimetableGridProps) {
  const { periods, classes } = config;

  const getEntriesFor = (periodId: PeriodId, className: string) =>
    timetable.filter((c) => c.period === periodId && c.className === className);

  const getMovedOutFor = (periodId: PeriodId, className: string) =>
    timetable.filter(
      (c) =>
        c.originalPeriod === periodId &&
        c.period !== periodId &&
        c.className === className
    );

  const startLabel = periods[0]?.label.split("–")[0]?.trim() ?? "";
  const endLabel =
    periods[periods.length - 1]?.label.split("–")[1]?.trim() ?? "";

  return (
    <div className="relative rounded-xl border border-zinc-200 bg-white overflow-hidden">
      {/* Grid header bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-zinc-200">
        <div className="flex items-baseline gap-3 min-w-0">
          <h2 className="text-[14px] font-medium text-zinc-900">Timetable</h2>
          <span className="text-[12px] text-zinc-500 font-mono tabular-nums">
            {periods.length} periods
            {startLabel && endLabel ? `, ${startLabel}–${endLabel}` : ""}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="hidden md:flex items-center gap-3 text-[12px] text-zinc-500 mr-2">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-sm bg-amber-500" />
              Changed
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-sm bg-red-600" />
              Unfixed
            </span>
          </div>

          <button
            type="button"
            onClick={onCustomizeClick}
            className="h-8 inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 px-3 text-[12px] font-medium text-zinc-700 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/15"
          >
            <SlidersHorizontal className="w-4 h-4" strokeWidth={1.5} />
            Customize
          </button>

          <button
            type="button"
            onClick={() => onAddClick()}
            className="h-8 inline-flex items-center gap-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 px-3 text-[12px] font-medium text-white transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/30"
          >
            <Plus className="w-4 h-4" strokeWidth={1.5} />
            Add lecture
          </button>
        </div>
      </div>

      {/* Subtle loading overlay */}
      {isLoading && (
        <div className="absolute inset-0 z-10 bg-white/75 flex items-center justify-center">
          <div className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-4 py-2 text-[13px] font-medium text-zinc-700">
            <span className="w-3 h-3 rounded-full border-2 border-zinc-300 border-t-zinc-900 animate-spin" />
            Solving schedule
          </div>
        </div>
      )}

      {/* Desktop / tablet table grid */}
      <div className="hidden sm:block overflow-x-auto">
        <table className="w-full border-collapse table-fixed min-w-[540px]">
          <thead>
            <tr className="border-b border-zinc-200 bg-[#f7f7f5]">
              <th className="w-32 text-left px-4 py-2 text-[12px] font-medium text-zinc-500">
                Time
              </th>
              {classes.map((cls) => (
                <th
                  key={cls}
                  className="text-left px-4 py-2 text-[12px] font-medium text-zinc-900 border-l border-zinc-200"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate">{cls}</span>
                    <span className="font-mono font-normal text-[11px] text-zinc-400 tabular-nums shrink-0">
                      {timetable.filter((c) => c.className === cls).length}
                    </span>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200">
            {periods.map((period) => (
              <tr key={period.id} className="align-top">
                <td className="px-4 py-4 bg-[#f7f7f5]/60">
                  <div className="font-mono text-[13px] font-medium text-zinc-900 tabular-nums">
                    {period.id}
                  </div>
                  <div className="text-[11px] text-zinc-500 mt-1 tabular-nums">
                    {period.label}
                  </div>
                </td>

                {classes.map((cls) => {
                  const entries = getEntriesFor(period.id, cls);
                  const movedOut = getMovedOutFor(period.id, cls);
                  const isEmpty = entries.length === 0 && movedOut.length === 0;

                  return (
                    <td
                      key={cls}
                      className="px-4 py-4 border-l border-zinc-200 align-top"
                    >
                      {isEmpty ? (
                        <button
                          type="button"
                          onClick={() => onAddClick(period.id, cls)}
                          className="group w-full h-24 rounded-lg border border-dashed border-zinc-200 hover:border-zinc-400 hover:bg-zinc-50 flex flex-col items-center justify-center gap-1 text-[12px] text-zinc-400 hover:text-zinc-700 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/15"
                        >
                          <Plus className="w-4 h-4" strokeWidth={1.5} />
                          <span>Add lecture</span>
                        </button>
                      ) : (
                        <div className="space-y-2">
                          {entries.map((entry) => (
                            <ClassCard
                              key={entry.id}
                              entry={entry}
                              onEdit={onEditClick}
                              onRemove={onRemoveClick}
                            />
                          ))}
                          {movedOut.map((entry) => (
                            <MovedGhostCard
                              key={`moved-${entry.id}`}
                              entry={entry}
                            />
                          ))}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile stacked period view */}
      <div className="sm:hidden divide-y divide-zinc-200">
        {periods.map((period) => {
          const periodEntries = timetable.filter((c) => c.period === period.id);
          const movedOut = timetable.filter(
            (c) => c.originalPeriod === period.id && c.period !== period.id
          );
          return (
            <div key={period.id} className="p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-baseline gap-2">
                  <span className="font-mono text-[13px] font-medium text-zinc-900 tabular-nums">
                    {period.id}
                  </span>
                  <span className="text-[12px] text-zinc-500 tabular-nums">
                    {period.label}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onAddClick(period.id)}
                  className="h-7 inline-flex items-center gap-1 rounded-md border border-zinc-200 px-2 text-[12px] font-medium text-zinc-700"
                >
                  <Plus className="w-4 h-4" strokeWidth={1.5} />
                  Add
                </button>
              </div>

              {periodEntries.length === 0 && movedOut.length === 0 ? (
                <div className="rounded-lg border border-dashed border-zinc-200 py-3 text-center text-[12px] text-zinc-400">
                  No classes scheduled
                </div>
              ) : (
                <div className="space-y-3">
                  {periodEntries.map((entry) => (
                    <div key={entry.id}>
                      <div className="text-[12px] font-medium text-zinc-500 mb-1">
                        {entry.className}
                      </div>
                      <ClassCard
                        entry={entry}
                        onEdit={onEditClick}
                        onRemove={onRemoveClick}
                      />
                    </div>
                  ))}
                  {movedOut.map((entry) => (
                    <div key={`m-moved-${entry.id}`}>
                      <div className="text-[12px] font-medium text-zinc-500 mb-1">
                        {entry.className} vacated
                      </div>
                      <MovedGhostCard entry={entry} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
