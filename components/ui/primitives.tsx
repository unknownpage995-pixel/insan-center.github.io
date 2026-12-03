"use client";
import { Plus,Search } from "lucide-react";
import { useContext } from "react";
import { WorkspaceContext } from "../workspace-context";
import { formatNumber } from "@/lib/format";
export function Stat({
  title,
  value,
  icon: Icon,
  color,
  detail,
  hint,
}: {
  title: string;
  value: string | number;
  icon: any;
  color: string;
  detail: string;
  hint?: string;
}) {
  return (
    <section className="stat-card">
      <div className="stat-top">
        <span>{title}</span>
        <span className={"stat-icon " + color}>
          <Icon size={21} />
        </span>
      </div>
      <div className="stat-value">
        {typeof value === "number" ? formatNumber(value) : value}
        <span>{hint}</span>
      </div>
      <div className="stat-detail">
        <span className={"mini-dot " + color} />
        {detail}
      </div>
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
      <span className="muted">{count} سجل</span>
    </div>
  );
}
