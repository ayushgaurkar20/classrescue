"use client";

import React, { useState } from "react";
import { CheckCircle2, ChevronDown, ShieldAlert } from "lucide-react";
import { VerificationResult } from "@/lib/types";

interface VerifyBadgeProps {
  verification: VerificationResult;
}

export function VerifyBadge({ verification }: VerifyBadgeProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-xl border border-neutral-200/90 bg-white overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-neutral-50/70 transition-colors cursor-pointer"
        aria-expanded={open}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {verification.valid ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" />
          )}
          <span className="text-[13px] font-medium text-neutral-900 truncate">
            {verification.valid
              ? "Verified in code · Zero conflicts"
              : `${verification.errors.length} verification issue${
                  verification.errors.length === 1 ? "" : "s"
                } found`}
          </span>
          <span className="hidden sm:inline-flex items-center rounded-md border border-neutral-200 bg-neutral-50 px-1.5 py-0.5 text-[11px] font-mono text-neutral-500">
            {verification.checks.filter((c) => c.passed).length}/
            {verification.checks.length} checks
          </span>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-neutral-400 shrink-0 transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div className="border-t border-neutral-100 px-4 py-3 bg-neutral-50/50 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {verification.checks.map((check) => (
            <div
              key={check.id}
              className="flex items-start gap-2 rounded-lg border border-neutral-200/70 bg-white px-3 py-2"
            >
              {check.passed ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-red-600 mt-0.5 shrink-0" />
              )}
              <div className="min-w-0">
                <p className="text-[12px] font-medium text-neutral-900 leading-tight">
                  {check.label}
                </p>
                <p className="text-[11px] text-neutral-500 mt-0.5 leading-snug">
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
