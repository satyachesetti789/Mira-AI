import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Play,
  Pause,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  CheckCircle2,
  CalendarCheck2,
  Star,
} from "lucide-react";
import { cn } from "../utils/cn";
import { navigate } from "../platform/api";
import { verticals, verticalOrder, type VerticalId } from "../data";
import { speak, stopSpeak, Magnetic } from "./chrome";
import { countUp, gsap, prefersReducedMotion, useGsap } from "../anim/motion";

/* ---------------------- rotating headline word ---------------------- */

const ROTATOR_WORDS = [
  "Healthcare",
  "Real estate",
  "Small business",
  "E-commerce",
  "Hospitality",
  "Education",
  "Finance",
  "Automotive",
];

function WordRotator({ className }: { className?: string }) {
  const [i, setI] = useState(0);
  const refs = useRef<(HTMLSpanElement | null)[]>([]);
  const prevI = useRef(0);
  const mounted = useRef(false);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const t = window.setInterval(() => setI((v) => (v + 1) % ROTATOR_WORDS.length), 2800);
    return () => window.clearInterval(t);
  }, []);

  useLayoutEffect(() => {
    if (prefersReducedMotion()) return;
    const els = refs.current;
    if (!mounted.current) {
      els.forEach((el, idx) => el && gsap.set(el, { yPercent: idx === i ? 0 : 115 }));
      mounted.current = true;
      prevI.current = i;
      return;
    }
    if (prevI.current === i) return;
    const cur = els[i];
    const old = els[prevI.current];
    if (old && old !== cur) gsap.to(old, { yPercent: -115, duration: 0.9, ease: "expo.out" });
    if (cur) gsap.fromTo(cur, { yPercent: 115 }, { yPercent: 0, duration: 0.9, ease: "expo.out" });
    prevI.current = i;
  }, [i]);

  if (prefersReducedMotion()) {
    return (
      <span className={className}>
        {ROTATOR_WORDS[i]}
        <span className="text-coral-500">.</span>
      </span>
    );
  }

  return (
    <span className={cn("word-rotator", className)} aria-label={ROTATOR_WORDS.join(", ")}>
      {ROTATOR_WORDS.map((w, idx) => (
        <span
          key={w}
          ref={(el) => {
            refs.current[idx] = el;
          }}
          aria-hidden="true"
        >
          {w}
          <span className="text-coral-500">.</span>
        </span>
      ))}
    </span>
  );
}

/* ---------------------- animated call card ---------------------- */

function EqBars({ live, n = 24 }: { live: boolean; n?: number }) {
  return (
    <div className="flex h-8 items-end gap-[3px]">
      {Array.from({ length: n }).map((_, i) => (
        <span
          key={i}
          className={cn("w-[3px] rounded-full", live ? "bg-brand-400 eq-bar" : "bg-white/20")}
          style={{
            height: `${28 + ((i * 37) % 68)}%`,
            animationDelay: `${(i % 12) * 0.09}s`,
            animationPlayState: live ? "running" : "paused",
          }}
        />
      ))}
    </div>
  );
}

function LiveCallCard({ vert }: { vert: VerticalId }) {
  const V = verticals[vert];
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [seconds, setSeconds] = useState(0);
  const [voiceOn, setVoiceOn] = useState(false);
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const total = V.heroScript.length;

  useEffect(() => {
    if (!playing || done) return;
    timer.current = setInterval(() => {
      setStep((s) => {
        if (s >= total) {
          setDone(true);
          return s;
        }
        if (voiceOn) {
          const line = V.heroScript[s];
          if (line.from === "agent") speak(line.text);
        }
        return s + 1;
      });
    }, 2400);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [playing, done, total, voiceOn, V]);

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [playing]);

  useEffect(() => () => stopSpeak(), []);

  const replay = () => {
    stopSpeak();
    setStep(0);
    setDone(false);
    setSeconds(0);
    setPlaying(true);
  };

  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");

  return (
    <div className="relative">
      {/* glow */}
      <div className="absolute -inset-6 rounded-[32px] bg-gradient-to-br from-brand-500/25 via-coral-500/10 to-gold-400/20 blur-2xl" />
      <div className="grain relative overflow-hidden rounded-[28px] border border-white/10 bg-brand-950 text-white shadow-2xl shadow-brand-950/40">
        {/* header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-400 to-brand-600 font-display text-lg font-bold">
                M
              </div>
              {playing && !done && (
                <span className="animate-ping-soft absolute inset-0 rounded-2xl bg-brand-400" />
              )}
            </div>
            <div>
              <p className="text-sm font-bold">Mira Agent</p>
              <p className="text-xs text-white/55">Outbound call · {V.business}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-500/20 px-3 py-1 text-[11px] font-bold text-brand-200">
              <span className={cn("h-1.5 w-1.5 rounded-full", done ? "bg-gold-400" : "bg-brand-400 animate-pulse")} />
              {done ? "Wrapped up" : "Connected"}
            </span>
            <span className="tabular rounded-full bg-white/10 px-2.5 py-1 font-mono text-[11px] text-white/80">
              {mm}:{ss}
            </span>
          </div>
        </div>

        {/* reason chip */}
        <div className="px-5 pt-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-gold-400/30 bg-gold-400/10 px-3.5 py-1.5 text-xs font-semibold text-gold-400">
            <Sparkles className="h-3.5 w-3.5" />
            {V.heroChip}
          </div>
        </div>

        {/* transcript */}
        <div className="nice-scroll nice-scroll-dark h-[290px] space-y-3 overflow-y-auto px-5 py-4">
          {V.heroScript.slice(0, step).map((l, idx) => (
            <div key={idx} className={cn("animate-pop-in flex", l.from === "patient" ? "justify-end" : "justify-start")}>
              <div
                className={cn(
                  "max-w-[85%] rounded-2xl px-4 py-2.5 text-[13.5px] leading-relaxed",
                  l.from === "agent"
                    ? "rounded-tl-md bg-white/10 text-white"
                    : "rounded-tr-md bg-brand-500 text-white"
                )}
              >
                <p className="mb-0.5 text-[10px] font-bold tracking-wider uppercase opacity-70">
                  {l.from === "agent" ? "Mira · AI" : V.heroPeer}
                </p>
                {l.text}
              </div>
            </div>
          ))}
          {playing && !done && (
            <div className="flex justify-start">
              <div className="flex items-center gap-1.5 rounded-2xl rounded-tl-md bg-white/10 px-4 py-3">
                {[0, 1, 2].map((d) => (
                  <span key={d} className="typing-dot h-1.5 w-1.5 rounded-full bg-white/80" />
                ))}
              </div>
            </div>
          )}
          {done && (
            <div className="animate-pop-in flex justify-start">
              <div className="flex items-center gap-3 rounded-2xl border border-brand-400/30 bg-brand-500/15 px-4 py-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500">
                  <CalendarCheck2 className="h-4.5 w-4.5 text-white" />
                </span>
                <span>
                  <span className="block text-[10px] font-bold tracking-wider text-brand-300 uppercase">
                    {V.heroBooking.title}
                  </span>
                  <span className="block text-sm font-bold">{V.heroBooking.slot}</span>
                </span>
                <CheckCircle2 className="ml-2 h-5 w-5 text-brand-300" />
              </div>
            </div>
          )}
        </div>

        {/* footer controls */}
        <div className="border-t border-white/10 bg-white/[0.03] px-5 py-4">
          <EqBars live={playing && !done} />
          <div className="mt-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  if (playing) stopSpeak();
                  setPlaying(!playing);
                }}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-ink transition hover:scale-105"
                aria-label={playing ? "Pause" : "Play"}
              >
                {playing ? <Pause className="h-4.5 w-4.5" /> : <Play className="ml-0.5 h-4.5 w-4.5" />}
              </button>
              <button
                onClick={replay}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
                aria-label="Replay"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                onClick={() => {
                  if (voiceOn) stopSpeak();
                  setVoiceOn(!voiceOn);
                }}
                className={cn(
                  "flex h-10 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition",
                  voiceOn ? "bg-coral-500 text-white" : "bg-white/10 text-white/80 hover:bg-white/20"
                )}
              >
                {voiceOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                {voiceOn ? "Voice on" : "Voice off"}
              </button>
            </div>
            <div className="flex items-center gap-1">
              {Array.from({ length: total + 1 }).map((_, idx) => (
                <span
                  key={idx}
                  className={cn(
                    "h-1.5 rounded-full transition-all",
                    (done ? total + 1 : step) > idx ? "w-5 bg-brand-400" : "w-1.5 bg-white/20"
                  )}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* floating badges */}
      <div
        data-anim="badge"
        className="animate-floaty absolute -top-5 -right-3 hidden rounded-2xl border border-ink/10 bg-white px-4 py-3 shadow-xl sm:block"
      >
        <p className="flex items-center gap-1 text-xs font-bold text-gold-500">
          <Star className="h-3.5 w-3.5 fill-gold-400 text-gold-400" /> {V.badgeTop.title}
        </p>
        <p className="mt-0.5 text-[11px] text-ink/55">{V.badgeTop.sub}</p>
      </div>
      <div
        data-anim="badge"
        className="animate-floaty absolute -bottom-5 -left-3 hidden rounded-2xl border border-ink/10 bg-white px-4 py-3 shadow-xl sm:block"
        style={{ animationDelay: "1.4s" }}
      >
        <p className="text-[11px] font-bold tracking-wider text-brand-700 uppercase">{V.badgeBottom.label}</p>
        <p className="mt-0.5 font-display text-xl font-semibold">{V.badgeBottom.value}</p>
      </div>
    </div>
  );
}

/* ------------------------------ hero ------------------------------ */

const stats = [
  { n: 38, suffix: "%", l: "avg. reactivation rate" },
  { n: 3.4, suffix: "×", l: "more booked meetings" },
  { n: 24, suffix: "/7", l: "dialling, even Sundays" },
  { n: 30, suffix: "+", l: "languages on every call" },
];

const tickerItems = [
  "COLD LEAD → SITE VISIT · SAT 11:00 AM",
  "ABANDONED CART → RECOVERED · ₹3,780",
  "MISSED CALL → CALLBACK MADE · 2 MIN",
  "OVERDUE PATIENT → BOOKED · TUE 10:00 AM",
  "GUEST NO-SHOW → REBOOKED · FRI 12:30 PM",
  "LAPSED CUSTOMER → WIN-BACK · ORDER PLACED",
  "QUOTE PENDING → MEETING · MON 5:30 PM",
];

export default function Hero({ onBook }: { onBook: () => void }) {
  const rootRef = useRef<HTMLElement>(null);
  const [vert, setVert] = useState<VerticalId>("healthcare");

  useGsap(() => {
    const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
    tl.from("[data-anim='chip']", { y: 26, opacity: 0, duration: 0.9 })
      .from("[data-anim='line']", { yPercent: 115, duration: 1.2, stagger: 0.1 }, "-=0.55")
      .from("[data-anim='sub']", { y: 26, opacity: 0, duration: 1 }, "-=0.85")
      .from("[data-anim='cta']", { y: 22, opacity: 0, duration: 0.9, stagger: 0.08 }, "-=0.75")
      .from("[data-anim='stats'] > div", { y: 24, opacity: 0, duration: 0.9, stagger: 0.07 }, "-=0.72")
      .from("[data-anim='card']", { y: 70, opacity: 0, scale: 0.96, duration: 1.4 }, "-=1.15")
      .from("[data-anim='switcher']", { y: 18, opacity: 0, duration: 0.8 }, "-=0.7")
      .from("[data-anim='ticker']", { opacity: 0, duration: 0.9 }, "-=0.55");

    gsap.utils.toArray<HTMLElement>("[data-count]").forEach((el) => {
      const to = parseFloat(el.dataset.count || "");
      if (!Number.isNaN(to)) countUp(el, to, { delay: 1.1 });
    });

    gsap.to("[data-parallax='1']", {
      y: 240,
      ease: "none",
      scrollTrigger: { trigger: rootRef.current, start: "top top", end: "bottom top", scrub: true },
    });
    gsap.to("[data-parallax='2']", {
      y: 150,
      ease: "none",
      scrollTrigger: { trigger: rootRef.current, start: "top top", end: "bottom top", scrub: true },
    });
  }, rootRef);

  return (
    <section id="top" ref={rootRef} className="relative overflow-hidden pt-[68px]">
      {/* backdrop */}
      <div className="pointer-events-none absolute inset-0">
        <div
          data-parallax="1"
          className="absolute -top-40 right-[-10%] h-[560px] w-[560px] rounded-full bg-brand-200/50 blur-[120px]"
        />
        <div
          data-parallax="2"
          className="absolute top-40 left-[-12%] h-[480px] w-[480px] rounded-full bg-gold-400/20 blur-[120px]"
        />
        <div className="dot-grid absolute inset-x-0 top-0 h-[420px] opacity-60 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 pt-12 pb-16 sm:px-6 lg:px-8 lg:pt-20 lg:pb-24">
        <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
          <div>
            <div
              data-anim="chip"
              className="inline-flex items-center gap-2 rounded-full border border-ink/10 bg-white/80 py-1.5 pr-4 pl-1.5 shadow-sm backdrop-blur"
            >
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-600 px-2.5 py-1 text-[11px] font-bold text-white">
                <Sparkles className="h-3 w-3" /> NEW
              </span>
              <span className="text-[13px] font-medium text-ink/70">
                Voice agents now speak 30+ languages — and dial 24/7
              </span>
            </div>

            <h1 className="mt-6 font-display text-[44px] leading-[1.02] font-medium tracking-tight text-balance sm:text-6xl lg:text-[72px]">
              <span className="line-mask">
                <span data-anim="line" className="block">
                  The AI caller
                </span>
              </span>
              <span className="line-mask">
                <span data-anim="line" className="block">
                  built for
                </span>
              </span>
              <span className="line-mask">
                <span data-anim="line" className="block text-brand-700">
                  <WordRotator className="italic" />
                </span>
              </span>
            </h1>

            <p data-anim="sub" className="mt-6 max-w-xl text-lg leading-relaxed text-ink/65">
              Mira calls your stale leads, missed calls and dormant customers — qualifies, convinces
              and books them straight into your calendar. An AI caller that works every hour, in
              every language, for <span className="font-semibold text-ink">every industry</span>.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <span data-anim="cta" className="inline-block">
                <Magnetic>
                  <button
                    onClick={() => navigate("/app")}
                    className="group inline-flex items-center gap-2 rounded-full bg-brand-600 px-7 py-3.5 text-[15px] font-bold text-white shadow-xl shadow-brand-600/25 transition hover:bg-brand-700"
                  >
                    Open live console
                    <ArrowRight className="h-4.5 w-4.5 transition-transform group-hover:translate-x-1" />
                  </button>
                </Magnetic>
              </span>
              <span data-anim="cta" className="inline-block">
                <button
                  onClick={onBook}
                  className="inline-flex items-center gap-2 rounded-full border border-ink/15 bg-white/80 px-6 py-3.5 text-[15px] font-bold text-ink backdrop-blur transition hover:border-ink/30 hover:bg-white"
                >
                  Book a demo
                </button>
              </span>
              <span data-anim="cta" className="inline-block">
                <a
                  href="#demo"
                  className="inline-flex items-center gap-2 rounded-full px-3 py-3 text-sm font-bold text-ink/70 transition hover:text-brand-700"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-coral-500">
                    <Play className="ml-px h-3 w-3 fill-white text-white" />
                  </span>
                  Watch simulator
                </a>
              </span>
            </div>

            <div
              data-anim="stats"
              className="mt-10 grid max-w-xl grid-cols-2 gap-x-6 gap-y-5 border-t border-ink/10 pt-7 sm:grid-cols-4"
            >
              {stats.map((s) => (
                <div key={s.l}>
                  <p className="font-display text-3xl font-semibold text-ink">
                    <span data-count={s.n}>{s.n}</span>
                    {s.suffix}
                  </p>
                  <p className="mt-1 text-xs leading-snug text-ink/55">{s.l}</p>
                </div>
              ))}
            </div>
          </div>

          <div data-anim="card">
            <div key={vert} className="animate-pop-in">
              <LiveCallCard vert={vert} />
            </div>

            {/* segment switcher */}
            <div data-anim="switcher" className="mt-9 flex flex-col items-center gap-3">
              <div className="flex flex-wrap justify-center gap-1 rounded-full border border-ink/10 bg-white/80 p-1.5 shadow-sm backdrop-blur">
                {verticalOrder.map((id) => (
                  <button
                    key={id}
                    onClick={() => setVert(id)}
                    className={cn(
                      "rounded-full px-3.5 py-1.5 text-[12.5px] font-bold transition",
                      vert === id
                        ? "bg-ink text-white shadow"
                        : "text-ink/55 hover:bg-ink/5 hover:text-ink"
                    )}
                  >
                    {verticals[id].label}
                  </button>
                ))}
              </div>
              <p className="text-center text-xs text-ink/45">
                Live concept demo · switch segments · press{" "}
                <span className="font-bold text-ink/70">Voice on</span> to hear Mira speak
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ticker */}
      <div data-anim="ticker" className="relative border-y border-ink/10 bg-ink py-3.5 text-white">
        <div className="mask-fade-x overflow-hidden">
          <div className="animate-marquee flex w-max items-center gap-10 pr-10 text-[13px] font-semibold tracking-wide whitespace-nowrap">
            {[0, 1].map((copy) => (
              <div key={copy} className="flex items-center gap-10">
                {tickerItems.map((t) => (
                  <span key={t} className="flex items-center gap-10">
                    <span className="text-white/85">{t}</span>
                    <span className="h-1.5 w-1.5 rounded-full bg-coral-500" />
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
