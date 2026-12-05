
import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  RefreshCw,
  Package,
  ChevronDown,
  ChevronUp,
  Loader2,
  AlertTriangle,
  ShoppingBag,
  MapPin,
  Phone,
  Mail,
  Menu,
  Clock3,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

import AdminHeader from "@/components/admin/AdminHeader";
import AdminStats from "@/components/admin/AdminStats";
import AdminSidebar from "@/components/admin/AdminSidebar";

export const Route = createFileRoute("/admin/orders")({
  component: AdminOrders,
});

type OrderStatus =
  | "pending"
  | "confirmed"
  | "processing"
  | "shipped"
  | "delivered"
  | "cancelled";

type PaymentStatus =
  | "pending"
  | "awaiting_verification"
  | "paid"
  | "failed"
  | "refunded";

type Order = {
  id: string;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string | null;
  division: string;
  district: string;
  area: string | null;
  address: string;
  notes: string | null;
  subtotal: number;
  delivery_fee: number;
  discount_amount: number;
  total: number;
  coupon_code: string | null;
  delivery_zone: string;
  payment_method: string;
  payment_status: PaymentStatus;
  bkash_trx_id: string | null;
  status: OrderStatus;
  tracking_info: string | null;
  internal_notes: string | null;
  created_at: string;
  updated_at: string;
};

type OrderItem = {
  id: string;
  order_id: string;
  product_id: string | null;
  product_name: string;
  product_model: string | null;
  image_url: string | null;
  unit_price: number;
  quantity: number;
  line_total: number;
  variant_info: unknown;
};

const STATUS_OPTIONS: { value: OrderStatus; label: string }[] = [
  { value: "pending", label: "অপেক্ষমাণ" },
  { value: "confirmed", label: "নিশ্চিত" },
  { value: "processing", label: "প্রক্রিয়াধীন" },
  { value: "shipped", label: "পাঠানো হয়েছে" },
  { value: "delivered", label: "ডেলিভারি সম্পন্ন" },
  { value: "cancelled", label: "বাতিল" },
];

const PAYMENT_OPTIONS: { value: PaymentStatus; label: string }[] = [
  { value: "pending", label: "অপেক্ষমাণ" },
  { value: "awaiting_verification", label: "যাচাইয়ের অপেক্ষায়" },
  { value: "paid", label: "পরিশোধিত" },
  { value: "failed", label: "ব্যর্থ" },
  { value: "refunded", label: "ফেরত দেওয়া হয়েছে" },
];

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800",
  confirmed: "bg-blue-100 text-blue-800",
  processing: "bg-indigo-100 text-indigo-800",
  shipped: "bg-cyan-100 text-cyan-800",
  delivered: "bg-green-100 text-green-800",
  cancelled: "bg-red-100 text-red-800",
};

const PAYMENT_STYLE: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800",
  awaiting_verification: "bg-blue-100 text-blue-800",
  paid: "bg-green-100 text-green-800",
  failed: "bg-red-100 text-red-800",
  refunded: "bg-purple-100 text-purple-800",
};

function formatCurrency(value: number) {
  return new Intl.NumberFormat("bn-BD", {
    style: "currency",
    currency: "BDT",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("bn-BD").format(value);
}

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "তারিখ পাওয়া যায়নি";
  }

  return date.toLocaleString("bn-BD", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function AdminOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null);

  const [orderItems, setOrderItems] = useState<
    Record<string, OrderItem[]>
  >({});
  const [loadingItems, setLoadingItems] = useState<string | null>(null);
  const [updating, setUpdating] = useState<string | null>(null);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const { data, error: queryError } = await supabase
        .from("orders")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(1000);

      if (queryError) throw queryError;

      setOrders((data ?? []) as Order[]);
    } catch (err) {
      console.error("Orders loading failed:", err);

      setError(
        err instanceof Error
          ? err.message
          : "অর্ডারের তথ্য লোড করা যায়নি।"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const filteredOrders = useMemo(() => {
    const term = search.trim().toLowerCase();

    return orders.filter((order) => {
      const matchesSearch =
        !term ||
        order.order_number.toLowerCase().includes(term) ||
        order.customer_name.toLowerCase().includes(term) ||
        order.customer_phone.includes(term) ||
        (order.customer_email ?? "").toLowerCase().includes(term);

      const matchesStatus =
        statusFilter === "all" || order.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [orders, search, statusFilter]);

  const summary = useMemo(
    () => ({
      total: orders.length,
      pending: orders.filter((order) => order.status === "pending").length,
      delivered: orders.filter((order) => order.status === "delivered").length,
      cancelled: orders.filter((order) => order.status === "cancelled").length,
    }),
    [orders]
  );

  const statCards = [
    {
      title: "মোট অর্ডার",
      value: summary.total,
      icon: ShoppingBag,
      iconColor: "text-blue-600",
      iconBackground: "bg-blue-50",
    },
    {
      title: "অপেক্ষমাণ অর্ডার",
      value: summary.pending,
      icon: Clock3,
      iconColor: "text-amber-600",
      iconBackground: "bg-amber-50",
    },
    {
      title: "ডেলিভারি সম্পন্ন",
      value: summary.delivered,
      icon: CheckCircle2,
      iconColor: "text-green-600",
      iconBackground: "bg-green-50",
    },
    {
      title: "বাতিল অর্ডার",
      value: summary.cancelled,
      icon: XCircle,
      iconColor: "text-red-600",
      iconBackground: "bg-red-50",
    },
  ];

  async function toggleOrder(orderId: string) {
    if (expandedOrder === orderId) {
      setExpandedOrder(null);
      return;
    }

    setExpandedOrder(orderId);

    if (orderItems[orderId]) return;

    setLoadingItems(orderId);

    try {
      const { data, error } = await supabase
        .from("order_items")
        .select("*")
        .eq("order_id", orderId);

      if (error) throw error;

      setOrderItems((previous) => ({
        ...previous,
        [orderId]: (data ?? []) as OrderItem[],
      }));
    } catch (err) {
      console.error("Order items loading failed:", err);
      toast.error("অর্ডারের পণ্যের তথ্য লোড করা যায়নি।");
    } finally {
      setLoadingItems(null);
    }
  }

  async function updateOrder(
    orderId: string,
    field: "status" | "payment_status",
    value: OrderStatus | PaymentStatus
  ) {
    const previousOrder = orders.find((order) => order.id === orderId);

    if (!previousOrder || previousOrder[field] === value) return;

    setUpdating(orderId);

    try {
      const { data, error } = await supabase
        .from("orders")
        .update({
          [field]: value,
          updated_at: new Date().toISOString(),
        })
        .eq("id", orderId)
        .select("*")
        .single();

      if (error) throw error;

      setOrders((previous) =>
        previous.map((order) =>
          order.id === orderId ? (data as Order) : order
        )
      );

      toast.success(
        field === "status"
          ? "অর্ডারের অবস্থা আপডেট করা হয়েছে।"
          : "পেমেন্টের অবস্থা আপডেট করা হয়েছে।"
      );
    } catch (err) {
      console.error("Order update failed:", err);

      toast.error(
        err instanceof Error
          ? err.message
          : "অর্ডার আপডেট করা যায়নি।"
      );
    } finally {
      setUpdating(null);
    }
  }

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
        <div className="mx-auto w-full max-w-[1600px] space-y-6 p-4 pb-10 sm:p-6">
          <AdminHeader
            title="অর্ডার ব্যবস্থাপনা"
            description="গ্রাহকের অর্ডার, ডেলিভারি এবং পেমেন্ট পরিচালনা করুন।"
            actions={
              <>
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(true)}
                  aria-label="মেনু খুলুন"
                  className="rounded-lg border bg-background p-2.5 hover:bg-muted lg:hidden"
                >
                  <Menu className="h-5 w-5" />
                </button>

                <button
                  type="button"
                  onClick={() => void loadOrders()}
                  disabled={loading}
                  className="flex items-center gap-2 rounded-lg border bg-background px-3 py-2.5 text-sm font-medium transition hover:bg-muted disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                  />
                  <span className="hidden sm:inline">রিফ্রেশ করুন</span>
                </button>
              </>
            }
          />

          <AdminStats stats={statCards} loading={loading} />

          {/* অনুসন্ধান ও ফিল্টার */}
          <section className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="অর্ডার নম্বর, গ্রাহক বা ফোন নম্বর দিয়ে খুঁজুন..."
                className="w-full rounded-lg border bg-background py-2.5 pl-10 pr-4 text-sm outline-none transition focus:ring-2 focus:ring-primary/30"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border bg-background px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30"
            >
              <option value="all">সব অর্ডার</option>

              {STATUS_OPTIONS.map((status) => (
                <option key={status.value} value={status.value}>
                  {status.label}
                </option>
              ))}
            </select>
          </section>

          {/* অর্ডারের তালিকা */}
          <section className="overflow-hidden rounded-xl border bg-card shadow-sm">
            <div className="flex items-center justify-between border-b px-5 py-4">
              <div>
                <h2 className="font-semibold">সকল অর্ডার</h2>

                <p className="mt-1 text-xs text-muted-foreground">
                  {formatNumber(filteredOrders.length)} /{" "}
                  {formatNumber(orders.length)} টি অর্ডার দেখানো হচ্ছে
                </p>
              </div>
            </div>

            {loading ? (
              <div className="grid min-h-64 place-items-center">
                <div className="flex items-center gap-3 text-sm text-muted-foreground">
                  <Loader2 className="h-7 w-7 animate-spin text-primary" />
                  অর্ডারের তথ্য লোড হচ্ছে...
                </div>
              </div>
            ) : error ? (
              <div className="grid min-h-64 place-items-center p-6">
                <div className="max-w-md text-center">
                  <AlertTriangle className="mx-auto h-10 w-10 text-red-500" />

                  <h2 className="mt-3 font-semibold">
                    অর্ডারের তথ্য লোড করা যায়নি
                  </h2>

                  <p className="mt-2 break-words text-sm text-muted-foreground">
                    {error}
                  </p>

                  <button
                    type="button"
                    onClick={() => void loadOrders()}
                    className="mt-5 rounded-lg bg-primary px-5 py-2.5 text-sm text-primary-foreground"
                  >
                    আবার চেষ্টা করুন
                  </button>
                </div>
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="p-12 text-center">
                <ShoppingBag className="mx-auto h-10 w-10 text-muted-foreground/40" />

                <p className="mt-3 font-medium text-muted-foreground">
                  কোনো অর্ডার পাওয়া যায়নি
                </p>

                <p className="mt-1 text-sm text-muted-foreground">
                  অনুসন্ধানের শব্দ বা ফিল্টার পরিবর্তন করে দেখুন।
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[850px] text-left text-sm">
                  <thead className="bg-muted/50 text-muted-foreground">
                    <tr>
                      <th className="w-10 px-4 py-3" />
                      <th className="px-4 py-3 font-medium">অর্ডার নম্বর</th>
                      <th className="px-4 py-3 font-medium">গ্রাহক</th>
                      <th className="px-4 py-3 font-medium">তারিখ</th>
                      <th className="px-4 py-3 font-medium">মোট মূল্য</th>
                      <th className="px-4 py-3 font-medium">
                        পেমেন্টের অবস্থা
                      </th>
                      <th className="px-4 py-3 font-medium">
                        অর্ডারের অবস্থা
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y">
                    {filteredOrders.map((order) => (
                      <OrderTableRow
                        key={order.id}
                        order={order}
                        expanded={expandedOrder === order.id}
                        items={orderItems[order.id] ?? []}
                        loadingItems={loadingItems === order.id}
                        updating={updating === order.id}
                        onToggle={() => void toggleOrder(order.id)}
                        onUpdate={updateOrder}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function OrderTableRow({
  order,
  expanded,
  items,
  loadingItems,
  updating,
  onToggle,
  onUpdate,
}: {
  order: Order;
  expanded: boolean;
  items: OrderItem[];
  loadingItems: boolean;
  updating: boolean;
  onToggle: () => void;
  onUpdate: (
    id: string,
    field: "status" | "payment_status",
    value: OrderStatus | PaymentStatus
  ) => Promise<void>;
}) {
  return (
    <>
      <tr className="transition hover:bg-muted/30">
        <td className="px-4 py-4">
          <button
            type="button"
            onClick={onToggle}
            aria-label={
              expanded
                ? "অর্ডারের বিস্তারিত বন্ধ করুন"
                : "অর্ডারের বিস্তারিত দেখুন"
            }
            className="rounded p-1 transition hover:bg-muted"
          >
            {expanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>
        </td>

        <td className="px-4 py-4 font-semibold">
          {order.order_number}
        </td>

        <td className="px-4 py-4">
          <p className="font-medium">{order.customer_name}</p>

          <p className="mt-1 text-xs text-muted-foreground">
            {order.customer_phone}
          </p>
        </td>

        <td className="px-4 py-4 text-muted-foreground">
          {formatDate(order.created_at)}
        </td>

        <td className="px-4 py-4 font-semibold">
          {formatCurrency(Number(order.total))}
        </td>

        <td className="px-4 py-4">
          <select
            value={order.payment_status}
            disabled={updating}
            onChange={(e) =>
              void onUpdate(
                order.id,
                "payment_status",
                e.target.value as PaymentStatus
              )
            }
            className={`max-w-[175px] rounded-full border-0 px-3 py-1.5 text-xs font-medium outline-none disabled:opacity-50 ${
              PAYMENT_STYLE[order.payment_status] ?? "bg-muted"
            }`}
          >
            {PAYMENT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </td>

        <td className="px-4 py-4">
          <select
            value={order.status}
            disabled={updating}
            onChange={(e) =>
              void onUpdate(
                order.id,
                "status",
                e.target.value as OrderStatus
              )
            }
            className={`max-w-[140px] rounded-full border-0 px-3 py-1.5 text-xs font-medium outline-none disabled:opacity-50 ${
              STATUS_STYLE[order.status] ?? "bg-muted"
            }`}
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </td>
      </tr>

      {expanded && (
        <tr>
          <td colSpan={7} className="bg-muted/30 px-5 py-6">
            <div className="grid gap-6 lg:grid-cols-2">
              {/* গ্রাহক ও ডেলিভারির তথ্য */}
              <div className="rounded-lg border bg-card p-5">
                <h3 className="mb-4 flex items-center gap-2 font-semibold">
                  <ShoppingBag className="h-4 w-4" />
                  গ্রাহক ও ডেলিভারির তথ্য
                </h3>

                <div className="grid gap-3 text-sm">
                  <p>
                    <strong>নাম:</strong> {order.customer_name}
                  </p>

                  <p className="flex items-center gap-2">
                    <Phone className="h-4 w-4 text-muted-foreground" />
                    {order.customer_phone}
                  </p>

                  {order.customer_email && (
                    <p className="flex items-center gap-2">
                      <Mail className="h-4 w-4 text-muted-foreground" />
                      {order.customer_email}
                    </p>
                  )}

                  <div className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />

                    <p>
                      {order.address}
                      {order.area ? `, ${order.area}` : ""}
                      {`, ${order.district}, ${order.division}`}
                    </p>
                  </div>

                  {order.notes && (
                    <p>
                      <strong>গ্রাহকের মন্তব্য:</strong> {order.notes}
                    </p>
                  )}

                  <p>
                    <strong>ডেলিভারি জোন:</strong> {order.delivery_zone}
                  </p>

                  <p>
                    <strong>পেমেন্ট পদ্ধতি:</strong>{" "}
                    {order.payment_method.toUpperCase()}
                  </p>

                  {order.bkash_trx_id && (
                    <p>
                      <strong>লেনদেন আইডি:</strong> {order.bkash_trx_id}
                    </p>
                  )}

                  {order.tracking_info && (
                    <p>
                      <strong>পার্সেল ট্র্যাকিং:</strong>{" "}
                      {order.tracking_info}
                    </p>
                  )}

                  {order.internal_notes && (
                    <p>
                      <strong>অভ্যন্তরীণ নোট:</strong>{" "}
                      {order.internal_notes}
                    </p>
                  )}
                </div>
              </div>

              {/* অর্ডারকৃত পণ্য */}
              <div className="rounded-lg border bg-card p-5">
                <h3 className="mb-4 flex items-center gap-2 font-semibold">
                  <Package className="h-4 w-4" />
                  অর্ডারকৃত পণ্য
                </h3>

                {loadingItems ? (
                  <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    পণ্যের তথ্য লোড হচ্ছে...
                  </div>
                ) : items.length === 0 ? (
                  <p className="py-5 text-sm text-muted-foreground">
                    এই অর্ডারে কোনো পণ্যের তথ্য পাওয়া যায়নি।
                  </p>
                ) : (
                  <div className="space-y-4">
                    {items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-3 border-b pb-3 last:border-0"
                      >
                        {item.image_url ? (
                          <img
                            src={item.image_url}
                            alt={item.product_name}
                            className="h-14 w-14 rounded-lg border object-cover"
                          />
                        ) : (
                          <div className="grid h-14 w-14 place-items-center rounded-lg bg-muted">
                            <Package className="h-6 w-6 text-muted-foreground" />
                          </div>
                        )}

                        <div className="min-w-0 flex-1">
                          <p className="font-medium">
                            {item.product_name}
                          </p>

                          {item.product_model && (
                            <p className="text-xs text-muted-foreground">
                              {item.product_model}
                            </p>
                          )}

                          <p className="mt-1 text-xs text-muted-foreground">
                            {formatCurrency(Number(item.unit_price))} ×{" "}
                            {formatNumber(item.quantity)} টি
                          </p>
                        </div>

                        <p className="shrink-0 font-semibold">
                          {formatCurrency(Number(item.line_total))}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-4 space-y-2 border-t pt-4 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      পণ্যের মোট মূল্য
                    </span>
                    <span>
                      {formatCurrency(Number(order.subtotal))}
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      ডেলিভারি চার্জ
                    </span>
                    <span>
                      {formatCurrency(Number(order.delivery_fee))}
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-muted-foreground">ছাড়</span>
                    <span>
                      -{formatCurrency(Number(order.discount_amount))}
                    </span>
                  </div>

                  {order.coupon_code && (
                    <p className="text-xs text-muted-foreground">
                      কুপন কোড: {order.coupon_code}
                    </p>
                  )}

                  <div className="flex justify-between border-t pt-3 text-base font-bold">
                    <span>সর্বমোট</span>
                    <span className="text-primary">
                      {formatCurrency(Number(order.total))}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <p className="mt-4 break-all text-xs text-muted-foreground">
              অর্ডার আইডি: {order.id}
              {" · "}
              সর্বশেষ আপডেট: {formatDate(order.updated_at)}
            </p>
          </td>
        </tr>
      )}
    </>
  );
}
