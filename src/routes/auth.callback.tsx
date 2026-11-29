import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { consumeAuthDestination } from "@/lib/auth-navigation";

export const Route = createFileRoute("/auth/callback")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "إكمال الدخول — نخبة" },
      { name: "description", content: "إكمال تسجيل الدخول الآمن إلى حساب نخبة." },
      { property: "og:title", content: "إكمال الدخول — نخبة" },
      { property: "og:description", content: "جارٍ تأكيد حسابك وفتح مساحة العمل الخاصة." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthCallback,
});

function AuthCallback() {
  const router = useRouter();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (!error && data.session) router.history.replace(consumeAuthDestination());
      else setFailed(true);
    });
    return () => {
      active = false;
    };
  }, [router]);

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="max-w-sm text-center">
        <h1 className="font-display text-2xl">
          {failed ? "تعذّر إكمال الدخول" : "جارٍ تأكيد حسابك..."}
        </h1>
        <p className="mt-3 text-muted-foreground">
          {failed
            ? "قد يكون الرابط منتهياً أو مستخدماً. عد إلى صفحة الدخول وحاول مجدداً."
            : "ستنتقل تلقائياً إلى مساحة العمل الخاصة بك."}
        </p>
        {failed && (
          <Link
            to="/auth"
            className="mt-5 inline-flex rounded-md bg-primary px-5 py-2.5 text-primary-foreground"
          >
            العودة إلى تسجيل الدخول
          </Link>
        )}
      </div>
    </main>
  );
}
