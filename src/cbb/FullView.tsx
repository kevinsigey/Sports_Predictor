import { useEffect, useId, useRef, type ReactNode } from "react";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Open panels, oldest first: only the last one answers Escape and keeps Tab inside it. */
const stack: HTMLElement[] = [];

/**
 * "Show all" and the team/game details open this: a full-screen panel over the page, so a long list never grows
 * the page (DESIGN-RULES 3). Focus moves in on open, Tab stays inside, and focus returns to the opener on close.
 */
export function FullView({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const el = ref.current!;
    const opener = document.activeElement as HTMLElement | null;
    stack.push(el);
    el.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (stack[stack.length - 1] !== el) return;
      if (e.key === "Escape") {
        closeRef.current();
      } else if (e.key === "Tab") {
        const items = [...el.querySelectorAll<HTMLElement>(FOCUSABLE)];
        if (items.length === 0) return;
        const first = items[0];
        const last = items[items.length - 1];
        const at = document.activeElement;
        if (e.shiftKey && (at === first || !el.contains(at))) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && (at === last || !el.contains(at))) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      stack.splice(stack.indexOf(el), 1);
      opener?.focus?.();
    };
  }, []);

  return (
    <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={id}
      className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-pr-stage">
      <div className="flex items-center justify-between border-b border-pr-rule px-4 py-3">
        <h2 id={id} className="font-pr-display text-lg font-bold uppercase tracking-wide text-pr-text">{title}</h2>
        <button type="button" onClick={onClose} className="rounded px-3 py-1 text-pr-text-dim hover:text-pr-text">Close</button>
      </div>
      <div className="flex-1 overflow-auto px-4 py-3">{children}</div>
    </div>
  );
}
