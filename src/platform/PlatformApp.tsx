import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, CheckCircle2, Info, Lock, LogOut, PhoneCall, XCircle } from "lucide-react";
import { apiFetch, navigate, setAdminToken } from "./api";
import AgencyOverview from "./AgencyOverview";
import ClientWorkspace from "./ClientWorkspace";
import OnboardingWizard from "./OnboardingWizard";
import type { AgencyOverviewData, SystemStatus, ToastMsg } from "./types";

export default function PlatformApp({ activeSlug }: { activeSlug?: string }) {
  const [authChecked, setAuthChecked] = useState(false);
  const [authEnabled, setAuthEnabled] = useState(false);
  const [authed, setAuthed] = useState(false);
  const [password, setPassword] = useState("");
  const [loginErr, setLoginErr] = useState("");

  const [overview, setOverview] = useState<AgencyOverviewData | null>(null);
  const [system, setSystem] = useState<SystemStatus | null>(null);
  const [onboardOpen, setOnboardOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMsg[]>([]);
  const toastId = useRef(1);

  const toast = useCallback((t: Omit<ToastMsg, "id">) => {
    const id = toastId.current++;
    setToasts((prev) => [...prev.slice(-3), { ...t, id }]);
    setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== id)), 4200);
  }, []);

  const loadAgency = useCallback(async () => {
    try {
      const [ov, sys] = await Promise.all([
        apiFetch<AgencyOverviewData>("/api/agency/overview"),
        apiFetch<SystemStatus>("/api/system/status"),
      ]);
      setOverview(ov);
      setSystem(sys);
    } catch (e) {
      const err = e as Error & { status?: number };
      if (err.status === 401) {
        setAuthed(false);
      } else {
        toast({ title: "API error", sub: err.message, tone: "err" });
      }
    }
  }, [toast]);

  useEffect(() => {
    apiFetch<{ authEnabled: boolean; authenticated: boolean }>("/api/auth/me")
      .then((r) => {
        setAuthEnabled(r.authEnabled);
        setAuthed(r.authenticated);
        setAuthChecked(true);
        if (r.authenticated) loadAgency();
      })
      .catch(() => {
        setAuthChecked(true);
      });
  }, [loadAgency]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginErr("");
    try {
      const res = await apiFetch<{ token: string }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ password }),
      });
      setAdminToken(res.token);
      setAuthed(true);
      setPassword("");
      loadAgency();
    } catch (err) {
      setLoginErr((err as Error).message || "Invalid password.");
    }
  };

  const handleLogout = async () => {
    await apiFetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    setAdminToken("");
    setAuthed(false);
  };

  if (!authChecked) {
    return <div className="flex min-h-screen items-center justify-center bg-cream text-sm text-ink/50">Connecting to Mira platform…</div>;
  }

  if (authEnabled && !authed) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cream px-4">
        <form onSubmit={handleLogin} className="w-full max-w-sm overflow-hidden rounded-3xl border border-ink/10 bg-white shadow-2xl">
          <div className="bg-brand-950 px-6 py-6 text-center text-white">
            <Lock className="mx-auto h-8 w-8 text-brand-300" />
            <h1 className="mt-3 font-display text-2xl">Agency Console</h1>
            <p className="mt-1 text-xs text-white/60">Enter your ADMIN_PASSWORD to continue</p>
          </div>
          <div className="space-y-4 p-6">
            <input
              type="password"
              required
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Admin password"
              className="w-full rounded-xl border border-ink/15 px-4 py-3 text-sm outline-none focus:border-brand-600"
            />
            {loginErr && <p className="text-xs font-bold text-coral-600">{loginErr}</p>}
            <button type="submit" className="w-full rounded-xl bg-brand-600 py-3 text-sm font-bold text-white hover:bg-brand-700">
              Sign in
            </button>
            <button type="button" onClick={() => navigate("/")} className="w-full text-center text-xs font-semibold text-ink/50 hover:text-ink">
              ← Back to landing page
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cream text-ink">
      {/* Global top bar */}
      <header className="sticky top-0 z-40 border-b border-ink/10 bg-cream/90 backdrop-blur-xl">
        <div className="mx-auto flex h-15 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate("/app")} className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
                <PhoneCall className="h-4 w-4" />
              </span>
              <span className="font-display text-lg font-semibold leading-none">Mira</span>
              <span className="rounded-md bg-brand-100 px-2 py-0.5 text-[10px] font-bold tracking-wider text-brand-800 uppercase">Agency · India</span>
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate("/")}
              className="inline-flex items-center gap-1.5 rounded-full border border-ink/12 bg-white px-3.5 py-1.5 text-xs font-bold text-ink/70 hover:text-ink"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Marketing site
            </button>
            {authEnabled && (
              <button onClick={handleLogout} className="inline-flex items-center gap-1 rounded-full bg-ink/8 px-3 py-1.5 text-xs font-bold text-ink/70 hover:bg-ink/15">
                <LogOut className="h-3.5 w-3.5" /> Sign out
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {activeSlug ? (
          <ClientWorkspace
            slug={activeSlug}
            allClients={overview?.clients || []}
            system={system}
            onSelectClient={(s) => navigate(`/app/${s}`)}
            onBackToAgency={() => {
              loadAgency();
              navigate("/app");
            }}
            onOpenOnboard={() => setOnboardOpen(true)}
            onClientChanged={loadAgency}
            toast={toast}
          />
        ) : (
          <AgencyOverview
            data={overview}
            system={system}
            onSelectClient={(s) => navigate(`/app/${s}`)}
            onOpenOnboard={() => setOnboardOpen(true)}
            onReload={loadAgency}
            toast={toast}
          />
        )}
      </main>

      {onboardOpen && (
        <OnboardingWizard
          onClose={() => setOnboardOpen(false)}
          onCreated={(c) => {
            setOnboardOpen(false);
            loadAgency();
            toast({ title: `${c.name} created!`, sub: "Opening workspace & Plug-In Hub.", tone: "ok" });
            navigate(`/app/${c.slug}`);
          }}
        />
      )}

      {/* Toasts */}
      <div className="pointer-events-none fixed right-4 bottom-4 z-[90] flex w-[320px] flex-col gap-2">
        {toasts.map((t) => (
          <div key={t.id} className="animate-toast-in pointer-events-auto flex items-start gap-2.5 rounded-2xl border border-white/15 bg-brand-950 p-3.5 text-white shadow-2xl">
            {t.tone === "err" ? (
              <XCircle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-coral-400" />
            ) : t.tone === "ok" ? (
              <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-brand-300" />
            ) : (
              <Info className="mt-0.5 h-4.5 w-4.5 shrink-0 text-sky-300" />
            )}
            <div className="min-w-0">
              <p className="text-xs font-bold">{t.title}</p>
              {t.sub && <p className="mt-0.5 text-[11px] leading-snug text-white/65">{t.sub}</p>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
