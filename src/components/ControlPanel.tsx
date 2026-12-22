"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  HelpCircle,
  Loader2,
  MessageCircle,
  RefreshCw,
  Send,
  Sparkles,
  Undo2,
} from "lucide-react";
import { SAMPLE_MESSAGES } from "@/lib/data";
import type { AffectedItem, HistoryItem } from "@/lib/types";

interface ControlPanelProps {
  message: string;
  onMessageChange: (val: string) => void;
  onSubmit: (overrideText?: string) => void;
  isLoading: boolean;
  clarify: string | null;
  error: string | null;
  lastUnderstood: string | null;
  affected: AffectedItem[];
  notice: string;
  history: HistoryItem[];
  lastSummary: string | null;
  canUndo: boolean;
  onUndoLastChange: () => void;
}

export function ControlPanel({
  message,
  onMessageChange,
  onSubmit,
  isLoading,
  clarify,
  error,
  lastUnderstood,
  affected,
  notice,
  history,
  lastSummary,
  canUndo,
  onUndoLastChange,
}: ControlPanelProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(notice);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = notice;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(notice)}`;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      onSubmit();
    }
  };

  return (
    <aside className="space-y-4">
      {/* 1. Message composer card */}
      <div className="rounded-xl border border-neutral-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <label
            htmlFor="disruption-message"
            className="text-[13px] font-semibold text-neutral-950 tracking-[-0.01em]"
          >
            Report a disruption
          </label>
          <span className="hidden sm:inline font-mono text-[10.5px] text-neutral-400">
            ⌘ / Ctrl + Enter
          </span>
        </div>

        <textarea
          id="disruption-message"
          rows={3}
          value={message}
          onChange={(e) => onMessageChange(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={isLoading}
          placeholder='e.g. "Patil sir is on leave after 11" or "Lab 2 PCs are down today"'
          className="w-full resize-none rounded-lg border border-neutral-200 bg-neutral-50/50 px-3 py-2.5 text-[13.5px] text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-neutral-900/5 transition-all disabled:opacity-60"
        />

        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="text-[11px] text-neutral-400">
            Starts from updated timetable
          </span>
          <button
            type="button"
            disabled={isLoading || !message.trim()}
            onClick={() => onSubmit()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-3.5 py-2 text-[12.5px] font-medium text-white hover:bg-neutral-800 active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer shrink-0"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Resolving…
              </>
            ) : (
              <>
                <Send className="w-3.5 h-3.5" />
                Rescue schedule
              </>
            )}
          </button>
        </div>

        {/* Understood summary right after a parsed message */}
        {lastUnderstood && !clarify && (
          <div
            role="status"
            className="mt-3 flex items-start gap-2 rounded-lg border border-emerald-200/80 bg-emerald-50/70 px-3 py-2 text-[12px] text-emerald-950"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
            <div className="leading-snug">
              <span className="font-semibold">Understood: </span>
              <span className="font-mono text-[11.5px]">{lastUnderstood}</span>
            </div>
          </div>
        )}

        {/* Clarification banner (changes nothing until answered) */}
        {clarify && (
          <div
            role="status"
            className="mt-3 flex items-start gap-2.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2.5 text-[12.5px] text-blue-900"
          >
            <HelpCircle className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <div className="leading-snug">
              <span className="font-semibold">Need clarification: </span>
              {clarify}
            </div>
          </div>
        )}

        {/* Error banner */}
        {error && !clarify && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50/80 px-3 py-2.5 text-[12.5px] text-red-900"
          >
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <div className="leading-snug">{error}</div>
          </div>
        )}
      </div>

      {/* 2. Affected classes & reasons — positioned ABOVE sample messages */}
      {affected.length > 0 && (
        <div className="rounded-xl border border-neutral-200/90 bg-white overflow-hidden shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
          <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-neutral-100">
            <h3 className="text-[13px] font-semibold text-neutral-950 tracking-[-0.01em]">
              Affected classes &amp; reasons
            </h3>
            <span className="font-mono text-[11px] font-medium text-neutral-500">
              {affected.length}
            </span>
          </div>

          <div className="p-4 space-y-3">
            {lastSummary && (
              <p className="text-[12px] font-medium text-neutral-700 bg-neutral-50 border border-neutral-200/70 rounded-lg px-3 py-2">
                {lastSummary}
              </p>
            )}

            {affected.map((item) => {
              const isUnfixed = item.status === "unfixed";
              const isRepaired = item.status === "repaired";

              return (
                <div
                  key={item.classId}
                  className={[
                    "rounded-lg border p-3 text-[12px]",
                    isUnfixed
                      ? "border-red-200 bg-red-50/60"
                      : "border-amber-200/90 bg-amber-50/50",
                  ].join(" ")}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="font-semibold text-neutral-950">
                      {item.className} {item.subject}
                    </span>

                    {isUnfixed ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-semibold text-red-700">
                        <AlertTriangle className="w-2.5 h-2.5" />
                        Cannot fix
                      </span>
                    ) : isRepaired ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800 border border-amber-300/60">
                        <RefreshCw className="w-2.5 h-2.5" />
                        Earlier fix repaired
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                        Fixed
                      </span>
                    )}
                  </div>

                  {/* Inline diff strip */}
                  <div className="flex flex-wrap items-center gap-1 font-mono text-[11px] mb-1.5">
                    <span className="line-through text-neutral-400">
                      {item.from.period}, {item.from.teacher}, {item.from.room}
                    </span>
                    <ArrowRight
                      className={`w-3 h-3 ${
                        isUnfixed ? "text-red-500" : "text-amber-600"
                      }`}
                    />
                    {item.to ? (
                      <span className="font-semibold text-amber-950">
                        {item.to.period}, {item.to.teacher}, {item.to.room}
                      </span>
                    ) : (
                      <span className="font-semibold text-red-700">
                        Unassigned
                      </span>
                    )}
                  </div>

                  <p
                    className={`text-[11.5px] leading-snug ${
                      isUnfixed ? "text-red-800/90" : "text-neutral-700"
                    }`}
                  >
                    {item.reason}
                  </p>

                  {/* Why other options were rejected */}
                  {item.rejectedOptions && item.rejectedOptions.length > 0 && (
                    <div
                      className={`mt-2.5 pt-2 border-t ${
                        isUnfixed ? "border-red-200/70" : "border-amber-200/70"
                      }`}
                    >
                      <p className="text-[10.5px] font-semibold uppercase tracking-wider text-neutral-500 mb-1">
                        Why other options were rejected
                      </p>
                      <ul className="space-y-0.5 text-[11px] text-neutral-600">
                        {item.rejectedOptions.map((opt, idx) => (
                          <li key={idx} className="flex items-start gap-1.5">
                            <span className="text-neutral-400 select-none">×</span>
                            <span className="leading-snug">{opt}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. Sample messages card */}
      <div className="rounded-xl border border-neutral-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-neutral-500 mb-2">
          <Sparkles className="w-3 h-3 text-neutral-400" />
          Sample messages (demo sequence)
        </div>
        <div className="space-y-1.5">
          {SAMPLE_MESSAGES.map((sample) => (
            <button
              key={sample.step}
              type="button"
              disabled={isLoading}
              onClick={() => onMessageChange(sample.text)}
              className="w-full group flex items-center justify-between gap-2 rounded-lg border border-neutral-200/80 bg-neutral-50/60 hover:bg-white hover:border-neutral-300 px-2.5 py-2 text-left transition-all cursor-pointer disabled:opacity-50"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-flex items-center justify-center w-4 h-4 rounded bg-neutral-200/80 group-hover:bg-neutral-900 group-hover:text-white font-mono text-[10px] font-semibold text-neutral-600 shrink-0 transition-colors">
                  {sample.step}
                </span>
                <span className="text-[12px] font-medium text-neutral-800 truncate">
                  {sample.text}
                </span>
              </div>
              <span className="hidden xl:inline text-[10.5px] text-neutral-400 shrink-0">
                Fill
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* 4. Student notice card with Copy & WhatsApp */}
      <div className="rounded-xl border border-neutral-200/90 bg-white overflow-hidden shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-neutral-100">
          <h3 className="text-[13px] font-semibold text-neutral-950 tracking-[-0.01em]">
            Student notice
          </h3>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-white hover:bg-neutral-50 px-2.5 py-1 text-[11.5px] font-medium text-neutral-700 transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3 h-3 text-emerald-600" />
                  <span className="text-emerald-700">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  Copy
                </>
              )}
            </button>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-md bg-[#16A34A] hover:bg-[#15803D] px-2.5 py-1 text-[11.5px] font-medium text-white transition-colors"
            >
              <MessageCircle className="w-3 h-3" />
              WhatsApp
            </a>
          </div>
        </div>

        <div className="p-4">
          <pre className="whitespace-pre-wrap font-sans text-[12.5px] leading-relaxed text-neutral-700 bg-neutral-50/80 border border-neutral-200/70 rounded-lg p-3">
            {notice}
          </pre>
        </div>
      </div>

      {/* 5. Update log with Undo last change */}
      {(history.length > 0 || canUndo) && (
        <div className="rounded-xl border border-neutral-200/90 bg-white overflow-hidden">
          <div className="px-4 py-2.5 border-b border-neutral-100 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-[12px] font-semibold text-neutral-800">
                Update log
              </span>
              {history.length > 0 && (
                <span className="font-mono text-[10.5px] text-neutral-400">
                  {history.length} step{history.length === 1 ? "" : "s"}
                </span>
              )}
            </div>

            {canUndo && (
              <button
                type="button"
                onClick={onUndoLastChange}
                className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-white hover:bg-neutral-50 px-2 py-1 text-[11px] font-medium text-neutral-700 transition-colors cursor-pointer"
              >
                <Undo2 className="w-3 h-3" />
                Undo last change
              </button>
            )}
          </div>

          {history.length > 0 && (
            <ol className="divide-y divide-neutral-100 max-h-[220px] overflow-y-auto">
              {history.map((h, i) => (
                <li key={h.id} className="px-4 py-2.5 text-[11.5px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-neutral-900 truncate">
                      {i + 1}. &ldquo;{h.message}&rdquo;
                    </span>
                    <span className="font-mono text-[10px] text-neutral-400 shrink-0">
                      {h.source === "gemini" ? "AI" : "rule"}
                    </span>
                  </div>
                  {h.understood && (
                    <p className="font-mono text-[10.5px] text-emerald-700 mt-0.5">
                      Understood: {h.understood}
                    </p>
                  )}
                  <p className="text-neutral-500 mt-0.5">{h.summary}</p>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </aside>
  );
}
