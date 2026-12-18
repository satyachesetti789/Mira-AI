import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { config, hasMasterKey } from "./config.js";
import { maskSecret, randomToken } from "./crypto.js";
import { compileSystemPrompt } from "./templates.js";

fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });

export const db = new Database(config.dbPath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

export function uid(prefix = "id") {
  return `${prefix}_${crypto.randomBytes(8).toString("hex")}`;
}

export function slugify(text) {
  return String(text || "clinic")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "clinic";
}

export function normalizePhone(raw, defaultCountry = "+91") {
  const s = String(raw || "").trim();
  if (!s) return "";
  const hasPlus = s.startsWith("+");
  const digits = s.replace(/\D/g, "");
  if (!digits) return "";
  if (hasPlus) return `+${digits}`;
  if (digits.length === 10) return `${defaultCountry}${digits}`;
  if (digits.length >= 11) return `+${digits}`;
  return `+${digits}`;
}

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS clients (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      industry TEXT NOT NULL DEFAULT 'dental',
      city TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      website TEXT NOT NULL DEFAULT '',
      contact_name TEXT NOT NULL DEFAULT '',
      contact_email TEXT NOT NULL DEFAULT '',
      contact_phone TEXT NOT NULL DEFAULT '',
      timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
      currency TEXT NOT NULL DEFAULT 'INR',
      avg_visit_value INTEGER NOT NULL DEFAULT 3000,
      hours TEXT NOT NULL DEFAULT 'Mon–Sat, 9:30 AM – 7:00 PM',
      calling_window_start TEXT NOT NULL DEFAULT '09:00',
      calling_window_end TEXT NOT NULL DEFAULT '20:00',
      doctors_json TEXT NOT NULL DEFAULT '[]',
      services_json TEXT NOT NULL DEFAULT '[]',
      languages_json TEXT NOT NULL DEFAULT '["English"]',

      status TEXT NOT NULL DEFAULT 'active',          -- active | paused | onboarding
      mode TEXT NOT NULL DEFAULT 'sandbox',           -- sandbox | live
      agent_name TEXT NOT NULL DEFAULT 'Mira',
      voice_id TEXT NOT NULL DEFAULT 'meera',
      provider_voice_id TEXT NOT NULL DEFAULT '',
      system_prompt TEXT NOT NULL DEFAULT '',
      greeting_inbound TEXT NOT NULL DEFAULT '',
      warmth INTEGER NOT NULL DEFAULT 80,
      pace INTEGER NOT NULL DEFAULT 55,
      persistence INTEGER NOT NULL DEFAULT 65,
      guardrails_json TEXT NOT NULL DEFAULT '{}',

      -- Voice / Telephony provider config
      voice_provider TEXT NOT NULL DEFAULT 'mock',    -- mock | vapi | retell | bolna | twilio
      use_master_key INTEGER NOT NULL DEFAULT 1,
      provider_api_key_enc TEXT NOT NULL DEFAULT '',
      provider_secret_enc TEXT NOT NULL DEFAULT '',
      phone_number TEXT NOT NULL DEFAULT '',
      phone_number_id TEXT NOT NULL DEFAULT '',
      assistant_id TEXT NOT NULL DEFAULT '',
      transfer_number TEXT NOT NULL DEFAULT '',

      -- Calendar & SMS & 2-way PMS writeback
      calendar_provider TEXT NOT NULL DEFAULT 'internal', -- internal | calcom | webhook
      calendar_api_key_enc TEXT NOT NULL DEFAULT '',
      calendar_event_type_id TEXT NOT NULL DEFAULT '',
      booking_link TEXT NOT NULL DEFAULT '',
      pms_webhook_url TEXT NOT NULL DEFAULT '',
      sms_provider TEXT NOT NULL DEFAULT 'none',          -- none | twilio | webhook
      sms_webhook_url TEXT NOT NULL DEFAULT '',

      -- Widget styling
      widget_enabled INTEGER NOT NULL DEFAULT 1,
      widget_color TEXT NOT NULL DEFAULT '#0f7154',
      widget_position TEXT NOT NULL DEFAULT 'bottom-right',
      widget_title TEXT NOT NULL DEFAULT 'Talk to our AI Receptionist',
      widget_subtitle TEXT NOT NULL DEFAULT 'Get an instant callback in 15 seconds to book or reschedule.',

      -- Auth & security per tenant
      api_key TEXT UNIQUE NOT NULL,
      portal_token TEXT UNIQUE NOT NULL,
      webhook_secret TEXT NOT NULL,

      -- Plan & billing metadata
      plan TEXT NOT NULL DEFAULT 'growth',
      monthly_fee INTEGER NOT NULL DEFAULT 12999,
      minute_limit INTEGER NOT NULL DEFAULT 2000,

      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS patients (
      id TEXT PRIMARY KEY,
      client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      segment TEXT NOT NULL DEFAULT 'overdue',        -- overdue | cancelled | noshow | treatment | inbound_lead
      reason TEXT NOT NULL DEFAULT 'Check-up due',
      detail TEXT NOT NULL DEFAULT '',
      last_visit TEXT NOT NULL DEFAULT '—',
      preferred_slot TEXT NOT NULL DEFAULT '',
      language TEXT NOT NULL DEFAULT 'English',
      source TEXT NOT NULL DEFAULT 'manual',          -- manual | csv | webhook | widget | inbound | google_sheets
      status TEXT NOT NULL DEFAULT 'pending',         -- pending | queued | called | booked | callback | dnc | completed
      attempts INTEGER NOT NULL DEFAULT 0,
      external_id TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_patients_client ON patients(client_id);
    CREATE INDEX IF NOT EXISTS idx_patients_phone ON patients(client_id, phone);

    CREATE TABLE IF NOT EXISTS dnc_numbers (
      id TEXT PRIMARY KEY,
      client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      phone TEXT NOT NULL,
      reason TEXT NOT NULL DEFAULT 'Opted out',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(client_id, phone)
    );

    CREATE TABLE IF NOT EXISTS campaigns (
      id TEXT PRIMARY KEY,
      client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      segment TEXT NOT NULL DEFAULT 'all',
      status TEXT NOT NULL DEFAULT 'draft',           -- draft | running | paused | completed | cancelled
      concurrency INTEGER NOT NULL DEFAULT 3,
      max_attempts INTEGER NOT NULL DEFAULT 3,
      sms_fallback INTEGER NOT NULL DEFAULT 1,
      ignore_window INTEGER NOT NULL DEFAULT 0,
      total_count INTEGER NOT NULL DEFAULT 0,
      completed_count INTEGER NOT NULL DEFAULT 0,
      booked_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      started_at TEXT,
      completed_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_campaigns_client ON campaigns(client_id);

    CREATE TABLE IF NOT EXISTS calls (
      id TEXT PRIMARY KEY,
      client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      campaign_id TEXT REFERENCES campaigns(id) ON DELETE SET NULL,
      patient_id TEXT REFERENCES patients(id) ON DELETE SET NULL,
      direction TEXT NOT NULL DEFAULT 'outbound',     -- outbound | inbound
      provider TEXT NOT NULL DEFAULT 'mock',
      provider_call_id TEXT NOT NULL DEFAULT '',
      mode TEXT NOT NULL DEFAULT 'sandbox',           -- sandbox | live
      patient_name TEXT NOT NULL DEFAULT 'Caller',
      from_number TEXT NOT NULL DEFAULT '',
      to_number TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'queued',          -- queued | ringing | connected | wrapping | done | failed
      outcome TEXT NOT NULL DEFAULT '',               -- booked | callback | sms | declined | voicemail | no-answer | failed | answered
      duration_sec INTEGER NOT NULL DEFAULT 0,
      cost_estimate REAL NOT NULL DEFAULT 0,
      transcript_json TEXT NOT NULL DEFAULT '[]',
      summary TEXT NOT NULL DEFAULT '',
      recording_url TEXT NOT NULL DEFAULT '',
      booked_slot TEXT NOT NULL DEFAULT '',
      error_message TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      started_at TEXT,
      ended_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_calls_client ON calls(client_id);
    CREATE INDEX IF NOT EXISTS idx_calls_provider_id ON calls(provider_call_id);
    CREATE INDEX IF NOT EXISTS idx_calls_campaign ON calls(campaign_id);

    CREATE TABLE IF NOT EXISTS appointments (
      id TEXT PRIMARY KEY,
      client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      patient_id TEXT REFERENCES patients(id) ON DELETE SET NULL,
      call_id TEXT REFERENCES calls(id) ON DELETE SET NULL,
      patient_name TEXT NOT NULL,
      patient_phone TEXT NOT NULL,
      doctor TEXT NOT NULL DEFAULT '',
      reason TEXT NOT NULL DEFAULT '',
      slot_label TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'confirmed',       -- confirmed | completed | cancelled | rescheduled
      source TEXT NOT NULL DEFAULT 'ai_outbound',     -- ai_outbound | ai_inbound | manual
      external_sync_status TEXT NOT NULL DEFAULT 'internal', -- internal | synced | failed
      external_booking_id TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_appointments_client ON appointments(client_id);

    CREATE TABLE IF NOT EXISTS webhook_deliveries (
      id TEXT PRIMARY KEY,
      client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      event TEXT NOT NULL,
      target_url TEXT NOT NULL,
      status_code INTEGER NOT NULL DEFAULT 0,
      ok INTEGER NOT NULL DEFAULT 0,
      response_preview TEXT NOT NULL DEFAULT '',
      payload_preview TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_webhooks_client ON webhook_deliveries(client_id);

    CREATE TABLE IF NOT EXISTS demo_requests (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      clinic TEXT NOT NULL,
      phone TEXT NOT NULL,
      size TEXT NOT NULL DEFAULT '1 location',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

function safeParse(str, fallback) {
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

export function hydrateClient(row) {
  if (!row) return null;
  return {
    ...row,
    doctors: safeParse(row.doctors_json, []),
    services: safeParse(row.services_json, []),
    languages: safeParse(row.languages_json, ["English"]),
    guardrails: {
      voicemail: true,
      handoff: true,
      summary: true,
      multilingual: true,
      recording: true,
      insurance: false,
      ...safeParse(row.guardrails_json, {}),
    },
    use_master_key: Boolean(row.use_master_key),
    widget_enabled: Boolean(row.widget_enabled),
  };
}

export function sanitizeClient(row, { isAdmin = false } = {}) {
  const c = hydrateClient(row);
  if (!c) return null;
  const out = { ...c };
  out.has_provider_api_key = Boolean(c.provider_api_key_enc);
  out.provider_api_key_masked = maskSecret(c.provider_api_key_enc);
  out.has_provider_secret = Boolean(c.provider_secret_enc);
  out.has_calendar_api_key = Boolean(c.calendar_api_key_enc);
  out.master_key_available = hasMasterKey(c.voice_provider);
  delete out.provider_api_key_enc;
  delete out.provider_secret_enc;
  delete out.calendar_api_key_enc;
  delete out.doctors_json;
  delete out.services_json;
  delete out.languages_json;
  delete out.guardrails_json;
  if (!isAdmin) {
    delete out.api_key;
    delete out.portal_token;
    delete out.webhook_secret;
  }
  return out;
}

export function hydrateCall(row) {
  if (!row) return null;
  return {
    ...row,
    transcript: safeParse(row.transcript_json, []),
  };
}

export function getClientByIdOrSlug(idOrSlug) {
  const row = db
    .prepare("SELECT * FROM clients WHERE id = ? OR slug = ? LIMIT 1")
    .get(idOrSlug, idOrSlug);
  return hydrateClient(row);
}

export function getClientByPhone(phone) {
  const norm = normalizePhone(phone);
  if (!norm) return null;
  const rows = db.prepare("SELECT * FROM clients WHERE phone_number != ''").all();
  const digits = norm.replace(/\D/g, "");
  for (const r of rows) {
    const rd = String(r.phone_number || "").replace(/\D/g, "");
    if (!rd) continue;
    if (rd === digits || (digits.length >= 10 && rd.endsWith(digits.slice(-10)))) {
      return hydrateClient(r);
    }
  }
  return null;
}

export function getUniqueSlug(baseName) {
  const base = slugify(baseName);
  let candidate = base;
  let i = 2;
  while (db.prepare("SELECT 1 FROM clients WHERE slug = ?").get(candidate)) {
    candidate = `${base}-${i++}`;
  }
  return candidate;
}

export function computeReadiness(rawClient) {
  const client = Array.isArray(rawClient.doctors) ? rawClient : hydrateClient(rawClient);
  const checks = [
    {
      id: "profile",
      label: "Clinic profile & AI prompt configured",
      done: Boolean(client.name && client.system_prompt && client.doctors?.length > 0),
      hint: "Set doctors, services, hours, and system prompt in Agent Brain.",
    },
    {
      id: "provider",
      label: "Live voice AI (Bolna / Vapi) linked",
      done:
        client.voice_provider !== "mock" &&
        ((client.use_master_key && hasMasterKey(client.voice_provider)) || Boolean(client.provider_api_key_enc)) &&
        (client.voice_provider === "bolna" ? Boolean(client.assistant_id) : Boolean(client.phone_number)),
      hint:
        client.voice_provider === "bolna"
          ? "Add BOLNA_API_KEY in .env and click '1-Click Sync Agent to Bolna' (or paste Agent ID)."
          : "Pick Bolna AI (recommended for India) in Plug-In Hub and attach your Agent ID.",
    },
    {
      id: "patients",
      label: "Patient recall list or plug-in connected",
      done:
        db.prepare("SELECT COUNT(*) as c FROM patients WHERE client_id = ?").get(client.id).c > 0 ||
        Boolean(client.pms_webhook_url),
      hint: "Upload a CSV, install the Google Sheet script, or push via webhook.",
    },
    {
      id: "calendar",
      label: "Booking calendar or PMS writeback linked",
      done: client.calendar_provider !== "internal" || Boolean(client.pms_webhook_url) || Boolean(client.booking_link),
      hint: "Connect Cal.com, paste a booking link, or add a Zapier/Make/n8n writeback URL.",
    },
    {
      id: "test_call",
      label: "At least one test call completed",
      done: db.prepare("SELECT COUNT(*) as c FROM calls WHERE client_id = ? AND status = 'done'").get(client.id).c > 0,
      hint: "Click 'Make Test Call' at the top right to verify script and outcome.",
    },
  ];
  const score = Math.round((checks.filter((c) => c.done).length / checks.length) * 100);
  return { score, checks };
}

export function seedIfEmpty() {
  const existing = db.prepare("SELECT COUNT(*) as c FROM clients").get().c;
  if (existing > 0) return;

  const seedClients = [
    {
      id: "cli_smilestudio",
      slug: "smile-studio",
      name: "Smile Studio Dental",
      industry: "dental",
      city: "Hyderabad",
      address: "Road No. 36, Jubilee Hills, Hyderabad 500033",
      website: "https://smilestudiodental.example",
      contact_name: "Dr. Aditya Rao",
      contact_email: "dr.rao@smilestudio.example",
      contact_phone: "+919848011223",
      timezone: "Asia/Kolkata",
      currency: "INR",
      avg_visit_value: 3200,
      hours: "Mon–Sat, 9:30 AM – 8:00 PM",
      doctors: ["Dr. Aditya Rao", "Dr. Meenakshi Nair"],
      services: [
        { name: "Routine cleaning & scaling", price: 1800, duration: 30 },
        { name: "Composite filling", price: 2600, duration: 40 },
        { name: "Root canal consult", price: 1200, duration: 30 },
        { name: "Zirconia crown (EMI available)", price: 14500, duration: 60 },
        { name: "Clear aligners scan", price: 0, duration: 30 },
      ],
      languages: ["English", "Hindi", "Telugu", "Hinglish"],
      agent_name: "Mira",
      voice_id: "meera",
      phone_number: "+914041239800",
      transfer_number: "+919848011223",
      booking_link: "https://cal.com/smile-studio-demo",
      widget_color: "#0f7154",
      plan: "growth",
      monthly_fee: 12999,
      minute_limit: 2000,
      api_key: "mira_live_smilestudio_demo_9f2a4c8e1b",
      portal_token: "ptk_smilestudio_7a3c9e1d5f2b",
    },
    {
      id: "cli_auraderm",
      slug: "aura-derm",
      name: "Aura Skin & Derm",
      industry: "dermatology",
      city: "Bengaluru",
      address: "100 Feet Road, Indiranagar, Bengaluru 560038",
      website: "https://auraderm.example",
      contact_name: "Dr. Kavitha Menon",
      contact_email: "care@auraderm.example",
      contact_phone: "+919900144556",
      timezone: "Asia/Kolkata",
      currency: "INR",
      avg_visit_value: 4800,
      hours: "Tue–Sun, 10:30 AM – 7:30 PM",
      doctors: ["Dr. Kavitha Menon", "Dr. Rohan Shetty"],
      services: [
        { name: "Dermatology consult", price: 1200, duration: 20 },
        { name: "Laser toning follow-up", price: 4500, duration: 40 },
        { name: "HydraFacial Signature", price: 5500, duration: 50 },
        { name: "Acne peel review", price: 3200, duration: 30 },
      ],
      languages: ["English", "Hindi", "Hinglish"],
      agent_name: "Zara",
      voice_id: "zara",
      phone_number: "+918049007721",
      transfer_number: "+919900144556",
      booking_link: "https://cal.com/aura-derm-demo",
      widget_color: "#8b4b62",
      plan: "growth",
      monthly_fee: 14999,
      minute_limit: 2000,
      api_key: "mira_live_auraderm_demo_4d8b2f6a0c",
      portal_token: "ptk_auraderm_3e8a1c6f9b4d",
    },
    {
      id: "cli_pranadental",
      slug: "prana-dental-mumbai",
      name: "Prana Dental & Implants",
      industry: "dental",
      city: "Mumbai",
      address: "16th Road, Bandra West, Mumbai 400050",
      website: "https://pranadental.example.in",
      contact_name: "Dr. Siddharth Deshmukh",
      contact_email: "desk@pranadental.example.in",
      contact_phone: "+919820133445",
      timezone: "Asia/Kolkata",
      currency: "INR",
      avg_visit_value: 4200,
      hours: "Mon–Sat, 10:00 AM – 8:00 PM",
      doctors: ["Dr. Siddharth Deshmukh", "Dr. Nisha Kulkarni"],
      services: [
        { name: "Routine hygiene & scaling", price: 2200, duration: 35 },
        { name: "Implant consultation", price: 1500, duration: 30 },
        { name: "Clear aligners scan", price: 0, duration: 30 },
        { name: "Zirconia crown (0% EMI)", price: 16500, duration: 60 },
      ],
      languages: ["English", "Hindi", "Marathi", "Hinglish"],
      agent_name: "Kabir",
      voice_id: "kabir",
      phone_number: "+912248905512",
      transfer_number: "+919820133445",
      booking_link: "https://cal.com/prana-dental-demo",
      widget_color: "#1e4e68",
      plan: "scale",
      monthly_fee: 19999,
      minute_limit: 3500,
      api_key: "mira_live_pranadental_demo_1c7e5a9d3f",
      portal_token: "ptk_pranadental_9b2d4f8a1e6c",
    },
  ];

  const insertClient = db.prepare(`
    INSERT INTO clients (
      id, slug, name, industry, city, address, website, contact_name, contact_email, contact_phone,
      timezone, currency, avg_visit_value, hours, doctors_json, services_json, languages_json,
      status, mode, agent_name, voice_id, system_prompt, greeting_inbound,
      voice_provider, phone_number, transfer_number, booking_link, widget_color,
      api_key, portal_token, webhook_secret, plan, monthly_fee, minute_limit
    ) VALUES (
      @id, @slug, @name, @industry, @city, @address, @website, @contact_name, @contact_email, @contact_phone,
      @timezone, @currency, @avg_visit_value, @hours, @doctors_json, @services_json, @languages_json,
      @status, @mode, @agent_name, @voice_id, @system_prompt, @greeting_inbound,
      @voice_provider, @phone_number, @transfer_number, @booking_link, @widget_color,
      @api_key, @portal_token, @webhook_secret, @plan, @monthly_fee, @minute_limit
    )
  `);

  for (const c of seedClients) {
    const prompt = compileSystemPrompt(c);
    insertClient.run({
      ...c,
      doctors_json: JSON.stringify(c.doctors),
      services_json: JSON.stringify(c.services),
      languages_json: JSON.stringify(c.languages),
      status: "active",
      mode: "sandbox",
      system_prompt: prompt,
      greeting_inbound: `Thank you for calling ${c.name}. This is ${c.agent_name}, our AI receptionist. How can I help you today?`,
      voice_provider: "mock",
      webhook_secret: randomToken("whsec", 16),
    });
  }

  const insertPatient = db.prepare(`
    INSERT INTO patients (id, client_id, name, phone, segment, reason, detail, last_visit, preferred_slot, language, source, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const smilePatients = [
    ["pat_s01", "Alex Reddy", "+919848021436", "overdue", "Cleaning due", "Overdue by 8 months · 6-month cycle", "Apr 2026", "Tue · 10:00 AM", "English", "csv", "booked"],
    ["pat_s02", "Sneha Kulkarni", "+919949188210", "overdue", "Cleaning due", "Overdue by 11 months · prefers mornings", "Jan 2026", "Wed · 9:30 AM", "English", "csv", "pending"],
    ["pat_s03", "Ravi Teja", "+919703045521", "cancelled", "Root canal consult", "Cancelled 3 weeks ago · tooth #36", "Oct 2026", "Thu · 5:30 PM", "Telugu", "csv", "pending"],
    ["pat_s04", "Farah Khan", "+919985017329", "noshow", "Missed: Filling", "No-show on Dec 2 · composite filling", "Nov 2026", "Fri · 11:15 AM", "Hinglish", "csv", "booked"],
    ["pat_s05", "Vikram Rao", "+919000564087", "treatment", "Crown — estimate sent", "Estimate ₹14,500 · pending 6 weeks", "Sep 2026", "Mon · 4:00 PM", "English", "google_sheets", "booked"],
    ["pat_s06", "Ananya Iyer", "+919849033218", "overdue", "Check-up due", "Overdue by 7 months · braces review done", "May 2026", "Tue · 6:00 PM", "English", "csv", "pending"],
    ["pat_s07", "Suresh Menon", "+919848190554", "cancelled", "Implant review", "Cancelled twice · anxious patient", "Aug 2026", "Sat · 10:30 AM", "Hindi", "csv", "callback"],
    ["pat_s08", "Divya Nair", "+919963012876", "noshow", "Missed: Scaling", "No-show on Nov 28 · first visit", "—", "Wed · 12:00 PM", "English", "webhook", "pending"],
    ["pat_s09", "Arjun Patel", "+919705074119", "treatment", "Aligners — plan ready", "Scan done · plan waiting 3 weeks", "Nov 2026", "Thu · 6:45 PM", "Hinglish", "webhook", "pending"],
    ["pat_s10", "Kavya Sharma", "+919989026340", "overdue", "Kids dental check", "2 children overdue · prefers Saturdays", "Mar 2026", "Sat · 9:00 AM", "Telugu", "google_sheets", "pending"],
    ["pat_s11", "Imran Sheikh", "+919948051902", "cancelled", "Wisdom tooth consult", "Cancelled 2 months ago · mild pain", "Jul 2026", "Mon · 11:30 AM", "Hindi", "csv", "pending"],
    ["pat_s12", "Pooja Desai", "+919701088453", "noshow", "Missed: Polish", "No-show twice · wedding next month", "Jun 2026", "Fri · 3:15 PM", "English", "widget", "booked"],
  ];
  for (const p of smilePatients) insertPatient.run(p[0], "cli_smilestudio", ...p.slice(1));

  const auraPatients = [
    ["pat_a01", "Megha Joshi", "+919900122334", "overdue", "Laser session #4", "Due 3 weeks ago · maintenance interval", "Oct 2026", "Thu · 4:00 PM", "English", "google_sheets", "booked"],
    ["pat_a02", "Nikhil Verma", "+919845099881", "cancelled", "Acne peel review", "Cancelled last week · travelling", "Nov 2026", "Fri · 6:00 PM", "Hinglish", "webhook", "pending"],
    ["pat_a03", "Ritu Agarwal", "+919740055112", "treatment", "HydraFacial package", "Consult done · quote sent", "Nov 2026", "Sat · 11:30 AM", "English", "widget", "booked"],
    ["pat_a04", "Shreya Rao", "+919611233445", "noshow", "Missed: Skin consult", "Missed Dec 10 slot", "—", "Tue · 5:00 PM", "English", "csv", "pending"],
    ["pat_a05", "Pranav Kulkarni", "+919886711220", "overdue", "Hair PRP follow-up", "Due for session #3", "Sep 2026", "Wed · 12:30 PM", "Hindi", "csv", "pending"],
  ];
  for (const p of auraPatients) insertPatient.run(p[0], "cli_auraderm", ...p.slice(1));

  const pranaPatients = [
    ["pat_p01", "Aarti Shah", "+919820111223", "overdue", "6-month hygiene recall", "Overdue 5 months", "Feb 2026", "Tue · 10:30 AM", "English", "webhook", "booked"],
    ["pat_p02", "Devendra Patil", "+919821222334", "cancelled", "Implant review", "Rescheduled last month", "Oct 2026", "Wed · 5:00 PM", "Marathi", "csv", "pending"],
    ["pat_p03", "Tanvi Mehta", "+919819333445", "noshow", "Aligner check-up", "Missed Dec 5", "Aug 2026", "Thu · 11:30 AM", "Hinglish", "csv", "pending"],
    ["pat_p04", "Karan Malhotra", "+919820444556", "treatment", "Zirconia crown quote", "Estimate ₹16,500 · asked about EMI", "—", "Fri · 6:00 PM", "Hindi", "widget", "booked"],
  ];
  for (const p of pranaPatients) insertPatient.run(p[0], "cli_pranadental", ...p.slice(1));

  // Sample completed campaign for Smile Studio
  db.prepare(`
    INSERT INTO campaigns (id, client_id, name, segment, status, concurrency, max_attempts, sms_fallback, total_count, completed_count, booked_count, started_at, completed_at)
    VALUES ('cmp_seed1', 'cli_smilestudio', 'Early December Hygiene Recall', 'all', 'completed', 3, 3, 1, 5, 5, 4, datetime('now', '-2 days'), datetime('now', '-2 days', '+18 minutes'))
  `).run();

  const insertCall = db.prepare(`
    INSERT INTO calls (id, client_id, campaign_id, patient_id, direction, provider, mode, patient_name, from_number, to_number, status, outcome, duration_sec, cost_estimate, transcript_json, summary, booked_slot, created_at, started_at, ended_at)
    VALUES (?, ?, ?, ?, ?, 'mock', 'sandbox', ?, ?, ?, 'done', ?, ?, ?, ?, ?, ?, datetime('now', ?), datetime('now', ?), datetime('now', ?))
  `);

  insertCall.run(
    "call_s01", "cli_smilestudio", "cmp_seed1", "pat_s01", "outbound", "Alex Reddy", "+914041239800", "+919848021436",
    "booked", 74, 8.5,
    JSON.stringify([
      { from: "agent", text: "Hi Alex, this is Mira, the AI assistant calling from Smile Studio Dental. You're due for a cleaning — would Tuesday at 10:00 AM work?" },
      { from: "patient", text: "Yes, Tuesday morning works great. Is it with Dr. Rao?" },
      { from: "agent", text: "Yes, Dr. Aditya Rao. You're booked for Tue · 10:00 AM. I've sent an SMS confirmation right away!" },
    ]),
    "Alex confirmed and booked for Tue · 10:00 AM with Dr. Aditya Rao. SMS confirmation triggered.",
    "Tue · 10:00 AM", "-2 days", "-2 days", "-2 days"
  );
  insertCall.run(
    "call_s02", "cli_smilestudio", "cmp_seed1", "pat_s04", "outbound", "Farah Khan", "+914041239800", "+919985017329",
    "booked", 92, 10.2,
    JSON.stringify([
      { from: "agent", text: "Hello Farah, Mira calling from Smile Studio Dental. We missed you at your filling appointment — is everything okay?" },
      { from: "patient", text: "So sorry, my cab cancelled. Can I come Friday?" },
      { from: "agent", text: "No problem at all and no fee this time. I've rebooked you for Fri · 11:15 AM." },
    ]),
    "No-show recovered without friction. Rebooked for Fri · 11:15 AM.",
    "Fri · 11:15 AM", "-1 day", "-1 day", "-1 day"
  );
  insertCall.run(
    "call_s03", "cli_smilestudio", "cmp_seed1", "pat_s05", "outbound", "Vikram Rao", "+914041239800", "+919000564087",
    "booked", 118, 12.8,
    JSON.stringify([
      { from: "agent", text: "Good evening Vikram, Mira from Smile Studio. Following up on your crown estimate — any questions?" },
      { from: "patient", text: "The cost is a bit steep right now." },
      { from: "agent", text: "We offer 3-month no-cost EMI around ₹4,835/mo with a 10-year warranty. Would Monday 4 PM work for a quick doctor chat?" },
      { from: "patient", text: "That helps a lot. Please book Monday 4 PM." },
    ]),
    "High-value crown consult recovered after explaining 3-month no-cost EMI. Booked Mon · 4:00 PM.",
    "Mon · 4:00 PM", "-18 hours", "-18 hours", "-18 hours"
  );
  insertCall.run(
    "call_s04", "cli_smilestudio", "cmp_seed1", "pat_s07", "outbound", "Suresh Menon", "+914041239800", "+919848190554",
    "callback", 81, 9.0,
    JSON.stringify([
      { from: "agent", text: "Namaste Suresh ji, main Mira bol rahi hoon Smile Studio se. Aapka implant review pending hai." },
      { from: "patient", text: "Abhi office me hoon, kal subah call karna." },
      { from: "agent", text: "Bilkul, main kal subah call karungi. Dhanyavaad!" },
    ]),
    "Patient busy at work. Requested callback tomorrow morning in Hindi.",
    "", "-12 hours", "-12 hours", "-12 hours"
  );
  insertCall.run(
    "call_s05", "cli_smilestudio", null, "pat_s12", "inbound", "Pooja Desai", "+919701088453", "+914041239800",
    "booked", 65, 7.6,
    JSON.stringify([
      { from: "agent", text: "Thank you for calling Smile Studio Dental. This is Mira, our AI receptionist. How can I help you today?" },
      { from: "patient", text: "Hi, I missed my polish earlier. Do you have Friday afternoon?" },
      { from: "agent", text: "I have Fri · 3:15 PM open with Dr. Meenakshi Nair. Shall I lock that in?" },
      { from: "patient", text: "Yes please!" },
    ]),
    "Inbound call handled 24/7. Pooja rebooked her missed polish for Fri · 3:15 PM.",
    "Fri · 3:15 PM", "-5 hours", "-5 hours", "-5 hours"
  );

  // Aura & Prana Dental calls
  insertCall.run("call_a01", "cli_auraderm", null, "pat_a01", "outbound", "Megha Joshi", "+918049007721", "+919900122334", "booked", 68, 8.0, "[]", "Booked laser session #4 for Thu · 4:00 PM.", "Thu · 4:00 PM", "-1 day", "-1 day", "-1 day");
  insertCall.run("call_a02", "cli_auraderm", null, "pat_a03", "inbound", "Ritu Agarwal", "+919740055112", "+918049007721", "booked", 84, 9.4, "[]", "Inbound website callback lead booked HydraFacial Signature.", "Sat · 11:30 AM", "-6 hours", "-6 hours", "-6 hours");
  insertCall.run("call_p01", "cli_pranadental", null, "pat_p01", "outbound", "Aarti Shah", "+912248905512", "+919820111223", "booked", 71, 8.2, "[]", "Booked 6-month hygiene recall for Tue · 10:30 AM.", "Tue · 10:30 AM", "-1 day", "-1 day", "-1 day");
  insertCall.run("call_p02", "cli_pranadental", null, "pat_p04", "inbound", "Karan Malhotra", "+919820444556", "+912248905512", "booked", 95, 10.6, "[]", "Explained 0% EMI for zirconia crown. Booked Fri · 6:00 PM consult.", "Fri · 6:00 PM", "-3 hours", "-3 hours", "-3 hours");

  const insertAppt = db.prepare(`
    INSERT INTO appointments (id, client_id, patient_id, call_id, patient_name, patient_phone, doctor, reason, slot_label, status, source)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', ?)
  `);
  insertAppt.run("apt_s01", "cli_smilestudio", "pat_s01", "call_s01", "Alex Reddy", "+919848021436", "Dr. Aditya Rao", "Cleaning due", "Tue · 10:00 AM", "ai_outbound");
  insertAppt.run("apt_s02", "cli_smilestudio", "pat_s04", "call_s02", "Farah Khan", "+919985017329", "Dr. Aditya Rao", "Composite filling", "Fri · 11:15 AM", "ai_outbound");
  insertAppt.run("apt_s03", "cli_smilestudio", "pat_s05", "call_s03", "Vikram Rao", "+919000564087", "Dr. Aditya Rao", "Crown consult (EMI)", "Mon · 4:00 PM", "ai_outbound");
  insertAppt.run("apt_s04", "cli_smilestudio", "pat_s12", "call_s05", "Pooja Desai", "+919701088453", "Dr. Meenakshi Nair", "Polish", "Fri · 3:15 PM", "ai_inbound");
  insertAppt.run("apt_a01", "cli_auraderm", "pat_a01", "call_a01", "Megha Joshi", "+919900122334", "Dr. Kavitha Menon", "Laser session #4", "Thu · 4:00 PM", "ai_outbound");
  insertAppt.run("apt_a02", "cli_auraderm", "pat_a03", "call_a02", "Ritu Agarwal", "+919740055112", "Dr. Rohan Shetty", "HydraFacial Signature", "Sat · 11:30 AM", "ai_inbound");
  insertAppt.run("apt_p01", "cli_pranadental", "pat_p01", "call_p01", "Aarti Shah", "+919820111223", "Dr. Siddharth Deshmukh", "6-month hygiene recall", "Tue · 10:30 AM", "ai_outbound");
  insertAppt.run("apt_p02", "cli_pranadental", "pat_p04", "call_p02", "Karan Malhotra", "+919820444556", "Dr. Nisha Kulkarni", "Zirconia crown consult", "Fri · 6:00 PM", "ai_inbound");
}

initSchema();
seedIfEmpty();
