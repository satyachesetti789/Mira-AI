import { useCallback, useEffect, useState } from "react";
import {
  CalendarCheck2,
  CheckCircle2,
  Lock,
  Pause,
  PhoneCall,
  PhoneIncoming,
  PhoneOutgoing,
  Play,
  Rocket,
  Upload,
  Users,
} from "lucide-react";
import { cn } from "../utils/cn";
import { apiFetch, fmtDuration, fmtMoney, fmtShortTime, openEventStream, OUTCOME_META, SEGMENT_META } from "./api";
import type { Analytics, Appointment, CallRecord, Client, Patient } from "./types";

export default function ClientPortal({ slug }: { slug: string }) {
  const token = new URLSearchParams(window.location.search).get("token") || "";
  const [client, setClient] = useState<Client | null>(null);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [calls, setCalls] = useState<CallRecord[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [tab, setTab] = useState<"calls" | "appointments" | "patients">("calls");
  const [selectedCall, setSelectedCall] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [cRes, aRes, clRes, apRes, pRes] = await Promise.all([
        apiFetch<{ client: Client }>(`/api/clients/${slug}`, { portalToken: token }),
        apiFetch<Analytics>(`/api/clients/${slug}/analytics`, { portalToken: token }),
        apiFetch<{ calls: CallRecord[] }>(`/api/clients/${slug}/calls`, { portalToken: token }),
        apiFetch<{ appointments: Appointment[] }>(`/api/clients/${slug}/appointments`, { portalToken: token }),
        apiFetch<{ patients: Patient[] }>(`/api/clients/${slug}/patients`, { portalToken: token }),
      ]);
      setClient(cRes.client);
      setAnalytics(aRes);
      setCalls(clRes.calls);
      setAppointments(apRes.appointments);
      setPatients(pRes.patients);
      if (!selectedCall && clRes.calls[0]) setSelectedCall(clRes.calls[0].id);
    } catch (e) {
      setError((e as Error).message || "Unable to open client portal.");
    }
  }, [slug, token, selectedCall]);

  useEffect(() => {
    load();
    const close = openEventStream({ clientSlug: slug, portalToken: token }, (ev, data) => {
      if (ev === "call.updated" && data.call) {
        const incoming = data.call as CallRecord;
        setCalls((prev) => {
          const idx = prev.findIndex((x) => x.id === incoming.id);
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = incoming;
            return next;
          }
          return [incoming, ...prev];
        });
      } else {
        load();
      }
    });
    return close;
  }, [slug, token, load]);

  const toggleStatus = async () => {
    if (!client) return;
    const next = client.status === "paused" ? "active" : "paused";
    const res = await apiFetch<{ client: Client }>(`/api/clients/${slug}`, {
      method: "PATCH",
      portalToken: token,
      body: JSON.stringify({ status: next }),
    });
    setClient(res.client);
  };

  const launchRecall = async () => {
    setBusy(true);
    setMsg("");
    try {
      const res = await apiFetch<{ queuedCount: number }>(`/api/clients/${slug}/campaigns`, {
        method: "POST",
        portalToken: token,
        body: JSON.stringify({ name: `Portal Recall · ${new Date().toLocaleDateString()}`, limit: 10, ignoreWindow: true }),
      });
      setMsg(`Launched recall drive for ${res.queuedCount} patients!`);
      setTab("calls");
      load();
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const uploadCsv = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const res = await apiFetch<{ inserted: number; skipped: number }>(`/api/clients/${slug}/patients/import-csv`, {
        method: "POST",
        portalToken: token,
        body: JSON.stringify({ csv: String(reader.result || "") }),
      });
      setMsg(`Imported ${res.inserted} patients (${res.skipped} duplicates skipped).`);
      load();
    };
    reader.readAsText(file);
  };

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cream px-4">
        <div className="max-w-md rounded-3xl border border-ink/10 bg-white p-8 text-center shadow-xl">
          <Lock className="mx-auto h-10 w-10 text-coral-500" />
          <h1 className="mt-4 font-display text-2xl">Portal link invalid or expired</h1>
          <p className="mt-2 text-sm text-ink/60">{error}</p>
        </div>
      </div>
    );
  }

  if (!client) {
    return <div className="flex min-h-screen items-center justify-center bg-cream text-sm text-ink/55">Loading clinic portal…</div>;
  }

  const accent = client.widget_color || "#0f7154";
  const activeCall = calls.find((c) => c.id === selectedCall) || calls[0];

  return (
    <div className="min-h-screen bg-cream text-ink">
      <header className="border-b border-ink/10 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl text-white font-display text-lg font-bold" style={{ background: accent }}>
              {client.name[0]}
            </span>
            <div>
              <h1 className="font-display text-xl font-semibold leading-none">{client.name}</h1>
              <p className="mt-1 text-xs text-ink/55">
                AI Receptionist: <strong>{client.agent_name}</strong> ·{" "}
                <span className={cn("font-bold uppercase", client.mode === "live" ? "text-coral-600" : "text-brand-700")}>
                  {client.mode}
                </span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={toggleStatus}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition",
                client.status === "paused" ? "bg-amber-100 text-amber-900" : "bg-brand-100 text-brand-900"
              )}
            >
              {client.status === "paused" ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              {client.status === "paused" ? "AI Paused — Resume" : "AI Active"}
            </button>
            <button
              disabled={busy}
              onClick={launchRecall}
              className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold text-white shadow-md transition hover:opacity-90 disabled:opacity-50"
              style={{ background: accent }}
            >
              <Rocket className="h-3.5 w-3.5" /> {busy ? "Launching..." : "Run recall batch"}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-7">
        {msg && (
          <div className="flex items-center gap-2 rounded-2xl border border-brand-600/20 bg-brand-50 px-4 py-3 text-xs font-bold text-brand-900">
            <CheckCircle2 className="h-4 w-4 text-brand-600" /> {msg}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { l: "Calls handled", v: analytics?.totalCalls ?? 0, sub: `${analytics?.inboundCalls ?? 0} in · ${analytics?.outboundCalls ?? 0} out` },
            { l: "Appointments booked", v: analytics?.bookedCount ?? 0, sub: `${analytics?.bookRate ?? 0}% booking rate` },
            { l: "Est. recovered revenue", v: fmtMoney(analytics?.revenue ?? 0, client.currency), sub: `@ ${fmtMoney(client.avg_visit_value, client.currency)} / visit` },
            { l: "Pending patients", v: analytics?.pendingPatients ?? 0, sub: `${analytics?.totalPatients ?? 0} total in list` },
          ].map((k) => (
            <div key={k.l} className="rounded-2xl border border-ink/10 bg-white p-4 shadow-xs">
              <p className="text-[11px] font-bold tracking-wider text-ink/45 uppercase">{k.l}</p>
              <p className="mt-1 font-display text-3xl font-semibold">{k.v}</p>
              <p className="mt-0.5 text-[11px] text-ink/50">{k.sub}</p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 rounded-full border border-ink/10 bg-white p-1">
            {[
              { id: "calls", label: "Calls & transcripts", icon: PhoneCall },
              { id: "appointments", label: "Booked visits", icon: CalendarCheck2 },
              { id: "patients", label: "Patient list", icon: Users },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id as typeof tab)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition",
                    tab === t.id ? "bg-ink text-white" : "text-ink/60 hover:text-ink"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" /> {t.label}
                </button>
              );
            })}
          </div>
          {tab === "patients" && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-bold text-white hover:bg-brand-700">
              <Upload className="h-3.5 w-3.5" /> Upload CSV
              <input type="file" accept=".csv,.txt" className="hidden" onChange={(e) => uploadCsv(e.target.files?.[0])} />
            </label>
          )}
        </div>

        {tab === "calls" && (
          <div className="grid gap-4 lg:grid-cols-[1fr_1.1fr]">
            <div className="max-h-[480px] divide-y divide-ink/8 overflow-y-auto rounded-3xl border border-ink/10 bg-white">
              {calls.length === 0 && <p className="p-8 text-center text-sm text-ink/45">No calls yet.</p>}
              {calls.map((c) => {
                const om = OUTCOME_META[c.outcome];
                return (
                  <button
                    key={c.id}
                    onClick={() => setSelectedCall(c.id)}
                    className={cn("flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-cream/60", activeCall?.id === c.id && "bg-brand-50")}
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-ink/5">
                      {c.direction === "inbound" ? <PhoneIncoming className="h-4 w-4 text-sky-600" /> : <PhoneOutgoing className="h-4 w-4 text-brand-700" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold">{c.patient_name}</p>
                      <p className="text-[11px] text-ink/50">{c.direction} · {fmtDuration(c.duration_sec)} · {fmtShortTime(c.created_at)}</p>
                    </div>
                    <span className={cn("rounded-full px-2.5 py-0.5 text-[10px] font-bold", om ? om.pill : "bg-amber-100 text-amber-800")}>
                      {om ? om.label : c.status}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="rounded-3xl border border-ink/10 bg-brand-950 p-5 text-white">
              {activeCall ? (
                <>
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <div>
                      <p className="text-base font-bold">{activeCall.patient_name}</p>
                      <p className="text-xs text-white/55">{activeCall.to_number || activeCall.from_number}</p>
                    </div>
                    <span className="rounded-full bg-white/10 px-3 py-1 font-mono text-xs">{fmtDuration(activeCall.duration_sec)}</span>
                  </div>
                  {activeCall.summary && (
                    <p className="mt-3 rounded-xl bg-white/8 p-3 text-xs leading-relaxed text-brand-200">{activeCall.summary}</p>
                  )}
                  <div className="mt-4 max-h-[300px] space-y-2.5 overflow-y-auto pr-1">
                    {activeCall.transcript.length === 0 && <p className="text-xs text-white/45">No transcript available for this call.</p>}
                    {activeCall.transcript.map((l, i) => (
                      <div key={i} className={cn("flex", l.from === "patient" ? "justify-end" : "justify-start")}>
                        <div className={cn("max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed", l.from === "agent" ? "bg-white/10" : "bg-brand-500")}>
                          {l.text}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p className="py-20 text-center text-sm text-white/45">Select a call to view its transcript.</p>
              )}
            </div>
          </div>
        )}

        {tab === "appointments" && (
          <div className="overflow-hidden rounded-3xl border border-ink/10 bg-white">
            <div className="divide-y divide-ink/8">
              {appointments.length === 0 && <p className="p-8 text-center text-sm text-ink/45">No appointments booked yet.</p>}
              {appointments.map((a) => (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                  <div>
                    <p className="text-sm font-bold">{a.patient_name} <span className="font-mono text-xs font-normal text-ink/50">· {a.patient_phone}</span></p>
                    <p className="text-xs text-ink/60">{a.reason} · {a.doctor}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-brand-100 px-3 py-1 text-xs font-bold text-brand-900">{a.slot_label}</span>
                    <span className="rounded-full bg-ink/5 px-2.5 py-1 text-[10px] font-bold uppercase text-ink/60">{a.source.replace("_", " ")}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "patients" && (
          <div className="overflow-hidden rounded-3xl border border-ink/10 bg-white">
            <div className="divide-y divide-ink/8">
              {patients.map((p) => (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-sm">
                  <div>
                    <p className="font-bold">{p.name} <span className="font-mono text-xs font-normal text-ink/50">· {p.phone}</span></p>
                    <p className="text-xs text-ink/55">{p.reason} · {p.language}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-ink/5 px-2.5 py-0.5 text-[11px] font-bold text-ink/70">{SEGMENT_META[p.segment]?.label || p.segment}</span>
                    <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-bold text-brand-800">{p.status}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
