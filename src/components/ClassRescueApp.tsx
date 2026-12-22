"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Ban, Cpu, RotateCcw, ShieldCheck, Undo2 } from "lucide-react";
import {
  cloneDefaultConfig,
  cloneInitialTimetable,
  formatFullDateLabel,
  formatHourRange,
  getTodayDateISO,
} from "@/lib/data";
import { verifyTimetable } from "@/lib/solver";
import type {
  AffectedItem,
  ClassEntry,
  HistoryItem,
  Outage,
  ParseResponse,
  PeriodId,
  RepairResponse,
  RoomMeta,
  ScheduleConfig,
} from "@/lib/types";
import { ControlPanel } from "./ControlPanel";
import { CustomizeModal } from "./CustomizeModal";
import { DateBar } from "./DateBar";
import { FreePoolPanel } from "./FreePoolPanel";
import { LectureModal } from "./LectureModal";
import { LogoMark } from "./Logo";
import { TimetableGrid } from "./TimetableGrid";
import { VerifyBadge } from "./VerifyBadge";

const STORAGE_PREFIX = "classrescue:day:";

interface SavedDayState {
  timetable: ClassEntry[];
  config: ScheduleConfig;
  activeOutages: Outage[];
  affected: AffectedItem[];
  notice: string;
  history: HistoryItem[];
  lastSummary: string | null;
  lastUnderstood: string | null;
}

function buildDefaultNotice(dateISO: string): string {
  const label = formatFullDateLabel(dateISO);
  return `All classes are running as originally scheduled for ${label}.\n\n— Timetable Coordinator`;
}

function cloneSnapshot(s: SavedDayState): SavedDayState {
  return JSON.parse(JSON.stringify(s)) as SavedDayState;
}

export default function ClassRescueApp() {
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    getTodayDateISO()
  );
  const [config, setConfig] = useState<ScheduleConfig>(() =>
    cloneDefaultConfig()
  );
  const [timetable, setTimetable] = useState<ClassEntry[]>(() =>
    cloneInitialTimetable()
  );
  const [activeOutages, setActiveOutages] = useState<Outage[]>([]);
  const [affected, setAffected] = useState<AffectedItem[]>([]);
  const [notice, setNotice] = useState<string>(() =>
    buildDefaultNotice(getTodayDateISO())
  );
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [lastSummary, setLastSummary] = useState<string | null>(null);
  const [lastUnderstood, setLastUnderstood] = useState<string | null>(null);
  const [undoStack, setUndoStack] = useState<SavedDayState[]>([]);

  const [parserSource, setParserSource] = useState<
    "gemini" | "fallback" | null
  >(null);
  const [fallbackReason, setFallbackReason] = useState<string | null>(null);
  const [hasSavedCustom, setHasSavedCustom] = useState(false);

  const [message, setMessage] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [clarify, setClarify] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Lecture modal state
  const [lectureModalOpen, setLectureModalOpen] = useState(false);
  const [lectureModalMode, setLectureModalMode] = useState<"add" | "edit">(
    "add"
  );
  const [editingEntry, setEditingEntry] = useState<ClassEntry | null>(null);
  const [modalDefaultPeriod, setModalDefaultPeriod] = useState<
    PeriodId | undefined
  >(undefined);
  const [modalDefaultClass, setModalDefaultClass] = useState<
    string | undefined
  >(undefined);

  // Customize modal state
  const [customizeOpen, setCustomizeOpen] = useState(false);

  // Quick undo banner after removing a lecture
  const [removedUndoLabel, setRemovedUndoLabel] = useState<string | null>(null);

  const currentSnapshot = useCallback(
    (): SavedDayState => ({
      timetable,
      config,
      activeOutages,
      affected,
      notice,
      history,
      lastSummary,
      lastUnderstood,
    }),
    [
      timetable,
      config,
      activeOutages,
      affected,
      notice,
      history,
      lastSummary,
      lastUnderstood,
    ]
  );

  const persistDayState = useCallback(
    (dateISO: string, next: SavedDayState) => {
      try {
        window.localStorage.setItem(
          `${STORAGE_PREFIX}${dateISO}`,
          JSON.stringify(next)
        );
        setHasSavedCustom(true);
      } catch {
        // Ignore storage quota errors
      }
    },
    []
  );

  const loadDayState = useCallback((dateISO: string) => {
    try {
      const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${dateISO}`);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedDayState;
        if (
          Array.isArray(parsed.timetable) &&
          parsed.config &&
          Array.isArray(parsed.config.periods)
        ) {
          setTimetable(parsed.timetable);
          setConfig(parsed.config);
          setActiveOutages(parsed.activeOutages ?? []);
          setAffected(parsed.affected ?? []);
          setNotice(parsed.notice || buildDefaultNotice(dateISO));
          setHistory(parsed.history ?? []);
          setLastSummary(parsed.lastSummary ?? null);
          setLastUnderstood(parsed.lastUnderstood ?? null);
          setUndoStack([]);
          setHasSavedCustom(true);
          return;
        }
      }
    } catch {
      // Ignore corrupt localStorage entries
    }

    setTimetable(cloneInitialTimetable());
    setConfig(cloneDefaultConfig());
    setActiveOutages([]);
    setAffected([]);
    setNotice(buildDefaultNotice(dateISO));
    setHistory([]);
    setLastSummary(null);
    setLastUnderstood(null);
    setUndoStack([]);
    setHasSavedCustom(false);
  }, []);

  useEffect(() => {
    loadDayState(selectedDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDateChange = (nextDate: string) => {
    setSelectedDate(nextDate);
    setClarify(null);
    setError(null);
    setRemovedUndoLabel(null);
    loadDayState(nextDate);
  };

  const verification = useMemo(
    () => verifyTimetable(timetable, activeOutages, config),
    [timetable, activeOutages, config]
  );

  const stats = useMemo(() => {
    const changed = timetable.filter(
      (c) => c.status === "changed" || c.status === "repaired"
    ).length;
    const unfixed = timetable.filter((c) => c.status === "unfixed").length;
    return {
      total: timetable.length,
      changed,
      unfixed,
      outages: activeOutages.length,
    };
  }, [timetable, activeOutages]);

  const isDirty =
    activeOutages.length > 0 ||
    history.length > 0 ||
    undoStack.length > 0 ||
    clarify !== null ||
    error !== null ||
    hasSavedCustom;

  const handleReset = () => {
    try {
      window.localStorage.removeItem(`${STORAGE_PREFIX}${selectedDate}`);
    } catch {
      // ignore
    }
    setTimetable(cloneInitialTimetable());
    setConfig(cloneDefaultConfig());
    setActiveOutages([]);
    setAffected([]);
    setNotice(buildDefaultNotice(selectedDate));
    setHistory([]);
    setLastSummary(null);
    setLastUnderstood(null);
    setUndoStack([]);
    setClarify(null);
    setError(null);
    setParserSource(null);
    setFallbackReason(null);
    setRemovedUndoLabel(null);
    setHasSavedCustom(false);
    setMessage("");
  };

  const handleUndoLastChange = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    const nextStack = undoStack.slice(0, -1);

    setUndoStack(nextStack);
    setTimetable(prev.timetable);
    setConfig(prev.config);
    setActiveOutages(prev.activeOutages);
    setAffected(prev.affected);
    setNotice(prev.notice);
    setHistory(prev.history);
    setLastSummary(prev.lastSummary);
    setLastUnderstood(prev.lastUnderstood);
    setClarify(null);
    setError(null);
    setRemovedUndoLabel(null);

    persistDayState(selectedDate, prev);
  };

  const handleOpenAdd = (period?: PeriodId, className?: string) => {
    setLectureModalMode("add");
    setEditingEntry(null);
    setModalDefaultPeriod(period);
    setModalDefaultClass(className);
    setLectureModalOpen(true);
  };

  const handleOpenEdit = (entry: ClassEntry) => {
    setLectureModalMode("edit");
    setEditingEntry(entry);
    setModalDefaultPeriod(undefined);
    setModalDefaultClass(undefined);
    setLectureModalOpen(true);
  };

  const handleSaveLecture = (payload: {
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
  }): string | null => {
    let nextConfig = config;
    if (
      payload.newClassName &&
      !nextConfig.classes.includes(payload.newClassName)
    ) {
      nextConfig = {
        ...nextConfig,
        classes: [...nextConfig.classes, payload.newClassName],
      };
    }
    if (
      payload.newTeacher &&
      !nextConfig.teachers.includes(payload.newTeacher)
    ) {
      nextConfig = {
        ...nextConfig,
        teachers: [...nextConfig.teachers, payload.newTeacher],
        customTeachers: [
          ...(nextConfig.customTeachers ?? []),
          payload.newTeacher,
        ],
      };
    }
    if (
      payload.newRoom &&
      !nextConfig.rooms.some((r) => r.name === payload.newRoom!.name)
    ) {
      nextConfig = {
        ...nextConfig,
        rooms: [...nextConfig.rooms, payload.newRoom],
      };
    }

    let nextTimetable: ClassEntry[];
    if (payload.id) {
      nextTimetable = timetable.map((c) =>
        c.id === payload.id
          ? {
              ...c,
              subject: payload.subject,
              className: payload.className,
              period: payload.period,
              teacher: payload.teacher,
              room: payload.room,
              isLab: payload.isLab,
              originalPeriod: payload.period,
              originalTeacher: payload.teacher,
              originalRoom: payload.room,
              previous: null,
              status: "ok",
              repairedEarlierFix: false,
              fixReason: null,
              unfixedReason: null,
            }
          : c
      );
    } else {
      const newEntry: ClassEntry = {
        id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        className: payload.className,
        subject: payload.subject,
        isLab: payload.isLab,
        period: payload.period,
        teacher: payload.teacher,
        room: payload.room,
        originalPeriod: payload.period,
        originalTeacher: payload.teacher,
        originalRoom: payload.room,
        previous: null,
        status: "ok",
        repairedEarlierFix: false,
        fixReason: null,
        unfixedReason: null,
        changeHistory: [],
        isCustom: true,
      };
      nextTimetable = [...timetable, newEntry];
    }

    // Run full deterministic verifier BEFORE saving — block invalid edits!
    const check = verifyTimetable(nextTimetable, activeOutages, nextConfig);
    if (!check.valid) {
      return `Blocked invalid save: ${check.errors[0]}`;
    }

    setUndoStack((prev) => [...prev, cloneSnapshot(currentSnapshot())]);
    setConfig(nextConfig);
    setTimetable(nextTimetable);
    setRemovedUndoLabel(null);
    persistDayState(selectedDate, {
      timetable: nextTimetable,
      config: nextConfig,
      activeOutages,
      affected,
      notice,
      history,
      lastSummary,
      lastUnderstood,
    });
    return null;
  };

  const handleRemoveLecture = (entry: ClassEntry) => {
    const nextTimetable = timetable.filter((c) => c.id !== entry.id);
    const check = verifyTimetable(nextTimetable, activeOutages, config);
    if (!check.valid) {
      setError(`Cannot remove lecture: ${check.errors[0]}`);
      return;
    }

    setUndoStack((prev) => [...prev, cloneSnapshot(currentSnapshot())]);
    setTimetable(nextTimetable);
    setRemovedUndoLabel(`${entry.className} ${entry.subject} (${entry.period}, ${entry.room})`);
    persistDayState(selectedDate, {
      timetable: nextTimetable,
      config,
      activeOutages,
      affected,
      notice,
      history,
      lastSummary,
      lastUnderstood,
    });
  };

  const handleUpdateConfig = (nextConfig: ScheduleConfig) => {
    const check = verifyTimetable(timetable, activeOutages, nextConfig);
    if (!check.valid) {
      setError(`Cannot update timetable config: ${check.errors[0]}`);
      return;
    }
    setUndoStack((prev) => [...prev, cloneSnapshot(currentSnapshot())]);
    setConfig(nextConfig);
    persistDayState(selectedDate, {
      timetable,
      config: nextConfig,
      activeOutages,
      affected,
      notice,
      history,
      lastSummary,
      lastUnderstood,
    });
  };

  const handleSubmit = async (overrideText?: string) => {
    const text = (overrideText ?? message).trim();
    if (!text || isLoading) return;

    setIsLoading(true);
    setClarify(null);
    setError(null);

    try {
      const dateLabel = formatFullDateLabel(selectedDate);

      // 1. Parse natural language message via server route (Gemini -> fallback)
      const parseRes = await fetch("/api/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, config }),
      });

      const parseData = (await parseRes.json()) as ParseResponse;
      if (parseData.source) setParserSource(parseData.source);
      setFallbackReason(parseData.fallbackReason ?? null);

      if (!parseRes.ok) {
        setError(parseData.error ?? "Failed to parse message. Please try again.");
        return;
      }

      // If unclear, ask one question and change NOTHING until answered
      if (parseData.clarify) {
        setClarify(parseData.clarify);
        return;
      }

      if (!Array.isArray(parseData.outages) || parseData.outages.length === 0) {
        setClarify(
          'Who or what is unavailable, and for which time period? (e.g. "Patil sir is on leave after 11")'
        );
        return;
      }

      const understoodText = parseData.understood ?? null;

      // 2. Deterministic solver repair starting from current updated timetable
      const repairRes = await fetch("/api/repair", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          timetable,
          activeOutages,
          newOutages: parseData.outages,
          config,
          dateLabel,
        }),
      });

      const repairData = (await repairRes.json()) as RepairResponse & {
        error?: string;
      };

      if (!repairRes.ok) {
        setError(repairData.error ?? "Failed to compute schedule repair.");
        return;
      }

      // Save undo snapshot before applying repair
      setUndoStack((prev) => [...prev, cloneSnapshot(currentSnapshot())]);

      const nextHistory: HistoryItem[] = [
        ...history,
        {
          id: `${Date.now()}-${history.length}`,
          message: text,
          understood: understoodText,
          outages: parseData.outages,
          source: parseData.source ?? "fallback",
          timestamp: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
          summary: repairData.summary,
          affectedCount: repairData.affected.length,
          unfixedCount: repairData.unfixedClasses.length,
        },
      ];

      setTimetable(repairData.timetable);
      setActiveOutages(repairData.activeOutages);
      setAffected(repairData.affected);
      setNotice(repairData.notice);
      setLastSummary(repairData.summary);
      setLastUnderstood(understoodText);
      setHistory(nextHistory);
      setRemovedUndoLabel(null);
      setMessage("");

      persistDayState(selectedDate, {
        timetable: repairData.timetable,
        config,
        activeOutages: repairData.activeOutages,
        affected: repairData.affected,
        notice: repairData.notice,
        history: nextHistory,
        lastSummary: repairData.summary,
        lastUnderstood: understoodText,
      });
    } catch {
      setError("Network error while reaching the server. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-neutral-50 bg-subtle-grid flex flex-col">
      {/* Crisp sticky top header */}
      <header className="sticky top-0 z-20 border-b border-neutral-200/80 bg-white/85 backdrop-blur-md">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <LogoMark className="w-7 h-7 shrink-0" />
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="text-[15px] font-semibold tracking-[-0.02em] text-neutral-950 truncate">
                ClassRescue
              </h1>
              <span className="hidden md:inline-block h-4 w-px bg-neutral-200" />
              <span className="hidden md:inline text-[12.5px] text-neutral-500 truncate">
                Timetable Disruption Solver
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {parserSource && (
              <span
                title={
                  parserSource === "gemini"
                    ? "Parsed using Gemini AI"
                    : fallbackReason ?? "Using rule-based fallback parser"
                }
                className={[
                  "hidden sm:inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-mono",
                  parserSource === "gemini"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-neutral-200 bg-neutral-50 text-neutral-500",
                ].join(" ")}
              >
                <Cpu className="w-3 h-3" />
                {parserSource === "gemini" ? "AI parser" : "Rule parser"}
              </span>
            )}

            <span
              className={[
                "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-medium border",
                stats.unfixed > 0
                  ? "bg-red-50 border-red-200 text-red-700"
                  : stats.changed > 0
                  ? "bg-amber-50 border-amber-200 text-amber-800"
                  : "bg-emerald-50 border-emerald-200 text-emerald-700",
              ].join(" ")}
            >
              <span
                className={[
                  "w-1.5 h-1.5 rounded-full",
                  stats.unfixed > 0
                    ? "bg-red-500"
                    : stats.changed > 0
                    ? "bg-amber-500"
                    : "bg-emerald-500",
                ].join(" ")}
              />
              {stats.unfixed > 0
                ? `${stats.unfixed} unfixed`
                : stats.changed > 0
                ? `${stats.changed} changed`
                : "All clear"}
            </span>

            <button
              type="button"
              onClick={handleReset}
              disabled={!isDirty && !message}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 px-2.5 py-1.5 text-[12px] font-medium text-neutral-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              title="Reset selected day to sample data"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main workspace */}
      <main className="flex-1 max-w-[1360px] w-full mx-auto px-4 sm:px-6 py-5 sm:py-6">
        {/* Date, Day & Live Time Selector */}
        <DateBar
          selectedDate={selectedDate}
          onDateChange={handleDateChange}
          hasSavedCustom={hasSavedCustom}
        />

        {/* Undo banner when a lecture is removed */}
        {removedUndoLabel && undoStack.length > 0 && (
          <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-neutral-900 text-white px-4 py-2.5 text-[12.5px] shadow-sm">
            <span>
              Removed <strong>{removedUndoLabel}</strong>.
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleUndoLastChange}
                className="inline-flex items-center gap-1 rounded-md bg-white/15 hover:bg-white/25 px-2.5 py-1 text-[11.5px] font-medium transition-colors cursor-pointer"
              >
                <Undo2 className="w-3 h-3" />
                Undo
              </button>
              <button
                type="button"
                onClick={() => setRemovedUndoLabel(null)}
                className="text-neutral-400 hover:text-white text-[11.5px] cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Active outage strip */}
        {activeOutages.length > 0 && (
          <div className="mb-4 flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-neutral-400 mr-1">
              <Ban className="w-3 h-3" />
              Active outages
            </span>
            {activeOutages.map((o, idx) => (
              <span
                key={`${o.type}-${o.name}-${o.from}-${o.to}-${idx}`}
                className="inline-flex items-center gap-1.5 rounded-md border border-neutral-200 bg-white px-2 py-1 font-mono text-[11.5px] text-neutral-700 shadow-[0_1px_1px_rgba(0,0,0,0.02)]"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                <span className="font-semibold text-neutral-900">{o.name}</span>
                <span className="text-neutral-400">·</span>
                <span className="tabular-nums">
                  {formatHourRange(o.from, o.to)}
                </span>
              </span>
            ))}
          </div>
        )}

        {/* Two-column layout: Timetable Grid + Side Control Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_390px] xl:grid-cols-[minmax(0,1fr)_420px] gap-5 items-start">
          {/* Main Left Column */}
          <section className="space-y-4 min-w-0">
            {/* Compact KPI Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl border border-neutral-200/90 bg-white px-4 py-3">
                <div className="text-[11px] font-medium uppercase tracking-wider text-neutral-400">
                  Classes
                </div>
                <div className="text-[22px] font-semibold tracking-[-0.02em] text-neutral-950 font-mono tabular-nums mt-0.5">
                  {stats.total}
                </div>
              </div>
              <div className="rounded-xl border border-neutral-200/90 bg-white px-4 py-3">
                <div className="text-[11px] font-medium uppercase tracking-wider text-neutral-400">
                  Changed
                </div>
                <div
                  className={`text-[22px] font-semibold tracking-[-0.02em] font-mono tabular-nums mt-0.5 ${
                    stats.changed > 0 ? "text-amber-600" : "text-neutral-950"
                  }`}
                >
                  {stats.changed}
                </div>
              </div>
              <div className="rounded-xl border border-neutral-200/90 bg-white px-4 py-3">
                <div className="text-[11px] font-medium uppercase tracking-wider text-neutral-400">
                  Unfixed
                </div>
                <div
                  className={`text-[22px] font-semibold tracking-[-0.02em] font-mono tabular-nums mt-0.5 ${
                    stats.unfixed > 0 ? "text-red-600" : "text-neutral-950"
                  }`}
                >
                  {stats.unfixed}
                </div>
              </div>
              <div className="rounded-xl border border-neutral-200/90 bg-white px-4 py-3">
                <div className="text-[11px] font-medium uppercase tracking-wider text-neutral-400">
                  Solver
                </div>
                <div className="flex items-center gap-1.5 text-[13px] font-semibold text-emerald-700 mt-1.5">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  Verified
                </div>
              </div>
            </div>

            {/* Timetable Grid */}
            <TimetableGrid
              timetable={timetable}
              config={config}
              isLoading={isLoading}
              onAddClick={handleOpenAdd}
              onEditClick={handleOpenEdit}
              onRemoveClick={handleRemoveLecture}
              onCustomizeClick={() => setCustomizeOpen(true)}
            />

            {/* Code Verification Bar (collapsed by default) */}
            <VerifyBadge verification={verification} />

            {/* Collapsible Free Pool Matrix (collapsed by default) */}
            <FreePoolPanel
              timetable={timetable}
              activeOutages={activeOutages}
              config={config}
            />
          </section>

          {/* Right Side Panel */}
          <ControlPanel
            message={message}
            onMessageChange={setMessage}
            onSubmit={handleSubmit}
            isLoading={isLoading}
            clarify={clarify}
            error={error}
            lastUnderstood={lastUnderstood}
            affected={affected}
            notice={notice}
            history={history}
            lastSummary={lastSummary}
            canUndo={undoStack.length > 0}
            onUndoLastChange={handleUndoLastChange}
          />
        </div>
      </main>

      {/* Modals */}
      <LectureModal
        open={lectureModalOpen}
        mode={lectureModalMode}
        initialEntry={editingEntry}
        defaultPeriod={modalDefaultPeriod}
        defaultClassName={modalDefaultClass}
        selectedDate={selectedDate}
        config={config}
        timetable={timetable}
        activeOutages={activeOutages}
        onClose={() => setLectureModalOpen(false)}
        onSave={handleSaveLecture}
      />

      <CustomizeModal
        open={customizeOpen}
        config={config}
        timetable={timetable}
        onClose={() => setCustomizeOpen(false)}
        onUpdateConfig={handleUpdateConfig}
      />

      {/* Quiet footer */}
      <footer className="border-t border-neutral-200/70 bg-white/60 mt-auto">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-neutral-400">
          <span>ClassRescue · Deterministic timetable solver</span>
          <span className="font-mono">
            {formatFullDateLabel(selectedDate)} · Next.js App Router
          </span>
        </div>
      </footer>
    </div>
  );
}
