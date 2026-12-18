import { useLayoutEffect, useRef } from "react";
import {
  HeartPulse,
  Building2,
  Store,
  ShoppingBag,
  GraduationCap,
  Landmark,
  Hotel,
  Car,
  ArrowRight,
  type LucideIcon,
} from "lucide-react";
import { SectionHeading, Magnetic } from "./chrome";
import { gsap, prefersReducedMotion } from "../anim/motion";

/* ------------------------------ content ------------------------------ */

interface Industry {
  n: string;
  icon: LucideIcon;
  name: string;
  copy: string;
  plays: string[];
  metric: string;
}

const industries: Industry[] = [
  {
    n: "01",
    icon: HeartPulse,
    name: "Healthcare",
    copy: "Recall, no-show rescue and pre-visit reminders for clinics, hospitals and dental groups.",
    plays: ["Overdue recall", "No-show rescue", "Open-treatment nudges"],
    metric: "38% reactivation",
  },
  {
    n: "02",
    icon: Building2,
    name: "Real Estate",
    copy: "Revive quiet enquiries and lock site visits before the lead goes cold on another portal.",
    plays: ["Cold-lead revival", "Viewing follow-up", "Quote chase"],
    metric: "2.9× site visits",
  },
  {
    n: "03",
    icon: Store,
    name: "Small Business",
    copy: "Fill chairs, vans and tables with lapsed-customer win-backs and missed-booking rescue.",
    plays: ["Lapsed win-back", "Missed booking rescue", "Review requests"],
    metric: "+41% rebookings",
  },
  {
    n: "04",
    icon: ShoppingBag,
    name: "E-commerce",
    copy: "Recover abandoned carts, failed CODs and one-time buyers — by phone, at catalogue scale.",
    plays: ["Cart recovery", "Failed delivery retry", "Win-back flows"],
    metric: "₹42L recovered",
  },
  {
    n: "05",
    icon: GraduationCap,
    name: "Education",
    copy: "Chase admission enquiries, fee reminders and demo-class bookings before the term starts.",
    plays: ["Admission follow-up", "Fee reminders", "Demo-class booking"],
    metric: "3.1× enquiries",
  },
  {
    n: "06",
    icon: Landmark,
    name: "Financial Services",
    copy: "KYC nudges, renewal calls and status updates — with consent capture and full audit trails.",
    plays: ["KYC completion", "Renewal reminders", "Loan status calls"],
    metric: "44% pickup rate",
  },
  {
    n: "07",
    icon: Hotel,
    name: "Hospitality",
    copy: "Confirm reservations, rescue no-shows and upsell upgrades before the guest arrives.",
    plays: ["Reservation confirm", "No-show rescue", "Pre-stay upsell"],
    metric: "−32% no-shows",
  },
  {
    n: "08",
    icon: Car,
    name: "Automotive",
    copy: "Service reminders, test-drive follow-ups and quote chasing for dealers and workshops.",
    plays: ["Service reminders", "Test-drive follow-up", "Quote chase"],
    metric: "2.4× bays filled",
  },
];

const brands = [
  "Skyline Realty",
  "Bloom Studio",
  "CraftKart",
  "Nexora Bank",
  "StayWell Stays",
  "EduPath",
  "AutoHive",
  "Lawson & Co",
  "FreshBasket",
  "UrbanNest",
];

/* ------------------------------ section ------------------------------ */

export function Industries() {
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (prefersReducedMotion()) return;
    const mm = gsap.matchMedia();
    mm.add("(min-width: 1024px)", () => {
      const track = trackRef.current;
      const viewport = viewportRef.current;
      const section = sectionRef.current;
      if (!track || !viewport || !section) return;
      viewport.classList.add("is-pinned");
      const getDist = () => Math.max(0, track.scrollWidth - viewport.clientWidth);
      const tween = gsap.to(track, {
        x: () => -getDist(),
        ease: "none",
        scrollTrigger: {
          trigger: section,
          start: "top top",
          end: () => "+=" + (getDist() + 160),
          pin: true,
          scrub: 0.6,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            if (barRef.current) barRef.current.style.width = `${self.progress * 100}%`;
            if (hintRef.current) hintRef.current.style.opacity = self.progress > 0.04 ? "0" : "1";
          },
        },
      });
      return () => {
        tween.scrollTrigger?.kill();
        tween.kill();
        gsap.set(track, { x: 0 });
        viewport.classList.remove("is-pinned");
        if (barRef.current) barRef.current.style.width = "0%";
      };
    });
    return () => mm.revert();
  }, []);

  return (
    <section
      id="industries"
      ref={sectionRef}
      className="relative overflow-hidden bg-brand-950 py-20 text-white lg:flex lg:h-screen lg:flex-col lg:justify-center lg:py-0"
    >
      <div className="pointer-events-none absolute inset-0">
        <div className="dot-grid absolute inset-0 opacity-[0.14] invert" />
        <div className="absolute top-[-10%] left-1/2 h-96 w-[760px] -translate-x-1/2 rounded-full bg-brand-500/25 blur-[130px]" />
        <div className="absolute right-[-8%] bottom-[-20%] h-80 w-80 rounded-full bg-coral-500/15 blur-[110px]" />
      </div>

      <div className="relative mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          dark
          eyebrow="Built for every segment"
          title={
            <>
              One agent. <span className="text-brand-300 italic">Eight playbooks.</span>
            </>
          }
          copy="Healthcare to hospitality — Mira ships proven call plays for the industries that live on the phone, and tunes the voice, script and compliance rules to match each one."
        />

        {/* trusted-by marquee */}
        <div className="mask-fade-x mt-7 overflow-hidden">
          <div className="animate-marquee flex w-max items-center gap-12 pr-12">
            {[0, 1].map((copy) => (
              <div key={copy} className="flex items-center gap-12">
                {brands.map((b) => (
                  <span
                    key={b}
                    className="font-display text-lg font-medium tracking-tight text-white/35 whitespace-nowrap"
                  >
                    {b}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* horizontal track */}
      <div className="relative mt-8 lg:mt-9 lg:pb-9">
        <div
          ref={viewportRef}
          className="industry-viewport nice-scroll snap-x snap-mandatory overflow-x-auto pb-4 lg:snap-none lg:pb-0"
        >
          <div ref={trackRef} className="flex w-max gap-5 px-4 sm:px-6 lg:px-8">
            {industries.map((ind) => (
              <article
                key={ind.n}
                className="group flex w-[300px] shrink-0 snap-start flex-col rounded-3xl border border-white/10 bg-white/[0.05] p-6 backdrop-blur transition-all duration-300 hover:-translate-y-1 hover:border-brand-400/40 hover:bg-white/[0.09] sm:w-[340px] lg:h-[338px]"
              >
                <div className="flex items-start justify-between">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-400/80 to-brand-600/80 text-brand-100 shadow-lg shadow-brand-950/40">
                    <ind.icon className="h-5.5 w-5.5" strokeWidth={2.1} />
                  </span>
                  <span className="font-display text-4xl font-light text-white/15 transition group-hover:text-brand-400/40">
                    {ind.n}
                  </span>
                </div>
                <h3 className="mt-5 font-display text-[26px] leading-tight font-medium">{ind.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/60">{ind.copy}</p>
                <ul className="mt-4 space-y-2 border-t border-white/10 pt-4">
                  {ind.plays.map((p) => (
                    <li key={p} className="flex items-center gap-2.5 text-[13px] font-medium text-white/80">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-400" />
                      {p}
                    </li>
                  ))}
                </ul>
                <div className="mt-auto flex items-center justify-between pt-5">
                  <span className="rounded-full bg-white/10 px-3 py-1.5 font-mono text-[11px] font-bold text-brand-200 ring-1 ring-white/10">
                    {ind.metric}
                  </span>
                  <a
                    href="#demo"
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white/70 transition group-hover:bg-coral-500 group-hover:text-white"
                    aria-label={`See the ${ind.name} play`}
                  >
                    <ArrowRight className="h-4 w-4" />
                  </a>
                </div>
              </article>
            ))}
            <div className="w-2 shrink-0 sm:w-4 lg:w-6" aria-hidden="true" />
          </div>
        </div>

        {/* desktop scroll progress */}
        <div className="relative mx-auto mt-6 hidden h-px w-full max-w-7xl px-8 lg:block">
          <div className="h-px w-full bg-white/10">
            <div ref={barRef} className="h-px w-0 bg-brand-400" />
          </div>
        </div>

        {/* desktop hint */}
        <div
          ref={hintRef}
          className="pointer-events-none absolute bottom-0 left-1/2 hidden -translate-x-1/2 items-center gap-2 text-[11px] font-bold tracking-[0.2em] text-white/40 uppercase transition-opacity duration-300 lg:flex"
        >
          Scroll to explore
          <ArrowRight className="h-3.5 w-3.5" />
        </div>
      </div>

      {/* mobile CTA under the track */}
      <div className="relative mx-auto mt-8 flex max-w-7xl justify-center px-4 lg:hidden">
        <Magnetic strength={0.2}>
          <a
            href="#demo"
            className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-6 py-3 text-sm font-bold text-white backdrop-blur transition hover:bg-white/10"
          >
            See it run live
            <ArrowRight className="h-4 w-4" />
          </a>
        </Magnetic>
      </div>
    </section>
  );
}
