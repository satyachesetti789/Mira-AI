import { useState } from "react";
import {
  Check,
  ArrowRight,
  Copy,
  CheckCircle2,
  Server,
  Gauge,
  Building2,
  ChevronDown,
  PhoneCall,
  Clock3,
  Wallet,
  Wrench,
  ThumbsUp,
  AlertTriangle,
} from "lucide-react";
import { cn } from "../utils/cn";
import { navigate } from "../platform/api";
import { tiers, faqs, stack, hostingPaths, webhookCode } from "../data";
import { Reveal, SectionHeading, Magnetic } from "./chrome";

/* ============================== PRICING ============================== */

export function Pricing({ onBook }: { onBook: () => void }) {
  return (
    <section id="pricing" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
      <SectionHeading
        eyebrow="Pricing · India"
        title={
          <>
            Pays for itself by the <span className="text-brand-700 italic">third booking.</span>
          </>
        }
        copy="Transparent INR plans, usage included, no per-seat nonsense. Every plan starts with a 14-day free trial on your real recall list."
      />
      <div className="mt-10 grid gap-5 lg:grid-cols-3">
        {tiers.map((t, i) => (
          <Reveal key={t.id} delay={i * 90}>
            <div
              className={cn(
                "relative flex h-full flex-col rounded-3xl p-7 transition-all hover:-translate-y-1.5",
                t.featured
                  ? "grain bg-brand-950 text-white shadow-2xl shadow-brand-950/30 ring-2 ring-brand-500"
                  : "border border-ink/10 bg-white shadow-[0_2px_20px_rgba(11,29,26,0.05)]"
              )}
            >
              {t.featured && (
                <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-coral-500 px-4 py-1 text-[11px] font-bold tracking-wider whitespace-nowrap text-white uppercase shadow-lg">
                  Most popular
                </span>
              )}
              <h3 className="font-display text-2xl font-medium">{t.name}</h3>
              <p className={cn("mt-1 text-sm", t.featured ? "text-white/60" : "text-ink/55")}>{t.tagline}</p>
              <p className="mt-5 flex items-baseline gap-1">
                <span className="font-display text-5xl font-semibold tracking-tight">{t.inr}</span>
                <span className={cn("text-sm font-medium", t.featured ? "text-white/55" : "text-ink/50")}>{t.per}</span>
              </p>
              <ul className={cn("mt-6 space-y-2.5 border-t pt-6", t.featured ? "border-white/10" : "border-ink/10")}>
                {t.features.map((f) => (
                  <li key={f} className="flex items-start gap-2.5 text-sm font-medium">
                    <span className={cn("mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full", t.featured ? "bg-brand-500" : "bg-brand-100")}>
                      <Check className={cn("h-3 w-3", t.featured ? "text-white" : "text-brand-700")} strokeWidth={3} />
                    </span>
                    <span className={t.featured ? "text-white/85" : "text-ink/75"}>{f}</span>
                  </li>
                ))}
              </ul>
              <button
                onClick={onBook}
                className={cn(
                  "group mt-7 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3.5 text-sm font-bold transition",
                  t.featured ? "bg-coral-500 text-white hover:bg-coral-600" : "bg-ink text-white hover:bg-brand-700"
                )}
              >
                {t.cta}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </button>
            </div>
          </Reveal>
        ))}
      </div>
      <Reveal delay={140}>
        <p className="mt-6 text-center text-sm text-ink/50">
          Overage minutes at ₹6/min + GST · Volume &amp; annual discounts available for multi-location teams
        </p>
      </Reveal>
    </section>
  );
}

/* ============================== HOSTING ============================== */

const pathIcons = [Gauge, Wrench, Building2];

export function Hosting() {
  const [path, setPath] = useState(hostingPaths[1].id);
  const [copied, setCopied] = useState(false);
  const active = hostingPaths.find((p) => p.id === path)!;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(webhookCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <section id="hosting" className="relative scroll-mt-20 overflow-hidden border-y border-ink/10 bg-parchment/70 py-20 lg:py-28">
      <div className="dot-grid absolute inset-0 opacity-50 [mask-image:linear-gradient(to_bottom,black,transparent_60%)]" />
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Build & host it yourself"
          title={
            <>
              Already built to run live. <span className="text-brand-700 italic">Host once, plug in 100+ clients.</span>
            </>
          }
          copy="This workspace ships with a live India-ready multi-tenant Node.js + SQLite backend, Bolna AI (Sarvam + Plivo/Exotel), MSG91 DLT SMS, /widget.js embed, Google Sheets sync, white-label client portals, and Docker/Railway/Render deploy files."
        />

        <Reveal delay={60}>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={() => navigate("/app")}
              className="group inline-flex items-center gap-2 rounded-full bg-brand-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-brand-600/20 hover:bg-brand-700"
            >
              Open Agency Console &amp; Plug-In Hub
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </button>
            <button
              onClick={() => navigate("/onboard")}
              className="inline-flex items-center gap-2 rounded-full border border-ink/15 bg-white px-6 py-3 text-sm font-bold text-ink hover:bg-cream"
            >
              Preview self-serve client onboarding (/onboard)
            </button>
          </div>
        </Reveal>

        {/* stack table */}
        <Reveal delay={100}>
          <div className="mt-10 overflow-hidden rounded-3xl border border-ink/10 bg-white shadow-xl shadow-ink/5">
            <div className="flex items-center gap-2.5 border-b border-ink/10 bg-ink px-5 py-4 text-white sm:px-7">
              <Server className="h-4.5 w-4.5 text-brand-300" />
              <p className="text-sm font-bold">The stack · 7 layers, ~₹8–12 per 90-second call all-in</p>
            </div>
            <div className="divide-y divide-ink/8">
              {stack.map((s, i) => (
                <div key={s.layer} className="grid gap-1 px-5 py-4 transition hover:bg-cream/60 sm:grid-cols-[180px_1fr_1fr_auto] sm:items-center sm:gap-4 sm:px-7">
                  <p className="flex items-center gap-2 text-sm font-bold">
                    <span className="tabular font-mono text-[11px] text-ink/35">{String(i + 1).padStart(2, "0")}</span>
                    {s.layer}
                  </p>
                  <p className="text-sm font-medium text-ink/75">{s.options}</p>
                  <p className="text-[13px] text-ink/50">{s.note}</p>
                  <p className="tabular justify-self-start rounded-full bg-brand-100 px-3 py-1 font-mono text-[11px] font-bold text-brand-800 sm:justify-self-end">
                    {s.cost}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </Reveal>

        {/* paths */}
        <div className="mt-8 grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
          <Reveal>
            <div className="flex h-full flex-col gap-3">
              {hostingPaths.map((p, i) => {
                const Icon = pathIcons[i];
                const on = path === p.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => setPath(p.id)}
                    className={cn(
                      "flex-1 rounded-2xl border p-5 text-left transition-all",
                      on ? "border-brand-600 bg-white shadow-xl shadow-brand-600/10 ring-2 ring-brand-600/20" : "border-ink/10 bg-white/60 hover:border-ink/25 hover:bg-white"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <span className={cn("flex h-11 w-11 items-center justify-center rounded-2xl", on ? "bg-brand-600 text-white" : "bg-ink/5 text-ink/60")}>
                        <Icon className="h-5 w-5" />
                      </span>
                      <div>
                        <p className="text-[15px] font-bold">{p.label}</p>
                        <p className="text-xs text-ink/55">{p.level}</p>
                      </div>
                    </div>
                    <div className="mt-3 flex gap-4 text-xs font-semibold text-ink/60">
                      <span className="flex items-center gap-1.5"><Clock3 className="h-3.5 w-3.5 text-brand-600" />{p.time}</span>
                      <span className="flex items-center gap-1.5"><Wallet className="h-3.5 w-3.5 text-brand-600" />{p.cost}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </Reveal>
          <Reveal delay={100}>
            <div key={active.id} className="animate-pop-in flex h-full flex-col rounded-3xl border border-ink/10 bg-white p-6 shadow-xl shadow-ink/5 sm:p-7">
              <p className="text-[11px] font-bold tracking-[0.2em] text-brand-700 uppercase">Deployment plan</p>
              <h3 className="mt-1 font-display text-2xl font-medium">{active.label}</h3>
              <ol className="mt-5 space-y-0">
                {active.steps.map((s, i) => (
                  <li key={i} className="relative flex gap-4 pb-5 last:pb-0">
                    {i < active.steps.length - 1 && <span className="absolute top-7 left-[13px] h-[calc(100%-20px)] w-px bg-ink/10" />}
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">
                      {i + 1}
                    </span>
                    <p className="pt-0.5 text-sm leading-relaxed text-ink/75">{s}</p>
                  </li>
                ))}
              </ol>
              <div className="mt-6 grid gap-3 border-t border-ink/10 pt-5 sm:grid-cols-2">
                <div className="rounded-2xl bg-brand-50 p-4">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-brand-800"><ThumbsUp className="h-3.5 w-3.5" /> Why teams pick it</p>
                  <ul className="mt-2 space-y-1">
                    {active.pros.map((pr) => <li key={pr} className="text-[13px] text-ink/70">· {pr}</li>)}
                  </ul>
                </div>
                <div className="rounded-2xl bg-orange-50 p-4">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-orange-800"><AlertTriangle className="h-3.5 w-3.5" /> Watch out for</p>
                  <ul className="mt-2 space-y-1">
                    {active.cons.map((c) => <li key={c} className="text-[13px] text-ink/70">· {c}</li>)}
                  </ul>
                </div>
              </div>
            </div>
          </Reveal>
        </div>

        {/* code */}
        <Reveal delay={120}>
          <div className="mt-6 overflow-hidden rounded-3xl border border-white/10 bg-brand-950 text-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5 sm:px-7">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-coral-500" />
                <span className="h-3 w-3 rounded-full bg-gold-400" />
                <span className="h-3 w-3 rounded-full bg-brand-400" />
                <span className="ml-3 font-mono text-xs text-white/50">campaign-worker.js — the 30-line heart of Recall</span>
              </div>
              <button
                onClick={copy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold text-white/80 transition hover:bg-white/20 hover:text-white"
              >
                {copied ? <CheckCircle2 className="h-3.5 w-3.5 text-brand-300" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Copied!" : "Copy"}
              </button>
            </div>
            <pre className="nice-scroll nice-scroll-dark overflow-x-auto p-5 font-mono text-[12.5px] leading-relaxed text-white/85 sm:p-7">
              {webhookCode}
            </pre>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ================================ FAQ ================================ */

export function Faq() {
  const [open, setOpen] = useState(0);
  return (
    <section className="mx-auto max-w-4xl px-4 py-20 sm:px-6 lg:py-24">
      <SectionHeading
        eyebrow="Questions"
        title={
          <>
            Everything teams <span className="text-brand-700 italic">ask us.</span>
          </>
        }
      />
      <div className="mt-10 space-y-3">
        {faqs.map((f, i) => {
          const on = open === i;
          return (
            <Reveal key={f.q} delay={i * 50}>
              <div className={cn("overflow-hidden rounded-2xl border transition-all", on ? "border-brand-600/30 bg-white shadow-lg shadow-brand-600/5" : "border-ink/10 bg-white/60 hover:bg-white")}>
                <button onClick={() => setOpen(on ? -1 : i)} className="flex w-full items-center justify-between gap-4 px-5 py-4.5 text-left sm:px-6">
                  <span className="text-[15px] font-bold">{f.q}</span>
                  <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-all", on ? "rotate-180 bg-brand-600 text-white" : "bg-ink/5 text-ink/60")}>
                    <ChevronDown className="h-4 w-4" />
                  </span>
                </button>
                <div className={cn("grid transition-all duration-300", on ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
                  <div className="overflow-hidden">
                    <p className="px-5 pb-5 text-sm leading-relaxed text-ink/65 sm:px-6">{f.a}</p>
                  </div>
                </div>
              </div>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}

/* ================================ CTA ================================ */

export function Cta({ onBook }: { onBook: () => void }) {
  return (
    <section id="cta" className="relative overflow-hidden px-4 pb-20 sm:px-6 lg:px-8">
      <Reveal>
        <div className="grain relative mx-auto max-w-6xl overflow-hidden rounded-[32px] bg-brand-950 px-6 py-16 text-center text-white shadow-2xl sm:px-12 lg:py-20">
          <div className="pointer-events-none absolute -top-40 left-1/2 h-96 w-[640px] -translate-x-1/2 rounded-full bg-brand-500/30 blur-[120px]" />
          <div className="ring-conic pointer-events-none absolute -right-24 -bottom-24 h-72 w-72 rounded-full opacity-25 blur-[100px]" />
          <div className="relative">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-[11px] font-bold tracking-[0.2em] text-brand-200 uppercase">
              <PhoneCall className="h-3.5 w-3.5" /> Make the next connection
            </p>
            <h2 className="mx-auto mt-5 max-w-2xl font-display text-4xl leading-[1.05] font-medium text-balance sm:text-6xl">
              Your leads are waiting. <span className="text-brand-300 italic">Let's call them back.</span>
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-[15px] leading-relaxed text-white/65 sm:text-base">
              Give us a list — stale leads, missed calls, dormant customers. In 14 days we'll show you
              reactivations, recovered revenue and hours handed back to your team — or the trial costs
              nothing.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Magnetic strength={0.22}>
                <button
                  onClick={onBook}
                  className="group inline-flex items-center gap-2 rounded-full bg-coral-500 px-8 py-4 text-[15px] font-bold text-white shadow-xl shadow-coral-500/30 transition hover:bg-coral-600"
                >
                  Book a demo
                  <ArrowRight className="h-4.5 w-4.5 transition-transform group-hover:translate-x-1" />
                </button>
              </Magnetic>
              <a
                href="#demo"
                className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-8 py-4 text-[15px] font-bold text-white backdrop-blur transition hover:bg-white/10"
              >
                Replay the simulator
              </a>
            </div>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-x-7 gap-y-2 text-[13px] text-white/50">
              <span className="flex items-center gap-1.5"><Check className="h-4 w-4 text-brand-300" /> 14-day free trial</span>
              <span className="flex items-center gap-1.5"><Check className="h-4 w-4 text-brand-300" /> Live in 48 hours</span>
              <span className="flex items-center gap-1.5"><Check className="h-4 w-4 text-brand-300" /> No hardware needed</span>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
