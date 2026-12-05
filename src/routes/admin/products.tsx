
import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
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
  Menu,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

import AdminHeader from "@/components/admin/AdminHeader";
import AdminStats from "@/components/admin/AdminStats";
import AdminSidebar from "@/components/admin/AdminSidebar";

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
  product_images: {
    id: string;
    url: string;
    sort_order: number;
  }[];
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
  return new Intl.NumberFormat("bn-BD", {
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
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState("");

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState<string | null>(null);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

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
        err instanceof Error
          ? err.message
          : "পণ্যের তথ্য লোড করা যায়নি।"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
  if (!imageFile) {
    setImagePreview(form.image_url);
    return;
  }

  const previewUrl = URL.createObjectURL(imageFile);
  setImagePreview(previewUrl);

  return () => {
    URL.revokeObjectURL(previewUrl);
  };
}, [imageFile, form.image_url]);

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

  const summary = useMemo(
    () => ({
      total: products.length,
      active: products.filter((product) => product.is_active).length,
      lowStock: products.filter(
        (product) => product.stock_qty <= product.low_stock_threshold
      ).length,
      featured: products.filter((product) => product.is_featured).length,
    }),
    [products]
  );

  const statCards = [
    {
      title: "মোট পণ্য",
      value: summary.total,
      icon: Package,
      iconColor: "text-blue-600",
      iconBackground: "bg-blue-50",
    },
    {
      title: "সক্রিয় পণ্য",
      value: summary.active,
      icon: Tag,
      iconColor: "text-green-600",
      iconBackground: "bg-green-50",
    },
    {
      title: "স্বল্প মজুত",
      value: summary.lowStock,
      icon: AlertTriangle,
      iconColor: "text-amber-600",
      iconBackground: "bg-amber-50",
    },
    {
      title: "বিশেষ পণ্য",
      value: summary.featured,
      icon: Star,
      iconColor: "text-purple-600",
      iconBackground: "bg-purple-50",
    },
  ];

  function openCreateModal() {
    setEditingProduct(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
    setImageFile(null);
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
      original_price:
        product.original_price !== null
          ? String(product.original_price)
          : "",
      stock_qty: String(product.stock_qty),
      low_stock_threshold: String(product.low_stock_threshold),
      warranty_months:
        product.warranty_months !== null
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

  async function saveProduct(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!form.name_bn.trim() || !form.slug.trim()) {
      toast.error("পণ্যের নাম এবং স্লাগ আবশ্যক।");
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
      toast.error("মূল্য, মজুত এবং ওয়ারেন্টির সঠিক তথ্য দিন।");
      return;
    }

    if (originalPrice !== null && originalPrice < price) {
      toast.error("মূল মূল্য বিক্রয়মূল্যের চেয়ে কম হতে পারবে না।");
      return;
    }

    let parsedSpecs: unknown;

    try {
      parsedSpecs = JSON.parse(form.specs);

      if (!Array.isArray(parsedSpecs)) {
        toast.error("পণ্যের বৈশিষ্ট্যগুলো JSON Array আকারে দিতে হবে।");
        return;
      }
    } catch {
      toast.error("পণ্যের বৈশিষ্ট্যের JSON সঠিক নয়।");
      return;
    }

    if (imageFile) {
  const allowedTypes = ["image/png", "image/jpeg"];

  if (!allowedTypes.includes(imageFile.type)) {
    toast.error("শুধু PNG অথবা JPG ছবি আপলোড করুন।");
    return;
  }

  if (imageFile.size > 5 * 1024 * 1024) {
    toast.error("ছবির আকার সর্বোচ্চ ৫ MB হতে পারবে।");
    return;
  }
} else if (form.image_url.trim()) {
  try {
    const url = new URL(form.image_url.trim());

    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error();
    }
  } catch {
    toast.error("ছবির ঠিকানা সঠিক নয়।");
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
        throw new Error("সংরক্ষিত পণ্যের আইডি পাওয়া যায়নি।");
      }

      // পণ্যের আগের প্রধান ছবিটি পরিবর্তন করা হচ্ছে।
let imageUrlToSave = form.image_url.trim();

if (imageFile) {
  const extension =
    imageFile.type === "image/png" ? "png" : "jpg";

  const filePath = `${productId}/${crypto.randomUUID()}.${extension}`;

  const { error: uploadError } = await supabase.storage
    .from("product-images")
    .upload(filePath, imageFile, {
      contentType: imageFile.type,
      cacheControl: "3600",
      upsert: false,
    });

  if (uploadError) throw uploadError;

  const { data: publicUrlData } = supabase.storage
    .from("product-images")
    .getPublicUrl(filePath);

  imageUrlToSave = publicUrlData.publicUrl;
}

// Replace the previous product image record.
const { error: deleteImageError } = await supabase
  .from("product_images")
  .delete()
  .eq("product_id", productId);

if (deleteImageError) throw deleteImageError;

// Save the new public image URL.
if (imageUrlToSave) {
  const { error: imageError } = await supabase
    .from("product_images")
    .insert({
      product_id: productId,
      url: imageUrlToSave,
      alt: form.name_bn.trim(),
      sort_order: 0,
    });

  if (imageError) throw imageError;
}

      toast.success(
        editingProduct
          ? "পণ্যের তথ্য সফলভাবে আপডেট হয়েছে।"
          : "নতুন পণ্য সফলভাবে যুক্ত হয়েছে।"
      );

      setModalOpen(false);
      await loadData();
    } catch (err) {
      console.error("Product save failed:", err);

      toast.error(
        err instanceof Error
          ? err.message
          : "পণ্যের তথ্য সংরক্ষণ করা যায়নি।"
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteProduct(product: Product) {
    const confirmed = window.confirm(
      `"${product.name_bn}" পণ্যটি মুছে ফেলতে চান? এই কাজটি ফিরিয়ে নেওয়া যাবে না।`
    );

    if (!confirmed) return;

    setDeleting(product.id);

    try {
      const { error } = await supabase
        .from("products")
        .delete()
        .eq("id", product.id);

      if (error) throw error;

      toast.success("পণ্যটি সফলভাবে মুছে ফেলা হয়েছে।");
      await loadData();
    } catch (err) {
      console.error("Product deletion failed:", err);

      toast.error(
        err instanceof Error
          ? err.message
          : "পণ্যটি মুছে ফেলা যায়নি।"
      );
    } finally {
      setDeleting(null);
    }
  }

  async function toggleActive(product: Product) {
    setUpdatingStatus(product.id);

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
          ? "পণ্যটি নিষ্ক্রিয় করা হয়েছে।"
          : "পণ্যটি সক্রিয় করা হয়েছে।"
      );

      await loadData();
    } catch (err) {
      console.error("Product status update failed:", err);
      toast.error("পণ্যের অবস্থা পরিবর্তন করা যায়নি।");
    } finally {
      setUpdatingStatus(null);
    }
  }

  function getCategoryName(id: string | null) {
    return (
      categories.find((category) => category.id === id)?.name_bn ?? "—"
    );
  }

  function getBrandName(id: string | null) {
    return brands.find((brand) => brand.id === id)?.name ?? "—";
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
            title="পণ্য ব্যবস্থাপনা"
            description="পণ্যের তালিকা, মূল্য, মজুত এবং প্রদর্শনের অবস্থা পরিচালনা করুন।"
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
                  onClick={() => void loadData()}
                  disabled={loading}
                  className="flex items-center gap-2 rounded-lg border bg-background px-3 py-2.5 text-sm font-medium transition hover:bg-muted disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                  />
                  <span className="hidden sm:inline">রিফ্রেশ</span>
                </button>

                <button
                  type="button"
                  onClick={openCreateModal}
                  className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition hover:opacity-90"
                >
                  <Plus className="h-4 w-4" />
                  নতুন পণ্য
                </button>
              </>
            }
          />

          <AdminStats stats={statCards} loading={loading} />

          {/* অনুসন্ধান ও ফিল্টার */}
          <section className="flex flex-col gap-3 rounded-xl border bg-card p-4 md:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="পণ্যের নাম, মডেল অথবা স্লাগ দিয়ে খুঁজুন..."
                className="w-full rounded-lg border bg-background py-2.5 pl-10 pr-4 text-sm outline-none transition focus:ring-2 focus:ring-primary/30"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border bg-background px-4 py-2.5 text-sm"
            >
              <option value="all">সব ক্যাটাগরি</option>

              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name_bn}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border bg-background px-4 py-2.5 text-sm"
            >
              <option value="all">সব পণ্য</option>
              <option value="active">সক্রিয়</option>
              <option value="inactive">নিষ্ক্রিয়</option>
              <option value="low_stock">স্বল্প মজুত</option>
            </select>
          </section>

          {/* পণ্যের তালিকা */}
          <section className="overflow-hidden rounded-xl border bg-card shadow-sm">
            <div className="border-b px-5 py-4">
              <h2 className="font-semibold">সকল পণ্য</h2>

              <p className="mt-1 text-xs text-muted-foreground">
                {filteredProducts.length.toLocaleString("bn-BD")}টি দেখানো হচ্ছে,
                মোট {products.length.toLocaleString("bn-BD")}টি পণ্যের মধ্যে
              </p>
            </div>

            {loading ? (
              <div className="grid min-h-64 place-items-center">
                <div className="text-center">
                  <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
                  <p className="mt-3 text-sm text-muted-foreground">
                    পণ্যের তথ্য লোড হচ্ছে...
                  </p>
                </div>
              </div>
            ) : error ? (
              <div className="grid min-h-64 place-items-center p-6">
                <div className="max-w-md text-center">
                  <AlertTriangle className="mx-auto h-10 w-10 text-red-500" />

                  <h3 className="mt-3 font-semibold">
                    পণ্যের তথ্য লোড করা যায়নি
                  </h3>

                  <p className="mt-2 break-words text-sm text-muted-foreground">
                    {error}
                  </p>

                  <button
                    type="button"
                    onClick={() => void loadData()}
                    className="mt-5 rounded-lg bg-primary px-5 py-2.5 text-sm text-primary-foreground"
                  >
                    আবার চেষ্টা করুন
                  </button>
                </div>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="p-12 text-center">
                <Package className="mx-auto h-10 w-10 text-muted-foreground/40" />

                <p className="mt-3 font-medium text-muted-foreground">
                  কোনো পণ্য পাওয়া যায়নি
                </p>

                <p className="mt-1 text-sm text-muted-foreground">
                  অন্য কোনো শব্দ দিয়ে খুঁজুন অথবা নতুন পণ্য যুক্ত করুন।
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[950px] text-left text-sm">
                  <thead className="bg-muted/50 text-muted-foreground">
                    <tr>
                      <th className="px-5 py-3 font-medium">পণ্য</th>
                      <th className="px-4 py-3 font-medium">
                        ক্যাটাগরি / ব্র্যান্ড
                      </th>
                      <th className="px-4 py-3 font-medium">মূল্য</th>
                      <th className="px-4 py-3 font-medium">মজুত</th>
                      <th className="px-4 py-3 font-medium">অবস্থা</th>
                      <th className="px-4 py-3 font-medium">কার্যক্রম</th>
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
                        <tr
                          key={product.id}
                          className="transition hover:bg-muted/30"
                        >
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              {image?.url ? (
                                <img
                                  src={image.url}
                                  alt={product.name_bn}
                                  className="h-14 w-14 rounded-lg border object-cover"
                                />
                              ) : (
                                <div className="grid h-14 w-14 place-items-center rounded-lg bg-muted">
                                  <ImageIcon className="h-6 w-6 text-muted-foreground" />
                                </div>
                              )}

                              <div className="max-w-[220px]">
                                <p className="font-semibold">
                                  {product.name_bn}
                                </p>

                                <p className="mt-1 text-xs text-muted-foreground">
                                  {product.model || product.slug}
                                </p>

                                <div className="mt-1 flex flex-wrap gap-2">
                                  {product.is_featured && (
                                    <span className="text-[10px] font-medium text-purple-600">
                                      বিশেষ পণ্য
                                    </span>
                                  )}

                                  {product.is_best_seller && (
                                    <span className="text-[10px] font-medium text-amber-600">
                                      সর্বাধিক বিক্রিত
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-4">
                            <p>{getCategoryName(product.category_id)}</p>

                            <p className="mt-1 text-xs text-muted-foreground">
                              {getBrandName(product.brand_id)}
                            </p>
                          </td>

                          <td className="px-4 py-4">
                            <p className="font-semibold">
                              {formatCurrency(Number(product.price))}
                            </p>

                            {product.original_price !== null && (
                              <p className="mt-1 text-xs text-muted-foreground line-through">
                                {formatCurrency(
                                  Number(product.original_price)
                                )}
                              </p>
                            )}
                          </td>

                          <td className="px-4 py-4">
                            <span
                              className={`font-semibold ${
                                lowStock
                                  ? "text-red-600"
                                  : "text-green-600"
                              }`}
                            >
                              {product.stock_qty.toLocaleString("bn-BD")}
                            </span>

                            <p className="mt-1 text-xs text-muted-foreground">
                              সর্বনিম্ন:{" "}
                              {product.low_stock_threshold.toLocaleString(
                                "bn-BD"
                              )}
                            </p>
                          </td>

                          <td className="px-4 py-4">
                            <button
                              type="button"
                              onClick={() => void toggleActive(product)}
                              disabled={updatingStatus === product.id}
                              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium disabled:opacity-50 ${
                                product.is_active
                                  ? "bg-green-100 text-green-700"
                                  : "bg-muted text-muted-foreground"
                              }`}
                            >
                              {updatingStatus === product.id && (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              )}

                              {product.is_active ? "সক্রিয়" : "নিষ্ক্রিয়"}
                            </button>
                          </td>

                          <td className="px-4 py-4">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openEditModal(product)}
                                title="পণ্য সম্পাদনা"
                                aria-label="পণ্য সম্পাদনা"
                                className="rounded-lg border p-2 text-blue-600 transition hover:bg-blue-50"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>

                              <button
                                type="button"
                                onClick={() => void deleteProduct(product)}
                                disabled={deleting === product.id}
                                title="পণ্য মুছুন"
                                aria-label="পণ্য মুছুন"
                                className="rounded-lg border p-2 text-red-600 transition hover:bg-red-50 disabled:opacity-50"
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
        </div>
      </div>

      {/* পণ্য যুক্ত / সম্পাদনা মডাল */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4 sm:p-6">
          <div className="my-auto w-full max-w-3xl rounded-2xl bg-background shadow-xl">
            <div className="flex items-center justify-between border-b p-5">
              <div>
                <h2 className="text-lg font-bold">
                  {editingProduct ? "পণ্য সম্পাদনা" : "নতুন পণ্য যুক্ত করুন"}
                </h2>

                <p className="mt-1 text-xs text-muted-foreground">
                  পণ্যের বিবরণ, মূল্য এবং মজুতের তথ্য পূরণ করুন।
                </p>
              </div>

              <button
                type="button"
                onClick={() => setModalOpen(false)}
                disabled={saving}
                aria-label="বন্ধ করুন"
                className="rounded-lg p-2 transition hover:bg-muted disabled:opacity-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={saveProduct} className="space-y-6 p-5">
              {/* মৌলিক তথ্য */}
              <section>
                <h3 className="mb-4 font-semibold">মৌলিক তথ্য</h3>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-sm font-medium">
                      পণ্যের নাম (বাংলা) *
                    </label>

                    <input
                      required
                      value={form.name_bn}
                      onChange={(e) => {
                        const name = e.target.value;

                        updateField("name_bn", name);

                        if (!editingProduct) {
                          const generatedSlug = makeSlug(name);

                          // বাংলা নাম থেকে স্লাগ তৈরি না হলে
                          // ব্যবহারকারীর লেখা স্লাগ মুছে ফেলা হবে না।
                          if (generatedSlug) {
                            updateField("slug", generatedSlug);
                          }
                        }
                      }}
                      className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                      placeholder="পণ্যের নাম লিখুন"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      পণ্যের স্লাগ *
                    </label>

                    <input
                      required
                      value={form.slug}
                      onChange={(e) =>
                        updateField("slug", makeSlug(e.target.value))
                      }
                      className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                      placeholder="product-name"
                    />

                    <p className="mt-1 text-xs text-muted-foreground">
                      URL-এ ব্যবহারের জন্য ইংরেজি অক্ষর ও হাইফেন ব্যবহার করুন।
                    </p>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      মডেল
                    </label>

                    <input
                      value={form.model}
                      onChange={(e) => updateField("model", e.target.value)}
                      className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                      placeholder="পণ্যের মডেল"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      ক্যাটাগরি
                    </label>

                    <select
                      value={form.category_id}
                      onChange={(e) =>
                        updateField("category_id", e.target.value)
                      }
                      className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm"
                    >
                      <option value="">ক্যাটাগরি নির্বাচন করুন</option>

                      {categories.map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.name_bn}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      ব্র্যান্ড
                    </label>

                    <select
                      value={form.brand_id}
                      onChange={(e) =>
                        updateField("brand_id", e.target.value)
                      }
                      className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm"
                    >
                      <option value="">ব্র্যান্ড নির্বাচন করুন</option>

                      {brands.map((brand) => (
                        <option key={brand.id} value={brand.id}>
                          {brand.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-sm font-medium">
                      সংক্ষিপ্ত বিবরণ
                    </label>

                    <textarea
                      value={form.short_desc_bn}
                      onChange={(e) =>
                        updateField("short_desc_bn", e.target.value)
                      }
                      rows={2}
                      className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm"
                      placeholder="পণ্য সম্পর্কে সংক্ষিপ্ত বিবরণ..."
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-sm font-medium">
                      বিস্তারিত বিবরণ
                    </label>

                    <textarea
                      value={form.description_bn}
                      onChange={(e) =>
                        updateField("description_bn", e.target.value)
                      }
                      rows={4}
                      className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm"
                      placeholder="পণ্যের বিস্তারিত তথ্য লিখুন..."
                    />
                  </div>
                </div>
              </section>

              <div className="border-t" />

              {/* মূল্য ও মজুত */}
              <section>
                <h3 className="mb-4 font-semibold">মূল্য ও মজুত ব্যবস্থাপনা</h3>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      বিক্রয়মূল্য (টাকা) *
                    </label>

                    <input
                      required
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.price}
                      onChange={(e) => updateField("price", e.target.value)}
                      className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      মূল মূল্য (টাকা)
                    </label>

                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.original_price}
                      onChange={(e) =>
                        updateField("original_price", e.target.value)
                      }
                      className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      মজুতের পরিমাণ *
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
                      className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      সর্বনিম্ন মজুতসীমা
                    </label>

                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={form.low_stock_threshold}
                      onChange={(e) =>
                        updateField("low_stock_threshold", e.target.value)
                      }
                      className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium">
                      ওয়ারেন্টি (মাস)
                    </label>

                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={form.warranty_months}
                      onChange={(e) =>
                        updateField("warranty_months", e.target.value)
                      }
                      className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm"
                    />
                  </div>
                </div>
              </section>

              <div className="border-t" />

              {/* পণ্যের ছবি */}
<section>
  <h3 className="mb-4 font-semibold">পণ্যের ছবি</h3>

  <label className="mb-2 block text-sm font-medium">
    পণ্যের প্রধান ছবি
  </label>

  <div className="rounded-xl border-2 border-dashed border-border p-5">
    <input
      type="file"
      accept="image/png,image/jpeg,.png,.jpg,.jpeg"
      onChange={(event) => {
        const file = event.target.files?.[0];

        if (!file) return;

        const allowedTypes = ["image/png", "image/jpeg"];

        if (!allowedTypes.includes(file.type)) {
          toast.error("শুধু PNG অথবা JPG ছবি নির্বাচন করুন।");
          event.target.value = "";
          return;
        }

        if (file.size > 5 * 1024 * 1024) {
          toast.error("ছবির আকার সর্বোচ্চ ৫ MB হতে পারবে।");
          event.target.value = "";
          return;
        }

        setImageFile(file);
      }}
      className="block w-full text-sm file:mr-4 file:rounded-lg file:border-0 file:bg-primary file:px-4 file:py-2 file:font-medium file:text-primary-foreground hover:file:opacity-90"
    />

    <p className="mt-3 text-xs text-muted-foreground">
      PNG, JPG অথবা JPEG · সর্বোচ্চ ৫ MB
    </p>

    {imagePreview && (
      <div className="mt-5">
        <p className="mb-2 text-sm font-medium">
          ছবির প্রিভিউ
        </p>

        <div className="relative inline-block">
          <img
            src={imagePreview}
            alt="পণ্যের নমুনা ছবি"
            className="h-40 w-40 rounded-xl border bg-muted object-contain"
          />

          <button
            type="button"
            onClick={() => {
              setImageFile(null);
              updateField("image_url", "");
            }}
            className="absolute -right-2 -top-2 rounded-full bg-red-600 p-1.5 text-white shadow hover:bg-red-700"
            aria-label="ছবি সরান"
          >
            <X size={14} />
          </button>
        </div>

        {imageFile && (
          <p className="mt-2 text-xs text-muted-foreground">
            নির্বাচিত ফাইল: {imageFile.name}
          </p>
        )}
      </div>
    )}
  </div>

  <p className="mt-2 text-xs text-muted-foreground">
    একটি প্রধান ছবি আপলোড করা যাবে। নতুন ছবি নির্বাচন করলে
    আগের ছবিটি প্রতিস্থাপিত হবে।
  </p>
</section>

              <div className="border-t" />

              {/* পণ্যের বৈশিষ্ট্য */}
              <section>
                <h3 className="mb-2 font-semibold">পণ্যের বৈশিষ্ট্য</h3>

                <p className="mb-2 text-xs text-muted-foreground">
                  বৈশিষ্ট্যগুলো সঠিক JSON Array আকারে লিখুন।
                </p>

                <textarea
                  value={form.specs}
                  onChange={(e) => updateField("specs", e.target.value)}
                  rows={6}
                  className="w-full rounded-lg border bg-background px-3 py-2.5 font-mono text-xs"
                  placeholder={`[
  { "label": "Processor", "value": "Intel Core i5" },
  { "label": "RAM", "value": "8GB" }
]`}
                />
              </section>

              <div className="border-t" />

              {/* প্রদর্শনের সেটিংস */}
              <section>
                <h3 className="mb-4 font-semibold">পণ্যের প্রদর্শন সেটিংস</h3>

                <div className="grid gap-3 sm:grid-cols-3">
                  {[
                    {
                      field: "is_active" as const,
                      label: "সক্রিয় পণ্য",
                      description: "স্টোরে পণ্যটি দেখা যাবে",
                    },
                    {
                      field: "is_featured" as const,
                      label: "বিশেষ পণ্য",
                      description: "বিশেষ পণ্যের তালিকায় দেখান",
                    },
                    {
                      field: "is_best_seller" as const,
                      label: "সর্বাধিক বিক্রিত",
                      description: "সর্বাধিক বিক্রিত হিসেবে চিহ্নিত করুন",
                    },
                  ].map((item) => (
                    <label
                      key={item.field}
                      className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition hover:bg-muted/30"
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

                        <span className="mt-1 block text-xs text-muted-foreground">
                          {item.description}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              </section>

              {/* সংরক্ষণ ও বাতিল */}
              <div className="flex flex-wrap justify-end gap-3 border-t pt-5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  disabled={saving}
                  className="rounded-lg border px-5 py-2.5 text-sm font-medium transition hover:bg-muted disabled:opacity-50"
                >
                  বাতিল
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}

                  {editingProduct ? "পরিবর্তন সংরক্ষণ করুন" : "পণ্য যুক্ত করুন"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
