import { useEffect, useState } from "react";
import {
  CalendarCheck2,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Globe,
  KeyRound,
  PhoneForwarded,
  PhoneIncoming,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
  Webhook,
  Workflow,
  XCircle,
  Zap,
} from "lucide-react";
import { cn } from "../utils/cn";
import { apiFetch, copyText, fmtShortTime, getOrigin } from "./api";
import type { Client, ProviderId, SystemStatus, ToastMsg, WebhookDelivery } from "./types";

interface Props {
  client: Client;
  system: SystemStatus | null;
  deliveries: WebhookDelivery[];
  onUpdated: (c: Client) => void;
  onRefreshDeliveries: () => void;
  onGoToCalls: () => void;
  toast: (t: Omit<ToastMsg, "id">) => void;
}

const PROVIDERS: { id: ProviderId; name: string; region: string; note: string }[] = [
  { id: "bolna", name: "Bolna AI", region: "#1 Best for India", note: "Built-in +91 pool for Day-1 testing, Sarvam Indian voices, Plivo/Exotel DIDs, 1-click sync." },
  { id: "mock", name: "Sandbox simulator", region: "Free · Instant", note: "Simulated calls with real transcripts & webhooks. Great for client demos." },
  { id: "vapi", name: "Vapi.ai", region: "Optional · SIP", note: "Works in India via Plivo/Twilio SIP trunking + 1-click assistant provisioning." },
  { id: "twilio", name: "Twilio Direct", region: "Optional", note: "Direct REST calls + TwiML Gather powered by OpenAI (and optional SMS)." },
];

export default function PluginHub({
  client,
  system,
  deliveries,
  onUpdated,
  onRefreshDeliveries,
  onGoToCalls,
  toast,
}: Props) {
  const origin = system?.publicBaseUrl || getOrigin();
  const [revealKey, setRevealKey] = useState(false);
  const [carrier, setCarrier] = useState<"airtel" | "jio">("airtel");
  const [saving, setSaving] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const [tel, setTel] = useState({
    voice_provider: client.voice_provider,
    mode: client.mode,
    use_master_key: client.use_master_key,
    provider_api_key: "",
    provider_secret: "",
    phone_number: client.phone_number || "",
    phone_number_id: client.phone_number_id || "",
    assistant_id: client.assistant_id || "",
    transfer_number: client.transfer_number || "",
  });

  const [wid, setWid] = useState({
    widget_enabled: client.widget_enabled,
    widget_color: client.widget_color || "#0f7154",
    widget_position: client.widget_position || "bottom-right",
    widget_title: client.widget_title || "Talk to our AI Receptionist",
    widget_subtitle: client.widget_subtitle || "Get an instant callback in 15 seconds to book or reschedule.",
  });

  const [sync, setSync] = useState({
    calendar_provider: client.calendar_provider || "internal",
    calendar_api_key: "",
    calendar_event_type_id: client.calendar_event_type_id || "",
    booking_link: client.booking_link || "",
    pms_webhook_url: client.pms_webhook_url || "",
    sms_provider: client.sms_provider || "none",
    sms_webhook_url: client.sms_webhook_url || "",
  });

  useEffect(() => {
    setTel({
      voice_provider: client.voice_provider,
      mode: client.mode,
      use_master_key: client.use_master_key,
      provider_api_key: "",
      provider_secret: "",
      phone_number: client.phone_number || "",
      phone_number_id: client.phone_number_id || "",
      assistant_id: client.assistant_id || "",
      transfer_number: client.transfer_number || "",
    });
    setWid({
      widget_enabled: client.widget_enabled,
      widget_color: client.widget_color || "#0f7154",
      widget_position: client.widget_position || "bottom-right",
      widget_title: client.widget_title || "Talk to our AI Receptionist",
      widget_subtitle: client.widget_subtitle || "Get an instant callback in 15 seconds to book or reschedule.",
    });
    setSync({
      calendar_provider: client.calendar_provider || "internal",
      calendar_api_key: "",
      calendar_event_type_id: client.calendar_event_type_id || "",
      booking_link: client.booking_link || "",
      pms_webhook_url: client.pms_webhook_url || "",
      sms_provider: client.sms_provider || "none",
      sms_webhook_url: client.sms_webhook_url || "",
    });
  }, [client.id, client.assistant_id, client.mode, client.voice_provider]);

  const copy = async (val: string, label: string) => {
    await copyText(val);
    toast({ title: `${label} copied`, tone: "ok" });
  };

  const saveSection = async (section: string, payload: Record<string, unknown>, label: string) => {
    setSaving(section);
    try {
      const res = await apiFetch<{ client: Client }>(`/api/clients/${client.id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      onUpdated(res.client);
      if (section === "tel") setTel((t) => ({ ...t, provider_api_key: "", provider_secret: "" }));
      if (section === "sync") setSync((s) => ({ ...s, calendar_api_key: "" }));
      toast({ title: `${label} saved`, tone: "ok" });
    } catch (err) {
      toast({ title: "Save failed", sub: (err as Error).message, tone: "err" });
    } finally {
      setSaving(null);
    }
  };

  const provisionAgent = async () => {
    setBusy("provision");
    try {
      const res = await apiFetch<{ assistantId: string; action: string; client: Client }>(`/api/clients/${client.id}/provision`, {
        method: "POST",
      });
      onUpdated(res.client);
      toast({
        title: `${tel.voice_provider === "bolna" ? "Bolna" : "Vapi"} agent ${res.action}!`,
        sub: `ID: ${res.assistantId}`,
        tone: "ok",
      });
    } catch (err) {
      toast({ title: "1-click sync failed", sub: (err as Error).message, tone: "err" });
    } finally {
      setBusy(null);
    }
  };

  const rotateKey = async (target: "api_key" | "portal_token" | "webhook_secret") => {
    setBusy(`rot-${target}`);
    try {
      const res = await apiFetch<{ client: Client }>(`/api/clients/${client.id}/rotate-keys`, {
        method: "POST",
        body: JSON.stringify({ target }),
      });
      onUpdated(res.client);
      toast({ title: "Key rotated", sub: "Update any integrations using the old key.", tone: "info" });
    } catch (err) {
      toast({ title: "Rotate failed", sub: (err as Error).message, tone: "err" });
    } finally {
      setBusy(null);
    }
  };

  const sendTestLead = async () => {
    setBusy("lead");
    try {
      const res = await apiFetch<{ inserted: number; triggeredCalls: string[] }>(`/api/ingest/${client.slug}/leads`, {
        method: "POST",
        headers: { "X-Mira-Key": client.api_key || "" },
        body: JSON.stringify({
          name: "Test Webhook Lead",
          phone: client.currency === "USD" ? "+15125550188" : "+919848077889",
          reason: "Cleaning inquiry (Zapier test)",
          segment: "inbound_lead",
          autoCall: true,
        }),
      });
      toast({
        title: `Test lead ingested (${res.inserted})`,
        sub: res.triggeredCalls.length ? "Instant AI call triggered!" : "Saved to patient queue.",
        tone: "ok",
      });
      onGoToCalls();
    } catch (err) {
      toast({ title: "Test lead failed", sub: (err as Error).message, tone: "err" });
    } finally {
      setBusy(null);
    }
  };

  const simulateInbound = async () => {
    setBusy("inbound");
    try {
      await apiFetch(`/api/clients/${client.id}/calls/simulate-inbound`, {
        method: "POST",
        body: JSON.stringify({
          callerName: client.currency === "USD" ? "Taylor Morgan" : "Rohan Deshmukh",
          callerPhone: client.currency === "USD" ? "+15125550177" : "+919848099112",
          reason: "Book a consultation",
        }),
      });
      toast({ title: "Inbound call ringing!", sub: "Watch the AI receptionist answer live.", tone: "ok" });
      onGoToCalls();
    } catch (err) {
      toast({ title: "Failed", sub: (err as Error).message, tone: "err" });
    } finally {
      setBusy(null);
    }
  };

  const testOutboundWebhook = async () => {
    setBusy("wh");
    try {
      const res = await apiFetch<{ ok: boolean; statusCode: number; responsePreview: string }>(`/api/clients/${client.id}/webhooks/test`, {
        method: "POST",
        body: JSON.stringify({ url: sync.pms_webhook_url }),
      });
      onRefreshDeliveries();
      if (res.ok) {
        toast({ title: `Webhook delivered (HTTP ${res.statusCode})`, tone: "ok" });
      } else {
        toast({ title: `Webhook failed (HTTP ${res.statusCode})`, sub: res.responsePreview, tone: "err" });
      }
    } catch (err) {
      toast({ title: "Webhook test error", sub: (err as Error).message, tone: "err" });
    } finally {
      setBusy(null);
    }
  };

  const widgetSnippet = `<script src="${origin}/widget.js" data-client="${client.slug}" async></script>`;
  const ingestUrl = `${origin}/api/ingest/${client.slug}/leads`;
  const curlSnippet = `curl -X POST "${ingestUrl}" \\\n  -H "Content-Type: application/json" \\\n  -H "X-Mira-Key: ${revealKey ? client.api_key : "YOUR_CLIENT_API_KEY"}" \\\n  -d '{"name":"Priya Nair","phone":"${client.currency === "USD" ? "+15125550199" : "+919848011223"}","reason":"Cleaning due","segment":"overdue","autoCall":true}'`;
  const portalUrl = `${origin}/portal/${client.slug}?token=${client.portal_token}`;
  const cleanDid = (client.phone_number || "+914041239800").replace(/\s+/g, "");
  const tenDigitDid = cleanDid.replace(/^\+?91/, "");
  const providerWebhookUrl =
    tel.voice_provider === "bolna"
      ? `${origin}/api/webhooks/bolna/${client.slug}`
      : tel.voice_provider === "twilio"
        ? `${origin}/api/webhooks/twilio/${client.slug}/voice`
        : `${origin}/api/webhooks/vapi/${client.slug}`;
  const masterInboundUrl =
    tel.voice_provider === "vapi" ? `${origin}/api/webhooks/vapi/inbound` : `${origin}/api/webhooks/bolna/inbound`;
  const masterAvailable = Boolean(system?.masterKeys?.[tel.voice_provider]);

  return (
    <div className="space-y-6">
      {/* Intro banner */}
      <div className="rounded-2xl border border-brand-600/20 bg-gradient-to-r from-brand-950 via-pine to-brand-900 p-5 text-white shadow-lg sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.2em] text-brand-300 uppercase">
              <Sparkles className="h-3.5 w-3.5" /> 5-Way Plug-In Hub · {client.name}
            </p>
            <h3 className="mt-1 font-display text-2xl font-medium">Connect any clinic in under 10 minutes — zero code changes.</h3>
            <p className="mt-1 text-xs leading-relaxed text-white/70 sm:text-sm">
              Every clinic runs on this single hosted backend. Pick whichever connector matches what {client.name} already uses: website widget, call forwarding, Google Sheets, Zapier/Make/n8n, or direct phone API.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => copy(portalUrl, "White-label portal link")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/12 px-3.5 py-2.5 text-xs font-bold text-white transition hover:bg-white/20"
            >
              <Copy className="h-3.5 w-3.5" /> Copy client portal link
            </button>
            <a
              href={portalUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 py-2.5 text-xs font-bold text-white transition hover:bg-brand-400"
            >
              Open portal <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </div>

      {/* 1. VOICE PROVIDER & TELEPHONY */}
      <section className="overflow-hidden rounded-3xl border border-ink/10 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/8 bg-parchment/50 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-600 text-white font-bold text-sm">1</span>
            <div>
              <h4 className="text-base font-bold">Live Voice AI & Telephony Provider (India)</h4>
              <p className="text-xs text-ink/55">Use Bolna AI for instant +91 calls (built-in pool on Day 1, Plivo/Exotel DIDs for production).</p>
            </div>
          </div>
          <div className="flex items-center rounded-full border border-ink/10 bg-white p-1">
            {(["sandbox", "live"] as const).map((m) => (
              <button
                key={m}
                onClick={() => setTel((t) => ({ ...t, mode: m }))}
                className={cn(
                  "rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wider transition",
                  tel.mode === m
                    ? m === "live"
                      ? "bg-coral-500 text-white"
                      : "bg-ink text-white"
                    : "text-ink/50 hover:text-ink"
                )}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-5 p-6">
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {PROVIDERS.map((p) => {
              const on = tel.voice_provider === p.id;
              const hasMaster = Boolean(system?.masterKeys?.[p.id]);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setTel((t) => ({ ...t, voice_provider: p.id }))}
                  className={cn(
                    "flex flex-col rounded-2xl border p-3.5 text-left transition",
                    on ? "border-brand-600 bg-brand-50 ring-2 ring-brand-600/20" : "border-ink/10 bg-white hover:border-ink/25"
                  )}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold">{p.name}</span>
                    {p.id !== "mock" && (
                      <span className={cn("h-2 w-2 rounded-full", hasMaster ? "bg-brand-500" : "bg-stone-300")} title={hasMaster ? "Master key configured in .env" : "No master key in .env"} />
                    )}
                  </div>
                  <span className="mt-0.5 text-[10px] font-bold text-brand-700">{p.region}</span>
                  <span className="mt-1.5 text-[11px] leading-snug text-ink/55">{p.note}</span>
                </button>
              );
            })}
          </div>

          {tel.voice_provider !== "mock" && (
            <div className="grid gap-4 rounded-2xl border border-ink/10 bg-cream/60 p-4 sm:grid-cols-2">
              <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-ink/75">API key strategy (agency scale)</p>
                <div className="flex items-center rounded-xl border border-ink/10 bg-white p-0.5 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setTel((t) => ({ ...t, use_master_key: true }))}
                    className={cn("rounded-lg px-3 py-1.5 transition", tel.use_master_key ? "bg-brand-600 text-white" : "text-ink/55")}
                  >
                    Agency master key (.env)
                  </button>
                  <button
                    type="button"
                    onClick={() => setTel((t) => ({ ...t, use_master_key: false }))}
                    className={cn("rounded-lg px-3 py-1.5 transition", !tel.use_master_key ? "bg-brand-600 text-white" : "text-ink/55")}
                  >
                    Client's own key (BYO)
                  </button>
                </div>
              </div>

              {tel.use_master_key ? (
                <div className={cn("sm:col-span-2 flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold", masterAvailable ? "bg-brand-100 text-brand-900" : "bg-amber-100 text-amber-900")}>
                  {masterAvailable ? <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-700" /> : <XCircle className="h-4 w-4 shrink-0 text-amber-700" />}
                  {masterAvailable
                    ? `Master ${tel.voice_provider.toUpperCase()} key detected in server .env — ready to dial across all clients!`
                    : `Set ${tel.voice_provider.toUpperCase()}_API_KEY in your server .env (recommended when managing 10+ clients on one account), or switch to BYO key.`}
                </div>
              ) : (
                <>
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-bold text-ink/65">
                      {tel.voice_provider === "twilio" ? "Twilio Account SID" : `${tel.voice_provider.toUpperCase()} API Key`}
                      {client.has_provider_api_key && <span className="ml-1 text-brand-700">(saved: {client.provider_api_key_masked})</span>}
                    </span>
                    <input
                      type="password"
                      value={tel.provider_api_key}
                      onChange={(e) => setTel((t) => ({ ...t, provider_api_key: e.target.value }))}
                      placeholder={client.has_provider_api_key ? "Leave blank to keep existing" : "Paste secret key"}
                      className="w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2 text-xs font-mono outline-none focus:border-brand-600"
                    />
                  </label>
                  {tel.voice_provider === "twilio" && (
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-bold text-ink/65">Twilio Auth Token</span>
                      <input
                        type="password"
                        value={tel.provider_secret}
                        onChange={(e) => setTel((t) => ({ ...t, provider_secret: e.target.value }))}
                        placeholder={client.has_provider_secret ? "Leave blank to keep existing" : "Paste auth token"}
                        className="w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2 text-xs font-mono outline-none focus:border-brand-600"
                      />
                    </label>
                  )}
                </>
              )}

              <label className="block">
                <span className="mb-1 block text-[11px] font-bold text-ink/65">
                  {tel.voice_provider === "bolna" ? "Dedicated +91 number (optional on Day 1!)" : "Assigned clinic phone number (+91)"}
                </span>
                <input
                  value={tel.phone_number}
                  onChange={(e) => setTel((t) => ({ ...t, phone_number: e.target.value }))}
                  placeholder={tel.voice_provider === "bolna" ? "Leave blank to test on Bolna's +91 pool" : "+914041239800"}
                  className="w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2 text-xs font-mono outline-none focus:border-brand-600"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] font-bold text-ink/65">
                  {tel.voice_provider === "vapi" ? "Vapi Phone Number ID" : "Phone Number ID (optional — not needed for Bolna)"}
                </span>
                <input
                  value={tel.phone_number_id}
                  onChange={(e) => setTel((t) => ({ ...t, phone_number_id: e.target.value }))}
                  placeholder={tel.voice_provider === "bolna" ? "Leave blank for Bolna" : "pn_..."}
                  className="w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2 text-xs font-mono outline-none focus:border-brand-600"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] font-bold text-ink/65">
                  {tel.voice_provider === "bolna" ? "Bolna Agent ID (auto-filled on 1-click sync)" : "Assistant / Agent ID"}
                </span>
                <input
                  value={tel.assistant_id}
                  onChange={(e) => setTel((t) => ({ ...t, assistant_id: e.target.value }))}
                  placeholder="UUID from platform.bolna.ai"
                  className="w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2 text-xs font-mono outline-none focus:border-brand-600"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] font-bold text-ink/65">Human front-desk transfer number (+91)</span>
                <input
                  value={tel.transfer_number}
                  onChange={(e) => setTel((t) => ({ ...t, transfer_number: e.target.value }))}
                  placeholder="+919848011223"
                  className="w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2 text-xs font-mono outline-none focus:border-brand-600"
                />
              </label>

              <div className="sm:col-span-2 rounded-xl border border-ink/10 bg-white p-3">
                <p className="text-[10px] font-bold tracking-wider text-ink/45 uppercase">
                  {tel.voice_provider === "bolna"
                    ? "Bolna Webhook URL (paste under Agent → Extractions tab & turn Call Summary ON)"
                    : `Webhook / Server URL (paste inside ${tel.voice_provider.toUpperCase()})`}
                </p>
                <div className="mt-1.5 flex items-center gap-2">
                  <code className="flex-1 truncate font-mono text-xs text-brand-800">{providerWebhookUrl}</code>
                  <button onClick={() => copy(providerWebhookUrl, "Webhook URL")} className="rounded-lg bg-ink/5 px-2.5 py-1 text-[11px] font-bold hover:bg-ink/10">
                    Copy
                  </button>
                </div>
                {tel.voice_provider === "bolna" && (
                  <p className="mt-1.5 text-[10px] text-ink/50">
                    If your VPS uses a firewall, whitelist Bolna webhook IPs: <code className="font-mono">13.203.39.153, 13.126.9.249, 13.202.133.53</code>
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              disabled={saving === "tel"}
              onClick={() => saveSection("tel", tel, "Telephony settings")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-4 py-2.5 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" /> {saving === "tel" ? "Saving..." : "Save telephony config"}
            </button>
            {(tel.voice_provider === "bolna" || tel.voice_provider === "vapi") && (
              <button
                disabled={busy === "provision"}
                onClick={provisionAgent}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-50"
              >
                <Zap className="h-3.5 w-3.5" />
                {busy === "provision"
                  ? "Syncing..."
                  : tel.voice_provider === "bolna"
                    ? "1-Click Sync Agent to Bolna (Sarvam + Deepgram)"
                    : "1-Click Sync Assistant to Vapi"}
              </button>
            )}
            <span className="ml-auto flex items-center gap-1 text-[11px] text-ink/50">
              <ShieldCheck className="h-3.5 w-3.5 text-brand-600" />
              {system?.encryptionEnabled ? "Keys encrypted (AES-256-GCM)" : "Set ENCRYPTION_KEY in .env for AES-256-GCM"}
            </span>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* 2. WEBSITE WIDGET */}
        <section className="flex flex-col overflow-hidden rounded-3xl border border-ink/10 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-ink/8 bg-parchment/50 px-5 py-4">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white font-bold text-xs">2</span>
              <div>
                <h4 className="flex items-center gap-1.5 text-sm font-bold"><Globe className="h-4 w-4 text-brand-600" /> Website "Call Me Now" Widget</h4>
                <p className="text-[11px] text-ink/55">1-line embed for WordPress, Wix, Webflow, Shopify, HTML.</p>
              </div>
            </div>
            <label className="flex items-center gap-1.5 text-xs font-bold">
              <input type="checkbox" checked={wid.widget_enabled} onChange={(e) => setWid((w) => ({ ...w, widget_enabled: e.target.checked }))} className="accent-brand-600" />
              On
            </label>
          </div>
          <div className="flex-1 space-y-3.5 p-5">
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1 block text-[11px] font-bold text-ink/60">Accent color</span>
                <div className="flex items-center gap-2 rounded-xl border border-ink/12 px-2.5 py-1.5">
                  <input type="color" value={wid.widget_color} onChange={(e) => setWid((w) => ({ ...w, widget_color: e.target.value }))} className="h-6 w-8 cursor-pointer border-0 bg-transparent" />
                  <span className="font-mono text-xs">{wid.widget_color}</span>
                </div>
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] font-bold text-ink/60">Corner position</span>
                <select
                  value={wid.widget_position}
                  onChange={(e) => setWid((w) => ({ ...w, widget_position: e.target.value as "bottom-right" | "bottom-left" }))}
                  className="w-full rounded-xl border border-ink/12 px-3 py-2 text-xs outline-none"
                >
                  <option value="bottom-right">Bottom right</option>
                  <option value="bottom-left">Bottom left</option>
                </select>
              </label>
            </div>
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold text-ink/60">Modal headline</span>
              <input value={wid.widget_title} onChange={(e) => setWid((w) => ({ ...w, widget_title: e.target.value }))} className="w-full rounded-xl border border-ink/12 px-3 py-2 text-xs outline-none focus:border-brand-600" />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold text-ink/60">Subtitle</span>
              <input value={wid.widget_subtitle} onChange={(e) => setWid((w) => ({ ...w, widget_subtitle: e.target.value }))} className="w-full rounded-xl border border-ink/12 px-3 py-2 text-xs outline-none focus:border-brand-600" />
            </label>
            <div className="rounded-xl bg-brand-950 p-3 text-white">
              <div className="mb-1 flex items-center justify-between text-[10px] text-white/50 uppercase font-bold">
                <span>Paste before &lt;/body&gt;</span>
                <button onClick={() => copy(widgetSnippet, "Embed script")} className="inline-flex items-center gap-1 text-brand-300 hover:text-white">
                  <Copy className="h-3 w-3" /> Copy
                </button>
              </div>
              <code className="block break-all font-mono text-[11px] text-brand-200">{widgetSnippet}</code>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                disabled={saving === "wid"}
                onClick={() => saveSection("wid", wid, "Widget settings")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-700"
              >
                <Save className="h-3.5 w-3.5" /> Save widget
              </button>
              <a
                href={`/widget-preview/${client.slug}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-ink/15 px-3.5 py-2 text-xs font-bold text-ink hover:bg-parchment"
              >
                Test live widget preview <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </section>

        {/* 3. INBOUND CALL FORWARDING */}
        <section className="flex flex-col overflow-hidden rounded-3xl border border-ink/10 bg-white shadow-sm">
          <div className="flex items-center gap-3 border-b border-ink/8 bg-parchment/50 px-5 py-4">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white font-bold text-xs">3</span>
            <div>
              <h4 className="flex items-center gap-1.5 text-sm font-bold"><PhoneForwarded className="h-4 w-4 text-brand-600" /> Inbound Call Forwarding</h4>
              <p className="text-[11px] text-ink/55">Client keeps their existing clinic number — zero porting needed.</p>
            </div>
          </div>
          <div className="flex-1 space-y-3 p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-ink/65">Pick the clinic's SIM network:</p>
              <div className="flex rounded-xl border border-ink/12 bg-cream p-0.5 text-[11px] font-bold">
                <button type="button" onClick={() => setCarrier("airtel")} className={cn("rounded-lg px-2.5 py-1", carrier === "airtel" ? "bg-ink text-white" : "text-ink/60")}>
                  Airtel / Vi / BSNL
                </button>
                <button type="button" onClick={() => setCarrier("jio")} className={cn("rounded-lg px-2.5 py-1", carrier === "jio" ? "bg-ink text-white" : "text-ink/60")}>
                  Jio
                </button>
              </div>
            </div>
            <div className="space-y-2">
              {(carrier === "airtel"
                ? [
                    { label: "Forward when unanswered (recommended)", code: `**61*${tenDigitDid}#` },
                    { label: "Forward when busy", code: `**67*${tenDigitDid}#` },
                    { label: "Forward ALL calls 24/7", code: `**21*${tenDigitDid}#` },
                    { label: "Turn off all forwarding", code: "##002#" },
                  ]
                : [
                    { label: "Forward when unanswered (recommended)", code: `*403*${tenDigitDid}` },
                    { label: "Forward when busy", code: `*405*${tenDigitDid}` },
                    { label: "Forward ALL calls 24/7", code: `*401*${tenDigitDid}` },
                    { label: "Turn off (unanswered / all)", code: "*404  or  *402" },
                  ]
              ).map((item) => (
                <div key={item.label} className="flex items-center justify-between gap-2 rounded-xl border border-ink/10 bg-cream/60 px-3.5 py-2">
                  <div>
                    <p className="text-[11px] font-bold text-ink">{item.label}</p>
                    <p className="font-mono text-xs font-bold text-brand-700">{item.code}</p>
                  </div>
                  <button onClick={() => copy(item.code.split(" ")[0], "Dial code")} className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold shadow-xs ring-1 ring-ink/10 hover:bg-parchment">
                    Copy
                  </button>
                </div>
              ))}
            </div>
            <div className="rounded-xl border border-brand-600/20 bg-brand-50 p-3">
              <p className="text-[10px] font-bold tracking-wider text-brand-800 uppercase">Master multi-tenant inbound URL (1 URL for all Indian clinics)</p>
              <div className="mt-1 flex items-center gap-2">
                <code className="flex-1 truncate font-mono text-[11px] text-brand-900">{masterInboundUrl}</code>
                <button onClick={() => copy(masterInboundUrl, "Master inbound URL")} className="text-[11px] font-bold text-brand-700 underline">Copy</button>
              </div>
              <p className="mt-1 text-[10px] text-brand-900/70">Automatically matches the dialed +91 DID / Agent ID to the right clinic!</p>
            </div>
            <button
              disabled={busy === "inbound"}
              onClick={simulateInbound}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-50"
            >
              <PhoneIncoming className="h-4 w-4" /> {busy === "inbound" ? "Ringing..." : "Simulate an inbound call right now"}
            </button>
          </div>
        </section>
      </div>

      {/* 4. UNIVERSAL LEAD WEBHOOK + GOOGLE SHEETS + N8N */}
      <section className="overflow-hidden rounded-3xl border border-ink/10 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/8 bg-parchment/50 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-600 text-white font-bold text-sm">4</span>
            <div>
              <h4 className="flex items-center gap-1.5 text-base font-bold"><Webhook className="h-4 w-4 text-brand-600" /> Universal Lead & Recall Ingest (Google Sheets · Practo · Justdial · Meta Ads · Zapier · Make · n8n)</h4>
              <p className="text-xs text-ink/55">Push single leads or bulk recall lists from any CRM/spreadsheet into {client.name}'s queue.</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href={`/api/clients/${client.id}/scripts/google-sheets`}
              download
              className="inline-flex items-center gap-1.5 rounded-xl border border-brand-600/30 bg-brand-50 px-3 py-2 text-xs font-bold text-brand-800 hover:bg-brand-100"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" /> Google Sheets Script (.gs)
            </a>
            <a
              href={`/api/clients/${client.id}/scripts/n8n`}
              download
              className="inline-flex items-center gap-1.5 rounded-xl border border-ink/15 bg-white px-3 py-2 text-xs font-bold text-ink hover:bg-parchment"
            >
              <Workflow className="h-3.5 w-3.5" /> n8n Blueprint (.json)
            </a>
          </div>
        </div>
        <div className="space-y-4 p-6">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-ink/10 bg-cream/60 p-3">
              <p className="text-[10px] font-bold tracking-wider text-ink/45 uppercase">POST Endpoint</p>
              <div className="mt-1 flex items-center gap-2">
                <code className="flex-1 truncate font-mono text-xs">{ingestUrl}</code>
                <button onClick={() => copy(ingestUrl, "Ingest URL")} className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold ring-1 ring-ink/10">Copy</button>
              </div>
            </div>
            <div className="rounded-xl border border-ink/10 bg-cream/60 p-3">
              <p className="flex items-center gap-1 text-[10px] font-bold tracking-wider text-ink/45 uppercase">
                <KeyRound className="h-3 w-3" /> Client API Key (header: X-Mira-Key)
              </p>
              <div className="mt-1 flex items-center gap-1.5">
                <code className="flex-1 truncate font-mono text-xs">
                  {revealKey ? client.api_key : `${(client.api_key || "").slice(0, 14)}••••••••••••`}
                </code>
                <button onClick={() => setRevealKey(!revealKey)} className="rounded-lg bg-white p-1.5 ring-1 ring-ink/10" title="Toggle">
                  {revealKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
                <button onClick={() => copy(client.api_key || "", "API key")} className="rounded-lg bg-white px-2 py-1 text-[11px] font-bold ring-1 ring-ink/10">Copy</button>
                <button onClick={() => rotateKey("api_key")} disabled={busy === "rot-api_key"} className="rounded-lg bg-white p-1.5 ring-1 ring-ink/10 hover:text-coral-600" title="Rotate key">
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-brand-950 p-4 text-white">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-mono text-[11px] text-white/50">Example · Single lead or {"{ leads: [...] }"} batch · set autoCall: true for instant speed-to-lead</span>
              <button onClick={() => copy(curlSnippet, "cURL")} className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-bold text-brand-200 hover:bg-white/20">
                <Copy className="h-3 w-3" /> Copy cURL
              </button>
            </div>
            <pre className="overflow-x-auto font-mono text-[11.5px] leading-relaxed text-white/85">{curlSnippet}</pre>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              disabled={busy === "lead"}
              onClick={sendTestLead}
              className="inline-flex items-center gap-1.5 rounded-xl bg-coral-500 px-4 py-2.5 text-xs font-bold text-white hover:bg-coral-600 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" /> {busy === "lead" ? "Sending..." : "Send Test Lead & Trigger Instant Call"}
            </button>
            <p className="text-xs text-ink/55">
              Accepts flexible fields: <code className="font-mono">name / full_name</code>, <code className="font-mono">phone / mobile</code>, <code className="font-mono">reason / service</code>.
            </p>
          </div>
        </div>
      </section>

      {/* 5. CALENDAR & 2-WAY PMS WRITEBACK */}
      <section className="overflow-hidden rounded-3xl border border-ink/10 bg-white shadow-sm">
        <div className="flex items-center gap-3 border-b border-ink/8 bg-parchment/50 px-6 py-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-600 text-white font-bold text-sm">5</span>
          <div>
            <h4 className="flex items-center gap-1.5 text-base font-bold"><CalendarCheck2 className="h-4 w-4 text-brand-600" /> Calendar, SMS & 2-Way PMS Writeback</h4>
              <p className="text-xs text-ink/55">Push confirmed bookings, transcripts, and opt-outs back into Cal.com, Practo, DocEngage, Eka Care, Google Sheets, or WhatsApp.</p>
          </div>
        </div>
        <div className="space-y-4 p-6">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold text-ink/65">Calendar provider</span>
              <select
                value={sync.calendar_provider}
                onChange={(e) => setSync((s) => ({ ...s, calendar_provider: e.target.value as "internal" | "calcom" | "webhook" }))}
                className="w-full rounded-xl border border-ink/15 px-3.5 py-2 text-xs outline-none focus:border-brand-600"
              >
                <option value="internal">Built-in Mira calendar (zero setup)</option>
                <option value="calcom">Cal.com live 2-way sync (API)</option>
                <option value="webhook">Custom calendar via outbound webhook</option>
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold text-ink/65">Public booking link (sent in SMS fallback)</span>
              <input value={sync.booking_link} onChange={(e) => setSync((s) => ({ ...s, booking_link: e.target.value }))} placeholder="https://cal.com/clinic" className="w-full rounded-xl border border-ink/15 px-3.5 py-2 text-xs outline-none focus:border-brand-600" />
            </label>
            {sync.calendar_provider === "calcom" && (
              <>
                <label className="block">
                  <span className="mb-1 block text-[11px] font-bold text-ink/65">Cal.com API Key {client.has_calendar_api_key && <span className="text-brand-700">(saved)</span>}</span>
                  <input type="password" value={sync.calendar_api_key} onChange={(e) => setSync((s) => ({ ...s, calendar_api_key: e.target.value }))} placeholder="cal_live_..." className="w-full rounded-xl border border-ink/15 px-3.5 py-2 text-xs font-mono outline-none focus:border-brand-600" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[11px] font-bold text-ink/65">Cal.com Event Type ID</span>
                  <input value={sync.calendar_event_type_id} onChange={(e) => setSync((s) => ({ ...s, calendar_event_type_id: e.target.value }))} placeholder="123456" className="w-full rounded-xl border border-ink/15 px-3.5 py-2 text-xs font-mono outline-none focus:border-brand-600" />
                </label>
              </>
            )}
            <label className="block sm:col-span-2">
              <span className="mb-1 block text-[11px] font-bold text-ink/65">Outbound Webhook URL (fires on <code className="font-mono">appointment.booked</code> &amp; <code className="font-mono">call.completed</code>)</span>
              <input value={sync.pms_webhook_url} onChange={(e) => setSync((s) => ({ ...s, pms_webhook_url: e.target.value }))} placeholder="https://hooks.zapier.com/hooks/catch/... or https://hook.eu2.make.com/..." className="w-full rounded-xl border border-ink/15 px-3.5 py-2 text-xs font-mono outline-none focus:border-brand-600" />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold text-ink/65">SMS confirmation / fallback</span>
              <select value={sync.sms_provider} onChange={(e) => setSync((s) => ({ ...s, sms_provider: e.target.value as "none" | "msg91" | "webhook" | "twilio" }))} className="w-full rounded-xl border border-ink/15 px-3.5 py-2 text-xs outline-none">
                <option value="none">Simulated (sandbox)</option>
                <option value="msg91">MSG91 (India TRAI-DLT SMS — uses .env)</option>
                <option value="webhook">WhatsApp / SMS Webhook (Interakt · Wati · AiSensy)</option>
                <option value="twilio">Twilio SMS (optional)</option>
              </select>
            </label>
            {sync.sms_provider === "webhook" && (
              <label className="block">
                <span className="mb-1 block text-[11px] font-bold text-ink/65">SMS / WhatsApp webhook URL</span>
                <input value={sync.sms_webhook_url} onChange={(e) => setSync((s) => ({ ...s, sms_webhook_url: e.target.value }))} placeholder="https://..." className="w-full rounded-xl border border-ink/15 px-3.5 py-2 text-xs font-mono outline-none" />
              </label>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              disabled={saving === "sync"}
              onClick={() => saveSection("sync", sync, "Calendar & webhook settings")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-4 py-2.5 text-xs font-bold text-white hover:bg-brand-700"
            >
              <Save className="h-3.5 w-3.5" /> Save integrations
            </button>
            <button
              disabled={busy === "wh"}
              onClick={testOutboundWebhook}
              className="inline-flex items-center gap-1.5 rounded-xl border border-ink/15 px-4 py-2.5 text-xs font-bold text-ink hover:bg-parchment disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" /> {busy === "wh" ? "Sending..." : "Send test booking webhook"}
            </button>
            <span className="ml-auto text-[11px] text-ink/50">
              Signed with HMAC-SHA256 (<code className="font-mono">X-Mira-Signature</code>)
            </span>
          </div>

          {deliveries.length > 0 && (
            <div className="mt-3 overflow-hidden rounded-2xl border border-ink/10">
              <div className="flex items-center justify-between bg-cream/70 px-4 py-2 text-[11px] font-bold text-ink/60 uppercase">
                <span>Recent webhook deliveries</span>
                <button onClick={onRefreshDeliveries} className="inline-flex items-center gap-1 text-brand-700"><Download className="h-3 w-3 rotate-180" /> Refresh</button>
              </div>
              <div className="max-h-44 divide-y divide-ink/8 overflow-y-auto text-xs">
                {deliveries.map((d) => (
                  <div key={d.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5">
                    <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold", d.ok ? "bg-brand-100 text-brand-800" : "bg-coral-500/15 text-coral-600")}>
                      {d.status_code || "ERR"}
                    </span>
                    <span className="font-mono font-bold text-[11px]">{d.event}</span>
                    <span className="truncate text-[11px] text-ink/50">{d.target_url}</span>
                    <span className="ml-auto text-[10px] text-ink/40">{fmtShortTime(d.created_at)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
