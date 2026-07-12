"use client";

import React from "react";

// Slate content card used across the app (matches the mockup panels).
export function Card({
  children,
  className = "",
  padded = true,
}: {
  children: React.ReactNode;
  className?: string;
  padded?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border border-panel-border/50 bg-panel-card ${
        padded ? "p-6 sm:p-8" : ""
      } ${className}`}
    >
      {children}
    </div>
  );
}

// Lime pill button (Process / Generate / Clear in the mockups).
export function LimeButton({
  children,
  onClick,
  disabled,
  loading,
  variant = "solid",
  className = "",
  type = "button",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: "solid" | "ghost";
  className?: string;
  type?: "button" | "submit";
}) {
  const solid =
    "bg-brand-lime text-ink-900 hover:bg-brand-lime-strong disabled:opacity-40";
  const ghost =
    "bg-transparent text-brand-lime border border-brand-lime/40 hover:bg-brand-lime/10 disabled:opacity-40";
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-6 py-3 text-[15px] font-semibold transition-colors ${
        variant === "solid" ? solid : ghost
      } ${disabled || loading ? "cursor-not-allowed" : "cursor-pointer"} ${className}`}
    >
      {loading && (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink-900/40 border-t-ink-900" />
      )}
      {children}
    </button>
  );
}

// Page heading block.
export function PageHeader({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="mb-2">
      <h1 className="text-2xl font-bold text-white">{title}</h1>
      {subtitle && <p className="mt-2 max-w-3xl text-[15px] text-muted">{subtitle}</p>}
    </div>
  );
}
