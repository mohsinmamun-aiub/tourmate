import { AlertCircle, BadgeCheck, CheckCircle2, Info } from "lucide-react";
import type { TourRequest } from "@/types";

const NOTICE = {
  info: { icon: Info, style: "bg-sunken text-ink" },
  success: { icon: CheckCircle2, style: "bg-brand-soft text-brand-text" },
  warning: { icon: AlertCircle, style: "bg-warn-soft text-warn-text" },
  error: { icon: AlertCircle, style: "bg-danger-soft text-danger" },
};

export function Notice({
  kind = "info",
  children,
}: {
  kind?: keyof typeof NOTICE;
  children: React.ReactNode;
}) {
  const { icon: Icon, style } = NOTICE[kind];
  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      className={`flex items-start gap-3 rounded-lg px-4 py-3 ${style}`}
    >
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** A label, its control and an optional hint. Give the control the same id. */
export function Field({
  id,
  label,
  hint,
  optional,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  optional?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-semibold">
        {label}
        {optional && <span className="font-normal text-muted"> (optional)</span>}
      </label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-base text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

const STATUS = {
  pending: { label: "Waiting for host", style: "bg-warn-soft text-warn-text" },
  accepted: { label: "Accepted", style: "bg-brand-soft text-brand-text" },
  rejected: { label: "Declined", style: "bg-danger-soft text-danger" },
};

export function RequestStatus({ status, host }: { status: TourRequest["status"]; host?: boolean }) {
  const { label, style } = STATUS[status];
  return (
    <span className={`shrink-0 rounded-md px-2 py-0.5 text-base font-semibold ${style}`}>
      {host && status === "pending" ? "New" : label}
    </span>
  );
}

export function VerifiedMark() {
  return (
    <BadgeCheck
      className="inline size-4.5 shrink-0 align-[-0.2em] text-brand-text"
      role="img"
      aria-label="Verified student"
    />
  );
}

export function Loading({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className="container-page py-20 text-center text-muted">
      {children}
    </p>
  );
}
