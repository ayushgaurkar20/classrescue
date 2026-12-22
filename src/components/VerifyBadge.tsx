"use client";

import React, { useState } from "react";
import { CheckCircle2, ChevronDown, ShieldAlert } from "lucide-react";
import type { VerificationResult } from "@/lib/types";

interface VerifyBadgeProps {
  verification: VerificationResult;
}

export function VerifyBadge({ verification }: VerifyBadgeProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-xl border border-zinc-200 bg-white overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full h-12 flex items-center justify-between gap-3 px-4 text-left hover:bg-[#f7f7f5] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:bg-[#f7f7f5]"
        aria-expanded={open}
      >
        <div className="flex items-center gap-3 min-w-0">
          {verification.valid ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" strokeWidth={1.5} />
          ) : (
            <ShieldAlert className="w-4 h-4 text-red-700 shrink-0" strokeWidth={1.5} />
          )}
          <span className="text-[13px] font-medium text-zinc-900 truncate">
            {verification.valid
              ? "Verified in code, zero conflicts"
              : `${verification.errors.length} verification issue${
                  verification.errors.length === 1 ? "" : "s"
                } found`}
          </span>
          <span className="hidden sm:inline font-mono text-[12px] text-zinc-500 tabular-nums">
            {verification.checks.filter((c) => c.passed).length}/
            {verification.checks.length}
          </span>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-zinc-400 shrink-0 transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
          strokeWidth={1.5}
        />
      </button>

      {open && (
        <div className="border-t border-zinc-200 p-4 bg-[#f7f7f5] grid grid-cols-1 sm:grid-cols-2 gap-3">
          {verification.checks.map((check) => (
            <div
              key={check.id}
              className="flex items-start gap-2 rounded-lg border border-zinc-200 bg-white p-3"
            >
              {check.passed ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" strokeWidth={1.5} />
              ) : (
                <ShieldAlert className="w-4 h-4 text-red-700 mt-0.5 shrink-0" strokeWidth={1.5} />
              )}
              <div className="min-w-0">
                <p className="text-[12px] font-medium text-zinc-900 leading-5">
                  {check.label}
                </p>
                <p className="text-[12px] text-zinc-500 leading-5">
                  {check.detail}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
