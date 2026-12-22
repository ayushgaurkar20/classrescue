"use client";

import React, { useEffect, useState } from "react";
import { Clock, DoorOpen, FlaskConical, Plus, Trash2, Users, X } from "lucide-react";
import {
  formatPeriodId,
  formatPeriodLabel,
  parseTimeToHour,
} from "@/lib/data";
import type { ClassEntry, PeriodSlot, RoomMeta, ScheduleConfig } from "@/lib/types";

interface CustomizeModalProps {
  open: boolean;
  config: ScheduleConfig;
  timetable: ClassEntry[];
  onClose: () => void;
  onUpdateConfig: (next: ScheduleConfig) => void;
}

type TabKey = "periods" | "classes" | "resources";

export function CustomizeModal({
  open,
  config,
  timetable,
  onClose,
  onUpdateConfig,
}: CustomizeModalProps) {
  const [tab, setTab] = useState<TabKey>("periods");
  const [startTime, setStartTime] = useState("13:00");
  const [endTime, setEndTime] = useState("14:00");
  const [newClassName, setNewClassName] = useState("");
  const [newTeacherName, setNewTeacherName] = useState("");
  const [newRoomName, setNewRoomName] = useState("");
  const [newRoomIsLab, setNewRoomIsLab] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleAddPeriod = () => {
    setError(null);
    const start = parseTimeToHour(startTime);
    const end = parseTimeToHour(endTime);
    if (isNaN(start) || isNaN(end) || start >= end) {
      setError("End time must be after start time.");
      return;
    }
    const id = formatPeriodId(start, end);
    if (config.periods.some((p) => p.id === id)) {
      setError(`Period "${id}" already exists.`);
      return;
    }
    const overlaps = config.periods.some(
      (p) => Math.max(p.start, start) < Math.min(p.end, end)
    );
    if (overlaps) {
      setError("That time slot overlaps with an existing period.");
      return;
    }

    const nextPeriods: PeriodSlot[] = [
      ...config.periods,
      { id, label: formatPeriodLabel(start, end), start, end },
    ].sort((a, b) => a.start - b.start);

    onUpdateConfig({ ...config, periods: nextPeriods });
  };

  const handleRemovePeriod = (id: string) => {
    setError(null);
    if (config.periods.length <= 1) {
      setError("Keep at least one time period in the timetable.");
      return;
    }
    if (timetable.some((c) => c.period === id)) {
      setError(`Remove or move lectures in "${id}" before deleting this period.`);
      return;
    }
    onUpdateConfig({
      ...config,
      periods: config.periods.filter((p) => p.id !== id),
    });
  };

  const handleAddClass = () => {
    setError(null);
    const name = newClassName.trim();
    if (!name) return;
    if (config.classes.some((c) => c.toLowerCase() === name.toLowerCase())) {
      setError(`Batch "${name}" already exists.`);
      return;
    }
    onUpdateConfig({ ...config, classes: [...config.classes, name] });
    setNewClassName("");
  };

  const handleRemoveClass = (name: string) => {
    setError(null);
    if (config.classes.length <= 1) {
      setError("Keep at least one batch column.");
      return;
    }
    if (timetable.some((c) => c.className === name)) {
      setError(`Remove lectures for "${name}" before deleting that batch.`);
      return;
    }
    onUpdateConfig({
      ...config,
      classes: config.classes.filter((c) => c !== name),
    });
  };

  const handleAddTeacher = () => {
    setError(null);
    const name = newTeacherName.trim();
    if (!name) return;
    if (config.teachers.some((t) => t.toLowerCase() === name.toLowerCase())) {
      setError(`Faculty "${name}" already exists.`);
      return;
    }
    onUpdateConfig({
      ...config,
      teachers: [...config.teachers, name],
      customTeachers: [...(config.customTeachers ?? []), name],
    });
    setNewTeacherName("");
  };

  const handleRemoveTeacher = (name: string) => {
    setError(null);
    if (timetable.some((c) => c.teacher === name)) {
      setError(`${name} is currently assigned to a lecture.`);
      return;
    }
    onUpdateConfig({
      ...config,
      teachers: config.teachers.filter((t) => t !== name),
      customTeachers: (config.customTeachers ?? []).filter((t) => t !== name),
    });
  };

  const handleAddRoom = () => {
    setError(null);
    const name = newRoomName.trim();
    if (!name) return;
    if (config.rooms.some((r) => r.name.toLowerCase() === name.toLowerCase())) {
      setError(`Room "${name}" already exists.`);
      return;
    }
    const meta: RoomMeta = {
      name,
      isLab: newRoomIsLab,
      label: newRoomIsLab ? name : `Room ${name}`,
      custom: true,
    };
    onUpdateConfig({
      ...config,
      rooms: [...config.rooms, meta],
    });
    setNewRoomName("");
    setNewRoomIsLab(false);
  };

  const handleRemoveRoom = (name: string) => {
    setError(null);
    if (timetable.some((c) => c.room === name)) {
      setError(`${name} is currently assigned to a lecture.`);
      return;
    }
    onUpdateConfig({
      ...config,
      rooms: config.rooms.filter((r) => r.name !== name),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-950/35 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="customize-modal-title"
    >
      <div
        className="w-full max-w-[520px] rounded-2xl border border-neutral-200 bg-white shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-neutral-100">
          <div>
            <h2
              id="customize-modal-title"
              className="text-[15px] font-semibold tracking-[-0.01em] text-neutral-950"
            >
              Customize timetable
            </h2>
            <p className="text-[12px] text-neutral-500 mt-0.5">
              Add time slots, batches, faculty, or rooms for this day&apos;s schedule.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 transition-colors cursor-pointer"
            aria-label="Close customize modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab strip */}
        <div className="px-5 pt-3 flex items-center gap-1 border-b border-neutral-100">
          {[
            { id: "periods" as const, label: "Time slots", icon: Clock },
            { id: "classes" as const, label: "Batches", icon: Users },
            { id: "resources" as const, label: "Faculty & rooms", icon: DoorOpen },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setError(null);
                }}
                className={[
                  "inline-flex items-center gap-1.5 px-3 py-2 text-[12.5px] font-medium border-b-2 transition-colors cursor-pointer -mb-px",
                  active
                    ? "border-neutral-900 text-neutral-950"
                    : "border-transparent text-neutral-500 hover:text-neutral-800",
                ].join(" ")}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="p-5 max-h-[60vh] overflow-y-auto space-y-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50/80 px-3 py-2 text-[12px] text-red-800">
              {error}
            </div>
          )}

          {/* TAB: Periods */}
          {tab === "periods" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-end gap-2">
                <div className="flex-1 min-w-[120px]">
                  <label className="block text-[11px] font-medium text-neutral-500 mb-1">
                    Start time
                  </label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full rounded-lg border border-neutral-200 bg-neutral-50/50 px-2.5 py-1.5 font-mono text-[12.5px] focus:border-neutral-900 focus:bg-white focus:outline-none"
                  />
                </div>
                <div className="flex-1 min-w-[120px]">
                  <label className="block text-[11px] font-medium text-neutral-500 mb-1">
                    End time
                  </label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full rounded-lg border border-neutral-200 bg-neutral-50/50 px-2.5 py-1.5 font-mono text-[12.5px] focus:border-neutral-900 focus:bg-white focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddPeriod}
                  className="inline-flex items-center gap-1 rounded-lg bg-neutral-900 hover:bg-neutral-800 px-3 py-2 text-[12px] font-medium text-white cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add slot
                </button>
              </div>

              <div className="divide-y divide-neutral-100 rounded-xl border border-neutral-200/80 overflow-hidden">
                {config.periods.map((p) => {
                  const used = timetable.some((c) => c.period === p.id);
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-white"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-[12.5px] font-semibold text-neutral-900">
                          {p.id}
                        </span>
                        <span className="text-[12px] text-neutral-500">
                          {p.label}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemovePeriod(p.id)}
                        disabled={used}
                        title={
                          used
                            ? "Move or remove lectures in this period first"
                            : "Remove time slot"
                        }
                        className="p-1.5 rounded-md text-neutral-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-neutral-400 cursor-pointer disabled:cursor-not-allowed transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB: Classes / Batches */}
          {tab === "classes" && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newClassName}
                  onChange={(e) => setNewClassName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleAddClass()}
                  placeholder="e.g. SY-C, TY-A"
                  className="flex-1 rounded-lg border border-neutral-200 bg-neutral-50/50 px-3 py-2 text-[13px] focus:border-neutral-900 focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddClass}
                  className="inline-flex items-center gap-1 rounded-lg bg-neutral-900 hover:bg-neutral-800 px-3 py-2 text-[12px] font-medium text-white cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add batch
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {config.classes.map((cls) => {
                  const used = timetable.some((c) => c.className === cls);
                  return (
                    <span
                      key={cls}
                      className="inline-flex items-center gap-2 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-[12.5px] font-medium text-neutral-900"
                    >
                      {cls}
                      <button
                        type="button"
                        onClick={() => handleRemoveClass(cls)}
                        disabled={used}
                        title={
                          used
                            ? "Remove lectures for this batch first"
                            : "Remove batch"
                        }
                        className="text-neutral-400 hover:text-red-600 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB: Faculty & Rooms */}
          {tab === "resources" && (
            <div className="space-y-5">
              {/* Faculty */}
              <div className="space-y-2.5">
                <div className="text-[12px] font-semibold text-neutral-900">
                  Faculty
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newTeacherName}
                    onChange={(e) => setNewTeacherName(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleAddTeacher()}
                    placeholder="Add faculty surname (e.g. Verma)"
                    className="flex-1 rounded-lg border border-neutral-200 bg-neutral-50/50 px-3 py-1.5 text-[13px] focus:border-neutral-900 focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddTeacher}
                    className="inline-flex items-center gap-1 rounded-lg bg-neutral-900 hover:bg-neutral-800 px-3 py-1.5 text-[12px] font-medium text-white cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {config.teachers.map((t) => {
                    const used = timetable.some((c) => c.teacher === t);
                    const isCustom = (config.customTeachers ?? []).includes(t);
                    return (
                      <span
                        key={t}
                        className="inline-flex items-center gap-1.5 rounded-md border border-neutral-200 bg-white px-2.5 py-1 text-[12px] font-medium text-neutral-800"
                      >
                        {t}
                        {isCustom && (
                          <span className="text-[9.5px] uppercase tracking-wider text-neutral-400">
                            custom
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemoveTeacher(t)}
                          disabled={used}
                          className="text-neutral-400 hover:text-red-600 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* Rooms */}
              <div className="space-y-2.5 pt-3 border-t border-neutral-100">
                <div className="text-[12px] font-semibold text-neutral-900">
                  Rooms &amp; Labs
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={newRoomName}
                    onChange={(e) => setNewRoomName(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleAddRoom()}
                    placeholder="e.g. 304 or Lab 3"
                    className="flex-1 min-w-[140px] rounded-lg border border-neutral-200 bg-neutral-50/50 px-3 py-1.5 text-[13px] focus:border-neutral-900 focus:bg-white focus:outline-none"
                  />
                  <label className="inline-flex items-center gap-1.5 text-[12px] text-neutral-600 cursor-pointer px-1">
                    <input
                      type="checkbox"
                      checked={newRoomIsLab}
                      onChange={(e) => setNewRoomIsLab(e.target.checked)}
                      className="accent-neutral-900"
                    />
                    Lab
                  </label>
                  <button
                    type="button"
                    onClick={handleAddRoom}
                    className="inline-flex items-center gap-1 rounded-lg bg-neutral-900 hover:bg-neutral-800 px-3 py-1.5 text-[12px] font-medium text-white cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {config.rooms.map((r) => {
                    const used = timetable.some((c) => c.room === r.name);
                    return (
                      <span
                        key={r.name}
                        className="inline-flex items-center gap-1.5 rounded-md border border-neutral-200 bg-white px-2.5 py-1 font-mono text-[11.5px] text-neutral-800"
                      >
                        {r.isLab && <FlaskConical className="w-3 h-3 text-neutral-500" />}
                        {r.name}
                        <button
                          type="button"
                          onClick={() => handleRemoveRoom(r.name)}
                          disabled={used}
                          className="text-neutral-400 hover:text-red-600 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end px-5 py-3 border-t border-neutral-100 bg-neutral-50/50">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-neutral-900 hover:bg-neutral-800 px-4 py-1.5 text-[12.5px] font-medium text-white cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
