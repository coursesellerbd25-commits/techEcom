
import { createFileRoute } from "@tanstack/react-router";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  RefreshCw,
  Loader2,
  X,
  Image as ImageIcon,
  AlertTriangle,
  Tag,
  Save,
  Package,
  Eye,
  EyeOff,
  GripVertical,
  Menu,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

import AdminHeader from "@/components/admin/AdminHeader";
import AdminSidebar from "@/components/admin/AdminSidebar";
import AdminStats from "@/components/admin/AdminStats";

export const Route = createFileRoute("/admin/categories")({
  component: AdminCategories,
});

type Category = {
  id: string;
  slug: string;
  name_bn: string;
  icon: string | null;
  image_url: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  products?: { count: number }[];
};

type CategoryForm = {
  name_bn: string;
  slug: string;
  icon: string;
  image_url: string;
  sort_order: string;
  is_active: boolean;
};

const EMPTY_FORM: CategoryForm = {
  name_bn: "",
  slug: "",
  icon: "",
  image_url: "",
  sort_order: "0",
  is_active: true,
};

function AdminCategories() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] =
    useState<Category | null>(null);
  const [form, setForm] = useState<CategoryForm>(EMPTY_FORM);

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState<string | null>(null);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const loadCategories = useCallback(
    async (showRefresh = false) => {
      if (showRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError(null);

      try {
        const { data, error } = await supabase
          .from("categories")
          .select(`
            id,
            slug,
            name_bn,
            icon,
            image_url,
            sort_order,
            is_active,
            created_at,
            products(count)
          `)
          .order("sort_order", { ascending: true });

        if (error) throw error;

        setCategories((data ?? []) as Category[]);
      } catch (err) {
        console.error("Categories loading failed:", err);

        const message =
          err instanceof Error
            ? err.message
            : "ক্যাটাগরির তথ্য লোড করা যায়নি।";

        setError(message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  const filteredCategories = useMemo(() => {
    const term = search.trim().toLowerCase();

    return categories.filter((category) => {
      const matchesSearch =
        !term ||
        category.name_bn.toLowerCase().includes(term) ||
        category.slug.toLowerCase().includes(term);

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && category.is_active) ||
        (statusFilter === "inactive" && !category.is_active);

      return matchesSearch && matchesStatus;
    });
  }, [categories, search, statusFilter]);

  const totalProducts = categories.reduce(
    (sum, category) =>
      sum + (category.products?.[0]?.count ?? 0),
    0
  );

  const activeCategories = categories.filter(
    (category) => category.is_active
  ).length;

  const inactiveCategories = categories.length - activeCategories;

  const stats = [
    {
      title: "মোট ক্যাটাগরি",
      value: categories.length.toLocaleString("bn-BD"),
      icon: Tag,
      iconColor: "text-blue-600",
      iconBackground: "bg-blue-50",
    },
    {
      title: "সক্রিয় ক্যাটাগরি",
      value: activeCategories.toLocaleString("bn-BD"),
      icon: Eye,
      iconColor: "text-green-600",
      iconBackground: "bg-green-50",
    },
    {
      title: "নিষ্ক্রিয় ক্যাটাগরি",
      value: inactiveCategories.toLocaleString("bn-BD"),
      icon: EyeOff,
      iconColor: "text-gray-600",
      iconBackground: "bg-gray-100",
    },
    {
      title: "মোট পণ্য",
      value: totalProducts.toLocaleString("bn-BD"),
      icon: Package,
      iconColor: "text-purple-600",
      iconBackground: "bg-purple-50",
    },
  ];

  function updateField<K extends keyof CategoryForm>(
    field: K,
    value: CategoryForm[K]
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  function openCreateModal() {
    setEditingCategory(null);

    setForm({
      ...EMPTY_FORM,
      sort_order: String(categories.length),
    });

    setModalOpen(true);
  }

  function openEditModal(category: Category) {
    setEditingCategory(category);

    setForm({
      name_bn: category.name_bn,
      slug: category.slug,
      icon: category.icon ?? "",
      image_url: category.image_url ?? "",
      sort_order: String(category.sort_order),
      is_active: category.is_active,
    });

    setModalOpen(true);
  }

  async function saveCategory(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const name = form.name_bn.trim();
    const slug = form.slug.trim().toLowerCase();

    if (!name || !slug) {
      toast.error("ক্যাটাগরির নাম ও স্লাগ পূরণ করুন।");
      return;
    }

    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      toast.error(
        "স্লাগে শুধু ছোট হাতের ইংরেজি অক্ষর, সংখ্যা ও হাইফেন ব্যবহার করুন।"
      );
      return;
    }

    const sortOrder = Number(form.sort_order);

    if (!Number.isInteger(sortOrder) || sortOrder < 0) {
      toast.error("সঠিক প্রদর্শন ক্রম লিখুন।");
      return;
    }

    if (form.image_url.trim()) {
      try {
        const url = new URL(form.image_url.trim());

        if (!["https:", "http:"].includes(url.protocol)) {
          throw new Error();
        }
      } catch {
        toast.error("সঠিক ছবির URL লিখুন।");
        return;
      }
    }

    setSaving(true);

    try {
      const payload = {
        name_bn: name,
        slug,
        icon: form.icon.trim() || null,
        image_url: form.image_url.trim() || null,
        sort_order: sortOrder,
        is_active: form.is_active,
      };

      if (editingCategory) {
        const { error } = await supabase
          .from("categories")
          .update(payload)
          .eq("id", editingCategory.id);

        if (error) throw error;

        toast.success("ক্যাটাগরি সফলভাবে আপডেট হয়েছে।");
      } else {
        const { error } = await supabase
          .from("categories")
          .insert(payload);

        if (error) throw error;

        toast.success("নতুন ক্যাটাগরি তৈরি হয়েছে।");
      }

      setModalOpen(false);
      await loadCategories(true);
    } catch (err) {
      console.error("Category save failed:", err);

      toast.error(
        err instanceof Error
          ? err.message
          : "ক্যাটাগরি সংরক্ষণ করা যায়নি।"
      );
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(category: Category) {
    setUpdatingStatus(category.id);

    try {
      const { error } = await supabase
        .from("categories")
        .update({
          is_active: !category.is_active,
        })
        .eq("id", category.id);

      if (error) throw error;

      toast.success(
        category.is_active
          ? "ক্যাটাগরি নিষ্ক্রিয় করা হয়েছে।"
          : "ক্যাটাগরি সক্রিয় করা হয়েছে।"
      );

      await loadCategories(true);
    } catch (err) {
      console.error("Category status update failed:", err);
      toast.error("ক্যাটাগরির অবস্থা পরিবর্তন করা যায়নি।");
    } finally {
      setUpdatingStatus(null);
    }
  }

  async function deleteCategory(category: Category) {
    const productCount = category.products?.[0]?.count ?? 0;

    const message =
      productCount > 0
        ? `"${category.name_bn}" ক্যাটাগরিতে ${productCount.toLocaleString("bn-BD")}টি পণ্য রয়েছে। মুছে ফেললে পণ্যগুলোর ক্যাটাগরি সংযোগও মুছে যেতে পারে। আপনি কি নিশ্চিত?`
        : `"${category.name_bn}" ক্যাটাগরিটি মুছে ফেলতে চান? এই কাজটি ফিরিয়ে নেওয়া যাবে না।`;

    if (!window.confirm(message)) return;

    setDeleting(category.id);

    try {
      const { error } = await supabase
        .from("categories")
        .delete()
        .eq("id", category.id);

      if (error) throw error;

      toast.success("ক্যাটাগরি মুছে ফেলা হয়েছে।");
      await loadCategories(true);
    } catch (err) {
      console.error("Category deletion failed:", err);

      toast.error(
        err instanceof Error
          ? err.message
          : "ক্যাটাগরি মুছে ফেলা যায়নি।"
      );
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className="flex min-h-screen bg-gray-50">
      <AdminSidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((previous) => !previous)}
        mobileOpen={mobileSidebarOpen}
        onMobileClose={() => setMobileSidebarOpen(false)}
      />

      <main className="min-w-0 flex-1">
        <div className="space-y-6 p-4 pb-10 sm:p-6 lg:p-8">
        <AdminHeader
          title="ক্যাটাগরি ব্যবস্থাপনা"
          description="আপনার পণ্যের ক্যাটাগরিগুলো তৈরি করুন এবং পরিচালনা করুন।"
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                className="rounded-lg border bg-white p-2.5 text-gray-600 hover:bg-gray-50 lg:hidden"
                aria-label="মেনু খুলুন"
              >
                <Menu className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={() => void loadCategories(true)}
                disabled={refreshing}
                className="flex items-center gap-2 rounded-lg border bg-white px-3 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
                />
                <span className="hidden sm:inline">রিফ্রেশ</span>
              </button>

              <button
                type="button"
                onClick={openCreateModal}
                className="flex items-center gap-2 rounded-lg bg-primary px-3 py-2.5 text-sm font-medium text-white hover:opacity-90"
              >
                <Plus className="h-4 w-4" />
                নতুন ক্যাটাগরি
              </button>
            </div>
          }
        />

        <div className="space-y-6 p-4 sm:p-6 lg:p-8">
          {error && (
            <div className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-500" />
                <div>
                  <p className="font-medium text-red-800">
                    ক্যাটাগরির তথ্য লোড করা যায়নি
                  </p>
                  <p className="mt-1 break-words text-sm text-red-700">
                    {error}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void loadCategories()}
                className="shrink-0 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
              >
                আবার চেষ্টা করুন
              </button>
            </div>
          )}

          <AdminStats stats={stats} loading={loading} />

          {/* অনুসন্ধান ও ফিল্টার */}
          <div className="flex flex-col gap-3 rounded-xl border bg-white p-4 shadow-sm sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />

              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="নাম অথবা স্লাগ দিয়ে ক্যাটাগরি খুঁজুন..."
                className="w-full rounded-lg border py-2.5 pl-10 pr-4 text-sm outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border bg-white px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30"
            >
              <option value="all">সব ক্যাটাগরি</option>
              <option value="active">সক্রিয়</option>
              <option value="inactive">নিষ্ক্রিয়</option>
            </select>
          </div>

          {/* ক্যাটাগরি তালিকা */}
          <section className="overflow-hidden rounded-xl border bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-4">
              <div>
                <h2 className="font-semibold text-[#003135]">
                  সকল ক্যাটাগরি
                </h2>

                <p className="mt-1 text-xs text-gray-500">
                  মোট {categories.length.toLocaleString("bn-BD")}টির মধ্যে{" "}
                  {filteredCategories.length.toLocaleString("bn-BD")}টি দেখানো হচ্ছে
                </p>
              </div>

              <span className="rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-600">
                {filteredCategories.length.toLocaleString("bn-BD")}টি ফলাফল
              </span>
            </div>

            {loading ? (
              <div className="grid min-h-64 place-items-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : filteredCategories.length === 0 ? (
              <div className="p-12 text-center">
                <Tag className="mx-auto h-10 w-10 text-gray-300" />

                <p className="mt-3 font-medium text-gray-600">
                  কোনো ক্যাটাগরি পাওয়া যায়নি
                </p>

                <p className="mt-1 text-sm text-gray-400">
                  অন্য কিছু লিখে খুঁজুন অথবা নতুন ক্যাটাগরি তৈরি করুন।
                </p>

                {categories.length === 0 && (
                  <button
                    type="button"
                    onClick={openCreateModal}
                    className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white"
                  >
                    <Plus className="h-4 w-4" />
                    প্রথম ক্যাটাগরি তৈরি করুন
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[750px] text-left text-sm">
                  <thead className="bg-gray-50 text-gray-500">
                    <tr>
                      <th className="px-5 py-3 font-medium">
                        ক্যাটাগরি
                      </th>
                      <th className="px-4 py-3 font-medium">
                        স্লাগ
                      </th>
                      <th className="px-4 py-3 font-medium">
                        পণ্যের সংখ্যা
                      </th>
                      <th className="px-4 py-3 font-medium">
                        প্রদর্শন ক্রম
                      </th>
                      <th className="px-4 py-3 font-medium">
                        অবস্থা
                      </th>
                      <th className="px-4 py-3 font-medium">
                        কার্যক্রম
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y">
                    {filteredCategories.map((category) => (
                      <tr
                        key={category.id}
                        className="hover:bg-gray-50"
                      >
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            {category.image_url ? (
                              <img
                                src={category.image_url}
                                alt={category.name_bn}
                                className="h-12 w-12 rounded-lg border object-cover"
                              />
                            ) : (
                              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-gray-100 text-xl">
                                {category.icon || (
                                  <ImageIcon className="h-5 w-5 text-gray-400" />
                                )}
                              </div>
                            )}

                            <div>
                              <p className="font-semibold text-[#003135]">
                                {category.name_bn}
                              </p>

                              {category.icon && (
                                <p className="mt-1 text-xs text-gray-400">
                                  আইকন: {category.icon}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-4 text-gray-500">
                          {category.slug}
                        </td>

                        <td className="px-4 py-4">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
                            <Package className="h-3.5 w-3.5" />
                            {(category.products?.[0]?.count ?? 0).toLocaleString("bn-BD")}
                          </span>
                        </td>

                        <td className="px-4 py-4">
                          <span className="inline-flex items-center gap-1 text-gray-600">
                            <GripVertical className="h-4 w-4 text-gray-400" />
                            {category.sort_order.toLocaleString("bn-BD")}
                          </span>
                        </td>

                        <td className="px-4 py-4">
                          <button
                            type="button"
                            onClick={() => void toggleStatus(category)}
                            disabled={updatingStatus === category.id}
                            className={`rounded-full px-3 py-1 text-xs font-medium disabled:opacity-50 ${
                              category.is_active
                                ? "bg-green-100 text-green-700"
                                : "bg-gray-100 text-gray-600"
                            }`}
                          >
                            {updatingStatus === category.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : category.is_active ? (
                              "সক্রিয়"
                            ) : (
                              "নিষ্ক্রিয়"
                            )}
                          </button>
                        </td>

                        <td className="px-4 py-4">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditModal(category)}
                              title="সম্পাদনা করুন"
                              aria-label="ক্যাটাগরি সম্পাদনা করুন"
                              className="rounded-lg border p-2 text-blue-600 hover:bg-blue-50"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>

                            <button
                              type="button"
                              onClick={() => void deleteCategory(category)}
                              disabled={deleting === category.id}
                              title="মুছে ফেলুন"
                              aria-label="ক্যাটাগরি মুছে ফেলুন"
                              className="rounded-lg border p-2 text-red-600 hover:bg-red-50 disabled:opacity-50"
                            >
                              {deleting === category.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Trash2 className="h-4 w-4" />
                              )}
                            </button>
                          </div>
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
      </main>

      {/* নতুন / সম্পাদনা মডাল */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4 sm:p-6">
          <div className="my-auto w-full max-w-xl rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b p-5">
              <div>
                <h2 className="text-lg font-bold text-[#003135]">
                  {editingCategory
                    ? "ক্যাটাগরি সম্পাদনা"
                    : "নতুন ক্যাটাগরি তৈরি"}
                </h2>

                <p className="mt-1 text-xs text-gray-500">
                  ক্যাটাগরির তথ্য ও প্রদর্শনের সেটিংস নির্ধারণ করুন।
                </p>
              </div>

              <button
                type="button"
                onClick={() => setModalOpen(false)}
                disabled={saving}
                aria-label="বন্ধ করুন"
                className="rounded-lg p-2 hover:bg-gray-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={saveCategory} className="space-y-5 p-5">
              <div>
                <label className="mb-1.5 block text-sm font-medium">
                  ক্যাটাগরির নাম (বাংলা) *
                </label>

                <input
                  required
                  value={form.name_bn}
                  onChange={(e) =>
                    updateField("name_bn", e.target.value)
                  }
                  placeholder="যেমন: স্মার্টফোন"
                  className="w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium">
                  ক্যাটাগরি স্লাগ *
                </label>

                <input
                  required
                  value={form.slug}
                  onChange={(e) =>
                    updateField(
                      "slug",
                      e.target.value
                        .toLowerCase()
                        .replace(/\s+/g, "-")
                    )
                  }
                  placeholder="smartphones"
                  className="w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                />

                <p className="mt-1 text-xs text-gray-400">
                  ছোট হাতের ইংরেজি অক্ষর, সংখ্যা ও হাইফেন ব্যবহার করুন।
                  যেমন: smartphones
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium">
                  ক্যাটাগরি আইকন
                </label>

                <input
                  value={form.icon}
                  onChange={(e) =>
                    updateField("icon", e.target.value)
                  }
                  placeholder="📱 অথবা Smartphone"
                  className="w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                />

                <p className="mt-1 text-xs text-gray-400">
                  ইমোজি অথবা আইকনের নাম লিখতে পারেন।
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium">
                  ক্যাটাগরির ছবির URL
                </label>

                <input
                  type="url"
                  value={form.image_url}
                  onChange={(e) =>
                    updateField("image_url", e.target.value)
                  }
                  placeholder="https://example.com/category.jpg"
                  className="w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                />

                {form.image_url.trim() && (
                  <img
                    src={form.image_url}
                    alt="ক্যাটাগরির ছবির প্রিভিউ"
                    className="mt-3 h-24 w-24 rounded-lg border object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                    onLoad={(e) => {
                      e.currentTarget.style.display = "block";
                    }}
                  />
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium">
                  প্রদর্শন ক্রম
                </label>

                <input
                  type="number"
                  min="0"
                  step="1"
                  value={form.sort_order}
                  onChange={(e) =>
                    updateField("sort_order", e.target.value)
                  }
                  className="w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                />

                <p className="mt-1 text-xs text-gray-400">
                  কম সংখ্যার ক্যাটাগরি আগে দেখানো হবে।
                </p>
              </div>

              <label className="flex cursor-pointer items-center gap-3 rounded-lg border p-4">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) =>
                    updateField("is_active", e.target.checked)
                  }
                  className="h-4 w-4 accent-primary"
                />

                <span>
                  <span className="block text-sm font-medium">
                    ক্যাটাগরি সক্রিয় রাখুন
                  </span>

                  <span className="mt-1 block text-xs text-gray-500">
                    সক্রিয় থাকলে ওয়েবসাইটের পণ্য তালিকায় এই ক্যাটাগরি দেখানো হবে।
                  </span>
                </span>
              </label>

              <div className="flex flex-col-reverse justify-end gap-3 border-t pt-5 sm:flex-row">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  disabled={saving}
                  className="rounded-lg border px-5 py-2.5 text-sm font-medium hover:bg-gray-50 disabled:opacity-50"
                >
                  বাতিল
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}

                  {editingCategory
                    ? "পরিবর্তন সংরক্ষণ"
                    : "ক্যাটাগরি তৈরি করুন"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
