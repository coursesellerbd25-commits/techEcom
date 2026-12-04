
import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Package,
  RefreshCw,
  Loader2,
  X,
  Image as ImageIcon,
  AlertTriangle,
  Star,
  Tag,
  Save,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/admin/products")({
  component: AdminProducts,
});

type Product = {
  id: string;
  slug: string;
  category_id: string | null;
  brand_id: string | null;
  name_bn: string;
  model: string | null;
  short_desc_bn: string | null;
  description_bn: string | null;
  price: number;
  original_price: number | null;
  stock_qty: number;
  low_stock_threshold: number;
  warranty_months: number | null;
  specs: unknown;
  is_active: boolean;
  is_featured: boolean;
  is_best_seller: boolean;
  rating_avg: number;
  review_count: number;
  sold_count: number;
  created_at: string;
  product_images: { id: string; url: string; sort_order: number }[];
};

type Category = {
  id: string;
  name_bn: string;
};

type Brand = {
  id: string;
  name: string;
};

type ProductForm = {
  slug: string;
  category_id: string;
  brand_id: string;
  name_bn: string;
  model: string;
  short_desc_bn: string;
  description_bn: string;
  price: string;
  original_price: string;
  stock_qty: string;
  low_stock_threshold: string;
  warranty_months: string;
  image_url: string;
  specs: string;
  is_active: boolean;
  is_featured: boolean;
  is_best_seller: boolean;
};

const EMPTY_FORM: ProductForm = {
  slug: "",
  category_id: "",
  brand_id: "",
  name_bn: "",
  model: "",
  short_desc_bn: "",
  description_bn: "",
  price: "",
  original_price: "",
  stock_qty: "0",
  low_stock_threshold: "5",
  warranty_months: "",
  image_url: "",
  specs: "[]",
  is_active: true,
  is_featured: false,
  is_best_seller: false,
};

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: "BDT",
    maximumFractionDigits: 0,
  }).format(value);
}

function makeSlug(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function AdminProducts() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const [productsRes, categoriesRes, brandsRes] = await Promise.all([
        supabase
          .from("products")
          .select(`
            *,
            product_images (
              id,
              url,
              sort_order
            )
          `)
          .order("created_at", { ascending: false }),

        supabase
          .from("categories")
          .select("id, name_bn")
          .order("sort_order"),

        supabase
          .from("brands")
          .select("id, name")
          .order("name"),
      ]);

      if (productsRes.error) throw productsRes.error;
      if (categoriesRes.error) throw categoriesRes.error;
      if (brandsRes.error) throw brandsRes.error;

      setProducts((productsRes.data ?? []) as Product[]);
      setCategories(categoriesRes.data ?? []);
      setBrands(brandsRes.data ?? []);
    } catch (err) {
      console.error("Products loading failed:", err);
      setError(
        err instanceof Error ? err.message : "Could not load products."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase();

    return products.filter((product) => {
      const matchesSearch =
        !term ||
        product.name_bn.toLowerCase().includes(term) ||
        product.slug.toLowerCase().includes(term) ||
        (product.model ?? "").toLowerCase().includes(term);

      const matchesCategory =
        categoryFilter === "all" ||
        product.category_id === categoryFilter;

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && product.is_active) ||
        (statusFilter === "inactive" && !product.is_active) ||
        (statusFilter === "low_stock" &&
          product.stock_qty <= product.low_stock_threshold);

      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [products, search, categoryFilter, statusFilter]);

  const summary = [
    {
      label: "Total products",
      value: products.length,
      color: "text-blue-600",
      bg: "bg-blue-50",
      icon: Package,
    },
    {
      label: "Active products",
      value: products.filter((p) => p.is_active).length,
      color: "text-green-600",
      bg: "bg-green-50",
      icon: Tag,
    },
    {
      label: "Low stock",
      value: products.filter(
        (p) => p.stock_qty <= p.low_stock_threshold
      ).length,
      color: "text-amber-600",
      bg: "bg-amber-50",
      icon: AlertTriangle,
    },
    {
      label: "Featured",
      value: products.filter((p) => p.is_featured).length,
      color: "text-purple-600",
      bg: "bg-purple-50",
      icon: Star,
    },
  ];

  function openCreateModal() {
    setEditingProduct(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  function openEditModal(product: Product) {
    const firstImage = [...(product.product_images ?? [])].sort(
      (a, b) => a.sort_order - b.sort_order
    )[0];

    setEditingProduct(product);

    setForm({
      slug: product.slug,
      category_id: product.category_id ?? "",
      brand_id: product.brand_id ?? "",
      name_bn: product.name_bn,
      model: product.model ?? "",
      short_desc_bn: product.short_desc_bn ?? "",
      description_bn: product.description_bn ?? "",
      price: String(product.price),
      original_price: product.original_price
        ? String(product.original_price)
        : "",
      stock_qty: String(product.stock_qty),
      low_stock_threshold: String(product.low_stock_threshold),
      warranty_months: product.warranty_months
        ? String(product.warranty_months)
        : "",
      image_url: firstImage?.url ?? "",
      specs: JSON.stringify(product.specs ?? [], null, 2),
      is_active: product.is_active,
      is_featured: product.is_featured,
      is_best_seller: product.is_best_seller,
    });

    setModalOpen(true);
  }

  function updateField<K extends keyof ProductForm>(
    field: K,
    value: ProductForm[K]
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  async function saveProduct(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!form.name_bn.trim() || !form.slug.trim()) {
      toast.error("Product name and slug are required.");
      return;
    }

    const price = Number(form.price);
    const originalPrice = form.original_price
      ? Number(form.original_price)
      : null;
    const stock = Number(form.stock_qty);
    const threshold = Number(form.low_stock_threshold);
    const warranty = form.warranty_months
      ? Number(form.warranty_months)
      : null;

    if (
      !Number.isFinite(price) ||
      price < 0 ||
      (originalPrice !== null &&
        (!Number.isFinite(originalPrice) || originalPrice < 0)) ||
      !Number.isInteger(stock) ||
      stock < 0 ||
      !Number.isInteger(threshold) ||
      threshold < 0 ||
      (warranty !== null &&
        (!Number.isInteger(warranty) || warranty < 0))
    ) {
      toast.error("Please enter valid price, stock and warranty values.");
      return;
    }

    if (originalPrice !== null && originalPrice < price) {
      toast.error("Original price should not be lower than selling price.");
      return;
    }

    let parsedSpecs: unknown;

    try {
      parsedSpecs = JSON.parse(form.specs);
      if (!Array.isArray(parsedSpecs)) {
        toast.error("Specifications must be a JSON array.");
        return;
      }
    } catch {
      toast.error("Specifications contain invalid JSON.");
      return;
    }

    if (form.image_url.trim()) {
      try {
        const url = new URL(form.image_url.trim());
        if (url.protocol !== "https:" && url.protocol !== "http:") {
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
        slug: form.slug.trim(),
        category_id: form.category_id || null,
        brand_id: form.brand_id || null,
        name_bn: form.name_bn.trim(),
        model: form.model.trim() || null,
        short_desc_bn: form.short_desc_bn.trim() || null,
        description_bn: form.description_bn.trim() || null,
        price,
        original_price: originalPrice,
        stock_qty: stock,
        low_stock_threshold: threshold,
        warranty_months: warranty,
        specs: parsedSpecs,
        is_active: form.is_active,
        is_featured: form.is_featured,
        is_best_seller: form.is_best_seller,
        updated_at: new Date().toISOString(),
      };

      let productId = editingProduct?.id;

      if (editingProduct) {
        const { error } = await supabase
          .from("products")
          .update(payload)
          .eq("id", editingProduct.id);

        if (error) throw error;
      } else {
        const { data, error } = await supabase
          .from("products")
          .insert(payload)
          .select("id")
          .single();

        if (error) throw error;
        productId = data.id;
      }

      if (!productId) {
        throw new Error("Could not identify the saved product.");
      }

      // Replace the product's primary image URL.
      const { error: deleteImageError } = await supabase
        .from("product_images")
        .delete()
        .eq("product_id", productId);

      if (deleteImageError) throw deleteImageError;

      if (form.image_url.trim()) {
        const { error: imageError } = await supabase
          .from("product_images")
          .insert({
            product_id: productId,
            url: form.image_url.trim(),
            alt: form.name_bn.trim(),
            sort_order: 0,
          });

        if (imageError) throw imageError;
      }

      toast.success(
        editingProduct
          ? "Product updated successfully."
          : "Product created successfully."
      );

      setModalOpen(false);
      await loadData();
    } catch (err) {
      console.error("Product save failed:", err);
      toast.error(
        err instanceof Error ? err.message : "Could not save product."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteProduct(product: Product) {
    const confirmed = window.confirm(
      `Delete "${product.name_bn}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    setDeleting(product.id);

    try {
      const { error } = await supabase
        .from("products")
        .delete()
        .eq("id", product.id);

      if (error) throw error;

      toast.success("Product deleted successfully.");
      await loadData();
    } catch (err) {
      console.error("Product deletion failed:", err);
      toast.error(
        err instanceof Error ? err.message : "Could not delete product."
      );
    } finally {
      setDeleting(null);
    }
  }

  async function toggleActive(product: Product) {
    try {
      const { error } = await supabase
        .from("products")
        .update({
          is_active: !product.is_active,
          updated_at: new Date().toISOString(),
        })
        .eq("id", product.id);

      if (error) throw error;

      toast.success(
        product.is_active
          ? "Product deactivated."
          : "Product activated."
      );

      await loadData();
    } catch (err) {
      console.error("Product status update failed:", err);
      toast.error("Could not update product status.");
    }
  }

  function getCategoryName(id: string | null) {
    return categories.find((category) => category.id === id)?.name_bn ?? "—";
  }

  function getBrandName(id: string | null) {
    return brands.find((brand) => brand.id === id)?.name ?? "—";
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
          <h2 className="mt-3 font-semibold">Could not load products</h2>
          <p className="mt-2 break-words text-sm text-gray-500">{error}</p>
          <button
            onClick={() => void loadData()}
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
            Product Management
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage your store catalog, prices and inventory.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => void loadData()}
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
            Add Product
          </button>
        </div>
      </div>

      {/* Statistics */}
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

      {/* Filters */}
      <div className="mb-5 flex flex-col gap-3 rounded-xl border bg-white p-4 md:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products by name, model or slug..."
            className="w-full rounded-lg border py-2.5 pl-10 pr-4 text-sm outline-none focus:ring-2 focus:ring-primary/30"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-lg border bg-white px-4 py-2.5 text-sm"
        >
          <option value="all">All categories</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name_bn}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border bg-white px-4 py-2.5 text-sm"
        >
          <option value="all">All products</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="low_stock">Low stock</option>
        </select>
      </div>

      {/* Product table */}
      <section className="overflow-hidden rounded-xl border bg-white shadow-sm">
        <div className="border-b px-5 py-4">
          <h2 className="font-semibold text-[#003135]">All Products</h2>
          <p className="mt-1 text-xs text-gray-500">
            Showing {filteredProducts.length} of {products.length} products
          </p>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="p-12 text-center">
            <Package className="mx-auto h-10 w-10 text-gray-300" />
            <p className="mt-3 font-medium text-gray-600">
              No products found
            </p>
            <p className="mt-1 text-sm text-gray-400">
              Try another search or add a new product.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[950px] text-left text-sm">
              <thead className="bg-gray-50 text-gray-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Product</th>
                  <th className="px-4 py-3 font-medium">Category / Brand</th>
                  <th className="px-4 py-3 font-medium">Price</th>
                  <th className="px-4 py-3 font-medium">Stock</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y">
                {filteredProducts.map((product) => {
                  const image = [...(product.product_images ?? [])].sort(
                    (a, b) => a.sort_order - b.sort_order
                  )[0];

                  const lowStock =
                    product.stock_qty <= product.low_stock_threshold;

                  return (
                    <tr key={product.id} className="hover:bg-gray-50">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          {image?.url ? (
                            <img
                              src={image.url}
                              alt={product.name_bn}
                              className="h-14 w-14 rounded-lg border object-cover"
                            />
                          ) : (
                            <div className="grid h-14 w-14 place-items-center rounded-lg bg-gray-100">
                              <ImageIcon className="h-6 w-6 text-gray-400" />
                            </div>
                          )}

                          <div className="max-w-[220px]">
                            <p className="font-semibold text-[#003135]">
                              {product.name_bn}
                            </p>
                            <p className="mt-1 text-xs text-gray-400">
                              {product.model || product.slug}
                            </p>

                            <div className="mt-1 flex gap-1">
                              {product.is_featured && (
                                <span className="text-[10px] text-purple-600">
                                  Featured
                                </span>
                              )}
                              {product.is_best_seller && (
                                <span className="text-[10px] text-amber-600">
                                  Best seller
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <p>{getCategoryName(product.category_id)}</p>
                        <p className="mt-1 text-xs text-gray-400">
                          {getBrandName(product.brand_id)}
                        </p>
                      </td>

                      <td className="px-4 py-4">
                        <p className="font-semibold">
                          {formatCurrency(Number(product.price))}
                        </p>
                        {product.original_price && (
                          <p className="mt-1 text-xs text-gray-400 line-through">
                            {formatCurrency(Number(product.original_price))}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-4">
                        <span
                          className={`font-semibold ${
                            lowStock ? "text-red-600" : "text-green-600"
                          }`}
                        >
                          {product.stock_qty}
                        </span>
                        <p className="mt-1 text-xs text-gray-400">
                          Threshold: {product.low_stock_threshold}
                        </p>
                      </td>

                      <td className="px-4 py-4">
                        <button
                          onClick={() => void toggleActive(product)}
                          className={`rounded-full px-3 py-1 text-xs font-medium ${
                            product.is_active
                              ? "bg-green-100 text-green-700"
                              : "bg-gray-100 text-gray-600"
                          }`}
                        >
                          {product.is_active ? "Active" : "Inactive"}
                        </button>
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => openEditModal(product)}
                            title="Edit product"
                            className="rounded-lg border p-2 text-blue-600 hover:bg-blue-50"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>

                          <button
                            onClick={() => void deleteProduct(product)}
                            disabled={deleting === product.id}
                            title="Delete product"
                            className="rounded-lg border p-2 text-red-600 hover:bg-red-50 disabled:opacity-50"
                          >
                            {deleting === product.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Trash2 className="h-4 w-4" />
                            )}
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

      {/* Add / Edit modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4 sm:p-6">
          <div className="my-auto w-full max-w-3xl rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b p-5">
              <div>
                <h2 className="text-lg font-bold text-[#003135]">
                  {editingProduct ? "Edit Product" : "Add New Product"}
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  Enter product information and inventory details.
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

            <form onSubmit={saveProduct} className="space-y-6 p-5">
              {/* Basic information */}
              <section>
                <h3 className="mb-4 font-semibold text-[#003135]">
                  Basic Information
                </h3>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-sm font-medium">
                      Product Name (Bangla) *
                    </label>
                    <input
                      required
                      value={form.name_bn}
                      onChange={(e) => {
                        updateField("name_bn", e.target.value);
                        if (!editingProduct) {
                          updateField("slug", makeSlug(e.target.value));
                        }
                      }}
                      className="w-full rounded-lg border px-3 py-2.5 text-sm"
                      placeholder="পণ্যের নাম"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      Product Slug *
                    </label>
                    <input
                      required
                      value={form.slug}
                      onChange={(e) =>
                        updateField("slug", makeSlug(e.target.value))
                      }
                      className="w-full rounded-lg border px-3 py-2.5 text-sm"
                      placeholder="product-name"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      Model
                    </label>
                    <input
                      value={form.model}
                      onChange={(e) => updateField("model", e.target.value)}
                      className="w-full rounded-lg border px-3 py-2.5 text-sm"
                      placeholder="Product model"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      Category
                    </label>
                    <select
                      value={form.category_id}
                      onChange={(e) =>
                        updateField("category_id", e.target.value)
                      }
                      className="w-full rounded-lg border bg-white px-3 py-2.5 text-sm"
                    >
                      <option value="">Select category</option>
                      {categories.map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.name_bn}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      Brand
                    </label>
                    <select
                      value={form.brand_id}
                      onChange={(e) =>
                        updateField("brand_id", e.target.value)
                      }
                      className="w-full rounded-lg border bg-white px-3 py-2.5 text-sm"
                    >
                      <option value="">Select brand</option>
                      {brands.map((brand) => (
                        <option key={brand.id} value={brand.id}>
                          {brand.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-sm font-medium">
                      Short Description
                    </label>
                    <textarea
                      value={form.short_desc_bn}
                      onChange={(e) =>
                        updateField("short_desc_bn", e.target.value)
                      }
                      rows={2}
                      className="w-full rounded-lg border px-3 py-2.5 text-sm"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-sm font-medium">
                      Full Description
                    </label>
                    <textarea
                      value={form.description_bn}
                      onChange={(e) =>
                        updateField("description_bn", e.target.value)
                      }
                      rows={4}
                      className="w-full rounded-lg border px-3 py-2.5 text-sm"
                    />
                  </div>
                </div>
              </section>

              <div className="border-t" />

              {/* Pricing */}
              <section>
                <h3 className="mb-4 font-semibold text-[#003135]">
                  Pricing & Inventory
                </h3>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      Selling Price (BDT) *
                    </label>
                    <input
                      required
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.price}
                      onChange={(e) => updateField("price", e.target.value)}
                      className="w-full rounded-lg border px-3 py-2.5 text-sm"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      Original Price (BDT)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.original_price}
                      onChange={(e) =>
                        updateField("original_price", e.target.value)
                      }
                      className="w-full rounded-lg border px-3 py-2.5 text-sm"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      Stock Quantity *
                    </label>
                    <input
                      required
                      type="number"
                      min="0"
                      step="1"
                      value={form.stock_qty}
                      onChange={(e) =>
                        updateField("stock_qty", e.target.value)
                      }
                      className="w-full rounded-lg border px-3 py-2.5 text-sm"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      Low Stock Threshold
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={form.low_stock_threshold}
                      onChange={(e) =>
                        updateField("low_stock_threshold", e.target.value)
                      }
                      className="w-full rounded-lg border px-3 py-2.5 text-sm"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      Warranty (Months)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={form.warranty_months}
                      onChange={(e) =>
                        updateField("warranty_months", e.target.value)
                      }
                      className="w-full rounded-lg border px-3 py-2.5 text-sm"
                    />
                  </div>
                </div>
              </section>

              <div className="border-t" />

              {/* Image */}
              <section>
                <h3 className="mb-4 font-semibold text-[#003135]">
                  Product Image
                </h3>

                <label className="mb-1.5 block text-sm font-medium">
                  Primary Image URL
                </label>

                <input
                  type="url"
                  value={form.image_url}
                  onChange={(e) =>
                    updateField("image_url", e.target.value)
                  }
                  className="w-full rounded-lg border px-3 py-2.5 text-sm"
                  placeholder="https://example.com/product.jpg"
                />

                {form.image_url && (
                  <div className="mt-3">
                    <img
                      src={form.image_url}
                      alt="Product preview"
                      className="h-32 w-32 rounded-lg border object-cover"
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />
                  </div>
                )}

                <p className="mt-2 text-xs text-gray-400">
                  This version manages one primary image. Additional product
                  images can be added in a later update.
                </p>
              </section>

              <div className="border-t" />

              {/* Specifications */}
              <section>
                <h3 className="mb-2 font-semibold text-[#003135]">
                  Product Specifications
                </h3>

                <p className="mb-2 text-xs text-gray-500">
                  Enter specifications as a valid JSON array.
                </p>

                <textarea
                  value={form.specs}
                  onChange={(e) => updateField("specs", e.target.value)}
                  rows={6}
                  className="w-full rounded-lg border px-3 py-2.5 font-mono text-xs"
                  placeholder={`[
  { "label": "Processor", "value": "Intel Core i5" },
  { "label": "RAM", "value": "8GB" }
]`}
                />
              </section>

              <div className="border-t" />

              {/* Visibility */}
              <section>
                <h3 className="mb-4 font-semibold text-[#003135]">
                  Product Visibility
                </h3>

                <div className="grid gap-3 sm:grid-cols-3">
                  {[
                    {
                      field: "is_active" as const,
                      label: "Active product",
                      description: "Visible in the store",
                    },
                    {
                      field: "is_featured" as const,
                      label: "Featured product",
                      description: "Show in featured sections",
                    },
                    {
                      field: "is_best_seller" as const,
                      label: "Best seller",
                      description: "Mark as a best seller",
                    },
                  ].map((item) => (
                    <label
                      key={item.field}
                      className="flex cursor-pointer items-start gap-3 rounded-lg border p-3"
                    >
                      <input
                        type="checkbox"
                        checked={form[item.field]}
                        onChange={(e) =>
                          updateField(item.field, e.target.checked)
                        }
                        className="mt-1 h-4 w-4 accent-primary"
                      />
                      <span>
                        <span className="block text-sm font-medium">
                          {item.label}
                        </span>
                        <span className="mt-1 block text-xs text-gray-500">
                          {item.description}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              </section>

              {/* Actions */}
              <div className="flex flex-wrap justify-end gap-3 border-t pt-5">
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
                  {editingProduct ? "Save Changes" : "Create Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
