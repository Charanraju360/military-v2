import React from "react";

const LABELS = {
  ATTACK: "Attack",
  GEOPOLITICS: "Geopolitics",
  PEACE_DEAL: "Peace deal",
  AGREEMENT: "Agreement",
  DRILL: "Drill",
  OTHER_MILITARY: "Other military",
};

export default function Badge({ children, variant = "default", className = "" }) {
  const variants = {
    default: "bg-neutral-soft text-neutral-ink border-neutral-line",

    ATTACK: "bg-danger-soft text-danger-ink border-danger-line",
    GEOPOLITICS: "bg-sky-soft text-sky-ink border-sky-line",
    PEACE_DEAL: "bg-success-soft text-success-ink border-success-line",
    AGREEMENT: "bg-teal-soft text-teal-ink border-teal-line",
    DRILL: "bg-warning-soft text-warning-ink border-warning-line",
    OTHER_MILITARY: "bg-neutral-soft text-neutral-ink border-neutral-line",

    qwen_primary: "bg-success-soft text-success-ink border-success-line",
    openrouter_secondary: "bg-sky-soft text-sky-ink border-sky-line",
    structured_fallback: "bg-warning-soft text-warning-ink border-warning-line",

    active: "bg-success-soft text-success-ink border-success-line",
    inactive: "bg-neutral-soft text-neutral-ink border-neutral-line",
    running: "bg-warning-soft text-warning-ink border-warning-line",

    high_trust: "bg-success-soft text-success-ink border-success-line",
    mid_trust: "bg-warning-soft text-warning-ink border-warning-line",
    low_trust: "bg-danger-soft text-danger-ink border-danger-line",
  };

  const style = variants[variant] || variants.default;
  const label = typeof children === "string" && LABELS[children] ? LABELS[children] : children;

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded border px-1.5 py-0.5 text-xs font-normal ${style} ${className}`}
    >
      {label}
    </span>
  );
}
