
import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  BadgePercent,
  CalendarClock,
  CheckCircle2,
  Copy,
  Edit2,
  Loader2,
  Menu,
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

import AdminHeader from "@/components/admin/AdminHeader";
import AdminSidebar from "@/components/admin/AdminSidebar";
import AdminStats from "@/components/admin/AdminStats";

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
  | "সক্রিয়"
  | "নির্ধারিত"
  | "মেয়াদ শেষ"
  | "ব্যবহারের সীমা শেষ"
  | "নিষ্ক্রিয়";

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
  new Intl.NumberFormat("bn-BD", {
    style: "currency",
    currency: "BDT",
    maximumFractionDigits: 0,
  }).format(amount);

const numberFormat = (value: number) =>
  new Intl.NumberFormat("bn-BD").format(value);

const formatDate = (value: string | null) => {
  if (!value) return "নির্ধারণ করা হয়নি";

  return new Date(value).toLocaleString("bn-BD", {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

const toLocalInput = (value: string | null) => {
  if (!value) return "";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const localDate = new Date(
    date.getTime() - date.getTimezoneOffset() * 60_000
  );

  return localDate.toISOString().slice(0, 16);
};

const getCouponStatus = (coupon: Coupon): CouponStatus => {
  const now = Date.now();

  if (!coupon.is_active) return "নিষ্ক্রিয়";

  if (
    coupon.starts_at &&
    new Date(coupon.starts_at).getTime() > now
  ) {
    return "নির্ধারিত";
  }

  if (
    coupon.expires_at &&
    new Date(coupon.expires_at).getTime() < now
  ) {
    return "মেয়াদ শেষ";
  }

  if (
    coupon.max_uses !== null &&
    coupon.used_count >= coupon.max_uses
  ) {
    return "ব্যবহারের সীমা শেষ";
  }

  return "সক্রিয়";
};

const statusStyles: Record<CouponStatus, string> = {
  সক্রিয়: "bg-emerald-50 text-emerald-700",
  নির্ধারিত: "bg-blue-50 text-blue-700",
  "মেয়াদ শেষ": "bg-gray-100 text-gray-600",
  "ব্যবহারের সীমা শেষ": "bg-amber-50 text-amber-700",
  নিষ্ক্রিয়: "bg-red-50 text-red-700",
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

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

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
          : "কুপনের তালিকা লোড করা যায়নি।"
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
      (coupon) => getCouponStatus(coupon) === "সক্রিয়"
    ).length;

    const scheduled = coupons.filter(
      (coupon) => getCouponStatus(coupon) === "নির্ধারিত"
    ).length;

    const expired = coupons.filter(
      (coupon) =>
        getCouponStatus(coupon) === "মেয়াদ শেষ" ||
        getCouponStatus(coupon) === "ব্যবহারের সীমা শেষ"
    ).length;

    const totalUses = coupons.reduce(
      (sum, coupon) => sum + coupon.used_count,
      0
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
        (statusFilter === "active" && status === "সক্রিয়") ||
        (statusFilter === "scheduled" && status === "নির্ধারিত") ||
        (statusFilter === "expired" &&
          (status === "মেয়াদ শেষ" ||
            status === "ব্যবহারের সীমা শেষ")) ||
        (statusFilter === "inactive" && status === "নিষ্ক্রিয়");

      return matchesSearch && matchesStatus;
    });
  }, [coupons, search, statusFilter]);

  const updateForm = <K extends keyof CouponForm>(
    key: K,
    value: CouponForm[K]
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
        "কুপন কোডে ২–৪০টি ইংরেজি অক্ষর, সংখ্যা, হাইফেন অথবা আন্ডারস্কোর ব্যবহার করুন।"
      );
      return;
    }

    if (!Number.isFinite(discountValue) || discountValue <= 0) {
      toast.error("সঠিক ছাড়ের পরিমাণ লিখুন।");
      return;
    }

    if (form.discount_type === "percent" && discountValue > 100) {
      toast.error("শতকরা ছাড় ১০০%-এর বেশি হতে পারবে না।");
      return;
    }

    if (!Number.isFinite(minimumOrder) || minimumOrder < 0) {
      toast.error("ন্যূনতম অর্ডারের পরিমাণ সঠিকভাবে লিখুন।");
      return;
    }

    if (
      maxUses !== null &&
      (!Number.isInteger(maxUses) || maxUses < 1)
    ) {
      toast.error("সর্বোচ্চ ব্যবহারের সংখ্যা কমপক্ষে ১ হতে হবে।");
      return;
    }

    if (
      perUserLimit !== null &&
      (!Number.isInteger(perUserLimit) || perUserLimit < 1)
    ) {
      toast.error("প্রতি গ্রাহকের ব্যবহারের সীমা কমপক্ষে ১ হতে হবে।");
      return;
    }

    if (
      editingCoupon &&
      maxUses !== null &&
      maxUses < editingCoupon.used_count
    ) {
      toast.error(
        `এই কুপনটি ইতোমধ্যে ${numberFormat(editingCoupon.used_count)} বার ব্যবহৃত হয়েছে। সর্বোচ্চ ব্যবহারের সীমা এর চেয়ে কম হতে পারবে না।`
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
      toast.error("মেয়াদ শেষ হওয়ার তারিখ শুরুর তারিখের পরে হতে হবে।");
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

        toast.success("কুপনের তথ্য সফলভাবে আপডেট হয়েছে।");
      } else {
        const { error } = await supabase
          .from("coupons")
          .insert(payload);

        if (error) throw error;

        toast.success("নতুন কুপন তৈরি হয়েছে।");
      }

      setModalOpen(false);
      setEditingCoupon(null);
      setForm({ ...emptyForm });

      await loadCoupons(true);
    } catch (error) {
      console.error("Coupon save error:", error);

      const message =
        error instanceof Error
          ? error.message
          : "কুপন সংরক্ষণ করা যায়নি।";

      if (message.toLowerCase().includes("duplicate")) {
        toast.error("এই কুপন কোডটি ইতোমধ্যে ব্যবহার করা হয়েছে।");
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
          ? "কুপনটি নিষ্ক্রিয় করা হয়েছে।"
          : "কুপনটি সক্রিয় করা হয়েছে।"
      );

      await loadCoupons(true);
    } catch (error) {
      console.error("Coupon status error:", error);

      toast.error(
        error instanceof Error
          ? error.message
          : "কুপনের অবস্থা পরিবর্তন করা যায়নি।"
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const deleteCoupon = async (coupon: Coupon) => {
    const confirmed = window.confirm(
      `আপনি কি "${coupon.code}" কুপনটি মুছে ফেলতে চান? এই কাজটি আর ফিরিয়ে আনা যাবে না।`
    );

    if (!confirmed) return;

    setUpdatingId(coupon.id);

    try {
      const { error } = await supabase
        .from("coupons")
        .delete()
        .eq("id", coupon.id);

      if (error) throw error;

      toast.success("কুপনটি মুছে ফেলা হয়েছে।");
      await loadCoupons(true);
    } catch (error) {
      console.error("Coupon delete error:", error);

      toast.error(
        error instanceof Error
          ? error.message
          : "কুপন মুছে ফেলা যায়নি।"
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success("কুপন কোড কপি হয়েছে।");
    } catch {
      toast.error("কুপন কোড কপি করা যায়নি।");
    }
  };

  const discountLabel = (coupon: Coupon) =>
    coupon.discount_type === "percent"
      ? `${numberFormat(coupon.discount_value)}% ছাড়`
      : `${money(Number(coupon.discount_value))} ছাড়`;

  const statItems = [
    {
      title: "মোট কুপন",
      value: numberFormat(stats.total),
      icon: Tag,
      iconColor: "text-blue-600",
      iconBackground: "bg-blue-50",
      description: "তৈরি করা সব কুপন",
    },
    {
      title: "বর্তমানে সক্রিয়",
      value: numberFormat(stats.active),
      icon: CheckCircle2,
      iconColor: "text-emerald-600",
      iconBackground: "bg-emerald-50",
      description: "ব্যবহারের জন্য উপলব্ধ",
    },
    {
      title: "নির্ধারিত কুপন",
      value: numberFormat(stats.scheduled),
      icon: CalendarClock,
      iconColor: "text-violet-600",
      iconBackground: "bg-violet-50",
      description: "ভবিষ্যতে চালু হবে",
    },
    {
      title: "মোট ব্যবহারের সংখ্যা",
      value: numberFormat(stats.totalUses),
      icon: BadgePercent,
      iconColor: "text-amber-600",
      iconBackground: "bg-amber-50",
      description: "সব কুপনের সম্মিলিত ব্যবহার",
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
            title="কুপন ব্যবস্থাপনা"
            description="গ্রাহকদের জন্য ছাড়ের কুপন তৈরি করুন এবং পরিচালনা করুন।"
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(true)}
                  className="inline-flex items-center justify-center rounded-xl border border-gray-200 bg-white p-2.5 text-gray-600 hover:bg-gray-50 lg:hidden"
                  aria-label="মেনু খুলুন"
                >
                  <Menu size={18} />
                </button>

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
                  রিফ্রেশ
                </button>

                <button
                  type="button"
                  onClick={openCreateModal}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-gray-800"
                >
                  <Plus size={17} />
                  নতুন কুপন তৈরি
                </button>
              </div>
            }
          />

          <AdminStats stats={statItems} loading={loading} />

          <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
            <div className="flex flex-col gap-4 border-b border-gray-100 p-5 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="font-semibold text-gray-900">
                  সকল কুপন
                </h2>

                <p className="mt-1 text-sm text-gray-500">
                  {numberFormat(filteredCoupons.length)}টি দেখানো হচ্ছে, মোট{" "}
                  {numberFormat(coupons.length)}টি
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
                    placeholder="কুপন কোড দিয়ে খুঁজুন..."
                    className="w-full rounded-lg border border-gray-200 py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-gray-400 sm:w-60"
                  />
                </div>

                <select
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                  className="rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-gray-400"
                >
                  <option value="all">সব কুপন</option>
                  <option value="active">সক্রিয়</option>
                  <option value="scheduled">নির্ধারিত</option>
                  <option value="expired">মেয়াদ/ব্যবহারের সীমা শেষ</option>
                  <option value="inactive">নিষ্ক্রিয়</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="flex min-h-56 items-center justify-center gap-3 text-sm text-gray-500">
                <Loader2 size={20} className="animate-spin" />
                কুপনের তালিকা লোড হচ্ছে...
              </div>
            ) : filteredCoupons.length === 0 ? (
              <div className="flex min-h-56 flex-col items-center justify-center px-5 text-center">
                <BadgePercent size={34} className="text-gray-300" />

                <p className="mt-3 font-medium text-gray-700">
                  কোনো কুপন পাওয়া যায়নি
                </p>

                <p className="mt-1 text-sm text-gray-500">
                  নতুন কুপন তৈরি করুন অথবা সার্চ ও ফিল্টার পরিবর্তন করুন।
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1050px] text-left text-sm">
                  <thead className="bg-gray-50 text-xs tracking-wide text-gray-500">
                    <tr>
                      <th className="px-5 py-3.5 font-medium">কুপন</th>
                      <th className="px-5 py-3.5 font-medium">ছাড়</th>
                      <th className="px-5 py-3.5 font-medium">ন্যূনতম অর্ডার</th>
                      <th className="px-5 py-3.5 font-medium">ব্যবহার</th>
                      <th className="px-5 py-3.5 font-medium">কার্যকারিতা</th>
                      <th className="px-5 py-3.5 font-medium">অবস্থা</th>
                      <th className="px-5 py-3.5 text-right font-medium">
                        কার্যক্রম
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
                                title="কুপন কোড কপি করুন"
                                aria-label="কুপন কোড কপি করুন"
                                className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                              >
                                <Copy size={14} />
                              </button>
                            </div>

                            <p className="mt-1 text-xs text-gray-400">
                              তৈরি: {formatDate(coupon.created_at)}
                            </p>
                          </td>

                          <td className="px-5 py-4">
                            <span className="font-semibold text-gray-900">
                              {discountLabel(coupon)}
                            </span>
                          </td>

                          <td className="whitespace-nowrap px-5 py-4 text-gray-600">
                            {money(Number(coupon.min_order_amount))}
                          </td>

                          <td className="px-5 py-4">
                            <span className="font-medium text-gray-900">
                              {numberFormat(coupon.used_count)}
                            </span>

                            <span className="text-gray-400">
                              {" "}
                              /{" "}
                              {coupon.max_uses === null
                                ? "সীমাহীন"
                                : numberFormat(coupon.max_uses)}
                            </span>

                            {coupon.per_user_limit !== null && (
                              <p className="mt-1 text-xs text-gray-400">
                                প্রতি গ্রাহক:{" "}
                                {numberFormat(coupon.per_user_limit)} বার
                              </p>
                            )}
                          </td>

                          <td className="px-5 py-4">
                            <p className="whitespace-nowrap text-xs text-gray-600">
                              শুরু: {formatDate(coupon.starts_at)}
                            </p>

                            <p className="mt-1 whitespace-nowrap text-xs text-gray-600">
                              শেষ: {formatDate(coupon.expires_at)}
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
                                title="সম্পাদনা"
                                aria-label="সম্পাদনা"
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
                                    ? "নিষ্ক্রিয় করুন"
                                    : "সক্রিয় করুন"
                                }
                                aria-label={
                                  coupon.is_active
                                    ? "নিষ্ক্রিয় করুন"
                                    : "সক্রিয় করুন"
                                }
                                className={`rounded-lg border p-2 transition disabled:opacity-50 ${
                                  coupon.is_active
                                    ? "border-amber-200 text-amber-700 hover:bg-amber-50"
                                    : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                                }`}
                              >
                                {updatingId === coupon.id ? (
                                  <Loader2
                                    size={15}
                                    className="animate-spin"
                                  />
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
                                title="মুছে ফেলুন"
                                aria-label="মুছে ফেলুন"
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
        </div>
      </main>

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
                  {editingCoupon ? "কুপন সম্পাদনা" : "নতুন কুপন তৈরি"}
                </h2>

                <p className="mt-1 text-sm text-gray-500">
                  কুপনের ছাড়, ব্যবহারের নিয়ম এবং কার্যকারিতার সময় নির্ধারণ করুন।
                </p>
              </div>

              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                aria-label="বন্ধ করুন"
                className="rounded-lg p-2 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5 p-5">
              <div>
                <label
                  htmlFor="coupon-code"
                  className="mb-2 block text-sm font-medium text-gray-700"
                >
                  কুপন কোড *
                </label>

                <input
                  id="coupon-code"
                  required
                  maxLength={40}
                  value={form.code}
                  onChange={(event) =>
                    updateForm("code", event.target.value.toUpperCase())
                  }
                  placeholder="যেমন: GADGET10"
                  className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm uppercase outline-none focus:border-gray-400"
                />

                <p className="mt-1 text-xs text-gray-400">
                  ইংরেজি অক্ষর, সংখ্যা, হাইফেন অথবা আন্ডারস্কোর ব্যবহার করুন।
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="discount-type"
                    className="mb-2 block text-sm font-medium text-gray-700"
                  >
                    ছাড়ের ধরন *
                  </label>

                  <select
                    id="discount-type"
                    value={form.discount_type}
                    onChange={(event) =>
                      updateForm(
                        "discount_type",
                        event.target.value as "percent" | "fixed"
                      )
                    }
                    className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-gray-400"
                  >
                    <option value="percent">শতকরা ছাড় (%)</option>
                    <option value="fixed">নির্দিষ্ট পরিমাণ (৳)</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="discount-value"
                    className="mb-2 block text-sm font-medium text-gray-700"
                  >
                    ছাড়ের পরিমাণ *
                  </label>

                  <input
                    id="discount-value"
                    type="number"
                    min="0.01"
                    max={form.discount_type === "percent" ? 100 : undefined}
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

              <div>
                <label
                  htmlFor="minimum-order"
                  className="mb-2 block text-sm font-medium text-gray-700"
                >
                  ন্যূনতম অর্ডারের পরিমাণ (৳)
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

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="max-uses"
                    className="mb-2 block text-sm font-medium text-gray-700"
                  >
                    সর্বোচ্চ মোট ব্যবহার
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
                    placeholder="সীমাহীন"
                    className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gray-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor="per-user-limit"
                    className="mb-2 block text-sm font-medium text-gray-700"
                  >
                    প্রতি গ্রাহকের ব্যবহারের সীমা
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
                    placeholder="সীমাহীন"
                    className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gray-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="coupon-start"
                    className="mb-2 block text-sm font-medium text-gray-700"
                  >
                    শুরুর তারিখ ও সময়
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
                    মেয়াদ শেষ হওয়ার তারিখ ও সময়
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

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-gray-200 p-4">
                <div>
                  <p className="text-sm font-medium text-gray-800">
                    কুপন সক্রিয় রাখুন
                  </p>

                  <p className="mt-1 text-xs text-gray-500">
                    কুপন সক্রিয় ও মেয়াদের মধ্যে থাকলে গ্রাহক এটি ব্যবহার করতে পারবেন।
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
                  এই কুপনটি ইতোমধ্যে{" "}
                  <strong>
                    {numberFormat(editingCoupon.used_count)}
                  </strong>{" "}
                  বার ব্যবহার করা হয়েছে। অর্ডার সিস্টেম স্বয়ংক্রিয়ভাবে ব্যবহারের
                  সংখ্যা পরিচালনা করে।
                </div>
              )}

              <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving}
                  className="rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
                >
                  বাতিল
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
                    ? "সংরক্ষণ হচ্ছে..."
                    : editingCoupon
                      ? "পরিবর্তন সংরক্ষণ"
                      : "কুপন তৈরি করুন"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
