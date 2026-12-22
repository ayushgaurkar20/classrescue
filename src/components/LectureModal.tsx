"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, FlaskConical, Plus, X } from "lucide-react";
import { formatFullDateLabel, formatHourRange } from "@/lib/data";
import { isBlockedByOutage } from "@/lib/solver";
import type {
  ClassEntry,
  Outage,
  PeriodId,
  RoomMeta,
  ScheduleConfig,
} from "@/lib/types";

interface LectureModalProps {
  open: boolean;
  mode: "add" | "edit";
  initialEntry?: ClassEntry | null;
  defaultPeriod?: PeriodId;
  defaultClassName?: string;
  selectedDate: string;
  config: ScheduleConfig;
  timetable: ClassEntry[];
  activeOutages: Outage[];
  onClose: () => void;
  onSave: (payload: {
    id?: string;
    subject: string;
    className: string;
    period: PeriodId;
    teacher: string;
    room: string;
    isLab: boolean;
    newTeacher?: string;
    newRoom?: RoomMeta;
    newClassName?: string;
  }) => string | null;
}

export function LectureModal({
  open,
  mode,
  initialEntry,
  defaultPeriod,
  defaultClassName,
  selectedDate,
  config,
  timetable,
  activeOutages,
  onClose,
  onSave,
}: LectureModalProps) {
  const [subject, setSubject] = useState("");
  const [className, setClassName] = useState("");
  const [customClass, setCustomClass] = useState("");
  const [period, setPeriod] = useState<PeriodId>("");
  const [teacher, setTeacher] = useState("");
  const [customTeacher, setCustomTeacher] = useState("");
  const [room, setRoom] = useState("");
  const [customRoomName, setCustomRoomName] = useState("");
  const [customRoomIsLab, setCustomRoomIsLab] = useState(false);
  const [isLab, setIsLab] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    setCustomClass("");
    setCustomTeacher("");
    setCustomRoomName("");
    setCustomRoomIsLab(false);

    if (mode === "edit" && initialEntry) {
      setSubject(initialEntry.subject);
      setClassName(initialEntry.className);
      setPeriod(initialEntry.period);
      setTeacher(initialEntry.teacher);
      setRoom(initialEntry.room);
      setIsLab(initialEntry.isLab);
    } else {
      setSubject("");
      setClassName(defaultClassName || config.classes[0] || "SY-A");
      setPeriod(defaultPeriod || config.periods[0]?.id || "10-11");
      setTeacher(config.teachers[0] || "Patil");
      setRoom(config.rooms[0]?.name || "301");
      setIsLab(false);
    }
  }, [open, mode, initialEntry, defaultPeriod, defaultClassName, config]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const effectiveClass =
    className === "__new__" ? customClass.trim() : className;
  const effectiveTeacher =
    teacher === "__new__" ? customTeacher.trim() : teacher;
  const effectiveRoom =
    room === "__new__" ? customRoomName.trim() : room;

  const selectedRoomIsLab =
    room === "__new__"
      ? customRoomIsLab
      : Boolean(config.rooms.find((r) => r.name === room)?.isLab);

  const conflicts = useMemo(() => {
    if (!open || !period) return [];
    const warnings: string[] = [];
    const others = timetable.filter(
      (c) => c.status !== "unfixed" && c.id !== initialEntry?.id && c.period === period
    );

    if (effectiveClass) {
      const cHit = others.find((c) => c.className === effectiveClass);
      if (cHit) {
        warnings.push(
          `${effectiveClass} already has ${cHit.subject} in ${period}.`
        );
      }
    }
    if (effectiveTeacher) {
      const tHit = others.find((c) => c.teacher === effectiveTeacher);
      if (tHit) {
        warnings.push(
          `${effectiveTeacher} is already teaching ${tHit.className} ${tHit.subject} in ${period}.`
        );
      }
    }
    if (effectiveRoom) {
      const rHit = others.find((c) => c.room === effectiveRoom);
      if (rHit) {
        warnings.push(
          `${effectiveRoom} is already occupied by ${rHit.className} ${rHit.subject} in ${period}.`
        );
      }
    }
    if (isLab && effectiveRoom && !selectedRoomIsLab) {
      warnings.push(
        `Lab lectures must be assigned to a Lab room (not ${effectiveRoom}).`
      );
    }
    if (effectiveTeacher) {
      const tOut = isBlockedByOutage(
        "teacher",
        effectiveTeacher,
        period,
        activeOutages,
        config.periods
      );
      if (tOut) {
        warnings.push(
          `${effectiveTeacher} is marked unavailable (${formatHourRange(
            tOut.from,
            tOut.to
          )}).`
        );
      }
    }
    if (effectiveRoom) {
      const rOut = isBlockedByOutage(
        "room",
        effectiveRoom,
        period,
        activeOutages,
        config.periods
      );
      if (rOut) {
        warnings.push(
          `${effectiveRoom} is marked unavailable (${formatHourRange(
            rOut.from,
            rOut.to
          )}).`
        );
      }
    }
    return warnings;
  }, [
    open,
    period,
    effectiveClass,
    effectiveTeacher,
    effectiveRoom,
    isLab,
    selectedRoomIsLab,
    timetable,
    initialEntry,
    activeOutages,
    config.periods,
  ]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!subject.trim()) {
      setFormError("Please enter a subject name.");
      return;
    }
    if (!effectiveClass) {
      setFormError("Please choose or enter a batch/class.");
      return;
    }
    if (!period) {
      setFormError("Please choose a time period.");
      return;
    }
    if (!effectiveTeacher) {
      setFormError("Please choose or enter a faculty member.");
      return;
    }
    if (!effectiveRoom) {
      setFormError("Please choose or enter a room/lab.");
      return;
    }
    if (isLab && !selectedRoomIsLab) {
      setFormError("Lab sessions need a lab room. Pick a Lab or mark the new room as a Lab.");
      return;
    }
    if (conflicts.length > 0) {
      setFormError(conflicts[0]);
      return;
    }

    const validationError = onSave({
      id: mode === "edit" ? initialEntry?.id : undefined,
      subject: subject.trim(),
      className: effectiveClass,
      period,
      teacher: effectiveTeacher,
      room: effectiveRoom,
      isLab,
      newClassName: className === "__new__" ? effectiveClass : undefined,
      newTeacher: teacher === "__new__" ? effectiveTeacher : undefined,
      newRoom:
        room === "__new__"
          ? {
              name: effectiveRoom,
              isLab: customRoomIsLab,
              label: customRoomIsLab ? effectiveRoom : `Room ${effectiveRoom}`,
              custom: true,
            }
          : undefined,
    });
    if (validationError) {
      setFormError(validationError);
      return;
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-950/35 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="lecture-modal-title"
    >
      <div
        className="w-full max-w-[460px] rounded-2xl border border-neutral-200 bg-white shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-neutral-100">
          <div>
            <h2
              id="lecture-modal-title"
              className="text-[15px] font-semibold tracking-[-0.01em] text-neutral-950"
            >
              {mode === "edit" ? "Edit lecture" : "Add lecture"}
            </h2>
            <p className="text-[12px] text-neutral-500 mt-0.5">
              {formatFullDateLabel(selectedDate)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Subject */}
          <div>
            <label className="block text-[12px] font-medium text-neutral-700 mb-1">
              Subject
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Operating Systems, CN Lab, Maths"
              className="w-full rounded-lg border border-neutral-200 bg-neutral-50/50 px-3 py-2 text-[13.5px] text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-neutral-900/5"
              autoFocus
            />
          </div>

          {/* Class + Period */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-neutral-700 mb-1">
                Batch / Class
              </label>
              <select
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                className="w-full rounded-lg border border-neutral-200 bg-neutral-50/50 px-3 py-2 text-[13px] text-neutral-950 focus:border-neutral-900 focus:bg-white focus:outline-none"
              >
                {config.classes.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
                <option value="__new__">+ Add custom batch…</option>
              </select>
              {className === "__new__" && (
                <input
                  type="text"
                  value={customClass}
                  onChange={(e) => setCustomClass(e.target.value)}
                  placeholder="e.g. SY-C, TY-A"
                  className="mt-1.5 w-full rounded-lg border border-neutral-200 px-3 py-1.5 text-[12.5px] focus:border-neutral-900 focus:outline-none"
                />
              )}
            </div>

            <div>
              <label className="block text-[12px] font-medium text-neutral-700 mb-1">
                Time period
              </label>
              <select
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                className="w-full rounded-lg border border-neutral-200 bg-neutral-50/50 px-3 py-2 font-mono text-[12.5px] text-neutral-950 focus:border-neutral-900 focus:bg-white focus:outline-none"
              >
                {config.periods.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.id} ({p.label})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Faculty + Room */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-medium text-neutral-700 mb-1">
                Faculty
              </label>
              <select
                value={teacher}
                onChange={(e) => setTeacher(e.target.value)}
                className="w-full rounded-lg border border-neutral-200 bg-neutral-50/50 px-3 py-2 text-[13px] text-neutral-950 focus:border-neutral-900 focus:bg-white focus:outline-none"
              >
                {config.teachers.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
                <option value="__new__">+ Add custom faculty…</option>
              </select>
              {teacher === "__new__" && (
                <input
                  type="text"
                  value={customTeacher}
                  onChange={(e) => setCustomTeacher(e.target.value)}
                  placeholder="e.g. Verma"
                  className="mt-1.5 w-full rounded-lg border border-neutral-200 px-3 py-1.5 text-[12.5px] focus:border-neutral-900 focus:outline-none"
                />
              )}
            </div>

            <div>
              <label className="block text-[12px] font-medium text-neutral-700 mb-1">
                Room / Lab
              </label>
              <select
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                className="w-full rounded-lg border border-neutral-200 bg-neutral-50/50 px-3 py-2 font-mono text-[12.5px] text-neutral-950 focus:border-neutral-900 focus:bg-white focus:outline-none"
              >
                {config.rooms.map((r) => (
                  <option key={r.name} value={r.name}>
                    {r.name} {r.isLab ? "(Lab)" : "(Room)"}
                  </option>
                ))}
                <option value="__new__">+ Add custom room/lab…</option>
              </select>
              {room === "__new__" && (
                <div className="mt-1.5 space-y-1.5">
                  <input
                    type="text"
                    value={customRoomName}
                    onChange={(e) => setCustomRoomName(e.target.value)}
                    placeholder="e.g. 304 or Lab 3"
                    className="w-full rounded-lg border border-neutral-200 px-3 py-1.5 text-[12.5px] focus:border-neutral-900 focus:outline-none"
                  />
                  <label className="inline-flex items-center gap-1.5 text-[11.5px] text-neutral-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={customRoomIsLab}
                      onChange={(e) => setCustomRoomIsLab(e.target.checked)}
                      className="rounded border-neutral-300"
                    />
                    Mark as Lab room
                  </label>
                </div>
              )}
            </div>
          </div>

          {/* Lab session checkbox */}
          <label className="flex items-center justify-between gap-3 rounded-lg border border-neutral-200/80 bg-neutral-50/50 px-3 py-2.5 cursor-pointer">
            <div className="flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-neutral-500" />
              <div>
                <div className="text-[12.5px] font-medium text-neutral-900">
                  Lab session
                </div>
                <div className="text-[11px] text-neutral-500">
                  Enforces lab room assignment during repairs
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={isLab}
              onChange={(e) => setIsLab(e.target.checked)}
              className="w-4 h-4 accent-neutral-900 cursor-pointer"
            />
          </label>

          {/* Live conflict warning */}
          {conflicts.length > 0 && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-2 text-[12px] text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                {conflicts.map((w, i) => (
                  <p key={i}>{w}</p>
                ))}
              </div>
            </div>
          )}

          {formError && conflicts.length === 0 && (
            <p className="text-[12px] text-red-600 font-medium">{formError}</p>
          )}

          {/* Footer actions */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-100">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 px-3.5 py-2 text-[12.5px] font-medium text-neutral-700 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={conflicts.length > 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 px-3.5 py-2 text-[12.5px] font-medium text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {mode === "add" && <Plus className="w-3.5 h-3.5" />}
              {mode === "edit" ? "Save changes" : "Add to timetable"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
