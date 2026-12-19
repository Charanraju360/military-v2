import React from "react";

export default function Button({
  children,
  variant = "primary",
  size = "md",
  disabled = false,
  className = "",
  type = "button",
  ...props
}) {
  const base =
    "inline-flex items-center justify-center gap-1.5 rounded-full font-normal transition-colors duration-150 select-none disabled:cursor-not-allowed disabled:opacity-45";

  const variants = {
    primary:
      "bg-accent text-on-accent border border-transparent hover:bg-accent-strong",
    secondary:
      "bg-transparent text-ink border border-line-strong hover:border-ink hover:bg-subtle",
    danger:
      "bg-transparent text-danger border border-danger-line hover:bg-danger-soft",
    outline:
      "bg-transparent text-ink border border-line-strong hover:border-ink hover:bg-subtle",
    ghost:
      "bg-transparent text-ink-soft border border-transparent hover:bg-subtle hover:text-ink",
  };

  const sizes = {
    sm: "min-h-8 px-3 py-1 text-xs",
    md: "min-h-9 px-4 py-1.5 text-sm",
    lg: "min-h-10 px-4 py-2 text-sm",
  };

  return (
    <button
      type={type}
      disabled={disabled}
      className={`${base} ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
