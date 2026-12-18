import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  Copy,
  ExternalLink,
  Mic2,
  PhoneCall,
  Plug,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { cn } from "../utils/cn";
import { apiFetch, copyText, navigate } from "./api";
import type { Client } from "./types";

interface Props {
  publicMode?: boolean;
  onClose?: () => void;
  onCreated?: (client: Client) => void;
}

const INDUSTRIES = [
  { id: "dental", label: "Dental / Ortho", avgInr: 3200 },
  { id: "dermatology", label: "Dermatology / Skin / Hair", avgInr: 4500 },
  { id: "clinic", label: "Multi-Specialty / Polyclinic", avgInr: 1800 },
  { id: "physio", label: "Physiotherapy / Rehab", avgInr: 1200 },
  { id: "general", label: "Diagnostics / Clinic / Business", avgInr: 2000 },
];

const LANGUAGES = ["English", "Hindi", "Hinglish", "Telugu", "Tamil", "Kannada", "Marathi", "Gujarati", "Bengali", "Malayalam"];

const VOICES = [
  { id: "meera", name: "Meera", desc: "Warm · Indian English (Default)" },
  { id: "arjun", name: "Arjun", desc: "Calm · Deep & reassuring" },
  { id: "zara", name: "Zara", desc: "Bright · Hinglish / brisk" },
  { id: "kabir", name: "Kabir", desc: "Polished · EN + Hindi (EMI / implants)" },
];

export default function OnboardingWizard({ publicMode = false, onClose, onCreated }: Props) {
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [publicResult, setPublicResult] = useState<{ portalUrl: string; slug: string; name: string } | null>(null);

  const [form, setForm] = useState({
    name: "",
    industry: "dental",
    city: "Hyderabad",
    address: "",
    website: "",
    contact_name: "",
    contact_email: "",
    contact_phone: "",
    currency: "INR" as "INR" | "USD",
    timezone: "Asia/Kolkata",
    avg_visit_value: 3200,
    hours: "Mon–Sat, 9:30 AM – 7:30 PM",
    calling_window_start: "09:30",
    calling_window_end: "19:30",
    doctors: "Dr. Ananya Rao, Dr. Karthik Sharma",
    agent_name: "Mira",
    voice_id: "meera",
    languages: ["English", "Hindi"] as string[],
    widget_color: "#0f7154",
    voice_provider: "mock",
    mode: "sandbox",
    phone_number: "",
    booking_link: "",
    pms_webhook_url: "",
    initial_csv: "",
  });

  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  const toggleLang = (l: string) => {
    setForm((f) => ({
      ...f,
      languages: f.languages.includes(l)
        ? f.languages.length > 1
          ? f.languages.filter((x) => x !== l)
          : f.languages
        : [...f.languages, l],
    }));
  };

  const handleIndustry = (industry: string) => {
    const ind = INDUSTRIES.find((i) => i.id === industry) || INDUSTRIES[0];
    set({ industry, avg_visit_value: ind.avgInr });
  };

  const onCsvFile = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => set({ initial_csv: String(reader.result || "") });
    reader.readAsText(file);
  };

  const submit = async () => {
    setError("");
    if (!form.name.trim()) {
      setError("Please enter the clinic or business name.");
      setStep(1);
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        doctors: form.doctors.split(",").map((s) => s.trim()).filter(Boolean),
      };
      if (publicMode) {
        const res = await apiFetch<{ portalUrl: string; slug: string; client: Client }>("/api/public/onboard", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setPublicResult({ portalUrl: res.portalUrl, slug: res.slug, name: res.client.name });
      } else {
        const res = await apiFetch<{ client: Client }>("/api/clients", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        onCreated?.(res.client);
      }
    } catch (err) {
      setError((err as Error).message || "Could not create client.");
    } finally {
      setSaving(false);
    }
  };

  const steps = [
    { n: 1, label: "Clinic basics", icon: Building2 },
    { n: 2, label: "Team & hours", icon: CalendarClock },
    { n: 3, label: "AI receptionist", icon: Mic2 },
    { n: 4, label: "Connect & list", icon: Plug },
  ];

  const card = (
    <div className={cn("overflow-hidden rounded-3xl border border-ink/10 bg-cream shadow-2xl", publicMode ? "mx-auto max-w-2xl" : "w-full max-w-2xl")}>
      {/* Header */}
      <div className="flex items-center justify-between bg-brand-950 px-6 py-5 text-white">
        <div>
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.2em] text-brand-300 uppercase">
            <Sparkles className="h-3.5 w-3.5" /> {publicMode ? "Self-serve clinic setup" : "Plug in a new client"}
          </p>
          <h2 className="mt-1 font-display text-2xl font-medium">
            {publicMode ? "Launch your AI receptionist in 3 minutes" : "Onboard clinic workspace"}
          </h2>
        </div>
        {onClose && (
          <button onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 hover:bg-white/20" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {publicResult ? (
        <div className="p-8 text-center">
          <CheckCircle2 className="mx-auto h-14 w-14 text-brand-600" />
          <h3 className="mt-4 font-display text-3xl font-medium">{publicResult.name} is ready!</h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink/65">
            Your dedicated AI receptionist workspace has been created in sandbox mode. You can test recall calls right now — our team will attach your live phone number next.
          </p>
          <div className="mt-6 rounded-2xl border border-ink/10 bg-white p-4 text-left">
            <p className="text-[11px] font-bold tracking-wider text-ink/45 uppercase">Your private client portal link</p>
            <div className="mt-2 flex items-center gap-2">
              <code className="flex-1 truncate rounded-lg bg-parchment px-3 py-2 font-mono text-xs text-ink">{publicResult.portalUrl}</code>
              <button
                onClick={() => copyText(publicResult.portalUrl)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-ink px-3 py-2 text-xs font-bold text-white hover:bg-brand-700"
              >
                <Copy className="h-3.5 w-3.5" /> Copy
              </button>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <a
              href={publicResult.portalUrl}
              className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-6 py-3 text-sm font-bold text-white shadow-lg hover:bg-brand-700"
            >
              Open my client portal <ExternalLink className="h-4 w-4" />
            </a>
            <button
              onClick={() => navigate("/")}
              className="rounded-full border border-ink/15 bg-white px-6 py-3 text-sm font-bold text-ink hover:bg-parchment"
            >
              Back to home
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Stepper */}
          <div className="grid grid-cols-4 border-b border-ink/10 bg-white/70 px-4 py-3 sm:px-6">
            {steps.map((s) => {
              const Icon = s.icon;
              const active = step === s.n;
              const done = step > s.n;
              return (
                <button
                  key={s.n}
                  type="button"
                  onClick={() => setStep(s.n)}
                  className={cn(
                    "flex items-center justify-center gap-2 rounded-xl py-2 text-xs font-bold transition sm:justify-start sm:px-2",
                    active ? "text-brand-700" : done ? "text-ink/75" : "text-ink/35"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px]",
                      active ? "bg-brand-600 text-white" : done ? "bg-brand-100 text-brand-700" : "bg-ink/8 text-ink/40"
                    )}
                  >
                    {done ? "✓" : <Icon className="h-3.5 w-3.5" />}
                  </span>
                  <span className="hidden sm:inline">{s.label}</span>
                </button>
              );
            })}
          </div>

          <div className="max-h-[68vh] space-y-4 overflow-y-auto px-6 py-6">
            {step === 1 && (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block sm:col-span-2">
                    <span className="mb-1 block text-xs font-bold text-ink/70">Clinic / business name *</span>
                    <input
                      value={form.name}
                      onChange={(e) => set({ name: e.target.value })}
                      placeholder="e.g. Pearl Care Dental"
                      className="w-full rounded-xl border border-ink/15 bg-white px-4 py-2.5 text-sm outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/15"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-bold text-ink/70">Specialty / clinic type</span>
                    <select
                      value={form.industry}
                      onChange={(e) => handleIndustry(e.target.value)}
                      className="w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-600"
                    >
                      {INDUSTRIES.map((i) => (
                        <option key={i.id} value={i.id}>{i.label}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-bold text-ink/70">Region</span>
                    <div className="flex items-center justify-between rounded-xl border border-brand-600/25 bg-brand-50 px-3.5 py-2.5 text-xs font-bold text-brand-900">
                      <span>India · +91 · ₹ INR</span>
                      <span className="font-mono text-[10px] text-brand-700">IST</span>
                    </div>
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-bold text-ink/70">City</span>
                    <input
                      list="in-cities"
                      value={form.city}
                      onChange={(e) => set({ city: e.target.value })}
                      placeholder="Hyderabad"
                      className="w-full rounded-xl border border-ink/15 bg-white px-4 py-2.5 text-sm outline-none focus:border-brand-600"
                    />
                    <datalist id="in-cities">
                      {["Hyderabad", "Bengaluru", "Mumbai", "Delhi NCR", "Pune", "Chennai", "Kolkata", "Ahmedabad", "Visakhapatnam", "Vijayawada", "Jaipur", "Kochi"].map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-bold text-ink/70">Owner / front-desk phone (+91)</span>
                    <input
                      value={form.contact_phone}
                      onChange={(e) => set({ contact_phone: e.target.value })}
                      placeholder="+91 98480 11223"
                      className="w-full rounded-xl border border-ink/15 bg-white px-4 py-2.5 text-sm outline-none focus:border-brand-600"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-bold text-ink/70">Contact name</span>
                    <input
                      value={form.contact_name}
                      onChange={(e) => set({ contact_name: e.target.value })}
                      placeholder="Dr. Ananya Rao"
                      className="w-full rounded-xl border border-ink/15 bg-white px-4 py-2.5 text-sm outline-none focus:border-brand-600"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-bold text-ink/70">Contact email</span>
                    <input
                      type="email"
                      value={form.contact_email}
                      onChange={(e) => set({ contact_email: e.target.value })}
                      placeholder="desk@pearlcare.in"
                      className="w-full rounded-xl border border-ink/15 bg-white px-4 py-2.5 text-sm outline-none focus:border-brand-600"
                    />
                  </label>
                </div>
              </>
            )}

            {step === 2 && (
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block sm:col-span-2">
                  <span className="mb-1 block text-xs font-bold text-ink/70">Doctors / providers (comma-separated)</span>
                  <input
                    value={form.doctors}
                    onChange={(e) => set({ doctors: e.target.value })}
                    className="w-full rounded-xl border border-ink/15 bg-white px-4 py-2.5 text-sm outline-none focus:border-brand-600"
                  />
                </label>
                <label className="block sm:col-span-2">
                  <span className="mb-1 block text-xs font-bold text-ink/70">Clinic address (spoken when callers ask)</span>
                  <input
                    value={form.address}
                    onChange={(e) => set({ address: e.target.value })}
                    placeholder="Plot 42, Jubilee Hills, Hyderabad"
                    className="w-full rounded-xl border border-ink/15 bg-white px-4 py-2.5 text-sm outline-none focus:border-brand-600"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-ink/70">Clinic hours</span>
                  <input
                    value={form.hours}
                    onChange={(e) => set({ hours: e.target.value })}
                    className="w-full rounded-xl border border-ink/15 bg-white px-4 py-2.5 text-sm outline-none focus:border-brand-600"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-ink/70">Avg. visit value ({form.currency})</span>
                  <input
                    type="number"
                    value={form.avg_visit_value}
                    onChange={(e) => set({ avg_visit_value: Number(e.target.value) })}
                    className="w-full rounded-xl border border-ink/15 bg-white px-4 py-2.5 text-sm outline-none focus:border-brand-600"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-ink/70">Allowed outbound start</span>
                  <input
                    type="time"
                    value={form.calling_window_start}
                    onChange={(e) => set({ calling_window_start: e.target.value })}
                    className="w-full rounded-xl border border-ink/15 bg-white px-4 py-2.5 text-sm outline-none focus:border-brand-600"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-ink/70">Allowed outbound end</span>
                  <input
                    type="time"
                    value={form.calling_window_end}
                    onChange={(e) => set({ calling_window_end: e.target.value })}
                    className="w-full rounded-xl border border-ink/15 bg-white px-4 py-2.5 text-sm outline-none focus:border-brand-600"
                  />
                </label>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-xs font-bold text-ink/70">AI receptionist name</span>
                    <input
                      value={form.agent_name}
                      onChange={(e) => set({ agent_name: e.target.value })}
                      placeholder="Mira"
                      className="w-full rounded-xl border border-ink/15 bg-white px-4 py-2.5 text-sm outline-none focus:border-brand-600"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-bold text-ink/70">Brand accent color (for widget)</span>
                    <div className="flex items-center gap-2 rounded-xl border border-ink/15 bg-white px-3 py-1.5">
                      <input type="color" value={form.widget_color} onChange={(e) => set({ widget_color: e.target.value })} className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent" />
                      <span className="font-mono text-xs text-ink/70">{form.widget_color}</span>
                    </div>
                  </label>
                </div>
                <div>
                  <span className="mb-1.5 block text-xs font-bold text-ink/70">Voice persona</span>
                  <div className="grid grid-cols-2 gap-2">
                    {VOICES.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => set({ voice_id: v.id })}
                        className={cn(
                          "rounded-xl border p-3 text-left transition",
                          form.voice_id === v.id ? "border-brand-600 bg-brand-50 ring-1 ring-brand-600" : "border-ink/12 bg-white hover:border-ink/25"
                        )}
                      >
                        <p className="text-sm font-bold">{v.name}</p>
                        <p className="text-[11px] text-ink/55">{v.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="mb-1.5 block text-xs font-bold text-ink/70">Languages supported</span>
                  <div className="flex flex-wrap gap-2">
                    {LANGUAGES.map((l) => {
                      const on = form.languages.includes(l);
                      return (
                        <button
                          key={l}
                          type="button"
                          onClick={() => toggleLang(l)}
                          className={cn(
                            "rounded-full border px-3.5 py-1.5 text-xs font-bold transition",
                            on ? "border-brand-600 bg-brand-600 text-white" : "border-ink/15 bg-white text-ink/65"
                          )}
                        >
                          {l}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <p className="rounded-xl border border-brand-600/20 bg-brand-50 px-4 py-3 text-xs text-brand-900">
                  We auto-compile a production-ready inbound + outbound prompt using this clinic's doctors, services, hours, and languages. You can customize every word inside <strong>Agent Brain</strong>.
                </p>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-4">
                {!publicMode && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="mb-1 block text-xs font-bold text-ink/70">Voice provider</span>
                      <select
                        value={form.voice_provider}
                        onChange={(e) => set({ voice_provider: e.target.value })}
                        className="w-full rounded-xl border border-ink/15 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-600"
                      >
                        <option value="bolna">Bolna AI — #1 Recommended for India (+91)</option>
                        <option value="mock">Sandbox simulator (free, instant)</option>
                        <option value="vapi">Vapi.ai (with SIP / Twilio)</option>
                        <option value="twilio">Twilio Direct (TwiML + OpenAI)</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-xs font-bold text-ink/70">Dedicated +91 number (optional)</span>
                      <input
                        value={form.phone_number}
                        onChange={(e) => set({ phone_number: e.target.value })}
                        placeholder="Leave blank to use Bolna +91 pool"
                        className="w-full rounded-xl border border-ink/15 bg-white px-4 py-2.5 text-sm outline-none focus:border-brand-600"
                      />
                    </label>
                  </div>
                )}
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-ink/70">Booking link (Cal.com / Calendly / Practo — optional)</span>
                  <input
                    value={form.booking_link}
                    onChange={(e) => set({ booking_link: e.target.value })}
                    placeholder="https://cal.com/pearl-care"
                    className="w-full rounded-xl border border-ink/15 bg-white px-4 py-2.5 text-sm outline-none focus:border-brand-600"
                  />
                </label>
                {!publicMode && (
                  <label className="block">
                    <span className="mb-1 block text-xs font-bold text-ink/70">2-way webhook URL (Zapier / Make / n8n — optional)</span>
                    <input
                      value={form.pms_webhook_url}
                      onChange={(e) => set({ pms_webhook_url: e.target.value })}
                      placeholder="https://hooks.zapier.com/hooks/catch/..."
                      className="w-full rounded-xl border border-ink/15 bg-white px-4 py-2.5 text-sm outline-none focus:border-brand-600"
                    />
                  </label>
                )}
                <div className="rounded-2xl border border-dashed border-ink/20 bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-ink">Optional: Upload initial recall CSV</p>
                      <p className="text-[11px] text-ink/50">Columns: name, phone, reason, segment</p>
                    </div>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-ink px-3 py-2 text-xs font-bold text-white hover:bg-brand-700">
                      <Upload className="h-3.5 w-3.5" /> Choose CSV
                      <input type="file" accept=".csv,.txt" className="hidden" onChange={(e) => onCsvFile(e.target.files?.[0])} />
                    </label>
                  </div>
                  <textarea
                    rows={3}
                    value={form.initial_csv}
                    onChange={(e) => set({ initial_csv: e.target.value })}
                    placeholder={`Priya Nair, +919848055112, Cleaning due, overdue\nRahul Verma, +919949022334, Missed filling, noshow`}
                    className="mt-3 w-full rounded-xl border border-ink/10 bg-cream/60 p-3 font-mono text-xs outline-none focus:border-brand-600"
                  />
                </div>
              </div>
            )}

            {error && <p className="rounded-xl bg-coral-500/10 px-4 py-2.5 text-xs font-bold text-coral-600">{error}</p>}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between border-t border-ink/10 bg-white/70 px-6 py-4">
            <button
              type="button"
              onClick={() => (step > 1 ? setStep(step - 1) : onClose?.())}
              className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold text-ink/65 hover:bg-ink/5 hover:text-ink"
            >
              <ArrowLeft className="h-4 w-4" /> {step > 1 ? "Back" : "Cancel"}
            </button>
            {step < 4 ? (
              <button
                type="button"
                onClick={() => setStep(step + 1)}
                className="inline-flex items-center gap-1.5 rounded-full bg-ink px-6 py-2.5 text-sm font-bold text-white hover:bg-brand-700"
              >
                Next <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={submit}
                className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-6 py-2.5 text-sm font-bold text-white shadow-lg shadow-brand-600/25 hover:bg-brand-700 disabled:opacity-60"
              >
                <PhoneCall className="h-4 w-4" /> {saving ? "Creating workspace..." : "Create clinic workspace"}
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );

  if (publicMode) {
    return (
      <div className="min-h-screen bg-cream px-4 py-10 sm:py-16">
        <div className="mx-auto mb-6 flex max-w-2xl items-center justify-between">
          <button onClick={() => navigate("/")} className="flex items-center gap-2 font-display text-xl font-semibold text-ink">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
              <PhoneCall className="h-4 w-4" />
            </span>
            Mira Health AI
          </button>
          <span className="rounded-full border border-ink/10 bg-white px-3 py-1 text-xs font-bold text-ink/60">No credit card required</span>
        </div>
        {card}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink/70 backdrop-blur-sm" onClick={onClose} />
      <div className="animate-pop-in relative z-10 w-full max-w-2xl">{card}</div>
    </div>
  );
}
