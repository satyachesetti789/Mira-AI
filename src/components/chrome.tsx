import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  PhoneCall,
  Menu,
  X,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  CalendarCheck,
} from "lucide-react";
import { cn } from "../utils/cn";
import { navigate } from "../platform/api";
import { gsap, getLenis, prefersReducedMotion } from "../anim/motion";

/* ------------------------- scroll reveal (GSAP) ------------------------- */

export function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (prefersReducedMotion()) {
      el.classList.add("is-visible");
      return;
    }
    const ctx = gsap.context(() => {
      gsap.to(el, {
        opacity: 1,
        y: 0,
        duration: 1.05,
        delay: delay / 1000,
        ease: "expo.out",
        scrollTrigger: { trigger: el, start: "top 90%", once: true },
      });
    });
    return () => ctx.revert();
  }, [delay]);
  return (
    <div ref={ref} className={cn("reveal", className)}>
      {children}
    </div>
  );
}

/* ------------------------- magnetic hover wrapper ----------------------- */

export function Magnetic({
  children,
  className,
  strength = 0.28,
}: {
  children: ReactNode;
  className?: string;
  strength?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;
    const move = (e: MouseEvent) => {
      const r = el.getBoundingClientRect();
      const x = e.clientX - (r.left + r.width / 2);
      const y = e.clientY - (r.top + r.height / 2);
      gsap.to(el, { x: x * strength, y: y * strength, duration: 0.5, ease: "power3.out" });
    };
    const leave = () =>
      gsap.to(el, { x: 0, y: 0, duration: 0.7, ease: "elastic.out(1, 0.45)" });
    el.addEventListener("mousemove", move);
    el.addEventListener("mouseleave", leave);
    return () => {
      el.removeEventListener("mousemove", move);
      el.removeEventListener("mouseleave", leave);
      gsap.killTweensOf(el);
    };
  }, [strength]);
  return (
    <span ref={ref} className={cn("inline-block will-change-transform", className)}>
      {children}
    </span>
  );
}

/* ------------------------- section heading ------------------------ */

export function SectionHeading({
  eyebrow,
  title,
  copy,
  dark = false,
  align = "center",
}: {
  eyebrow: string;
  title: ReactNode;
  copy?: string;
  dark?: boolean;
  align?: "center" | "left";
}) {
  return (
    <Reveal className={cn("max-w-2xl", align === "center" ? "mx-auto text-center" : "text-left")}>
      <p
        className={cn(
          "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em]",
          dark ? "border-white/15 bg-white/5 text-brand-200" : "border-ink/10 bg-white/70 text-brand-700"
        )}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-coral-500" />
        {eyebrow}
      </p>
      <h2
        className={cn(
          "mt-4 font-display text-4xl leading-[1.05] font-medium tracking-tight text-balance sm:text-5xl",
          dark ? "text-white" : "text-ink"
        )}
      >
        {title}
      </h2>
      {copy && (
        <p className={cn("mt-4 text-base leading-relaxed sm:text-lg", dark ? "text-white/70" : "text-ink/65")}>
          {copy}
        </p>
      )}
    </Reveal>
  );
}

/* ------------------------- speech helper ------------------------- */

export function speak(text: string, preferName?: string) {
  try {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
    const synth = window.speechSynthesis;
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 1.02;
    utter.pitch = 1.05;
    const voices = synth.getVoices();
    const pick =
      voices.find((v) => preferName && v.name.toLowerCase().includes(preferName.toLowerCase())) ||
      voices.find((v) => v.lang.startsWith("en") && v.name.toLowerCase().includes("female")) ||
      voices.find((v) => v.lang === "en-IN") ||
      voices.find((v) => v.lang.startsWith("en"));
    if (pick) utter.voice = pick;
    synth.speak(utter);
    return true;
  } catch {
    return false;
  }
}

export function stopSpeak() {
  try {
    window.speechSynthesis?.cancel();
  } catch {
    /* noop */
  }
}

/* ------------------------------ nav ------------------------------ */

const links = [
  { label: "Product", href: "#product" },
  { label: "Industries", href: "#industries" },
  { label: "Live demo", href: "#demo" },
  { label: "How it works", href: "#how" },
  { label: "Results", href: "#results" },
  { label: "Pricing", href: "#pricing" },
];

export function Logo({ dark = false }: { dark?: boolean }) {
  return (
    <a href="#top" className="flex items-center gap-2.5">
      <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 shadow-lg shadow-brand-600/25">
        <PhoneCall className="h-4.5 w-4.5 text-white" strokeWidth={2.4} />
        <span className="absolute -top-1 -right-1 h-3 w-3 rounded-full border-2 border-cream bg-coral-500" />
      </span>
      <span className="leading-none">
        <span className={cn("block font-display text-xl font-semibold tracking-tight", dark ? "text-white" : "text-ink")}>
          Mira
        </span>
        <span className={cn("block text-[10px] font-bold tracking-[0.22em] uppercase", dark ? "text-white/60" : "text-ink/50")}>
          Voice AI
        </span>
      </span>
    </a>
  );
}

export function Nav({ onBook }: { onBook: () => void }) {
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let last = window.scrollY;
    const fn = () => {
      const y = window.scrollY;
      setScrolled(y > 24);
      if (y > 180 && y > last + 6) setHidden(true);
      else if (y < last - 6 || y < 180) setHidden(false);
      last = y;
    };
    fn();
    window.addEventListener("scroll", fn, { passive: true });
    return () => window.removeEventListener("scroll", fn);
  }, []);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-all duration-300 ease-out",
        hidden && !open ? "-translate-y-full" : "translate-y-0",
        scrolled || open
          ? "bg-cream/85 shadow-[0_1px_0_rgba(11,29,26,0.08)] backdrop-blur-xl"
          : "bg-transparent"
      )}
    >
      <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Logo />
        <nav className="hidden items-center gap-1 lg:flex">
          {links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="rounded-full px-4 py-2 text-sm font-medium text-ink/70 transition hover:bg-ink/5 hover:text-ink"
            >
              {l.label}
            </a>
          ))}
        </nav>
        <div className="hidden items-center gap-2.5 lg:flex">
          <button
            onClick={() => navigate("/app")}
            className="rounded-full border border-brand-600/30 bg-brand-50 px-5 py-2.5 text-sm font-bold text-brand-800 transition hover:bg-brand-100"
          >
            Agency console
          </button>
          <Magnetic strength={0.22}>
            <button
              onClick={onBook}
              className="group inline-flex items-center gap-1.5 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700"
            >
              Book a demo
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </button>
          </Magnetic>
        </div>
        <button
          className="flex h-10 w-10 items-center justify-center rounded-full border border-ink/10 bg-white/70 lg:hidden"
          onClick={() => setOpen(!open)}
          aria-label="Menu"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      {open && (
        <div className="animate-pop-in border-t border-ink/10 bg-cream/95 px-4 pt-2 pb-5 backdrop-blur-xl lg:hidden">
          {links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className="block rounded-xl px-4 py-3 text-[15px] font-medium text-ink/80 hover:bg-ink/5"
            >
              {l.label}
            </a>
          ))}
          <button
            onClick={() => {
              setOpen(false);
              navigate("/app");
            }}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-brand-600/30 bg-brand-50 px-4 py-3 text-[15px] font-bold text-brand-800"
          >
            Open Agency Console
          </button>
          <button
            onClick={() => {
              setOpen(false);
              onBook();
            }}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-ink px-4 py-3.5 text-[15px] font-semibold text-white"
          >
            Book a demo <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </header>
  );
}

/* --------------------------- demo modal --------------------------- */

export function DemoModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [sent, setSent] = useState(false);
  const [form, setForm] = useState({ name: "", company: "", phone: "", size: "1 location" });
  useEffect(() => {
    if (open) {
      setSent(false);
      getLenis()?.stop();
      document.body.style.overflow = "hidden";
    } else {
      getLenis()?.start();
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center p-0 sm:items-center sm:p-6">
      <div className="absolute inset-0 bg-ink/60 backdrop-blur-sm" onClick={onClose} />
      <div className="animate-pop-in relative w-full max-w-lg overflow-hidden rounded-t-3xl bg-cream shadow-2xl sm:rounded-3xl">
        <div className="flex items-center justify-between bg-brand-950 px-6 py-5 text-white">
          <div>
            <p className="text-[11px] font-bold tracking-[0.2em] text-brand-300 uppercase">Book a demo</p>
            <h3 className="mt-1 font-display text-2xl font-medium">See Mira call your leads</h3>
          </div>
          <button onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 hover:bg-white/20" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        {sent ? (
          <div className="px-6 py-10 text-center">
            <CheckCircle2 className="mx-auto h-14 w-14 text-brand-600" />
            <h4 className="mt-4 font-display text-2xl">You're on the calendar!</h4>
            <p className="mx-auto mt-2 max-w-sm text-sm text-ink/60">
              Our team will call <span className="font-semibold text-ink">{form.phone || "you"}</span> within one
              business day — quite possibly with Mira herself doing the dialling.
            </p>
            <button onClick={onClose} className="mt-6 rounded-full bg-ink px-8 py-3 text-sm font-semibold text-white hover:bg-brand-700">
              Done
            </button>
          </div>
        ) : (
          <form
            className="space-y-4 px-6 py-6"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await fetch("/api/public/demo-request", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(form),
                });
              } catch {
                /* still show confirmation in offline preview */
              }
              setSent(true);
            }}
          >
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-ink/70">Your name</span>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Priya Sharma"
                  className="w-full rounded-xl border border-ink/15 bg-white px-4 py-3 text-sm outline-none placeholder:text-ink/35 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-ink/70">Company</span>
                <input
                  required
                  value={form.company}
                  onChange={(e) => setForm({ ...form, company: e.target.value })}
                  placeholder="Skyline Realty"
                  className="w-full rounded-xl border border-ink/15 bg-white px-4 py-3 text-sm outline-none placeholder:text-ink/35 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
                />
              </label>
            </div>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-ink/70">Phone / WhatsApp</span>
              <input
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+91 98XXX XXXXX"
                className="w-full rounded-xl border border-ink/15 bg-white px-4 py-3 text-sm outline-none placeholder:text-ink/35 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-ink/70">Business size</span>
              <div className="grid grid-cols-3 gap-2">
                {["1 location", "2–5", "6+ / Enterprise"].map((s) => (
                  <button
                    type="button"
                    key={s}
                    onClick={() => setForm({ ...form, size: s })}
                    className={cn(
                      "rounded-xl border px-3 py-2.5 text-sm font-semibold transition",
                      form.size === s
                        ? "border-brand-600 bg-brand-600 text-white"
                        : "border-ink/15 bg-white text-ink/70 hover:border-ink/30"
                    )}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </label>
            <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-brand-600/25 transition hover:bg-brand-700">
              <CalendarCheck className="h-4 w-4" /> Request my demo call
            </button>
            <p className="flex items-center justify-center gap-1.5 text-xs text-ink/50">
              <ShieldCheck className="h-3.5 w-3.5" /> No spam, ever. Consented demo calls only.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}

/* ----------------------------- footer ----------------------------- */

export function Footer({ onBook }: { onBook: () => void }) {
  const wordmarkRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const el = wordmarkRef.current;
    if (!el || prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { yPercent: 34 },
        {
          yPercent: 0,
          ease: "none",
          scrollTrigger: { trigger: el.parentElement, start: "top bottom", end: "bottom bottom", scrub: true },
        }
      );
    });
    return () => ctx.revert();
  }, []);

  return (
    <footer className="relative overflow-hidden bg-brand-950 text-white">
      <div className="dot-grid absolute inset-0 opacity-[0.12] invert" />
      <div className="relative mx-auto max-w-7xl px-4 pt-16 pb-8 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[1.3fr_2fr]">
          <div>
            <Logo dark />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/60">
              The outbound AI receptionist for teams that live on the phone. Reactivate leads, rescue
              no-shows and fill tomorrow's calendar — across every industry.
            </p>
            <Magnetic strength={0.2}>
              <button
                onClick={onBook}
                className="group mt-6 inline-flex items-center gap-2 rounded-full bg-coral-500 px-6 py-3 text-sm font-bold text-white transition hover:bg-coral-600"
              >
                Book a demo
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </button>
            </Magnetic>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            {[
              { h: "Product", items: ["Reactivation plays", "Lead follow-up", "Missed-call rescue", "Inbound agent", "SMS + WhatsApp"] },
              { h: "Company", items: ["About", "Careers", "Press kit", "Contact", "Partner program"] },
              { h: "Resources", items: ["Hosting guide", "API docs", "Prompt library", "ROI calculator", "Status"] },
              { h: "Compliance", items: ["SOC 2 report", "GDPR", "DPDP Act 2023", "TCPA / DNC", "Security"] },
            ].map((col) => (
              <div key={col.h}>
                <p className="text-[11px] font-bold tracking-[0.2em] text-white/40 uppercase">{col.h}</p>
                <ul className="mt-4 space-y-2.5">
                  {col.items.map((i) => (
                    <li key={i}>
                      <a href="#top" className="text-sm text-white/70 transition hover:text-white">
                        {i}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* scroll-linked giant wordmark */}
        <div className="mt-12 h-[13vw] min-h-[70px] overflow-hidden sm:h-[12vw]">
          <p
            ref={wordmarkRef}
            className="text-center font-display text-[19vw] leading-[0.78] font-semibold tracking-tight text-white/[0.07] select-none sm:text-[16vw]"
            aria-hidden="true"
          >
            Mira
          </p>
        </div>

        <div className="mt-6 flex flex-col items-start justify-between gap-3 border-t border-white/10 pt-6 text-xs text-white/45 sm:flex-row sm:items-center">
          <p>© 2026 Mira AI · Concept demo. All rights reserved.</p>
          <p className="flex items-center gap-4">
            <span>Privacy</span>
            <span>Terms</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-400" /> All systems operational
            </span>
          </p>
        </div>
      </div>
    </footer>
  );
}
