
import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  CalendarClock,
  CheckCircle2,
  Clock3,
  Edit2,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Tag,
  Trash2,
  X,
  XCircle,
  Megaphone,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/admin/promotions")({
  component: PromotionsPage,
});

type Campaign = {
  id: string;
  title_bn: string;
  subtitle_bn: string | null;
  badge_bn: string | null;
  image_url: string | null;
  cta_url: string | null;
  start_at: string | null;
  end_at: string | null;
  is_active: boolean;
  created_at: string;
};

type CampaignForm = {
  title_bn: string;
  subtitle_bn: string;
  badge_bn: string;
  image_url: string;
  cta_url: string;
  start_at: string;
  end_at: string;
  is_active: boolean;
};

type CampaignStatus = "Active" | "Scheduled" | "Expired" | "Inactive";

const emptyForm: CampaignForm = {
  title_bn: "",
  subtitle_bn: "",
  badge_bn: "",
  image_url: "",
  cta_url: "",
  start_at: "",
  end_at: "",
  is_active: true,
};

const formatDate = (value: string | null) => {
  if (!value) return "নির্ধারণ করা হয়নি";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "নির্ধারণ করা হয়নি";

  return date.toLocaleString("bn-BD", {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

const toLocalInput = (value: string | null) => {
  if (!value) return "";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const localDate = new Date(
    date.getTime() - date.getTimezoneOffset() * 60_000,
  );

  return localDate.toISOString().slice(0, 16);
};

const getCampaignStatus = (campaign: Campaign): CampaignStatus => {
  if (!campaign.is_active) return "Inactive";

  const now = Date.now();

  if (
    campaign.start_at &&
    new Date(campaign.start_at).getTime() > now
  ) {
    return "Scheduled";
  }

  if (
    campaign.end_at &&
    new Date(campaign.end_at).getTime() < now
  ) {
    return "Expired";
  }

  return "Active";
};

const statusLabels: Record<CampaignStatus, string> = {
  Active: "চলমান",
  Scheduled: "নির্ধারিত",
  Expired: "মেয়াদ শেষ",
  Inactive: "নিষ্ক্রিয়",
};

const statusStyles: Record<CampaignStatus, string> = {
  Active: "bg-emerald-50 text-emerald-700",
  Scheduled: "bg-blue-50 text-blue-700",
  Expired: "bg-gray-100 text-gray-600",
  Inactive: "bg-red-50 text-red-700",
};

function PromotionsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] =
    useState<Campaign | null>(null);
  const [form, setForm] = useState<CampaignForm>(emptyForm);

  const loadCampaigns = useCallback(async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const { data, error } = await supabase
        .from("campaigns")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;

      setCampaigns((data ?? []) as Campaign[]);
    } catch (error) {
      console.error("Campaign loading error:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "প্রমোশন লোড করা যায়নি।",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadCampaigns();
  }, [loadCampaigns]);

  const stats = useMemo(() => {
    const active = campaigns.filter(
      (campaign) => getCampaignStatus(campaign) === "Active",
    ).length;

    const scheduled = campaigns.filter(
      (campaign) => getCampaignStatus(campaign) === "Scheduled",
    ).length;

    const expired = campaigns.filter(
      (campaign) => getCampaignStatus(campaign) === "Expired",
    ).length;

    const inactive = campaigns.filter(
      (campaign) => getCampaignStatus(campaign) === "Inactive",
    ).length;

    return {
      total: campaigns.length,
      active,
      scheduled,
      expired,
      inactive,
    };
  }, [campaigns]);

  const filteredCampaigns = useMemo(() => {
    const term = search.trim().toLowerCase();

    return campaigns.filter((campaign) => {
      const matchesSearch =
        !term ||
        campaign.title_bn.toLowerCase().includes(term) ||
        (campaign.subtitle_bn ?? "").toLowerCase().includes(term) ||
        (campaign.badge_bn ?? "").toLowerCase().includes(term);

      const status = getCampaignStatus(campaign);

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && status === "Active") ||
        (statusFilter === "scheduled" && status === "Scheduled") ||
        (statusFilter === "expired" && status === "Expired") ||
        (statusFilter === "inactive" && status === "Inactive");

      return matchesSearch && matchesStatus;
    });
  }, [campaigns, search, statusFilter]);

  const updateForm = <K extends keyof CampaignForm>(
    key: K,
    value: CampaignForm[K],
  ) => {
    setForm((current) => ({
      ...current,
      [key]: value,
    }));
  };

  const openCreateModal = () => {
    setEditingCampaign(null);
    setForm({ ...emptyForm });
    setModalOpen(true);
  };

  const openEditModal = (campaign: Campaign) => {
    setEditingCampaign(campaign);

    setForm({
      title_bn: campaign.title_bn,
      subtitle_bn: campaign.subtitle_bn ?? "",
      badge_bn: campaign.badge_bn ?? "",
      image_url: campaign.image_url ?? "",
      cta_url: campaign.cta_url ?? "",
      start_at: toLocalInput(campaign.start_at),
      end_at: toLocalInput(campaign.end_at),
      is_active: campaign.is_active,
    });

    setModalOpen(true);
  };

  const closeModal = () => {
    if (saving) return;

    setModalOpen(false);
    setEditingCampaign(null);
    setForm({ ...emptyForm });
  };

  const isValidUrl = (value: string) => {
    if (!value.trim()) return true;

    try {
      const url = new URL(value);
      return url.protocol === "https:" || url.protocol === "http:";
    } catch {
      return false;
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const title = form.title_bn.trim();

    if (!title) {
      toast.error("প্রমোশনের শিরোনাম লিখুন।");
      return;
    }

    if (!isValidUrl(form.image_url)) {
      toast.error("সঠিক ছবি URL দিন। URL অবশ্যই http:// অথবা https:// দিয়ে শুরু হতে হবে।");
      return;
    }

    if (!isValidUrl(form.cta_url)) {
      toast.error("সঠিক লিংক দিন। URL অবশ্যই http:// অথবা https:// দিয়ে শুরু হতে হবে।");
      return;
    }

    const startAt = form.start_at ? new Date(form.start_at) : null;
    const endAt = form.end_at ? new Date(form.end_at) : null;

    if (
      startAt &&
      endAt &&
      endAt.getTime() <= startAt.getTime()
    ) {
      toast.error("শেষের তারিখ ও সময় শুরুর তারিখ ও সময়ের পরে হতে হবে।");
      return;
    }

    const payload = {
      title_bn: title,
      subtitle_bn: form.subtitle_bn.trim() || null,
      badge_bn: form.badge_bn.trim() || null,
      image_url: form.image_url.trim() || null,
      cta_url: form.cta_url.trim() || null,
      start_at: startAt ? startAt.toISOString() : null,
      end_at: endAt ? endAt.toISOString() : null,
      is_active: form.is_active,
    };

    setSaving(true);

    try {
      if (editingCampaign) {
        const { error } = await supabase
          .from("campaigns")
          .update(payload)
          .eq("id", editingCampaign.id);

        if (error) throw error;

        toast.success("প্রমোশন সফলভাবে আপডেট হয়েছে।");
      } else {
        const { error } = await supabase
          .from("campaigns")
          .insert(payload);

        if (error) throw error;

        toast.success("নতুন প্রমোশন সফলভাবে তৈরি হয়েছে।");
      }

      setModalOpen(false);
      setEditingCampaign(null);
      setForm({ ...emptyForm });

      await loadCampaigns(true);
    } catch (error) {
      console.error("Campaign save error:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "প্রমোশন সংরক্ষণ করা যায়নি।",
      );
    } finally {
      setSaving(false);
    }
  };

  const toggleCampaign = async (campaign: Campaign) => {
    setUpdatingId(campaign.id);

    try {
      const { error } = await supabase
        .from("campaigns")
        .update({ is_active: !campaign.is_active })
        .eq("id", campaign.id);

      if (error) throw error;

      toast.success(
        campaign.is_active
          ? "প্রমোশন নিষ্ক্রিয় করা হয়েছে।"
          : "প্রমোশন সক্রিয় করা হয়েছে।",
      );

      await loadCampaigns(true);
    } catch (error) {
      console.error("Campaign status error:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "প্রমোশনের অবস্থা পরিবর্তন করা যায়নি।",
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const deleteCampaign = async (campaign: Campaign) => {
    const confirmed = window.confirm(
      `আপনি কি "${campaign.title_bn}" প্রমোশনটি মুছে ফেলতে চান? এই কাজটি আর ফিরিয়ে আনা যাবে না।`,
    );

    if (!confirmed) return;

    setUpdatingId(campaign.id);

    try {
      const { error } = await supabase
        .from("campaigns")
        .delete()
        .eq("id", campaign.id);

      if (error) throw error;

      toast.success("প্রমোশন মুছে ফেলা হয়েছে।");
      await loadCampaigns(true);
    } catch (error) {
      console.error("Campaign delete error:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "প্রমোশন মুছে ফেলা যায়নি।",
      );
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      {/* শিরোনাম */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">
            প্রমোশন ব্যবস্থাপনা
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            ক্যাম্পেইন ব্যানার, প্রচারমূলক বার্তা এবং সময়সূচি পরিচালনা করুন।
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void loadCampaigns(true)}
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
            নতুন প্রমোশন তৈরি করুন
          </button>
        </div>
      </div>

      {/* পরিসংখ্যান */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="মোট প্রমোশন"
          value={stats.total.toLocaleString("bn-BD")}
          icon={<Megaphone size={20} />}
          iconClass="bg-blue-50 text-blue-600"
        />

        <StatCard
          title="বর্তমানে চলমান"
          value={stats.active.toLocaleString("bn-BD")}
          icon={<CheckCircle2 size={20} />}
          iconClass="bg-emerald-50 text-emerald-600"
        />

        <StatCard
          title="নির্ধারিত প্রমোশন"
          value={stats.scheduled.toLocaleString("bn-BD")}
          icon={<CalendarClock size={20} />}
          iconClass="bg-violet-50 text-violet-600"
        />

        <StatCard
          title="মেয়াদ শেষ / নিষ্ক্রিয়"
          value={(stats.expired + stats.inactive).toLocaleString("bn-BD")}
          icon={<XCircle size={20} />}
          iconClass="bg-amber-50 text-amber-600"
        />
      </div>

      {/* প্রমোশন তালিকা */}
      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="flex flex-col gap-4 border-b border-gray-100 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-semibold text-gray-900">
              সকল প্রমোশন
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              {filteredCampaigns.length.toLocaleString("bn-BD")}টি দেখানো হচ্ছে, মোট{" "}
              {campaigns.length.toLocaleString("bn-BD")}টি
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
                placeholder="প্রমোশন খুঁজুন..."
                className="w-full rounded-lg border border-gray-200 py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-gray-400 sm:w-64"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-gray-400"
            >
              <option value="all">সকল অবস্থা</option>
              <option value="active">চলমান</option>
              <option value="scheduled">নির্ধারিত</option>
              <option value="expired">মেয়াদ শেষ</option>
              <option value="inactive">নিষ্ক্রিয়</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="flex min-h-56 items-center justify-center gap-3 text-sm text-gray-500">
            <Loader2 size={20} className="animate-spin" />
            প্রমোশন লোড হচ্ছে...
          </div>
        ) : filteredCampaigns.length === 0 ? (
          <div className="flex min-h-56 flex-col items-center justify-center px-5 text-center">
            <Megaphone size={34} className="text-gray-300" />
            <p className="mt-3 font-medium text-gray-700">
              কোনো প্রমোশন পাওয়া যায়নি
            </p>
            <p className="mt-1 text-sm text-gray-500">
              নতুন প্রমোশন তৈরি করুন অথবা অন্য কিছু লিখে খুঁজুন।
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {filteredCampaigns.map((campaign) => {
              const status = getCampaignStatus(campaign);

              return (
                <div
                  key={campaign.id}
                  className="flex flex-col gap-4 p-5 transition hover:bg-gray-50/60 lg:flex-row lg:items-center"
                >
                  {/* ছবি */}
                  <div className="h-28 w-full shrink-0 overflow-hidden rounded-lg border border-gray-100 bg-gray-50 sm:w-44">
                    {campaign.image_url ? (
                      <img
                        src={campaign.image_url}
                        alt={campaign.title_bn}
                        className="h-full w-full object-cover"
                        onError={(event) => {
                          event.currentTarget.style.display = "none";
                        }}
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-gray-300">
                        <ImageIcon size={27} />
                        <span className="text-xs">ছবি নেই</span>
                      </div>
                    )}
                  </div>

                  {/* বিস্তারিত */}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-gray-900">
                        {campaign.title_bn}
                      </h3>

                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${statusStyles[status]}`}
                      >
                        {statusLabels[status]}
                      </span>
                    </div>

                    {campaign.subtitle_bn && (
                      <p className="mt-1 line-clamp-2 text-sm text-gray-500">
                        {campaign.subtitle_bn}
                      </p>
                    )}

                    {campaign.badge_bn && (
                      <span className="mt-2 inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-1 text-xs font-medium text-amber-700">
                        <Tag size={12} />
                        {campaign.badge_bn}
                      </span>
                    )}

                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-gray-500">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarClock size={14} />
                        শুরু: {formatDate(campaign.start_at)}
                      </span>

                      <span className="inline-flex items-center gap-1.5">
                        <Clock3 size={14} />
                        শেষ: {formatDate(campaign.end_at)}
                      </span>

                      {campaign.cta_url && (
                        <a
                          href={campaign.cta_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-blue-600 hover:underline"
                        >
                          প্রচারণার লিংক
                          <ExternalLink size={12} />
                        </a>
                      )}
                    </div>
                  </div>

                  {/* কার্যক্রম */}
                  <div className="flex shrink-0 items-center gap-2 lg:justify-end">
                    <button
                      type="button"
                      onClick={() => openEditModal(campaign)}
                      disabled={updatingId === campaign.id}
                      title="প্রমোশন সম্পাদনা"
                      aria-label="প্রমোশন সম্পাদনা"
                      className="rounded-lg border border-gray-200 p-2.5 text-gray-600 transition hover:bg-gray-100 disabled:opacity-50"
                    >
                      <Edit2 size={16} />
                    </button>

                    <button
                      type="button"
                      onClick={() => void toggleCampaign(campaign)}
                      disabled={updatingId === campaign.id}
                      title={
                        campaign.is_active
                          ? "প্রমোশন নিষ্ক্রিয় করুন"
                          : "প্রমোশন সক্রিয় করুন"
                      }
                      aria-label={
                        campaign.is_active
                          ? "প্রমোশন নিষ্ক্রিয় করুন"
                          : "প্রমোশন সক্রিয় করুন"
                      }
                      className={`rounded-lg border p-2.5 transition disabled:opacity-50 ${
                        campaign.is_active
                          ? "border-amber-200 text-amber-700 hover:bg-amber-50"
                          : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                      }`}
                    >
                      {updatingId === campaign.id ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : campaign.is_active ? (
                        <XCircle size={16} />
                      ) : (
                        <CheckCircle2 size={16} />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => void deleteCampaign(campaign)}
                      disabled={updatingId === campaign.id}
                      title="প্রমোশন মুছে ফেলুন"
                      aria-label="প্রমোশন মুছে ফেলুন"
                      className="rounded-lg border border-red-200 p-2.5 text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* নতুন / সম্পাদনা মডাল */}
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
                  {editingCampaign
                    ? "প্রমোশন সম্পাদনা"
                    : "নতুন প্রমোশন তৈরি করুন"}
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  প্রমোশনের তথ্য দিন এবং প্রদর্শনের সময় নির্ধারণ করুন।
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
              {/* শিরোনাম */}
              <div>
                <label
                  htmlFor="campaign-title"
                  className="mb-2 block text-sm font-medium text-gray-700"
                >
                  প্রমোশনের শিরোনাম *
                </label>
                <input
                  id="campaign-title"
                  required
                  value={form.title_bn}
                  onChange={(event) =>
                    updateForm("title_bn", event.target.value)
                  }
                  placeholder="প্রমোশনের শিরোনাম লিখুন"
                  className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gray-400"
                />
              </div>

              {/* বিবরণ */}
              <div>
                <label
                  htmlFor="campaign-subtitle"
                  className="mb-2 block text-sm font-medium text-gray-700"
                >
                  উপশিরোনাম / বিবরণ
                </label>
                <textarea
                  id="campaign-subtitle"
                  rows={3}
                  value={form.subtitle_bn}
                  onChange={(event) =>
                    updateForm("subtitle_bn", event.target.value)
                  }
                  placeholder="প্রমোশনের সংক্ষিপ্ত বিবরণ লিখুন"
                  className="w-full resize-none rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gray-400"
                />
              </div>

              {/* ব্যাজ */}
              <div>
                <label
                  htmlFor="campaign-badge"
                  className="mb-2 block text-sm font-medium text-gray-700"
                >
                  ব্যাজের লেখা
                </label>
                <input
                  id="campaign-badge"
                  value={form.badge_bn}
                  onChange={(event) =>
                    updateForm("badge_bn", event.target.value)
                  }
                  placeholder="যেমন: ঈদ অফার, সীমিত সময়"
                  className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gray-400"
                />
              </div>

              {/* ছবির লিংক */}
              <div>
                <label
                  htmlFor="campaign-image"
                  className="mb-2 block text-sm font-medium text-gray-700"
                >
                  প্রমোশনের ছবির লিংক
                </label>
                <input
                  id="campaign-image"
                  type="url"
                  value={form.image_url}
                  onChange={(event) =>
                    updateForm("image_url", event.target.value)
                  }
                  placeholder="https://example.com/campaign-banner.jpg"
                  className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gray-400"
                />

                {form.image_url && isValidUrl(form.image_url) && (
                  <div className="mt-3 overflow-hidden rounded-lg border border-gray-200 bg-gray-50">
                    <img
                      src={form.image_url}
                      alt="প্রমোশনের ছবির প্রিভিউ"
                      className="max-h-48 w-full object-contain"
                      onError={(event) => {
                        event.currentTarget.style.display = "none";
                      }}
                    />
                  </div>
                )}
              </div>

              {/* প্রচারণার লিংক */}
              <div>
                <label
                  htmlFor="campaign-cta"
                  className="mb-2 block text-sm font-medium text-gray-700"
                >
                  বাটনের লিংক
                </label>
                <input
                  id="campaign-cta"
                  type="url"
                  value={form.cta_url}
                  onChange={(event) =>
                    updateForm("cta_url", event.target.value)
                  }
                  placeholder="https://yourstore.com/products"
                  className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gray-400"
                />
                <p className="mt-1 text-xs text-gray-400">
                  গ্রাহক প্রমোশনে ক্লিক করলে এই লিংকে যাবেন।
                </p>
              </div>

              {/* সময়সূচি */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="campaign-start"
                    className="mb-2 block text-sm font-medium text-gray-700"
                  >
                    শুরুর তারিখ ও সময়
                  </label>
                  <input
                    id="campaign-start"
                    type="datetime-local"
                    value={form.start_at}
                    onChange={(event) =>
                      updateForm("start_at", event.target.value)
                    }
                    className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gray-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor="campaign-end"
                    className="mb-2 block text-sm font-medium text-gray-700"
                  >
                    শেষের তারিখ ও সময়
                  </label>
                  <input
                    id="campaign-end"
                    type="datetime-local"
                    value={form.end_at}
                    onChange={(event) =>
                      updateForm("end_at", event.target.value)
                    }
                    className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-gray-400"
                  />
                </div>
              </div>

              {/* সক্রিয় অবস্থা */}
              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-gray-200 p-4">
                <div>
                  <p className="text-sm font-medium text-gray-800">
                    প্রমোশন সক্রিয় রাখুন
                  </p>
                  <p className="mt-1 text-xs text-gray-500">
                    সক্রিয় থাকলে এবং নির্ধারিত সময়ের মধ্যে থাকলে প্রমোশনটি ওয়েবসাইটে দেখা যাবে।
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
                    : editingCampaign
                      ? "পরিবর্তন সংরক্ষণ করুন"
                      : "প্রমোশন তৈরি করুন"}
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
