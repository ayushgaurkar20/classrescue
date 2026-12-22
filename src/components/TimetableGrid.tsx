"use client";

import React from "react";
import {
  AlertTriangle,
  ArrowRight,
  FlaskConical,
  MoveRight,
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
        "group relative rounded-lg border p-3.5 transition-all duration-200 overflow-hidden",
        isUnfixed
          ? "bg-red-50/80 border-red-300 shadow-[0_1px_2px_rgba(220,38,38,0.06)]"
          : isChanged
          ? "bg-amber-50/75 border-amber-300 shadow-[0_1px_2px_rgba(217,119,6,0.06)]"
          : "bg-white border-neutral-200/90 hover:border-neutral-300 shadow-[0_1px_2px_rgba(0,0,0,0.02)]",
      ].join(" ")}
    >
      {/* Left accent stripe */}
      {(isChanged || isUnfixed) && (
        <span
          className={[
            "absolute left-0 top-0 bottom-0 w-[3px]",
            isUnfixed ? "bg-red-500" : "bg-amber-500",
          ].join(" ")}
          aria-hidden="true"
        />
      )}

      {/* Top row: subject + status badge */}
      <div className="flex items-start justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-1.5 flex-wrap min-w-0">
          <span className="text-[14px] font-semibold text-neutral-950 tracking-[-0.01em] leading-tight">
            {entry.subject}
          </span>
          {entry.isLab && (
            <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-mono font-medium uppercase tracking-wider bg-neutral-900/5 text-neutral-600 border border-neutral-200/80">
              <FlaskConical className="w-2.5 h-2.5" />
              Lab
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {isUnfixed ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[10.5px] font-semibold text-red-700 border border-red-200">
              <AlertTriangle className="w-2.5 h-2.5" />
              Unfixed
            </span>
          ) : isRepaired ? (
            <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[10.5px] font-semibold text-amber-800 border border-amber-300/80">
              Re-fixed
            </span>
          ) : isChanged ? (
            <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[10.5px] font-semibold text-amber-800 border border-amber-200">
              Changed
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-neutral-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              OK
            </span>
          )}
        </div>
      </div>

      {/* Period moved pill */}
      {periodChanged && prev && (
        <div className="mb-2 inline-flex items-center gap-1 rounded-md bg-amber-100/80 border border-amber-200/80 px-2 py-0.5 text-[11px] font-mono tabular-nums">
          <span className="line-through text-neutral-500">{prev.period}</span>
          <ArrowRight className="w-3 h-3 text-amber-700" />
          <span className="font-semibold text-amber-950">{entry.period}</span>
        </div>
      )}

      {/* Details: Teacher & Room with struck-through diffs */}
      <div className="space-y-1.5 text-[12.5px]">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[11px] uppercase tracking-wider text-neutral-400 font-medium shrink-0">
            Faculty
          </span>
          <div className="flex items-center gap-1.5 flex-wrap justify-end text-right">
            {isUnfixed ? (
              <>
                <span className="line-through text-red-400 font-medium">
                  {entry.teacher}
                </span>
                <span className="text-[11px] font-semibold text-red-700">
                  Needs cover
                </span>
              </>
            ) : teacherChanged && prev ? (
              <>
                <span className="line-through text-neutral-400">
                  {prev.teacher}
                </span>
                <ArrowRight className="w-3 h-3 text-amber-600 shrink-0" />
                <span className="font-semibold text-amber-950">
                  {entry.teacher}
                </span>
              </>
            ) : (
              <span className="font-medium text-neutral-800">
                {entry.teacher}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[11px] uppercase tracking-wider text-neutral-400 font-medium shrink-0">
            Room
          </span>
          <div className="flex items-center gap-1.5 flex-wrap justify-end text-right font-mono tabular-nums text-[12px]">
            {roomChanged && prev ? (
              <>
                <span className="line-through text-neutral-400">{prev.room}</span>
                <ArrowRight className="w-3 h-3 text-amber-600 shrink-0" />
                <span className="font-semibold text-amber-950">{entry.room}</span>
              </>
            ) : (
              <span
                className={
                  isUnfixed
                    ? "text-red-700 font-medium"
                    : "text-neutral-700 font-medium"
                }
              >
                {entry.room}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Original baseline footnote when repaired multiple times */}
      {(origTeacherDiff || origRoomDiff) && !isUnfixed && (
        <div className="mt-2.5 pt-2 border-t border-amber-200/70 text-[11px] text-amber-800/80 flex items-center justify-between gap-2">
          <span>Earlier fix replaced</span>
          <span className="font-mono text-[10.5px]">
            orig: {entry.originalTeacher}, {entry.originalRoom}
          </span>
        </div>
      )}

      {/* Compact inline unfixed note */}
      {isUnfixed && entry.unfixedReason && (
        <div className="mt-2.5 pt-2 border-t border-red-200/80 text-[11px] text-red-700 leading-snug">
          No conflict-free replacement available.
        </div>
      )}

      {/* Subtle edit / remove actions */}
      <div className="mt-2.5 pt-2 border-t border-neutral-100/90 flex items-center justify-between gap-2">
        <span className="text-[10.5px] font-mono text-neutral-400">
          {entry.isCustom ? "Custom" : ""}
        </span>
        <div className="flex items-center gap-1 sm:opacity-60 sm:group-hover:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={() => onEdit(entry)}
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 transition-colors cursor-pointer"
            title={`Edit ${entry.className} ${entry.subject}`}
          >
            <Pencil className="w-3 h-3" />
            Edit
          </button>
          <button
            type="button"
            onClick={() => onRemove(entry)}
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-neutral-400 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
            title={`Remove ${entry.className} ${entry.subject}`}
          >
            <Trash2 className="w-3 h-3" />
            Remove
          </button>
        </div>
      </div>
    </div>
  );
}

function MovedGhostCard({ entry }: { entry: ClassEntry }) {
  return (
    <div className="rounded-lg border border-dashed border-amber-300/80 bg-amber-50/30 px-3 py-2.5 text-[11.5px] text-amber-800/80">
      <div className="flex items-center justify-between gap-2">
        <span className="line-through text-neutral-400 font-medium truncate">
          {entry.subject} ({entry.originalRoom})
        </span>
        <span className="inline-flex items-center gap-1 font-mono text-[10.5px] font-medium text-amber-700 shrink-0">
          <MoveRight className="w-3 h-3" />
          {entry.period}
        </span>
      </div>
      <div className="text-[10.5px] text-neutral-400 mt-0.5">
        Moved to{" "}
        <span className="font-mono font-medium text-amber-800">
          {entry.period}
        </span>{" "}
        · {entry.room}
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
    <div className="relative rounded-xl border border-neutral-200/90 bg-white overflow-hidden shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
      {/* Grid header bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-neutral-200/80 bg-white">
        <div>
          <h2 className="text-[13.5px] font-semibold text-neutral-950 tracking-[-0.01em]">
            Timetable grid
          </h2>
          <p className="text-[12px] text-neutral-500">
            Time by batch · {periods.length} period
            {periods.length === 1 ? "" : "s"}
            {startLabel && endLabel ? ` (${startLabel} – ${endLabel})` : ""}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Compact legend */}
          <div className="hidden md:flex items-center gap-3 text-[11px] font-medium text-neutral-500 mr-1">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-sm bg-amber-400" />
              Changed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-sm bg-red-500" />
              Unfixed
            </span>
          </div>

          <button
            type="button"
            onClick={onCustomizeClick}
            className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 px-2.5 py-1.5 text-[12px] font-medium text-neutral-700 transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Customize
          </button>

          <button
            type="button"
            onClick={() => onAddClick()}
            className="inline-flex items-center gap-1 rounded-lg bg-neutral-900 hover:bg-neutral-800 px-2.5 py-1.5 text-[12px] font-medium text-white transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add lecture
          </button>
        </div>
      </div>

      {/* Subtle loading overlay */}
      {isLoading && (
        <div className="absolute inset-0 z-10 bg-white/60 backdrop-blur-[1px] flex items-center justify-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-3.5 py-1.5 text-[12px] font-medium text-neutral-700 shadow-sm">
            <span className="w-3 h-3 rounded-full border-2 border-neutral-300 border-t-neutral-900 animate-spin" />
            Solving conflicts…
          </div>
        </div>
      )}

      {/* Desktop / tablet table grid */}
      <div className="hidden sm:block overflow-x-auto">
        <table className="w-full border-collapse table-fixed min-w-[540px]">
          <thead>
            <tr className="border-b border-neutral-200/80 bg-neutral-50/70">
              <th className="w-[126px] text-left px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                Time
              </th>
              {classes.map((cls) => (
                <th
                  key={cls}
                  className="text-left px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-500 border-l border-neutral-200/60"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-neutral-900 font-semibold text-[12px] tracking-normal truncate">
                      {cls}
                    </span>
                    <span className="font-mono font-normal text-[10.5px] text-neutral-400 shrink-0">
                      {timetable.filter((c) => c.className === cls).length}
                    </span>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200/70">
            {periods.map((period) => (
              <tr key={period.id} className="align-top">
                <td className="px-4 py-4 bg-neutral-50/40">
                  <div className="font-mono text-[13px] font-semibold text-neutral-900 tabular-nums">
                    {period.id}
                  </div>
                  <div className="text-[11px] text-neutral-400 mt-0.5 tabular-nums">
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
                      className="px-3.5 py-3.5 border-l border-neutral-200/60 align-top"
                    >
                      {isEmpty ? (
                        <button
                          type="button"
                          onClick={() => onAddClick(period.id, cls)}
                          className="group w-full h-[96px] rounded-lg border border-dashed border-neutral-200/90 hover:border-neutral-400 hover:bg-neutral-50/80 flex flex-col items-center justify-center gap-1 text-[11.5px] text-neutral-400 hover:text-neutral-700 transition-all cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5 opacity-60 group-hover:opacity-100" />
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
      <div className="sm:hidden divide-y divide-neutral-200/70">
        {periods.map((period) => {
          const periodEntries = timetable.filter((c) => c.period === period.id);
          const movedOut = timetable.filter(
            (c) => c.originalPeriod === period.id && c.period !== period.id
          );
          return (
            <div key={period.id} className="p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-[13px] font-semibold text-neutral-900 tabular-nums">
                    {period.id}
                  </span>
                  <span className="ml-2 text-[11px] text-neutral-400 tabular-nums">
                    {period.label}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onAddClick(period.id)}
                  className="inline-flex items-center gap-1 rounded-md border border-neutral-200 px-2 py-0.5 text-[11px] font-medium text-neutral-600"
                >
                  <Plus className="w-3 h-3" />
                  Add
                </button>
              </div>

              {periodEntries.length === 0 && movedOut.length === 0 ? (
                <div className="rounded-lg border border-dashed border-neutral-200 py-3 text-center text-[11.5px] text-neutral-400">
                  No classes scheduled
                </div>
              ) : (
                <div className="space-y-2">
                  {periodEntries.map((entry) => (
                    <div key={entry.id}>
                      <div className="text-[10.5px] font-mono font-semibold uppercase tracking-wider text-neutral-400 mb-1">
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
                      <div className="text-[10.5px] font-mono font-semibold uppercase tracking-wider text-neutral-400 mb-1">
                        {entry.className} (vacated)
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
