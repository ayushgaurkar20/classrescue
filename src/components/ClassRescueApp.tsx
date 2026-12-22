"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { RotateCcw, Undo2 } from "lucide-react";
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
  return `All classes are running as scheduled for ${label}.\n\n— Timetable Coordinator`;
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

  const [customizeOpen, setCustomizeOpen] = useState(false);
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
    setRemovedUndoLabel(
      `${entry.className} ${entry.subject} (${entry.period}, ${entry.room})`
    );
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

      const parseRes = await fetch("/api/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, config }),
      });

      const parseData = (await parseRes.json()) as ParseResponse;
      if (parseData.source) setParserSource(parseData.source);
      setFallbackReason(parseData.fallbackReason ?? null);

      if (!parseRes.ok) {
        setError(parseData.error ?? "Failed to parse message");
        return;
      }

      if (parseData.clarify) {
        setClarify(parseData.clarify);
        return;
      }

      if (!Array.isArray(parseData.outages) || parseData.outages.length === 0) {
        setClarify(
          "Who or what is unavailable, and for which time period?"
        );
        return;
      }

      const understoodText = parseData.understood ?? null;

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
        setError(repairData.error ?? "Failed to compute schedule repair");
        return;
      }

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
      setError("Network error while reaching the server");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f7f7f5] flex flex-col">
      {/* Solid quiet top bar */}
      <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <LogoMark className="w-7 h-7 shrink-0" />
            <h1 className="text-[15px] font-semibold text-zinc-900 truncate">
              ClassRescue
            </h1>
            <span className="hidden md:inline-block h-4 w-px bg-zinc-200" />
            <span className="hidden md:inline text-[13px] text-zinc-500 truncate">
              Department dispatch
            </span>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            {parserSource && (
              <span
                title={
                  parserSource === "gemini"
                    ? "Parsed using Gemini AI"
                    : fallbackReason ?? "Using rule-based fallback parser"
                }
                className="hidden sm:inline-flex items-center gap-2 text-[12px] text-zinc-600"
              >
                <span
                  className={[
                    "w-2 h-2 rounded-full",
                    parserSource === "gemini" ? "bg-emerald-600" : "bg-zinc-400",
                  ].join(" ")}
                />
                {parserSource === "gemini" ? "AI parser" : "Rule parser"}
              </span>
            )}

            <button
              type="button"
              onClick={handleReset}
              disabled={!isDirty && !message}
              className="h-8 inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 px-3 text-[12px] font-medium text-zinc-700 transition-colors duration-150 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/15"
              title="Reset selected day to sample data"
            >
              <RotateCcw className="w-4 h-4" strokeWidth={1.5} />
              <span className="hidden sm:inline">Reset</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main workspace */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6">
        {/* Compact Date + Inline Status Row */}
        <DateBar
          selectedDate={selectedDate}
          onDateChange={handleDateChange}
          hasSavedCustom={hasSavedCustom}
          stats={stats}
        />

        {/* Undo banner after removing a lecture */}
        {removedUndoLabel && undoStack.length > 0 && (
          <div className="mb-4 flex items-center justify-between gap-3 rounded-lg bg-zinc-900 text-white px-4 py-3 text-[13px]">
            <span>Removed {removedUndoLabel}</span>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={handleUndoLastChange}
                className="inline-flex items-center gap-1 font-medium underline underline-offset-4 hover:text-zinc-200 cursor-pointer"
              >
                <Undo2 className="w-4 h-4" strokeWidth={1.5} />
                Undo
              </button>
              <button
                type="button"
                onClick={() => setRemovedUndoLabel(null)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Active outages strip */}
        {activeOutages.length > 0 && (
          <div className="mb-4 flex items-center gap-2 flex-wrap text-[12px]">
            <span className="text-zinc-500 mr-1">Active outages</span>
            {activeOutages.map((o, idx) => (
              <span
                key={`${o.type}-${o.name}-${o.from}-${o.to}-${idx}`}
                className="inline-flex items-center gap-2 rounded-md border border-zinc-200 bg-white px-2 py-1 font-mono text-zinc-800 tabular-nums"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-red-600" />
                {o.name}, {formatHourRange(o.from, o.to)}
              </span>
            ))}
          </div>
        )}

        {/* Two-column workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_400px] gap-6 items-start">
          {/* Left: master timetable sheet */}
          <section className="space-y-4 min-w-0">
            <TimetableGrid
              timetable={timetable}
              config={config}
              isLoading={isLoading}
              onAddClick={handleOpenAdd}
              onEditClick={handleOpenEdit}
              onRemoveClick={handleRemoveLecture}
              onCustomizeClick={() => setCustomizeOpen(true)}
            />

            {/* Collapsed by default */}
            <VerifyBadge verification={verification} />
            <FreePoolPanel
              timetable={timetable}
              activeOutages={activeOutages}
              config={config}
            />
          </section>

          {/* Right: dispatch panel */}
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
      <footer className="border-t border-zinc-200 bg-white mt-auto">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-12 flex flex-wrap items-center justify-between gap-2 text-[12px] text-zinc-500">
          <span>ClassRescue</span>
          <span className="font-mono tabular-nums">
            {formatFullDateLabel(selectedDate)}
          </span>
        </div>
      </footer>
    </div>
  );
}
