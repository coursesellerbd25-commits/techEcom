
import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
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
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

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
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(
    null
  );
  const [form, setForm] = useState<CategoryForm>(EMPTY_FORM);

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  const loadCategories = useCallback(async () => {
    setLoading(true);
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
      setError(
        err instanceof Error
          ? err.message
          : "Could not load categories."
      );
    } finally {
      setLoading(false);
    }
  }, []);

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

  const summary = [
    {
      label: "Total categories",
      value: categories.length,
      icon: Tag,
      color: "text-blue-600",
      bg: "bg-blue-50",
    },
    {
      label: "Active categories",
      value: categories.filter((c) => c.is_active).length,
      icon: Eye,
      color: "text-green-600",
      bg: "bg-green-50",
    },
    {
      label: "Inactive categories",
      value: categories.filter((c) => !c.is_active).length,
      icon: EyeOff,
      color: "text-gray-600",
      bg: "bg-gray-100",
    },
    {
      label: "Products across categories",
      value: totalProducts,
      icon: Package,
      color: "text-purple-600",
      bg: "bg-purple-50",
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

  async function saveCategory(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const name = form.name_bn.trim();
    const slug = form.slug.trim().toLowerCase();

    if (!name || !slug) {
      toast.error("Category name and slug are required.");
      return;
    }

    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      toast.error(
        "Slug must contain lowercase English letters, numbers and hyphens."
      );
      return;
    }

    const sortOrder = Number(form.sort_order);

    if (!Number.isInteger(sortOrder) || sortOrder < 0) {
      toast.error("Please enter a valid display order.");
      return;
    }

    if (form.image_url.trim()) {
      try {
        const url = new URL(form.image_url.trim());

        if (!["https:", "http:"].includes(url.protocol)) {
          throw new Error();
        }
      } catch {
        toast.error("Please enter a valid image URL.");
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

        toast.success("Category updated successfully.");
      } else {
        const { error } = await supabase
          .from("categories")
          .insert(payload);

        if (error) throw error;

        toast.success("Category created successfully.");
      }

      setModalOpen(false);
      await loadCategories();
    } catch (err) {
      console.error("Category save failed:", err);
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not save category."
      );
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(category: Category) {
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
          ? "Category deactivated."
          : "Category activated."
      );

      await loadCategories();
    } catch (err) {
      console.error("Category status update failed:", err);
      toast.error("Could not update category status.");
    }
  }

  async function deleteCategory(category: Category) {
    const productCount = category.products?.[0]?.count ?? 0;

    const message =
      productCount > 0
        ? `"${category.name_bn}" has ${productCount} associated products. Deleting it will remove the category association from those products. Continue?`
        : `Delete "${category.name_bn}"? This action cannot be undone.`;

    if (!window.confirm(message)) return;

    setDeleting(category.id);

    try {
      const { error } = await supabase
        .from("categories")
        .delete()
        .eq("id", category.id);

      if (error) throw error;

      toast.success("Category deleted successfully.");
      await loadCategories();
    } catch (err) {
      console.error("Category deletion failed:", err);
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not delete category."
      );
    } finally {
      setDeleting(null);
    }
  }

  if (loading) {
    return (
      <div className="grid min-h-[70vh] place-items-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="grid min-h-[70vh] place-items-center p-5">
        <div className="max-w-md text-center">
          <AlertTriangle className="mx-auto h-10 w-10 text-red-500" />
          <h2 className="mt-3 font-semibold">
            Could not load categories
          </h2>
          <p className="mt-2 break-words text-sm text-gray-500">
            {error}
          </p>
          <button
            onClick={() => void loadCategories()}
            className="mt-5 rounded-lg bg-primary px-5 py-2.5 text-sm text-white"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 p-4 sm:p-6 lg:p-8">
      {/* Header */}
      <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#003135]">
            Category Management
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Organize and manage your product categories.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => void loadCategories()}
            className="flex items-center gap-2 rounded-lg border bg-white px-4 py-2.5 text-sm font-medium hover:bg-gray-50"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>

          <button
            onClick={openCreateModal}
            className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            Add Category
          </button>
        </div>
      </div>

      {/* Summary */}
      <div className="mb-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summary.map((item) => (
          <div
            key={item.label}
            className="rounded-xl border bg-white p-5 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm text-gray-500">{item.label}</p>
              <div className={`rounded-lg p-3 ${item.bg}`}>
                <item.icon className={`h-5 w-5 ${item.color}`} />
              </div>
            </div>

            <p className="mt-4 text-2xl font-bold text-[#003135]">
              {item.value.toLocaleString("en-BD")}
            </p>
          </div>
        ))}
      </div>

      {/* Search and filters */}
      <div className="mb-5 flex flex-col gap-3 rounded-xl border bg-white p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search categories by name or slug..."
            className="w-full rounded-lg border py-2.5 pl-10 pr-4 text-sm outline-none focus:ring-2 focus:ring-primary/30"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border bg-white px-4 py-2.5 text-sm"
        >
          <option value="all">All categories</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      {/* Categories table */}
      <section className="overflow-hidden rounded-xl border bg-white shadow-sm">
        <div className="border-b px-5 py-4">
          <h2 className="font-semibold text-[#003135]">
            All Categories
          </h2>
          <p className="mt-1 text-xs text-gray-500">
            Showing {filteredCategories.length} of {categories.length} categories
          </p>
        </div>

        {filteredCategories.length === 0 ? (
          <div className="p-12 text-center">
            <Tag className="mx-auto h-10 w-10 text-gray-300" />
            <p className="mt-3 font-medium text-gray-600">
              No categories found
            </p>
            <p className="mt-1 text-sm text-gray-400">
              Try another search or add a new category.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[750px] text-left text-sm">
              <thead className="bg-gray-50 text-gray-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">Slug</th>
                  <th className="px-4 py-3 font-medium">Products</th>
                  <th className="px-4 py-3 font-medium">Display order</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y">
                {filteredCategories.map((category) => (
                  <tr key={category.id} className="hover:bg-gray-50">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        {category.image_url ? (
                          <img
                            src={category.image_url}
                            alt={category.name_bn}
                            className="h-12 w-12 rounded-lg border object-cover"
                          />
                        ) : (
                          <div className="grid h-12 w-12 place-items-center rounded-lg bg-gray-100 text-xl">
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
                              Icon: {category.icon}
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
                        {category.products?.[0]?.count ?? 0}
                      </span>
                    </td>

                    <td className="px-4 py-4">
                      <span className="inline-flex items-center gap-1 text-gray-600">
                        <GripVertical className="h-4 w-4 text-gray-400" />
                        {category.sort_order}
                      </span>
                    </td>

                    <td className="px-4 py-4">
                      <button
                        onClick={() => void toggleStatus(category)}
                        className={`rounded-full px-3 py-1 text-xs font-medium ${
                          category.is_active
                            ? "bg-green-100 text-green-700"
                            : "bg-gray-100 text-gray-600"
                        }`}
                      >
                        {category.is_active ? "Active" : "Inactive"}
                      </button>
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => openEditModal(category)}
                          title="Edit category"
                          className="rounded-lg border p-2 text-blue-600 hover:bg-blue-50"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>

                        <button
                          onClick={() => void deleteCategory(category)}
                          disabled={deleting === category.id}
                          title="Delete category"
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

      {/* Create / Edit modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4 sm:p-6">
          <div className="my-auto w-full max-w-xl rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b p-5">
              <div>
                <h2 className="text-lg font-bold text-[#003135]">
                  {editingCategory ? "Edit Category" : "Add New Category"}
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  Configure category information and visibility.
                </p>
              </div>

              <button
                onClick={() => setModalOpen(false)}
                disabled={saving}
                className="rounded-lg p-2 hover:bg-gray-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={saveCategory} className="space-y-5 p-5">
              {/* Name */}
              <div>
                <label className="mb-1.5 block text-sm font-medium">
                  Category Name (Bangla) *
                </label>
                <input
                  required
                  value={form.name_bn}
                  onChange={(e) =>
                    updateField("name_bn", e.target.value)
                  }
                  placeholder="যেমন: স্মার্টফোন"
                  className="w-full rounded-lg border px-3 py-2.5 text-sm"
                />
              </div>

              {/* Slug */}
              <div>
                <label className="mb-1.5 block text-sm font-medium">
                  Category Slug *
                </label>
                <input
                  required
                  value={form.slug}
                  onChange={(e) =>
                    updateField(
                      "slug",
                      e.target.value.toLowerCase().replace(/\s+/g, "-")
                    )
                  }
                  placeholder="smartphones"
                  className="w-full rounded-lg border px-3 py-2.5 text-sm"
                />
                <p className="mt-1 text-xs text-gray-400">
                  Use lowercase English letters, numbers and hyphens.
                </p>
              </div>

              {/* Icon */}
              <div>
                <label className="mb-1.5 block text-sm font-medium">
                  Category Icon
                </label>
                <input
                  value={form.icon}
                  onChange={(e) => updateField("icon", e.target.value)}
                  placeholder="📱 or Smartphone"
                  className="w-full rounded-lg border px-3 py-2.5 text-sm"
                />
                <p className="mt-1 text-xs text-gray-400">
                  You can enter an emoji or an icon identifier.
                </p>
              </div>

              {/* Image */}
              <div>
                <label className="mb-1.5 block text-sm font-medium">
                  Category Image URL
                </label>
                <input
                  type="url"
                  value={form.image_url}
                  onChange={(e) =>
                    updateField("image_url", e.target.value)
                  }
                  placeholder="https://example.com/category.jpg"
                  className="w-full rounded-lg border px-3 py-2.5 text-sm"
                />

                {form.image_url && (
                  <img
                    src={form.image_url}
                    alt="Category preview"
                    className="mt-3 h-24 w-24 rounded-lg border object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                  />
                )}
              </div>

              {/* Display order */}
              <div>
                <label className="mb-1.5 block text-sm font-medium">
                  Display Order
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={form.sort_order}
                  onChange={(e) =>
                    updateField("sort_order", e.target.value)
                  }
                  className="w-full rounded-lg border px-3 py-2.5 text-sm"
                />
                <p className="mt-1 text-xs text-gray-400">
                  Lower numbers appear first.
                </p>
              </div>

              {/* Visibility */}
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
                    Active Category
                  </span>
                  <span className="mt-1 block text-xs text-gray-500">
                    Display this category on the public store.
                  </span>
                </span>
              </label>

              {/* Actions */}
              <div className="flex justify-end gap-3 border-t pt-5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  disabled={saving}
                  className="rounded-lg border px-5 py-2.5 text-sm font-medium hover:bg-gray-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  {editingCategory ? "Save Changes" : "Create Category"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
