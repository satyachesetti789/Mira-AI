import express from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import path from "node:path";
import fs from "node:fs";
import { config, getPublicBaseUrl, hasMasterKey, ROOT_DIR } from "./config.js";
import {
  createAdminSession,
  encryptSecret,
  randomToken,
  safeEqual,
  verifyAdminSession,
} from "./crypto.js";
import {
  computeReadiness,
  db,
  getClientByIdOrSlug,
  getClientByPhone,
  getUniqueSlug,
  hydrateCall,
  normalizePhone,
  sanitizeClient,
  uid,
} from "./db.js";
import {
  buildGoogleAppsScript,
  buildN8nTemplate,
  compileSystemPrompt,
  INDUSTRY_PRESETS,
  VOICE_CATALOG,
} from "./templates.js";
import { emitEvent, subscribeEvents } from "./events.js";
import { bookAppointment, checkCalendarSlots, deliverClientWebhook } from "./integrations.js";
import {
  launchCampaign,
  refreshCampaignCounters,
  simulateInboundCall,
  startSingleCall,
  tickCampaignQueue,
} from "./dialer.js";
import {
  handleBolnaWebhook,
  handleRetellWebhook,
  handleVapiWebhook,
  provisionBolnaAgent,
  provisionVapiAssistant,
} from "./providers/index.js";
import { buildTwilioReply, buildTwimlGather } from "./providers/others.js";
import { renderWidgetScript } from "./widget.js";

const app = express();
app.set("trust proxy", 1);

app.use(
  helmet({
    contentSecurityPolicy: false,
    frameguard: false, // allow embedding in live preview & iframe portals
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: "4mb" }));
app.use(express.urlencoded({ extended: true, limit: "2mb" }));

const publicLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 45,
  standardHeaders: true,
  legacyHeaders: false,
});

/* ---------------------------- auth helpers ---------------------------- */

function parseCookies(req) {
  const header = req.headers.cookie || "";
  const out = {};
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx > 0) out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

function isAdminRequest(req) {
  if (!config.adminPassword) return true; // open mode when ADMIN_PASSWORD is not configured
  const auth = req.headers.authorization || "";
  if (auth.startsWith("Bearer ")) {
    const tok = auth.slice(7).trim();
    if (verifyAdminSession(tok) || safeEqual(tok, config.adminPassword)) return true;
  }
  const cookies = parseCookies(req);
  if (cookies.mira_session && verifyAdminSession(cookies.mira_session)) return true;
  if (req.query.adminToken && verifyAdminSession(String(req.query.adminToken))) return true;
  return false;
}

function requireAdmin(req, res, next) {
  if (!isAdminRequest(req)) {
    return res.status(401).json({ error: "Admin authentication required." });
  }
  req.isAdmin = true;
  next();
}

function resolveClientAccess(req, res, next) {
  const client = getClientByIdOrSlug(req.params.id || req.params.slug);
  if (!client) return res.status(404).json({ error: "Client not found." });

  if (isAdminRequest(req)) {
    req.client = client;
    req.isAdmin = true;
    return next();
  }
  const portalToken = String(req.headers["x-portal-token"] || req.query.token || "").trim();
  if (portalToken && safeEqual(portalToken, client.portal_token)) {
    req.client = client;
    req.isAdmin = false;
    return next();
  }
  return res.status(401).json({ error: "Unauthorized. Provide an admin session or valid client portal token." });
}

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

/* ----------------------------- health & auth ----------------------------- */

app.get("/api/health", (_req, res) => {
  const clients = db.prepare("SELECT COUNT(*) as c FROM clients").get().c;
  res.json({ ok: true, service: "mira-health-ai", version: "2.0.0", clients, ts: new Date().toISOString() });
});

app.get("/api/auth/me", (req, res) => {
  res.json({
    authEnabled: Boolean(config.adminPassword),
    authenticated: isAdminRequest(req),
  });
});

app.post("/api/auth/login", publicLimiter, (req, res) => {
  if (!config.adminPassword) {
    return res.json({ ok: true, authEnabled: false, token: createAdminSession() });
  }
  const password = String(req.body?.password || "");
  if (!safeEqual(password, config.adminPassword)) {
    return res.status(401).json({ error: "Invalid admin password." });
  }
  const token = createAdminSession();
  res.cookie("mira_session", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: config.nodeEnv === "production",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  res.json({ ok: true, token });
});

app.post("/api/auth/logout", (_req, res) => {
  res.clearCookie("mira_session");
  res.json({ ok: true });
});

app.get("/api/system/status", requireAdmin, (req, res) => {
  res.json({
    region: "IN",
    currency: "INR",
    timezone: "Asia/Kolkata",
    publicBaseUrl: getPublicBaseUrl(req),
    authEnabled: Boolean(config.adminPassword),
    encryptionEnabled: Boolean(config.encryptionKey),
    defaultProvider: config.defaultProvider,
    masterKeys: {
      mock: true,
      bolna: hasMasterKey("bolna"),
      vapi: hasMasterKey("vapi"),
      retell: hasMasterKey("retell"),
      twilio: hasMasterKey("twilio"),
      msg91: hasMasterKey("msg91"),
      openai: hasMasterKey("openai"),
      calcom: hasMasterKey("calcom"),
    },
    voices: VOICE_CATALOG,
    industries: Object.entries(INDUSTRY_PRESETS).map(([id, p]) => ({
      id,
      label: p.label,
      defaultServices: p.defaultServices,
    })),
  });
});

app.get("/api/system/generate-env", requireAdmin, (req, res) => {
  const domain = String(req.query.domain || "https://app.yourclinicai.in").replace(/\/+$/, "");
  const sessionSecret = randomToken("sess", 24);
  const encryptionKey = randomToken("enc", 24);
  const adminPass = `Mira-${randomToken("", 6).replace(/^_/, "").toUpperCase()}`;
  const envText = `PORT=3000
NODE_ENV=production
TZ=Asia/Kolkata
DB_PATH=/app/data/mira.db
PUBLIC_BASE_URL=${domain}

# Security (auto-generated — save these safely!)
ADMIN_PASSWORD=${adminPass}
SESSION_SECRET=${sessionSecret}
ENCRYPTION_KEY=${encryptionKey}

# Primary India Voice AI (get from https://platform.bolna.ai)
BOLNA_API_KEY=bn-paste-your-bolna-key-here
BOLNA_TELEPHONY_PROVIDER=plivo

# Optional: India DLT SMS (MSG91)
# MSG91_AUTH_KEY=
# MSG91_TEMPLATE_ID=

# Optional: Secondary voice providers
# VAPI_API_KEY=
# TWILIO_ACCOUNT_SID=
# TWILIO_AUTH_TOKEN=
`;
  res.json({ envText, adminPass, sessionSecret, encryptionKey });
});

/* ---------------------------- real-time SSE ---------------------------- */

app.get("/api/events", (req, res) => {
  const isAdmin = isAdminRequest(req);
  const clientParam = req.query.client ? String(req.query.client) : "";
  if (clientParam) {
    const client = getClientByIdOrSlug(clientParam);
    if (!client) return res.status(404).json({ error: "Client not found." });
    const portalToken = String(req.query.token || req.headers["x-portal-token"] || "");
    if (!isAdmin && (!portalToken || !safeEqual(portalToken, client.portal_token))) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    return subscribeEvents(res, { isAdmin: false, clientId: client.id });
  }
  if (!isAdmin) return res.status(401).json({ error: "Unauthorized" });
  return subscribeEvents(res, { isAdmin: true, clientId: null });
});

/* --------------------------- agency & clients --------------------------- */

app.get("/api/agency/overview", requireAdmin, (req, res) => {
  const rows = db.prepare("SELECT * FROM clients ORDER BY created_at DESC").all();
  const clients = rows.map((r) => {
    const c = sanitizeClient(r, { isAdmin: true });
    const patientCount = db.prepare("SELECT COUNT(*) as c FROM patients WHERE client_id = ?").get(c.id).c;
    const callCount = db.prepare("SELECT COUNT(*) as c FROM calls WHERE client_id = ?").get(c.id).c;
    const bookedCount = db.prepare("SELECT COUNT(*) as c FROM appointments WHERE client_id = ? AND status != 'cancelled'").get(c.id).c;
    const activeCalls = db.prepare("SELECT COUNT(*) as c FROM calls WHERE client_id = ? AND status IN ('ringing','connected')").get(c.id).c;
    const readiness = computeReadiness(r);
    return {
      ...c,
      stats: {
        patients: patientCount,
        calls: callCount,
        booked: bookedCount,
        activeCalls,
        revenue: bookedCount * (c.avg_visit_value || 0),
        readiness: readiness.score,
      },
    };
  });

  const totals = {
    clients: clients.length,
    liveClients: clients.filter((c) => c.mode === "live" && c.status === "active").length,
    sandboxClients: clients.filter((c) => c.mode === "sandbox").length,
    patients: clients.reduce((a, c) => a + c.stats.patients, 0),
    calls: clients.reduce((a, c) => a + c.stats.calls, 0),
    booked: clients.reduce((a, c) => a + c.stats.booked, 0),
    revenueInr: clients.filter((c) => c.currency === "INR").reduce((a, c) => a + c.stats.revenue, 0),
    revenueUsd: clients.filter((c) => c.currency === "USD").reduce((a, c) => a + c.stats.revenue, 0),
    mrrInr: clients.filter((c) => c.currency === "INR").reduce((a, c) => a + (c.monthly_fee || 0), 0),
    mrrUsd: clients.filter((c) => c.currency === "USD").reduce((a, c) => a + (c.monthly_fee || 0), 0),
    demoRequests: db.prepare("SELECT COUNT(*) as c FROM demo_requests").get().c,
  };

  const recentDemos = db.prepare("SELECT * FROM demo_requests ORDER BY created_at DESC LIMIT 20").all();
  res.json({ totals, clients, demoRequests: recentDemos, publicBaseUrl: getPublicBaseUrl(req) });
});

app.get("/api/clients", requireAdmin, (_req, res) => {
  const rows = db.prepare("SELECT * FROM clients ORDER BY created_at DESC").all();
  res.json({ clients: rows.map((r) => sanitizeClient(r, { isAdmin: true })) });
});

function createClientRecord(body) {
  const name = String(body.name || "").trim();
  if (!name) throw new Error("Clinic / business name is required.");
  const industry = INDUSTRY_PRESETS[body.industry] ? body.industry : "dental";
  const preset = INDUSTRY_PRESETS[industry];
  const slug = getUniqueSlug(body.slug || name);
  const id = uid("cli");
  const currency = "INR";
  const timezone = "Asia/Kolkata";
  const doctors = Array.isArray(body.doctors)
    ? body.doctors.map((d) => String(d).trim()).filter(Boolean)
    : String(body.doctors || "")
        .split(",")
        .map((d) => d.trim())
        .filter(Boolean);
  const services = Array.isArray(body.services) && body.services.length ? body.services : preset.defaultServices;
  const languages = Array.isArray(body.languages) && body.languages.length ? body.languages : ["English"];
  const agentName = String(body.agent_name || "Mira").trim();

  const draft = {
    name,
    industry,
    city: String(body.city || "").trim(),
    address: String(body.address || "").trim(),
    hours: String(body.hours || "Mon–Sat, 9:30 AM – 7:00 PM").trim(),
    currency,
    doctors,
    services,
    languages,
    agent_name: agentName,
    transfer_number: String(body.transfer_number || body.contact_phone || "").trim(),
  };

  const systemPrompt = String(body.system_prompt || "").trim() || compileSystemPrompt(draft);
  const mode = body.mode === "live" ? "live" : "sandbox";
  const voiceProvider = ["mock", "vapi", "retell", "bolna", "twilio"].includes(body.voice_provider)
    ? body.voice_provider
    : "mock";

  db.prepare(`
    INSERT INTO clients (
      id, slug, name, industry, city, address, website, contact_name, contact_email, contact_phone,
      timezone, currency, avg_visit_value, hours, calling_window_start, calling_window_end,
      doctors_json, services_json, languages_json,
      status, mode, agent_name, voice_id, provider_voice_id, system_prompt, greeting_inbound,
      voice_provider, use_master_key, provider_api_key_enc, provider_secret_enc,
      phone_number, phone_number_id, assistant_id, transfer_number,
      calendar_provider, calendar_api_key_enc, calendar_event_type_id, booking_link, pms_webhook_url,
      widget_color, api_key, portal_token, webhook_secret, plan, monthly_fee
    ) VALUES (
      @id, @slug, @name, @industry, @city, @address, @website, @contact_name, @contact_email, @contact_phone,
      @timezone, @currency, @avg_visit_value, @hours, @calling_window_start, @calling_window_end,
      @doctors_json, @services_json, @languages_json,
      @status, @mode, @agent_name, @voice_id, @provider_voice_id, @system_prompt, @greeting_inbound,
      @voice_provider, @use_master_key, @provider_api_key_enc, @provider_secret_enc,
      @phone_number, @phone_number_id, @assistant_id, @transfer_number,
      @calendar_provider, @calendar_api_key_enc, @calendar_event_type_id, @booking_link, @pms_webhook_url,
      @widget_color, @api_key, @portal_token, @webhook_secret, @plan, @monthly_fee
    )
  `).run({
    id,
    slug,
    name,
    industry,
    city: draft.city,
    address: draft.address,
    website: String(body.website || "").trim(),
    contact_name: String(body.contact_name || "").trim(),
    contact_email: String(body.contact_email || "").trim(),
    contact_phone: String(body.contact_phone || "").trim(),
    timezone,
    currency,
    avg_visit_value: Number(body.avg_visit_value) || (currency === "USD" ? 200 : 3000),
    hours: draft.hours,
    calling_window_start: String(body.calling_window_start || "09:00"),
    calling_window_end: String(body.calling_window_end || "20:00"),
    doctors_json: JSON.stringify(doctors.length ? doctors : ["Lead Doctor"]),
    services_json: JSON.stringify(services),
    languages_json: JSON.stringify(languages),
    status: "active",
    mode,
    agent_name: agentName,
    voice_id: String(body.voice_id || "meera"),
    provider_voice_id: String(body.provider_voice_id || ""),
    system_prompt: systemPrompt,
    greeting_inbound:
      String(body.greeting_inbound || "").trim() ||
      `Thank you for calling ${name}. This is ${agentName}, our AI receptionist. How can I help you today?`,
    voice_provider: voiceProvider,
    use_master_key: body.use_master_key === false ? 0 : 1,
    provider_api_key_enc: body.provider_api_key ? encryptSecret(body.provider_api_key) : "",
    provider_secret_enc: body.provider_secret ? encryptSecret(body.provider_secret) : "",
    phone_number: normalizePhone(body.phone_number || "", currency === "USD" ? "+1" : "+91"),
    phone_number_id: String(body.phone_number_id || "").trim(),
    assistant_id: String(body.assistant_id || "").trim(),
    transfer_number: draft.transfer_number,
    calendar_provider: String(body.calendar_provider || "internal"),
    calendar_api_key_enc: body.calendar_api_key ? encryptSecret(body.calendar_api_key) : "",
    calendar_event_type_id: String(body.calendar_event_type_id || "").trim(),
    booking_link: String(body.booking_link || "").trim(),
    pms_webhook_url: String(body.pms_webhook_url || "").trim(),
    widget_color: String(body.widget_color || "#0f7154"),
    api_key: randomToken("mira_live", 18),
    portal_token: randomToken("ptk", 16),
    webhook_secret: randomToken("whsec", 16),
    plan: String(body.plan || "growth"),
    monthly_fee: Number(body.monthly_fee) || (currency === "USD" ? 149 : 12999),
  });

  // Optional initial CSV patients during onboarding
  if (typeof body.initial_csv === "string" && body.initial_csv.trim()) {
    importCsvForClient(id, body.initial_csv, currency);
  }

  return getClientByIdOrSlug(id);
}

app.post("/api/clients", requireAdmin, (req, res) => {
  try {
    const created = createClientRecord(req.body || {});
    emitEvent(created.id, "client.created", { client: sanitizeClient(created, { isAdmin: true }) });
    res.status(201).json({ client: sanitizeClient(created, { isAdmin: true }), readiness: computeReadiness(created) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get("/api/clients/:id", resolveClientAccess, (req, res) => {
  res.json({
    client: sanitizeClient(req.client, { isAdmin: req.isAdmin }),
    readiness: computeReadiness(req.client),
    publicBaseUrl: getPublicBaseUrl(req),
  });
});

app.patch("/api/clients/:id", resolveClientAccess, (req, res) => {
  const b = req.body || {};
  const allowedPortal = new Set(["status", "system_prompt", "greeting_inbound", "hours", "calling_window_start", "calling_window_end"]);
  const updates = {};

  const scalarFields = [
    "name", "industry", "city", "address", "website", "contact_name", "contact_email", "contact_phone",
    "timezone", "currency", "avg_visit_value", "hours", "calling_window_start", "calling_window_end",
    "status", "mode", "agent_name", "voice_id", "provider_voice_id", "system_prompt", "greeting_inbound",
    "warmth", "pace", "persistence", "voice_provider", "phone_number", "phone_number_id", "assistant_id",
    "transfer_number", "calendar_provider", "calendar_event_type_id", "booking_link", "pms_webhook_url",
    "sms_provider", "sms_webhook_url", "widget_color", "widget_position", "widget_title", "widget_subtitle",
    "plan", "monthly_fee", "minute_limit",
  ];

  for (const f of scalarFields) {
    if (b[f] !== undefined) {
      if (!req.isAdmin && !allowedPortal.has(f)) continue;
      updates[f] = f === "phone_number" ? (b[f] ? normalizePhone(b[f], req.client.currency === "USD" ? "+1" : "+91") : "") : b[f];
    }
  }
  if (req.isAdmin) {
    if (b.doctors !== undefined) updates.doctors_json = JSON.stringify(b.doctors);
    if (b.services !== undefined) updates.services_json = JSON.stringify(b.services);
    if (b.languages !== undefined) updates.languages_json = JSON.stringify(b.languages);
    if (b.guardrails !== undefined) updates.guardrails_json = JSON.stringify(b.guardrails);
    if (b.use_master_key !== undefined) updates.use_master_key = b.use_master_key ? 1 : 0;
    if (b.widget_enabled !== undefined) updates.widget_enabled = b.widget_enabled ? 1 : 0;
    if (b.provider_api_key !== undefined && b.provider_api_key !== "") updates.provider_api_key_enc = encryptSecret(b.provider_api_key);
    if (b.clear_provider_api_key) updates.provider_api_key_enc = "";
    if (b.provider_secret !== undefined && b.provider_secret !== "") updates.provider_secret_enc = encryptSecret(b.provider_secret);
    if (b.calendar_api_key !== undefined && b.calendar_api_key !== "") updates.calendar_api_key_enc = encryptSecret(b.calendar_api_key);
  }

  const keys = Object.keys(updates);
  if (keys.length === 0) return res.json({ client: sanitizeClient(req.client, { isAdmin: req.isAdmin }), readiness: computeReadiness(req.client) });

  const sets = keys.map((k) => `${k} = @${k}`).join(", ");
  db.prepare(`UPDATE clients SET ${sets}, updated_at = datetime('now') WHERE id = @id`).run({ ...updates, id: req.client.id });
  const fresh = getClientByIdOrSlug(req.client.id);
  emitEvent(fresh.id, "client.updated", { client: sanitizeClient(fresh, { isAdmin: false }) });
  res.json({ client: sanitizeClient(fresh, { isAdmin: req.isAdmin }), readiness: computeReadiness(fresh) });
});

app.delete("/api/clients/:id", requireAdmin, (req, res) => {
  const client = getClientByIdOrSlug(req.params.id);
  if (!client) return res.status(404).json({ error: "Client not found." });
  db.prepare("DELETE FROM clients WHERE id = ?").run(client.id);
  res.json({ ok: true });
});

app.post("/api/clients/:id/rotate-keys", requireAdmin, (req, res) => {
  const client = getClientByIdOrSlug(req.params.id);
  if (!client) return res.status(404).json({ error: "Client not found." });
  const target = req.body?.target || "api_key";
  if (target === "api_key" || target === "all") {
    db.prepare("UPDATE clients SET api_key = ? WHERE id = ?").run(randomToken("mira_live", 18), client.id);
  }
  if (target === "portal_token" || target === "all") {
    db.prepare("UPDATE clients SET portal_token = ? WHERE id = ?").run(randomToken("ptk", 16), client.id);
  }
  if (target === "webhook_secret" || target === "all") {
    db.prepare("UPDATE clients SET webhook_secret = ? WHERE id = ?").run(randomToken("whsec", 16), client.id);
  }
  const fresh = getClientByIdOrSlug(client.id);
  res.json({ client: sanitizeClient(fresh, { isAdmin: true }) });
});

app.post("/api/clients/:id/recompile-prompt", requireAdmin, (req, res) => {
  const client = getClientByIdOrSlug(req.params.id);
  if (!client) return res.status(404).json({ error: "Client not found." });
  const merged = { ...client, ...(req.body?.industry ? { industry: req.body.industry } : {}) };
  const prompt = compileSystemPrompt(merged);
  db.prepare("UPDATE clients SET system_prompt = ?, updated_at = datetime('now') WHERE id = ?").run(prompt, client.id);
  const fresh = getClientByIdOrSlug(client.id);
  res.json({ prompt, client: sanitizeClient(fresh, { isAdmin: true }) });
});

app.post(
  "/api/clients/:id/provision",
  requireAdmin,
  asyncHandler(async (req, res) => {
    const client = getClientByIdOrSlug(req.params.id);
    if (!client) return res.status(404).json({ error: "Client not found." });
    let result;
    if (client.voice_provider === "bolna") {
      result = await provisionBolnaAgent(client, getPublicBaseUrl(req));
    } else if (client.voice_provider === "vapi") {
      result = await provisionVapiAssistant(client, getPublicBaseUrl(req));
    } else {
      return res.status(400).json({ error: `1-click sync supports Bolna AI and Vapi.ai. For ${client.voice_provider}, copy the Agent ID and paste the webhook URL shown in Plug-In Hub.` });
    }
    const fresh = getClientByIdOrSlug(client.id);
    res.json({ ok: true, ...result, client: sanitizeClient(fresh, { isAdmin: true }) });
  })
);

app.get("/api/clients/:id/scripts/google-sheets", requireAdmin, (req, res) => {
  const client = getClientByIdOrSlug(req.params.id);
  if (!client) return res.status(404).send("Not found");
  res.setHeader("Content-Type", "text/javascript; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="mira-sync-${client.slug}.gs"`);
  res.send(buildGoogleAppsScript(client, getPublicBaseUrl(req)));
});

app.get("/api/clients/:id/scripts/n8n", requireAdmin, (req, res) => {
  const client = getClientByIdOrSlug(req.params.id);
  if (!client) return res.status(404).json({ error: "Not found" });
  res.setHeader("Content-Disposition", `attachment; filename="mira-n8n-${client.slug}.json"`);
  res.json(buildN8nTemplate(client, getPublicBaseUrl(req)));
});

/* ---------------------------- patients & DNC ---------------------------- */

function importCsvForClient(clientId, csvText, currency = "INR") {
  const lines = String(csvText || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 500);

  const insert = db.prepare(`
    INSERT INTO patients (id, client_id, name, phone, segment, reason, detail, last_visit, preferred_slot, language, source, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'csv', 'pending')
  `);
  const slots = ["Tue · 10:00 AM", "Wed · 9:30 AM", "Thu · 5:30 PM", "Fri · 11:15 AM", "Sat · 10:00 AM"];
  let inserted = 0;
  let skipped = 0;

  const tx = db.transaction(() => {
    lines.forEach((ln, idx) => {
      if (idx === 0 && /name/i.test(ln) && /phone|mobile/i.test(ln)) return;
      const parts = ln.split(/[,;\t]/).map((s) => s.replace(/^"|"$/g, "").trim());
      if (parts.length < 2 || !parts[0]) return;
      const phone = normalizePhone(parts[1], currency === "USD" ? "+1" : "+91");
      if (!phone) return;
      const exists = db.prepare("SELECT 1 FROM patients WHERE client_id = ? AND phone = ?").get(clientId, phone);
      if (exists) {
        skipped++;
        return;
      }
      const segRaw = (parts[3] || "overdue").toLowerCase();
      const seg = ["overdue", "cancelled", "noshow", "treatment", "inbound_lead"].includes(segRaw) ? segRaw : "overdue";
      insert.run(
        uid("pat"),
        clientId,
        parts[0].slice(0, 60),
        phone,
        seg,
        (parts[2] || "Check-up due").slice(0, 80),
        "Imported from CSV",
        (parts[4] || "—").slice(0, 30),
        (parts[5] || slots[idx % slots.length]).slice(0, 30),
        (parts[6] || "English").slice(0, 24)
      );
      inserted++;
    });
  });
  tx();
  return { inserted, skipped };
}

app.get("/api/clients/:id/patients", resolveClientAccess, (req, res) => {
  const seg = req.query.segment ? String(req.query.segment) : "all";
  const rows =
    seg === "all"
      ? db.prepare("SELECT * FROM patients WHERE client_id = ? ORDER BY created_at DESC LIMIT 300").all(req.client.id)
      : db.prepare("SELECT * FROM patients WHERE client_id = ? AND segment = ? ORDER BY created_at DESC LIMIT 300").all(req.client.id, seg);
  res.json({ patients: rows });
});

app.post("/api/clients/:id/patients", resolveClientAccess, (req, res) => {
  const b = req.body || {};
  const name = String(b.name || "").trim();
  const phone = normalizePhone(b.phone, req.client.currency === "USD" ? "+1" : "+91");
  if (!name || !phone) return res.status(400).json({ error: "Name and phone are required." });
  const id = uid("pat");
  const seg = ["overdue", "cancelled", "noshow", "treatment", "inbound_lead"].includes(b.segment) ? b.segment : "overdue";
  db.prepare(`
    INSERT INTO patients (id, client_id, name, phone, email, segment, reason, detail, last_visit, preferred_slot, language, source, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')
  `).run(
    id, req.client.id, name, phone, String(b.email || ""), seg,
    String(b.reason || "Check-up due"), String(b.detail || ""), String(b.last_visit || "—"),
    String(b.preferred_slot || ""), String(b.language || "English"), String(b.source || "manual")
  );
  const patient = db.prepare("SELECT * FROM patients WHERE id = ?").get(id);
  emitEvent(req.client.id, "patient.created", { patient });
  res.status(201).json({ patient });
});

app.post("/api/clients/:id/patients/import-csv", resolveClientAccess, (req, res) => {
  const result = importCsvForClient(req.client.id, req.body?.csv || "", req.client.currency);
  emitEvent(req.client.id, "patients.imported", result);
  res.json({ ok: true, ...result });
});

app.delete("/api/clients/:id/patients/:pid", resolveClientAccess, (req, res) => {
  db.prepare("DELETE FROM patients WHERE id = ? AND client_id = ?").run(req.params.pid, req.client.id);
  res.json({ ok: true });
});

app.get("/api/clients/:id/dnc", resolveClientAccess, (req, res) => {
  const rows = db.prepare("SELECT * FROM dnc_numbers WHERE client_id = ? ORDER BY created_at DESC").all(req.client.id);
  res.json({ dnc: rows });
});

app.post("/api/clients/:id/dnc", resolveClientAccess, (req, res) => {
  const phone = normalizePhone(req.body?.phone, req.client.currency === "USD" ? "+1" : "+91");
  if (!phone) return res.status(400).json({ error: "Valid phone required." });
  const id = uid("dnc");
  db.prepare("INSERT OR IGNORE INTO dnc_numbers (id, client_id, phone, reason) VALUES (?, ?, ?, ?)")
    .run(id, req.client.id, phone, String(req.body?.reason || "Manually suppressed"));
  db.prepare("UPDATE patients SET status = 'dnc' WHERE client_id = ? AND phone = ?").run(req.client.id, phone);
  res.status(201).json({ ok: true, phone });
});

app.delete("/api/clients/:id/dnc/:dncId", resolveClientAccess, (req, res) => {
  db.prepare("DELETE FROM dnc_numbers WHERE id = ? AND client_id = ?").run(req.params.dncId, req.client.id);
  res.json({ ok: true });
});

/* --------------------------- campaigns & calls --------------------------- */

app.get("/api/clients/:id/campaigns", resolveClientAccess, (req, res) => {
  const rows = db.prepare("SELECT * FROM campaigns WHERE client_id = ? ORDER BY created_at DESC LIMIT 50").all(req.client.id);
  res.json({ campaigns: rows });
});

app.post(
  "/api/clients/:id/campaigns",
  resolveClientAccess,
  asyncHandler(async (req, res) => {
    const result = await launchCampaign(req.client, req.body || {}, getPublicBaseUrl(req));
    res.status(201).json({ ok: true, ...result });
  })
);

app.post("/api/clients/:id/campaigns/:cid/pause", resolveClientAccess, (req, res) => {
  db.prepare("UPDATE campaigns SET status = 'paused' WHERE id = ? AND client_id = ? AND status = 'running'").run(req.params.cid, req.client.id);
  res.json({ campaign: refreshCampaignCounters(req.params.cid) });
});

app.post("/api/clients/:id/campaigns/:cid/resume", resolveClientAccess, (req, res) => {
  db.prepare("UPDATE campaigns SET status = 'running' WHERE id = ? AND client_id = ? AND status = 'paused'").run(req.params.cid, req.client.id);
  setTimeout(() => tickCampaignQueue(req.params.cid), 100);
  res.json({ campaign: refreshCampaignCounters(req.params.cid) });
});

app.get("/api/clients/:id/calls", resolveClientAccess, (req, res) => {
  const rows = db
    .prepare("SELECT * FROM calls WHERE client_id = ? ORDER BY created_at DESC LIMIT 120")
    .all(req.client.id)
    .map(hydrateCall);
  res.json({ calls: rows });
});

app.post(
  "/api/clients/:id/calls/test",
  resolveClientAccess,
  asyncHandler(async (req, res) => {
    const call = await startSingleCall(req.client, req.body || {}, getPublicBaseUrl(req));
    res.status(201).json({ ok: true, call });
  })
);

app.post(
  "/api/clients/:id/calls/simulate-inbound",
  resolveClientAccess,
  asyncHandler(async (req, res) => {
    const call = await simulateInboundCall(req.client, req.body || {});
    res.status(201).json({ ok: true, call });
  })
);

/* ------------------- appointments, analytics, webhooks ------------------- */

app.get("/api/clients/:id/availability", resolveClientAccess, asyncHandler(async (req, res) => {
  const slots = await checkCalendarSlots(req.client);
  res.json({ slots });
}));

app.get("/api/clients/:id/appointments", resolveClientAccess, (req, res) => {
  const rows = db.prepare("SELECT * FROM appointments WHERE client_id = ? ORDER BY created_at DESC LIMIT 150").all(req.client.id);
  res.json({ appointments: rows });
});

app.post("/api/clients/:id/appointments", resolveClientAccess, asyncHandler(async (req, res) => {
  const b = req.body || {};
  const appt = await bookAppointment(req.client, {
    patientId: b.patient_id,
    callId: b.call_id,
    patientName: b.patient_name || "Patient",
    patientPhone: normalizePhone(b.patient_phone || "", req.client.currency === "USD" ? "+1" : "+91"),
    doctor: b.doctor,
    reason: b.reason || "Check-up",
    slotLabel: b.slot_label || "Upcoming slot",
    source: "manual",
    notes: b.notes || "",
  });
  res.status(201).json({ appointment: appt });
}));

app.patch("/api/clients/:id/appointments/:aid", resolveClientAccess, (req, res) => {
  const st = req.body?.status;
  if (!["confirmed", "completed", "cancelled", "rescheduled"].includes(st)) {
    return res.status(400).json({ error: "Invalid status." });
  }
  db.prepare("UPDATE appointments SET status = ?, slot_label = COALESCE(?, slot_label) WHERE id = ? AND client_id = ?")
    .run(st, req.body?.slot_label || null, req.params.aid, req.client.id);
  res.json({ appointment: db.prepare("SELECT * FROM appointments WHERE id = ?").get(req.params.aid) });
});

app.get("/api/clients/:id/analytics", resolveClientAccess, (req, res) => {
  const calls = db.prepare("SELECT * FROM calls WHERE client_id = ? ORDER BY created_at ASC").all(req.client.id);
  const appts = db.prepare("SELECT * FROM appointments WHERE client_id = ? AND status != 'cancelled'").all(req.client.id);
  const patients = db.prepare("SELECT * FROM patients WHERE client_id = ?").all(req.client.id);

  const done = calls.filter((c) => c.status === "done" || c.status === "failed");
  const outcomes = { booked: 0, callback: 0, sms: 0, voicemail: 0, declined: 0, "no-answer": 0, failed: 0, answered: 0 };
  for (const c of done) {
    if (outcomes[c.outcome] !== undefined) outcomes[c.outcome]++;
    else outcomes.answered++;
  }
  const connected = done.filter((c) => !["no-answer", "failed", ""].includes(c.outcome)).length;
  const inbound = calls.filter((c) => c.direction === "inbound").length;
  const outbound = calls.filter((c) => c.direction === "outbound").length;
  const totalSec = done.reduce((a, c) => a + (c.duration_sec || 0), 0);
  const totalCost = Number(done.reduce((a, c) => a + (c.cost_estimate || 0), 0).toFixed(2));
  const revenue = appts.length * (req.client.avg_visit_value || 0);

  let running = 0;
  const cumulative = done.map((c) => {
    if (c.outcome === "booked") running++;
    return running;
  });

  res.json({
    totalPatients: patients.length,
    pendingPatients: patients.filter((p) => p.status === "pending" || p.status === "callback").length,
    totalCalls: calls.length,
    doneCalls: done.length,
    inboundCalls: inbound,
    outboundCalls: outbound,
    connectedCalls: connected,
    contactRate: done.length ? Math.round((connected / done.length) * 100) : 0,
    bookedCount: appts.length,
    bookRate: done.length ? Math.round((outcomes.booked / done.length) * 100) : 0,
    avgDurationSec: connected ? Math.round(totalSec / connected) : 0,
    totalMinutes: Math.ceil(totalSec / 60),
    totalCost,
    revenue,
    outcomes,
    cumulative,
  });
});

app.get("/api/clients/:id/webhooks", resolveClientAccess, (req, res) => {
  const rows = db.prepare("SELECT * FROM webhook_deliveries WHERE client_id = ? ORDER BY created_at DESC LIMIT 40").all(req.client.id);
  res.json({ deliveries: rows });
});

app.post("/api/clients/:id/webhooks/test", requireAdmin, asyncHandler(async (req, res) => {
  const client = getClientByIdOrSlug(req.params.id);
  if (!client) return res.status(404).json({ error: "Client not found." });
  const target = req.body?.url || client.pms_webhook_url;
  if (!target) return res.status(400).json({ error: "Paste an Outbound Webhook URL first (Zapier, Make, n8n, or webhook.site)." });
  const result = await deliverClientWebhook({ ...client, pms_webhook_url: target }, "appointment.booked.test", {
    appointmentId: "apt_test_123",
    patientName: "Sample Patient",
    patientPhone: client.currency === "USD" ? "+15125550199" : "+919848011223",
    doctor: client.doctors?.[0] || "Dr. Demo",
    slotLabel: "Tue · 10:00 AM",
    reason: "Cleaning due",
    note: "Test event fired from Mira Health AI Plug-In Hub.",
  });
  res.json(result);
}));

/* -------------------------- public endpoints -------------------------- */

app.post("/api/public/demo-request", publicLimiter, (req, res) => {
  const { name, clinic, phone, size } = req.body || {};
  if (!name || !clinic || !phone) return res.status(400).json({ error: "Name, clinic, and phone are required." });
  const id = uid("dem");
  db.prepare("INSERT INTO demo_requests (id, name, clinic, phone, size) VALUES (?, ?, ?, ?, ?)")
    .run(id, String(name).slice(0, 80), String(clinic).slice(0, 100), String(phone).slice(0, 40), String(size || "1 location").slice(0, 30));
  res.status(201).json({ ok: true, id });
});

app.post("/api/public/onboard", publicLimiter, (req, res) => {
  try {
    const b = { ...(req.body || {}), mode: "sandbox", voice_provider: "mock" };
    const created = createClientRecord(b);
    emitEvent(created.id, "client.created", { client: sanitizeClient(created, { isAdmin: true }) });
    res.status(201).json({
      ok: true,
      client: sanitizeClient(created, { isAdmin: false }),
      portalUrl: `${getPublicBaseUrl(req)}/portal/${created.slug}?token=${created.portal_token}`,
      slug: created.slug,
      portalToken: created.portal_token,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get("/widget.js", (req, res) => {
  res.setHeader("Content-Type", "application/javascript; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=60");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.send(renderWidgetScript(getPublicBaseUrl(req)));
});

app.get("/api/public/widget/:slug/config", (req, res) => {
  const client = getClientByIdOrSlug(req.params.slug);
  if (!client || client.status === "paused") return res.status(404).json({ error: "Clinic not found." });
  res.json({
    slug: client.slug,
    name: client.name,
    agent_name: client.agent_name,
    currency: client.currency,
    widget_enabled: client.widget_enabled,
    widget_color: client.widget_color,
    widget_position: client.widget_position,
    widget_title: client.widget_title,
    widget_subtitle: client.widget_subtitle,
  });
});

app.post(
  "/api/public/widget/:slug/callback",
  publicLimiter,
  asyncHandler(async (req, res) => {
    const client = getClientByIdOrSlug(req.params.slug);
    if (!client || client.status === "paused" || !client.widget_enabled) {
      return res.status(404).json({ error: "Widget unavailable for this clinic." });
    }
    const name = String(req.body?.name || "").trim();
    const phone = normalizePhone(req.body?.phone, client.currency === "USD" ? "+1" : "+91");
    const reason = String(req.body?.reason || "Website callback request").trim().slice(0, 100);
    if (!name || !phone || phone.length < 8) {
      return res.status(400).json({ error: "Please enter a valid name and phone number." });
    }

    const patientId = uid("pat");
    db.prepare(`
      INSERT INTO patients (id, client_id, name, phone, segment, reason, source, status)
      VALUES (?, ?, ?, ?, 'inbound_lead', ?, 'widget', 'pending')
    `).run(patientId, client.id, name.slice(0, 60), phone, reason);

    const call = await startSingleCall(client, { patientId, name, phone, reason }, getPublicBaseUrl(req));
    res.status(201).json({ ok: true, mode: client.mode, callId: call.id });
  })
);

/* --------------------- universal lead ingest webhook --------------------- */

app.post(
  "/api/ingest/:slug/leads",
  asyncHandler(async (req, res) => {
    const client = getClientByIdOrSlug(req.params.slug);
    if (!client) return res.status(404).json({ error: "Client not found." });
    const key = String(req.headers["x-mira-key"] || req.query.apiKey || "").trim();
    if (!safeEqual(key, client.api_key) && !isAdminRequest(req)) {
      return res.status(401).json({ error: "Invalid X-Mira-Key header." });
    }

    const body = req.body || {};
    const list = Array.isArray(body.leads) ? body.leads : Array.isArray(body) ? body : [body];
    const autoCall = Boolean(body.autoCall);
    const created = [];
    const triggeredCalls = [];

    for (const raw of list.slice(0, 200)) {
      const name = String(raw.name || raw.full_name || raw.patientName || raw.patient_name || "").trim();
      const phone = normalizePhone(
        raw.phone || raw.mobile || raw.phoneNumber || raw.phone_number || "",
        client.currency === "USD" ? "+1" : "+91"
      );
      if (!name || !phone) continue;
      const segRaw = String(raw.segment || "overdue").toLowerCase();
      const seg = ["overdue", "cancelled", "noshow", "treatment", "inbound_lead"].includes(segRaw) ? segRaw : "overdue";
      const reason = String(raw.reason || raw.service || "Check-up due").slice(0, 80);
      const id = uid("pat");
      db.prepare(`
        INSERT INTO patients (id, client_id, name, phone, email, segment, reason, detail, last_visit, preferred_slot, language, source, external_id, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'webhook', ?, 'pending')
      `).run(
        id, client.id, name, phone, String(raw.email || ""), seg, reason,
        String(raw.detail || raw.notes || ""), String(raw.lastVisit || raw.last_visit || "—"),
        String(raw.slot || raw.preferred_slot || ""), String(raw.language || "English"),
        String(raw.externalId || raw.id || "")
      );
      const pat = db.prepare("SELECT * FROM patients WHERE id = ?").get(id);
      created.push(pat);

      if (autoCall && created.length <= 5) {
        try {
          const call = await startSingleCall(client, { patientId: id }, getPublicBaseUrl(req));
          triggeredCalls.push(call.id);
        } catch {
          // keep ingesting even if call fails
        }
      }
    }

    emitEvent(client.id, "patients.imported", { inserted: created.length });
    res.status(201).json({ ok: true, inserted: created.length, triggeredCalls, patients: created });
  })
);

/* ----------------------- voice provider webhooks ----------------------- */

app.post("/api/webhooks/vapi/inbound", asyncHandler(async (req, res) => {
  const out = await handleVapiWebhook(req, null, getPublicBaseUrl(req));
  res.status(out.status).json(out.body);
}));

app.post("/api/webhooks/vapi/:slug", asyncHandler(async (req, res) => {
  const client = getClientByIdOrSlug(req.params.slug);
  const out = await handleVapiWebhook(req, client, getPublicBaseUrl(req));
  res.status(out.status).json(out.body);
}));

app.post("/api/webhooks/retell/:slug", asyncHandler(async (req, res) => {
  const client = getClientByIdOrSlug(req.params.slug);
  if (!client) return res.status(404).json({ error: "Client not found" });
  const out = await handleRetellWebhook(req, client);
  res.status(out.status).json(out.body);
}));

app.post("/api/webhooks/bolna/inbound", asyncHandler(async (req, res) => {
  const out = await handleBolnaWebhook(req, null);
  res.status(out.status).json(out.body);
}));

app.post("/api/webhooks/bolna/:slug", asyncHandler(async (req, res) => {
  const client = getClientByIdOrSlug(req.params.slug);
  const out = await handleBolnaWebhook(req, client);
  res.status(out.status).json(out.body);
}));

app.post("/api/webhooks/twilio/:slug/voice", asyncHandler(async (req, res) => {
  const client =
    req.params.slug === "inbound"
      ? getClientByPhone(req.body?.To || req.body?.Called)
      : getClientByIdOrSlug(req.params.slug);
  if (!client) return res.type("text/xml").send("<Response><Say>Clinic not found.</Say></Response>");

  let callId = String(req.query.callId || "");
  if (!callId) {
    callId = uid("call");
    db.prepare(`
      INSERT INTO calls (id, client_id, direction, provider, provider_call_id, mode, patient_name, from_number, to_number, status, started_at)
      VALUES (?, ?, 'inbound', 'twilio', ?, 'live', 'Inbound caller', ?, ?, 'connected', datetime('now'))
    `).run(callId, client.id, req.body?.CallSid || "", req.body?.From || "", req.body?.To || "");
  }
  const say = client.greeting_inbound || `Hello, thank you for calling ${client.name}. This is ${client.agent_name}, our AI receptionist. How can I help you?`;
  const actionUrl = `${getPublicBaseUrl(req)}/api/webhooks/twilio/${client.slug}/gather?callId=${encodeURIComponent(callId)}`;
  res.type("text/xml").send(buildTwimlGather({ say, actionUrl }));
}));

app.post("/api/webhooks/twilio/:slug/gather", asyncHandler(async (req, res) => {
  const client = getClientByIdOrSlug(req.params.slug);
  if (!client) return res.type("text/xml").send("<Response><Hangup/></Response>");
  const callId = String(req.query.callId || "");
  const speech = String(req.body?.SpeechResult || "").trim();
  const reply = await buildTwilioReply(client, speech || "Hello");
  if (callId) {
    const row = db.prepare("SELECT transcript_json FROM calls WHERE id = ?").get(callId);
    if (row) {
      const lines = JSON.parse(row.transcript_json || "[]");
      if (speech) lines.push({ from: "patient", text: speech });
      lines.push({ from: "agent", text: reply });
      db.prepare("UPDATE calls SET transcript_json = ? WHERE id = ?").run(JSON.stringify(lines), callId);
      emitEvent(client.id, "call.updated", { call: hydrateCall(db.prepare("SELECT * FROM calls WHERE id = ?").get(callId)) });
    }
  }
  const actionUrl = `${getPublicBaseUrl(req)}/api/webhooks/twilio/${client.slug}/gather?callId=${encodeURIComponent(callId)}`;
  res.type("text/xml").send(buildTwimlGather({ say: reply, actionUrl }));
}));

app.post("/api/webhooks/twilio/:slug/status", (req, res) => {
  const client = getClientByIdOrSlug(req.params.slug);
  const callId = String(req.query.callId || "");
  const local = callId
    ? db.prepare("SELECT * FROM calls WHERE id = ?").get(callId)
    : db.prepare("SELECT * FROM calls WHERE provider_call_id = ?").get(req.body?.CallSid || "");
  if (client && local) {
    const st = String(req.body?.CallStatus || "").toLowerCase();
    const map = { queued: "queued", initiated: "ringing", ringing: "ringing", "in-progress": "connected", completed: "done", busy: "done", "no-answer": "done", failed: "failed" };
    const nextStatus = map[st] || local.status;
    const outcome = local.outcome || (st === "no-answer" || st === "busy" ? "no-answer" : st === "failed" ? "failed" : st === "completed" ? "answered" : "");
    db.prepare(`
      UPDATE calls SET status = ?, outcome = ?, duration_sec = ?, recording_url = COALESCE(NULLIF(?, ''), recording_url), ended_at = CASE WHEN ? IN ('done','failed') THEN datetime('now') ELSE ended_at END
      WHERE id = ?
    `).run(nextStatus, outcome, Number(req.body?.CallDuration || 0), req.body?.RecordingUrl || "", nextStatus, local.id);
    const fresh = hydrateCall(db.prepare("SELECT * FROM calls WHERE id = ?").get(local.id));
    emitEvent(client.id, "call.updated", { call: fresh });
    if (nextStatus === "done") deliverClientWebhook(client, "call.completed", fresh).catch(() => {});
  }
  res.status(204).end();
});

/* ----------------------- error & static SPA ----------------------- */

app.use("/api", (err, _req, res, _next) => {
  console.error("[API Error]", err);
  res.status(400).json({ error: err?.message || "Unexpected server error." });
});

const distDir = path.join(ROOT_DIR, "dist");
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir, { index: false }));
  app.use((req, res, next) => {
    if (req.method !== "GET") return next();
    if (req.path.startsWith("/api/") || req.path === "/widget.js") return next();
    res.sendFile(path.join(distDir, "index.html"));
  });
}

app.listen(config.port, "0.0.0.0", () => {
  console.log(`\n  Mira Health AI — Multi-Tenant Platform`);
  console.log(`  Listening on http://0.0.0.0:${config.port}`);
  console.log(`  Database: ${config.dbPath}`);
  console.log(`  Admin auth: ${config.adminPassword ? "ENABLED (password protected)" : "OPEN DEMO MODE (set ADMIN_PASSWORD in production)"}`);
  console.log(`  Master keys: vapi=${hasMasterKey("vapi")} retell=${hasMasterKey("retell")} bolna=${hasMasterKey("bolna")} twilio=${hasMasterKey("twilio")}\n`);
});
