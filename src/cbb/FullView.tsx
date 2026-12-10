import { useEffect, useId, type ReactNode } from "react";

/** "Show all" opens this: a full-screen panel over the page, so a long list never grows the page (DESIGN-RULES 3). */
export function FullView({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const id = useId();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-labelledby={id}
      className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-pr-stage">
      <div className="flex items-center justify-between border-b border-pr-rule px-4 py-3">
        <h2 id={id} className="font-pr-display text-lg font-bold uppercase tracking-wide text-pr-text">{title}</h2>
        <button type="button" onClick={onClose} className="rounded px-3 py-1 text-pr-text-dim hover:text-pr-text">Close</button>
      </div>
      <div className="flex-1 overflow-auto px-4 py-3">{children}</div>
    </div>
  );
}
