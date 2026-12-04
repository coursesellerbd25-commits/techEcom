
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRight, LayoutDashboard } from "lucide-react";

type AdminHeaderProps = {
  title: string;
  description?: string;
  breadcrumb?: string;
  actions?: ReactNode;
  children?: ReactNode;
};

export default function AdminHeader({
  title,
  description,
  breadcrumb,
  actions,
  children,
}: AdminHeaderProps) {
  return (
    <div className="mb-6 space-y-4">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-2 text-xs text-muted-foreground"
      >
        <Link
          to="/admin"
          className="inline-flex items-center gap-1.5 transition hover:text-primary"
        >
          <LayoutDashboard size={14} />
          Dashboard
        </Link>

        <ChevronRight size={13} />

        <span className="font-medium text-foreground">
          {breadcrumb || title}
        </span>
      </nav>

      {/* Heading and actions */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {title}
          </h1>

          {description && (
            <p className="mt-1.5 max-w-2xl text-sm leading-6 text-muted-foreground">
              {description}
            </p>
          )}
        </div>

        {actions && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {actions}
          </div>
        )}
      </div>

      {/* Optional additional content */}
      {children}
    </div>
  );
}
