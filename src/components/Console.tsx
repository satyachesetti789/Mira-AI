import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  Rocket,
  Pause,
  Play,
  RotateCcw,
  PhoneOutgoing,
  PhoneCall,
  PhoneMissed,
  MessageSquareText,
  CalendarCheck2,
  Upload,
  Users,
  Mic2,
  BrainCircuit,
  BarChart3,
  Radio,
  ChevronRight,
  CheckCircle2,
  Clock3,
  Zap,
  FileUp,
} from "lucide-react";
import { cn } from "../utils/cn";
import {
  verticals,
  verticalOrder,
  voices,
  outcomes,
  type VerticalId,
  type Lead,
  type SegmentId,
  type OutcomeId,
  type ScriptLine,
} from "../data";
import { Reveal, SectionHeading, speak, stopSpeak } from "./chrome";

/* ------------------------------- types ------------------------------- */

type CallStatus = "queued" | "ringing" | "connected" | "wrapping" | "done";
type Phase = "idle" | "running" | "paused" | "done";
type Tab = "launch" | "live" | "analytics" | "brain";

interface SimCall {
  key: string;
  patient: Lead;
  status: CallStatus;
  outcome?: OutcomeId;
  lines: ScriptLine[];
  shown: number;
  ticks: number;
  duration: number;
}

interface FeedEvent {
  id: number;
  text: string;
  time: string;
  tone: "book" | "info" | "warn" | "sms";
}

interface Toast {
  id: number;
  title: string;
  sub: string;
}

const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");

function pickOutcome(sms: boolean, bookRate: number): OutcomeId {
  const r = Math.random();
  const b = bookRate;
  if (r < b) return "booked";
  if (r < b + 0.16) return "callback";
  if (r < b + 0.16 + (sms ? 0.15 : 0.04)) return "sms";
  if (r < b + 0.16 + 0.15 + 0.07) return "declined";
  return "voicemail";
}

function parseCSV(text: string): Lead[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 30);
  const out: Lead[] = [];
  lines.forEach((ln, i) => {
    if (i === 0 && /name/i.test(ln) && /phone/i.test(ln)) return;
    const parts = ln.split(/[,;\t]/).map((s) => s.trim());
    if (parts.length >= 2 && parts[0]) {
      out.push({
        id: `csv-${Date.now()}-${i}`,
        name: parts[0].slice(0, 40),
        phone: (parts[1] || "—").slice(0, 20),
        segment: "overdue",
        reason: parts[2]?.slice(0, 40) || "Follow-up due",
        hook: parts[2]?.slice(0, 60) || "you're on our follow-up list",
        lastTouch: "—",
        slot: ["Tue · 10:00 AM", "Wed · 9:30 AM", "Thu · 5:30 PM", "Fri · 11:15 AM"][i % 4],
        language: "English",
      });
    }
  });
  return out;
}

/* ---------------------------- small pieces ---------------------------- */

function Toggle({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn("relative h-6 w-11 shrink-0 rounded-full transition", on ? "bg-brand-500" : "bg-white/15")}
      aria-label="toggle"
    >
      <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all", on ? "left-[22px]" : "left-0.5")} />
    </button>
  );
}

function Slider({
  value, min, max, step = 1, onChange, format,
}: {
  value: number; min: number; max: number; step?: number; onChange: (v: number) => void; format?: (v: number) => string;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="flex items-center gap-3">
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="slider slider-dark w-full"
        style={{ "--fill": `${pct}%` } as CSSProperties}
      />
      <span className="tabular w-20 shrink-0 text-right font-mono text-xs font-bold text-brand-200">
        {format ? format(value) : value}
      </span>
    </div>
  );
}

function StatusPill({ call }: { call: SimCall }) {
  if (call.status === "done" && call.outcome) {
    const o = outcomes[call.outcome];
    return (
      <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold whitespace-nowrap", o.color)}>
        <span className="h-1.5 w-1.5 rounded-full bg-white/90" /> {o.label}
      </span>
    );
  }
  const map: Record<CallStatus, { label: string; cls: string }> = {
    queued: { label: "Queued", cls: "bg-white/10 text-white/60" },
    ringing: { label: "Ringing…", cls: "bg-amber-400/20 text-amber-300 animate-pulse" },
    connected: { label: "Connected", cls: "bg-brand-500/25 text-brand-200" },
    wrapping: { label: "Wrapping…", cls: "bg-sky-400/20 text-sky-300" },
    done: { label: "Done", cls: "bg-white/10 text-white/60" },
  };
  const m = map[call.status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold whitespace-nowrap", m.cls)}>
      {(call.status === "ringing" || call.status === "connected") && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />}
      {m.label}
    </span>
  );
}

/* -------------------------------- console -------------------------------- */

export default function Console() {
  const [tab, setTab] = useState<Tab>("launch");
  const [vertId, setVertId] = useState<VerticalId>("healthcare");
  const V = verticals[vertId];

  // config
  const [segFilter, setSegFilter] = useState<SegmentId | "all">("all");
  const [maxCalls, setMaxCalls] = useState(10);
  const [voiceId, setVoiceId] = useState("meera");
  const [attempts, setAttempts] = useState(3);
  const [smsFallback, setSmsFallback] = useState(true);
  const [window_, setWindow_] = useState("10 AM – 1 PM");
  const [campaignName, setCampaignName] = useState("December recall drive");
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [customList, setCustomList] = useState<Lead[] | null>(null);

  // reset the workspace whenever the segment switch changes
  useEffect(() => {
    const v = verticals[vertId];
    setPrompt(v.prompt);
    setCampaignName(v.campaign);
    setCustomList(null);
    setSegFilter("all");
    setMaxCalls(10);
    setRoiList(v.roi.list);
    setRoiRate(v.roi.rate);
    setRoiValue(v.roi.value);
    stopSpeak();
    if (phase !== "idle") setPhase("idle");
    setRunId((r) => r + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vertId]);

  // run
  const [runId, setRunId] = useState(0);
  const [calls, setCalls] = useState<SimCall[]>([]);
  const [phase, setPhase] = useState<Phase>("idle");
  const [feed, setFeed] = useState<FeedEvent[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [selected, setSelected] = useState<string | null>(null);

  // brain
  const [prompt, setPrompt] = useState(verticals.healthcare.prompt);
  const [warmth, setWarmth] = useState(80);
  const [pace, setPace] = useState(55);
  const [persist, setPersist] = useState(65);
  const [flags, setFlags] = useState({ voicemail: true, handoff: true, summary: true, insurance: false, hindi: true, recording: true });

  // roi
  const [roiList, setRoiList] = useState(2000);
  const [roiRate, setRoiRate] = useState(32);
  const [roiValue, setRoiValue] = useState(2800);

  const idRef = useRef(1);
  const seenRef = useRef<Set<string>>(new Set());
  const fileRef = useRef<HTMLInputElement>(null);

  const baseList = useMemo(() => {
    const src = customList ?? V.leads;
    const filtered = segFilter === "all" ? src : src.filter((p) => p.segment === segFilter);
    return filtered.slice(0, maxCalls);
  }, [segFilter, maxCalls, customList, V.leads]);

  const buildQueue = (list: Lead[], rid: number, sms: boolean): SimCall[] =>
    list.map((p) => {
      const outcome = pickOutcome(sms, V.segments[p.segment].bookRate);
      return { key: `${rid}-${p.id}`, patient: p, status: "queued", outcome, lines: V.buildTranscript(p, outcome), shown: 0, ticks: 0, duration: 0 };
    });

  // (re)build queue while idle
  useEffect(() => {
    if (phase === "idle") {
      setCalls(buildQueue(baseList, runId, smsFallback));
      setFeed([]);
      setSelected(null);
      seenRef.current = new Set();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseList, runId, phase === "idle" ? "idle" : "x"]);

  // engine tick
  useEffect(() => {
    if (phase !== "running") return;
    const ms = speed === 1 ? 750 : 320;
    const t = setInterval(() => {
      setCalls((prev) => {
        const next = prev.map((c) => ({ ...c, patient: c.patient, lines: c.lines }));
        for (const c of next) {
          if (c.status === "ringing") {
            c.ticks++;
            if (c.ticks >= 2) {
              if (Math.random() < 0.88) {
                c.status = "connected";
                c.ticks = 0;
                c.shown = c.lines.length > 0 ? 1 : 0;
              } else {
                c.status = "done";
                c.outcome = Math.random() < 0.7 ? "no-answer" : "failed";
                c.lines = [];
                c.shown = 0;
              }
            }
          } else if (c.status === "connected") {
            c.duration += 9;
            if (c.shown < c.lines.length) c.shown++;
            else {
              c.ticks++;
              if (c.ticks >= 1) {
                c.status = "wrapping";
                c.ticks = 0;
              }
            }
          } else if (c.status === "wrapping") {
            c.ticks++;
            if (c.ticks >= 1) c.status = "done";
          }
        }
        const active = next.filter((c) => c.status === "ringing" || c.status === "connected" || c.status === "wrapping").length;
        if (active < 3) {
          const q = next.find((c) => c.status === "queued");
          if (q) {
            q.status = "ringing";
            q.ticks = 0;
          }
        }
        return next;
      });
    }, ms);
    return () => clearInterval(t);
  }, [phase, speed]);

  // completion
  useEffect(() => {
    if (phase === "running" && calls.length > 0 && calls.every((c) => c.status === "done")) {
      setPhase("done");
      const booked = calls.filter((c) => c.outcome === "booked").length;
      pushToast("Campaign complete", `${booked} ${V.bookedCount} booked from ${calls.length} dials`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calls, phase]);

  const pushToast = (title: string, sub: string) => {
    const id = idRef.current++;
    setToasts((t) => [...t.slice(-2), { id, title, sub }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  };

  // feed diffing
  useEffect(() => {
    const now = () =>
      new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    const fresh: FeedEvent[] = [];
    for (const c of calls) {
      const k1 = `${c.key}:ringing`;
      const k2 = `${c.key}:done:${c.outcome}`;
      if ((c.status === "ringing" || c.status === "connected" || c.status === "wrapping" || c.status === "done") && !seenRef.current.has(k1)) {
        seenRef.current.add(k1);
        fresh.push({ id: idRef.current++, text: `Dialling ${c.patient.name} · ${c.patient.reason}`, time: now(), tone: "info" });
      }
      if (c.status === "done" && c.outcome && !seenRef.current.has(k2)) {
        seenRef.current.add(k2);
        const nm = c.patient.name.split(" ")[0];
        if (c.outcome === "booked") {
          fresh.push({ id: idRef.current++, text: `${c.patient.name} · ${V.bookLabel} · ${c.patient.slot}`, time: now(), tone: "book" });
          pushToast(V.bookedToast, `${c.patient.name} · ${c.patient.slot}`);
          if (!selected) setSelected(c.key);
        } else if (c.outcome === "callback") fresh.push({ id: idRef.current++, text: `${nm} asked for a callback — retry scheduled`, time: now(), tone: "warn" });
        else if (c.outcome === "sms") fresh.push({ id: idRef.current++, text: `SMS with booking link sent to ${nm}`, time: now(), tone: "sms" });
        else if (c.outcome === "declined") fresh.push({ id: idRef.current++, text: `${nm} opted out — added to DNC`, time: now(), tone: "warn" });
        else if (c.outcome === "voicemail") fresh.push({ id: idRef.current++, text: `Voicemail dropped for ${nm} + SMS fallback`, time: now(), tone: "sms" });
        else if (c.outcome === "no-answer") fresh.push({ id: idRef.current++, text: `No answer from ${nm} — attempt 1 of ${attempts}`, time: now(), tone: "info" });
        else fresh.push({ id: idRef.current++, text: `Call to ${nm} failed — queued for retry`, time: now(), tone: "warn" });
      }
    }
    if (fresh.length) setFeed((f) => [...fresh.reverse(), ...f].slice(0, 40));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calls]);

  const stats = useMemo(() => {
    const done = calls.filter((c) => c.status === "done");
    const by = (o: OutcomeId) => done.filter((c) => c.outcome === o).length;
    const connected = done.filter((c) => c.outcome === "booked" || c.outcome === "callback" || c.outcome === "sms" || c.outcome === "declined" || c.outcome === "voicemail").length;
    const dur = done.filter((c) => c.duration > 0);
    return {
      total: calls.length,
      done: done.length,
      booked: by("booked"),
      callback: by("callback"),
      sms: by("sms"),
      declined: by("declined"),
      voicemail: by("voicemail"),
      noanswer: by("no-answer"),
      failed: by("failed"),
      connected,
      contactRate: done.length ? Math.round((connected / done.length) * 100) : 0,
      bookRate: done.length ? Math.round((by("booked") / done.length) * 100) : 0,
      avgDur: dur.length ? Math.round(dur.reduce((a, c) => a + c.duration, 0) / dur.length) : 0,
      revenue: by("booked") * V.revenueUnit,
    };
  }, [calls, V.revenueUnit]);

  const cumulative = useMemo(() => {
    let n = 0;
    return calls.filter((c) => c.status === "done").map((c) => {
      if (c.outcome === "booked") n++;
      return n;
    });
  }, [calls]);

  const start = () => {
    stopSpeak();
    if (phase === "done" || calls.length === 0) {
      const rid = runId + 1;
      setRunId(rid);
      setCalls(buildQueue(baseList, rid, smsFallback));
      seenRef.current = new Set();
    }
    setFeed([]);
    setPhase("running");
    setTab("live");
    pushToast("Campaign launched", `${baseList.length} ${V.unit} · ${voices.find((v) => v.id === voiceId)?.name} on the line`);
  };

  const reset = () => {
    stopSpeak();
    setPhase("idle");
    const rid = runId + 1;
    setRunId(rid);
  };

  const sel = calls.find((c) => c.key === selected) ?? [...calls].reverse().find((c) => c.status !== "queued") ?? calls[0];

  const onFile = (f: File | undefined) => {
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      const list = parseCSV(String(r.result || ""));
      if (list.length === 0) {
        pushToast("No rows found", "CSV needs: name, phone, reason");
        return;
      }
      setCustomList(list);
      setSegFilter("all");
      setMaxCalls(Math.min(14, list.length));
      pushToast("List imported", `${list.length} ${V.unit} ready to dial`);
    };
    r.readAsText(f);
  };

  const roiBooked = Math.round(roiList * (roiRate / 100));
  const roiRevenue = roiBooked * roiValue;
  const roiCost = roiList * 1.5 * 8 + 12999;
  const roiMultiple = roiCost > 0 ? (roiRevenue / roiCost).toFixed(1) : "0";

  const tabs: { id: Tab; label: string; icon: typeof Rocket }[] = [
    { id: "launch", label: "Launch", icon: Rocket },
    { id: "live", label: "Live calls", icon: Radio },
    { id: "analytics", label: "Analytics", icon: BarChart3 },
    { id: "brain", label: "Agent brain", icon: BrainCircuit },
  ];

  const voice = voices.find((v) => v.id === voiceId)!;

  return (
    <section id="demo" className="relative scroll-mt-20 overflow-hidden bg-brand-950 py-20 text-white lg:py-28">
      <div className="dot-grid absolute inset-0 opacity-[0.12] invert" />
      <div className="pointer-events-none absolute top-0 left-1/4 h-80 w-[600px] rounded-full bg-brand-500/20 blur-[130px]" />
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          dark
          eyebrow="Interactive demo · live simulator"
          title={
            <>
              Don't take our word for it. <span className="text-brand-300 italic">Run a campaign.</span>
            </>
          }
          copy="This is a working simulator of the Mira console — pick a segment, configure a campaign, launch it, and watch outcomes roll in with transcripts, bookings and revenue."
        />

        {/* segment switcher */}
        <Reveal delay={70}>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
            <span className="mr-2 text-[11px] font-bold tracking-[0.18em] text-white/40 uppercase">Segment</span>
            {verticalOrder.map((id) => (
              <button
                key={id}
                disabled={phase === "running"}
                onClick={() => setVertId(id)}
                className={cn(
                  "rounded-full px-4 py-2 text-[13px] font-bold transition disabled:opacity-50",
                  vertId === id ? "bg-white text-ink shadow-lg" : "bg-white/8 text-white/65 ring-1 ring-white/10 hover:bg-white/12 hover:text-white"
                )}
              >
                {verticals[id].label}
              </button>
            ))}
          </div>
        </Reveal>

        <Reveal delay={120}>
          <div className="relative mt-10 overflow-hidden rounded-[28px] border border-white/12 bg-[#0a1f1b]/90 shadow-2xl backdrop-blur">
            {/* console header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4 sm:px-7">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-400 to-brand-600">
                  <PhoneCall className="h-5 w-5 text-white" />
                </span>
                <div>
                  <p className="text-sm font-bold">Campaign console · {V.business}</p>
                  <p className="flex items-center gap-1.5 text-xs text-white/55">
                    <span className={cn("h-1.5 w-1.5 rounded-full", phase === "running" ? "animate-pulse bg-brand-400" : "bg-white/30")} />
                    {phase === "running" ? "Dialling live — 3 parallel lines" : phase === "paused" ? "Paused" : phase === "done" ? "Campaign complete" : "Ready to launch"}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center rounded-full bg-white/8 p-1 ring-1 ring-white/10">
                  {[1, 2].map((s) => (
                    <button
                      key={s}
                      onClick={() => setSpeed(s as 1 | 2)}
                      className={cn("rounded-full px-3 py-1 text-xs font-bold transition", speed === s ? "bg-white text-ink" : "text-white/60 hover:text-white")}
                    >
                      {s}×
                    </button>
                  ))}
                </div>
                {phase === "running" ? (
                  <button onClick={() => setPhase("paused")} className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-5 py-2.5 text-sm font-bold text-ink transition hover:bg-amber-300">
                    <Pause className="h-4 w-4" /> Pause
                  </button>
                ) : phase === "paused" ? (
                  <button onClick={() => setPhase("running")} className="inline-flex items-center gap-1.5 rounded-full bg-brand-500 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-brand-400">
                    <Play className="h-4 w-4" /> Resume
                  </button>
                ) : (
                  <button onClick={start} className="inline-flex items-center gap-1.5 rounded-full bg-coral-500 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-coral-500/30 transition hover:bg-coral-600">
                    <Rocket className="h-4 w-4" /> {phase === "done" ? "Relaunch" : "Launch campaign"}
                  </button>
                )}
                <button onClick={reset} className="flex h-10 w-10 items-center justify-center rounded-full bg-white/8 text-white/70 ring-1 ring-white/10 transition hover:bg-white/15 hover:text-white" aria-label="Reset">
                  <RotateCcw className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* progress */}
            <div className="border-b border-white/10 bg-white/[0.02] px-5 py-3 sm:px-7">
              <div className="flex items-center justify-between text-xs font-semibold text-white/60">
                <span>
                  {stats.done}/{stats.total} calls complete
                  {stats.booked > 0 && <span className="text-brand-300"> · {stats.booked} booked</span>}
                </span>
                <span className="tabular font-mono">{stats.total ? Math.round((stats.done / stats.total) * 100) : 0}%</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-gradient-to-r from-brand-400 to-brand-300 transition-all duration-500" style={{ width: `${stats.total ? (stats.done / stats.total) * 100 : 0}%` }} />
              </div>
            </div>

            {/* tabs */}
            <div className="flex gap-1 overflow-x-auto border-b border-white/10 px-4 pt-3 sm:px-6">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={cn(
                    "flex shrink-0 items-center gap-2 rounded-t-xl px-4 py-2.5 text-sm font-bold transition",
                    tab === t.id ? "bg-white/10 text-white" : "text-white/50 hover:bg-white/5 hover:text-white"
                  )}
                >
                  <t.icon className="h-4 w-4" />
                  {t.label}
                  {t.id === "live" && phase === "running" && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-coral-400" />}
                </button>
              ))}
            </div>

            <div className="min-h-[520px] p-5 sm:p-7">
              {/* ================= LAUNCH ================= */}
              {tab === "launch" && (
                <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
                  <div className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.04] p-5 sm:p-6">
                    <div>
                      <label className="mb-1.5 block text-xs font-bold tracking-wider text-white/60 uppercase">Campaign name</label>
                      <input
                        value={campaignName}
                        onChange={(e) => setCampaignName(e.target.value)}
                        disabled={phase === "running"}
                        className="w-full rounded-xl border border-white/10 bg-brand-950/60 px-4 py-3 text-sm font-semibold outline-none placeholder:text-white/30 focus:border-brand-400 disabled:opacity-60"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-bold tracking-wider text-white/60 uppercase">{V.segmentNoun}</label>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {(["all", "overdue", "cancelled", "noshow", "treatment"] as const).map((s) => (
                          <button
                            key={s}
                            disabled={phase === "running"}
                            onClick={() => setSegFilter(s)}
                            className={cn(
                              "rounded-xl border px-3 py-2.5 text-xs font-bold transition disabled:opacity-50",
                              segFilter === s ? "border-brand-400 bg-brand-500/25 text-white" : "border-white/10 bg-white/[0.03] text-white/60 hover:border-white/25 hover:text-white"
                            )}
                          >
                            {s === "all" ? "All segments" : V.segments[s].label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="mb-1.5 block text-xs font-bold tracking-wider text-white/60 uppercase">Call window</label>
                        <div className="space-y-1.5">
                          {["10 AM – 1 PM", "4 PM – 8 PM"].map((w) => (
                            <button
                              key={w}
                              disabled={phase === "running"}
                              onClick={() => setWindow_(w)}
                              className={cn(
                                "flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition disabled:opacity-50",
                                window_ === w ? "border-brand-400 bg-brand-500/25 text-white" : "border-white/10 text-white/60 hover:text-white"
                              )}
                            >
                              <Clock3 className="h-3.5 w-3.5" /> {w}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-bold tracking-wider text-white/60 uppercase">Max retries</label>
                        <div className="flex gap-1.5">
                          {[1, 2, 3, 4].map((a) => (
                            <button
                              key={a}
                              disabled={phase === "running"}
                              onClick={() => setAttempts(a)}
                              className={cn(
                                "h-10 flex-1 rounded-xl border text-sm font-bold transition disabled:opacity-50",
                                attempts === a ? "border-brand-400 bg-brand-500/25 text-white" : "border-white/10 text-white/60 hover:text-white"
                              )}
                            >
                              {a}
                            </button>
                          ))}
                        </div>
                        <div className="mt-2.5 flex items-center justify-between rounded-xl border border-white/10 px-3 py-2">
                          <span className="text-xs font-bold text-white/70">SMS fallback</span>
                          <Toggle on={smsFallback} onClick={() => phase !== "running" && setSmsFallback(!smsFallback)} />
                        </div>
                      </div>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-bold tracking-wider text-white/60 uppercase">
                        AI voice — <span className="text-brand-300 normal-case">{voice.name} · {voice.persona}</span>
                      </label>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {voices.map((v) => (
                          <button
                            key={v.id}
                            disabled={phase === "running"}
                            onClick={() => setVoiceId(v.id)}
                            className={cn(
                              "rounded-xl border px-3 py-2.5 text-center transition disabled:opacity-50",
                              voiceId === v.id ? "border-brand-400 bg-brand-500/25" : "border-white/10 bg-white/[0.03] hover:border-white/25"
                            )}
                          >
                            <span className="block text-sm font-bold">{v.name}</span>
                            <span className="block text-[10px] text-white/50">{v.tags[0]}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="mb-1.5 flex items-center justify-between">
                        <label className="text-xs font-bold tracking-wider text-white/60 uppercase">Calls in this batch · {baseList.length}</label>
                      </div>
                      <Slider value={maxCalls} min={4} max={customList ? Math.min(20, customList.length) : 14} onChange={setMaxCalls} format={(v) => `${v}`} />
                    </div>
                    <button
                      onClick={start}
                      disabled={phase === "running" || baseList.length === 0}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-coral-500 px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-coral-500/25 transition hover:bg-coral-600 disabled:opacity-50"
                    >
                      <Rocket className="h-4 w-4" /> Launch “{campaignName || "Untitled"}”
                    </button>
                  </div>

                  <div className="flex flex-col gap-4">
                    <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 sm:p-6">
                      <div className="flex items-center justify-between">
                        <p className="flex items-center gap-2 text-sm font-bold">
                          <Users className="h-4 w-4 text-brand-300" /> {V.listLabel} · {baseList.length} {V.unit}
                        </p>
                        <div className="flex gap-2">
                          <button onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold text-white/80 transition hover:bg-white/20 hover:text-white">
                            <FileUp className="h-3.5 w-3.5" /> CSV
                          </button>
                          <input ref={fileRef} type="file" accept=".csv,.txt" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
                          {customList && (
                            <button onClick={() => { setCustomList(null); setMaxCalls(10); }} className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold text-white/80 hover:bg-white/20 hover:text-white">
                              Sample list
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="nice-scroll nice-scroll-dark mt-3 max-h-[220px] space-y-1.5 overflow-y-auto pr-1">
                        {baseList.map((p) => (
                          <div key={p.id} className="flex items-center justify-between gap-2 rounded-xl bg-brand-950/50 px-3 py-2 ring-1 ring-white/8">
                            <div className="min-w-0">
                              <p className="truncate text-[13px] font-bold">{p.name}</p>
                              <p className="truncate text-[11px] text-white/50">{p.reason} · {p.phone}</p>
                            </div>
                            <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold", V.segments[p.segment].soft)}>{V.segments[p.segment].label}</span>
                          </div>
                        ))}
                        {baseList.length === 0 && <p className="py-6 text-center text-sm text-white/50">No {V.unit} in this segment — pick another.</p>}
                      </div>
                      <p className="mt-2 text-[11px] text-white/40">CSV format: name, phone, reason — scrubbed against DNC before dialling.</p>
                    </div>
                    <div className="rounded-2xl border border-brand-400/25 bg-brand-500/10 p-5">
                      <p className="flex items-center gap-2 text-sm font-bold text-brand-200">
                        <Zap className="h-4 w-4" /> What happens on launch
                      </p>
                      <ul className="mt-2.5 space-y-1.5 text-[13px] leading-relaxed text-white/70">
                        <li>1. List scrubbed against DNC · consented hours checked</li>
                        <li>2. {voice.name} dials on 3 parallel lines, {window_}</li>
                        <li>3. Objections handled · slots held · {smsFallback ? "SMS fallback on" : "voice only"}</li>
                        <li>4. Bookings + summaries sync back to your {V.syncTarget}</li>
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {/* ================= LIVE ================= */}
              {tab === "live" && (
                <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
                  <div className="overflow-hidden rounded-2xl border border-white/10">
                    <div className="grid grid-cols-[1fr_auto] items-center gap-2 border-b border-white/10 bg-white/[0.05] px-4 py-2.5 text-[11px] font-bold tracking-wider text-white/50 uppercase sm:grid-cols-[1.3fr_1fr_auto]">
                      <span>Contact</span>
                      <span className="hidden sm:block">Reason</span>
                      <span className="text-right">Status</span>
                    </div>
                    <div className="nice-scroll nice-scroll-dark max-h-[430px] overflow-y-auto">
                      {calls.map((c) => (
                        <button
                          key={c.key}
                          onClick={() => setSelected(c.key)}
                          className={cn(
                            "grid w-full grid-cols-[1fr_auto] items-center gap-2 border-b border-white/5 px-4 py-3 text-left transition sm:grid-cols-[1.3fr_1fr_auto]",
                            selected === c.key || (!selected && sel?.key === c.key) ? "bg-brand-500/15" : "hover:bg-white/[0.04]"
                          )}
                        >
                          <span className="min-w-0">
                            <span className="flex items-center gap-2 text-sm font-bold">
                              {c.status === "connected" ? <PhoneCall className="h-3.5 w-3.5 shrink-0 text-brand-300" /> : c.status === "ringing" ? <PhoneOutgoing className="h-3.5 w-3.5 shrink-0 text-amber-300" /> : c.status === "done" && (c.outcome === "no-answer" || c.outcome === "failed") ? <PhoneMissed className="h-3.5 w-3.5 shrink-0 text-white/40" /> : <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/20" />}
                              <span className="truncate">{c.patient.name}</span>
                            </span>
                            <span className="tabular block pl-5.5 font-mono text-[11px] text-white/45">
                              {c.patient.phone}{c.duration > 0 && ` · ${c.duration}s`}
                            </span>
                          </span>
                          <span className="hidden truncate text-xs text-white/55 sm:block">{c.patient.reason}</span>
                          <span className="flex items-center justify-end gap-1.5">
                            <StatusPill call={c} />
                            <ChevronRight className="h-4 w-4 text-white/30" />
                          </span>
                        </button>
                      ))}
                      {calls.length === 0 && <p className="px-4 py-10 text-center text-sm text-white/50">No calls queued.</p>}
                    </div>
                  </div>

                  <div className="flex flex-col gap-4">
                    {/* transcript card */}
                    <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04]">
                      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
                        <p className="text-sm font-bold">{sel ? sel.patient.name : "Select a call"}</p>
                        {sel && <StatusPill call={sel} />}
                      </div>
                      {sel ? (
                        <>
                          <div className="nice-scroll nice-scroll-dark h-[280px] space-y-2.5 overflow-y-auto px-4 py-4">
                            {sel.lines.slice(0, sel.shown).map((l, i) => (
                              <div key={i} className={cn("animate-pop-in flex", l.from === "patient" ? "justify-end" : "justify-start")}>
                                <div className={cn("max-w-[90%] rounded-2xl px-3.5 py-2 text-[13px] leading-relaxed", l.from === "agent" ? "rounded-tl-md bg-white/10 text-white" : "rounded-tr-md bg-brand-500 text-white")}>
                                  {l.text}
                                </div>
                              </div>
                            ))}
                            {sel.status === "connected" && sel.shown < sel.lines.length && (
                              <div className="flex justify-start">
                                <div className="flex items-center gap-1.5 rounded-2xl rounded-tl-md bg-white/10 px-3.5 py-2.5">
                                  {[0, 1, 2].map((d) => <span key={d} className="typing-dot h-1.5 w-1.5 rounded-full bg-white/80" />)}
                                </div>
                              </div>
                            )}
                            {sel.status === "ringing" && <p className="py-8 text-center text-sm text-white/45">Ringing… waiting for pickup</p>}
                            {sel.status === "queued" && <p className="py-8 text-center text-sm text-white/45">In queue — line opens up shortly</p>}
                            {sel.status === "done" && sel.lines.length === 0 && <p className="py-8 text-center text-sm text-white/45">No conversation — {outcomes[sel.outcome!].label.toLowerCase()}</p>}
                            {sel.status === "done" && sel.outcome === "booked" && (
                              <div className="animate-pop-in flex items-center gap-2.5 rounded-xl border border-brand-400/30 bg-brand-500/15 px-3.5 py-2.5">
                                <CalendarCheck2 className="h-4.5 w-4.5 shrink-0 text-brand-300" />
                                <p className="text-[13px] font-bold text-brand-200">{V.bookLabel} · {sel.patient.slot}</p>
                              </div>
                            )}
                          </div>
                          {sel.status === "done" && sel.outcome && (
                            <div className="border-t border-white/10 bg-brand-950/50 px-4 py-3">
                              <p className="text-[10px] font-bold tracking-widest text-brand-300 uppercase">AI summary → {V.syncTarget}</p>
                              <p className="mt-1 text-xs leading-relaxed text-white/65">{V.buildSummary(sel.patient, sel.outcome)}</p>
                            </div>
                          )}
                        </>
                      ) : (
                        <p className="px-4 py-10 text-center text-sm text-white/50">Pick a call to inspect its transcript.</p>
                      )}
                    </div>
                    {/* feed */}
                    <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04]">
                      <p className="border-b border-white/10 px-4 py-2.5 text-[11px] font-bold tracking-widest text-white/50 uppercase">Live activity</p>
                      <div className="nice-scroll nice-scroll-dark h-[130px] space-y-1.5 overflow-y-auto px-4 py-3">
                        {feed.length === 0 && <p className="text-xs text-white/40">Launch a campaign to see live events…</p>}
                        {feed.map((e) => (
                          <p key={e.id} className="animate-pop-in flex items-start gap-2 text-xs">
                            <span className={cn("mt-1 h-1.5 w-1.5 shrink-0 rounded-full", e.tone === "book" ? "bg-brand-400" : e.tone === "sms" ? "bg-sky-400" : e.tone === "warn" ? "bg-amber-400" : "bg-white/40")} />
                            <span className="text-white/75">{e.text}</span>
                            <span className="tabular ml-auto shrink-0 font-mono text-[10px] text-white/35">{e.time}</span>
                          </p>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ================= ANALYTICS ================= */}
              {tab === "analytics" && (
                <div className="space-y-5">
                  <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
                    {[
                      { l: "Contact rate", v: `${stats.contactRate}%`, sub: `${stats.connected}/${stats.done} connected` },
                      { l: V.bookRateLabel, v: `${stats.bookRate}%`, sub: `${stats.booked} ${V.bookedCount}` },
                      { l: "Avg call", v: `${stats.avgDur}s`, sub: "talk time" },
                      { l: "SMS sent", v: `${stats.sms + stats.voicemail}`, sub: "fallbacks delivered" },
                      { l: "Est. revenue", v: inr(stats.revenue), sub: `@ ${inr(V.revenueUnit)} / ${V.valueNoun}`, hot: true },
                    ].map((k) => (
                      <div key={k.l} className={cn("rounded-2xl border p-4", k.hot ? "border-gold-400/40 bg-gold-400/10" : "border-white/10 bg-white/[0.04]")}>
                        <p className="text-[11px] font-bold tracking-wider text-white/50 uppercase">{k.l}</p>
                        <p className={cn("tabular mt-1 font-display text-3xl font-semibold", k.hot ? "text-gold-400" : "text-white")}>{k.v}</p>
                        <p className="mt-0.5 text-[11px] text-white/45">{k.sub}</p>
                      </div>
                    ))}
                  </div>

                  <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
                    {/* cumulative chart */}
                    <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-bold">{V.chartTitle}</p>
                        <span className="rounded-full bg-brand-500/20 px-3 py-1 text-[11px] font-bold text-brand-200">cumulative</span>
                      </div>
                      <CumulativeChart data={cumulative} total={stats.total} />
                    </div>
                    {/* donut */}
                    <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
                      <p className="text-sm font-bold">Call outcomes</p>
                      <div className="mt-3 flex items-center gap-5">
                        <Donut stats={stats} />
                        <div className="space-y-1.5 text-xs">
                          {([["booked", stats.booked], ["callback", stats.callback], ["sms", stats.sms], ["voicemail", stats.voicemail], ["declined", stats.declined], ["no-answer", stats.noanswer], ["failed", stats.failed]] as [OutcomeId, number][]).map(([o, n]) => (
                            <p key={o} className="flex items-center gap-2 text-white/70">
                              <span className={cn("h-2 w-2 rounded-full", outcomes[o].dot)} />
                              {outcomes[o].label}
                              <span className="tabular ml-auto pl-4 font-mono font-bold text-white">{n}</span>
                            </p>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* ROI */}
                  <div className="rounded-2xl border border-gold-400/30 bg-gradient-to-br from-gold-400/10 to-transparent p-5 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-bold">ROI calculator — model your own list</p>
                      <p className="rounded-full bg-gold-400 px-3.5 py-1 text-xs font-bold text-ink">{roiMultiple}× return</p>
                    </div>
                    <div className="mt-4 grid gap-5 lg:grid-cols-2">
                      <div className="space-y-4">
                        <div>
                          <p className="mb-1.5 text-xs font-bold text-white/60">{V.roi.listLabel}</p>
                          <Slider value={roiList} min={200} max={10000} step={100} onChange={setRoiList} format={(v) => v.toLocaleString("en-IN")} />
                        </div>
                        <div>
                          <p className="mb-1.5 text-xs font-bold text-white/60">{V.roi.rateLabel}</p>
                          <Slider value={roiRate} min={5} max={60} onChange={setRoiRate} format={(v) => `${v}%`} />
                        </div>
                        <div>
                          <p className="mb-1.5 text-xs font-bold text-white/60">{V.roi.valueLabel}</p>
                          <Slider value={roiValue} min={500} max={15000} step={100} onChange={setRoiValue} format={(v) => inr(v)} />
                        </div>
                      </div>
                      <div className="grid grid-cols-3 content-center gap-3">
                        {[
                          { l: V.roi.backLabel, v: roiBooked.toLocaleString("en-IN") },
                          { l: V.roi.revenueLabel, v: inr(roiRevenue) },
                          { l: "Mira cost", v: inr(roiCost) },
                        ].map((k) => (
                          <div key={k.l} className="rounded-2xl bg-brand-950/60 p-4 text-center ring-1 ring-white/10">
                            <p className="tabular font-display text-xl font-semibold text-white sm:text-2xl">{k.v}</p>
                            <p className="mt-1 text-[11px] text-white/50">{k.l}</p>
                          </div>
                        ))}
                        <p className="col-span-3 text-center text-xs text-white/45">{V.roi.note}</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ================= BRAIN ================= */}
              {tab === "brain" && (
                <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
                  <div className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.04] p-5 sm:p-6">
                    <div className="flex items-center justify-between">
                      <p className="flex items-center gap-2 text-sm font-bold"><BrainCircuit className="h-4 w-4 text-brand-300" /> System prompt</p>
                      <span className="tabular font-mono text-[11px] text-white/40">{prompt.length} chars</span>
                    </div>
                    <textarea
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      rows={9}
                      className="nice-scroll nice-scroll-dark w-full resize-none rounded-xl border border-white/10 bg-brand-950/60 p-4 font-mono text-[12.5px] leading-relaxed text-white/85 outline-none focus:border-brand-400"
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={() => pushToast("Agent updated", "New behaviour live on the next dial")}
                        className="flex-1 rounded-xl bg-brand-500 px-4 py-3 text-sm font-bold text-white transition hover:bg-brand-400"
                      >
                        Save & deploy to dialler
                      </button>
                      <button
                        onClick={() => speak(prompt.slice(0, 220))}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-4 py-3 text-sm font-bold text-white/80 transition hover:bg-white/20 hover:text-white"
                      >
                        <Mic2 className="h-4 w-4" /> Hear it
                      </button>
                    </div>
                    <div className="space-y-4 pt-1">
                      {[
                        { l: "Warmth", v: warmth, s: setWarmth, d: "Small talk, empathy, reassurance" },
                        { l: "Pace", v: pace, s: setPace, d: "How briskly Mira moves to the booking" },
                        { l: "Persistence", v: persist, s: setPersist, d: "Retries + objection handling depth" },
                      ].map((r) => (
                        <div key={r.l}>
                          <div className="mb-1.5 flex items-baseline justify-between">
                            <p className="text-xs font-bold text-white/70">{r.l}</p>
                            <p className="text-[11px] text-white/40">{r.d}</p>
                          </div>
                          <Slider value={r.v} min={0} max={100} onChange={r.s} format={(v) => `${v}%`} />
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col gap-4">
                    <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
                      <p className="text-sm font-bold">Voice studio</p>
                      <div className="mt-3 space-y-2">
                        {voices.map((v) => (
                          <div key={v.id} className={cn("rounded-xl border p-3 transition", voiceId === v.id ? "border-brand-400/60 bg-brand-500/10" : "border-white/10")}>
                            <div className="flex items-center gap-2.5">
                              <button
                                onClick={() => { stopSpeak(); speak(V.voiceSamples[v.id]); setVoiceId(v.id); }}
                                className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition", voiceId === v.id ? "bg-brand-500 text-white" : "bg-white/10 text-white/70 hover:bg-white/20")}
                                aria-label={`Play ${v.name}`}
                              >
                                <Play className="ml-0.5 h-3.5 w-3.5" />
                              </button>
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-bold">{v.name} <span className="ml-1 rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-white/60">{v.tags[0]}</span></p>
                                <p className="truncate text-[11px] text-white/50">{v.persona}</p>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
                      <p className="text-sm font-bold">Guardrails</p>
                      <div className="mt-3 space-y-2.5">
                        {[
                          ["voicemail", "Smart voicemail drop", "Detects beeps, leaves tailored message"],
                          ["handoff", "Human handoff on request", "Warm-transfers to your team in one tap"],
                          ["summary", "Post-call summaries", "Outcome + notes written back to your stack"],
                          ["hindi", "30+ languages", "Detects and switches language mid-call"],
                          ["recording", "Call recording + audit", "Consent captured, stored encrypted"],
                          V.guardrail,
                        ].map(([k, t, d]) => (
                          <div key={k} className="flex items-center gap-3">
                            <Toggle on={flags[k as keyof typeof flags]} onClick={() => setFlags({ ...flags, [k]: !flags[k as keyof typeof flags] })} />
                            <div>
                              <p className="text-[13px] font-bold">{t}</p>
                              <p className="text-[11px] text-white/45">{d}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                      <p className="mt-4 flex items-start gap-1.5 rounded-xl bg-white/5 p-3 text-[11px] leading-relaxed text-white/55 ring-1 ring-white/10">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-300" />
                        Hard rules always on: AI self-disclosure in 10s · DNC + consented hours enforced · opt-out honoured instantly.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* toasts */}
            <div className="pointer-events-none absolute right-4 bottom-4 z-20 flex w-[300px] flex-col gap-2 sm:right-6 sm:bottom-6">
              {toasts.map((t) => (
                <div key={t.id} className="animate-toast-in pointer-events-auto flex items-start gap-2.5 rounded-2xl border border-white/15 bg-ink/95 p-3.5 shadow-2xl backdrop-blur">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-500">
                    <MessageSquareText className="h-4 w-4 text-white" />
                  </span>
                  <span>
                    <span className="block text-[13px] font-bold">{t.title}</span>
                    <span className="block text-xs text-white/60">{t.sub}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Reveal>

        <Reveal delay={150}>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-[13px] text-white/50">
            <span className="flex items-center gap-1.5"><Upload className="h-4 w-4" /> Bring your own CSV list</span>
            <span className="flex items-center gap-1.5"><Mic2 className="h-4 w-4" /> Hear real voices in Agent brain</span>
            <span className="flex items-center gap-1.5"><BarChart3 className="h-4 w-4" /> Model revenue in Analytics</span>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ------------------------------- charts ------------------------------- */

function CumulativeChart({ data, total }: { data: number[]; total: number }) {
  const W = 560, H = 190, P = 28;
  const max = Math.max(3, ...data);
  const pts = data.length
    ? data.map((v, i) => {
        const x = P + (i / Math.max(1, total - 1)) * (W - P * 2);
        const y = H - P - (v / max) * (H - P * 2);
        return [x, y] as const;
      })
    : [[P, H - P] as const];
  const line = pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `${line} L${pts[pts.length - 1][0].toFixed(1)},${H - P} L${P},${H - P} Z`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 w-full">
      <defs>
        <linearGradient id="cumfill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#4caa82" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#4caa82" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75].map((g) => (
        <line key={g} x1={P} x2={W - P} y1={P + g * (H - P * 2)} y2={P + g * (H - P * 2)} stroke="rgba(255,255,255,0.07)" strokeDasharray="4 4" />
      ))}
      <path d={area} fill="url(#cumfill)" />
      <path d={line} fill="none" stroke="#4caa82" strokeWidth="2.5" strokeLinecap="round" />
      {pts.map(([x, y], i) =>
        data[i] !== data[i - 1] || i === pts.length - 1 ? (
          <circle key={i} cx={x} cy={y} r="4" fill="#0a2e28" stroke="#4caa82" strokeWidth="2.5" />
        ) : null
      )}
      <text x={P} y={H - 8} fill="rgba(255,255,255,0.4)" fontSize="10">call 1</text>
      <text x={W - P} y={H - 8} textAnchor="end" fill="rgba(255,255,255,0.4)" fontSize="10">call {total}</text>
    </svg>
  );
}

function Donut({ stats }: { stats: { booked: number; callback: number; sms: number; declined: number; voicemail: number; noanswer: number; failed: number } }) {
  const segs: [number, string][] = [
    [stats.booked, "#238d67"],
    [stats.callback, "#e8b44a"],
    [stats.sms, "#38bdf8"],
    [stats.voicemail, "#a78bfa"],
    [stats.declined, "#78716c"],
    [stats.noanswer, "#44403c"],
    [stats.failed, "#ff6b4a"],
  ];
  const total = segs.reduce((a, [n]) => a + n, 0) || 1;
  const R = 54, C = 2 * Math.PI * R;
  let acc = 0;
  return (
    <div className="relative shrink-0">
      <svg width="150" height="150" viewBox="0 0 150 150">
        <circle cx="75" cy="75" r={R} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="18" />
        {segs.map(([n, color], i) => {
          const frac = n / total;
          const dash = frac * C;
          const off = -acc * C + C * 0.25;
          acc += frac;
          if (n === 0) return null;
          return <circle key={i} cx="75" cy="75" r={R} fill="none" stroke={color} strokeWidth="18" strokeDasharray={`${dash} ${C - dash}`} strokeDashoffset={off} strokeLinecap="butt" />;
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <p className="tabular font-display text-3xl font-semibold">{total === 1 && stats.booked === 0 && stats.callback === 0 ? 0 : segs.reduce((a, [n]) => a + n, 0)}</p>
        <p className="text-[10px] font-bold tracking-wider text-white/45 uppercase">calls</p>
      </div>
    </div>
  );
}
