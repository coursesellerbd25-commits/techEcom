
import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  ShoppingBag,
  Package,
  Wallet,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Truck,
  XCircle,
  RefreshCw,
  ArrowRight,
  Loader2,
  Menu,
} from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import AdminHeader from "@/components/admin/AdminHeader";
import AdminSidebar from "@/components/admin/AdminSidebar";
import AdminStats from "@/components/admin/AdminStats";

export const Route = createFileRoute("/admin/")({
  component: AdminDashboard,
});

type Order = {
  id: string;
  order_number: string;
  customer_name: string;
  total: number;
  status: string;
  payment_status: string;
  created_at: string;
};

type Product = {
  id: string;
  name_bn: string;
  stock_qty: number;
  low_stock_threshold: number;
};

type DashboardData = {
  totalOrders: number;
  totalRevenue: number;
  totalProducts: number;
  pendingOrders: number;
  processingOrders: number;
  shippedOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  recentOrders: Order[];
  lowStockProducts: Product[];
};

const EMPTY_DATA: DashboardData = {
  totalOrders: 0,
  totalRevenue: 0,
  totalProducts: 0,
  pendingOrders: 0,
  processingOrders: 0,
  shippedOrders: 0,
  deliveredOrders: 0,
  cancelledOrders: 0,
  recentOrders: [],
  lowStockProducts: [],
};

const ORDER_STATUS: Record<string, string> = {
  pending: "অপেক্ষমাণ",
  confirmed: "নিশ্চিত",
  processing: "প্রক্রিয়াধীন",
  shipped: "পাঠানো হয়েছে",
  delivered: "ডেলিভারি সম্পন্ন",
  cancelled: "বাতিল",
};

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700",
  confirmed: "bg-blue-100 text-blue-700",
  processing: "bg-indigo-100 text-indigo-700",
  shipped: "bg-cyan-100 text-cyan-700",
  delivered: "bg-green-100 text-green-700",
  cancelled: "bg-red-100 text-red-700",
};

function formatCurrency(value: number) {
  return new Intl.NumberFormat("bn-BD", {
    style: "currency",
    currency: "BDT",
    maximumFractionDigits: 0,
  }).format(value || 0);
}

function formatNumber(value: number) {
  return value.toLocaleString("bn-BD");
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("bn-BD", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function AdminDashboard() {
  const [data, setData] = useState<DashboardData>(EMPTY_DATA);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const [
        ordersResult,
        productsResult,
        recentOrdersResult,
        lowStockResult,
      ] = await Promise.all([
        supabase
          .from("orders")
          .select("total, status, payment_status"),

        supabase
          .from("products")
          .select("id", { count: "exact", head: true }),

        supabase
          .from("orders")
          .select(
            "id, order_number, customer_name, total, status, payment_status, created_at",
          )
          .order("created_at", { ascending: false })
          .limit(6),

        supabase
          .from("products")
          .select("id, name_bn, stock_qty, low_stock_threshold")
          .eq("is_active", true)
          .order("stock_qty", { ascending: true })
          .limit(100),
      ]);

      if (ordersResult.error) throw ordersResult.error;
      if (productsResult.error) throw productsResult.error;
      if (recentOrdersResult.error) throw recentOrdersResult.error;
      if (lowStockResult.error) throw lowStockResult.error;

      const orders = ordersResult.data ?? [];
      const products = lowStockResult.data ?? [];

      setData({
        totalOrders: orders.length,

        totalRevenue: orders
          .filter((order) => order.status === "delivered")
          .reduce((sum, order) => sum + Number(order.total), 0),

        totalProducts: productsResult.count ?? 0,

        pendingOrders: orders.filter(
          (order) => order.status === "pending",
        ).length,

        processingOrders: orders.filter((order) =>
          ["confirmed", "processing"].includes(order.status),
        ).length,

        shippedOrders: orders.filter(
          (order) => order.status === "shipped",
        ).length,

        deliveredOrders: orders.filter(
          (order) => order.status === "delivered",
        ).length,

        cancelledOrders: orders.filter(
          (order) => order.status === "cancelled",
        ).length,

        recentOrders: (recentOrdersResult.data ?? []) as Order[],

        lowStockProducts: products
          .filter(
            (product) =>
              product.stock_qty <= product.low_stock_threshold,
          )
          .slice(0, 6) as Product[],
      });
    } catch (err) {
      console.error("Dashboard loading failed:", err);
      setError(
        err instanceof Error
          ? err.message
          : "ড্যাশবোর্ড লোড করা যায়নি।",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const stats: {
    title: string;
    value: string;
    icon: LucideIcon;
    iconColor: string;
    iconBackground: string;
  }[] = [
    {
      title: "মোট অর্ডার",
      value: formatNumber(data.totalOrders),
      icon: ShoppingBag,
      iconColor: "text-blue-600",
      iconBackground: "bg-blue-50",
    },
    {
      title: "মোট বিক্রয়",
      value: formatCurrency(data.totalRevenue),
      icon: Wallet,
      iconColor: "text-green-600",
      iconBackground: "bg-green-50",
    },
    {
      title: "মোট পণ্য",
      value: formatNumber(data.totalProducts),
      icon: Package,
      iconColor: "text-purple-600",
      iconBackground: "bg-purple-50",
    },
    {
      title: "অপেক্ষমাণ অর্ডার",
      value: formatNumber(data.pendingOrders),
      icon: Clock,
      iconColor: "text-amber-600",
      iconBackground: "bg-amber-50",
    },
  ];

  const orderStatuses: {
    title: string;
    value: number;
    icon: LucideIcon;
    color: string;
  }[] = [
    {
      title: "অপেক্ষমাণ",
      value: data.pendingOrders,
      icon: Clock,
      color: "text-amber-600",
    },
    {
      title: "প্রক্রিয়াধীন",
      value: data.processingOrders,
      icon: RefreshCw,
      color: "text-blue-600",
    },
    {
      title: "পাঠানো হয়েছে",
      value: data.shippedOrders,
      icon: Truck,
      color: "text-cyan-600",
    },
    {
      title: "ডেলিভারি সম্পন্ন",
      value: data.deliveredOrders,
      icon: CheckCircle2,
      color: "text-green-600",
    },
    {
      title: "বাতিল",
      value: data.cancelledOrders,
      icon: XCircle,
      color: "text-red-600",
    },
  ];

  return (
    <div className="min-h-screen bg-background">
      <AdminSidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((value) => !value)}
        mobileOpen={mobileSidebarOpen}
        onMobileClose={() => setMobileSidebarOpen(false)}
      />

      <div
        className={`min-h-screen transition-all duration-300 ${
          sidebarCollapsed ? "lg:pl-[76px]" : "lg:pl-64"
        }`}
      >
        <div className="mx-auto w-full max-w-[1600px] space-y-7 p-4 pb-10 sm:p-6">
          {/* পেজের শিরোনাম */}
          <AdminHeader
            title="ড্যাশবোর্ড"
            description="আপনার স্টোরের সার্বিক অবস্থা ও কার্যক্রমের সংক্ষিপ্ত বিবরণ।"
            actions={
              <>
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(true)}
                  className="inline-flex items-center justify-center rounded-lg border border-gray-200 bg-white p-2.5 text-gray-700 transition hover:bg-gray-50 lg:hidden"
                  aria-label="মেনু খুলুন"
                >
                  <Menu size={18} />
                </button>

                <button
                  type="button"
                  onClick={() => void loadDashboard()}
                  disabled={loading}
                  className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
                >
                  <RefreshCw
                    size={16}
                    className={loading ? "animate-spin" : ""}
                  />
                  রিফ্রেশ করুন
                </button>
              </>
            }
          />

          {/* প্রধান পরিসংখ্যান */}
          <AdminStats stats={stats} loading={loading} />

          {loading ? (
            <div className="flex min-h-64 flex-col items-center justify-center rounded-xl border border-gray-200 bg-white">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="mt-3 text-sm text-gray-500">
                ড্যাশবোর্ডের তথ্য লোড হচ্ছে...
              </p>
            </div>
          ) : error ? (
            <div className="flex min-h-64 flex-col items-center justify-center rounded-xl border border-gray-200 bg-white p-6 text-center">
              <AlertTriangle className="h-10 w-10 text-red-500" />

              <h2 className="mt-4 text-lg font-semibold text-gray-900">
                ড্যাশবোর্ড লোড করা যায়নি
              </h2>

              <p className="mt-2 max-w-md break-words text-sm text-gray-500">
                {error}
              </p>

              <button
                type="button"
                onClick={() => void loadDashboard()}
                className="mt-5 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
              >
                আবার চেষ্টা করুন
              </button>
            </div>
          ) : (
            <>
              {/* অর্ডারের অবস্থা */}
              <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                <h2 className="text-lg font-semibold text-[#003135]">
                  অর্ডারের অবস্থা
                </h2>

                <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
                  {orderStatuses.map((item) => {
                    const Icon = item.icon;

                    return (
                      <div
                        key={item.title}
                        className="flex items-center gap-3"
                      >
                        <Icon className={`h-6 w-6 ${item.color}`} />

                        <div>
                          <p className="text-sm text-gray-500">
                            {item.title}
                          </p>
                          <p className="text-xl font-bold text-[#003135]">
                            {formatNumber(item.value)}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* সাম্প্রতিক অর্ডার */}
              <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                <div className="flex flex-col gap-3 border-b p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-lg font-semibold text-[#003135]">
                      সাম্প্রতিক অর্ডার
                    </h2>
                    <p className="mt-1 text-xs text-gray-500">
                      সর্বশেষ ৬টি অর্ডারের তালিকা
                    </p>
                  </div>

                  <Link
                    to="/admin/orders"
                    className="flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                  >
                    সব অর্ডার দেখুন
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>

                {data.recentOrders.length === 0 ? (
                  <p className="p-10 text-center text-sm text-gray-500">
                    এখনো কোনো অর্ডার পাওয়া যায়নি।
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[650px] text-left text-sm">
                      <thead className="bg-gray-50 text-gray-500">
                        <tr>
                          <th className="px-5 py-3 font-medium">
                            অর্ডার নম্বর
                          </th>
                          <th className="px-5 py-3 font-medium">
                            গ্রাহক
                          </th>
                          <th className="px-5 py-3 font-medium">
                            তারিখ
                          </th>
                          <th className="px-5 py-3 font-medium">
                            অর্ডারের পরিমাণ
                          </th>
                          <th className="px-5 py-3 font-medium">
                            অবস্থা
                          </th>
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-gray-100">
                        {data.recentOrders.map((order) => (
                          <tr
                            key={order.id}
                            className="transition hover:bg-gray-50"
                          >
                            <td className="px-5 py-4 font-medium text-[#003135]">
                              {order.order_number}
                            </td>

                            <td className="px-5 py-4">
                              {order.customer_name}
                            </td>

                            <td className="px-5 py-4 text-gray-500">
                              {formatDate(order.created_at)}
                            </td>

                            <td className="px-5 py-4 font-medium">
                              {formatCurrency(Number(order.total))}
                            </td>

                            <td className="px-5 py-4">
                              <span
                                className={`rounded-full px-3 py-1 text-xs font-medium ${
                                  STATUS_STYLE[order.status] ??
                                  "bg-gray-100 text-gray-600"
                                }`}
                              >
                                {ORDER_STATUS[order.status] ??
                                  order.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* কম স্টকের পণ্য */}
              <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                <div className="flex flex-col gap-3 border-b p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-amber-500" />
                    <h2 className="text-lg font-semibold text-[#003135]">
                      কম স্টকের পণ্য
                    </h2>
                  </div>

                  <Link
                    to="/admin/inventory"
                    className="flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                  >
                    ইনভেন্টরি দেখুন
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>

                {data.lowStockProducts.length === 0 ? (
                  <p className="p-8 text-center text-sm text-gray-500">
                    বর্তমানে কোনো কম স্টকের পণ্য নেই।
                  </p>
                ) : (
                  <div className="divide-y divide-gray-100">
                    {data.lowStockProducts.map((product) => (
                      <div
                        key={product.id}
                        className="flex items-center justify-between gap-4 px-5 py-4"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[#003135]">
                            {product.name_bn}
                          </p>

                          <p className="mt-1 text-xs text-gray-500">
                            ন্যূনতম স্টক সীমা:{" "}
                            {formatNumber(product.low_stock_threshold)}
                          </p>
                        </div>

                        <span className="shrink-0 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700">
                          {formatNumber(product.stock_qty)} টি অবশিষ্ট
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
