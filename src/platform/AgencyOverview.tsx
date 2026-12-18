import { useState } from "react";
import {
  ArrowRight,
  Building2,
  CalendarCheck2,
  CheckCircle2,
  Code2,
  Copy,
  ExternalLink,
  Inbox,
  Link2,
  PhoneCall,
  Plus,
  Rocket,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { cn } from "../utils/cn";
import { apiFetch, copyText, fmtMoney, fmtShortTime, getOrigin } from "./api";
import type { AgencyOverviewData, SystemStatus, ToastMsg } from "./types";

interface Props {
  data: AgencyOverviewData | null;
  system: SystemStatus | null;
  onSelectClient: (slug: string) => void;
  onOpenOnboard: () => void;
  onReload: () => void;
  toast: (t: Omit<ToastMsg, "id">) => void;
}

export default function AgencyOverview({ data, system, onSelectClient, onOpenOnboard, onReload, toast }: Props) {
  const [query, setQuery] = useState("");
  const [filterMode, setFilterMode] = useState<"all" | "live" | "sandbox">("all");
  const [showDemos, setShowDemos] = useState(false);
  const [launchOpen, setLaunchOpen] = useState(false);
  const [envDomain, setEnvDomain] = useState("https://app.yourclinicai.in");
  const [envText, setEnvText] = useState("");
  const [hostTab, setHostTab] = useState<"railway" | "render" | "vps">("railway");

  const generateEnv = async () => {
    try {
      const res = await apiFetch<{ envText: string }>(`/api/system/generate-env?domain=${encodeURIComponent(envDomain)}`);
      setEnvText(res.envText);
    } catch (e) {
      toast({ title: "Could not generate .env", sub: (e as Error).message, tone: "err" });
    }
  };

  const origin = data?.publicBaseUrl || system?.publicBaseUrl || getOrigin();
  const onboardUrl = `${origin}/onboard`;

  if (!data) {
    return <div className="py-24 text-center text-sm text-ink/50">Loading agency command center…</div>;
  }

  const filtered = data.clients.filter((c) => {
    if (filterMode !== "all" && c.mode !== filterMode) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return c.name.toLowerCase().includes(q) || c.city.toLowerCase().includes(q) || c.slug.toLowerCase().includes(q) || c.industry.toLowerCase().includes(q);
  });

  const copy = async (val: string, label: string) => {
    await copyText(val);
    toast({ title: `${label} copied`, tone: "ok" });
  };

  const removeClient = async (id: string, name: string) => {
    if (!window.confirm(`Delete ${name} and all its patients/calls?`)) return;
    await apiFetch(`/api/clients/${id}`, { method: "DELETE" });
    toast({ title: `${name} removed`, tone: "info" });
    onReload();
  };

  const t = data.totals;

  return (
    <div className="space-y-6">
      {/* Hero banner */}
      <div className="grain relative overflow-hidden rounded-[28px] bg-brand-950 p-6 text-white shadow-2xl sm:p-8">
        <div className="pointer-events-none absolute -top-24 right-0 h-72 w-72 rounded-full bg-brand-500/25 blur-[100px]" />
        <div className="relative flex flex-wrap items-center justify-between gap-5">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/8 px-3 py-1 text-[11px] font-bold tracking-[0.18em] text-brand-200 uppercase">
              <Sparkles className="h-3.5 w-3.5" /> India · Multi-tenant agency command center
            </p>
            <h1 className="mt-3 font-display text-3xl leading-tight font-medium sm:text-4xl">
              One deployment. <span className="text-brand-300 italic">Unlimited Indian clinics.</span>
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-white/65 sm:text-sm">
              Built for Indian clinics (+91 · ₹ INR · IST · TRAI 9 AM–9 PM). Every clinic gets isolated patients, DNC list, prompt, Bolna AI agent, 1-line website widget, Google Sheets sync, webhook key, and white-label portal.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              onClick={() => {
                setLaunchOpen(true);
                if (!envText) generateEnv();
              }}
              className="inline-flex items-center gap-2 rounded-full border border-gold-400/50 bg-gold-400 px-4 py-2.5 text-xs font-bold text-ink shadow-lg hover:brightness-105"
            >
              <Rocket className="h-3.5 w-3.5" /> Go live now (15 min)
            </button>
            <button
              onClick={() => copy(onboardUrl, "Self-serve onboarding link")}
              className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white backdrop-blur hover:bg-white/20"
            >
              <Link2 className="h-3.5 w-3.5" /> Copy onboarding link
            </button>
            <button
              onClick={onOpenOnboard}
              className="inline-flex items-center gap-2 rounded-full bg-coral-500 px-5 py-2.5 text-xs font-bold text-white shadow-lg shadow-coral-500/30 hover:bg-coral-600"
            >
              <Plus className="h-4 w-4" /> Plug in new client
            </button>
          </div>
        </div>

        {/* Master provider pills */}
        {system && (
          <div className="relative mt-6 flex flex-wrap items-center gap-2 border-t border-white/10 pt-4 text-[11px]">
            <span className="font-bold text-white/45 uppercase tracking-wider mr-1">India master keys:</span>
            {["bolna", "msg91", "calcom", "vapi", "twilio"].map((p) => {
              const ok = system.masterKeys[p];
              return (
                <span key={p} className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-bold uppercase", ok ? "bg-brand-500/25 text-brand-200" : "bg-white/6 text-white/40")}>
                  <span className={cn("h-1.5 w-1.5 rounded-full", ok ? "bg-brand-300" : "bg-white/25")} />
                  {p}
                </span>
              );
            })}
            <span className="ml-auto text-white/45">
              {system.authEnabled ? "🔒 Admin password active" : "🔓 Demo mode (set ADMIN_PASSWORD in .env)"}
            </span>
          </div>
        )}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[
          { l: "Plugged-in clients", v: t.clients, sub: `${t.liveClients} live · ${t.sandboxClients} sandbox`, icon: Building2 },
          { l: "Total calls handled", v: t.calls, sub: `${t.patients} patients across clinics`, icon: PhoneCall },
          { l: "Visits booked", v: t.booked, sub: "inbound + outbound", icon: CalendarCheck2 },
          { l: "Recovered revenue", v: fmtMoney(t.revenueInr, "INR"), sub: "estimated client ROI", icon: CheckCircle2 },
          { l: "Agency MRR", v: fmtMoney(t.mrrInr, "INR"), sub: "monthly subscription total", icon: Sparkles },
        ].map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.l} className="rounded-2xl border border-ink/10 bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between text-ink/40">
                <p className="text-[10px] font-bold tracking-wider uppercase">{k.l}</p>
                <Icon className="h-3.5 w-3.5 text-brand-600" />
              </div>
              <p className="tabular mt-1.5 font-display text-2xl font-semibold sm:text-3xl">{k.v}</p>
              <p className="mt-0.5 text-[11px] text-ink/50">{k.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Search + filter + demo inbox */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink/35" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search clinic, city, specialty..."
              className="w-full rounded-full border border-ink/12 bg-white py-2 pr-4 pl-10 text-xs outline-none focus:border-brand-600"
            />
          </div>
          <div className="flex items-center rounded-full border border-ink/12 bg-white p-0.5 text-xs font-bold">
            {(["all", "live", "sandbox"] as const).map((m) => (
              <button key={m} onClick={() => setFilterMode(m)} className={cn("rounded-full px-3.5 py-1.5 capitalize transition", filterMode === m ? "bg-ink text-white" : "text-ink/55")}>
                {m}
              </button>
            ))}
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowDemos(!showDemos)}
            className={cn("inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold", showDemos ? "border-brand-600 bg-brand-50 text-brand-800" : "border-ink/12 bg-white text-ink/75")}
          >
            <Inbox className="h-3.5 w-3.5" /> Landing-page leads ({t.demoRequests})
          </button>
          <a href="/onboard" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-ink/12 bg-white px-4 py-2 text-xs font-bold text-ink/75 hover:bg-parchment">
            Preview /onboard <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>

      {showDemos && (
        <div className="rounded-3xl border border-brand-600/20 bg-white p-5 shadow-sm">
          <p className="text-sm font-bold">Inbound demo requests from landing page</p>
          <div className="mt-3 divide-y divide-ink/8 text-xs">
            {data.demoRequests.length === 0 && <p className="py-4 text-ink/45">No demo requests submitted yet.</p>}
            {data.demoRequests.map((d) => (
              <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <span className="font-bold">{d.clinic}</span> · {d.name} · <span className="font-mono text-ink/60">{d.phone}</span>
                </div>
                <span className="text-[11px] text-ink/45">{d.size} · {fmtShortTime(d.created_at)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Client cards */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((c) => {
          const portalUrl = `${origin}/portal/${c.slug}?token=${c.portal_token}`;
          const widgetCode = `<script src="${origin}/widget.js" data-client="${c.slug}" async></script>`;
          const s = c.stats!;
          return (
            <div key={c.id} className="group flex flex-col rounded-3xl border border-ink/10 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-brand-600/30 hover:shadow-xl">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white font-display text-lg font-bold" style={{ background: c.widget_color || "#0f7154" }}>
                    {c.name[0]}
                  </span>
                  <div className="min-w-0">
                    <h3 className="truncate font-display text-xl font-semibold">{c.name}</h3>
                    <p className="truncate text-xs text-ink/55">{c.city || c.timezone} · {c.industry}</p>
                  </div>
                </div>
                <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase", c.mode === "live" ? "bg-coral-500 text-white" : "bg-brand-100 text-brand-800")}>
                  {c.mode}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-cream/75 p-3 text-center">
                <div>
                  <p className="tabular font-display text-xl font-semibold">{s.patients}</p>
                  <p className="text-[10px] font-bold text-ink/45 uppercase">Patients</p>
                </div>
                <div>
                  <p className="tabular font-display text-xl font-semibold">{s.calls}</p>
                  <p className="text-[10px] font-bold text-ink/45 uppercase">Calls</p>
                </div>
                <div>
                  <p className="tabular font-display text-xl font-semibold text-brand-700">{s.booked}</p>
                  <p className="text-[10px] font-bold text-ink/45 uppercase">Booked</p>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between text-[11px] text-ink/60">
                <span>Provider: <strong className="uppercase">{c.voice_provider}</strong></span>
                <span className="font-mono">{c.phone_number || "No DID yet"}</span>
              </div>
              <div className="mt-2">
                <div className="flex justify-between text-[10px] font-bold text-ink/45">
                  <span>Go-live readiness</span>
                  <span>{s.readiness}%</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink/8">
                  <div className="h-full rounded-full bg-brand-600" style={{ width: `${s.readiness}%` }} />
                </div>
              </div>

              <div className="mt-4 flex items-center gap-1.5 border-t border-ink/8 pt-3.5">
                <button
                  onClick={() => onSelectClient(c.slug)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-ink px-3 py-2 text-xs font-bold text-white transition hover:bg-brand-700"
                >
                  Open workspace <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => copy(widgetCode, "Widget embed script")}
                  className="rounded-xl border border-ink/12 p-2 text-ink/65 hover:bg-cream hover:text-ink"
                  title="Copy website widget <script>"
                >
                  <Code2 className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => copy(portalUrl, "Client portal link")}
                  className="rounded-xl border border-ink/12 p-2 text-ink/65 hover:bg-cream hover:text-ink"
                  title="Copy white-label client portal link"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => removeClient(c.id, c.name)}
                  className="rounded-xl border border-ink/12 p-2 text-ink/40 hover:border-coral-500/30 hover:text-coral-600"
                  title="Delete client"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}

        {/* Add new card */}
        <button
          onClick={onOpenOnboard}
          className="flex min-h-[260px] flex-col items-center justify-center rounded-3xl border-2 border-dashed border-ink/15 bg-white/50 p-6 text-center transition hover:border-brand-600 hover:bg-brand-50/40"
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-100 text-brand-700">
            <Plus className="h-6 w-6" />
          </span>
          <p className="mt-3 font-display text-xl font-medium">Plug in another clinic</p>
          <p className="mt-1 max-w-[220px] text-xs text-ink/55">Auto-generate prompt, widget, API key, Google Sheet sync &amp; client portal in 60 seconds.</p>
        </button>
      </div>

      {/* India Go-Live Now Modal */}
      {launchOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-ink/70 backdrop-blur-sm" onClick={() => setLaunchOpen(false)} />
          <div className="animate-pop-in relative z-10 w-full max-w-2xl overflow-hidden rounded-3xl bg-cream shadow-2xl">
            <div className="flex items-center justify-between bg-brand-950 px-6 py-4 text-white">
              <div>
                <p className="text-[10px] font-bold tracking-[0.2em] text-gold-400 uppercase">India launch · 15 minutes</p>
                <h3 className="font-display text-2xl">Make Mira live right now</h3>
              </div>
              <button onClick={() => setLaunchOpen(false)} className="rounded-full bg-white/10 p-2 hover:bg-white/20"><X className="h-4 w-4" /></button>
            </div>
            <div className="max-h-[76vh] space-y-4 overflow-y-auto p-6 text-xs">
              <div className="rounded-2xl border border-ink/10 bg-white p-4">
                <p className="font-bold text-ink">Step 1 · Generate your production secrets (.env)</p>
                <p className="mt-0.5 text-ink/55">Enter your future domain (or Railway/Render URL) and copy these freshly generated random keys.</p>
                <div className="mt-2.5 flex gap-2">
                  <input value={envDomain} onChange={(e) => setEnvDomain(e.target.value)} className="flex-1 rounded-xl border border-ink/15 px-3 py-2 font-mono text-xs" />
                  <button onClick={generateEnv} className="rounded-xl bg-ink px-3.5 py-2 font-bold text-white hover:bg-brand-700">Regenerate</button>
                </div>
                {envText && (
                  <div className="mt-2.5 rounded-xl bg-brand-950 p-3 text-white">
                    <div className="mb-1 flex justify-end">
                      <button onClick={() => copy(envText, ".env variables")} className="inline-flex items-center gap-1 rounded bg-white/15 px-2.5 py-1 text-[10px] font-bold text-brand-200 hover:bg-white/25">
                        <Copy className="h-3 w-3" /> Copy all
                      </button>
                    </div>
                    <pre className="max-h-40 overflow-auto font-mono text-[11px] leading-relaxed text-white/85">{envText}</pre>
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-ink/10 bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-ink">Step 2 · Deploy this repo once</p>
                  <div className="flex rounded-xl border border-ink/10 bg-cream p-0.5 text-[11px] font-bold">
                    {([["railway", "Railway (~₹450/mo)"], ["render", "Render (~₹600/mo)"], ["vps", "Mumbai VPS (~₹450/mo)"]] as const).map(([id, label]) => (
                      <button key={id} onClick={() => setHostTab(id)} className={cn("rounded-lg px-2.5 py-1", hostTab === id ? "bg-brand-600 text-white" : "text-ink/60")}>
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                {hostTab === "railway" && (
                  <ol className="mt-3 space-y-1.5 leading-relaxed text-ink/75">
                    <li>1. Push this project to a private GitHub repo.</li>
                    <li>2. Go to <strong>railway.com</strong> → <em>New Project → Deploy from GitHub</em> (<code className="font-mono">railway.json</code> + <code className="font-mono">Dockerfile</code> auto-detected).</li>
                    <li>3. Click your service → <strong>Volumes → Add Volume</strong> → Mount path <code className="font-mono">/app/data</code>.</li>
                    <li>4. Go to <strong>Variables → Raw Editor</strong> → paste the <code className="font-mono">.env</code> above → deploy!</li>
                  </ol>
                )}
                {hostTab === "render" && (
                  <ol className="mt-3 space-y-1.5 leading-relaxed text-ink/75">
                    <li>1. Push this project to GitHub.</li>
                    <li>2. Go to <strong>render.com</strong> → <em>New → Blueprint</em> → pick your repo (<code className="font-mono">render.yaml</code> sets up Docker + 5 GB disk in Singapore).</li>
                    <li>3. Paste <code className="font-mono">ADMIN_PASSWORD</code>, <code className="font-mono">PUBLIC_BASE_URL</code>, and <code className="font-mono">BOLNA_API_KEY</code>.</li>
                  </ol>
                )}
                {hostTab === "vps" && (
                  <ol className="mt-3 space-y-1.5 leading-relaxed text-ink/75">
                    <li>1. Rent an Ubuntu 24.04 VPS in <strong>Mumbai</strong> (Hostinger KVM1 / DigitalOcean / AWS Lightsail).</li>
                    <li>2. Point DNS A-record <code className="font-mono">app.yourdomain.com → VPS_IP</code>.</li>
                    <li>3. Upload repo, save the <code className="font-mono">.env</code> above, rename <code className="font-mono">Caddyfile.example → Caddyfile</code>, uncomment Caddy in <code className="font-mono">docker-compose.yml</code>, and run <code className="font-mono">docker compose up -d --build</code>.</li>
                  </ol>
                )}
              </div>

              <div className="rounded-2xl border border-brand-600/20 bg-brand-50 p-4">
                <p className="font-bold text-brand-950">Step 3 · Make your first real +91 call with Bolna AI (5 min)</p>
                <ol className="mt-2 space-y-1.5 leading-relaxed text-brand-900/85">
                  <li>1. Sign up at <strong>platform.bolna.ai</strong> → copy your API key → save as <code className="font-mono">BOLNA_API_KEY</code> in your host.</li>
                  <li>2. Open a clinic in Mira → <strong>Plug-In Hub</strong> → pick <strong>Bolna AI</strong> → leave Phone Number <em>blank</em> on Day 1 (Bolna calls from its built-in <code className="font-mono">+91</code> pool!).</li>
                  <li>3. Click <strong>1-Click Sync Agent to Bolna</strong> (or build an agent via Bolna Auto-Build and paste its Agent ID).</li>
                  <li>4. Switch <strong>Sandbox → LIVE</strong> and click <strong>Make test call</strong> to dial your own mobile!</li>
                </ol>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
