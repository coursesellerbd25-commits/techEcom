
import {
  createFileRoute,
  Outlet,
  Link,
  useNavigate,
} from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, ShieldAlert } from "lucide-react";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "অ্যাডমিন ড্যাশবোর্ড — Dhaka Gadget Grove" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminRoute,
});

type AccessStatus = "checking" | "allowed" | "denied" | "error";

function AdminRoute() {
  const navigate = useNavigate();

  const [status, setStatus] = useState<AccessStatus>("checking");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;

    async function checkAdminAccess() {
      setStatus("checking");

      try {
        // বর্তমান ব্যবহারকারীর তথ্য যাচাই
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;

        // লগইন করা না থাকলে Auth পেজে পাঠানো
        if (!user) {
          await navigate({
            to: "/auth",
            search: {
              redirect: "/admin",
            },
          });

          return;
        }

        // ব্যবহারকারীর Admin Role যাচাই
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

        if (active) {
          setStatus("error");
        }
      }
    }

    void checkAdminAccess();

    return () => {
      active = false;
    };
  }, [navigate, retry]);

  // অ্যাডমিন অনুমতি যাচাই হচ্ছে
  if (status === "checking") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />

          <p className="text-sm text-muted-foreground">
            অ্যাডমিন অনুমতি যাচাই করা হচ্ছে...
          </p>
        </div>
      </div>
    );
  }

  // অনুমতি যাচাই করতে সমস্যা হলে
  if (status === "error") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <div className="max-w-md text-center">
          <ShieldAlert className="mx-auto h-12 w-12 text-destructive" />

          <h1 className="mt-4 text-xl font-bold">
            অনুমতি যাচাই করা যায়নি
          </h1>

          <p className="mt-2 text-sm text-muted-foreground">
            আপনার অ্যাডমিন অনুমতি যাচাই করার সময় একটি সমস্যা হয়েছে।
            অনুগ্রহ করে আবার চেষ্টা করুন।
          </p>

          <button
            type="button"
            onClick={() => setRetry((value) => value + 1)}
            className="mt-5 rounded-md bg-primary px-5 py-2 text-sm font-medium text-primary-foreground transition hover:opacity-90"
          >
            আবার চেষ্টা করুন
          </button>
        </div>
      </div>
    );
  }

  // অ্যাডমিন অনুমতি না থাকলে
  if (status === "denied") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <div className="max-w-md text-center">
          <ShieldAlert className="mx-auto h-12 w-12 text-destructive" />

          <h1 className="mt-4 text-xl font-bold">
            প্রবেশের অনুমতি নেই
          </h1>

          <p className="mt-2 text-sm text-muted-foreground">
            অ্যাডমিন ড্যাশবোর্ডে প্রবেশ করার অনুমতি আপনার অ্যাকাউন্টে নেই।
            প্রয়োজনে অ্যাডমিনের সঙ্গে যোগাযোগ করুন।
          </p>

          <Link
            to="/"
            className="mt-5 inline-block rounded-md bg-primary px-5 py-2 text-sm font-medium text-primary-foreground transition hover:opacity-90"
          >
            স্টোরে ফিরে যান
          </Link>
        </div>
      </div>
    );
  }

  // অনুমতি থাকলে নির্দিষ্ট Admin Page দেখাবে
  return <Outlet />;
}
