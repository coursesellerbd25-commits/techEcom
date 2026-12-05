
import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  Boxes,
  History,
  Loader2,
  Menu,
  Minus,
  Package,
  Plus,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import type { FormEvent } from "react";
import type { LucideIcon } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import AdminHeader from "@/components/admin/AdminHeader";
import AdminSidebar from "@/components/admin/AdminSidebar";
import AdminStats from "@/components/admin/AdminStats";

export const Route = createFileRoute("/admin/inventory")({
  component: InventoryPage,
});

type Product = {
  id: string;
  name_bn: string;
  model: string | null;
  price: number;
  stock_qty: number;
  low_stock_threshold: number;
  is_active: boolean;
};

type InventoryLog = {
  id: string;
  product_id: string;
  delta: number;
  reason: string;
  order_id: string | null;
  created_at: string;
  products: {
    name_bn: string;
    model: string | null;
  } | null;
};

type FilterType = "all" | "low" | "out" | "in_stock";
type AdjustmentType = "add" | "remove";

const money = (amount: number) =>
  new Intl.NumberFormat("bn-BD", {
    style: "currency",
    currency: "BDT",
    maximumFractionDigits: 0,
  }).format(amount);

const number = (value: number) =>
  new Intl.NumberFormat("bn-BD").format(value);

const dateTime = (value: string) =>
  new Date(value).toLocaleString("bn-BD", {
    dateStyle: "medium",
    timeStyle: "short",
  });

function InventoryPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [logs, setLogs] = useState<InventoryLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterType>("all");

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [adjustmentType, setAdjustmentType] =
    useState<AdjustmentType>("add");
  const [quantity, setQuantity] = useState("1");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const loadInventory = useCallback(async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const [productsResult, logsResult] = await Promise.all([
        supabase
          .from("products")
          .select(
            "id, name_bn, model, price, stock_qty, low_stock_threshold, is_active",
          )
          .order("name_bn", { ascending: true }),

        supabase
          .from("inventory_logs")
          .select(
            "id, product_id, delta, reason, order_id, created_at, products(name_bn, model)",
          )
          .order("created_at", { ascending: false })
          .limit(30),
      ]);

      if (productsResult.error) throw productsResult.error;
      if (logsResult.error) throw logsResult.error;

      setProducts((productsResult.data ?? []) as Product[]);
      setLogs((logsResult.data ?? []) as unknown as InventoryLog[]);
    } catch (error) {
      console.error("Inventory loading error:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "ইনভেন্টরি লোড করা যায়নি",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadInventory();
  }, [loadInventory]);

  const stats = useMemo(() => {
    const totalUnits = products.reduce(
      (sum, product) => sum + product.stock_qty,
      0,
    );

    const lowStock = products.filter(
      (product) =>
        product.stock_qty > 0 &&
        product.stock_qty <= product.low_stock_threshold,
    ).length;

    const outOfStock = products.filter(
      (product) => product.stock_qty === 0,
    ).length;

    const stockValue = products.reduce(
      (sum, product) => sum + product.stock_qty * product.price,
      0,
    );

    return {
      totalUnits,
      lowStock,
      outOfStock,
      stockValue,
    };
  }, [products]);

  const statCards: {
    title: string;
    value: string | number;
    icon: LucideIcon;
    iconColor: string;
    iconBackground: string;
  }[] = [
    {
      title: "মোট পণ্যের স্টক",
      value: number(stats.totalUnits),
      icon: Boxes,
      iconColor: "text-blue-600",
      iconBackground: "bg-blue-50",
    },
    {
      title: "কম স্টক থাকা পণ্য",
      value: number(stats.lowStock),
      icon: AlertTriangle,
      iconColor: "text-amber-600",
      iconBackground: "bg-amber-50",
    },
    {
      title: "স্টক শেষ হওয়া পণ্য",
      value: number(stats.outOfStock),
      icon: Package,
      iconColor: "text-red-600",
      iconBackground: "bg-red-50",
    },
    {
      title: "মোট স্টকের মূল্য",
      value: money(stats.stockValue),
      icon: ArrowUpFromLine,
      iconColor: "text-emerald-600",
      iconBackground: "bg-emerald-50",
    },
  ];

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase();

    return products.filter((product) => {
      const matchesSearch =
        !term ||
        product.name_bn.toLowerCase().includes(term) ||
        (product.model ?? "").toLowerCase().includes(term);

      const matchesFilter =
        filter === "all" ||
        (filter === "low" &&
          product.stock_qty > 0 &&
          product.stock_qty <= product.low_stock_threshold) ||
        (filter === "out" && product.stock_qty === 0) ||
        (filter === "in_stock" &&
          product.stock_qty > product.low_stock_threshold);

      return matchesSearch && matchesFilter;
    });
  }, [products, search, filter]);

  const openAdjustment = (
    product: Product,
    type: AdjustmentType,
  ) => {
    setSelectedProduct(product);
    setAdjustmentType(type);
    setQuantity("1");
    setReason("");
  };

  const closeAdjustment = () => {
    if (saving) return;

    setSelectedProduct(null);
    setQuantity("1");
    setReason("");
  };

  const handleAdjustment = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    if (!selectedProduct) return;

    const amount = Number(quantity);

    if (!Number.isInteger(amount) || amount <= 0) {
      toast.error("সঠিক পূর্ণসংখ্যার পরিমাণ লিখুন");
      return;
    }

    const delta = adjustmentType === "add" ? amount : -amount;

    if (selectedProduct.stock_qty + delta < 0) {
      toast.error("স্টকের পরিমাণ শূন্যের নিচে নামানো যাবে না");
      return;
    }

    if (!reason.trim()) {
      toast.error("স্টক পরিবর্তনের কারণ লিখুন");
      return;
    }

    setSaving(true);

    try {
      const { error } = await supabase.rpc("adjust_product_stock", {
        p_product_id: selectedProduct.id,
        p_delta: delta,
        p_reason: reason.trim(),
      });

      if (error) throw error;

      toast.success(
        adjustmentType === "add"
          ? "স্টক সফলভাবে যোগ করা হয়েছে"
          : "স্টক সফলভাবে কমানো হয়েছে",
      );

      setSelectedProduct(null);
      setQuantity("1");
      setReason("");

      await loadInventory(true);
    } catch (error) {
      console.error("Stock adjustment error:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "স্টক আপডেট করা যায়নি",
      );
    } finally {
      setSaving(false);
    }
  };

  const getStockStatus = (product: Product) => {
    if (product.stock_qty === 0) {
      return {
        label: "স্টক শেষ",
        className: "bg-red-50 text-red-700",
      };
    }

    if (product.stock_qty <= product.low_stock_threshold) {
      return {
        label: "স্টক কম",
        className: "bg-amber-50 text-amber-700",
      };
    }

    return {
      label: "স্টক আছে",
      className: "bg-emerald-50 text-emerald-700",
    };
  };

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
            title="ইনভেন্টরি ব্যবস্থাপনা"
            description="পণ্যের স্টক পর্যবেক্ষণ করুন এবং স্টক যোগ বা বিয়োগের হিসাব রাখুন।"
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
                  onClick={() => void loadInventory(true)}
                  disabled={loading || refreshing}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
                >
                  <RefreshCw
                    size={16}
                    className={refreshing ? "animate-spin" : ""}
                  />
                  রিফ্রেশ করুন
                </button>
              </>
            }
          />

          <AdminStats stats={statCards} loading={loading} />

          {/* পণ্যের স্টক তালিকা */}
          <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
            <div className="flex flex-col gap-4 border-b border-gray-100 p-5 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="font-semibold text-gray-900">
                  পণ্যের স্টক তালিকা
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  {number(filteredProducts.length)} / {number(products.length)} টি পণ্য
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
                    placeholder="পণ্যের নাম বা মডেল খুঁজুন..."
                    className="w-full rounded-lg border border-gray-200 py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-gray-400 sm:w-64"
                  />
                </div>

                <select
                  value={filter}
                  onChange={(event) =>
                    setFilter(event.target.value as FilterType)
                  }
                  className="rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-gray-400"
                >
                  <option value="all">সব পণ্য</option>
                  <option value="low">কম স্টক</option>
                  <option value="out">স্টক শেষ</option>
                  <option value="in_stock">পর্যাপ্ত স্টক</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="flex min-h-56 items-center justify-center gap-3 text-sm text-gray-500">
                <Loader2 size={20} className="animate-spin" />
                ইনভেন্টরি লোড হচ্ছে...
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="flex min-h-56 flex-col items-center justify-center px-5 text-center">
                <Package size={32} className="text-gray-300" />
                <p className="mt-3 font-medium text-gray-700">
                  কোনো পণ্য পাওয়া যায়নি
                </p>
                <p className="mt-1 text-sm text-gray-500">
                  অন্য কোনো নাম দিয়ে খুঁজুন অথবা ফিল্টার পরিবর্তন করুন।
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[850px] text-left text-sm">
                  <thead className="bg-gray-50 text-xs tracking-wide text-gray-500">
                    <tr>
                      <th className="px-5 py-3.5 font-medium">পণ্যের নাম</th>
                      <th className="px-5 py-3.5 font-medium">মূল্য</th>
                      <th className="px-5 py-3.5 font-medium">বর্তমান স্টক</th>
                      <th className="px-5 py-3.5 font-medium">কম স্টকের সীমা</th>
                      <th className="px-5 py-3.5 font-medium">অবস্থা</th>
                      <th className="px-5 py-3.5 text-right font-medium">
                        কার্যক্রম
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-gray-100">
                    {filteredProducts.map((product) => {
                      const status = getStockStatus(product);

                      return (
                        <tr
                          key={product.id}
                          className="transition hover:bg-gray-50/70"
                        >
                          <td className="px-5 py-4">
                            <div className="font-medium text-gray-900">
                              {product.name_bn}
                            </div>
                            <div className="mt-1 text-xs text-gray-500">
                              {product.model || "মডেল উল্লেখ নেই"}
                            </div>
                          </td>

                          <td className="whitespace-nowrap px-5 py-4 text-gray-700">
                            {money(Number(product.price))}
                          </td>

                          <td className="px-5 py-4">
                            <span
                              className={`font-semibold ${
                                product.stock_qty === 0
                                  ? "text-red-600"
                                  : product.stock_qty <=
                                      product.low_stock_threshold
                                    ? "text-amber-600"
                                    : "text-gray-900"
                              }`}
                            >
                              {number(product.stock_qty)}
                            </span>
                            <span className="ml-1 text-xs text-gray-400">
                              টি
                            </span>
                          </td>

                          <td className="px-5 py-4 text-gray-600">
                            {number(product.low_stock_threshold)} টি
                          </td>

                          <td className="px-5 py-4">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${status.className}`}
                            >
                              {status.label}
                            </span>
                          </td>

                          <td className="px-5 py-4">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  openAdjustment(product, "add")
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 px-3 py-2 text-xs font-medium text-emerald-700 transition hover:bg-emerald-50"
                              >
                                <Plus size={14} />
                                যোগ করুন
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  openAdjustment(product, "remove")
                                }
                                disabled={product.stock_qty === 0}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                <Minus size={14} />
                                কমান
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

          {/* স্টক পরিবর্তনের ইতিহাস */}
          <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
            <div className="flex items-center gap-3 border-b border-gray-100 p-5">
              <div className="rounded-lg bg-gray-100 p-2 text-gray-600">
                <History size={19} />
              </div>
              <div>
                <h2 className="font-semibold text-gray-900">
                  সাম্প্রতিক স্টক পরিবর্তনের ইতিহাস
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  সর্বশেষ ৩০টি স্টক পরিবর্তনের তথ্য।
                </p>
              </div>
            </div>

            {loading ? (
              <div className="flex min-h-32 items-center justify-center text-sm text-gray-500">
                পরিবর্তনের তথ্য লোড হচ্ছে...
              </div>
            ) : logs.length === 0 ? (
              <div className="flex min-h-32 flex-col items-center justify-center text-center">
                <History size={28} className="text-gray-300" />
                <p className="mt-2 text-sm text-gray-500">
                  এখনো কোনো স্টক পরিবর্তনের তথ্য নেই।
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[650px] text-left text-sm">
                  <thead className="bg-gray-50 text-xs tracking-wide text-gray-500">
                    <tr>
                      <th className="px-5 py-3 font-medium">পণ্যের নাম</th>
                      <th className="px-5 py-3 font-medium">পরিবর্তন</th>
                      <th className="px-5 py-3 font-medium">কারণ</th>
                      <th className="px-5 py-3 font-medium">তারিখ ও সময়</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-gray-100">
                    {logs.map((log) => (
                      <tr key={log.id}>
                        <td className="px-5 py-4">
                          <div className="font-medium text-gray-900">
                            {log.products?.name_bn ?? "মুছে ফেলা পণ্য"}
                          </div>
                          {log.products?.model && (
                            <div className="mt-1 text-xs text-gray-500">
                              {log.products.model}
                            </div>
                          )}
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex items-center gap-1 font-semibold ${
                              log.delta > 0
                                ? "text-emerald-600"
                                : "text-red-600"
                            }`}
                          >
                            {log.delta > 0 ? (
                              <ArrowUpFromLine size={15} />
                            ) : (
                              <ArrowDownToLine size={15} />
                            )}
                            {log.delta > 0 ? "+" : ""}
                            {number(log.delta)}
                          </span>
                        </td>

                        <td className="px-5 py-4 text-gray-600">
                          {log.reason}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-gray-500">
                          {dateTime(log.created_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* স্টক পরিবর্তনের মডাল */}
      {selectedProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeAdjustment();
            }
          }}
        >
          <div className="w-full max-w-md rounded-2xl bg-white shadow-xl">
            <div className="flex items-start justify-between border-b border-gray-100 p-5">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">
                  স্টক পরিবর্তন করুন
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  এই পণ্যের মজুতের পরিমাণ আপডেট করুন।
                </p>
              </div>

              <button
                type="button"
                onClick={closeAdjustment}
                disabled={saving}
                className="rounded-lg p-2 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
                aria-label="বন্ধ করুন"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleAdjustment} className="space-y-5 p-5">
              <div className="rounded-xl bg-gray-50 p-4">
                <p className="font-medium text-gray-900">
                  {selectedProduct.name_bn}
                </p>
                <p className="mt-1 text-xs text-gray-500">
                  {selectedProduct.model || "মডেল উল্লেখ নেই"}
                </p>
                <div className="mt-3 flex items-center justify-between text-sm">
                  <span className="text-gray-500">বর্তমান স্টক</span>
                  <span className="font-semibold text-gray-900">
                    {number(selectedProduct.stock_qty)} টি
                  </span>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  পরিবর্তনের ধরন
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setAdjustmentType("add")}
                    className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-3 text-sm font-medium transition ${
                      adjustmentType === "add"
                        ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                        : "border-gray-200 text-gray-600 hover:bg-gray-50"
                    }`}
                  >
                    <Plus size={16} />
                    স্টক যোগ
                  </button>

                  <button
                    type="button"
                    onClick={() => setAdjustmentType("remove")}
                    className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-3 text-sm font-medium transition ${
                      adjustmentType === "remove"
                        ? "border-red-300 bg-red-50 text-red-700"
                        : "border-gray-200 text-gray-600 hover:bg-gray-50"
                    }`}
                  >
                    <Minus size={16} />
                    স্টক বিয়োগ
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="stock-quantity"
                  className="mb-2 block text-sm font-medium text-gray-700"
                >
                  পরিমাণ
                </label>
                <input
                  id="stock-quantity"
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value)}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gray-400"
                />
              </div>

              <div>
                <label
                  htmlFor="stock-reason"
                  className="mb-2 block text-sm font-medium text-gray-700"
                >
                  পরিবর্তনের কারণ
                </label>
                <textarea
                  id="stock-reason"
                  required
                  rows={3}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder={
                    adjustmentType === "add"
                      ? "যেমন: নতুন পণ্য স্টকে যোগ করা হয়েছে"
                      : "যেমন: পণ্য নষ্ট হয়েছে অথবা স্টক সংশোধন"
                  }
                  className="w-full resize-none rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gray-400"
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border border-gray-100 px-4 py-3 text-sm">
                <span className="text-gray-500">পরিবর্তনের পর স্টক</span>
                <span className="font-semibold text-gray-900">
                  {number(
                    Math.max(
                      0,
                      selectedProduct.stock_qty +
                        (adjustmentType === "add" ? 1 : -1) *
                          (Number(quantity) || 0),
                    ),
                  )}{" "}
                  টি
                </span>
              </div>

              <div className="flex justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={closeAdjustment}
                  disabled={saving}
                  className="rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  বাতিল
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium text-white transition disabled:opacity-60 ${
                    adjustmentType === "add"
                      ? "bg-emerald-600 hover:bg-emerald-700"
                      : "bg-red-600 hover:bg-red-700"
                  }`}
                >
                  {saving && (
                    <Loader2 size={16} className="animate-spin" />
                  )}
                  {saving
                    ? "সংরক্ষণ হচ্ছে..."
                    : adjustmentType === "add"
                      ? "স্টক যোগ করুন"
                      : "স্টক বিয়োগ করুন"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
