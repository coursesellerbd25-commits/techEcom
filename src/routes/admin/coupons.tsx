
import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  BadgePercent,
  CalendarClock,
  CheckCircle2,
  Clock3,
  Copy,
  Edit2,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Tag,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/admin/coupons")({
  component: CouponsPage,
});

type Coupon = {
  id: string;
  code: string;
  discount_type: "percent" | "fixed" | string;
  discount_value: number;
  min_order_amount: number;
  max_uses: number | null;
  used_count: number;
  per_user_limit: number | null;
  starts_at: string | null;
  expires_at: string | null;
  is_active: boolean;
  created_at: string;
};

type CouponForm = {
  code: string;
  discount_type: "percent" | "fixed";
  discount_value: string;
  min_order_amount: string;
  max_uses: string;
  per_user_limit: string;
  starts_at: string;
  expires_at: string;
  is_active: boolean;
};

type CouponStatus =
  | "Active"
  | "Scheduled"
  | "Expired"
  | "Usage limit reached"
  | "Inactive";

const emptyForm: CouponForm = {
  code: "",
  discount_type: "percent",
  discount_value: "",
  min_order_amount: "0",
  max_uses: "",
  per_user_limit: "",
  starts_at: "",
  expires_at: "",
  is_active: true,
};

const money = (amount: number) =>
  new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: "BDT",
    maximumFractionDigits: 0,
  }).format(amount);

const formatDate = (value: string | null) => {
  if (!value) return "Not set";

  return new Date(value).toLocaleString("en-BD", {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

// Convert a database timestamp to a local datetime-local input value.
const toLocalInput = (value: string | null) => {
  if (!value) return "";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const localDate = new Date(
    date.getTime() - date.getTimezoneOffset() * 60_000,
  );

  return localDate.toISOString().slice(0, 16);
};

const getCouponStatus = (coupon: Coupon): CouponStatus => {
  const now = Date.now();

  if (!coupon.is_active) return "Inactive";

  if (
    coupon.starts_at &&
    new Date(coupon.starts_at).getTime() > now
  ) {
    return "Scheduled";
  }

  if (
    coupon.expires_at &&
    new Date(coupon.expires_at).getTime() < now
  ) {
    return "Expired";
  }

  if (
    coupon.max_uses !== null &&
    coupon.used_count >= coupon.max_uses
  ) {
    return "Usage limit reached";
  }

  return "Active";
};

const statusStyles: Record<CouponStatus, string> = {
  Active: "bg-emerald-50 text-emerald-700",
  Scheduled: "bg-blue-50 text-blue-700",
  Expired: "bg-gray-100 text-gray-600",
  "Usage limit reached": "bg-amber-50 text-amber-700",
  Inactive: "bg-red-50 text-red-700",
};

function CouponsPage() {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);
  const [form, setForm] = useState<CouponForm>(emptyForm);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadCoupons = useCallback(async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const { data, error } = await supabase
        .from("coupons")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;

      setCoupons((data ?? []) as Coupon[]);
    } catch (error) {
      console.error("Coupons loading error:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not load coupons",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadCoupons();
  }, [loadCoupons]);

  const stats = useMemo(() => {
    const active = coupons.filter(
      (coupon) => getCouponStatus(coupon) === "Active",
    ).length;

    const scheduled = coupons.filter(
      (coupon) => getCouponStatus(coupon) === "Scheduled",
    ).length;

    const expired = coupons.filter(
      (coupon) =>
        getCouponStatus(coupon) === "Expired" ||
        getCouponStatus(coupon) === "Usage limit reached",
    ).length;

    const totalUses = coupons.reduce(
      (sum, coupon) => sum + coupon.used_count,
      0,
    );

    return {
      total: coupons.length,
      active,
      scheduled,
      expired,
      totalUses,
    };
  }, [coupons]);

  const filteredCoupons = useMemo(() => {
    const term = search.trim().toLowerCase();

    return coupons.filter((coupon) => {
      const matchesSearch =
        !term || coupon.code.toLowerCase().includes(term);

      const status = getCouponStatus(coupon);

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && status === "Active") ||
        (statusFilter === "scheduled" && status === "Scheduled") ||
        (statusFilter === "expired" &&
          (status === "Expired" ||
            status === "Usage limit reached")) ||
        (statusFilter === "inactive" && status === "Inactive");

      return matchesSearch && matchesStatus;
    });
  }, [coupons, search, statusFilter]);

  const updateForm = <K extends keyof CouponForm>(
    key: K,
    value: CouponForm[K],
  ) => {
    setForm((current) => ({
      ...current,
      [key]: value,
    }));
  };

  const openCreateModal = () => {
    setEditingCoupon(null);
    setForm({ ...emptyForm });
    setModalOpen(true);
  };

  const openEditModal = (coupon: Coupon) => {
    setEditingCoupon(coupon);

    setForm({
      code: coupon.code,
      discount_type:
        coupon.discount_type === "fixed" ? "fixed" : "percent",
      discount_value: String(coupon.discount_value),
      min_order_amount: String(coupon.min_order_amount),
      max_uses:
        coupon.max_uses === null ? "" : String(coupon.max_uses),
      per_user_limit:
        coupon.per_user_limit === null
          ? ""
          : String(coupon.per_user_limit),
      starts_at: toLocalInput(coupon.starts_at),
      expires_at: toLocalInput(coupon.expires_at),
      is_active: coupon.is_active,
    });

    setModalOpen(true);
  };

  const closeModal = () => {
    if (saving) return;

    setModalOpen(false);
    setEditingCoupon(null);
    setForm({ ...emptyForm });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const code = form.code.trim().toUpperCase();
    const discountValue = Number(form.discount_value);
    const minimumOrder = Number(form.min_order_amount);
    const maxUses =
      form.max_uses.trim() === "" ? null : Number(form.max_uses);
    const perUserLimit =
      form.per_user_limit.trim() === ""
        ? null
        : Number(form.per_user_limit);

    if (!/^[A-Z0-9_-]{2,40}$/.test(code)) {
      toast.error(
        "Coupon code must contain 2–40 letters, numbers, hyphens or underscores.",
      );
      return;
    }

    if (!Number.isFinite(discountValue) || discountValue <= 0) {
      toast.error("Enter a valid discount value greater than zero.");
      return;
    }

    if (form.discount_type === "percent" && discountValue > 100) {
      toast.error("Percentage discount cannot exceed 100%.");
      return;
    }

    if (!Number.isFinite(minimumOrder) || minimumOrder < 0) {
      toast.error("Minimum order amount cannot be negative.");
      return;
    }

    if (
      maxUses !== null &&
      (!Number.isInteger(maxUses) || maxUses < 1)
    ) {
      toast.error("Maximum uses must be a positive whole number.");
      return;
    }

    if (
      perUserLimit !== null &&
      (!Number.isInteger(perUserLimit) || perUserLimit < 1)
    ) {
      toast.error("Per-user limit must be a positive whole number.");
      return;
    }

    if (
      editingCoupon &&
      maxUses !== null &&
      maxUses < editingCoupon.used_count
    ) {
      toast.error(
        `Maximum uses cannot be lower than the ${editingCoupon.used_count} uses already recorded.`,
      );
      return;
    }

    const startsAt = form.starts_at
      ? new Date(form.starts_at)
      : null;
    const expiresAt = form.expires_at
      ? new Date(form.expires_at)
      : null;

    if (
      startsAt &&
      expiresAt &&
      expiresAt.getTime() <= startsAt.getTime()
    ) {
      toast.error("Expiry date must be later than the start date.");
      return;
    }

    const payload = {
      code,
      discount_type: form.discount_type,
      discount_value: discountValue,
      min_order_amount: minimumOrder,
      max_uses: maxUses,
      per_user_limit: perUserLimit,
      starts_at: startsAt ? startsAt.toISOString() : null,
      expires_at: expiresAt ? expiresAt.toISOString() : null,
      is_active: form.is_active,
    };

    setSaving(true);

    try {
      if (editingCoupon) {
        const { error } = await supabase
          .from("coupons")
          .update(payload)
          .eq("id", editingCoupon.id);

        if (error) throw error;

        toast.success("Coupon updated successfully.");
      } else {
        const { error } = await supabase
          .from("coupons")
          .insert(payload);

        if (error) throw error;

        toast.success("Coupon created successfully.");
      }

      setModalOpen(false);
      setEditingCoupon(null);
      setForm({ ...emptyForm });

      await loadCoupons(true);
    } catch (error) {
      console.error("Coupon save error:", error);

      const message =
        error instanceof Error ? error.message : "Could not save coupon";

      if (message.toLowerCase().includes("duplicate")) {
        toast.error("This coupon code already exists.");
      } else {
        toast.error(message);
      }
    } finally {
      setSaving(false);
    }
  };

  const toggleCoupon = async (coupon: Coupon) => {
    setUpdatingId(coupon.id);

    try {
      const { error } = await supabase
        .from("coupons")
        .update({ is_active: !coupon.is_active })
        .eq("id", coupon.id);

      if (error) throw error;

      toast.success(
        coupon.is_active
          ? "Coupon deactivated."
          : "Coupon activated.",
      );

      await loadCoupons(true);
    } catch (error) {
      console.error("Coupon status error:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not update coupon status",
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const deleteCoupon = async (coupon: Coupon) => {
    const confirmed = window.confirm(
      `Delete coupon "${coupon.code}"? This action cannot be undone.`,
    );

    if (!confirmed) return;

    setUpdatingId(coupon.id);

    try {
      const { error } = await supabase
        .from("coupons")
        .delete()
        .eq("id", coupon.id);

      if (error) throw error;

      toast.success("Coupon deleted.");
      await loadCoupons(true);
    } catch (error) {
      console.error("Coupon delete error:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not delete coupon",
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success("Coupon code copied.");
    } catch {
      toast.error("Could not copy coupon code.");
    }
  };

  const discountLabel = (coupon: Coupon) =>
    coupon.discount_type === "percent"
      ? `${coupon.discount_value}% off`
      : `${money(Number(coupon.discount_value))} off`;

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">
            Coupons
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Create and manage discount codes for your customers.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void loadCoupons(true)}
            disabled={loading || refreshing}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={refreshing ? "animate-spin" : ""}
            />
            Refresh
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-gray-800"
          >
            <Plus size={17} />
            Create Coupon
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Coupons"
          value={stats.total.toString()}
          icon={<Tag size={20} />}
          iconClass="bg-blue-50 text-blue-600"
        />

        <StatCard
          title="Currently Active"
          value={stats.active.toString()}
          icon={<CheckCircle2 size={20} />}
          iconClass="bg-emerald-50 text-emerald-600"
        />

        <StatCard
          title="Scheduled"
          value={stats.scheduled.toString()}
          icon={<CalendarClock size={20} />}
          iconClass="bg-violet-50 text-violet-600"
        />

        <StatCard
          title="Total Uses"
          value={stats.totalUses.toLocaleString("en-BD")}
          icon={<BadgePercent size={20} />}
          iconClass="bg-amber-50 text-amber-600"
        />
      </div>

      {/* Coupons table */}
      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="flex flex-col gap-4 border-b border-gray-100 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-semibold text-gray-900">
              All Coupons
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              {filteredCoupons.length} of {coupons.length} coupons
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search coupon code..."
                className="w-full rounded-lg border border-gray-200 py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-gray-400 sm:w-60"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-gray-400"
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="scheduled">Scheduled</option>
              <option value="expired">Expired / Limit reached</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="flex min-h-56 items-center justify-center gap-3 text-sm text-gray-500">
            <Loader2 size={20} className="animate-spin" />
            Loading coupons...
          </div>
        ) : filteredCoupons.length === 0 ? (
          <div className="flex min-h-56 flex-col items-center justify-center px-5 text-center">
            <BadgePercent size={34} className="text-gray-300" />
            <p className="mt-3 font-medium text-gray-700">
              No coupons found
            </p>
            <p className="mt-1 text-sm text-gray-500">
              Create a coupon or try another search or filter.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px] text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-5 py-3.5 font-medium">Coupon</th>
                  <th className="px-5 py-3.5 font-medium">Discount</th>
                  <th className="px-5 py-3.5 font-medium">Minimum Order</th>
                  <th className="px-5 py-3.5 font-medium">Usage</th>
                  <th className="px-5 py-3.5 font-medium">Validity</th>
                  <th className="px-5 py-3.5 font-medium">Status</th>
                  <th className="px-5 py-3.5 text-right font-medium">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {filteredCoupons.map((coupon) => {
                  const status = getCouponStatus(coupon);

                  return (
                    <tr
                      key={coupon.id}
                      className="transition hover:bg-gray-50/70"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold tracking-wide text-gray-900">
                            {coupon.code}
                          </span>
                          <button
                            type="button"
                            onClick={() => void copyCode(coupon.code)}
                            title="Copy coupon code"
                            className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                          >
                            <Copy size={14} />
                          </button>
                        </div>
                        <p className="mt-1 text-xs text-gray-400">
                          Created {formatDate(coupon.created_at)}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <span className="font-semibold text-gray-900">
                          {discountLabel(coupon)}
                        </span>
                      </td>

                      <td className="px-5 py-4 whitespace-nowrap text-gray-600">
                        {money(Number(coupon.min_order_amount))}
                      </td>

                      <td className="px-5 py-4">
                        <span className="font-medium text-gray-900">
                          {coupon.used_count}
                        </span>
                        <span className="text-gray-400">
                          {" "}
                          / {coupon.max_uses ?? "∞"}
                        </span>
                        {coupon.per_user_limit !== null && (
                          <p className="mt-1 text-xs text-gray-400">
                            {coupon.per_user_limit} per customer
                          </p>
                        )}
                      </td>

                      <td className="px-5 py-4">
                        <p className="whitespace-nowrap text-xs text-gray-600">
                          Starts: {formatDate(coupon.starts_at)}
                        </p>
                        <p className="mt-1 whitespace-nowrap text-xs text-gray-600">
                          Ends: {formatDate(coupon.expires_at)}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${statusStyles[status]}`}
                        >
                          {status}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(coupon)}
                            disabled={updatingId === coupon.id}
                            title="Edit coupon"
                            className="rounded-lg border border-gray-200 p-2 text-gray-600 transition hover:bg-gray-100 disabled:opacity-50"
                          >
                            <Edit2 size={15} />
                          </button>

                          <button
                            type="button"
                            onClick={() => void toggleCoupon(coupon)}
                            disabled={updatingId === coupon.id}
                            title={
                              coupon.is_active
                                ? "Deactivate coupon"
                                : "Activate coupon"
                            }
                            className={`rounded-lg border p-2 transition disabled:opacity-50 ${
                              coupon.is_active
                                ? "border-amber-200 text-amber-700 hover:bg-amber-50"
                                : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                            }`}
                          >
                            {updatingId === coupon.id ? (
                              <Loader2 size={15} className="animate-spin" />
                            ) : coupon.is_active ? (
                              <XCircle size={15} />
                            ) : (
                              <CheckCircle2 size={15} />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => void deleteCoupon(coupon)}
                            disabled={updatingId === coupon.id}
                            title="Delete coupon"
                            className="rounded-lg border border-red-200 p-2 text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Create / Edit modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
        >
          <div className="my-auto w-full max-w-2xl rounded-2xl bg-white shadow-xl">
            <div className="flex items-start justify-between border-b border-gray-100 p-5">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">
                  {editingCoupon ? "Edit Coupon" : "Create Coupon"}
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Configure the discount code and its usage rules.
                </p>
              </div>

              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                aria-label="Close"
                className="rounded-lg p-2 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5 p-5">
              {/* Code */}
              <div>
                <label
                  htmlFor="coupon-code"
                  className="mb-2 block text-sm font-medium text-gray-700"
                >
                  Coupon Code *
                </label>
                <input
                  id="coupon-code"
                  required
                  maxLength={40}
                  value={form.code}
                  onChange={(event) =>
                    updateForm("code", event.target.value.toUpperCase())
                  }
                  placeholder="e.g. GADGET10"
                  className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm uppercase outline-none focus:border-gray-400"
                />
                <p className="mt-1 text-xs text-gray-400">
                  Use letters, numbers, hyphens or underscores.
                </p>
              </div>

              {/* Discount type and value */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="discount-type"
                    className="mb-2 block text-sm font-medium text-gray-700"
                  >
                    Discount Type *
                  </label>
                  <select
                    id="discount-type"
                    value={form.discount_type}
                    onChange={(event) =>
                      updateForm(
                        "discount_type",
                        event.target.value as "percent" | "fixed",
                      )
                    }
                    className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-gray-400"
                  >
                    <option value="percent">Percentage (%)</option>
                    <option value="fixed">Fixed Amount (৳)</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="discount-value"
                    className="mb-2 block text-sm font-medium text-gray-700"
                  >
                    Discount Value *
                  </label>
                  <input
                    id="discount-value"
                    type="number"
                    min="0.01"
                    max={
                      form.discount_type === "percent" ? 100 : undefined
                    }
                    step="0.01"
                    required
                    value={form.discount_value}
                    onChange={(event) =>
                      updateForm("discount_value", event.target.value)
                    }
                    placeholder={
                      form.discount_type === "percent" ? "10" : "200"
                    }
                    className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gray-400"
                  />
                </div>
              </div>

              {/* Minimum order */}
              <div>
                <label
                  htmlFor="minimum-order"
                  className="mb-2 block text-sm font-medium text-gray-700"
                >
                  Minimum Order Amount (৳)
                </label>
                <input
                  id="minimum-order"
                  type="number"
                  min="0"
                  step="1"
                  value={form.min_order_amount}
                  onChange={(event) =>
                    updateForm("min_order_amount", event.target.value)
                  }
                  className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gray-400"
                />
              </div>

              {/* Usage limits */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="max-uses"
                    className="mb-2 block text-sm font-medium text-gray-700"
                  >
                    Maximum Total Uses
                  </label>
                  <input
                    id="max-uses"
                    type="number"
                    min="1"
                    step="1"
                    value={form.max_uses}
                    onChange={(event) =>
                      updateForm("max_uses", event.target.value)
                    }
                    placeholder="Unlimited"
                    className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gray-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor="per-user-limit"
                    className="mb-2 block text-sm font-medium text-gray-700"
                  >
                    Uses Per Customer
                  </label>
                  <input
                    id="per-user-limit"
                    type="number"
                    min="1"
                    step="1"
                    value={form.per_user_limit}
                    onChange={(event) =>
                      updateForm("per_user_limit", event.target.value)
                    }
                    placeholder="Unlimited"
                    className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gray-400"
                  />
                </div>
              </div>

              {/* Validity */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="coupon-start"
                    className="mb-2 block text-sm font-medium text-gray-700"
                  >
                    Start Date
                  </label>
                  <input
                    id="coupon-start"
                    type="datetime-local"
                    value={form.starts_at}
                    onChange={(event) =>
                      updateForm("starts_at", event.target.value)
                    }
                    className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gray-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor="coupon-expiry"
                    className="mb-2 block text-sm font-medium text-gray-700"
                  >
                    Expiry Date
                  </label>
                  <input
                    id="coupon-expiry"
                    type="datetime-local"
                    value={form.expires_at}
                    onChange={(event) =>
                      updateForm("expires_at", event.target.value)
                    }
                    className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gray-400"
                  />
                </div>
              </div>

              {/* Active status */}
              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-gray-200 p-4">
                <div>
                  <p className="text-sm font-medium text-gray-800">
                    Coupon enabled
                  </p>
                  <p className="mt-1 text-xs text-gray-500">
                    Customers can use this coupon when it is active and valid.
                  </p>
                </div>

                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(event) =>
                    updateForm("is_active", event.target.checked)
                  }
                  className="h-4 w-4 accent-gray-900"
                />
              </label>

              {editingCoupon && (
                <div className="rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-800">
                  This coupon has already been used{" "}
                  <strong>{editingCoupon.used_count}</strong> times. Its
                  usage count is managed automatically by the order system.
                </div>
              )}

              <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving}
                  className="rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-gray-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-gray-800 disabled:opacity-60"
                >
                  {saving && (
                    <Loader2 size={16} className="animate-spin" />
                  )}
                  {saving
                    ? "Saving..."
                    : editingCoupon
                      ? "Save Changes"
                      : "Create Coupon"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({
  title,
  value,
  icon,
  iconClass,
}: {
  title: string;
  value: string;
  icon: React.ReactNode;
  iconClass: string;
}) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">{title}</p>
        <div className={`rounded-lg p-2.5 ${iconClass}`}>
          {icon}
        </div>
      </div>
      <p className="mt-3 text-2xl font-bold tracking-tight text-gray-900">
        {value}
      </p>
    </div>
  );
}
