import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { ArrowLeft, Mail, UserRound } from "lucide-react";
import { toast } from "sonner";

import assistantMark from "@/assets/nukhba-assistant.svg";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { rememberAuthDestination, safeAuthDestination } from "@/lib/auth-navigation";

export const Route = createFileRoute("/auth")({
  ssr: false,
  validateSearch: (search): { next?: string } =>
    typeof search["next"] === "string" ? { next: search["next"] } : {},
  head: () => ({
    meta: [
      { title: "تسجيل الدخول — نخبة" },
      {
        name: "description",
        content: "سجّل الدخول إلى نخبة لحفظ سجلات المرشحين ونتائج التحليل بخصوصية.",
      },
      { property: "og:title", content: "تسجيل الدخول — نخبة" },
      {
        property: "og:description",
        content: "احفظ سير المرشحين وتحليلاتهم وخطط تهيئتهم في حسابك الخاص.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[18px]">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75z"
      />
    </svg>
  );
}

function AuthPage() {
  const router = useRouter();
  const search = Route.useSearch();
  const destination = safeAuthDestination(search.next);
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const submitEmail = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setLoading("email");
    rememberAuthDestination(destination);
    try {
      if (mode === "signin") {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) throw signInError;
        router.history.push(destination);
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: fullName },
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });
        if (signUpError) throw signUpError;
        if (data.session) router.history.push(destination);
        else setNotice("أرسلنا رابط التأكيد إلى بريدك. افتحه لإكمال إنشاء حسابك.");
      }
    } catch {
      setError(
        mode === "signin"
          ? "تعذّر تسجيل الدخول. تحقق من البريد وكلمة المرور."
          : "تعذّر إنشاء الحساب. جرّب بريداً آخر أو كلمة مرور أقوى.",
      );
    } finally {
      setLoading(null);
    }
  };

  const socialSignIn = async (provider: "google" | "lovable") => {
    setError(null);
    setNotice(null);
    setLoading(provider);
    rememberAuthDestination(destination);
    const result = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: `${window.location.origin}/auth/callback`,
    });
    if (result.error) {
      setError("تعذّر بدء تسجيل الدخول. أعد المحاولة.");
      setLoading(null);
      return;
    }
    if (result.redirected) return;
    router.history.push(destination);
  };

  const resetPassword = async () => {
    if (!email.trim()) {
      setError("أدخل بريدك أولاً لإرسال رابط استعادة كلمة المرور.");
      return;
    }
    setLoading("reset");
    setError(null);
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setLoading(null);
    if (resetError) setError("تعذّر إرسال رابط الاستعادة حالياً.");
    else setNotice("أرسلنا رابط استعادة كلمة المرور إلى بريدك.");
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md">
        <Link
          to="/"
          className="mb-5 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4 rtl:rotate-180" /> العودة إلى نخبة
        </Link>
        <section className="rounded-2xl border bg-card p-6 shadow-soft sm:p-8">
          <img src={assistantMark} alt="نخبة" className="mb-5 size-14 rounded-2xl" />
          <h1 className="font-display text-2xl">
            {mode === "signin" ? "مرحباً بعودتك" : "أنشئ حسابك في نخبة"}
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            احفظ سجلات المرشحين وتحليلاتهم وخطط التهيئة في مساحتك الخاصة.
          </p>

          <div className="mt-6 grid grid-cols-2 rounded-lg bg-muted p-1">
            <Button
              variant={mode === "signin" ? "default" : "ghost"}
              onClick={() => {
                setMode("signin");
                setError(null);
              }}
            >
              تسجيل الدخول
            </Button>
            <Button
              variant={mode === "signup" ? "default" : "ghost"}
              onClick={() => {
                setMode("signup");
                setError(null);
              }}
            >
              حساب جديد
            </Button>
          </div>

          <form className="mt-6 space-y-4" onSubmit={submitEmail}>
            {mode === "signup" && (
              <div className="space-y-2">
                <Label htmlFor="full-name">الاسم الكامل</Label>
                <div className="relative">
                  <UserRound className="absolute start-3 top-3 size-4 text-muted-foreground" />
                  <Input
                    id="full-name"
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    required
                    maxLength={120}
                    className="ps-9"
                    autoComplete="name"
                  />
                </div>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="email">البريد الإلكتروني</Label>
              <div className="relative">
                <Mail className="absolute start-3 top-3 size-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  dir="ltr"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  className="pe-9 text-left"
                  autoComplete="email"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">كلمة المرور</Label>
              <Input
                id="password"
                type="password"
                dir="ltr"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                minLength={6}
                className="text-left"
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
              />
            </div>
            {mode === "signin" && (
              <button
                type="button"
                className="text-xs text-primary hover:underline"
                onClick={resetPassword}
                disabled={loading !== null}
              >
                نسيت كلمة المرور؟
              </button>
            )}
            {error && (
              <div
                role="alert"
                className="rounded-lg border border-destructive bg-destructive/10 p-3 text-sm text-destructive"
              >
                {error}
              </div>
            )}
            {notice && (
              <div
                role="status"
                className="rounded-lg bg-secondary p-3 text-sm leading-6 text-secondary-foreground"
              >
                {notice}
              </div>
            )}
            <Button type="submit" className="w-full" size="lg" disabled={loading !== null}>
              {loading === "email"
                ? "يرجى الانتظار..."
                : mode === "signin"
                  ? "دخول إلى حسابي"
                  : "إنشاء الحساب"}
            </Button>
          </form>

          <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            أو تابع باستخدام
            <span className="h-px flex-1 bg-border" />
          </div>
          <div className="space-y-3">
            <Button
              variant="outline"
              className="w-full border-[#747775] bg-[#FFFFFF] font-medium text-[#1F1F1F] hover:bg-[#F2F2F2]"
              onClick={() => void socialSignIn("google")}
              disabled={loading !== null}
            >
              <GoogleMark /> المتابعة باستخدام Google
            </Button>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => void socialSignIn("lovable")}
              disabled={loading !== null}
            >
              <LovableMark className="size-[18px]" /> المتابعة باستخدام Lovable
            </Button>
          </div>
        </section>
        <button
          className="mt-4 w-full text-center text-xs text-muted-foreground"
          onClick={() => toast.info("تُحفظ بياناتك في حساب خاص ولا تظهر للمستخدمين الآخرين.")}
        >
          خصوصية بياناتك في نخبة
        </button>
      </div>
    </main>
  );
}
