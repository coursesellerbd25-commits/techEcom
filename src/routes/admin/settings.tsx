
import { createFileRoute } from "@tanstack/react-router";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import {
  Settings,
  Truck,
  CreditCard,
  MapPin,
  Save,
  RotateCcw,
  Loader2,
  Phone,
  Mail,
  CheckCircle2,
  Menu,
  Wallet,
  Gift,
  Banknote,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

import { AdminHeader } from "@/components/admin/AdminHeader";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { AdminStats } from "@/components/admin/AdminStats";

export const Route = createFileRoute("/admin/settings")({
  component: SettingsPage,
});

type DeliverySettings = {
  inside_dhaka_fee: number;
  outside_dhaka_fee: number;
  free_delivery_min: number;
  dhaka_estimate_hours: number;
  outside_estimate_hours: number;
};

type ContactSettings = {
  phone: string;
  email: string;
  address: string;
};

type SettingsForm = {
  delivery: DeliverySettings;
  bkash_number: string;
  nagad_number: string;
  contact: ContactSettings;
};

type SettingRow = {
  key: string;
  value: unknown;
};

const defaultForm: SettingsForm = {
  delivery: {
    inside_dhaka_fee: 80,
    outside_dhaka_fee: 150,
    free_delivery_min: 5000,
    dhaka_estimate_hours: 48,
    outside_estimate_hours: 72,
  },
  bkash_number: "",
  nagad_number: "",
  contact: {
    phone: "",
    email: "",
    address: "",
  },
};

function SettingsPage() {
  const queryClient = useQueryClient();

  const [form, setForm] = useState<SettingsForm>(defaultForm);
  const [hasChanges, setHasChanges] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const settingsQuery = useQuery({
    queryKey: ["admin-store-settings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("settings")
        .select("key, value");

      if (error) throw error;

      return (data ?? []) as SettingRow[];
    },
  });

  const getFormFromSettings = (
    rows: SettingRow[] | undefined
  ): SettingsForm => {
    if (!rows) return defaultForm;

    const values = new Map(rows.map((item) => [item.key, item.value]));

    const delivery = (values.get("delivery") ?? {}) as Partial<DeliverySettings>;
    const bkash = (values.get("bkash") ?? {}) as {
      number?: string | null;
    };
    const nagad = (values.get("nagad") ?? {}) as {
      number?: string | null;
    };
    const contact = (values.get("contact") ?? {}) as Partial<ContactSettings>;

    return {
      delivery: {
        ...defaultForm.delivery,
        ...delivery,
      },
      bkash_number: bkash.number ?? "",
      nagad_number: nagad.number ?? "",
      contact: {
        ...defaultForm.contact,
        ...contact,
      },
    };
  };

  useEffect(() => {
    if (!settingsQuery.data) return;

    setForm(getFormFromSettings(settingsQuery.data));
    setHasChanges(false);
  }, [settingsQuery.data]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const delivery = {
        inside_dhaka_fee: Number(form.delivery.inside_dhaka_fee),
        outside_dhaka_fee: Number(form.delivery.outside_dhaka_fee),
        free_delivery_min: Number(form.delivery.free_delivery_min),
        dhaka_estimate_hours: Number(form.delivery.dhaka_estimate_hours),
        outside_estimate_hours: Number(form.delivery.outside_estimate_hours),
      };

      if (
        Object.values(delivery).some(
          (value) => !Number.isFinite(value) || value < 0
        )
      ) {
        throw new Error("সঠিক শূন্য বা তার বেশি ডেলিভারি মান লিখুন।");
      }

      if (
        form.contact.email.trim() &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.contact.email.trim())
      ) {
        throw new Error("সঠিক ইমেইল ঠিকানা লিখুন।");
      }

      const payload = [
        {
          key: "delivery",
          value: delivery,
        },
        {
          key: "bkash",
          value: {
            number: form.bkash_number.trim() || null,
          },
        },
        {
          key: "nagad",
          value: {
            number: form.nagad_number.trim() || null,
          },
        },
        {
          key: "contact",
          value: {
            phone: form.contact.phone.trim() || null,
            email: form.contact.email.trim() || null,
            address: form.contact.address.trim() || null,
          },
        },
      ];

      const { error } = await supabase
        .from("settings")
        .upsert(
          payload.map((item) => ({
            ...item,
            updated_at: new Date().toISOString(),
          })),
          { onConflict: "key" }
        );

      if (error) throw error;
    },

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["admin-store-settings"],
      });

      setHasChanges(false);
      toast.success("স্টোরের সেটিংস সফলভাবে সংরক্ষণ করা হয়েছে।");
    },

    onError: (error) => {
      toast.error(error.message || "সেটিংস সংরক্ষণ করা যায়নি।");
    },
  });

  const updateDelivery = (
    field: keyof DeliverySettings,
    value: string
  ) => {
    setForm((current) => ({
      ...current,
      delivery: {
        ...current.delivery,
        [field]: value === "" ? 0 : Number(value),
      },
    }));

    setHasChanges(true);
  };

  const updateContact = (
    field: keyof ContactSettings,
    value: string
  ) => {
    setForm((current) => ({
      ...current,
      contact: {
        ...current.contact,
        [field]: value,
      },
    }));

    setHasChanges(true);
  };

  const updatePaymentNumber = (
    field: "bkash_number" | "nagad_number",
    value: string
  ) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));

    setHasChanges(true);
  };

  const resetForm = () => {
    setForm(getFormFromSettings(settingsQuery.data));
    setHasChanges(false);
    toast.info("পরিবর্তনগুলো বাতিল করা হয়েছে।");
  };

  const handleSave = () => {
    saveMutation.mutate();
  };

  const stats = [
    {
      title: "ঢাকার ভেতরে ডেলিভারি",
      value: `৳${form.delivery.inside_dhaka_fee}`,
      icon: <Truck size={20} />,
      description: "প্রতি অর্ডারে ডেলিভারি চার্জ",
      iconColor: "text-blue-600",
      iconBackground: "bg-blue-100",
    },
    {
      title: "ঢাকার বাইরে ডেলিভারি",
      value: `৳${form.delivery.outside_dhaka_fee}`,
      icon: <MapPin size={20} />,
      description: "প্রতি অর্ডারে ডেলিভারি চার্জ",
      iconColor: "text-purple-600",
      iconBackground: "bg-purple-100",
    },
    {
      title: "ফ্রি ডেলিভারি",
      value: `৳${form.delivery.free_delivery_min}`,
      icon: <Gift size={20} />,
      description: "ন্যূনতম অর্ডারের পরিমাণ",
      iconColor: "text-green-600",
      iconBackground: "bg-green-100",
    },
    {
      title: "পেমেন্ট মাধ্যম",
      value: [
        form.bkash_number ? "বিকাশ" : null,
        form.nagad_number ? "নগদ" : null,
      ]
        .filter(Boolean)
        .join(" ও ") || "সেট করা নেই",
      icon: <Wallet size={20} />,
      description: "কনফিগার করা মোবাইল পেমেন্ট",
      iconColor: "text-orange-600",
      iconBackground: "bg-orange-100",
    },
  ];

  if (settingsQuery.isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="mr-2 animate-spin text-muted-foreground" size={22} />
        <span className="text-sm text-muted-foreground">
          স্টোরের সেটিংস লোড হচ্ছে...
        </span>
      </div>
    );
  }

  if (settingsQuery.isError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <div className="w-full max-w-md rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
          <p className="font-semibold">
            স্টোরের সেটিংস লোড করা যায়নি।
          </p>

          <p className="mt-2">{settingsQuery.error.message}</p>

          <button
            type="button"
            onClick={() => settingsQuery.refetch()}
            className="mt-4 rounded-lg bg-red-600 px-4 py-2 font-medium text-white hover:bg-red-700"
          >
            আবার চেষ্টা করুন
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <AdminSidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((value) => !value)}
        mobileOpen={mobileSidebarOpen}
        onMobileClose={() => setMobileSidebarOpen(false)}
      />

      <main
        className={`min-h-screen transition-all duration-300 ${
          sidebarCollapsed ? "lg:ml-20" : "lg:ml-64"
        }`}
      >
        <div className="space-y-6 p-4 pb-10 sm:p-6 lg:p-8">
          <AdminHeader
            title="স্টোর সেটিংস"
            description="ডেলিভারি চার্জ, পেমেন্ট নম্বর এবং স্টোরের যোগাযোগের তথ্য পরিচালনা করুন।"
            actions={
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(true)}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg border hover:bg-accent lg:hidden"
                  aria-label="মেনু খুলুন"
                >
                  <Menu size={19} />
                </button>

                <button
                  type="button"
                  onClick={resetForm}
                  disabled={!hasChanges || saveMutation.isPending}
                  className="inline-flex items-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium transition hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50 sm:px-4"
                >
                  <RotateCcw size={16} />
                  <span className="hidden sm:inline">বাতিল</span>
                </button>

                <button
                  type="button"
                  onClick={handleSave}
                  disabled={!hasChanges || saveMutation.isPending}
                  className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50 sm:px-5"
                >
                  {saveMutation.isPending ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <Save size={16} />
                  )}
                  <span>সংরক্ষণ</span>
                </button>
              </div>
            }
          />

          <AdminStats stats={stats} loading={settingsQuery.isLoading} />

          {hasChanges ? (
            <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              আপনার কিছু পরিবর্তন এখনো সংরক্ষণ করা হয়নি।
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <CheckCircle2 size={15} className="text-green-600" />
              সব সেটিংস হালনাগাদ রয়েছে।
            </div>
          )}

          {/* ডেলিভারি সেটিংস */}
          <section className="overflow-hidden rounded-xl border bg-card">
            <div className="flex items-center gap-3 border-b px-5 py-4">
              <div className="rounded-lg bg-blue-50 p-2 text-blue-700">
                <Truck size={20} />
              </div>

              <div>
                <h2 className="font-semibold">ডেলিভারি সেটিংস</h2>
                <p className="text-xs text-muted-foreground">
                  ডেলিভারি চার্জ ও আনুমানিক ডেলিভারির সময় নির্ধারণ করুন।
                </p>
              </div>
            </div>

            <div className="grid gap-5 p-5 sm:grid-cols-2">
              <NumberField
                label="ঢাকার ভেতরে ডেলিভারি চার্জ (৳)"
                value={form.delivery.inside_dhaka_fee}
                onChange={(value) =>
                  updateDelivery("inside_dhaka_fee", value)
                }
              />

              <NumberField
                label="ঢাকার বাইরে ডেলিভারি চার্জ (৳)"
                value={form.delivery.outside_dhaka_fee}
                onChange={(value) =>
                  updateDelivery("outside_dhaka_fee", value)
                }
              />

              <NumberField
                label="ফ্রি ডেলিভারির জন্য ন্যূনতম অর্ডার (৳)"
                value={form.delivery.free_delivery_min}
                onChange={(value) =>
                  updateDelivery("free_delivery_min", value)
                }
                description="এই পরিমাণ বা তার বেশি অর্ডারে ডেলিভারি চার্জ প্রযোজ্য হবে না।"
              />

              <NumberField
                label="ঢাকার ভেতরে আনুমানিক ডেলিভারি (ঘণ্টা)"
                value={form.delivery.dhaka_estimate_hours}
                onChange={(value) =>
                  updateDelivery("dhaka_estimate_hours", value)
                }
              />

              <NumberField
                label="ঢাকার বাইরে আনুমানিক ডেলিভারি (ঘণ্টা)"
                value={form.delivery.outside_estimate_hours}
                onChange={(value) =>
                  updateDelivery("outside_estimate_hours", value)
                }
              />
            </div>
          </section>

          {/* পেমেন্ট সেটিংস */}
          <section className="overflow-hidden rounded-xl border bg-card">
            <div className="flex items-center gap-3 border-b px-5 py-4">
              <div className="rounded-lg bg-green-50 p-2 text-green-700">
                <CreditCard size={20} />
              </div>

              <div>
                <h2 className="font-semibold">পেমেন্ট সেটিংস</h2>
                <p className="text-xs text-muted-foreground">
                  ক্রেতাদের দেখানো মোবাইল পেমেন্ট নম্বর নির্ধারণ করুন।
                </p>
              </div>
            </div>

            <div className="grid gap-5 p-5 sm:grid-cols-2">
              <TextField
                label="বিকাশ মার্চেন্ট / পার্সোনাল নম্বর"
                value={form.bkash_number}
                placeholder="01XXXXXXXXX"
                onChange={(value) =>
                  updatePaymentNumber("bkash_number", value)
                }
              />

              <TextField
                label="নগদ নম্বর"
                value={form.nagad_number}
                placeholder="01XXXXXXXXX"
                onChange={(value) =>
                  updatePaymentNumber("nagad_number", value)
                }
              />
            </div>
          </section>

          {/* যোগাযোগের তথ্য */}
          <section className="overflow-hidden rounded-xl border bg-card">
            <div className="flex items-center gap-3 border-b px-5 py-4">
              <div className="rounded-lg bg-purple-50 p-2 text-purple-700">
                <MapPin size={20} />
              </div>

              <div>
                <h2 className="font-semibold">স্টোরের যোগাযোগের তথ্য</h2>
                <p className="text-xs text-muted-foreground">
                  ওয়েবসাইটে প্রদর্শিত যোগাযোগের তথ্য হালনাগাদ করুন।
                </p>
              </div>
            </div>

            <div className="grid gap-5 p-5 sm:grid-cols-2">
              <TextField
                label="যোগাযোগের ফোন নম্বর"
                value={form.contact.phone}
                placeholder="01XXXXXXXXX"
                icon={<Phone size={16} />}
                onChange={(value) => updateContact("phone", value)}
              />

              <TextField
                label="যোগাযোগের ইমেইল"
                value={form.contact.email}
                placeholder="support@example.com"
                icon={<Mail size={16} />}
                type="email"
                onChange={(value) => updateContact("email", value)}
              />

              <div className="sm:col-span-2">
                <label className="mb-2 block text-sm font-medium">
                  স্টোরের ঠিকানা
                </label>

                <textarea
                  rows={3}
                  value={form.contact.address}
                  onChange={(event) =>
                    updateContact("address", event.target.value)
                  }
                  placeholder="স্টোরের ঠিকানা লিখুন..."
                  className="w-full resize-y rounded-lg border bg-background px-3 py-2.5 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10"
                />
              </div>
            </div>
          </section>

          {/* নিচের সংরক্ষণ বার */}
          <div className="flex flex-col justify-between gap-3 rounded-xl border bg-muted/30 p-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-medium">
                স্টোর কনফিগারেশন
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                আপনার পরিবর্তনগুলো সংরক্ষণ করতে নিচের বাটনে ক্লিক করুন।
              </p>
            </div>

            <button
              type="button"
              onClick={handleSave}
              disabled={!hasChanges || saveMutation.isPending}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saveMutation.isPending ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Save size={16} />
              )}
              সেটিংস সংরক্ষণ করুন
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}

function NumberField({
  label,
  value,
  onChange,
  description,
}: {
  label: string;
  value: number;
  onChange: (value: string) => void;
  description?: string;
}) {
  return (
    <div>
      <label className="mb-2 block text-sm font-medium">
        {label}
      </label>

      <input
        type="number"
        min="0"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10"
      />

      {description && (
        <p className="mt-1.5 text-xs text-muted-foreground">
          {description}
        </p>
      )}
    </div>
  );
}

function TextField({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  icon,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  icon?: ReactNode;
}) {
  return (
    <div>
      <label className="mb-2 block text-sm font-medium">
        {label}
      </label>

      <div className="relative">
        {icon && (
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
            {icon}
          </span>
        )}

        <input
          type={type}
          value={value}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
          className={`w-full rounded-lg border bg-background px-3 py-2.5 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10 ${
            icon ? "pl-10" : ""
          }`}
        />
      </div>
    </div>
  );
}
