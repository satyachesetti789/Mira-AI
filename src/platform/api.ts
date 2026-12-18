const ADMIN_TOKEN_KEY = "mira_admin_token";

export function getAdminToken(): string {
  try {
    return localStorage.getItem(ADMIN_TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

export function setAdminToken(tok: string) {
  try {
    if (tok) localStorage.setItem(ADMIN_TOKEN_KEY, tok);
    else localStorage.removeItem(ADMIN_TOKEN_KEY);
  } catch {
    /* ignore */
  }
}

export function navigate(path: string) {
  if (window.location.pathname + window.location.search === path) return;
  window.history.pushState({}, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
  window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
}

export async function apiFetch<T = unknown>(
  url: string,
  opts: RequestInit & { portalToken?: string } = {}
): Promise<T> {
  const headers = new Headers(opts.headers || {});
  if (opts.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const adminTok = getAdminToken();
  if (adminTok && !opts.portalToken) {
    headers.set("Authorization", `Bearer ${adminTok}`);
  }
  if (opts.portalToken) {
    headers.set("X-Portal-Token", opts.portalToken);
  }

  const res = await fetch(url, { ...opts, headers, credentials: "include" });
  const text = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }
  if (!res.ok) {
    const err = new Error(String(data.error || `Request failed (${res.status})`)) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return data as T;
}

export function fmtMoney(amount: number, currency: "INR" | "USD" = "INR"): string {
  const n = Math.round(Number(amount) || 0);
  if (currency === "USD") return "$" + n.toLocaleString("en-US");
  return "₹" + n.toLocaleString("en-IN");
}

export function fmtDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}

export function fmtShortTime(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso.endsWith("Z") || iso.includes("+") ? iso : iso.replace(" ", "T") + "Z");
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      return true;
    } catch {
      return false;
    }
  }
}

export function getOrigin(): string {
  if (typeof window === "undefined") return "https://your-domain.com";
  return window.location.origin;
}

export function openEventStream(
  params: { clientSlug?: string; portalToken?: string },
  onMessage: (event: string, data: Record<string, unknown>) => void
): () => void {
  const qs = new URLSearchParams();
  if (params.clientSlug) qs.set("client", params.clientSlug);
  if (params.portalToken) qs.set("token", params.portalToken);
  const adminTok = getAdminToken();
  if (adminTok && !params.portalToken) qs.set("adminToken", adminTok);

  const es = new EventSource(`/api/events?${qs.toString()}`);
  const events = [
    "call.updated",
    "campaign.updated",
    "appointment.booked",
    "patient.created",
    "patients.imported",
    "webhook.delivered",
    "client.created",
    "client.updated",
  ];
  for (const ev of events) {
    es.addEventListener(ev, (e) => {
      try {
        onMessage(ev, JSON.parse((e as MessageEvent).data));
      } catch {
        /* ignore */
      }
    });
  }
  return () => es.close();
}

export const SEGMENT_META: Record<string, { label: string; badge: string }> = {
  overdue: { label: "Overdue recall", badge: "bg-brand-500/20 text-brand-200 border-brand-400/30" },
  cancelled: { label: "Cancelled", badge: "bg-amber-400/20 text-amber-200 border-amber-400/30" },
  noshow: { label: "No-show", badge: "bg-orange-400/20 text-orange-200 border-orange-400/30" },
  treatment: { label: "Open treatment", badge: "bg-violet-400/20 text-violet-200 border-violet-400/30" },
  inbound_lead: { label: "Inbound / Web", badge: "bg-sky-400/20 text-sky-200 border-sky-400/30" },
};

export const OUTCOME_META: Record<string, { label: string; pill: string; dot: string }> = {
  booked: { label: "Booked", pill: "bg-brand-600 text-white", dot: "#238d67" },
  callback: { label: "Callback", pill: "bg-gold-400 text-ink", dot: "#e8b44a" },
  sms: { label: "SMS sent", pill: "bg-sky-500 text-white", dot: "#38bdf8" },
  voicemail: { label: "Voicemail", pill: "bg-violet-500 text-white", dot: "#a78bfa" },
  declined: { label: "Opted out", pill: "bg-stone-500 text-white", dot: "#78716c" },
  "no-answer": { label: "No answer", pill: "bg-stone-700 text-white", dot: "#44403c" },
  failed: { label: "Failed", pill: "bg-coral-500 text-white", dot: "#ff6b4a" },
  answered: { label: "Answered", pill: "bg-teal-600 text-white", dot: "#0d9488" },
};
