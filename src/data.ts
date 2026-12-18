/* ------------------------------------------------------------------ */
/*  Mira AI — sample data + content                                     */
/*  Generic, multi-industry: healthcare, real estate, small business,   */
/*  e-commerce (the console + hero demo switch between these).          */
/* ------------------------------------------------------------------ */

export type SegmentId = "overdue" | "cancelled" | "noshow" | "treatment";

export interface Lead {
  id: string;
  name: string;
  phone: string;
  segment: SegmentId;
  /** short label shown in lists */
  reason: string;
  /** full clause used to open the call */
  hook: string;
  lastTouch: string;
  slot: string;
  language: string;
}

export interface SegmentInfo {
  label: string;
  tagline: string;
  soft: string;
  bookRate: number;
}

export interface ScriptLine {
  from: "agent" | "patient";
  text: string;
}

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

/* ------------------------------ voices ------------------------------ */

export interface Voice {
  id: string;
  name: string;
  persona: string;
  tags: string[];
}

export const voices: Voice[] = [
  { id: "meera", name: "Meera", persona: "Warm · 30s · neutral Indian English", tags: ["Default", "Empathy +"] },
  { id: "arjun", name: "Arjun", persona: "Calm · 40s · deep & reassuring", tags: ["Hesitant leads"] },
  { id: "zara", name: "Zara", persona: "Bright · 20s · brisk & efficient", tags: ["Young adults", "Hinglish"] },
  { id: "kabir", name: "Kabir", persona: "Polished · 30s · consultative", tags: ["High-value deals"] },
];

/* --------------------------- verticals ----------------------------- */

export type VerticalId = "healthcare" | "realestate" | "smallbiz" | "ecommerce";

interface TranscriptKit {
  yesLine: string;
  offer: (p: Lead) => string;
  confirm: (p: Lead) => string;
  smsLine: string;
  declineLine: string;
  declineAck: string;
  voicemail: (p: Lead) => string;
}

interface SummaryKit {
  bookNoun: string;
  sms: string;
  declined: string;
  voicemail: string;
}

export interface Vertical {
  id: VerticalId;
  label: string;
  business: string;
  campaign: string;
  /** plural unit for lists ("patients", "leads"…) */
  unit: string;
  listLabel: string;
  segmentNoun: string;
  syncTarget: string;
  bookLabel: string;
  bookedToast: string;
  bookedCount: string;
  bookRateLabel: string;
  chartTitle: string;
  revenueUnit: number;
  valueNoun: string;
  roi: {
    list: number;
    rate: number;
    value: number;
    listLabel: string;
    rateLabel: string;
    valueLabel: string;
    backLabel: string;
    revenueLabel: string;
    note: string;
  };
  prompt: string;
  guardrail: [string, string, string];
  segments: Record<SegmentId, SegmentInfo>;
  leads: Lead[];
  voiceSamples: Record<string, string>;
  /* hero call card */
  heroChip: string;
  heroPeer: string;
  heroScript: ScriptLine[];
  heroBooking: { title: string; slot: string };
  badgeTop: { title: string; sub: string };
  badgeBottom: { label: string; value: string };
  buildTranscript: (p: Lead, outcome: OutcomeId) => ScriptLine[];
  buildSummary: (p: Lead, outcome: OutcomeId) => string;
}

const first = (p: Lead) => p.name.split(" ")[0];

/* shared transcript skeleton — verticals only supply their own phrases */
function makeTranscript(v: Vertical, kit: TranscriptKit) {
  return (p: Lead, outcome: OutcomeId): ScriptLine[] => {
    const open: ScriptLine = {
      from: "agent",
      text: `Hi ${first(p)}, this is Mira calling from ${v.business}. ${p.hook} — do you have a quick minute?`,
    };

    switch (outcome) {
      case "booked":
        return [
          open,
          { from: "patient", text: kit.yesLine },
          { from: "agent", text: kit.offer(p) },
          { from: "patient", text: "Yes, that works perfectly." },
          { from: "agent", text: kit.confirm(p) },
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
          { from: "agent", text: kit.smsLine },
          { from: "patient", text: "Perfect, thanks." },
        ];
      case "declined":
        return [
          open,
          { from: "patient", text: kit.declineLine },
          { from: "agent", text: kit.declineAck },
        ];
      case "voicemail":
        return [{ from: "agent", text: kit.voicemail(p) }];
      default:
        return [];
    }
  };
}

function makeSummary(kit: SummaryKit) {
  return (p: Lead, outcome: OutcomeId): string => {
    switch (outcome) {
      case "booked":
        return `${kit.bookNoun} confirmed for ${p.slot}. Confirmation sent. Intent: positive. Next: reminder 24h before.`;
      case "callback":
        return "Busy, requested a callback tomorrow morning. Auto-retry scheduled. Sentiment: neutral-positive.";
      case "sms":
        return kit.sms;
      case "declined":
        return kit.declined;
      case "voicemail":
        return kit.voicemail;
      case "no-answer":
        return "No answer after 30s ring. Attempt 1 of 3 logged. Next retry in next call window.";
      default:
        return "Call failed (network / invalid route). Queued for retry with alternate caller ID.";
    }
  };
}

function makeVertical(
  spec: Omit<Vertical, "buildTranscript" | "buildSummary"> & {
    kit: TranscriptKit;
    summary: SummaryKit;
  }): Vertical {
  const { kit, summary, ...rest } = spec;
  const v = { ...rest } as Vertical;
  v.buildTranscript = makeTranscript(v, kit);
  v.buildSummary = makeSummary(summary);
  return v;
}

/* --------------------------- 1 · healthcare ------------------------- */

const healthcare = makeVertical({
  id: "healthcare",
  label: "Healthcare",
  business: "Smile Studio Dental",
  campaign: "December recall drive",
  unit: "patients",
  listLabel: "Recall list",
  segmentNoun: "Patient segment",
  syncTarget: "PMS",
  bookLabel: "Booked",
  bookedToast: "Appointment booked",
  bookedCount: "appointments",
  bookRateLabel: "Booking rate",
  chartTitle: "Bookings over this campaign",
  revenueUnit: 3200,
  valueNoun: "visit",
  roi: {
    list: 2000,
    rate: 32,
    value: 2800,
    listLabel: "Dormant patients in your system",
    rateLabel: "Expected reactivation rate",
    valueLabel: "Average visit value",
    backLabel: "Patients back",
    revenueLabel: "Recovered revenue",
    note: "Assumes 90-second calls @ ~₹12/call all-in + Growth plan. One reactivated crown patient alone can pay for the quarter.",
  },
  prompt:
    "You are Mira, the warm AI receptionist for Smile Studio Dental in Hyderabad. You call patients who are overdue, cancelled, or missed visits. Always introduce yourself as the clinic's AI assistant in the first 10 seconds. Offer at most TWO specific slots. If the patient hesitates, acknowledge, reassure, and offer an alternative. Never discuss other patients. If asked about cost, quote the estimate on file and mention EMI options. On opt-out, confirm politely and end the call.",
  guardrail: ["insurance", "Insurance pre-check", "Verifies coverage before booking"],
  segments: {
    overdue: { label: "Overdue recall", tagline: "Due for a cleaning / check-up, 6+ months out", soft: "bg-brand-100 text-brand-800", bookRate: 0.52 },
    cancelled: { label: "Cancelled visits", tagline: "Cancelled and never rebooked", soft: "bg-amber-100 text-amber-800", bookRate: 0.44 },
    noshow: { label: "No-shows", tagline: "Missed their appointment", soft: "bg-orange-100 text-orange-800", bookRate: 0.36 },
    treatment: { label: "Open treatment", tagline: "Diagnosed, estimate shared, never scheduled", soft: "bg-violet-100 text-violet-800", bookRate: 0.41 },
  },
  leads: [
    { id: "h01", name: "Alex Reddy", phone: "+91 98480 21436", segment: "overdue", reason: "Cleaning due", hook: "you're due for a cleaning — you're 8 months overdue", lastTouch: "Apr 2026", slot: "Tue · 10:00 AM", language: "English" },
    { id: "h02", name: "Sneha Kulkarni", phone: "+91 99491 88210", segment: "overdue", reason: "Cleaning due", hook: "your 6-month cleaning is 11 months overdue", lastTouch: "Jan 2026", slot: "Wed · 9:30 AM", language: "English" },
    { id: "h03", name: "Ravi Teja", phone: "+91 97030 45521", segment: "cancelled", reason: "Root canal consult", hook: "you had to cancel your root canal consult three weeks ago", lastTouch: "Oct 2026", slot: "Thu · 5:30 PM", language: "Telugu" },
    { id: "h04", name: "Farah Khan", phone: "+91 99850 17329", segment: "noshow", reason: "Missed: Filling", hook: "we missed you at your filling appointment on December 2", lastTouch: "Nov 2026", slot: "Fri · 11:15 AM", language: "Hinglish" },
    { id: "h05", name: "Vikram Rao", phone: "+91 90005 64087", segment: "treatment", reason: "Crown — estimate sent", hook: "your crown estimate is ready — it was sent six weeks ago", lastTouch: "Sep 2026", slot: "Mon · 4:00 PM", language: "English" },
    { id: "h06", name: "Ananya Iyer", phone: "+91 98490 33218", segment: "overdue", reason: "Check-up due", hook: "your check-up is 7 months overdue", lastTouch: "May 2026", slot: "Tue · 6:00 PM", language: "English" },
    { id: "h07", name: "Suresh Menon", phone: "+91 98481 90554", segment: "cancelled", reason: "Implant review", hook: "your implant review has been cancelled twice", lastTouch: "Aug 2026", slot: "Sat · 10:30 AM", language: "Hindi" },
    { id: "h08", name: "Divya Nair", phone: "+91 99630 12876", segment: "noshow", reason: "Missed: Scaling", hook: "we missed you at your scaling appointment — it was your first visit", lastTouch: "—", slot: "Wed · 12:00 PM", language: "English" },
    { id: "h09", name: "Arjun Patel", phone: "+91 97050 74119", segment: "treatment", reason: "Aligners — plan ready", hook: "your aligner plan has been ready for three weeks", lastTouch: "Nov 2026", slot: "Thu · 6:45 PM", language: "Hinglish" },
    { id: "h10", name: "Kavya Sharma", phone: "+91 99890 26340", segment: "overdue", reason: "Kids dental check", hook: "both kids are overdue for their dental check", lastTouch: "Mar 2026", slot: "Sat · 9:00 AM", language: "Telugu" },
    { id: "h11", name: "Imran Sheikh", phone: "+91 99480 51902", segment: "cancelled", reason: "Wisdom tooth consult", hook: "your wisdom tooth consult was cancelled two months ago", lastTouch: "Jul 2026", slot: "Mon · 11:30 AM", language: "Hindi" },
    { id: "h12", name: "Pooja Desai", phone: "+91 97010 88453", segment: "noshow", reason: "Missed: Polish", hook: "we missed you at your polish appointment twice", lastTouch: "Jun 2026", slot: "Fri · 3:15 PM", language: "English" },
    { id: "h13", name: "Kiran Verma", phone: "+91 90000 17264", segment: "treatment", reason: "Bridge — estimate sent", hook: "your bridge estimate is still open — you asked about EMI", lastTouch: "Oct 2026", slot: "Tue · 5:00 PM", language: "Telugu" },
    { id: "h14", name: "Neha Gupta", phone: "+91 98495 40831", segment: "overdue", reason: "Annual exam", hook: "your annual exam is 13 months overdue", lastTouch: "Nov 2025", slot: "Wed · 10:45 AM", language: "English" },
  ],
  voiceSamples: {
    meera: "Hi Alex, this is Meera calling from Smile Studio Dental. You're due for a cleaning — would Tuesday morning work for you?",
    arjun: "Hello Suresh, this is Arjun from Smile Studio. No rush at all — I just wanted to help find a comfortable time for your implant review.",
    zara: "Hey! Zara here from Smile Studio Dental. Aapki scaling appointment miss ho gayi thi — shall I rebook you for Wednesday noon?",
    kabir: "Good evening Vikram, Kabir calling from Smile Studio. Your crown estimate is ready — I can walk you through the EMI options, if that helps.",
  },
  heroChip: "Time for a cleaning — overdue 8 months",
  heroPeer: "Alex",
  heroScript: [
    { from: "agent", text: "Hi Alex, this is Mira calling for Smile Studio Dental. You're due for a cleaning — would Tuesday morning work?" },
    { from: "patient", text: "Tuesday would be great. Thank you for calling!" },
    { from: "agent", text: "Wonderful, I've booked you for Tuesday at 10:00 AM with Dr. Rao. I'll send an SMS confirmation right away." },
  ],
  heroBooking: { title: "Cleaning scheduled", slot: "Tuesday · 10:00 AM" },
  badgeTop: { title: "4.9 patient rating", sub: "“Felt like talking to the front desk”" },
  badgeBottom: { label: "This week · Smile Studio", value: "+47 appointments" },
  kit: {
    yesLine: "Yes, sure — I've been meaning to come in.",
    offer: (p) => `Great! I have ${p.slot} open with your usual doctor. Shall I hold that for you?`,
    confirm: (p) => `Done — you're booked for ${p.slot}. An SMS confirmation is on its way. Anything else I can help with?`,
    smsLine: "Absolutely. I'll text you two open slots and a one-tap booking link right now.",
    declineLine: "Thanks, but I've moved to another city. Please don't call again.",
    declineAck: "Understood — I've updated your record and removed you from follow-ups. Take care!",
    voicemail: (p) => `Hi ${first(p)}, this is Mira from Smile Studio Dental with a friendly reminder about your ${p.reason.toLowerCase()}. I'll send a text with open times, or call us back anytime. Bye for now!`,
  },
  summary: {
    bookNoun: "Appointment",
    sms: "Patient preferred texting. SMS with 2 slots + booking link delivered. Awaiting reply (48h watch).",
    declined: "Patient declined and asked to stop follow-ups. Added to do-not-call list. Record updated in PMS.",
    voicemail: "Call went to voicemail. Friendly message dropped + SMS fallback sent with booking link.",
  },
});

/* --------------------------- 2 · real estate ------------------------ */

const realestate = makeVertical({
  id: "realestate",
  label: "Real Estate",
  business: "Skyline Realty",
  campaign: "Cold lead revival — December",
  unit: "leads",
  listLabel: "Lead list",
  segmentNoun: "Lead segment",
  syncTarget: "CRM",
  bookLabel: "Visit booked",
  bookedToast: "Site visit booked",
  bookedCount: "site visits",
  bookRateLabel: "Visit rate",
  chartTitle: "Site visits over this campaign",
  revenueUnit: 150000,
  valueNoun: "deal",
  roi: {
    list: 1500,
    rate: 24,
    value: 450000,
    listLabel: "Cold leads in your CRM",
    rateLabel: "Expected site-visit rate",
    valueLabel: "Average commission per deal",
    backLabel: "Meetings booked",
    revenueLabel: "Pipeline created",
    note: "Assumes 90-second calls @ ~₹12/call all-in + Growth plan. One closed flat pays for years of Mira.",
  },
  prompt:
    "You are Mira, the sharp but friendly AI assistant for Skyline Realty in Hyderabad. You call leads who enquired about plots and flats, cancelled a site visit, or never showed up. Always introduce yourself as the agency's AI assistant in the first 10 seconds. Offer at most TWO specific visit slots. If the lead hesitates on price, acknowledge, promise the price sheet by SMS, and push for a walk-through instead. Never discuss other leads. On opt-out, confirm politely and end the call.",
  guardrail: ["insurance", "Budget pre-qualify", "Checks loan range before locking a visit"],
  segments: {
    overdue: { label: "Cold leads", tagline: "Enquiry gone quiet · 14+ days out", soft: "bg-sky-100 text-sky-800", bookRate: 0.34 },
    cancelled: { label: "Cancelled viewings", tagline: "Site visit cancelled, never rebooked", soft: "bg-amber-100 text-amber-800", bookRate: 0.4 },
    noshow: { label: "No-shows", tagline: "Missed their site visit", soft: "bg-orange-100 text-orange-800", bookRate: 0.33 },
    treatment: { label: "Quote pending", tagline: "Price shared, decision pending", soft: "bg-violet-100 text-violet-800", bookRate: 0.38 },
  },
  leads: [
    { id: "r01", name: "Rohit Malhotra", phone: "+91 98490 11223", segment: "overdue", reason: "2BHK site visit", hook: "you'd asked about the 2BHK in Whitefield and we never connected", lastTouch: "18 days ago", slot: "Sat · 11:00 AM", language: "English" },
    { id: "r02", name: "Priya Nair", phone: "+91 99660 44521", segment: "cancelled", reason: "Villa tour — Sarjapur", hook: "your villa tour last week was cancelled", lastTouch: "9 days ago", slot: "Thu · 6:30 PM", language: "English" },
    { id: "r03", name: "Arjun Mehta", phone: "+91 97001 88342", segment: "noshow", reason: "3BHK viewing", hook: "we missed you at your 3BHK viewing on Friday", lastTouch: "5 days ago", slot: "Fri · 5:00 PM", language: "Hinglish" },
    { id: "r04", name: "Kavya Reddy", phone: "+91 98484 21097", segment: "treatment", reason: "Price sheet — Whitefield", hook: "your price sheet has been pending for nine days", lastTouch: "9 days ago", slot: "Mon · 7:00 PM", language: "English" },
    { id: "r05", name: "Suresh Iyer", phone: "+91 90005 67120", segment: "overdue", reason: "Plots — enquiry", hook: "you'd asked about our plots and went quiet after two calls", lastTouch: "22 days ago", slot: "Wed · 12:00 PM", language: "Telugu" },
    { id: "r06", name: "Farhan Qureshi", phone: "+91 99850 30448", segment: "cancelled", reason: "Resale flat walkthrough", hook: "your resale flat walkthrough was cancelled a week ago", lastTouch: "7 days ago", slot: "Tue · 4:00 PM", language: "Hindi" },
    { id: "r07", name: "Deepa Menon", phone: "+91 99123 77410", segment: "noshow", reason: "Sample flat visit", hook: "we missed you at your sample flat visit", lastTouch: "12 days ago", slot: "Sat · 1:00 PM", language: "English" },
    { id: "r08", name: "Vikram Shah", phone: "+91 98220 55631", segment: "treatment", reason: "NRI payment plan", hook: "your NRI payment plan is ready to review", lastTouch: "6 days ago", slot: "Sun · 8:00 PM", language: "English" },
    { id: "r09", name: "Ananya Bose", phone: "+91 99030 12864", segment: "overdue", reason: "RERA docs follow-up", hook: "you asked for the RERA docs and we never heard back", lastTouch: "16 days ago", slot: "Thu · 11:30 AM", language: "Hindi" },
    { id: "r10", name: "Karan Singh", phone: "+91 97650 90213", segment: "cancelled", reason: "Home-loan consultation", hook: "your home-loan consultation was cancelled twice", lastTouch: "11 days ago", slot: "Mon · 5:30 PM", language: "Hinglish" },
  ],
  voiceSamples: {
    meera: "Hi Rohan, this is Meera calling from Skyline Realty. You'd asked about our 2BHK — would Saturday morning suit a quick walk-through?",
    arjun: "Hello Mr. Malhotra, Arjun from Skyline. No pressure at all — I only wanted to share the current price sheet and see when you'd like to visit.",
    zara: "Hey! Zara here from Skyline Realty. Aapka Whitefield site visit pending tha — shall I hold Saturday 11 for you?",
    kabir: "Good evening Mr. Shah, Kabir calling from Skyline. Your NRI payment plan is ready — I can walk you through the booking options in five minutes.",
  },
  heroChip: "2BHK enquiry quiet for 18 days · price sheet unopened",
  heroPeer: "Rohit",
  heroScript: [
    { from: "agent", text: "Hi Rohit, Mira calling from Skyline Realty. You'd asked about the 2BHK in Whitefield — shall I hold a walk-through this Saturday?" },
    { from: "patient", text: "Saturday could work. What's the final price?" },
    { from: "agent", text: "I'll text the current price sheet with the construction-linked plan — slot held for Saturday at 11:00 AM. See you then!" },
  ],
  heroBooking: { title: "Site visit held", slot: "Saturday · 11:00 AM" },
  badgeTop: { title: "4.8 seller rating", sub: "“Felt like a senior agent, not a bot”" },
  badgeBottom: { label: "This week · Skyline Realty", value: "+31 site visits" },
  kit: {
    yesLine: "Yes, I'm still interested.",
    offer: (p) => `Great — I have ${p.slot} open for a walk-through. Shall I hold it for you?`,
    confirm: (p) => `Done — you're booked for ${p.slot}. I'll text the address pin and a confirmation right away.`,
    smsLine: "Absolutely — I'll text the floor plans, price sheet and two visit slots right now.",
    declineLine: "We've already bought elsewhere. Please take me off your list.",
    declineAck: "Congratulations! I've removed you from follow-ups. Take care!",
    voicemail: (p) => `Hi ${first(p)}, Mira from Skyline Realty about ${p.reason.toLowerCase()} — I'll text you two visit slots, or call us back anytime. Bye!`,
  },
  summary: {
    bookNoun: "Site visit",
    sms: "Lead preferred texting. Floor plans + price sheet + 2 visit slots delivered. Awaiting reply (48h watch).",
    declined: "Lead bought elsewhere and asked to stop follow-ups. Added to do-not-call list. Record updated in CRM.",
    voicemail: "Call went to voicemail. Friendly message dropped + SMS fallback with visit slots.",
  },
});

/* -------------------------- 3 · small business ---------------------- */

const smallbiz = makeVertical({
  id: "smallbiz",
  label: "Small Business",
  business: "Bloom Studio Salon",
  campaign: "Win-back December",
  unit: "customers",
  listLabel: "Customer list",
  segmentNoun: "Customer segment",
  syncTarget: "calendar",
  bookLabel: "Chair reserved",
  bookedToast: "Booking confirmed",
  bookedCount: "bookings",
  bookRateLabel: "Booking rate",
  chartTitle: "Bookings over this campaign",
  revenueUnit: 2800,
  valueNoun: "ticket",
  roi: {
    list: 900,
    rate: 38,
    value: 2600,
    listLabel: "Lapsed customers in your book",
    rateLabel: "Expected win-back rate",
    valueLabel: "Average ticket value",
    backLabel: "Customers back",
    revenueLabel: "Recovered revenue",
    note: "Assumes 90-second calls @ ~₹12/call all-in + Growth plan. One bridal package alone pays for the quarter.",
  },
  prompt:
    "You are Mira, the warm AI receptionist for Bloom Studio Salon in Hyderabad. You call customers who are due for a service, cancelled, or missed their appointment. Always introduce yourself as the salon's AI assistant in the first 10 seconds. Offer at most TWO specific slots. If the customer hesitates, acknowledge, reassure, and offer an alternative stylist or time. Never discuss other customers. If asked about price, quote the estimate on file and mention package options. On opt-out, confirm politely and end the call.",
  guardrail: ["insurance", "Patch-test & prefs check", "Captures allergies and stylist prefs pre-visit"],
  segments: {
    overdue: { label: "Lapsed regulars", tagline: "No visit in 4+ months", soft: "bg-brand-100 text-brand-800", bookRate: 0.44 },
    cancelled: { label: "Rescheduled", tagline: "Cancelled and never rebooked", soft: "bg-amber-100 text-amber-800", bookRate: 0.42 },
    noshow: { label: "Missed bookings", tagline: "Didn't show for their slot", soft: "bg-orange-100 text-orange-800", bookRate: 0.36 },
    treatment: { label: "Quote pending", tagline: "Estimate shared, no decision yet", soft: "bg-violet-100 text-violet-800", bookRate: 0.4 },
  },
  leads: [
    { id: "s01", name: "Meera Kulkarni", phone: "+91 98480 55102", segment: "overdue", reason: "Balayage due", hook: "you're due for your balayage — it's been eight months", lastTouch: "Apr 2026", slot: "Sat · 10:00 AM", language: "English" },
    { id: "s02", name: "Ravi Teja", phone: "+91 97030 41198", segment: "cancelled", reason: "Keratin consult", hook: "your keratin consult was cancelled last week", lastTouch: "8 days ago", slot: "Wed · 3:00 PM", language: "Telugu" },
    { id: "s03", name: "Ayesha Siddiqui", phone: "+91 99850 77340", segment: "noshow", reason: "Missed: haircut", hook: "we missed you at your haircut on Wednesday", lastTouch: "4 days ago", slot: "Fri · 12:30 PM", language: "Hinglish" },
    { id: "s04", name: "Neha Agarwal", phone: "+91 99009 24416", segment: "treatment", reason: "Bridal package quote", hook: "your bridal package quote is still open — the wedding is in six weeks", lastTouch: "12 days ago", slot: "Thu · 5:00 PM", language: "English" },
    { id: "s05", name: "Sneha Rao", phone: "+91 98495 60218", segment: "overdue", reason: "Spa massage due", hook: "you're due for a massage — eight months since your last visit", lastTouch: "May 2026", slot: "Tue · 6:00 PM", language: "English" },
    { id: "s06", name: "Divya Pillai", phone: "+91 99660 81275", segment: "cancelled", reason: "Mani-pedi slot", hook: "your mani-pedi slot was cancelled twice", lastTouch: "10 days ago", slot: "Mon · 1:00 PM", language: "Hindi" },
    { id: "s07", name: "Imran Ali", phone: "+91 90000 34492", segment: "noshow", reason: "Beard sculpt", hook: "we missed you at your beard sculpt appointment", lastTouch: "6 days ago", slot: "Sat · 12:00 PM", language: "Hinglish" },
    { id: "s08", name: "Kirti Deshmukh", phone: "+91 97650 12093", segment: "treatment", reason: "Hair spa trial", hook: "your hair spa trial is done but the package is undecided", lastTouch: "14 days ago", slot: "Sun · 11:00 AM", language: "Marathi" },
    { id: "s09", name: "Anjali Verma", phone: "+91 99123 55807", segment: "overdue", reason: "Kids haircut", hook: "both kids are overdue for a haircut", lastTouch: "Jun 2026", slot: "Wed · 10:30 AM", language: "Hindi" },
    { id: "s10", name: "Zoya Khan", phone: "+91 99850 46612", segment: "cancelled", reason: "Skin facial", hook: "your facial was cancelled — you had skin concerns to discuss", lastTouch: "15 days ago", slot: "Thu · 4:30 PM", language: "Hinglish" },
  ],
  voiceSamples: {
    meera: "Hello Sneha, Meera from Bloom Studio here. You're due for your hair spa — shall I book you in for Tuesday evening?",
    arjun: "Hi Ayesha, Arjun from Bloom Studio. No rush at all — I just wanted to find you a comfortable slot after Wednesday's miss.",
    zara: "Hey! Zara from Bloom Studio. Aapki appointment miss ho gayi thi — Friday 12:30 or Saturday 4, which one works?",
    kabir: "Good evening Neha, Kabir from Bloom Studio. Your bridal package quote is ready — I can take you through the EMI options quickly.",
  },
  heroChip: "Lapsed 8 months — balayage due",
  heroPeer: "Meera",
  heroScript: [
    { from: "agent", text: "Hi Meera, Mira from Bloom Studio. You're due for your balayage — would Saturday morning work?" },
    { from: "patient", text: "Oh yes, I've been meaning to book!" },
    { from: "agent", text: "Lovely — Saturday 10:00 AM with Priya is yours. I'll text a reminder the day before." },
  ],
  heroBooking: { title: "Chair reserved", slot: "Saturday · 10:00 AM" },
  badgeTop: { title: "4.9 customer rating", sub: "“Thought it was the front desk”" },
  badgeBottom: { label: "This week · Bloom Studio", value: "+47 rebookings" },
  kit: {
    yesLine: "Yes, I've been meaning to rebook!",
    offer: (p) => `Perfect — I have ${p.slot} open with your usual stylist. Shall I hold it for you?`,
    confirm: (p) => `Done — you're booked for ${p.slot}. A confirmation text is on its way. Anything else?`,
    smsLine: "Of course — I'll text today's open slots with a one-tap booking link.",
    declineLine: "Actually I've shifted to another part of the city. Please stop calling.",
    declineAck: "No problem at all — you're off the list. Have a great day!",
    voicemail: (p) => `Hi ${first(p)}, Mira from Bloom Studio with a friendly reminder about your ${p.reason.toLowerCase()}. Text back for open slots, or call us anytime. Bye!`,
  },
  summary: {
    bookNoun: "Booking",
    sms: "Customer preferred texting. Open slots + one-tap booking link delivered. Awaiting reply (48h watch).",
    declined: "Customer asked to stop follow-ups. Added to do-not-call list. Record updated in the booking app.",
    voicemail: "Call went to voicemail. Friendly reminder dropped + SMS fallback with booking link.",
  },
});

/* ---------------------------- 4 · e-commerce ------------------------ */

const ecommerce = makeVertical({
  id: "ecommerce",
  label: "E-commerce",
  business: "CraftKart",
  campaign: "Cart & win-back recovery",
  unit: "customers",
  listLabel: "Recovery list",
  segmentNoun: "Customer segment",
  syncTarget: "store admin",
  bookLabel: "Order recovered",
  bookedToast: "Order recovered",
  bookedCount: "orders",
  bookRateLabel: "Recovery rate",
  chartTitle: "Orders recovered over this campaign",
  revenueUnit: 2400,
  valueNoun: "order",
  roi: {
    list: 4000,
    rate: 22,
    value: 2400,
    listLabel: "Dormant + cart-abandoners",
    rateLabel: "Expected recovery rate",
    valueLabel: "Average order value",
    backLabel: "Orders recovered",
    revenueLabel: "Revenue recovered",
    note: "Assumes 90-second calls @ ~₹12/call all-in + Growth plan. One recovered cart series pays for the month.",
  },
  prompt:
    "You are Mira, the crisp AI assistant for CraftKart, a D2C lifestyle brand. You call customers with abandoned carts, failed deliveries, lapsed orders or pending returns. Always introduce yourself as CraftKart's AI assistant in the first 10 seconds. Offer at most TWO clear next steps (restore cart, redeliver, or reorder). If the customer raises a shipping or price objection, resolve it within one sentence and confirm. Never discuss other customers. On opt-out, confirm politely and end the call.",
  guardrail: ["insurance", "COD & pin-code check", "Confirms serviceability before promising delivery"],
  segments: {
    overdue: { label: "Win-back list", tagline: "No order in 90+ days", soft: "bg-brand-100 text-brand-800", bookRate: 0.28 },
    cancelled: { label: "Abandoned carts", tagline: "Checkout dropped, never finished", soft: "bg-amber-100 text-amber-800", bookRate: 0.36 },
    noshow: { label: "Failed deliveries", tagline: "RTO / undelivered parcels", soft: "bg-orange-100 text-orange-800", bookRate: 0.52 },
    treatment: { label: "Return win-back", tagline: "Returned, not rebought yet", soft: "bg-violet-100 text-violet-800", bookRate: 0.3 },
  },
  leads: [
    { id: "e01", name: "Aanya Sharma", phone: "+91 98490 66124", segment: "overdue", reason: "Win-back · 190 days", hook: "it's been 190 days since your last order and we saved 12% for you", lastTouch: "Jun 2026", slot: "Tue · 6–8 PM", language: "English" },
    { id: "e02", name: "Rohan Gupta", phone: "+91 97001 20983", segment: "cancelled", reason: "Abandoned cart · ₹4,200", hook: "your ₹4,200 cart was abandoned at checkout on Tuesday", lastTouch: "2 days ago", slot: "Wed · 7–9 PM", language: "Hinglish" },
    { id: "e03", name: "Meera Iyer", phone: "+91 99660 41175", segment: "noshow", reason: "Failed delivery · #CK8821", hook: "your parcel failed delivery twice — the address on file looks wrong", lastTouch: "3 days ago", slot: "Thu · 11 AM–1 PM", language: "English" },
    { id: "e04", name: "Farah Khan", phone: "+91 99850 30092", segment: "treatment", reason: "Return exchange", hook: "your jacket exchange is pending and we'd love to make it right", lastTouch: "5 days ago", slot: "Fri · 5–7 PM", language: "Hindi" },
    { id: "e05", name: "Kunal Joshi", phone: "+91 90005 77231", segment: "overdue", reason: "Win-back · 120 days", hook: "you haven't ordered in 120 days — your favourites are back in stock", lastTouch: "Aug 2026", slot: "Mon · 8–10 PM", language: "English" },
    { id: "e06", name: "Tanvi Reddy", phone: "+91 98484 55610", segment: "cancelled", reason: "Abandoned cart · ₹1,890", hook: "your ₹1,890 cart is saved and the price just dropped", lastTouch: "1 day ago", slot: "Tue · 12–2 PM", language: "Telugu" },
    { id: "e07", name: "Suresh Nair", phone: "+91 99123 88457", segment: "noshow", reason: "COD refused · #CK9104", hook: "your COD order was refused at the door — shall we retry it", lastTouch: "4 days ago", slot: "Wed · 4–6 PM", language: "Malayalam" },
    { id: "e08", name: "Rhea Kapoor", phone: "+91 99009 10326", segment: "treatment", reason: "Bulk order quote", hook: "your 50-unit bulk quote is ready to review", lastTouch: "6 days ago", slot: "Thu · 2–4 PM", language: "English" },
    { id: "e09", name: "Aditya Bose", phone: "+91 97650 66204", segment: "overdue", reason: "Referral nudge", hook: "you referred two friends but haven't ordered yourself in a while", lastTouch: "Jul 2026", slot: "Sat · 11 AM–1 PM", language: "Bengali" },
    { id: "e10", name: "Neha Menon", phone: "+91 99660 20548", segment: "cancelled", reason: "Abandoned cart · ₹7,400", hook: "your ₹7,400 cart is waiting and the size you picked is almost gone", lastTouch: "1 day ago", slot: "Sun · 6–8 PM", language: "English" },
  ],
  voiceSamples: {
    meera: "Hi Kunal, Meera from CraftKart. It's been a while — your win-back offer is live today with 12% off. Want me to resend your favourites?",
    arjun: "Hello Mr. Nair, Arjun calling from CraftKart. Your delivery failed twice — I can reroute it to a different address right now.",
    zara: "Hey! Zara from CraftKart. Aapka cart abhi bhi saved hai — shall I re-send the checkout link with the discount applied?",
    kabir: "Good evening Ms. Kapoor, Kabir from CraftKart. Your 50-unit quote is ready — I can walk you through bulk pricing and timelines now.",
  },
  heroChip: "Cart abandoned at checkout — ₹4,200 pending",
  heroPeer: "Rohan",
  heroScript: [
    { from: "agent", text: "Hi Rohan, Mira from CraftKart. Your ₹4,200 cart is still waiting — I can hold it with 10% off until tonight." },
    { from: "patient", text: "I left because shipping pushed the total up." },
    { from: "agent", text: "Fixed — free express shipping is added, so it's ₹3,780 delivered tomorrow. Restoring your cart now." },
  ],
  heroBooking: { title: "Order recovered", slot: "Delivery · tomorrow 6–8 PM" },
  badgeTop: { title: "4.7 brand rating", sub: "“Best follow-up I've had from a store”" },
  badgeBottom: { label: "This week · CraftKart", value: "+126 orders" },
  kit: {
    yesLine: "Okay, that sounds fair.",
    offer: (p) => `I can reserve it for the ${p.slot} window — shall I go ahead?`,
    confirm: (p) => `Done — reserved for ${p.slot}. Confirmation and tracking are on their way by SMS.`,
    smsLine: "Sure — I'll resend your cart link with the discount applied right now.",
    declineLine: "Not interested — and please stop messaging me.",
    declineAck: "Understood — you're unsubscribed from all outreach. Take care!",
    voicemail: (p) => `Hi ${first(p)}, Mira from CraftKart about ${p.reason.toLowerCase()} — I've texted a direct link with the offer. Reply STOP anytime. Bye!`,
  },
  summary: {
    bookNoun: "Order",
    sms: "Customer preferred texting. Cart link + discount code delivered. Awaiting reply (48h watch).",
    declined: "Customer opted out. Suppressed from all outreach. Record updated in store admin.",
    voicemail: "Call went to voicemail. Message dropped + SMS fallback with a one-tap checkout link.",
  },
});

export const verticals: Record<VerticalId, Vertical> = {
  healthcare,
  realestate,
  smallbiz,
  ecommerce,
};

export const verticalOrder: VerticalId[] = ["healthcare", "realestate", "smallbiz", "ecommerce"];

/* ------------------------------ scenarios ---------------------------- */

export interface Scenario {
  id: string;
  label: string;
  context: string;
  outcome: string;
  outcomeTone: string;
  duration: string;
  /** what the other party is called in the transcript bubbles */
  peer: string;
  lines: ScriptLine[];
}

export const scenarios: Scenario[] = [
  {
    id: "recall",
    label: "Patient recall",
    context: "Patient is 8 months overdue · last visit Apr 2026",
    outcome: "Booked · Tue 10:00 AM",
    outcomeTone: "bg-brand-600 text-white",
    duration: "1:12",
    peer: "Patient",
    lines: [
      { from: "agent", text: "Hi Alex, this is Mira calling from Smile Studio Dental. You're due for a cleaning — do you have a quick minute?" },
      { from: "patient", text: "Oh hi, yes. I know I'm late for it…" },
      { from: "agent", text: "No trouble at all — that's exactly why I'm calling. I have Tuesday at 10:00 AM or Wednesday at 9:30. Which suits you?" },
      { from: "patient", text: "Tuesday works. Is it with Dr. Rao?" },
      { from: "agent", text: "Yes, Dr. Rao, Tuesday 10:00 AM — booked. I'll text you the confirmation and a reminder the day before." },
    ],
  },
  {
    id: "realestate",
    label: "Cold lead revival",
    context: "2BHK enquiry 18 days old · price sheet unopened · never visited",
    outcome: "Site visit · Sat 11:00 AM",
    outcomeTone: "bg-sky-600 text-white",
    duration: "1:26",
    peer: "Lead",
    lines: [
      { from: "agent", text: "Hi Rohit, Mira from Skyline Realty. You'd asked about our 2BHK in Whitefield — did you get a chance to look at the floor plans I sent?" },
      { from: "patient", text: "I did, but honestly the price is my main hesitation." },
      { from: "agent", text: "Totally fair — prices move fast in that corridor. I can hold a walk-through this Saturday at 11 and text the current price sheet with the construction-linked plan. Would that help?" },
      { from: "patient", text: "Saturday works. Send me the details first?" },
      { from: "agent", text: "Done — slot held for Saturday, 11:00 AM. Floor plans, price sheet and the location pin are on their way by SMS." },
    ],
  },
  {
    id: "salon",
    label: "Missed booking rescue",
    context: "No-show on Dec 3 · first visit ever · intro offer still valid",
    outcome: "Rebooked · Fri 12:30 PM",
    outcomeTone: "bg-gold-400 text-ink",
    duration: "1:04",
    peer: "Customer",
    lines: [
      { from: "agent", text: "Hello Ayesha, Mira from Bloom Studio. We missed you for your haircut on Wednesday — everything okay?" },
      { from: "patient", text: "I'm so sorry, work ran late and I couldn't make it. Is there a charge?" },
      { from: "agent", text: "No charge — these things happen, and your intro offer is still valid. I have Friday 12:30 or Saturday 4 PM open with Priya." },
      { from: "patient", text: "Friday 12:30, please." },
      { from: "agent", text: "Booked for Friday, 12:30 with Priya. I'll text a reminder Thursday with the studio location pin." },
    ],
  },
  {
    id: "cart",
    label: "Cart recovery",
    context: "Cart ₹4,200 · abandoned at payment · second nudge due",
    outcome: "Order recovered · 10% applied",
    outcomeTone: "bg-coral-500 text-white",
    duration: "0:58",
    peer: "Customer",
    lines: [
      { from: "agent", text: "Hi Rohan, Mira from CraftKart — your ₹4,200 cart is still waiting, and I can hold it with 10% off until tonight." },
      { from: "patient", text: "I dropped out because shipping pushed the total over budget." },
      { from: "agent", text: "Sorted — I've added free express shipping on top of the 10% off, so you'd pay ₹3,780 and it lands tomorrow. Shall I restore the cart?" },
      { from: "patient", text: "That works. Go ahead." },
      { from: "agent", text: "Done — cart restored with both discounts, checkout link is in your inbox. Delivery window: tomorrow, 6 to 8 PM." },
    ],
  },
];

/* -------------------------------- FAQ -------------------------------- */

export const faqs = [
  {
    q: "Is this an inbound receptionist, outbound calling, or both?",
    a: "Both. Mira answers inbound calls 24/7 (booking, rescheduling, FAQs), and the outbound engine proactively calls stale leads, no-shows and dormant customers to bring them back. Most teams start outbound because the ROI is immediate and measurable.",
  },
  {
    q: "Do people know they're talking to an AI?",
    a: "Yes — and that's deliberate. Mira introduces herself as your team's AI assistant within the first 10 seconds. Disclosure builds trust, keeps you compliant with TRAI, TCPA and DPDP/GDPR rules, and does not reduce booking rates.",
  },
  {
    q: "How does it connect to my stack?",
    a: "Mira plugs into Salesforce, HubSpot, Zoho, Google Sheets, Cal.com, Google Calendar, Shopify, Practo and any tool with an API — via 1-click connectors, Zapier/Make/n8n, webhooks or CSV upload. Outcomes and call notes flow straight back — no double entry.",
  },
  {
    q: "What about consent, DNC lists and spam rules?",
    a: "Every list is scrubbed against DNC/NDNC registries, calling windows are enforced (9 AM–9 PM local), TRAI DLT templates are supported via MSG91, TCPA rules are respected in the US, and anyone who opts out is suppressed instantly.",
  },
  {
    q: "Which languages does it speak?",
    a: "English, Hindi, Hinglish, Telugu, Tamil, Kannada, Marathi, Gujarati, Bengali, Malayalam, Spanish, Arabic and more — 30+ in total. It detects the caller's language naturally and code-switches mid-call like a real local team.",
  },
  {
    q: "What does it cost per call, roughly?",
    a: "A typical 90-second call costs about ₹6–12 ($0.07–0.12) in telephony + AI inference. With one recovered lead worth ₹1,500–15,000, most teams break even in the first week of running a campaign.",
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
    tagline: "One team, one campaign",
    inr: "₹4,999",
    usd: "$59",
    per: "/month",
    cta: "Start free trial",
    features: ["1 brand · 1 AI voice", "500 outbound minutes/mo", "Reactivation + rescue plays", "SMS fallback included", "Basic reports", "Email support"],
  },
  {
    id: "growth",
    name: "Growth",
    tagline: "For teams that book daily",
    inr: "₹12,999",
    usd: "$149",
    per: "/month",
    cta: "Book a demo",
    featured: true,
    features: [
      "3 locations · 4 AI voices",
      "2,000 outbound minutes/mo",
      "All plays: reactivation, rescue, win-back",
      "CRM / calendar 2-way sync",
      "30+ languages incl. Indian languages",
      "ROI dashboard + call recordings",
      "Priority WhatsApp support",
    ],
  },
  {
    id: "scale",
    name: "Scale",
    tagline: "Enterprises & multi-brand groups",
    inr: "Custom",
    usd: "Custom",
    per: "",
    cta: "Talk to us",
    features: ["Unlimited locations", "Custom minutes + concurrency", "SSO, audit logs, BAA / DPA", "On-prem / VPC deployment", "Dedicated success manager", "99.9% uptime SLA"],
  },
];

/* --------------------------- hosting / build ------------------------- */

export const stack = [
  { layer: "Telephony", options: "Twilio · Plivo · Exotel · Vonage", note: "DID numbers, recording, DLT headers", cost: "₹0.60–1.50/min" },
  { layer: "Speech-to-text", options: "Deepgram · AssemblyAI · Whisper", note: "Streaming STT, <300ms latency", cost: "~₹1.20/hr audio" },
  { layer: "Brain (LLM)", options: "GPT-4o-mini · Claude Haiku · Llama 3", note: "Dialogue, tools, summaries", cost: "₹2–5 / call" },
  { layer: "Text-to-speech", options: "ElevenLabs · Cartesia · Sarvam", note: "Natural + Indian voices", cost: "₹1–3 / call" },
  { layer: "Orchestration", options: "LiveKit · Pipecat · custom WS server", note: "Turn-taking, barge-in, tools", cost: "Open source" },
  { layer: "Backend + DB", options: "Node/Python · Postgres · Redis", note: "Campaigns, lists, webhooks", cost: "₹800–4k / mo" },
  { layer: "Hosting", options: "Hetzner VPS · AWS · Render · GCP", note: "See paths below", cost: "₹800–25k / mo" },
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
      "Use a voice-AI platform (Vapi, Bland, Retell) — paste your playbook prompt, connect the number, done.",
      "Upload your call list as CSV; set call windows, retries and SMS fallback in their dashboard.",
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
      "Add CRM / calendar sync, call summaries, and audit logs. Docker-compose everything for one-command deploys.",
    ],
    pros: ["~60% cheaper per call", "Full data control", "Easy to white-label"],
    cons: ["You own uptime", "Prompt + turn-tuning needed"],
  },
  {
    id: "enterprise",
    label: "Enterprise · regulated industries",
    time: "6–10 weeks",
    cost: "≈ ₹60,000+/mo",
    level: "Chains, groups & banks",
    steps: [
      "Deploy into your own AWS/GCP VPC (Mumbai + failover): EKS/ECS, RDS Postgres, ElastiCache, S3 + KMS encryption.",
      "Sign BAAs/DPAs with every sub-processor; keep regulated data in-region; field-level encrypt recordings + transcripts.",
      "Put telephony behind a media gateway with consent capture, DNC + TRAI-DLT checks on every dial.",
      "Add SSO (SAML/OIDC), RBAC, immutable audit logs, and quarterly pen-tests for compliance sign-off.",
      "Run blue/green deploys with dialer canaries; 99.9% SLA with PagerDuty + on-call rotation.",
    ],
    pros: ["Audit-ready", "DPDP + HIPAA + GDPR posture", "Multi-tenant scale"],
    cons: ["Real DevOps needed", "Compliance overhead"],
  },
];

export const webhookCode = `// campaign worker — Node.js + Plivo/Twilio + Deepgram + LLM
// POST /webhooks/call-status  <- telephony provider
// WS   /media/stream          <- live audio frames

import { nextLeadToCall, markOutcome } from "./campaigns.js";
import { listenAndReply } from "./voice-pipeline.js"; // STT -> LLM -> TTS

server.ws("/media/stream", (ws) => {
  const call = nextLeadToCall(ws.params.campaignId);
  ws.send(say(\`Hi \${call.firstName}, this is Mira from \${call.business}…\`));

  ws.on("audio", (frame) => listenAndReply(frame, {
    context: call,                        // reason, slots, language
    tools: [holdSlot, bookSlot, sendSMS], // function-calling
    onBooking: (slot) => markOutcome(call.id, "booked", slot),
    onOptOut: () => suppressForever(call.leadId),
  }));
});`;
