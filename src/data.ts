/* ------------------------------------------------------------------ */
/*  Mira Health AI — Recall · sample data + content                        */
/* ------------------------------------------------------------------ */

export type SegmentId = "overdue" | "cancelled" | "noshow" | "treatment";

export interface Patient {
  id: string;
  name: string;
  phone: string;
  segment: SegmentId;
  reason: string;
  detail: string;
  lastVisit: string;
  slot: string;
  language: "English" | "Hindi" | "Telugu" | "Hinglish";
}

export const segments: Record<
  SegmentId,
  { label: string; tagline: string; color: string; soft: string; bookRate: number }
> = {
  overdue: {
    label: "Overdue recall",
    tagline: "Due for a cleaning / check-up, 6+ months out",
    color: "bg-brand-600",
    soft: "bg-brand-100 text-brand-800",
    bookRate: 0.52,
  },
  cancelled: {
    label: "Cancelled visits",
    tagline: "Cancelled and never rebooked",
    color: "bg-gold-500",
    soft: "bg-amber-100 text-amber-800",
    bookRate: 0.44,
  },
  noshow: {
    label: "No-shows",
    tagline: "Missed their appointment",
    color: "bg-coral-500",
    soft: "bg-orange-100 text-orange-800",
    bookRate: 0.36,
  },
  treatment: {
    label: "Open treatment",
    tagline: "Diagnosed, estimate shared, never scheduled",
    color: "bg-violet-500",
    soft: "bg-violet-100 text-violet-800",
    bookRate: 0.41,
  },
};

export const patients: Patient[] = [
  { id: "p01", name: "Alex Reddy", phone: "+91 98480 21436", segment: "overdue", reason: "Cleaning due", detail: "Overdue by 8 months · 6-month hygiene cycle", lastVisit: "Apr 2026", slot: "Tue · 10:00 AM", language: "English" },
  { id: "p02", name: "Sneha Kulkarni", phone: "+91 99491 88210", segment: "overdue", reason: "Cleaning due", detail: "Overdue by 11 months · prefers mornings", lastVisit: "Jan 2026", slot: "Wed · 9:30 AM", language: "English" },
  { id: "p03", name: "Ravi Teja", phone: "+91 97030 45521", segment: "cancelled", reason: "Root canal consult", detail: "Cancelled 3 weeks ago · tooth #36", lastVisit: "Oct 2026", slot: "Thu · 5:30 PM", language: "Telugu" },
  { id: "p04", name: "Farah Khan", phone: "+91 99850 17329", segment: "noshow", reason: "Missed: Filling", detail: "No-show on Dec 2 · composite filling", lastVisit: "Nov 2026", slot: "Fri · 11:15 AM", language: "Hinglish" },
  { id: "p05", name: "Vikram Rao", phone: "+91 90005 64087", segment: "treatment", reason: "Crown — estimate sent", detail: "Estimate ₹14,500 · pending 6 weeks", lastVisit: "Sep 2026", slot: "Mon · 4:00 PM", language: "English" },
  { id: "p06", name: "Ananya Iyer", phone: "+91 98490 33218", segment: "overdue", reason: "Check-up due", detail: "Overdue by 7 months · braces review done", lastVisit: "May 2026", slot: "Tue · 6:00 PM", language: "English" },
  { id: "p07", name: "Suresh Menon", phone: "+91 98481 90554", segment: "cancelled", reason: "Implant review", detail: "Cancelled twice · anxious patient, needs reassurance", lastVisit: "Aug 2026", slot: "Sat · 10:30 AM", language: "Hindi" },
  { id: "p08", name: "Divya Nair", phone: "+91 99630 12876", segment: "noshow", reason: "Missed: Scaling", detail: "No-show on Nov 28 · first visit ever", lastVisit: "—", slot: "Wed · 12:00 PM", language: "English" },
  { id: "p09", name: "Arjun Patel", phone: "+91 97050 74119", segment: "treatment", reason: "Aligners — plan ready", detail: "Scan done · plan waiting 3 weeks", lastVisit: "Nov 2026", slot: "Thu · 6:45 PM", language: "Hinglish" },
  { id: "p10", name: "Kavya Sharma", phone: "+91 99890 26340", segment: "overdue", reason: "Kids dental check", detail: "2 children overdue · prefers Saturdays", lastVisit: "Mar 2026", slot: "Sat · 9:00 AM", language: "Telugu" },
  { id: "p11", name: "Imran Sheikh", phone: "+91 99480 51902", segment: "cancelled", reason: "Wisdom tooth consult", detail: "Cancelled 2 months ago · pain reported", lastVisit: "Jul 2026", slot: "Mon · 11:30 AM", language: "Hindi" },
  { id: "p12", name: "Pooja Desai", phone: "+91 97010 88453", segment: "noshow", reason: "Missed: Polish", detail: "No-show twice · wedding next month", lastVisit: "Jun 2026", slot: "Fri · 3:15 PM", language: "English" },
  { id: "p13", name: "Kiran Verma", phone: "+91 90000 17264", segment: "treatment", reason: "Bridge — estimate sent", detail: "Estimate ₹32,000 · asked about EMI", lastVisit: "Oct 2026", slot: "Tue · 5:00 PM", language: "Telugu" },
  { id: "p14", name: "Neha Gupta", phone: "+91 98495 40831", segment: "overdue", reason: "Annual exam", detail: "Overdue by 13 months · diabetic, priority recall", lastVisit: "Nov 2025", slot: "Wed · 10:45 AM", language: "English" },
];

/* ------------------------------ voices ------------------------------ */

export interface Voice {
  id: string;
  name: string;
  persona: string;
  tags: string[];
  sample: string;
}

export const voices: Voice[] = [
  {
    id: "meera",
    name: "Meera",
    persona: "Warm · 30s · neutral Indian English",
    tags: ["Default", "Empathy +"],
    sample: "Hi Alex, this is Meera calling from Smile Studio Dental. You're due for a cleaning — would Tuesday morning work for you?",
  },
  {
    id: "arjun",
    name: "Arjun",
    persona: "Calm · 40s · deep & reassuring",
    tags: ["Anxious patients"],
    sample: "Hello Suresh, this is Arjun from Smile Studio. No rush at all — I just wanted to help find a comfortable time for your implant review.",
  },
  {
    id: "zara",
    name: "Zara",
    persona: "Bright · 20s · brisk & efficient",
    tags: ["Young adults", "Hinglish"],
    sample: "Hey! Zara here from Smile Studio Dental. Aapki scaling appointment miss ho gayi thi — shall I rebook you for Wednesday noon?",
  },
  {
    id: "kabir",
    name: "Kabir",
    persona: "Polished · 30s · consultative",
    tags: ["High-value treatment"],
    sample: "Good evening Vikram, Kabir calling from Smile Studio. Your crown estimate is ready — I can walk you through the EMI options, if that helps.",
  },
];

/* --------------------------- hero call script ------------------------ */

export interface ScriptLine {
  from: "agent" | "patient";
  text: string;
}

export const heroScript: ScriptLine[] = [
  { from: "agent", text: "Hi Alex, this is Mira calling for Smile Studio Dental. You're due for a cleaning — would Tuesday morning work?" },
  { from: "patient", text: "Tuesday would be great. Thank you for calling!" },
  { from: "agent", text: "Wonderful, I've booked you for Tuesday at 10:00 AM with Dr. Rao. I'll send an SMS confirmation right away." },
];

export const heroBooking = { title: "Cleaning scheduled", slot: "Tuesday · 10:00 AM" };

/* --------------------- simulated call transcripts -------------------- */

export type OutcomeId =
  | "booked"
  | "callback"
  | "sms"
  | "declined"
  | "voicemail"
  | "no-answer"
  | "failed";

export const outcomes: Record<OutcomeId, { label: string; color: string; dot: string }> = {
  booked: { label: "Booked", color: "bg-brand-600 text-white", dot: "bg-brand-500" },
  callback: { label: "Callback", color: "bg-gold-400 text-ink", dot: "bg-gold-400" },
  sms: { label: "SMS sent", color: "bg-sky-500 text-white", dot: "bg-sky-400" },
  declined: { label: "Declined", color: "bg-stone-400 text-white", dot: "bg-stone-400" },
  voicemail: { label: "Voicemail", color: "bg-violet-500 text-white", dot: "bg-violet-400" },
  "no-answer": { label: "No answer", color: "bg-stone-700 text-white", dot: "bg-stone-500" },
  failed: { label: "Failed", color: "bg-coral-500 text-white", dot: "bg-coral-500" },
};

const first = (p: Patient) => p.name.split(" ")[0];

export function buildTranscript(p: Patient, outcome: OutcomeId): ScriptLine[] {
  const reasonLine =
    p.segment === "overdue"
      ? `You're due for your ${p.reason.toLowerCase()}`
      : p.segment === "cancelled"
        ? `you had to cancel your ${p.reason.toLowerCase()}`
        : p.segment === "noshow"
          ? `we missed you at your ${p.reason.toLowerCase().replace("missed: ", "")}`
          : `your ${p.reason.toLowerCase()} plan is ready`;

  const open: ScriptLine = {
    from: "agent",
    text: `Hi ${first(p)}, this is Mira calling from Smile Studio Dental. I noticed ${reasonLine}. Do you have a quick minute?`,
  };

  switch (outcome) {
    case "booked":
      return [
        open,
        { from: "patient", text: "Yes, sure — I've been meaning to come in." },
        { from: "agent", text: `Great! I have ${p.slot} open with your usual doctor. Shall I hold that for you?` },
        { from: "patient", text: "Yes, that works perfectly." },
        { from: "agent", text: `Done — you're booked for ${p.slot}. An SMS confirmation is on its way. Anything else I can help with?` },
        { from: "patient", text: "No, that's all. Thanks for calling!" },
      ];
    case "callback":
      return [
        open,
        { from: "patient", text: "I'm in a meeting right now, can you call later?" },
        { from: "agent", text: "Of course — would tomorrow around the same time work, or should I try this evening?" },
        { from: "patient", text: "Tomorrow morning is better." },
        { from: "agent", text: "Noted — I'll call back tomorrow morning. Have a good day!" },
      ];
    case "sms":
      return [
        open,
        { from: "patient", text: "I can't really talk — can you just message me?" },
        { from: "agent", text: "Absolutely. I'll text you two open slots and a one-tap booking link right now." },
        { from: "patient", text: "Perfect, thanks." },
      ];
    case "declined":
      return [
        open,
        { from: "patient", text: "Thanks, but I've moved to another city. Please don't call again." },
        { from: "agent", text: "Understood — I've updated your record and removed you from follow-ups. Take care!" },
      ];
    case "voicemail":
      return [
        { from: "agent", text: `Hi ${first(p)}, this is Mira from Smile Studio Dental with a friendly reminder about your ${p.reason.toLowerCase()}. I'll send a text with open times, or call us back anytime. Bye for now!` },
      ];
    default:
      return [];
  }
}

export function buildSummary(p: Patient, outcome: OutcomeId): string {
  switch (outcome) {
    case "booked":
      return `Patient confirmed and booked for ${p.slot}. SMS confirmation sent. Intent: positive. Next: pre-visit reminder 24h before.`;
    case "callback":
      return "Patient busy, requested a callback tomorrow morning. Auto-retry scheduled. Sentiment: neutral-positive.";
    case "sms":
      return "Patient preferred texting. SMS with 2 slots + booking link delivered. Awaiting reply (48h watch).";
    case "declined":
      return "Patient declined and asked to stop follow-ups. Added to do-not-call list. Record updated in PMS.";
    case "voicemail":
      return "Call went to voicemail. Friendly message dropped + SMS fallback sent with booking link.";
    case "no-answer":
      return "No answer after 30s ring. Attempt 1 of 3 logged. Next retry in next call window.";
    default:
      return "Call failed (network / invalid route). Queued for retry with alternate caller ID.";
  }
}

/* ------------------------------ scenarios ---------------------------- */

export interface Scenario {
  id: string;
  label: string;
  context: string;
  outcome: string;
  outcomeTone: string;
  duration: string;
  lines: ScriptLine[];
}

export const scenarios: Scenario[] = [
  {
    id: "recall",
    label: "Overdue cleaning",
    context: "Patient is 8 months overdue · last visit Apr 2026",
    outcome: "Booked · Tue 10:00 AM",
    outcomeTone: "bg-brand-600 text-white",
    duration: "1:12",
    lines: [
      { from: "agent", text: "Hi Alex, this is Mira calling from Smile Studio Dental. You're due for a cleaning — do you have a quick minute?" },
      { from: "patient", text: "Oh hi, yes. I know I'm late for it…" },
      { from: "agent", text: "No trouble at all — that's exactly why I'm calling. I have Tuesday at 10:00 AM or Wednesday at 9:30. Which suits you?" },
      { from: "patient", text: "Tuesday works. Is it with Dr. Rao?" },
      { from: "agent", text: "Yes, Dr. Rao, Tuesday 10:00 AM — booked. I'll text you the confirmation and a reminder the day before." },
    ],
  },
  {
    id: "missed",
    label: "Missed visit",
    context: "No-show on Dec 2 · composite filling · first offence",
    outcome: "Rebooked · Fri 11:15 AM",
    outcomeTone: "bg-brand-600 text-white",
    duration: "1:38",
    lines: [
      { from: "agent", text: "Hello Farah, this is Mira from Smile Studio. We missed you at your filling appointment — is everything okay?" },
      { from: "patient", text: "I'm so sorry, my cab cancelled and I couldn't reach. Is there a fee?" },
      { from: "agent", text: "No fee this time — these things happen. The doctor kept a note to finish the filling soon so it doesn't get worse. I have Friday at 11:15 AM open?" },
      { from: "patient", text: "Friday 11:15 is perfect. I'll be there." },
      { from: "agent", text: "Lovely, you're rebooked. I'll send an SMS now, plus a reminder with the clinic location pin." },
    ],
  },
  {
    id: "treatment",
    label: "Open treatment",
    context: "Crown estimate ₹14,500 sent · pending 6 weeks · asked about cost",
    outcome: "Consult booked · EMI explained",
    outcomeTone: "bg-violet-500 text-white",
    duration: "2:04",
    lines: [
      { from: "agent", text: "Good evening Vikram, Mira calling from Smile Studio. Dr. Rao shared your crown plan a few weeks ago — any questions I can help with?" },
      { from: "patient", text: "Honestly the cost is holding me back. 14,500 is a lot at once." },
      { from: "agent", text: "Completely understand. We offer 3-month no-cost EMI, which brings it to about ₹4,835 a month — and the crown is covered under a 10-year warranty. Would a quick 10-minute chat with the doctor help?" },
      { from: "patient", text: "EMI changes things. Okay, book the consult." },
      { from: "agent", text: "Done — Monday 4:00 PM with Dr. Rao. I'll text the EMI breakup so you have it in writing." },
    ],
  },
  {
    id: "anxious",
    label: "Anxious patient",
    context: "Cancelled implant review twice · fear of pain · Hindi speaker",
    outcome: "Callback + reassurance SMS",
    outcomeTone: "bg-gold-400 text-ink",
    duration: "1:51",
    lines: [
      { from: "agent", text: "Namaste Suresh ji, main Mira bol rahi hoon Smile Studio se. Aapka implant review pending hai — kya main aapki koi help kar sakti hoon?" },
      { from: "patient", text: "Dard bahut hoga… isliye main cancel kar deta hoon." },
      { from: "agent", text: "Aapki chinta bilkul sahi hai. Ye sirf ek 10-minute ka painless review hai — koi procedure nahi. Doctor aapko pehle sab samjhayenge, tabhi aage badhenge. Kya main Saturday 10:30 ka slot rok doon?" },
      { from: "patient", text: "Soch kar batata hoon… kal phone karna." },
      { from: "agent", text: "Bilkul. Main kal subah call karungi, aur abhi ek SMS bhejti hoon jisme review me kya hota hai, likha hai." },
    ],
  },
];

/* ------------------------------- pricing ----------------------------- */

export interface Tier {
  id: string;
  name: string;
  tagline: string;
  inr: string;
  usd: string;
  per: string;
  cta: string;
  featured?: boolean;
  features: string[];
}

export const tiers: Tier[] = [
  {
    id: "starter",
    name: "Starter",
    tagline: "One clinic, one recall list",
    inr: "₹4,999",
    usd: "$59",
    per: "/month",
    cta: "Start free trial",
    features: ["1 location · 1 AI voice", "500 outbound minutes/mo", "Recall + reschedule plays", "SMS fallback included", "Basic reports", "Email support"],
  },
  {
    id: "growth",
    name: "Growth",
    tagline: "For clinics filling chairs daily",
    inr: "₹12,999",
    usd: "$149",
    per: "/month",
    cta: "Book a demo",
    featured: true,
    features: [
      "3 locations · 4 AI voices",
      "2,000 outbound minutes/mo",
      "All plays: recall, no-show, treatment",
      "PMS / EHR 2-way sync",
      "Multilingual: EN + HI + TE",
      "ROI dashboard + call recordings",
      "Priority WhatsApp support",
    ],
  },
  {
    id: "scale",
    name: "Scale / DSO",
    tagline: "Chains, DSOs & hospitals",
    inr: "Custom",
    usd: "Custom",
    per: "",
    cta: "Talk to us",
    features: ["Unlimited locations", "Custom minutes + concurrency", "SSO, audit logs, BAA / DPA", "On-prem / VPC deployment", "Dedicated success manager", "99.9% uptime SLA"],
  },
];

/* --------------------------------- FAQ ------------------------------- */

export const faqs = [
  {
    q: "Is this an inbound receptionist, outbound calling, or both?",
    a: "Both. Mira answers inbound calls 24/7 (booking, rescheduling, FAQs), and Recall is the outbound engine — it proactively calls overdue, cancelled, no-show and open-treatment patients to bring them back. Most clinics start with outbound recall because the ROI is immediate and measurable.",
  },
  {
    q: "Do patients know they're talking to an AI?",
    a: "Yes — and that's deliberate. Mira introduces herself as the clinic's AI assistant within the first 10 seconds. Disclosure builds trust, keeps you compliant with TRAI rules and India's DPDP Act 2023, and does not reduce booking rates.",
  },
  {
    q: "How does it connect to my clinic software?",
    a: "Recall plugs into Indian clinic tools like Practo, DocEngage, Eka Care, Clinicea, and Google Sheets via our 1-click Google Sheets script, universal API webhook, Zapier/Make/n8n, or CSV upload. Bookings and call notes flow right back — no double entry.",
  },
  {
    q: "What about consent, DNC lists and spam rules?",
    a: "Recall scrubs every list against each clinic's DNC / NDNC suppression list, supports TRAI DLT templates via MSG91, enforces the 9 AM–9 PM IST calling window, and auto-suppresses anyone who opts out.",
  },
  {
    q: "Which languages does it speak?",
    a: "English, Hindi, Hinglish, Telugu, Tamil, Kannada, Marathi, Gujarati, Bengali, and Malayalam. It detects the patient's language naturally and code-switches mid-call (e.g. Hindi + English or Telugu + English) like a real Indian front desk.",
  },
  {
    q: "What does it cost per call, roughly?",
    a: "A typical 90-second recall call costs about ₹6–12 in telephony + AI inference (using Bolna AI + Plivo/Exotel). With one reactivated cleaning worth ₹1,500–4,500, most clinics break even at 2–3 bookings a month.",
  },
];

/* --------------------------- hosting / build ------------------------- */

export const stack = [
  { layer: "Telephony", options: "Twilio · Plivo · Exotel · Vonage", note: "DID numbers, recording, DLT headers", cost: "₹0.60–1.50/min" },
  { layer: "Speech-to-text", options: "Deepgram · AssemblyAI · Whisper", note: "Streaming STT, <300ms latency", cost: "~₹1.20/hr audio" },
  { layer: "Brain (LLM)", options: "GPT-4o-mini · Claude Haiku · Llama 3", note: "Dialogue, tools, summaries", cost: "₹2–5 / call" },
  { layer: "Text-to-speech", options: "ElevenLabs · Cartesia · Sarvam", note: "Natural + Indian voices", cost: "₹1–3 / call" },
  { layer: "Orchestration", options: "LiveKit · Pipecat · custom WS server", note: "Turn-taking, barge-in, tools", cost: "Open source" },
  { layer: "Backend + DB", options: "Node/Python · Postgres · Redis", note: "Campaigns, lists, webhooks", cost: "₹800–4k /mo" },
  { layer: "Hosting", options: "Hetzner VPS · AWS · Render · GCP", note: "See paths below", cost: "₹800–25k /mo" },
];

export const hostingPaths = [
  {
    id: "fast",
    label: "Fastest · APIs only",
    time: "Weekend project",
    cost: "≈ ₹2,000/mo + usage",
    level: "Beginner friendly",
    steps: [
      "Buy a virtual number on Exotel / Plivo (India) or Twilio (US). Enable call recording + DLT registration.",
      "Use a voice-AI platform (Vapi, Bland, Retell) — paste your recall prompt, connect the number, done.",
      "Upload your recall list as CSV; set call windows, retries and SMS fallback in their dashboard.",
      "Connect your calendar via Cal.com / Google Calendar API so bookings land on the real schedule.",
      "Embed their call logs in a simple Next.js dashboard (like this page's console). Host it on Vercel — free.",
    ],
    pros: ["Live in 1–2 days", "No infra to manage", "Per-minute pricing"],
    cons: ["Highest per-call cost", "Less control over latency", "Vendor lock-in"],
  },
  {
    id: "balanced",
    label: "Balanced · VPS + open source",
    time: "2–3 weeks",
    cost: "≈ ₹5,000/mo + usage",
    level: "Recommended",
    steps: [
      "Rent a VPS (Hetzner CX42 / AWS Lightsail 8GB) in Mumbai + N. Virginia for low-latency media.",
      "Run Pipecat (open source) for the voice pipeline: Deepgram STT → LLM → Cartesia/Sarvam TTS over WebSockets.",
      "Build a campaign service (Node + Postgres + BullMQ): lists, schedules, retries, DNC scrubbing, webhooks.",
      "Front it with this exact dashboard (React + Vite). Serve via Caddy/Nginx with TLS; keep audio on WS.",
      "Add Open Dental / Practo sync, call summaries, and audit logs. Docker-compose everything for one-command deploys.",
    ],
    pros: ["~60% cheaper per call", "Full data control", "Easy to white-label"],
    cons: ["You own uptime", "Prompt + turn-tuning needed"],
  },
  {
    id: "enterprise",
    label: "Enterprise · HIPAA / DPDP ready",
    time: "6–10 weeks",
    cost: "≈ ₹60,000+/mo",
    level: "Clinics chains & hospitals",
    steps: [
      "Deploy into your own AWS/GCP VPC (Mumbai + failover): EKS/ECS, RDS Postgres, ElastiCache, S3 + KMS encryption.",
      "Sign BAAs/DPAs with every sub-processor; keep PHI in-region; field-level encrypt recordings + transcripts.",
      "Put telephony behind a media gateway with consent capture, DNC + TRAI-DLT checks on every dial.",
      "Add SSO (SAML/OIDC), RBAC, immutable audit logs, and quarterly pen-tests for compliance sign-off.",
      "Run blue/green deploys with dialer canaries; 99.9% SLA with PagerDuty + on-call rotation.",
    ],
    pros: ["Audit-ready", "DPDP + HIPAA posture", "Multi-tenant scale"],
    cons: ["Real DevOps needed", "Compliance overhead"],
  },
];

export const webhookCode = `// campaign worker — Node.js + Plivo/Twilio + Deepgram + LLM
// POST /webhooks/call-status  <- telephony provider
// WS   /media/stream          <- live audio frames

import { recallNextPatient, markOutcome } from "./campaigns.js";
import { listenAndReply } from "./voice-pipeline.js"; // STT -> LLM -> TTS

server.ws("/media/stream", (ws) => {
  const call = recallNextPatient(ws.params.campaignId);
  ws.send(say(\`Hi \${call.firstName}, this is Mira from \${call.clinic}…\`));

  ws.on("audio", (frame) => listenAndReply(frame, {
    context: call,                       // reason, slots, language
    tools: [holdSlot, bookSlot, sendSMS], // function-calling
    onBooking: (slot) => markOutcome(call.id, "booked", slot),
    onOptOut: () => suppressForever(call.patientId),
  }));
});`;
