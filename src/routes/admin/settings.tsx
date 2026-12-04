
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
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
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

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

  useEffect(() => {
    if (!settingsQuery.data) return;

    const values = new Map(
      settingsQuery.data.map((item) => [item.key, item.value])
    );

    const delivery = (values.get("delivery") ?? {}) as Partial<DeliverySettings>;
    const bkash = (values.get("bkash") ?? {}) as { number?: string | null };
    const nagad = (values.get("nagad") ?? {}) as { number?: string | null };
    const contact = (values.get("contact") ?? {}) as Partial<ContactSettings>;

    setForm({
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
    });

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

      const payload = [
        { key: "delivery", value: delivery },
        { key: "bkash", value: { number: form.bkash_number.trim() || null } },
        { key: "nagad", value: { number: form.nagad_number.trim() || null } },
        {
          key: "contact",
          value: {
            phone: form.contact.phone.trim() || null,
            email: form.contact.email.trim() || null,
            address: form.contact.address.trim() || null,
          },
        },
      ];

      if (
        Object.values(delivery).some(
          (value) => !Number.isFinite(value) || value < 0
        )
      ) {
        throw new Error("Please enter valid non-negative delivery values.");
      }

      if (
        form.contact.email.trim() &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.contact.email.trim())
      ) {
        throw new Error("Please enter a valid contact email address.");
      }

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
      toast.success("Store settings saved successfully.");
    },
    onError: (error) => {
      toast.error(error.message || "Unable to save settings.");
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

  const resetForm = () => {
    if (settingsQuery.data) {
      const values = new Map(
        settingsQuery.data.map((item) => [item.key, item.value])
      );

      const delivery = (values.get("delivery") ?? {}) as Partial<DeliverySettings>;
      const bkash = (values.get("bkash") ?? {}) as { number?: string | null };
      const nagad = (values.get("nagad") ?? {}) as { number?: string | null };
      const contact = (values.get("contact") ?? {}) as Partial<ContactSettings>;

      setForm({
        delivery: { ...defaultForm.delivery, ...delivery },
        bkash_number: bkash.number ?? "",
        nagad_number: nagad.number ?? "",
        contact: { ...defaultForm.contact, ...contact },
      });
    } else {
      setForm(defaultForm);
    }

    setHasChanges(false);
    toast.info("Changes have been discarded.");
  };

  if (settingsQuery.isLoading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <Loader2 className="mr-2 animate-spin text-muted-foreground" size={20} />
        <span className="text-sm text-muted-foreground">
          Loading store settings...
        </span>
      </div>
    );
  }

  if (settingsQuery.isError) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        <p className="font-semibold">Could not load store settings.</p>
        <p className="mt-1">{settingsQuery.error.message}</p>
        <button
          onClick={() => settingsQuery.refetch()}
          className="mt-4 rounded-lg bg-red-600 px-4 py-2 font-medium text-white hover:bg-red-700"
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      {/* Page heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <Settings size={22} className="text-primary" />
            <h1 className="text-2xl font-bold tracking-tight">
              Store Settings
            </h1>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage delivery charges, payment numbers, and store contact details.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={resetForm}
            disabled={!hasChanges || saveMutation.isPending}
            className="inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RotateCcw size={16} />
            Reset
          </button>

          <button
            type="button"
            onClick={() => saveMutation.mutate()}
            disabled={!hasChanges || saveMutation.isPending}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saveMutation.isPending ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Save size={16} />
            )}
            Save Changes
          </button>
        </div>
      </div>

      {hasChanges && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <span className="h-2 w-2 rounded-full bg-amber-500" />
          You have unsaved changes.
        </div>
      )}

      {!hasChanges && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <CheckCircle2 size={14} className="text-green-600" />
          Your settings are up to date.
        </div>
      )}

      {/* Delivery settings */}
      <section className="overflow-hidden rounded-xl border bg-card">
        <div className="flex items-center gap-3 border-b px-5 py-4">
          <div className="rounded-lg bg-blue-50 p-2 text-blue-700">
            <Truck size={20} />
          </div>
          <div>
            <h2 className="font-semibold">Delivery Settings</h2>
            <p className="text-xs text-muted-foreground">
              Configure delivery fees and estimated delivery times.
            </p>
          </div>
        </div>

        <div className="grid gap-5 p-5 sm:grid-cols-2">
          <NumberField
            label="Inside Dhaka delivery fee (৳)"
            value={form.delivery.inside_dhaka_fee}
            onChange={(value) => updateDelivery("inside_dhaka_fee", value)}
          />
          <NumberField
            label="Outside Dhaka delivery fee (৳)"
            value={form.delivery.outside_dhaka_fee}
            onChange={(value) => updateDelivery("outside_dhaka_fee", value)}
          />
          <NumberField
            label="Free delivery minimum order (৳)"
            value={form.delivery.free_delivery_min}
            onChange={(value) => updateDelivery("free_delivery_min", value)}
            description="Orders at or above this amount qualify for free delivery."
          />
          <NumberField
            label="Dhaka estimated delivery (hours)"
            value={form.delivery.dhaka_estimate_hours}
            onChange={(value) => updateDelivery("dhaka_estimate_hours", value)}
          />
          <NumberField
            label="Outside Dhaka estimated delivery (hours)"
            value={form.delivery.outside_estimate_hours}
            onChange={(value) => updateDelivery("outside_estimate_hours", value)}
          />
        </div>
      </section>

      {/* Payment settings */}
      <section className="overflow-hidden rounded-xl border bg-card">
        <div className="flex items-center gap-3 border-b px-5 py-4">
          <div className="rounded-lg bg-green-50 p-2 text-green-700">
            <CreditCard size={20} />
          </div>
          <div>
            <h2 className="font-semibold">Payment Settings</h2>
            <p className="text-xs text-muted-foreground">
              Set the mobile payment numbers displayed to customers.
            </p>
          </div>
        </div>

        <div className="grid gap-5 p-5 sm:grid-cols-2">
          <TextField
            label="bKash merchant / personal number"
            value={form.bkash_number}
            placeholder="01XXXXXXXXX"
            onChange={(value) => {
              setForm((current) => ({ ...current, bkash_number: value }));
              setHasChanges(true);
            }}
          />
          <TextField
            label="Nagad number"
            value={form.nagad_number}
            placeholder="01XXXXXXXXX"
            onChange={(value) => {
              setForm((current) => ({ ...current, nagad_number: value }));
              setHasChanges(true);
            }}
          />
        </div>
      </section>

      {/* Contact settings */}
      <section className="overflow-hidden rounded-xl border bg-card">
        <div className="flex items-center gap-3 border-b px-5 py-4">
          <div className="rounded-lg bg-purple-50 p-2 text-purple-700">
            <MapPin size={20} />
          </div>
          <div>
            <h2 className="font-semibold">Store Contact Information</h2>
            <p className="text-xs text-muted-foreground">
              Update the contact details shown on your storefront.
            </p>
          </div>
        </div>

        <div className="grid gap-5 p-5 sm:grid-cols-2">
          <TextField
            label="Contact phone"
            value={form.contact.phone}
            placeholder="01XXXXXXXXX"
            icon={<Phone size={16} />}
            onChange={(value) => updateContact("phone", value)}
          />
          <TextField
            label="Contact email"
            value={form.contact.email}
            placeholder="support@example.com"
            icon={<Mail size={16} />}
            type="email"
            onChange={(value) => updateContact("email", value)}
          />

          <div className="sm:col-span-2">
            <label className="mb-2 block text-sm font-medium">
              Store address
            </label>
            <textarea
              rows={3}
              value={form.contact.address}
              onChange={(event) => updateContact("address", event.target.value)}
              placeholder="Enter your store address..."
              className="w-full resize-y rounded-lg border bg-background px-3 py-2.5 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10"
            />
          </div>
        </div>
      </section>

      {/* Bottom save bar */}
      <div className="flex flex-col justify-between gap-3 rounded-xl border bg-muted/30 p-4 sm:flex-row sm:items-center">
        <p className="text-sm text-muted-foreground">
          Changes will be saved to your store configuration.
        </p>
        <button
          type="button"
          onClick={() => saveMutation.mutate()}
          disabled={!hasChanges || saveMutation.isPending}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saveMutation.isPending ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            <Save size={16} />
          )}
          Save Settings
        </button>
      </div>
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
      <label className="mb-2 block text-sm font-medium">{label}</label>
      <input
        type="number"
        min="0"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-lg border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/10"
      />
      {description && (
        <p className="mt-1.5 text-xs text-muted-foreground">{description}</p>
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
  icon?: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-2 block text-sm font-medium">{label}</label>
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
