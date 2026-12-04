
import { createFileRoute, Outlet, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, ShieldAlert } from "lucide-react";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Admin Dashboard — Techno" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminRoute,
});

function AdminRoute() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<
    "checking" | "allowed" | "denied" | "error"
  >("checking");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;

    async function checkAdminAccess() {
      setStatus("checking");

      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
          await navigate({
            to: "/auth",
            search: { redirect: "/admin" },
          });
          return;
        }

        const { data, error } = await supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", user.id)
          .eq("role", "admin")
          .maybeSingle();

        if (error) throw error;

        if (!active) return;

        setStatus(data ? "allowed" : "denied");
      } catch (error) {
        console.error("Admin access check failed:", error);

        if (active) setStatus("error");
      }
    }

    void checkAdminAccess();

    return () => {
      active = false;
    };
  }, [navigate, retry]);

  if (status === "checking") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">
            Verifying admin access...
          </p>
        </div>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <div className="max-w-md text-center">
          <ShieldAlert className="mx-auto h-12 w-12 text-destructive" />
          <h1 className="mt-4 text-xl font-bold">
            Unable to verify access
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Something went wrong while checking your admin permissions.
          </p>
          <button
            onClick={() => setRetry((value) => value + 1)}
            className="mt-5 rounded-md bg-primary px-5 py-2 text-sm font-medium text-primary-foreground"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (status === "denied") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <div className="max-w-md text-center">
          <ShieldAlert className="mx-auto h-12 w-12 text-destructive" />
          <h1 className="mt-4 text-xl font-bold">
            Access denied
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            You don't have permission to access the admin dashboard.
          </p>
          <Link
            to="/"
            className="mt-5 inline-block rounded-md bg-primary px-5 py-2 text-sm font-medium text-primary-foreground"
          >
            Back to store
          </Link>
        </div>
      </div>
    );
  }

  return <Outlet />;
}
