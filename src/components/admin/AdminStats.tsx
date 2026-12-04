
import {
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  Package,
  ShoppingCart,
  Users,
  type LucideIcon,
} from "lucide-react";

type StatItem = {
  title: string;
  value: string | number;
  change?: number;
  description?: string;
  icon: LucideIcon;
  iconColor?: string;
  iconBackground?: string;
};

type AdminStatsProps = {
  stats: StatItem[];
  loading?: boolean;
};

const defaultIcons = {
  revenue: Banknote,
  orders: ShoppingCart,
  products: Package,
  customers: Users,
};

export default function AdminStats({
  stats,
  loading = false,
}: AdminStatsProps) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="animate-pulse rounded-2xl border border-border bg-card p-5"
          >
            <div className="flex items-center justify-between">
              <div className="h-4 w-28 rounded bg-muted" />
              <div className="h-10 w-10 rounded-xl bg-muted" />
            </div>
            <div className="mt-5 h-8 w-32 rounded bg-muted" />
            <div className="mt-4 h-3 w-24 rounded bg-muted" />
          </div>
        ))}
      </div>
    );
  }

  if (!stats.length) {
    return null;
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map((stat) => {
        const positive = (stat.change ?? 0) >= 0;

        return (
          <div
            key={stat.title}
            className="rounded-2xl border border-border bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-muted-foreground">
                  {stat.title}
                </p>

                <h3 className="mt-3 break-words text-2xl font-bold tracking-tight text-foreground">
                  {stat.value}
                </h3>
              </div>

              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                  stat.iconBackground ?? "bg-primary/10"
                }`}
              >
                <stat.icon
                  size={21}
                  className={stat.iconColor ?? "text-primary"}
                />
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {stat.change !== undefined && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold ${
                    positive
                      ? "bg-emerald-500/10 text-emerald-600"
                      : "bg-red-500/10 text-red-600"
                  }`}
                >
                  {positive ? (
                    <ArrowUpRight size={13} />
                  ) : (
                    <ArrowDownRight size={13} />
                  )}

                  {Math.abs(stat.change).toFixed(1)}%
                </span>
              )}

              <span className="text-xs text-muted-foreground">
                {stat.description ?? "Compared to previous period"}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
