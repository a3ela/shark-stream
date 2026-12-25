"use client";

import { useId, type ReactNode } from "react";
import { X } from "lucide-react";
import Dialog from "@/components/ui/dialog";

export default function Modal({ open, onClose, title, children, size = "md" }: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
}) {
  const titleId = useId();
  const widths = { sm: "w-sm", md: "w-lg", lg: "w-2xl", xl: "w-4xl" };
  return (
    <Dialog open={open} onClose={onClose} labelledBy={titleId} className={widths[size]}>
      <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)] shadow-xl">
        <div className="flex items-center justify-between p-4 border-b border-[var(--border-color)]">
          <h2 id={titleId} className="font-heading text-lg font-semibold text-[var(--text-primary)]">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="p-1.5 rounded-lg hover:bg-[var(--bg-glass-hover)]">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 max-h-[calc(100dvh-8rem)] overflow-y-auto">{children}</div>
      </div>
    </Dialog>
  );
}
