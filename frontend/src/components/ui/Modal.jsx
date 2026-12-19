import React, { useEffect } from "react";
import { CloseIcon } from "./Icons";

export default function Modal({ children, open = false, onClose, title, maxWidth = "max-w-lg" }) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && open && onClose) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        className={`panel-strong ${maxWidth} w-full space-y-4 p-4 text-ink shadow-modal sm:p-5`}
      >
        {title && (
          <div className="flex items-center justify-between border-b border-line pb-3">
            <h3 className="font-serif text-base font-normal tracking-tight text-ink">
              {title}
            </h3>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-8 min-w-8 items-center justify-center rounded border border-line text-muted transition-colors hover:border-accent hover:bg-subtle hover:text-ink"
                aria-label="Close modal"
              >
                <CloseIcon size={14} />
              </button>
            )}
          </div>
        )}
        <div className="text-sm text-ink-soft">{children}</div>
      </div>
    </div>
  );
}
