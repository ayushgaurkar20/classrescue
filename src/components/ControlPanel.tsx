"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  HelpCircle,
  Loader2,
  MessageSquare,
  Send,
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
      {/* 1. Disruption composer */}
      <div className="rounded-xl border border-zinc-200 bg-white p-4">
        <div className="flex items-center justify-between gap-2 mb-2">
          <label
            htmlFor="disruption-message"
            className="text-[14px] font-medium text-zinc-900"
          >
            Report a disruption
          </label>
          <kbd className="hidden sm:inline-flex items-center rounded border border-zinc-200 bg-[#f7f7f5] px-1.5 py-0.5 font-mono text-[11px] text-zinc-500">
            Ctrl Enter
          </kbd>
        </div>

        <textarea
          id="disruption-message"
          rows={3}
          value={message}
          onChange={(e) => onMessageChange(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={isLoading}
          placeholder="Patil sir is on leave after 11"
          className="w-full resize-none rounded-lg border border-zinc-200 bg-[#f7f7f5]/60 px-3 py-2 text-[14px] leading-5 text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-zinc-900/10 transition-colors duration-150 disabled:opacity-60"
        />

        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="text-[12px] text-zinc-500">
            Starts from current timetable
          </span>
          <button
            type="button"
            disabled={isLoading || !message.trim()}
            onClick={() => onSubmit()}
            className="h-9 inline-flex items-center gap-2 rounded-lg bg-zinc-900 px-4 text-[13px] font-medium text-white hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-150 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/30"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.5} />
                Resolving
              </>
            ) : (
              <>
                <Send className="w-4 h-4" strokeWidth={1.5} />
                Rescue schedule
              </>
            )}
          </button>
        </div>

        {/* Understood summary */}
        {lastUnderstood && !clarify && (
          <div
            role="status"
            className="mt-3 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-[12px] text-emerald-950"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" strokeWidth={1.5} />
            <div className="leading-5">
              <span className="font-medium">Understood: </span>
              <span className="font-mono">{lastUnderstood}</span>
            </div>
          </div>
        )}

        {/* Clarifying question */}
        {clarify && (
          <div
            role="status"
            className="mt-3 flex items-start gap-2 rounded-lg border border-zinc-300 bg-[#f7f7f5] px-3 py-2 text-[13px] text-zinc-900"
          >
            <HelpCircle className="w-4 h-4 text-zinc-600 shrink-0 mt-0.5" strokeWidth={1.5} />
            <div className="leading-5">
              <span className="font-medium">Need clarification: </span>
              {clarify}
            </div>
          </div>
        )}

        {/* Error banner */}
        {error && !clarify && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50/70 px-3 py-2 text-[13px] text-red-900"
          >
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" strokeWidth={1.5} />
            <div className="leading-5">{error}</div>
          </div>
        )}
      </div>

      {/* 2. Affected classes & reasons — above sample messages */}
      {affected.length > 0 && (
        <div className="rounded-xl border border-zinc-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-zinc-200">
            <h3 className="text-[14px] font-medium text-zinc-900">
              Affected classes &amp; reasons
            </h3>
            <span className="font-mono text-[12px] text-zinc-500 tabular-nums">
              {affected.length}
            </span>
          </div>

          <div className="p-4 space-y-3">
            {lastSummary && (
              <p className="text-[13px] text-zinc-700 pb-3 border-b border-zinc-100">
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
                    "rounded-lg border p-3 text-[13px]",
                    isUnfixed
                      ? "border-red-200 bg-red-50/60 border-l-2 border-l-red-600"
                      : "border-amber-200 bg-amber-50/50 border-l-2 border-l-amber-600",
                  ].join(" ")}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-medium text-zinc-900">
                      {item.className} {item.subject}
                    </span>

                    <span
                      className={[
                        "text-[11px] font-medium",
                        isUnfixed ? "text-red-700" : "text-amber-800",
                      ].join(" ")}
                    >
                      {isUnfixed
                        ? "Cannot fix"
                        : isRepaired
                        ? "Earlier fix repaired"
                        : "Fixed"}
                    </span>
                  </div>

                  {/* Inline diff */}
                  <div className="flex flex-wrap items-center gap-1 font-mono text-[12px] mb-2 tabular-nums">
                    <span className="line-through text-zinc-400">
                      {item.from.period}, {item.from.teacher}, {item.from.room}
                    </span>
                    <ArrowRight
                      className={`w-3 h-3 ${
                        isUnfixed ? "text-red-600" : "text-amber-700"
                      }`}
                      strokeWidth={1.5}
                    />
                    {item.to ? (
                      <span className="font-medium text-amber-950">
                        {item.to.period}, {item.to.teacher}, {item.to.room}
                      </span>
                    ) : (
                      <span className="font-medium text-red-700">
                        Unassigned
                      </span>
                    )}
                  </div>

                  <p
                    className={`text-[12px] leading-5 ${
                      isUnfixed ? "text-red-900" : "text-zinc-700"
                    }`}
                  >
                    {item.reason}
                  </p>

                  {/* Why other options were rejected */}
                  {item.rejectedOptions && item.rejectedOptions.length > 0 && (
                    <div
                      className={`mt-3 pt-2 border-t ${
                        isUnfixed ? "border-red-200/80" : "border-amber-200/80"
                      }`}
                    >
                      <p className="text-[12px] font-medium text-zinc-600 mb-1">
                        Why other options were rejected
                      </p>
                      <ul className="space-y-1 text-[12px] text-zinc-600 leading-5">
                        {item.rejectedOptions.map((opt, idx) => (
                          <li key={idx} className="pl-3 relative">
                            <span
                              className="absolute left-0 top-2 w-1.5 h-px bg-zinc-400"
                              aria-hidden="true"
                            />
                            {opt}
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

      {/* 3. Sample messages */}
      <div className="rounded-xl border border-zinc-200 bg-white overflow-hidden">
        <div className="px-4 py-3 border-b border-zinc-100">
          <h3 className="text-[13px] font-medium text-zinc-900">
            Sample messages
          </h3>
        </div>
        <div className="divide-y divide-zinc-100">
          {SAMPLE_MESSAGES.map((sample) => (
            <button
              key={sample.step}
              type="button"
              disabled={isLoading}
              onClick={() => onMessageChange(sample.text)}
              className="w-full h-10 flex items-center gap-3 px-4 text-left hover:bg-[#f7f7f5] transition-colors duration-150 cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:bg-[#f7f7f5]"
            >
              <span className="font-mono text-[12px] text-zinc-400 w-4 tabular-nums shrink-0">
                {sample.step}
              </span>
              <span className="text-[13px] text-zinc-800 truncate">
                {sample.text}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* 4. Student notice */}
      <div className="rounded-xl border border-zinc-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-zinc-100">
          <h3 className="text-[13px] font-medium text-zinc-900">
            Student notice
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="h-8 inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 px-3 text-[12px] font-medium text-zinc-700 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/15"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-700" strokeWidth={1.5} />
                  <span className="text-emerald-700">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" strokeWidth={1.5} />
                  Copy
                </>
              )}
            </button>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="h-8 inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-900 hover:text-white hover:border-zinc-900 px-3 text-[12px] font-medium text-zinc-900 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/20"
            >
              <MessageSquare className="w-4 h-4" strokeWidth={1.5} />
              WhatsApp
            </a>
          </div>
        </div>

        <div className="p-4">
          <pre className="whitespace-pre-wrap font-mono text-[12px] leading-5 text-zinc-700 bg-[#f7f7f5] border border-zinc-200 rounded-lg p-3">
            {notice}
          </pre>
        </div>
      </div>

      {/* 5. Update log with Undo last change */}
      {(history.length > 0 || canUndo) && (
        <div className="rounded-xl border border-zinc-200 bg-white overflow-hidden">
          <div className="px-4 py-3 border-b border-zinc-100 flex items-center justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <span className="text-[13px] font-medium text-zinc-900">
                Update log
              </span>
              {history.length > 0 && (
                <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                  {history.length}
                </span>
              )}
            </div>

            {canUndo && (
              <button
                type="button"
                onClick={onUndoLastChange}
                className="h-7 inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white hover:bg-zinc-50 px-2 text-[12px] font-medium text-zinc-700 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/15"
              >
                <Undo2 className="w-4 h-4" strokeWidth={1.5} />
                Undo last change
              </button>
            )}
          </div>

          {history.length > 0 && (
            <ol className="divide-y divide-zinc-100 max-h-60 overflow-y-auto">
              {history.map((h, i) => (
                <li key={h.id} className="px-4 py-3 text-[12px] leading-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-zinc-900 truncate">
                      {i + 1}. {h.message}
                    </span>
                    <span className="font-mono text-[11px] text-zinc-400 shrink-0">
                      {h.source === "gemini" ? "AI" : "Rule"}
                    </span>
                  </div>
                  {h.understood && (
                    <p className="font-mono text-[11px] text-emerald-800 mt-1">
                      Understood: {h.understood}
                    </p>
                  )}
                  <p className="text-zinc-500 mt-1">{h.summary}</p>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </aside>
  );
}
