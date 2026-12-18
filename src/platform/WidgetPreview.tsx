import { useEffect, useState } from "react";
import { ArrowLeft, CalendarCheck2, CheckCircle2, Clock3, MapPin, PhoneCall, ShieldCheck, Sparkles, Star } from "lucide-react";
import { navigate } from "./api";

interface WidgetCfg {
  slug: string;
  name: string;
  agent_name: string;
  widget_color: string;
  widget_position: string;
}

export default function WidgetPreview({ slug }: { slug: string }) {
  const [cfg, setCfg] = useState<WidgetCfg | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    fetch(`/api/public/widget/${encodeURIComponent(slug)}/config`)
      .then((r) => (r.ok ? r.json() : Promise.reject("Clinic widget not found or paused.")))
      .then((d) => setCfg(d))
      .catch((e) => setErr(String(e)));

    const script = document.createElement("script");
    script.src = `/widget.js?client=${encodeURIComponent(slug)}&t=${Date.now()}`;
    script.setAttribute("data-client", slug);
    script.async = true;
    document.body.appendChild(script);

    return () => {
      script.remove();
      document.getElementById("mira-ai-widget-root")?.remove();
    };
  }, [slug]);

  const accent = cfg?.widget_color || "#0f7154";

  return (
    <div className="min-h-screen bg-[#f7f8f7] text-ink">
      {/* Preview banner */}
      <div className="bg-brand-950 px-4 py-2.5 text-xs text-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 text-brand-300" />
            <strong>Live Widget Preview</strong> — Simulating {cfg?.name || slug}'s public website. Click the floating button in the bottom corner!
          </span>
          <button onClick={() => navigate(`/app/${slug}`)} className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 font-bold hover:bg-white/25">
            <ArrowLeft className="h-3 w-3" /> Back to console
          </button>
        </div>
      </div>

      {err ? (
        <div className="mx-auto max-w-lg px-4 py-20 text-center">
          <p className="font-display text-2xl">{err}</p>
          <button onClick={() => navigate("/app")} className="mt-4 rounded-full bg-ink px-5 py-2.5 text-sm font-bold text-white">
            Open Agency Console
          </button>
        </div>
      ) : (
        <>
          {/* Mock clinic site */}
          <header className="border-b border-ink/8 bg-white">
            <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl text-white font-display font-bold" style={{ background: accent }}>
                  {(cfg?.name || "C")[0]}
                </span>
                <span className="font-display text-xl font-semibold">{cfg?.name || "Clinic"}</span>
              </div>
              <div className="hidden items-center gap-6 text-sm text-ink/65 sm:flex">
                <span>Services</span>
                <span>Doctors</span>
                <span>Reviews</span>
                <span className="rounded-full px-4 py-2 text-xs font-bold text-white" style={{ background: accent }}>
                  Book Visit
                </span>
              </div>
            </div>
          </header>

          <main className="mx-auto max-w-5xl px-4 py-16">
            <div className="grid items-center gap-10 lg:grid-cols-2">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-bold shadow-xs ring-1 ring-ink/10">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" /> 4.9 rating · Accepting new patients
                </span>
                <h1 className="mt-4 font-display text-4xl leading-tight font-medium sm:text-5xl">
                  Gentle, modern care at {cfg?.name || "our clinic"}.
                </h1>
                <p className="mt-4 text-base leading-relaxed text-ink/65">
                  This is a sample clinic homepage demonstrating your 1-line embedded <code className="rounded bg-ink/5 px-1.5 py-0.5 font-mono text-xs">/widget.js</code> script. Submit your phone number inside the floating widget to trigger a real callback (or sandbox simulation) straight into your Mira dashboard!
                </p>
                <div className="mt-6 flex flex-wrap gap-4 text-xs font-semibold text-ink/65">
                  <span className="flex items-center gap-1.5"><Clock3 className="h-4 w-4" style={{ color: accent }} /> Mon–Sat · 9:30 AM – 7:30 PM</span>
                  <span className="flex items-center gap-1.5"><ShieldCheck className="h-4 w-4" style={{ color: accent }} /> Instant AI callback 24/7</span>
                </div>
              </div>
              <div className="rounded-3xl border border-ink/10 bg-white p-7 shadow-xl">
                <p className="text-xs font-bold tracking-wider text-ink/45 uppercase">What happens when a visitor submits the widget?</p>
                <ol className="mt-4 space-y-3 text-sm text-ink/75">
                  <li className="flex gap-3">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" style={{ color: accent }} />
                    <span>Visitor is saved into <strong>{cfg?.name}</strong>'s Patients table with source <code className="font-mono text-xs">widget</code>.</span>
                  </li>
                  <li className="flex gap-3">
                    <PhoneCall className="mt-0.5 h-4 w-4 shrink-0" style={{ color: accent }} />
                    <span><strong>{cfg?.agent_name}</strong> immediately dials them (live via Vapi/Bolna/Retell/Twilio, or simulated in sandbox).</span>
                  </li>
                  <li className="flex gap-3">
                    <CalendarCheck2 className="mt-0.5 h-4 w-4 shrink-0" style={{ color: accent }} />
                    <span>Booked slot + transcript appear live in your Agency Console and fire your client's Zapier/Make webhook.</span>
                  </li>
                  <li className="flex gap-3">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0" style={{ color: accent }} />
                    <span>Isolated in a Shadow DOM — never clashes with WordPress, Wix, Webflow, or Tailwind styles.</span>
                  </li>
                </ol>
              </div>
            </div>
          </main>
        </>
      )}
    </div>
  );
}
