"use client";
import {
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
} from "react";
import {
  CheckCircle2,
  CircleAlert,
  Info,
  Plus,
  Search,
  TriangleAlert,
  X,
} from "lucide-react";
import { useContext } from "react";
import { WorkspaceContext } from "../workspace-context";
import { formatNumber } from "@/lib/format";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

export function Button({
  variant = "secondary",
  className = "",
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return (
    <button
      {...props}
      type={type}
      className={`ui-button ui-button--${variant} ${className}`.trim()}
    />
  );
}

export function Card({
  className = "",
  ...props
}: HTMLAttributes<HTMLElement>) {
  return <section {...props} className={`ui-card ${className}`.trim()} />;
}

export function Input({
  className = "",
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`ui-input ${className}`.trim()} />;
}

export function Badge({
  tone,
  className = "",
  ...props
}: HTMLAttributes<HTMLSpanElement> & {
  tone?: "success" | "warning" | "danger";
}) {
  return (
    <span
      {...props}
      className={`ui-badge${tone ? ` ui-badge--${tone}` : ""} ${className}`.trim()}
    />
  );
}

export function Table({
  children,
  className = "",
  ...props
}: HTMLAttributes<HTMLDivElement> & { children: ReactNode }) {
  return (
    <div {...props} className={`ui-table-wrap ${className}`.trim()}>
      <table>{children}</table>
    </div>
  );
}

export function Tabs({
  items,
  value,
  onChange,
  label,
}: {
  items: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  label: string;
}) {
  return (
    <div className="ui-tabs" role="tablist" aria-label={label}>
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          role="tab"
          aria-selected={value === item.value}
          tabIndex={value === item.value ? 0 : -1}
          onClick={() => onChange(item.value)}
          onKeyDown={(event) => {
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            event.preventDefault();
            const rtl =
              getComputedStyle(event.currentTarget.parentElement!).direction ===
              "rtl";
            const offset =
              event.key === "ArrowRight" ? (rtl ? -1 : 1) : rtl ? 1 : -1;
            const currentIndex = items.findIndex(
              (tab) => tab.value === item.value,
            );
            const nextIndex =
              (currentIndex + offset + items.length) % items.length;
            onChange(items[nextIndex].value);
            event.currentTarget.parentElement
              ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
              [nextIndex]?.focus();
          }}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
  className = "",
  eyebrow,
  titleClassName = "",
  children,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
  eyebrow?: string;
  titleClassName?: string;
  children?: ReactNode;
}) {
  return (
    <header className={`ui-page-header ${className}`.trim()}>
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h1 className={titleClassName}>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions}
      {children}
    </header>
  );
}

export type ToastKind = "success" | "error" | "warning" | "info";

export function Toast({
  children,
  kind = "info",
  onClose,
  role,
  ...props
}: HTMLAttributes<HTMLDivElement> & {
  kind?: ToastKind;
  onClose?: () => void;
}) {
  const Icon =
    kind === "success"
      ? CheckCircle2
      : kind === "error"
        ? CircleAlert
        : kind === "warning"
          ? TriangleAlert
          : Info;
  const liveRole = role ?? (kind === "error" ? "alert" : "status");
  return (
    <div
      {...props}
      className={`ui-toast ui-toast--${kind} ${props.className ?? ""}`.trim()}
      role={liveRole}
      aria-live={liveRole === "alert" ? "assertive" : "polite"}
      aria-atomic="true"
    >
      <Icon className="ui-toast__icon" size={20} aria-hidden="true" />
      <div className="ui-toast__message">{children}</div>
      {onClose && (
        <button
          type="button"
          className="ui-toast__close"
          onClick={onClose}
          aria-label="إغلاق الإشعار"
        >
          <X size={17} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export function Stat({
  title,
  value,
  icon: Icon,
  color,
  detail,
  hint,
  empty,
}: {
  title: string;
  value: string | number;
  icon: any;
  color: string;
  detail: string;
  hint?: string;
  empty?: {
    message: string;
    actionLabel: string;
    onAction: () => void;
  };
}) {
  return (
    <section className="stat-card">
      <div className="stat-top">
        <span>{title}</span>
        <span className={"stat-icon " + color}>
          <Icon size={21} />
        </span>
      </div>
      {empty ? (
        <div className="stat-empty">
          <Icon size={19} aria-hidden="true" />
          <p>{empty.message}</p>
          <button type="button" onClick={empty.onAction}>
            <Plus size={14} aria-hidden="true" />
            {empty.actionLabel}
          </button>
        </div>
      ) : (
        <>
          <div className="stat-value">
            {typeof value === "number" ? formatNumber(value) : value}
            <span>{hint}</span>
          </div>
          <div className="stat-detail">
            <span className={"mini-dot " + color} />
            {detail}
          </div>
        </>
      )}
    </section>
  );
}
export function Skeleton({ label = "جارٍ تحميل المحتوى" }: { label?: string }) {
  return (
    <div className="skeleton-page" role="status" aria-label={label}>
      <span className="visually-hidden">{label}</span>
      <div className="skeleton-heading" aria-hidden="true" />
      <div className="skeleton-stats" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </div>
      <div className="skeleton-panel" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
    </div>
  );
}
export function Empty({
  icon: Icon,
  title,
  text,
  action,
  label,
}: {
  icon: any;
  title: string;
  text: string;
  action?: () => void;
  label?: string;
}) {
  const setup = useContext(WorkspaceContext)?.setup;
  return (
    <div className="empty">
      <div className="empty-art">
        <span />
        <Icon size={30} strokeWidth={1.4} />
        <i />
      </div>
      <h3>{title}</h3>
      <p>{text}</p>
      {action && (
        <button
          className="secondary"
          disabled={setup}
          title={setup ? "اربط Supabase لتفعيل الإضافة" : undefined}
          onClick={action}
        >
          <Plus size={15} />
          {label}
        </button>
      )}
    </div>
  );
}
export function Toolbar({
  search,
  setSearch,
  placeholder,
  count,
}: {
  search: string;
  setSearch: (s: string) => void;
  placeholder: string;
  count: number;
}) {
  return (
    <div className="toolbar">
      <div className="search-box">
        <Search size={18} />
        <input
          aria-label={placeholder}
          placeholder={placeholder}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <span className="muted">{formatNumber(count)} سجل</span>
    </div>
  );
}

export { Empty as EmptyState, Stat as StatCard };
