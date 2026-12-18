import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Ban,
  BarChart3,
  BookOpen,
  BrainCircuit,
  CalendarCheck2,
  CheckCircle2,
  Circle,
  Copy,
  ExternalLink,
  LayoutDashboard,
  Mic2,
  Pause,
  PhoneCall,
  PhoneIncoming,
  PhoneOutgoing,
  Play,
  Plug,
  Plus,
  Radio,
  RefreshCw,
  Rocket,
  Save,
  Server,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import { cn } from "../utils/cn";
import { speak, stopSpeak } from "../components/chrome";
import {
  apiFetch,
  copyText,
  fmtDuration,
  fmtMoney,
  fmtShortTime,
  getOrigin,
  openEventStream,
  OUTCOME_META,
  SEGMENT_META,
} from "./api";
import PluginHub from "./PluginHub";
import type {
  Analytics,
  Appointment,
  CallRecord,
  Campaign,
  Client,
  DncEntry,
  Patient,
  Readiness,
  SegmentId,
  SystemStatus,
  ToastMsg,
  WebhookDelivery,
} from "./types";

type Tab = "overview" | "campaigns" | "calls" | "analytics" | "brain" | "plugins" | "guide";

interface Props {
  slug: string;
  allClients: Client[];
  system: SystemStatus | null;
  onSelectClient: (slug: string) => void;
  onBackToAgency: () => void;
  onOpenOnboard: () => void;
  onClientChanged: () => void;
  toast: (t: Omit<ToastMsg, "id">) => void;
}

export default function ClientWorkspace({
  slug,
  allClients,
  system,
  onSelectClient,
  onBackToAgency,
  onOpenOnboard,
  onClientChanged,
  toast,
}: Props) {
  const [tab, setTab] = useState<Tab>("overview");
  const [client, setClient] = useState<Client | null>(null);
  const [readiness, setReadiness] = useState<Readiness | null>(null);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [dnc, setDnc] = useState<DncEntry[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [calls, setCalls] = useState<CallRecord[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [deliveries, setDeliveries] = useState<WebhookDelivery[]>([]);
  const [loading, setLoading] = useState(true);

  // calls tab
  const [selectedCallId, setSelectedCallId] = useState<string | null>(null);
  const [callDirFilter, setCallDirFilter] = useState<"all" | "outbound" | "inbound">("all");

  // campaigns tab
  const [segFilter, setSegFilter] = useState<"all" | SegmentId>("all");
  const [cmpName, setCmpName] = useState("Recall drive");
  const [cmpConcurrency, setCmpConcurrency] = useState(3);
  const [cmpLimit, setCmpLimit] = useState(10);
  const [cmpSms, setCmpSms] = useState(true);
  const [cmpIgnoreWin, setCmpIgnoreWin] = useState(true);
  const [cmpIncludeCalled, setCmpIncludeCalled] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [newPat, setNewPat] = useState({ name: "", phone: "", reason: "Cleaning due", segment: "overdue" as SegmentId, language: "English" });
  const [showDnc, setShowDnc] = useState(false);
  const [newDncPhone, setNewDncPhone] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  // test call modal
  const [testModal, setTestModal] = useState(false);
  const [testForm, setTestForm] = useState({ name: "Test Patient", phone: "+919848011223", reason: "Cleaning due" });
  const [testBusy, setTestBusy] = useState(false);

  // brain draft
  const [brain, setBrain] = useState({
    agent_name: "",
    voice_id: "meera",
    provider_voice_id: "",
    system_prompt: "",
    greeting_inbound: "",
    warmth: 80,
    pace: 55,
    persistence: 65,
    hours: "",
    calling_window_start: "09:00",
    calling_window_end: "20:00",
    avg_visit_value: 3000,
    doctorsText: "",
    address: "",
    guardrails: { voicemail: true, handoff: true, summary: true, multilingual: true, recording: true, insurance: false },
  });
  const [savingBrain, setSavingBrain] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [cRes, pRes, cmRes, clRes, apRes, anRes, dRes, whRes] = await Promise.all([
        apiFetch<{ client: Client; readiness: Readiness }>(`/api/clients/${slug}`),
        apiFetch<{ patients: Patient[] }>(`/api/clients/${slug}/patients`),
        apiFetch<{ campaigns: Campaign[] }>(`/api/clients/${slug}/campaigns`),
        apiFetch<{ calls: CallRecord[] }>(`/api/clients/${slug}/calls`),
        apiFetch<{ appointments: Appointment[] }>(`/api/clients/${slug}/appointments`),
        apiFetch<Analytics>(`/api/clients/${slug}/analytics`),
        apiFetch<{ dnc: DncEntry[] }>(`/api/clients/${slug}/dnc`),
        apiFetch<{ deliveries: WebhookDelivery[] }>(`/api/clients/${slug}/webhooks`),
      ]);
      setClient(cRes.client);
      setReadiness(cRes.readiness);
      setPatients(pRes.patients);
      setCampaigns(cmRes.campaigns);
      setCalls(clRes.calls);
      setAppointments(apRes.appointments);
      setAnalytics(anRes);
      setDnc(dRes.dnc);
      setDeliveries(whRes.deliveries);
      setCmpName(`${new Date().toLocaleString([], { month: "short" })} recall drive`);
      setTestForm((tf) => ({
        ...tf,
        phone: cRes.client.contact_phone || (cRes.client.currency === "USD" ? "+15125550199" : "+919848011223"),
      }));
      setBrain({
        agent_name: cRes.client.agent_name,
        voice_id: cRes.client.voice_id,
        provider_voice_id: cRes.client.provider_voice_id || "",
        system_prompt: cRes.client.system_prompt,
        greeting_inbound: cRes.client.greeting_inbound,
        warmth: cRes.client.warmth,
        pace: cRes.client.pace,
        persistence: cRes.client.persistence,
        hours: cRes.client.hours,
        calling_window_start: cRes.client.calling_window_start,
        calling_window_end: cRes.client.calling_window_end,
        avg_visit_value: cRes.client.avg_visit_value,
        doctorsText: (cRes.client.doctors || []).join(", "),
        address: cRes.client.address || "",
        guardrails: cRes.client.guardrails,
      });
    } catch (e) {
      toast({ title: "Failed to load clinic", sub: (e as Error).message, tone: "err" });
    } finally {
      setLoading(false);
    }
  }, [slug, toast]);

  useEffect(() => {
    setLoading(true);
    setSelectedCallId(null);
    loadAll();
    return () => stopSpeak();
  }, [slug, loadAll]);

  const refreshLight = useCallback(async () => {
    try {
      const [cRes, pRes, cmRes, apRes, anRes, dRes] = await Promise.all([
        apiFetch<{ client: Client; readiness: Readiness }>(`/api/clients/${slug}`),
        apiFetch<{ patients: Patient[] }>(`/api/clients/${slug}/patients`),
        apiFetch<{ campaigns: Campaign[] }>(`/api/clients/${slug}/campaigns`),
        apiFetch<{ appointments: Appointment[] }>(`/api/clients/${slug}/appointments`),
        apiFetch<Analytics>(`/api/clients/${slug}/analytics`),
        apiFetch<{ dnc: DncEntry[] }>(`/api/clients/${slug}/dnc`),
      ]);
      setClient(cRes.client);
      setReadiness(cRes.readiness);
      setPatients(pRes.patients);
      setCampaigns(cmRes.campaigns);
      setAppointments(apRes.appointments);
      setAnalytics(anRes);
      setDnc(dRes.dnc);
    } catch {
      /* ignore transient */
    }
  }, [slug]);

  // Real-time SSE subscription scoped to this client
  useEffect(() => {
    const close = openEventStream({ clientSlug: slug }, (ev, data) => {
      if (ev === "call.updated" && data.call) {
        const incoming = data.call as CallRecord;
        setCalls((prev) => {
          const idx = prev.findIndex((c) => c.id === incoming.id);
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = incoming;
            return next;
          }
          return [incoming, ...prev];
        });
        if (incoming.status === "done" || incoming.status === "failed") {
          refreshLight();
        }
      } else if (ev === "campaign.updated" && data.campaign) {
        const camp = data.campaign as Campaign;
        setCampaigns((prev) => {
          const idx = prev.findIndex((x) => x.id === camp.id);
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = camp;
            return next;
          }
          return [camp, ...prev];
        });
      } else if (ev === "appointment.booked" && data.appointment) {
        const a = data.appointment as Appointment;
        toast({ title: "Appointment booked!", sub: `${a.patient_name} · ${a.slot_label}`, tone: "ok" });
        refreshLight();
      } else if (ev === "webhook.delivered" && data.delivery) {
        setDeliveries((prev) => [data.delivery as WebhookDelivery, ...prev].slice(0, 40));
      } else if (ev === "patient.created" || ev === "patients.imported") {
        refreshLight();
      }
    });
    return close;
  }, [slug, refreshLight, toast]);

  const handleUpdated = (c: Client) => {
    setClient(c);
    apiFetch<{ readiness: Readiness }>(`/api/clients/${c.id}`).then((r) => setReadiness(r.readiness)).catch(() => {});
    onClientChanged();
  };

  const toggleMode = async () => {
    if (!client) return;
    const next = client.mode === "live" ? "sandbox" : "live";
    if (next === "live" && client.voice_provider === "mock") {
      toast({ title: "Connect Bolna AI first", sub: "Opening Plug-In Hub to switch to Bolna AI (India) or Vapi.", tone: "info" });
      setTab("plugins");
      return;
    }
    const res = await apiFetch<{ client: Client; readiness: Readiness }>(`/api/clients/${client.id}`, {
      method: "PATCH",
      body: JSON.stringify({ mode: next }),
    });
    setClient(res.client);
    setReadiness(res.readiness);
    onClientChanged();
    toast({ title: next === "live" ? `${client.name} is now LIVE!` : "Switched to Sandbox mode", tone: next === "live" ? "ok" : "info" });
  };

  const toggleActive = async () => {
    if (!client) return;
    const next = client.status === "paused" ? "active" : "paused";
    const res = await apiFetch<{ client: Client }>(`/api/clients/${client.id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: next }),
    });
    handleUpdated(res.client);
    toast({ title: next === "paused" ? "Client paused" : "Client active", tone: "info" });
  };

  const runCampaign = async () => {
    if (!client) return;
    setLaunching(true);
    try {
      const res = await apiFetch<{ campaign: Campaign; queuedCount: number; skippedDnc: number }>(`/api/clients/${client.id}/campaigns`, {
        method: "POST",
        body: JSON.stringify({
          name: cmpName,
          segment: segFilter,
          concurrency: cmpConcurrency,
          limit: cmpLimit,
          smsFallback: cmpSms,
          ignoreWindow: cmpIgnoreWin,
          includeCalled: cmpIncludeCalled,
        }),
      });
      toast({
        title: "Campaign launched!",
        sub: `${res.queuedCount} queued${res.skippedDnc ? ` · ${res.skippedDnc} skipped (DNC)` : ""}`,
        tone: "ok",
      });
      setTab("calls");
      refreshLight();
    } catch (e) {
      toast({ title: "Could not launch campaign", sub: (e as Error).message, tone: "err" });
    } finally {
      setLaunching(false);
    }
  };

  const pauseResumeCampaign = async (c: Campaign) => {
    if (!client) return;
    const action = c.status === "running" ? "pause" : "resume";
    await apiFetch(`/api/clients/${client.id}/campaigns/${c.id}/${action}`, { method: "POST" });
    refreshLight();
  };

  const addPatient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!client || !newPat.name || !newPat.phone) return;
    try {
      await apiFetch(`/api/clients/${client.id}/patients`, {
        method: "POST",
        body: JSON.stringify(newPat),
      });
      setNewPat({ name: "", phone: "", reason: "Cleaning due", segment: "overdue", language: "English" });
      toast({ title: "Patient added", tone: "ok" });
      refreshLight();
    } catch (err) {
      toast({ title: "Failed", sub: (err as Error).message, tone: "err" });
    }
  };

  const importCsv = (file?: File) => {
    if (!file || !client) return;
    const r = new FileReader();
    r.onload = async () => {
      try {
        const res = await apiFetch<{ inserted: number; skipped: number }>(`/api/clients/${client.id}/patients/import-csv`, {
          method: "POST",
          body: JSON.stringify({ csv: String(r.result || "") }),
        });
        toast({ title: `Imported ${res.inserted} patients`, sub: res.skipped ? `${res.skipped} duplicates skipped` : undefined, tone: "ok" });
        refreshLight();
      } catch (e) {
        toast({ title: "Import failed", sub: (e as Error).message, tone: "err" });
      }
    };
    r.readAsText(file);
  };

  const callSinglePatient = async (p: Patient) => {
    if (!client) return;
    try {
      const res = await apiFetch<{ call: CallRecord }>(`/api/clients/${client.id}/calls/test`, {
        method: "POST",
        body: JSON.stringify({ patientId: p.id }),
      });
      setSelectedCallId(res.call.id);
      setTab("calls");
      toast({ title: `Dialling ${p.name}`, sub: `${client.mode.toUpperCase()} · ${client.voice_provider}`, tone: "info" });
    } catch (e) {
      toast({ title: "Call failed", sub: (e as Error).message, tone: "err" });
    }
  };

  const runTestCall = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!client) return;
    setTestBusy(true);
    try {
      const res = await apiFetch<{ call: CallRecord }>(`/api/clients/${client.id}/calls/test`, {
        method: "POST",
        body: JSON.stringify(testForm),
      });
      setTestModal(false);
      setSelectedCallId(res.call.id);
      setTab("calls");
      toast({ title: `Calling ${testForm.name}`, sub: client.mode === "sandbox" ? "Sandbox simulation streaming live!" : "Live call initiated via provider!", tone: "ok" });
    } catch (err) {
      toast({ title: "Test call failed", sub: (err as Error).message, tone: "err" });
    } finally {
      setTestBusy(false);
    }
  };

  const addDnc = async () => {
    if (!client || !newDncPhone.trim()) return;
    await apiFetch(`/api/clients/${client.id}/dnc`, { method: "POST", body: JSON.stringify({ phone: newDncPhone }) });
    setNewDncPhone("");
    toast({ title: "Added to Do-Not-Call list", tone: "info" });
    refreshLight();
  };

  const saveBrain = async () => {
    if (!client) return;
    setSavingBrain(true);
    try {
      const res = await apiFetch<{ client: Client; readiness: Readiness }>(`/api/clients/${client.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          agent_name: brain.agent_name,
          voice_id: brain.voice_id,
          provider_voice_id: brain.provider_voice_id,
          system_prompt: brain.system_prompt,
          greeting_inbound: brain.greeting_inbound,
          warmth: brain.warmth,
          pace: brain.pace,
          persistence: brain.persistence,
          hours: brain.hours,
          calling_window_start: brain.calling_window_start,
          calling_window_end: brain.calling_window_end,
          avg_visit_value: brain.avg_visit_value,
          doctors: brain.doctorsText.split(",").map((s) => s.trim()).filter(Boolean),
          address: brain.address,
          guardrails: brain.guardrails,
        }),
      });
      setClient(res.client);
      setReadiness(res.readiness);
      toast({ title: "Agent Brain saved", sub: "Updated prompt & clinic profile active on next call.", tone: "ok" });
    } catch (e) {
      toast({ title: "Save failed", sub: (e as Error).message, tone: "err" });
    } finally {
      setSavingBrain(false);
    }
  };

  const recompilePrompt = async () => {
    if (!client) return;
    await saveBrain();
    const res = await apiFetch<{ prompt: string; client: Client }>(`/api/clients/${client.id}/recompile-prompt`, { method: "POST" });
    setBrain((b) => ({ ...b, system_prompt: res.prompt }));
    setClient(res.client);
    toast({ title: "Prompt regenerated from clinic profile", tone: "ok" });
  };

  if (loading || !client) {
    return <div className="py-24 text-center text-sm text-ink/50">Loading clinic workspace…</div>;
  }

  const origin = system?.publicBaseUrl || getOrigin();
  const portalUrl = `${origin}/portal/${client.slug}?token=${client.portal_token}`;
  const activeCallsCount = calls.filter((c) => c.status === "ringing" || c.status === "connected").length;
  const filteredPatients = segFilter === "all" ? patients : patients.filter((p) => p.segment === segFilter);
  const filteredCalls = callDirFilter === "all" ? calls : calls.filter((c) => c.direction === callDirFilter);
  const activeCall = filteredCalls.find((c) => c.id === selectedCallId) || filteredCalls[0];
  const voices = system?.voices || [
    { id: "meera", name: "Meera", persona: "Warm · Indian English", tags: ["Default"], sample: `Hi Alex, this is ${brain.agent_name} calling from ${client.name}.` },
  ];

  const tabs: { id: Tab; label: string; icon: typeof LayoutDashboard; badge?: number }[] = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "campaigns", label: "Patients & Campaigns", icon: Users, badge: analytics?.pendingPatients },
    { id: "calls", label: "Live Calls", icon: Radio, badge: activeCallsCount || undefined },
    { id: "analytics", label: "Appointments & ROI", icon: BarChart3, badge: analytics?.bookedCount || undefined },
    { id: "brain", label: "Agent Brain", icon: BrainCircuit },
    { id: "plugins", label: "Plug-In Hub", icon: Plug },
    { id: "guide", label: "Go-Live Guide", icon: BookOpen },
  ];

  return (
    <div className="space-y-6">
      {/* Top workspace header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-ink/10 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={onBackToAgency}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-ink/10 bg-cream text-ink/70 hover:bg-parchment hover:text-ink"
            title="All clients"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl text-white font-display text-lg font-bold shadow-md" style={{ background: client.widget_color || "#0f7154" }}>
            {client.name[0]}
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={client.slug}
                onChange={(e) => {
                  if (e.target.value === "__new__") onOpenOnboard();
                  else onSelectClient(e.target.value);
                }}
                className="cursor-pointer rounded-lg bg-transparent pr-2 font-display text-xl font-semibold text-ink outline-none hover:bg-cream sm:text-2xl"
              >
                {allClients.map((c) => (
                  <option key={c.id} value={c.slug}>{c.name}</option>
                ))}
                <option value="__new__">+ Plug in new client…</option>
              </select>
              <button
                onClick={toggleMode}
                title="Click to toggle Sandbox / Live"
                className={cn(
                  "rounded-full px-3 py-1 text-[10px] font-bold tracking-wider uppercase transition",
                  client.mode === "live"
                    ? "bg-coral-500 text-white shadow-md shadow-coral-500/25 hover:bg-coral-600"
                    : "bg-brand-100 text-brand-800 hover:bg-brand-200"
                )}
              >
                {client.mode === "live" ? "● Live" : "Sandbox"}
              </button>
            </div>
            <p className="text-xs text-ink/55">
              {client.city || client.timezone} · Agent: <strong>{client.agent_name}</strong> · Provider: <strong className="uppercase">{client.voice_provider}</strong>
              {client.phone_number && <> · <span className="font-mono">{client.phone_number}</span></>}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={toggleActive}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition",
              client.status === "paused" ? "border-amber-300 bg-amber-50 text-amber-900" : "border-ink/12 bg-white text-ink/75 hover:bg-cream"
            )}
          >
            {client.status === "paused" ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            {client.status === "paused" ? "Paused" : "Active"}
          </button>
          <a
            href={portalUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-ink/12 bg-white px-3 py-2 text-xs font-bold text-ink/80 hover:bg-cream"
          >
            Client portal <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <button
            onClick={() => setTestModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-brand-600/20 hover:bg-brand-700"
          >
            <PhoneCall className="h-3.5 w-3.5" /> Make test call
          </button>
        </div>
      </div>

      {/* Tab strip */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {tabs.map((t) => {
          const Icon = t.icon;
          const on = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                "inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-xs font-bold transition",
                on ? "bg-brand-950 text-white shadow-md" : "border border-ink/10 bg-white text-ink/65 hover:border-ink/25 hover:text-ink"
              )}
            >
              <Icon className={cn("h-3.5 w-3.5", on ? "text-brand-300" : "text-ink/45")} />
              {t.label}
              {t.badge !== undefined && t.badge > 0 && (
                <span className={cn("rounded-full px-1.5 py-0.5 text-[10px]", on ? "bg-brand-500 text-white" : "bg-ink/8 text-ink/70")}>
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ==================== OVERVIEW ==================== */}
      {tab === "overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            {[
              { l: "Total calls", v: analytics?.totalCalls ?? 0, sub: `${analytics?.inboundCalls ?? 0} in · ${analytics?.outboundCalls ?? 0} out` },
              { l: "Contact rate", v: `${analytics?.contactRate ?? 0}%`, sub: `${analytics?.connectedCalls ?? 0} connected` },
              { l: "Booked visits", v: analytics?.bookedCount ?? 0, sub: `${analytics?.bookRate ?? 0}% of calls` },
              { l: "Est. revenue", v: fmtMoney(analytics?.revenue ?? 0, client.currency), sub: `@ ${fmtMoney(client.avg_visit_value, client.currency)} / visit`, hot: true },
              { l: "Go-live score", v: `${readiness?.score ?? 0}%`, sub: client.mode === "live" ? "Live dialling on" : "Sandbox ready" },
            ].map((k) => (
              <div key={k.l} className={cn("rounded-2xl border p-4 shadow-xs", k.hot ? "border-brand-600/30 bg-brand-950 text-white" : "border-ink/10 bg-white")}>
                <p className={cn("text-[10px] font-bold tracking-wider uppercase", k.hot ? "text-brand-300" : "text-ink/45")}>{k.l}</p>
                <p className="tabular mt-1 font-display text-3xl font-semibold">{k.v}</p>
                <p className={cn("mt-0.5 text-[11px]", k.hot ? "text-white/60" : "text-ink/50")}>{k.sub}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
            {/* Go-live checklist */}
            <div className="rounded-3xl border border-ink/10 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold tracking-[0.18em] text-brand-700 uppercase">Client readiness</p>
                  <h3 className="mt-0.5 font-display text-2xl font-medium">Go-live checklist</h3>
                </div>
                <span className="rounded-full bg-brand-100 px-3.5 py-1.5 font-mono text-xs font-bold text-brand-800">{readiness?.score ?? 0}% ready</span>
              </div>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-ink/8">
                <div className="h-full rounded-full bg-brand-600 transition-all duration-500" style={{ width: `${readiness?.score ?? 0}%` }} />
              </div>
              <div className="mt-5 space-y-2.5">
                {readiness?.checks.map((ch) => (
                  <div key={ch.id} className={cn("flex items-start gap-3 rounded-2xl border p-3.5 transition", ch.done ? "border-brand-600/20 bg-brand-50/60" : "border-ink/10 bg-cream/50")}>
                    {ch.done ? <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-brand-600" /> : <Circle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-ink/30" />}
                    <div className="flex-1">
                      <p className={cn("text-sm font-bold", ch.done ? "text-brand-950" : "text-ink")}>{ch.label}</p>
                      <p className="text-xs text-ink/55">{ch.hint}</p>
                    </div>
                    {!ch.done && (
                      <button
                        onClick={() => {
                          if (ch.id === "provider" || ch.id === "calendar") setTab("plugins");
                          else if (ch.id === "profile") setTab("brain");
                          else if (ch.id === "patients") setTab("campaigns");
                          else if (ch.id === "test_call") setTestModal(true);
                        }}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-ink px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-brand-700"
                      >
                        Fix <ArrowRight className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Quick actions & plug-in links */}
            <div className="flex flex-col gap-4">
              <div className="rounded-3xl border border-ink/10 bg-brand-950 p-6 text-white shadow-xl">
                <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-[0.18em] text-brand-300 uppercase">
                  <Sparkles className="h-3.5 w-3.5" /> Quick actions
                </p>
                <div className="mt-4 grid gap-2.5">
                  <button onClick={() => setTab("campaigns")} className="flex items-center justify-between rounded-2xl bg-brand-600 px-4 py-3 text-left text-xs font-bold hover:bg-brand-500">
                    <span className="flex items-center gap-2"><Rocket className="h-4 w-4" /> Launch outbound recall drive</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    onClick={async () => {
                      await apiFetch(`/api/clients/${client.id}/calls/simulate-inbound`, { method: "POST" });
                      toast({ title: "Inbound call ringing!", tone: "ok" });
                      setTab("calls");
                    }}
                    className="flex items-center justify-between rounded-2xl bg-white/10 px-4 py-3 text-left text-xs font-bold hover:bg-white/15"
                  >
                    <span className="flex items-center gap-2"><PhoneIncoming className="h-4 w-4 text-sky-300" /> Test inbound AI receptionist</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button onClick={() => setTab("plugins")} className="flex items-center justify-between rounded-2xl bg-white/10 px-4 py-3 text-left text-xs font-bold hover:bg-white/15">
                    <span className="flex items-center gap-2"><Plug className="h-4 w-4 text-brand-300" /> Open 5-way Plug-In Hub (widget, Sheets, Zapier)</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    onClick={async () => {
                      await copyText(portalUrl);
                      toast({ title: "Client portal link copied!", sub: `Send this to ${client.name}'s owner.`, tone: "ok" });
                    }}
                    className="flex items-center justify-between rounded-2xl bg-white/10 px-4 py-3 text-left text-xs font-bold hover:bg-white/15"
                  >
                    <span className="flex items-center gap-2"><Copy className="h-4 w-4 text-gold-400" /> Copy white-label client portal link</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex-1 rounded-3xl border border-ink/10 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold">Recent bookings</p>
                  <button onClick={() => setTab("analytics")} className="text-xs font-bold text-brand-700 hover:underline">View all</button>
                </div>
                <div className="mt-3 space-y-2">
                  {appointments.slice(0, 4).map((a) => (
                    <div key={a.id} className="flex items-center justify-between rounded-xl bg-cream/70 px-3.5 py-2.5 text-xs">
                      <div>
                        <p className="font-bold">{a.patient_name}</p>
                        <p className="text-[11px] text-ink/55">{a.reason} · {a.doctor}</p>
                      </div>
                      <span className="rounded-full bg-brand-100 px-2.5 py-1 text-[10px] font-bold text-brand-800">{a.slot_label}</span>
                    </div>
                  ))}
                  {appointments.length === 0 && <p className="py-6 text-center text-xs text-ink/45">No bookings yet — launch a campaign or test call!</p>}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== PATIENTS & CAMPAIGNS ==================== */}
      {tab === "campaigns" && (
        <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
          {/* Launch campaign card */}
          <div className="space-y-4">
            <div className="rounded-3xl border border-ink/10 bg-brand-950 p-6 text-white shadow-xl">
              <p className="flex items-center gap-2 text-sm font-bold"><Rocket className="h-4 w-4 text-brand-300" /> Launch outbound campaign</p>
              <div className="mt-4 space-y-3.5 text-xs">
                <label className="block">
                  <span className="mb-1 block font-bold text-white/60">Campaign name</span>
                  <input value={cmpName} onChange={(e) => setCmpName(e.target.value)} className="w-full rounded-xl border border-white/15 bg-white/8 px-3.5 py-2.5 text-sm text-white outline-none focus:border-brand-400" />
                </label>
                <div>
                  <span className="mb-1.5 block font-bold text-white/60">Target segment</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(["all", "overdue", "cancelled", "noshow", "treatment", "inbound_lead"] as const).map((s) => (
                      <button
                        key={s}
                        onClick={() => setSegFilter(s)}
                        className={cn("rounded-full px-3 py-1 text-[11px] font-bold transition", segFilter === s ? "bg-brand-500 text-white" : "bg-white/10 text-white/65 hover:bg-white/15")}
                      >
                        {s === "all" ? "All" : SEGMENT_META[s].label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="mb-1 block font-bold text-white/60">Parallel lines</span>
                    <select value={cmpConcurrency} onChange={(e) => setCmpConcurrency(Number(e.target.value))} className="w-full rounded-xl border border-white/15 bg-[#0a2a23] px-3 py-2 text-xs text-white">
                      {[1, 2, 3, 5, 10].map((n) => <option key={n} value={n}>{n} parallel {n === 1 ? "line" : "lines"}</option>)}
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1 block font-bold text-white/60">Max dials in batch</span>
                    <input type="number" min={1} max={200} value={cmpLimit} onChange={(e) => setCmpLimit(Number(e.target.value))} className="w-full rounded-xl border border-white/15 bg-white/8 px-3 py-2 text-xs text-white" />
                  </label>
                </div>
                <div className="space-y-2 rounded-2xl bg-white/6 p-3">
                  <label className="flex items-center gap-2"><input type="checkbox" checked={cmpSms} onChange={(e) => setCmpSms(e.target.checked)} className="accent-brand-400" /> SMS fallback on voicemail / busy</label>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={cmpIgnoreWin} onChange={(e) => setCmpIgnoreWin(e.target.checked)} className="accent-brand-400" /> Override calling window ({client.calling_window_start}–{client.calling_window_end})</label>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={cmpIncludeCalled} onChange={(e) => setCmpIncludeCalled(e.target.checked)} className="accent-brand-400" /> Include previously called patients</label>
                </div>
                <button
                  disabled={launching}
                  onClick={runCampaign}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-coral-500 px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-coral-500/25 hover:bg-coral-600 disabled:opacity-50"
                >
                  <Rocket className="h-4 w-4" />
                  {launching ? "Queueing calls..." : `Launch in ${client.mode.toUpperCase()} mode`}
                </button>
                <p className="text-center text-[11px] text-white/50">
                  DNC list ({dnc.length} numbers) is automatically scrubbed before dialling.
                </p>
              </div>
            </div>

            {/* Campaigns history */}
            <div className="rounded-3xl border border-ink/10 bg-white p-5 shadow-sm">
              <p className="text-sm font-bold">Campaigns ({campaigns.length})</p>
              <div className="mt-3 max-h-64 space-y-2 overflow-y-auto">
                {campaigns.map((c) => {
                  const pct = c.total_count ? Math.round((c.completed_count / c.total_count) * 100) : 0;
                  return (
                    <div key={c.id} className="rounded-2xl border border-ink/10 bg-cream/60 p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold">{c.name}</p>
                          <p className="text-[10px] text-ink/50">{c.completed_count}/{c.total_count} dialled · {c.booked_count} booked</p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold uppercase", c.status === "running" ? "bg-brand-600 text-white" : c.status === "completed" ? "bg-brand-100 text-brand-800" : "bg-amber-100 text-amber-800")}>
                            {c.status}
                          </span>
                          {(c.status === "running" || c.status === "paused") && (
                            <button onClick={() => pauseResumeCampaign(c)} className="rounded-lg bg-white p-1.5 ring-1 ring-ink/10">
                              {c.status === "running" ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink/10">
                        <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
                {campaigns.length === 0 && <p className="py-4 text-center text-xs text-ink/45">No campaigns run yet.</p>}
              </div>
            </div>
          </div>

          {/* Patient queue & CSV */}
          <div className="space-y-4">
            <div className="rounded-3xl border border-ink/10 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold">Patient list ({filteredPatients.length})</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setShowDnc(!showDnc)}
                    className={cn("inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-bold", showDnc ? "border-coral-500 bg-coral-500/10 text-coral-600" : "border-ink/15 text-ink/70")}
                  >
                    <Ban className="h-3.5 w-3.5" /> DNC ({dnc.length})
                  </button>
                  <input ref={fileRef} type="file" accept=".csv,.txt" className="hidden" onChange={(e) => importCsv(e.target.files?.[0])} />
                  <button onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-700">
                    <Upload className="h-3.5 w-3.5" /> Import CSV
                  </button>
                </div>
              </div>

              {showDnc && (
                <div className="mt-3 rounded-2xl border border-coral-500/25 bg-orange-50/70 p-3.5">
                  <p className="text-xs font-bold text-coral-600">Do-Not-Call suppression list</p>
                  <div className="mt-2 flex gap-2">
                    <input value={newDncPhone} onChange={(e) => setNewDncPhone(e.target.value)} placeholder="+91 98480 00000" className="flex-1 rounded-lg border border-ink/15 bg-white px-3 py-1.5 text-xs font-mono" />
                    <button onClick={addDnc} className="rounded-lg bg-coral-500 px-3 py-1.5 text-xs font-bold text-white">Block</button>
                  </div>
                  <div className="mt-2 space-y-1">
                    {dnc.map((d) => (
                      <div key={d.id} className="flex items-center justify-between text-xs">
                        <span className="font-mono">{d.phone} <span className="font-sans text-ink/50">· {d.reason}</span></span>
                        <button onClick={async () => { await apiFetch(`/api/clients/${client.id}/dnc/${d.id}`, { method: "DELETE" }); refreshLight(); }} className="text-coral-600 hover:underline">Remove</button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Quick add form */}
              <form onSubmit={addPatient} className="mt-3 grid gap-2 rounded-2xl bg-cream/70 p-3 sm:grid-cols-12">
                <input required value={newPat.name} onChange={(e) => setNewPat({ ...newPat, name: e.target.value })} placeholder="Patient name" className="sm:col-span-3 rounded-xl border border-ink/12 bg-white px-3 py-2 text-xs outline-none focus:border-brand-600" />
                <input required value={newPat.phone} onChange={(e) => setNewPat({ ...newPat, phone: e.target.value })} placeholder="Phone" className="sm:col-span-3 rounded-xl border border-ink/12 bg-white px-3 py-2 text-xs font-mono outline-none focus:border-brand-600" />
                <input value={newPat.reason} onChange={(e) => setNewPat({ ...newPat, reason: e.target.value })} placeholder="Reason" className="sm:col-span-3 rounded-xl border border-ink/12 bg-white px-3 py-2 text-xs outline-none focus:border-brand-600" />
                <select value={newPat.segment} onChange={(e) => setNewPat({ ...newPat, segment: e.target.value as SegmentId })} className="sm:col-span-2 rounded-xl border border-ink/12 bg-white px-2 py-2 text-xs">
                  <option value="overdue">Overdue</option>
                  <option value="cancelled">Cancelled</option>
                  <option value="noshow">No-show</option>
                  <option value="treatment">Treatment</option>
                </select>
                <button type="submit" className="sm:col-span-1 flex items-center justify-center rounded-xl bg-brand-600 py-2 text-white hover:bg-brand-700" title="Add patient">
                  <Plus className="h-4 w-4" />
                </button>
              </form>

              <div className="nice-scroll mt-3 max-h-[460px] divide-y divide-ink/8 overflow-y-auto">
                {filteredPatients.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center gap-3 py-3 text-xs">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold">{p.name} <span className="font-mono text-[11px] font-normal text-ink/50">{p.phone}</span></p>
                      <p className="truncate text-[11px] text-ink/55">{p.reason} · {p.language} · via <span className="font-semibold">{p.source}</span></p>
                    </div>
                    <span className="rounded-full bg-ink/6 px-2.5 py-0.5 text-[10px] font-bold text-ink/70">{SEGMENT_META[p.segment]?.label || p.segment}</span>
                    <span className={cn("rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase", p.status === "booked" ? "bg-brand-100 text-brand-800" : p.status === "dnc" ? "bg-coral-500/15 text-coral-600" : "bg-amber-100/80 text-amber-900")}>
                      {p.status}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => callSinglePatient(p)}
                        disabled={p.status === "dnc"}
                        className="rounded-lg bg-brand-600 p-1.5 text-white hover:bg-brand-700 disabled:opacity-30"
                        title="Call now"
                      >
                        <PhoneOutgoing className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={async () => { await apiFetch(`/api/clients/${client.id}/patients/${p.id}`, { method: "DELETE" }); refreshLight(); }}
                        className="rounded-lg bg-ink/5 p-1.5 text-ink/45 hover:bg-coral-500/10 hover:text-coral-600"
                        title="Delete"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
                {filteredPatients.length === 0 && (
                  <p className="py-12 text-center text-xs text-ink/45">No patients in this filter. Import a CSV, add above, or push from Google Sheets / webhook.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== LIVE CALLS ==================== */}
      {tab === "calls" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 rounded-full border border-ink/10 bg-white p-1">
              {(["all", "outbound", "inbound"] as const).map((d) => (
                <button
                  key={d}
                  onClick={() => setCallDirFilter(d)}
                  className={cn("rounded-full px-4 py-1.5 text-xs font-bold capitalize transition", callDirFilter === d ? "bg-ink text-white" : "text-ink/60")}
                >
                  {d}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <button
                onClick={async () => {
                  await apiFetch(`/api/clients/${client.id}/calls/simulate-inbound`, { method: "POST" });
                  toast({ title: "Inbound call ringing!", tone: "info" });
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-ink/15 bg-white px-3.5 py-2 text-xs font-bold hover:bg-cream"
              >
                <PhoneIncoming className="h-3.5 w-3.5 text-sky-600" /> Simulate inbound
              </button>
              <button onClick={() => setTestModal(true)} className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-700">
                <PhoneOutgoing className="h-3.5 w-3.5" /> New outbound call
              </button>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-[0.95fr_1.05fr]">
            <div className="nice-scroll max-h-[540px] divide-y divide-ink/8 overflow-y-auto rounded-3xl border border-ink/10 bg-white shadow-sm">
              {filteredCalls.length === 0 && <p className="py-16 text-center text-sm text-ink/45">No calls yet.</p>}
              {filteredCalls.map((c) => {
                const om = OUTCOME_META[c.outcome];
                const live = c.status === "ringing" || c.status === "connected";
                return (
                  <button
                    key={c.id}
                    onClick={() => setSelectedCallId(c.id)}
                    className={cn("flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-cream/60", activeCall?.id === c.id && "bg-brand-50")}
                  >
                    <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", c.direction === "inbound" ? "bg-sky-50 text-sky-600" : "bg-brand-50 text-brand-700")}>
                      {c.direction === "inbound" ? <PhoneIncoming className="h-4 w-4" /> : <PhoneOutgoing className="h-4 w-4" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold">{c.patient_name}</p>
                      <p className="truncate text-[11px] text-ink/50">
                        {c.direction === "inbound" ? c.from_number : c.to_number} · {c.provider} · {fmtDuration(c.duration_sec)}
                      </p>
                    </div>
                    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase", live ? "bg-amber-400/20 text-amber-800" : om ? om.pill : "bg-ink/8 text-ink/60")}>
                      {live && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-600" />}
                      {live ? c.status : om ? om.label : c.status}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col rounded-3xl border border-ink/10 bg-brand-950 p-6 text-white shadow-xl">
              {activeCall ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-lg font-bold">{activeCall.patient_name}</h4>
                        <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-bold uppercase text-brand-200">{activeCall.direction}</span>
                        <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-bold uppercase text-white/65">{activeCall.provider}</span>
                      </div>
                      <p className="mt-0.5 font-mono text-xs text-white/55">
                        {activeCall.direction === "inbound" ? activeCall.from_number : activeCall.to_number} · {fmtShortTime(activeCall.created_at)}
                      </p>
                    </div>
                    <span className="tabular rounded-full bg-white/10 px-3 py-1 font-mono text-xs font-bold">{fmtDuration(activeCall.duration_sec)}</span>
                  </div>

                  {activeCall.error_message && (
                    <div className="mt-3 rounded-xl border border-coral-500/40 bg-coral-500/15 p-3 text-xs text-coral-200">
                      <strong>Provider error:</strong> {activeCall.error_message}
                    </div>
                  )}

                  {activeCall.booked_slot && (
                    <div className="mt-3 flex items-center gap-2 rounded-xl border border-brand-400/30 bg-brand-500/20 px-3.5 py-2.5 text-xs font-bold text-brand-200">
                      <CalendarCheck2 className="h-4 w-4 text-brand-300" /> Booked: {activeCall.booked_slot}
                    </div>
                  )}

                  {activeCall.summary && (
                    <div className="mt-3 rounded-xl bg-white/7 p-3 text-xs leading-relaxed text-white/80">
                      <span className="block text-[10px] font-bold tracking-wider text-brand-300 uppercase">AI summary</span>
                      {activeCall.summary}
                    </div>
                  )}

                  {activeCall.recording_url && (
                    <audio controls src={activeCall.recording_url} className="mt-3 w-full h-9" />
                  )}

                  <div className="nice-scroll nice-scroll-dark mt-4 max-h-[300px] flex-1 space-y-2.5 overflow-y-auto pr-1">
                    {activeCall.transcript.length === 0 ? (
                      <p className="py-10 text-center text-xs text-white/40">
                        {activeCall.status === "ringing" || activeCall.status === "queued"
                          ? "Ringing… live transcript will stream here as soon as the call connects."
                          : "No transcript recorded for this call."}
                      </p>
                    ) : (
                      activeCall.transcript.map((l, i) => (
                        <div key={i} className={cn("animate-pop-in flex", l.from === "patient" ? "justify-end" : "justify-start")}>
                          <div className={cn("max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed", l.from === "agent" ? "rounded-tl-md bg-white/10" : "rounded-tr-md bg-brand-500")}>
                            <span className="mb-0.5 block text-[9px] font-bold tracking-wider uppercase opacity-65">
                              {l.from === "agent" ? `${client.agent_name} · AI` : activeCall.patient_name.split(" ")[0]}
                            </span>
                            {l.text}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </>
              ) : (
                <p className="py-24 text-center text-sm text-white/40">Select a call to inspect its live transcript.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== APPOINTMENTS & ANALYTICS ==================== */}
      {tab === "analytics" && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            {[
              { l: "Contact rate", v: `${analytics?.contactRate ?? 0}%`, sub: `${analytics?.connectedCalls ?? 0}/${analytics?.doneCalls ?? 0}` },
              { l: "Booking rate", v: `${analytics?.bookRate ?? 0}%`, sub: `${analytics?.bookedCount ?? 0} visits` },
              { l: "Avg duration", v: `${analytics?.avgDurationSec ?? 0}s`, sub: `${analytics?.totalMinutes ?? 0} mins total` },
              { l: "Est. AI call cost", v: client.currency === "USD" ? `$${(analytics?.totalCost ?? 0).toFixed(2)}` : `₹${Math.round(analytics?.totalCost ?? 0)}`, sub: "telephony + AI" },
              { l: "Recovered revenue", v: fmtMoney(analytics?.revenue ?? 0, client.currency), sub: `@ ${fmtMoney(client.avg_visit_value, client.currency)} / visit`, hot: true },
            ].map((k) => (
              <div key={k.l} className={cn("rounded-2xl border p-4", k.hot ? "border-brand-600/30 bg-brand-950 text-white" : "border-ink/10 bg-white")}>
                <p className={cn("text-[10px] font-bold tracking-wider uppercase", k.hot ? "text-brand-300" : "text-ink/45")}>{k.l}</p>
                <p className="tabular mt-1 font-display text-3xl font-semibold">{k.v}</p>
                <p className={cn("text-[11px]", k.hot ? "text-white/60" : "text-ink/50")}>{k.sub}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
            <div className="rounded-3xl border border-ink/10 bg-white p-5 shadow-sm">
              <p className="text-sm font-bold">Cumulative bookings over calls</p>
              <MiniCumulativeChart data={analytics?.cumulative || []} />
            </div>
            <div className="rounded-3xl border border-ink/10 bg-white p-5 shadow-sm">
              <p className="text-sm font-bold">Outcome breakdown</p>
              <div className="mt-4 space-y-2">
                {Object.entries(analytics?.outcomes || {})
                  .filter(([, n]) => n > 0)
                  .map(([k, n]) => {
                    const meta = OUTCOME_META[k] || { label: k, dot: "#999" };
                    const pct = analytics?.doneCalls ? Math.round((n / analytics.doneCalls) * 100) : 0;
                    return (
                      <div key={k} className="text-xs">
                        <div className="flex justify-between font-semibold">
                          <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: meta.dot }} /> {meta.label}</span>
                          <span className="tabular font-mono">{n} ({pct}%)</span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink/6">
                          <div className="h-full rounded-full" style={{ width: `${pct}%`, background: meta.dot }} />
                        </div>
                      </div>
                    );
                  })}
                {(!analytics || analytics.doneCalls === 0) && <p className="py-10 text-center text-xs text-ink/45">Complete a call to see outcome metrics.</p>}
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-3xl border border-ink/10 bg-white shadow-sm">
            <div className="border-b border-ink/8 bg-parchment/50 px-5 py-3.5 text-sm font-bold">
              Booked appointments ({appointments.length})
            </div>
            <div className="divide-y divide-ink/8">
              {appointments.map((a) => (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs">
                  <div>
                    <p className="text-sm font-bold">{a.patient_name} <span className="font-mono text-xs font-normal text-ink/50">· {a.patient_phone}</span></p>
                    <p className="text-ink/55">{a.reason} · {a.doctor} · via {a.source.replace("_", " ")} · sync: <strong>{a.external_sync_status}</strong></p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-brand-100 px-3 py-1 font-bold text-brand-900">{a.slot_label}</span>
                    <select
                      value={a.status}
                      onChange={async (e) => {
                        await apiFetch(`/api/clients/${client.id}/appointments/${a.id}`, {
                          method: "PATCH",
                          body: JSON.stringify({ status: e.target.value }),
                        });
                        refreshLight();
                      }}
                      className="rounded-lg border border-ink/15 px-2 py-1 text-xs font-bold"
                    >
                      <option value="confirmed">Confirmed</option>
                      <option value="completed">Completed</option>
                      <option value="rescheduled">Rescheduled</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>
                </div>
              ))}
              {appointments.length === 0 && <p className="py-10 text-center text-xs text-ink/45">No booked appointments yet.</p>}
            </div>
          </div>
        </div>
      )}

      {/* ==================== AGENT BRAIN ==================== */}
      {tab === "brain" && (
        <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="space-y-4 rounded-3xl border border-ink/10 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-base font-bold"><BrainCircuit className="h-4.5 w-4.5 text-brand-600" /> System prompt</h3>
              <button onClick={recompilePrompt} className="inline-flex items-center gap-1 rounded-xl border border-ink/15 px-3 py-1.5 text-xs font-bold hover:bg-cream">
                <RefreshCw className="h-3 w-3" /> Regenerate from profile
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
              {["{{patient_name}}", "{{reason}}", "{{detail}}", "{{preferred_slot}}"].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setBrain((b) => ({ ...b, system_prompt: b.system_prompt + " " + v }))}
                  className="rounded-md bg-brand-50 px-2 py-1 font-bold text-brand-800 hover:bg-brand-100"
                >
                  + {v}
                </button>
              ))}
            </div>
            <textarea
              rows={13}
              value={brain.system_prompt}
              onChange={(e) => setBrain((b) => ({ ...b, system_prompt: e.target.value }))}
              className="nice-scroll w-full rounded-2xl border border-ink/12 bg-cream/60 p-4 font-mono text-xs leading-relaxed outline-none focus:border-brand-600"
            />
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-ink/65">Inbound greeting (first sentence spoken on answered calls)</span>
              <input value={brain.greeting_inbound} onChange={(e) => setBrain((b) => ({ ...b, greeting_inbound: e.target.value }))} className="w-full rounded-xl border border-ink/12 px-3.5 py-2.5 text-xs outline-none focus:border-brand-600" />
            </label>
            <div className="flex flex-wrap gap-2">
              <button disabled={savingBrain} onClick={saveBrain} className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-50">
                <Save className="h-3.5 w-3.5" /> {savingBrain ? "Saving..." : "Save Agent Brain"}
              </button>
              <button onClick={() => speak(brain.greeting_inbound || brain.system_prompt.slice(0, 180))} className="inline-flex items-center gap-1.5 rounded-xl border border-ink/15 px-4 py-2.5 text-xs font-bold hover:bg-cream">
                <Mic2 className="h-3.5 w-3.5" /> Preview greeting
              </button>
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-3xl border border-ink/10 bg-white p-5 shadow-sm">
              <p className="text-sm font-bold">Voice & persona</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="mb-1 block text-[11px] font-bold text-ink/60">Agent name</span>
                  <input value={brain.agent_name} onChange={(e) => setBrain((b) => ({ ...b, agent_name: e.target.value }))} className="w-full rounded-xl border border-ink/12 px-3 py-2 text-xs" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[11px] font-bold text-ink/60">Custom voice ID (optional)</span>
                  <input value={brain.provider_voice_id} onChange={(e) => setBrain((b) => ({ ...b, provider_voice_id: e.target.value }))} placeholder="ElevenLabs / Cartesia ID" className="w-full rounded-xl border border-ink/12 px-3 py-2 text-xs font-mono" />
                </label>
              </div>
              <div className="mt-3 space-y-2">
                {voices.map((v) => (
                  <div key={v.id} className={cn("flex items-center gap-3 rounded-xl border p-2.5", brain.voice_id === v.id ? "border-brand-600 bg-brand-50" : "border-ink/10")}>
                    <button
                      onClick={() => { stopSpeak(); speak(v.sample); setBrain((b) => ({ ...b, voice_id: v.id })); }}
                      className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-full", brain.voice_id === v.id ? "bg-brand-600 text-white" : "bg-ink/8 text-ink/70")}
                    >
                      <Play className="ml-0.5 h-3 w-3" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold">{v.name}</p>
                      <p className="truncate text-[11px] text-ink/55">{v.persona}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border border-ink/10 bg-white p-5 shadow-sm">
              <p className="text-sm font-bold">Clinic profile</p>
              <div className="mt-3 grid gap-2.5 text-xs">
                <input value={brain.doctorsText} onChange={(e) => setBrain((b) => ({ ...b, doctorsText: e.target.value }))} placeholder="Doctors (comma-separated)" className="rounded-xl border border-ink/12 px-3 py-2" />
                <input value={brain.address} onChange={(e) => setBrain((b) => ({ ...b, address: e.target.value }))} placeholder="Clinic address" className="rounded-xl border border-ink/12 px-3 py-2" />
                <input value={brain.hours} onChange={(e) => setBrain((b) => ({ ...b, hours: e.target.value }))} placeholder="Hours" className="rounded-xl border border-ink/12 px-3 py-2" />
                <div className="grid grid-cols-3 gap-2">
                  <input type="time" value={brain.calling_window_start} onChange={(e) => setBrain((b) => ({ ...b, calling_window_start: e.target.value }))} className="rounded-xl border border-ink/12 px-2 py-2" />
                  <input type="time" value={brain.calling_window_end} onChange={(e) => setBrain((b) => ({ ...b, calling_window_end: e.target.value }))} className="rounded-xl border border-ink/12 px-2 py-2" />
                  <input type="number" value={brain.avg_visit_value} onChange={(e) => setBrain((b) => ({ ...b, avg_visit_value: Number(e.target.value) }))} className="rounded-xl border border-ink/12 px-2 py-2" title="Avg visit value" />
                </div>
              </div>
            </div>

            <div className="rounded-3xl border border-ink/10 bg-white p-5 shadow-sm">
              <p className="flex items-center gap-1.5 text-sm font-bold"><ShieldCheck className="h-4 w-4 text-brand-600" /> Guardrails</p>
              <div className="mt-3 space-y-2 text-xs">
                {[
                  ["voicemail", "Smart voicemail detection & drop"],
                  ["handoff", "Allow warm transfer to human front desk"],
                  ["summary", "Write AI post-call summary & outcome"],
                  ["multilingual", "Auto language detect / code-switching"],
                  ["recording", "Record calls (with consent disclosure)"],
                ].map(([k, label]) => (
                  <label key={k} className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={brain.guardrails[k as keyof typeof brain.guardrails]}
                      onChange={(e) => setBrain((b) => ({ ...b, guardrails: { ...b.guardrails, [k]: e.target.checked } }))}
                      className="accent-brand-600"
                    />
                    <span className="font-medium text-ink/80">{label}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== PLUG-IN HUB ==================== */}
      {tab === "plugins" && (
        <PluginHub
          client={client}
          system={system}
          deliveries={deliveries}
          onUpdated={handleUpdated}
          onRefreshDeliveries={() => apiFetch<{ deliveries: WebhookDelivery[] }>(`/api/clients/${client.id}/webhooks`).then((r) => setDeliveries(r.deliveries))}
          onGoToCalls={() => setTab("calls")}
          toast={toast}
        />
      )}

      {/* ==================== GO-LIVE GUIDE ==================== */}
      {tab === "guide" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-3xl border border-ink/10 bg-white p-6 shadow-sm">
            <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-[0.18em] text-brand-700 uppercase"><Server className="h-3.5 w-3.5" /> Phase 1 · Host once (15 min)</p>
            <h3 className="mt-1 font-display text-2xl font-medium">Deploy this app once for ALL clients</h3>
            <p className="mt-2 text-xs leading-relaxed text-ink/65">
              Never deploy a separate server per clinic. Push this repository to GitHub and deploy one instance — it serves the Agency Console, all Client Portals, `/widget.js`, and every webhook.
            </p>
            <ol className="mt-4 space-y-3 text-xs leading-relaxed text-ink/75">
              <li><strong>1. Pick a host (configs included):</strong> Railway (~₹450/mo, <code className="font-mono">railway.json</code>), Render (~₹600/mo, Singapore, <code className="font-mono">render.yaml</code>), or a <strong>Mumbai VPS</strong> (~₹450/mo, Hostinger/Lightsail/DO) with <code className="font-mono">docker-compose.yml</code> + Caddy SSL.</li>
              <li><strong>2. Attach a persistent volume</strong> at <code className="font-mono">/app/data</code> so <code className="font-mono">mira.db</code> survives redeploys.</li>
              <li><strong>3. Set 4 core env vars:</strong> <code className="font-mono">PUBLIC_BASE_URL</code> (your HTTPS domain), <code className="font-mono">ADMIN_PASSWORD</code>, <code className="font-mono">SESSION_SECRET</code>, and <code className="font-mono">ENCRYPTION_KEY</code> (click <em>Go live now</em> on the Agency home screen to auto-generate!).</li>
              <li><strong>4. Add <code className="font-mono">BOLNA_API_KEY</code>:</strong> One Bolna AI account (from <code className="font-mono">platform.bolna.ai</code>) powers every Indian clinic with Sarvam Indian voices, Hindi/Telugu/Hinglish/Tamil/Kannada/Marathi, and Plivo/Exotel telephony.</li>
            </ol>
          </div>

          <div className="rounded-3xl border border-ink/10 bg-white p-6 shadow-sm">
            <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-[0.18em] text-coral-600 uppercase"><Plug className="h-3.5 w-3.5" /> Phase 2 · Repeat per client (10 min)</p>
            <h3 className="mt-1 font-display text-2xl font-medium">10-minute India clinic plug-in SOP</h3>
            <ol className="mt-4 space-y-3 text-xs leading-relaxed text-ink/75">
              <li><strong>Min 1–2 · Send self-serve link:</strong> Share <code className="font-mono">{origin}/onboard</code> (or click "+ Plug in new client"). Their India prompt (IST, ₹, TRAI/DPDP) auto-compiles.</li>
              <li><strong>Min 3–4 · Link Bolna AI:</strong> In <strong>Plug-In Hub</strong>, choose <strong>Bolna AI</strong>. Leave the phone number <em>blank</em> on Day 1 to test with Bolna's built-in <code className="font-mono">+91</code> pool — or buy a dedicated Plivo/Exotel <code className="font-mono">+91</code> number (~₹150–₹400/mo). Click <strong>1-Click Sync Agent to Bolna</strong>.</li>
              <li><strong>Min 5–6 · Connect their data:</strong> Paste our <strong>Google Sheets Script</strong> into their recall sheet, drop the <strong>1-line widget</strong> on their site, or wire Practo / Justdial / Meta Ads / n8n to <code className="font-mono">/api/ingest/:slug/leads</code>.</li>
              <li><strong>Min 7–8 · Connect bookings &amp; WhatsApp:</strong> Paste their Cal.com key OR an n8n/Make webhook URL to notify the clinic on WhatsApp (Interakt/Wati/AiSensy) or MSG91 DLT SMS.</li>
              <li><strong>Min 9–10 · Test &amp; flip LIVE:</strong> Click <strong>Make test call</strong> to ring your own <code className="font-mono">+91</code> phone, forward missed calls (<code className="font-mono">**61*NUMBER#</code> on Airtel/Vi or <code className="font-mono">*403*NUMBER</code> on Jio), switch Sandbox → <strong>LIVE</strong>, and send them their private <strong>Client Portal</strong> link!</li>
            </ol>
          </div>
        </div>
      )}

      {/* Test call modal */}
      {testModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-ink/65 backdrop-blur-sm" onClick={() => setTestModal(false)} />
          <form onSubmit={runTestCall} className="animate-pop-in relative z-10 w-full max-w-md overflow-hidden rounded-3xl bg-cream shadow-2xl">
            <div className="flex items-center justify-between bg-brand-950 px-5 py-4 text-white">
              <div>
                <p className="text-[10px] font-bold tracking-widest text-brand-300 uppercase">Single call · {client.mode}</p>
                <h4 className="font-display text-xl">Place a test call</h4>
              </div>
              <button type="button" onClick={() => setTestModal(false)} className="rounded-full bg-white/10 p-1.5"><X className="h-4 w-4" /></button>
            </div>
            <div className="space-y-3 p-5 text-xs">
              <label className="block">
                <span className="mb-1 block font-bold text-ink/70">Recipient name</span>
                <input required value={testForm.name} onChange={(e) => setTestForm({ ...testForm, name: e.target.value })} className="w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2.5 text-sm" />
              </label>
              <label className="block">
                <span className="mb-1 block font-bold text-ink/70">Phone number (E.164)</span>
                <input required value={testForm.phone} onChange={(e) => setTestForm({ ...testForm, phone: e.target.value })} className="w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2.5 text-sm font-mono" />
              </label>
              <label className="block">
                <span className="mb-1 block font-bold text-ink/70">Reason for calling</span>
                <input value={testForm.reason} onChange={(e) => setTestForm({ ...testForm, reason: e.target.value })} className="w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2.5 text-sm" />
              </label>
              <p className="rounded-xl bg-brand-50 px-3 py-2 text-[11px] text-brand-900">
                {client.mode === "sandbox"
                  ? "Currently in SANDBOX mode — this simulates a realistic call & transcript in your browser with zero phone charges."
                  : `LIVE mode — will dial via ${client.voice_provider.toUpperCase()} using your configured key!`}
              </p>
              <button disabled={testBusy} type="submit" className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 py-3 text-sm font-bold text-white hover:bg-brand-700 disabled:opacity-50">
                <PhoneCall className="h-4 w-4" /> {testBusy ? "Calling..." : "Dial now"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function MiniCumulativeChart({ data }: { data: number[] }) {
  const W = 500, H = 160, P = 24;
  const max = Math.max(3, ...data);
  const pts = data.length
    ? data.map((v, i) => [P + (i / Math.max(1, data.length - 1)) * (W - P * 2), H - P - (v / max) * (H - P * 2)] as const)
    : [[P, H - P] as const];
  const line = pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `${line} L${pts[pts.length - 1][0].toFixed(1)},${H - P} L${P},${H - P} Z`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 w-full">
      <defs>
        <linearGradient id="miraArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0f7154" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#0f7154" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#miraArea)" />
      <path d={line} fill="none" stroke="#0f7154" strokeWidth="2.5" strokeLinecap="round" />
      {pts.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="3.5" fill="#fff" stroke="#0f7154" strokeWidth="2" />
      ))}
    </svg>
  );
}
