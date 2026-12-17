"use client";

import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/utils";

// ═══════════════════════════════════════════════════════════════════════
//  Elemen UI kecil untuk modul Perawatan (Maintenance & Kalibrasi).
//  Token warna mengikuti tema SIDIRA (bg-surface, border-border, primary…).
// ═══════════════════════════════════════════════════════════════════════

const BASE_BTN =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-sm px-3.5 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/35 disabled:cursor-not-allowed disabled:opacity-50";

export function PrimaryButton({
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      {...props}
      className={cn(BASE_BTN, "bg-primary text-primary-foreground hover:bg-primary/90", className)}
    />
  );
}

export function SecondaryButton({
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      {...props}
      className={cn(
        BASE_BTN,
        "border border-border bg-surface text-foreground hover:bg-surface-muted",
        className
      )}
    />
  );
}

export function DangerButton({
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      {...props}
      className={cn(BASE_BTN, "bg-danger text-danger-foreground hover:bg-danger/90", className)}
    />
  );
}

export function IconButton({
  label,
  tone = "default",
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  tone?: "default" | "danger";
}) {
  return (
    <button
      type={type}
      title={label}
      aria-label={label}
      {...props}
      className={cn(
        "inline-flex size-7 shrink-0 items-center justify-center rounded-sm text-text-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/35 disabled:cursor-not-allowed disabled:opacity-50",
        tone === "danger"
          ? "hover:bg-danger-soft hover:text-danger"
          : "hover:bg-surface-subtle hover:text-foreground",
        className
      )}
    />
  );
}

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-text-3">
        {label}
      </span>
      {children}
      {hint && <span className="text-[11.5px] leading-snug text-text-3">{hint}</span>}
    </div>
  );
}

const FIELD_CLASS =
  "w-full rounded-sm border border-border bg-surface px-3 text-[13px] text-foreground placeholder:text-text-3 focus:outline-none focus:ring-2 focus:ring-ring/35 disabled:bg-surface-subtle disabled:text-text-2";

export function TextInput({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(FIELD_CLASS, "h-9", className)} />;
}

export function TextArea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cn(FIELD_CLASS, "min-h-[76px] py-2", className)} />;
}

export function SelectInput({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cn(FIELD_CLASS, "h-9 pr-2", className)} />;
}

export function StatusPill({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold leading-none",
        className
      )}
    >
      {children}
    </span>
  );
}

export function StatCard({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: number;
  tone?: "default" | "danger" | "warning" | "success";
}) {
  const toneClass = {
    default: "text-foreground",
    danger: "text-danger",
    warning: "text-warning",
    success: "text-success",
  }[tone];

  return (
    <div className="rounded-md border border-border bg-surface px-4 py-3">
      <p className="m-0 text-[10.5px] font-semibold uppercase leading-none tracking-[0.04em] text-text-3">
        {label}
      </p>
      <p className={cn("m-0 mt-1.5 font-mono text-[20px] font-semibold leading-none", toneClass)}>
        {value}
      </p>
    </div>
  );
}

/** Kartu seksi dengan judul + aksi opsional. */
export function SectionCard({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-md border border-border bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div className="min-w-0">
          <h2 className="m-0 text-[13px] font-semibold leading-none text-foreground">{title}</h2>
          {subtitle && <p className="m-0 mt-1 text-[11.5px] leading-snug text-text-3">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Kerangka tabel SIDIRA: header halus, garis pemisah 1px, tanpa shadow. */
export function TableShell({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-[12.5px]">{children}</table>
    </div>
  );
}

export function Th({
  children,
  className,
}: {
  children?: ReactNode;
  className?: string;
}) {
  return (
    <th
      scope="col"
      className={cn(
        "whitespace-nowrap border-b border-border bg-surface-subtle px-3 py-2 text-[10.5px] font-semibold uppercase tracking-[0.04em] text-text-3",
        className
      )}
    >
      {children}
    </th>
  );
}

export function Td({
  children,
  className,
}: {
  children?: ReactNode;
  className?: string;
}) {
  return (
    <td className={cn("border-b border-border px-3 py-2.5 align-middle text-foreground", className)}>
      {children}
    </td>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="px-4 py-10 text-center text-[12.5px] text-text-3">{children}</div>
  );
}