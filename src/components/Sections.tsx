import { useState } from "react";
import {
  UserRoundCheck,
  MessagesSquare,
  CalendarClock,
  ArrowRight,
  ArrowUpRight,
  Database,
  ListFilter,
  PhoneOutgoing,
  CalendarCheck2,
  Mic,
  Brain,
  AudioWaveform,
  BellRing,
  ShieldCheck,
  FileCheck2,
  Languages,
  Star,
  HeartHandshake,
  Cake,
  type LucideIcon,
} from "lucide-react";
import { cn } from "../utils/cn";
import { scenarios } from "../data";
import { Reveal, SectionHeading, speak, stopSpeak } from "./chrome";

/* ============================ PILLARS ============================ */

const pillars: { icon: LucideIcon; eyebrow: string; title: string; copy: string; points: string[]; accent: string }[] = [
  {
    icon: UserRoundCheck,
    eyebrow: "Reactivation",
    title: "Wake up the quiet ones",
    copy: "Reach the leads and customers who went quiet — and give them a reason to come back this week.",
    points: ["Auto-builds stale lists from your CRM", "Calls in their language", "Books straight into open slots"],
    accent: "bg-brand-600",
  },
  {
    icon: MessagesSquare,
    eyebrow: "Follow-up",
    title: "Never let a warm lead cool",
    copy: "Every enquiry gets a call back within minutes. Mira handles the outreach so your team can focus on the people in front of them.",
    points: ["Smart retries across 3 call windows", "SMS + WhatsApp fallback", "Summaries written back to records"],
    accent: "bg-coral-500",
  },
  {
    icon: CalendarClock,
    eyebrow: "Rescheduling",
    title: "Give missed slots another chance",
    copy: "No-shows, cancellations and failed deliveries — Mira turns a hole in the schedule into a confirmed booking.",
    points: ["No-show rescue within 24 hours", "Waitlist backfilling in minutes", "Zero double-bookings, ever"],
    accent: "bg-gold-500",
  },
];

const extraPlays = [
  { icon: HeartHandshake, label: "Quote & estimate nudges" },
  { icon: Star, label: "Review requests" },
  { icon: Cake, label: "Birthday & anniversary wishes" },
  { icon: BellRing, label: "Reminders & confirmations" },
  { icon: Languages, label: "Post-purchase check-ins" },
  { icon: FileCheck2, label: "Renewal & refill calls" },
];

export function Pillars() {
  return (
    <section id="product" className="relative mx-auto max-w-7xl scroll-mt-20 px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
      <SectionHeading
        eyebrow="Keep customers close"
        title={
          <>
            The service is personal. <br />
            <span className="text-brand-700 italic">The follow-up should be, too.</span>
          </>
        }
        copy="From a lead that went quiet to a booking that needs a new date, Mira keeps every conversation moving — with calls that feel human, at a scale no team can match."
      />
      <div className="mt-12 grid gap-5 lg:grid-cols-3">
        {pillars.map((p, i) => (
          <Reveal key={p.title} delay={i * 100}>
            <div className="group relative flex h-full flex-col overflow-hidden rounded-3xl border border-ink/10 bg-white p-7 shadow-[0_2px_20px_rgba(11,29,26,0.05)] transition-all hover:-translate-y-1.5 hover:shadow-[0_20px_50px_rgba(11,29,26,0.12)]">
              <div className={cn("flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-lg", p.accent)}>
                <p.icon className="h-5.5 w-5.5" strokeWidth={2.2} />
              </div>
              <p className="mt-5 text-[11px] font-bold tracking-[0.18em] text-ink/45 uppercase">{p.eyebrow}</p>
              <h3 className="mt-2 font-display text-[26px] leading-tight font-medium">{p.title}</h3>
              <p className="mt-2.5 text-[15px] leading-relaxed text-ink/60">{p.copy}</p>
              <ul className="mt-5 space-y-2.5 border-t border-ink/8 pt-5">
                {p.points.map((pt) => (
                  <li key={pt} className="flex items-start gap-2.5 text-sm font-medium text-ink/75">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                    {pt}
                  </li>
                ))}
              </ul>
              <a href="#demo" className="mt-auto inline-flex items-center gap-1.5 pt-6 text-sm font-bold text-brand-700">
                Try this play live
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </a>
            </div>
          </Reveal>
        ))}
      </div>
      <Reveal delay={150}>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <span className="mr-2 text-sm font-semibold text-ink/50">Also included:</span>
          {extraPlays.map((e) => (
            <span key={e.label} className="inline-flex items-center gap-1.5 rounded-full border border-ink/10 bg-white/80 px-3.5 py-1.5 text-[13px] font-semibold text-ink/70">
              <e.icon className="h-3.5 w-3.5 text-brand-600" />
              {e.label}
            </span>
          ))}
        </div>
      </Reveal>
    </section>
  );
}

/* ========================== HOW IT WORKS ========================== */

const steps = [
  { icon: Database, n: "01", t: "Connect your stack", d: "Two-way sync with your CRM, calendar, PMS or store. Mira reads call lists, open slots and customer context." },
  { icon: ListFilter, n: "02", t: "Build the call list", d: "Stale leads, no-shows, dormant customers — segmented automatically and scrubbed against DNC before a single dial." },
  { icon: PhoneOutgoing, n: "03", t: "Mira makes the calls", d: "Natural conversations in 30+ languages. Objections handled, slots held, SMS sent when needed." },
  { icon: CalendarCheck2, n: "04", t: "The calendar fills itself", d: "Bookings, notes and outcomes sync back instantly. Your team just sees a fuller day." },
];

const pipeline = [
  { icon: Mic, label: "They speak", sub: "8kHz telephony audio" },
  { icon: AudioWaveform, label: "Speech → text", sub: "Deepgram · <300ms" },
  { icon: Brain, label: "Mira thinks", sub: "LLM + your playbook" },
  { icon: AudioWaveform, label: "Text → speech", sub: "Neural voice" },
  { icon: PhoneOutgoing, label: "They hear", sub: "Barge-in supported" },
];

export function HowItWorks() {
  return (
    <section id="how" className="relative scroll-mt-20 overflow-hidden bg-brand-950 py-20 text-white lg:py-28">
      <div className="dot-grid absolute inset-0 opacity-[0.15] invert" />
      <div className="pointer-events-none absolute -top-32 left-1/2 h-96 w-[720px] -translate-x-1/2 rounded-full bg-brand-600/30 blur-[130px]" />
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          dark
          eyebrow="How it works"
          title={
            <>
              From cold list to <span className="text-brand-300 italic">warm booking.</span>
            </>
          }
          copy="No headsets, no extra hires, no end-of-day call backlog. Mira plugs into the stack you already use."
        />

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => (
            <Reveal key={s.n} delay={i * 90}>
              <div className="group relative h-full overflow-hidden rounded-3xl border border-white/10 bg-white/[0.05] p-6 backdrop-blur transition hover:border-brand-400/40 hover:bg-white/[0.08]">
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-500/20 text-brand-200">
                    <s.icon className="h-5 w-5" />
                  </span>
                  <span className="font-display text-4xl font-light text-white/15">{s.n}</span>
                </div>
                <h3 className="mt-4 text-lg font-bold">{s.t}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-white/60">{s.d}</p>
              </div>
            </Reveal>
          ))}
        </div>

        <Reveal delay={120}>
          <div className="mt-8 rounded-3xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] font-bold tracking-[0.2em] text-brand-300 uppercase">
                Inside a 90-second call
              </p>
              <p className="rounded-full bg-white/10 px-3 py-1 font-mono text-[11px] text-white/70">
                median turn latency · 640ms
              </p>
            </div>
            <div className="mt-6 flex flex-col items-stretch gap-2 lg:flex-row lg:items-center">
              {pipeline.map((p, i) => (
                <div key={p.label} className="flex flex-1 flex-col gap-2 lg:flex-row lg:items-center">
                  <div className="flex flex-1 items-center gap-3 rounded-2xl border border-white/10 bg-brand-950/60 px-4 py-3.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-400 to-brand-600">
                      <p.icon className="h-4 w-4 text-white" />
                    </span>
                    <span>
                      <span className="block text-sm font-bold">{p.label}</span>
                      <span className="block font-mono text-[11px] text-white/50">{p.sub}</span>
                    </span>
                  </div>
                  {i < pipeline.length - 1 && (
                    <ArrowRight className="mx-auto h-4 w-4 shrink-0 rotate-90 text-brand-400 lg:mx-1 lg:rotate-0" />
                  )}
                </div>
              ))}
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              {["Interruption handling", "Hold & resume", "3-way human handoff", "Voicemail detection", "DTMF + consent capture", "Auto-summaries"].map((f) => (
                <span key={f} className="rounded-full bg-white/8 px-3 py-1.5 text-xs font-semibold text-white/70 ring-1 ring-white/10">
                  {f}
                </span>
              ))}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* =========================== SCENARIOS =========================== */

export function Scenarios() {
  const [active, setActive] = useState(scenarios[0].id);
  const [speaking, setSpeaking] = useState(false);
  const sc = scenarios.find((s) => s.id === active)!;

  const playAll = () => {
    if (speaking) {
      stopSpeak();
      setSpeaking(false);
      return;
    }
    setSpeaking(true);
    const text = sc.lines.map((l) => l.text).join(" … ");
    const ok = speak(text);
    if (!ok) setSpeaking(false);
    // reset when likely finished
    setTimeout(() => setSpeaking(false), Math.min(90000, text.length * 70));
  };

  return (
    <section id="results" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
      <SectionHeading
        eyebrow="Real conversations"
        title={
          <>
            Calls your customers <span className="text-brand-700 italic">actually enjoy.</span>
          </>
        }
        copy="Four plays, four outcomes — one from each core segment. Every call ends with a booking, a callback, an SMS — or a clean opt-out. Nothing falls through."
      />

      <Reveal delay={100}>
        <div className="mt-10 grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          {/* photo + metrics */}
          <div className="flex flex-col gap-5">
            <div className="relative overflow-hidden rounded-3xl shadow-xl">
              <img
                src="/images/results.jpg"
                alt="A business owner taking a call in a bright modern shop"
                className="h-64 w-full object-cover sm:h-72"
                loading="lazy"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/80 to-transparent p-5 pt-12">
                <p className="text-sm font-bold text-white">Teams in 8+ industries · running Mira daily</p>
                <p className="text-xs text-white/70">Healthcare · real estate · retail · hospitality</p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {[
                { v: "+184", l: "leads reactivated" },
                { v: "₹62L", l: "pipeline recovered" },
                { v: "0", l: "extra hires" },
              ].map((m) => (
                <div key={m.l} className="rounded-2xl border border-ink/10 bg-white p-4 text-center shadow-sm">
                  <p className="font-display text-2xl font-semibold text-brand-700 sm:text-3xl">{m.v}</p>
                  <p className="mt-1 text-[11px] leading-snug font-medium text-ink/55">{m.l}</p>
                </div>
              ))}
            </div>
          </div>

          {/* transcript panel */}
          <div className="overflow-hidden rounded-3xl border border-ink/10 bg-white shadow-xl shadow-ink/5">
            <div className="flex flex-wrap gap-2 border-b border-ink/8 bg-parchment/60 p-4">
              {scenarios.map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    stopSpeak();
                    setSpeaking(false);
                    setActive(s.id);
                  }}
                  className={cn(
                    "rounded-full px-4 py-2 text-[13px] font-bold transition",
                    active === s.id ? "bg-ink text-white shadow" : "bg-white text-ink/60 ring-1 ring-ink/10 hover:text-ink"
                  )}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-4">
              <p className="text-xs font-semibold text-ink/50">{sc.context}</p>
              <div className="flex items-center gap-2">
                <span className="tabular font-mono text-[11px] text-ink/45">{sc.duration}</span>
                <span className={cn("rounded-full px-3 py-1 text-[11px] font-bold", sc.outcomeTone)}>{sc.outcome}</span>
                <button
                  onClick={playAll}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 text-[11px] font-bold transition",
                    speaking ? "bg-coral-500 text-white" : "bg-ink text-white hover:bg-brand-700"
                  )}
                >
                  {speaking ? "■ Stop" : "▶ Listen"}
                </button>
              </div>
            </div>
            <div key={sc.id} className="nice-scroll h-[380px] space-y-3 overflow-y-auto px-5 py-4">
              {sc.lines.map((l, i) => (
                <div key={i} className={cn("animate-pop-in flex", l.from === "patient" ? "justify-end" : "justify-start")} style={{ animationDelay: `${i * 60}ms` }}>
                  <div
                    className={cn(
                      "max-w-[88%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed",
                      l.from === "agent" ? "rounded-tl-md bg-parchment text-ink" : "rounded-tr-md bg-brand-600 text-white"
                    )}
                  >
                    <p className={cn("mb-0.5 text-[10px] font-bold tracking-wider uppercase", l.from === "agent" ? "text-brand-700" : "text-white/80")}>
                      {l.from === "agent" ? "Mira · AI" : sc.peer}
                    </p>
                    {l.text}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between border-t border-ink/8 bg-cream/60 px-5 py-3">
              <p className="text-xs text-ink/50">Auto-summary + outcome synced to your CRM after every call</p>
              <a href="#demo" className="inline-flex items-center gap-1 text-xs font-bold text-brand-700">
                Run it yourself <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

/* ========================== COMPLIANCE =========================== */

const shields = [
  { icon: ShieldCheck, t: "Consent-first by design", d: "Data stays in-region, erasure on request, and every call is logged for audit." },
  { icon: FileCheck2, t: "DNC / DLT / TCPA scrubbed", d: "Lists cleaned against do-not-call registries and calling windows enforced before a single dial." },
  { icon: BellRing, t: "AI disclosure always", d: "Mira introduces herself as AI in the first 10 seconds of every call, in every market." },
  { icon: HeartHandshake, t: "Opt-out, honoured instantly", d: "One opt-out suppresses the person everywhere, forever, within seconds." },
];

export function Compliance() {
  return (
    <section className="border-y border-ink/10 bg-parchment/70">
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_1.2fr] lg:px-8">
        <Reveal>
          <p className="text-[11px] font-bold tracking-[0.2em] text-brand-700 uppercase">Trust & compliance</p>
          <h2 className="mt-3 font-display text-3xl leading-tight font-medium text-balance sm:text-4xl">
            Outbound calling, minus the compliance anxiety.
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-ink/60">
            Every industry has its rules. Mira is built consent-first — for India's DPDP Act and TRAI,
            GDPR in Europe, TCPA in the US, and HIPAA-ready workflows for healthcare.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            {["ISO 27001", "SOC 2 Type II", "DPDP", "GDPR", "TCPA", "HIPAA"].map((b) => (
              <span key={b} className="rounded-lg border border-ink/10 bg-white px-3 py-1.5 font-mono text-[11px] font-bold text-ink/70">
                {b}
              </span>
            ))}
          </div>
        </Reveal>
        <div className="grid gap-3 sm:grid-cols-2">
          {shields.map((s, i) => (
            <Reveal key={s.t} delay={i * 80}>
              <div className="h-full rounded-2xl border border-ink/10 bg-white p-5 shadow-sm">
                <s.icon className="h-6 w-6 text-brand-600" />
                <h3 className="mt-3 text-[15px] font-bold">{s.t}</h3>
                <p className="mt-1 text-sm leading-relaxed text-ink/60">{s.d}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
