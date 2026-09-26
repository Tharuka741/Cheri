"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { Input } from "./input";
import { buttonClasses } from "./button";
import { cn } from "@/lib/utils";

export type ConfirmationSeverity = "neutral" | "danger" | "severe";

interface ConfirmationDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  severity: ConfirmationSeverity;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  requireTypedConfirmation?: string;
}

const BORDER_BY_SEVERITY: Record<ConfirmationSeverity, string> = {
  neutral: "border-white/12",
  danger: "border-[rgba(255,107,107,0.32)]",
  severe: "border-[rgba(255,107,107,0.45)]",
};

const TITLE_COLOR_BY_SEVERITY: Record<ConfirmationSeverity, string> = {
  neutral: "text-text-1",
  danger: "text-danger-title",
  severe: "text-danger-title",
};

const CONFIRM_VARIANT_BY_SEVERITY: Record<ConfirmationSeverity, "primary" | "destructive-solid" | "destructive-translucent"> = {
  neutral: "primary",
  danger: "destructive-solid",
  severe: "destructive-translucent",
};

export function ConfirmationDialog({
  open,
  onClose,
  onConfirm,
  severity,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  requireTypedConfirmation,
}: ConfirmationDialogProps) {
  const [typed, setTyped] = useState("");

  if (!open) return null;

  const confirmDisabled = !!requireTypedConfirmation && typed !== requireTypedConfirmation;

  function handleConfirm() {
    if (confirmDisabled) return;
    onConfirm();
    setTyped("");
  }

  // Portaled to <body>: rendered inside the page, the scroll area's stacking
  // context let the mobile tab bar cover the bottom of the sheet.
  return createPortal(
    <div className="fixed inset-0 z-50 flex animate-fade-in items-end justify-center bg-[rgba(6,3,8,0.72)] sm:items-center">
      <div
        className={cn(
          "w-full animate-sheet-up rounded-t-sheet border bg-[rgba(32,20,38,0.98)] p-6 shadow-modal sm:w-[480px] sm:animate-scale-in sm:rounded-card sm:p-7",
          BORDER_BY_SEVERITY[severity]
        )}
      >
        <div className="mx-auto mb-5 h-[5px] w-11 rounded-full bg-white/16 sm:hidden" />
        <h3 className={cn("font-display text-2xl font-semibold leading-tight", TITLE_COLOR_BY_SEVERITY[severity])}>
          {title}
        </h3>
        <p className="mt-3 text-[15px] leading-relaxed text-text-2">{description}</p>

        {requireTypedConfirmation && (
          <div className="mt-4">
            <Input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={`Type ${requireTypedConfirmation} to confirm`}
            />
          </div>
        )}

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className={buttonClasses("secondary", "default", "w-full sm:w-auto")}>
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={confirmDisabled}
            className={buttonClasses(CONFIRM_VARIANT_BY_SEVERITY[severity], "default", "w-full sm:w-auto")}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
