
import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Tags,
  Warehouse,
  TicketPercent,
  Megaphone,
  Users,
  Settings,
  Store,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";

type AdminSidebarProps = {
  collapsed?: boolean;
  onToggle?: () => void;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
};

const navigation = [
  {
    label: "Overview",
    to: "/admin",
    icon: LayoutDashboard,
    exact: true,
  },
  {
    label: "Orders",
    to: "/admin/orders",
    icon: ShoppingCart,
  },
  {
    label: "Products",
    to: "/admin/products",
    icon: Package,
  },
  {
    label: "Categories",
    to: "/admin/categories",
    icon: Tags,
  },
  {
    label: "Inventory",
    to: "/admin/inventory",
    icon: Warehouse,
  },
  {
    label: "Coupons",
    to: "/admin/coupons",
    icon: TicketPercent,
  },
  {
    label: "Promotions",
    to: "/admin/promotions",
    icon: Megaphone,
  },
  {
    label: "Customers",
    to: "/admin/customers",
    icon: Users,
  },
  {
    label: "Settings",
    to: "/admin/settings",
    icon: Settings,
  },
];

export default function AdminSidebar({
  collapsed = false,
  onToggle,
  mobileOpen = false,
  onMobileClose,
}: AdminSidebarProps) {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });

  const isActive = (to: string, exact?: boolean) => {
    if (exact) {
      return pathname === to;
    }

    return pathname === to || pathname.startsWith(`${to}/`);
  };

  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close sidebar"
          onClick={onMobileClose}
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
        />
      )}

      <aside
        className={`
          fixed inset-y-0 left-0 z-50 flex h-screen flex-col
          border-r border-border bg-card
          transition-all duration-300
          lg:sticky lg:top-0 lg:z-30
          ${collapsed ? "lg:w-[76px]" : "lg:w-64"}
          ${mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
          w-64
        `}
      >
        {/* Brand */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-4">
          <Link
            to="/admin"
            onClick={onMobileClose}
            className="flex min-w-0 items-center gap-3"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Store size={19} />
            </div>

            <div className={collapsed ? "lg:hidden" : ""}>
              <p className="truncate text-sm font-bold text-foreground">
                Gadget Grove
              </p>
              <p className="text-[11px] text-muted-foreground">
                Admin Panel
              </p>
            </div>
          </Link>

          <button
            type="button"
            onClick={onMobileClose}
            aria-label="Close sidebar"
            className="rounded-lg p-2 text-muted-foreground hover:bg-muted lg:hidden"
          >
            <X size={18} />
          </button>

          {onToggle && (
            <button
              type="button"
              onClick={onToggle}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="hidden rounded-lg p-2 text-muted-foreground transition hover:bg-muted lg:block"
            >
              {collapsed ? (
                <ChevronRight size={17} />
              ) : (
                <ChevronLeft size={17} />
              )}
            </button>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
          <p
            className={`mb-3 px-3 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground ${
              collapsed ? "lg:hidden" : ""
            }`}
          >
            Management
          </p>

          {navigation.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.to, item.exact);

            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={onMobileClose}
                title={collapsed ? item.label : undefined}
                className={`
                  group flex items-center gap-3 rounded-xl px-3 py-2.5
                  text-sm font-medium transition-colors
                  ${
                    active
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }
                  ${collapsed ? "lg:justify-center lg:px-2" : ""}
                `}
              >
                <Icon
                  size={19}
                  className="shrink-0"
                  strokeWidth={active ? 2.3 : 1.8}
                />

                <span className={collapsed ? "lg:hidden" : ""}>
                  {item.label}
                </span>
              </Link>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="shrink-0 border-t border-border p-4">
          <div
            className={`flex items-center gap-3 rounded-xl bg-muted/60 p-3 ${
              collapsed ? "lg:justify-center lg:p-2" : ""
            }`}
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Store size={17} />
            </div>

            <div className={`min-w-0 ${collapsed ? "lg:hidden" : ""}`}>
              <p className="truncate text-xs font-semibold text-foreground">
                Dhaka Gadget Grove
              </p>
              <p className="text-[11px] text-muted-foreground">
                Store management
              </p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
