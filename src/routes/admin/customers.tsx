
import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  Users,
  ShoppingBag,
  Wallet,
  RefreshCw,
  Eye,
  X,
  Phone,
  Mail,
  MapPin,
  CalendarDays,
  UserRound,
  Menu,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

import AdminHeader from "@/components/admin/AdminHeader";
import AdminSidebar from "@/components/admin/AdminSidebar";
import AdminStats from "@/components/admin/AdminStats";

export const Route = createFileRoute("/admin/customers")({
  component: CustomersPage,
});

type Profile = {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  created_at: string;
};

type CustomerOrder = {
  id: string;
  user_id: string | null;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string | null;
  total: number;
  status: string;
  payment_status: string;
  created_at: string;
  division: string;
  district: string;
  area: string | null;
  address: string;
};

type Customer = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  joinedAt: string;
  orders: CustomerOrder[];
  totalSpent: number;
  isRegistered: boolean;
};

const money = (amount: number) =>
  new Intl.NumberFormat("bn-BD", {
    style: "currency",
    currency: "BDT",
    maximumFractionDigits: 0,
  }).format(amount || 0);

const number = (value: number) => value.toLocaleString("bn-BD");

const date = (value: string) =>
  new Date(value).toLocaleDateString("bn-BD", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

const orderStatusLabels: Record<string, string> = {
  pending: "অপেক্ষমাণ",
  confirmed: "নিশ্চিত",
  processing: "প্রক্রিয়াধীন",
  shipped: "পাঠানো হয়েছে",
  delivered: "ডেলিভারি সম্পন্ন",
  cancelled: "বাতিল",
};

const paymentStatusLabels: Record<string, string> = {
  pending: "অপেক্ষমাণ",
  paid: "পরিশোধিত",
  failed: "ব্যর্থ",
  refunded: "ফেরত দেওয়া হয়েছে",
  awaiting_verification: "যাচাইয়ের অপেক্ষায়",
};

const statusStyle = (status: string) => {
  const styles: Record<string, string> = {
    delivered: "bg-green-100 text-green-700",
    confirmed: "bg-blue-100 text-blue-700",
    processing: "bg-indigo-100 text-indigo-700",
    shipped: "bg-purple-100 text-purple-700",
    pending: "bg-amber-100 text-amber-700",
    cancelled: "bg-red-100 text-red-700",
    paid: "bg-green-100 text-green-700",
    failed: "bg-red-100 text-red-700",
    refunded: "bg-gray-100 text-gray-700",
    awaiting_verification: "bg-amber-100 text-amber-700",
  };

  return styles[status] || "bg-gray-100 text-gray-600";
};

function buildCustomers(
  profiles: Profile[],
  orders: CustomerOrder[]
): Customer[] {
  const customers = new Map<string, Customer>();

  profiles.forEach((profile) => {
    customers.set(`user:${profile.id}`, {
      id: profile.id,
      name: profile.full_name || "নাম দেওয়া হয়নি",
      email: profile.email,
      phone: profile.phone,
      joinedAt: profile.created_at,
      orders: [],
      totalSpent: 0,
      isRegistered: true,
    });
  });

  orders.forEach((order) => {
    const phone = order.customer_phone?.replace(/\D/g, "") || "";
    const email = order.customer_email?.trim().toLowerCase() || "";

    const key = order.user_id
      ? `user:${order.user_id}`
      : email
        ? `email:${email}`
        : phone
          ? `phone:${phone}`
          : `guest:${order.id}`;

    let customer = customers.get(key);

    if (!customer) {
      customer = {
        id: key,
        name: order.customer_name || "অতিথি গ্রাহক",
        email: order.customer_email,
        phone: order.customer_phone,
        joinedAt: order.created_at,
        orders: [],
        totalSpent: 0,
        isRegistered: false,
      };

      customers.set(key, customer);
    }

    customer.orders.push(order);

    // বাতিল হওয়া অর্ডার মোট খরচের হিসাবে অন্তর্ভুক্ত হবে না।
    if (order.status !== "cancelled") {
      customer.totalSpent += Number(order.total) || 0;
    }

    if (!customer.email && order.customer_email) {
      customer.email = order.customer_email;
    }

    if (!customer.phone && order.customer_phone) {
      customer.phone = order.customer_phone;
    }

    if (
      order.created_at &&
      new Date(order.created_at) < new Date(customer.joinedAt)
    ) {
      customer.joinedAt = order.created_at;
    }
  });

  return Array.from(customers.values())
    .map((customer) => ({
      ...customer,
      orders: [...customer.orders].sort(
        (a, b) =>
          new Date(b.created_at).getTime() -
          new Date(a.created_at).getTime()
      ),
    }))
    .sort(
      (a, b) =>
        new Date(b.joinedAt).getTime() -
        new Date(a.joinedAt).getTime()
    );
}

function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [selectedCustomer, setSelectedCustomer] =
    useState<Customer | null>(null);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [profilesResult, ordersResult] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, full_name, email, phone, created_at")
          .order("created_at", { ascending: false }),

        supabase
          .from("orders")
          .select(
            "id, user_id, order_number, customer_name, customer_phone, customer_email, total, status, payment_status, created_at, division, district, area, address"
          )
          .order("created_at", { ascending: false }),
      ]);

      if (profilesResult.error) throw profilesResult.error;
      if (ordersResult.error) throw ordersResult.error;

      setCustomers(
        buildCustomers(
          (profilesResult.data || []) as Profile[],
          (ordersResult.data || []) as CustomerOrder[]
        )
      );
    } catch (err) {
      console.error("Failed to load customers:", err);

      setError(
        err instanceof Error
          ? err.message
          : "গ্রাহকদের তথ্য লোড করা যায়নি।"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  const filteredCustomers = useMemo(() => {
    const query = search.trim().toLowerCase();

    return customers.filter((customer) => {
      const matchesSearch =
        !query ||
        customer.name.toLowerCase().includes(query) ||
        customer.email?.toLowerCase().includes(query) ||
        customer.phone?.toLowerCase().includes(query) ||
        customer.orders.some((order) =>
          order.order_number.toLowerCase().includes(query)
        );

      const matchesFilter =
        filter === "all" ||
        (filter === "registered" && customer.isRegistered) ||
        (filter === "guest" && !customer.isRegistered) ||
        (filter === "buyers" && customer.orders.length > 0);

      return matchesSearch && matchesFilter;
    });
  }, [customers, search, filter]);

  const stats = useMemo(
    () => ({
      total: customers.length,
      registered: customers.filter((c) => c.isRegistered).length,
      buyers: customers.filter((c) => c.orders.length > 0).length,
      revenue: customers.reduce((sum, c) => sum + c.totalSpent, 0),
    }),
    [customers]
  );

  const statItems = [
    {
      title: "মোট গ্রাহক",
      value: number(stats.total),
      icon: Users,
      iconColor: "text-blue-600",
      iconBackground: "bg-blue-50",
      description: "নিবন্ধিত ও অতিথি গ্রাহক",
    },
    {
      title: "নিবন্ধিত গ্রাহক",
      value: number(stats.registered),
      icon: UserRound,
      iconColor: "text-indigo-600",
      iconBackground: "bg-indigo-50",
      description: "অ্যাকাউন্টধারী গ্রাহক",
    },
    {
      title: "অর্ডার করেছেন",
      value: number(stats.buyers),
      icon: ShoppingBag,
      iconColor: "text-green-600",
      iconBackground: "bg-green-50",
      description: "কমপক্ষে একটি অর্ডার রয়েছে",
    },
    {
      title: "গ্রাহকদের মোট খরচ",
      value: money(stats.revenue),
      icon: Wallet,
      iconColor: "text-amber-600",
      iconBackground: "bg-amber-50",
      description: "বাতিল অর্ডার বাদে",
    },
  ];

  return (
    <div className="min-h-screen bg-gray-50 lg:flex">
      <AdminSidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileSidebarOpen}
        onMobileClose={() => setMobileSidebarOpen(false)}
      />

      <main className="min-w-0 flex-1">
        <div className="space-y-6 p-4 pb-10 sm:p-6 lg:p-8">
          <AdminHeader
            title="গ্রাহক ব্যবস্থাপনা"
            description="নিবন্ধিত গ্রাহক এবং অতিথি ক্রেতাদের তথ্য ও অর্ডার পরিচালনা করুন।"
            actions={
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setMobileSidebarOpen(true)}
                  className="inline-flex items-center justify-center rounded-xl border border-gray-200 bg-white p-2.5 text-gray-600 hover:bg-gray-50 lg:hidden"
                  aria-label="মেনু খুলুন"
                >
                  <Menu size={18} />
                </button>

                <button
                  onClick={fetchCustomers}
                  disabled={loading}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  <RefreshCw
                    size={16}
                    className={loading ? "animate-spin" : ""}
                  />
                  আবার লোড করুন
                </button>
              </div>
            }
          />

          <AdminStats stats={statItems} loading={loading} />

          <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
            <div className="flex flex-col gap-3 border-b border-gray-100 p-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative w-full lg:max-w-sm">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />

                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="নাম, ইমেইল, ফোন বা অর্ডার নম্বর দিয়ে খুঁজুন..."
                  className="w-full rounded-xl border border-gray-200 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-gray-400"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                {[
                  ["all", "সব গ্রাহক"],
                  ["registered", "নিবন্ধিত"],
                  ["guest", "অতিথি ক্রেতা"],
                  ["buyers", "অর্ডার করেছেন"],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    onClick={() => setFilter(value)}
                    className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                      filter === value
                        ? "bg-gray-900 text-white"
                        : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div className="m-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                <p className="font-semibold">
                  গ্রাহকদের তথ্য লোড করা যায়নি
                </p>
                <p className="mt-1">{error}</p>

                <button
                  onClick={fetchCustomers}
                  className="mt-3 font-semibold underline"
                >
                  আবার চেষ্টা করুন
                </button>
              </div>
            )}

            {loading ? (
              <div className="flex justify-center py-16">
                <RefreshCw
                  className="animate-spin text-gray-400"
                  size={24}
                />
              </div>
            ) : !error && filteredCustomers.length === 0 ? (
              <div className="px-4 py-16 text-center">
                <Users
                  className="mx-auto mb-3 text-gray-300"
                  size={36}
                />

                <p className="font-medium text-gray-700">
                  কোনো গ্রাহক পাওয়া যায়নি
                </p>

                <p className="mt-1 text-sm text-gray-400">
                  সার্চের শব্দ অথবা ফিল্টার পরিবর্তন করে দেখুন।
                </p>
              </div>
            ) : !error ? (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[850px] text-left">
                    <thead className="bg-gray-50 text-xs tracking-wide text-gray-500">
                      <tr>
                        <th className="px-5 py-4 font-semibold">গ্রাহক</th>
                        <th className="px-5 py-4 font-semibold">যোগাযোগ</th>
                        <th className="px-5 py-4 font-semibold">ধরন</th>
                        <th className="px-5 py-4 font-semibold">অর্ডার</th>
                        <th className="px-5 py-4 font-semibold">মোট খরচ</th>
                        <th className="px-5 py-4 font-semibold">
                          যোগদানের তারিখ
                        </th>
                        <th className="px-5 py-4 text-right font-semibold">
                          কার্যক্রম
                        </th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-gray-100">
                      {filteredCustomers.map((customer) => (
                        <tr
                          key={customer.id}
                          className="transition hover:bg-gray-50"
                        >
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gray-100 font-semibold text-gray-600">
                                {customer.name.charAt(0).toUpperCase()}
                              </div>

                              <div>
                                <p className="font-semibold text-gray-900">
                                  {customer.name}
                                </p>

                                <p className="text-xs text-gray-400">
                                  {customer.isRegistered
                                    ? "অ্যাকাউন্টধারী গ্রাহক"
                                    : "অতিথি ক্রেতা"}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="px-5 py-4">
                            <p className="text-sm text-gray-700">
                              {customer.phone || "—"}
                            </p>

                            <p className="mt-1 text-xs text-gray-400">
                              {customer.email || "ইমেইল দেওয়া হয়নি"}
                            </p>
                          </td>

                          <td className="px-5 py-4">
                            <span
                              className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                                customer.isRegistered
                                  ? "bg-blue-50 text-blue-700"
                                  : "bg-gray-100 text-gray-600"
                              }`}
                            >
                              {customer.isRegistered
                                ? "নিবন্ধিত"
                                : "অতিথি"}
                            </span>
                          </td>

                          <td className="px-5 py-4 text-sm font-medium text-gray-700">
                            {number(customer.orders.length)}
                          </td>

                          <td className="px-5 py-4 text-sm font-semibold text-gray-900">
                            {money(customer.totalSpent)}
                          </td>

                          <td className="px-5 py-4 text-sm text-gray-500">
                            {date(customer.joinedAt)}
                          </td>

                          <td className="px-5 py-4 text-right">
                            <button
                              onClick={() => setSelectedCustomer(customer)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-100"
                            >
                              <Eye size={14} />
                              বিস্তারিত
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="border-t border-gray-100 px-5 py-4 text-sm text-gray-500">
                  মোট {number(customers.length)} জন গ্রাহকের মধ্যে{" "}
                  {number(filteredCustomers.length)} জন দেখানো হচ্ছে
                </div>
              </>
            ) : null}
          </div>
        </div>
      </main>

      {selectedCustomer && (
        <CustomerDrawer
          customer={selectedCustomer}
          onClose={() => setSelectedCustomer(null)}
        />
      )}
    </div>
  );
}

function CustomerDrawer({
  customer,
  onClose,
}: {
  customer: Customer;
  onClose: () => void;
}) {
  const latestOrder = customer.orders[0];

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40">
      <button
        aria-label="গ্রাহকের বিস্তারিত বন্ধ করুন"
        onClick={onClose}
        className="absolute inset-0 cursor-default"
      />

      <aside className="relative z-10 flex h-full w-full max-w-xl flex-col overflow-hidden bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-gray-100 px-6 py-5">
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              গ্রাহকের বিস্তারিত
            </h2>

            <p className="text-sm text-gray-500">
              গ্রাহকের প্রোফাইল ও অর্ডারের তথ্য
            </p>
          </div>

          <button
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gray-100 text-2xl font-bold text-gray-600">
              {customer.name.charAt(0).toUpperCase()}
            </div>

            <div>
              <h3 className="text-xl font-bold text-gray-900">
                {customer.name}
              </h3>

              <span
                className={`mt-1 inline-block rounded-full px-2.5 py-1 text-xs font-medium ${
                  customer.isRegistered
                    ? "bg-blue-50 text-blue-700"
                    : "bg-gray-100 text-gray-600"
                }`}
              >
                {customer.isRegistered
                  ? "নিবন্ধিত গ্রাহক"
                  : "অতিথি গ্রাহক"}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-gray-50 p-4">
              <p className="text-xs text-gray-500">মোট অর্ডার</p>
              <p className="mt-1 text-xl font-bold text-gray-900">
                {number(customer.orders.length)}
              </p>
            </div>

            <div className="rounded-xl bg-gray-50 p-4">
              <p className="text-xs text-gray-500">মোট খরচ</p>
              <p className="mt-1 text-xl font-bold text-gray-900">
                {money(customer.totalSpent)}
              </p>
            </div>
          </div>

          <section>
            <h4 className="mb-3 font-semibold text-gray-900">
              যোগাযোগের তথ্য
            </h4>

            <div className="space-y-3 rounded-xl border border-gray-100 p-4">
              <InfoRow
                icon={<Phone size={16} />}
                label="ফোন নম্বর"
                value={customer.phone || "দেওয়া হয়নি"}
              />

              <InfoRow
                icon={<Mail size={16} />}
                label="ইমেইল"
                value={customer.email || "দেওয়া হয়নি"}
              />

              <InfoRow
                icon={<CalendarDays size={16} />}
                label="যোগদানের তারিখ"
                value={date(customer.joinedAt)}
              />
            </div>
          </section>

          {latestOrder && (
            <section>
              <h4 className="mb-3 font-semibold text-gray-900">
                সর্বশেষ ডেলিভারির ঠিকানা
              </h4>

              <div className="flex gap-3 rounded-xl border border-gray-100 p-4">
                <MapPin
                  size={17}
                  className="mt-0.5 shrink-0 text-gray-400"
                />

                <div className="text-sm text-gray-600">
                  <p>{latestOrder.address}</p>

                  <p className="mt-1 text-xs text-gray-400">
                    {[
                      latestOrder.area,
                      latestOrder.district,
                      latestOrder.division,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                </div>
              </div>
            </section>
          )}

          <section>
            <div className="mb-3 flex items-center justify-between">
              <h4 className="font-semibold text-gray-900">
                অর্ডারের ইতিহাস
              </h4>

              <span className="text-xs text-gray-400">
                {number(customer.orders.length)}টি অর্ডার
              </span>
            </div>

            {customer.orders.length === 0 ? (
              <div className="rounded-xl border border-dashed border-gray-200 py-8 text-center">
                <ShoppingBag
                  className="mx-auto mb-2 text-gray-300"
                  size={28}
                />

                <p className="text-sm text-gray-500">
                  এখনো কোনো অর্ডার নেই
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {customer.orders.map((order) => (
                  <div
                    key={order.id}
                    className="rounded-xl border border-gray-100 p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-gray-900">
                          অর্ডার #{order.order_number}
                        </p>

                        <p className="mt-1 text-xs text-gray-400">
                          {date(order.created_at)}
                        </p>
                      </div>

                      <p className="font-bold text-gray-900">
                        {money(order.total)}
                      </p>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusStyle(
                          order.status
                        )}`}
                      >
                        {orderStatusLabels[order.status] || order.status}
                      </span>

                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusStyle(
                          order.payment_status
                        )}`}
                      >
                        পেমেন্ট:{" "}
                        {paymentStatusLabels[order.payment_status] ||
                          order.payment_status.replaceAll("_", " ")}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="border-t border-gray-100 p-4">
          <button
            onClick={onClose}
            className="w-full rounded-xl bg-gray-900 px-4 py-3 text-sm font-semibold text-white hover:bg-gray-800"
          >
            বন্ধ করুন
          </button>
        </div>
      </aside>
    </div>
  );
}

function InfoRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 text-gray-400">{icon}</span>

      <div className="min-w-0">
        <p className="text-xs text-gray-400">{label}</p>

        <p className="break-words text-sm font-medium text-gray-700">
          {value}
        </p>
      </div>
    </div>
  );
}
