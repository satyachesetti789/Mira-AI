import { config } from "../config.js";
import { decryptSecret } from "../crypto.js";
import { db, getClientByPhone, hydrateCall, hydrateClient, uid } from "../db.js";
import { emitEvent } from "../events.js";
import { bookAppointment, checkCalendarSlots, deliverClientWebhook, sendSms } from "../integrations.js";
import { renderTemplate, VOICE_CATALOG } from "../templates.js";

function resolveVapiKey(client) {
  if (!client.use_master_key && client.provider_api_key_enc) {
    return decryptSecret(client.provider_api_key_enc);
  }
  return config.providers.vapi.apiKey || decryptSecret(client.provider_api_key_enc);
}

export function buildVapiAssistantPayload(client, publicBaseUrl, vars = {}) {
  const voice = VOICE_CATALOG.find((v) => v.id === client.voice_id) || VOICE_CATALOG[0];
  const voiceId = client.provider_voice_id || voice.vapiVoiceId;
  const serverUrl = `${publicBaseUrl}/api/webhooks/vapi/${client.slug}`;

  const systemPrompt = renderTemplate(client.system_prompt, {
    patient_name: vars.patient_name || "the caller",
    reason: vars.reason || "their appointment",
    detail: vars.detail || "",
    preferred_slot: vars.preferred_slot || "an upcoming slot",
  });

  const tools = [
    {
      type: "function",
      function: {
        name: "check_availability",
        description: "Check upcoming open appointment slots for this clinic.",
        parameters: { type: "object", properties: { datePreference: { type: "string" } } },
      },
    },
    {
      type: "function",
      function: {
        name: "book_appointment",
        description: "Book a confirmed appointment once the caller agrees to a slot.",
        parameters: {
          type: "object",
          required: ["slotLabel"],
          properties: {
            patientName: { type: "string" },
            patientPhone: { type: "string" },
            slotLabel: { type: "string", description: "e.g. Tue · 10:00 AM" },
            slotIso: { type: "string", description: "Optional ISO timestamp from check_availability" },
            doctor: { type: "string" },
            reason: { type: "string" },
          },
        },
      },
    },
    {
      type: "function",
      function: {
        name: "request_callback",
        description: "Schedule a callback when the patient says they are busy.",
        parameters: {
          type: "object",
          properties: { preferredTime: { type: "string" }, notes: { type: "string" } },
        },
      },
    },
    {
      type: "function",
      function: {
        name: "send_sms_link",
        description: "Send the patient an SMS with the clinic's booking link.",
        parameters: { type: "object", properties: { phone: { type: "string" } } },
      },
    },
    {
      type: "function",
      function: {
        name: "opt_out_dnc",
        description: "Immediately add the caller to the clinic's Do-Not-Call list when they decline future calls.",
        parameters: { type: "object", properties: { reason: { type: "string" } } },
      },
    },
  ];

  return {
    name: `${client.name} — ${client.agent_name}`.slice(0, 40),
    firstMessage:
      vars.firstMessage ||
      client.greeting_inbound ||
      `Hello, this is ${client.agent_name}, the AI receptionist for ${client.name}. How can I help you today?`,
    serverUrl,
    serverUrlSecret: client.webhook_secret || undefined,
    model: {
      provider: "openai",
      model: config.providers.openai.model || "gpt-4o-mini",
      temperature: Number(((client.warmth || 70) / 100 * 0.6 + 0.2).toFixed(2)),
      messages: [{ role: "system", content: systemPrompt }],
      tools,
    },
    transcriber: {
      provider: "deepgram",
      model: "nova-2",
      language: client.languages?.length > 1 ? "multi" : "en",
    },
    voice: {
      provider: "11labs",
      voiceId,
    },
    voicemailDetection: client.guardrails?.voicemail ? { provider: "twilio" } : undefined,
    recordingEnabled: Boolean(client.guardrails?.recording),
    endCallFunctionEnabled: true,
    metadata: { clientId: client.id, clientSlug: client.slug },
  };
}

export async function provisionVapiAssistant(client, publicBaseUrl) {
  const apiKey = resolveVapiKey(client);
  if (!apiKey) {
    throw new Error("Missing Vapi API key. Add VAPI_API_KEY in .env (agency master) or paste a client-specific key.");
  }

  const payload = buildVapiAssistantPayload(client, publicBaseUrl);
  const isUpdate = Boolean(client.assistant_id);
  const url = isUpdate ? `https://api.vapi.ai/assistant/${client.assistant_id}` : "https://api.vapi.ai/assistant";
  const res = await fetch(url, {
    method: isUpdate ? "PATCH" : "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.message || `Vapi API error (${res.status})`);
  }

  db.prepare("UPDATE clients SET assistant_id = ?, updated_at = datetime('now') WHERE id = ?").run(json.id, client.id);
  return { assistantId: json.id, action: isUpdate ? "updated" : "created", serverUrl: payload.serverUrl };
}

export async function startVapiOutboundCall({ client, patient, call, publicBaseUrl }) {
  const apiKey = resolveVapiKey(client);
  if (!apiKey) throw new Error("Missing Vapi API key.");
  const phoneNumberId = client.phone_number_id || config.providers.vapi.defaultPhoneNumberId;
  if (!phoneNumberId) {
    throw new Error("Missing Vapi Phone Number ID. Import/buy a number in Vapi and paste its Phone Number ID in Plug-In Hub.");
  }

  const first = (patient?.name || "there").split(" ")[0];
  const firstMessage = `Hi ${first}, this is ${client.agent_name}, the AI assistant calling from ${client.name}. I'm reaching out about ${(
    patient?.reason || "your appointment"
  ).toLowerCase()}. Do you have a quick minute?`;

  const body = {
    phoneNumberId,
    customer: {
      number: call.to_number,
      name: patient?.name || call.patient_name || undefined,
    },
    metadata: {
      clientId: client.id,
      clientSlug: client.slug,
      callId: call.id,
      patientId: patient?.id || "",
      campaignId: call.campaign_id || "",
    },
  };

  if (client.assistant_id) {
    body.assistantId = client.assistant_id;
    body.assistantOverrides = {
      firstMessage,
      variableValues: {
        patient_name: patient?.name || "there",
        reason: patient?.reason || "your upcoming check-up",
        detail: patient?.detail || "",
        preferred_slot: patient?.preferred_slot || "an upcoming slot",
      },
      metadata: body.metadata,
    };
  } else {
    body.assistant = buildVapiAssistantPayload(client, publicBaseUrl, {
      patient_name: patient?.name || "there",
      reason: patient?.reason || "your upcoming check-up",
      detail: patient?.detail || "",
      preferred_slot: patient?.preferred_slot || "an upcoming slot",
      firstMessage,
    });
  }

  const res = await fetch("https://api.vapi.ai/call/phone", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.message || `Vapi call failed (${res.status})`);
  }
  return { providerCallId: json.id || "" };
}

export async function handleVapiWebhook(req, clientFromSlug, publicBaseUrl) {
  const msg = req.body?.message || req.body || {};
  const type = msg.type || "";
  const vapiCall = msg.call || {};
  const meta = vapiCall.metadata || msg.assistant?.metadata || {};

  let client = clientFromSlug;
  if (!client && meta.clientId) {
    client = hydrateClient(db.prepare("SELECT * FROM clients WHERE id = ?").get(meta.clientId));
  }
  if (!client && vapiCall.phoneNumber?.number) {
    client = getClientByPhone(vapiCall.phoneNumber.number);
  }
  if (!client) return { status: 404, body: { error: "Unknown clinic for webhook" } };

  // Dynamic inbound routing: 1 Vapi Server URL serves unlimited clients by dialed number!
  if (type === "assistant-request") {
    const callerNum = vapiCall.customer?.number || "";
    const existing = callerNum
      ? db.prepare("SELECT * FROM patients WHERE client_id = ? AND phone = ? LIMIT 1").get(client.id, callerNum)
      : null;

    const callId = uid("call");
    db.prepare(`
      INSERT INTO calls (id, client_id, patient_id, direction, provider, provider_call_id, mode, patient_name, from_number, to_number, status, started_at)
      VALUES (?, ?, ?, 'inbound', 'vapi', ?, 'live', ?, ?, ?, 'connected', datetime('now'))
    `).run(callId, client.id, existing?.id || null, vapiCall.id || "", existing?.name || "Inbound caller", callerNum, client.phone_number || "");

    const fresh = hydrateCall(db.prepare("SELECT * FROM calls WHERE id = ?").get(callId));
    emitEvent(client.id, "call.updated", { call: fresh });

    return {
      status: 200,
      body: {
        assistant: {
          ...buildVapiAssistantPayload(client, publicBaseUrl, { patient_name: existing?.name || "there" }),
          metadata: { clientId: client.id, callId, patientId: existing?.id || "" },
        },
      },
    };
  }

  // Tool / function calls
  if (type === "tool-calls" || type === "function-call") {
    const calls =
      type === "tool-calls"
        ? (msg.toolCalls || msg.toolWithToolCallList?.map((x) => x.toolCall) || [])
        : [{ id: "fn_1", function: msg.functionCall }];

    const results = [];
    for (const tc of calls) {
      const fnName = tc?.function?.name || tc?.name;
      let args = tc?.function?.arguments ?? tc?.arguments ?? {};
      if (typeof args === "string") {
        try { args = JSON.parse(args); } catch { args = {}; }
      }
      const resultText = await executeTool(client, meta, vapiCall, fnName, args);
      results.push({ toolCallId: tc.id, name: fnName, result: resultText });
    }
    return { status: 200, body: { results } };
  }

  // Status updates
  const localCall = meta.callId
    ? db.prepare("SELECT * FROM calls WHERE id = ?").get(meta.callId)
    : vapiCall.id
      ? db.prepare("SELECT * FROM calls WHERE provider_call_id = ?").get(vapiCall.id)
      : null;

  if (type === "status-update" && localCall) {
    const map = { queued: "queued", ringing: "ringing", "in-progress": "connected", forwarding: "connected", ended: "wrapping" };
    const st = map[msg.status] || localCall.status;
    db.prepare("UPDATE calls SET status = ?, started_at = COALESCE(started_at, datetime('now')) WHERE id = ?").run(st, localCall.id);
    emitEvent(client.id, "call.updated", { call: hydrateCall(db.prepare("SELECT * FROM calls WHERE id = ?").get(localCall.id)) });
  }

  if (type === "transcript" && msg.transcriptType === "final" && localCall) {
    const existing = JSON.parse(localCall.transcript_json || "[]");
    existing.push({ from: msg.role === "assistant" ? "agent" : "patient", text: msg.transcript });
    db.prepare("UPDATE calls SET transcript_json = ? WHERE id = ?").run(JSON.stringify(existing), localCall.id);
    emitEvent(client.id, "call.updated", { call: hydrateCall(db.prepare("SELECT * FROM calls WHERE id = ?").get(localCall.id)) });
  }

  if (type === "end-of-call-report" && localCall) {
    const dur = Math.round(msg.durationSeconds || msg.durationMs / 1000 || 0);
    const summary = msg.summary || msg.analysis?.summary || localCall.summary || "Call completed.";
    const rec = msg.recordingUrl || msg.artifact?.recordingUrl || "";
    const cost = Number(msg.cost || 0);
    const endedReason = String(msg.endedReason || "").toLowerCase();
    let outcome = localCall.outcome;
    if (!outcome) {
      if (endedReason.includes("voicemail")) outcome = "voicemail";
      else if (endedReason.includes("no-answer") || endedReason.includes("busy")) outcome = "no-answer";
      else outcome = "answered";
    }
    const msgs = msg.artifact?.messages || msg.messages;
    const transcriptJson = Array.isArray(msgs)
      ? JSON.stringify(
          msgs
            .filter((m) => (m.role === "assistant" || m.role === "user" || m.role === "bot") && m.message)
            .map((m) => ({ from: m.role === "user" ? "patient" : "agent", text: m.message }))
        )
      : localCall.transcript_json;

    db.prepare(`
      UPDATE calls SET status = 'done', outcome = ?, duration_sec = ?, cost_estimate = ?, summary = ?, recording_url = ?, transcript_json = ?, ended_at = datetime('now')
      WHERE id = ?
    `).run(outcome, dur, cost, summary, rec, transcriptJson, localCall.id);

    const fresh = hydrateCall(db.prepare("SELECT * FROM calls WHERE id = ?").get(localCall.id));
    emitEvent(client.id, "call.updated", { call: fresh });
    deliverClientWebhook(client, "call.completed", fresh).catch(() => {});
  }

  return { status: 200, body: { ok: true } };
}

async function executeTool(client, meta, providerCall, name, args) {
  const phone = args.patientPhone || args.phone || providerCall?.customer?.number || "";
  if (name === "check_availability") {
    const slots = await checkCalendarSlots(client);
    return `Open slots: ${slots.slice(0, 4).map((s) => `${s.label} (${s.doctor})`).join("; ")}. Offer at most two.`;
  }
  if (name === "book_appointment") {
    const appt = await bookAppointment(client, {
      patientId: meta.patientId || null,
      callId: meta.callId || null,
      patientName: args.patientName || providerCall?.customer?.name || "Patient",
      patientPhone: phone,
      doctor: args.doctor,
      reason: args.reason || "Appointment",
      slotLabel: args.slotLabel || "Confirmed slot",
      slotIso: args.slotIso || "",
      source: providerCall?.type === "inboundPhoneCall" ? "ai_inbound" : "ai_outbound",
    });
    return `Booked appointment ${appt.id} for ${appt.slot_label} with ${appt.doctor}. Confirmation SMS sent.`;
  }
  if (name === "request_callback") {
    if (meta.callId) db.prepare("UPDATE calls SET outcome = 'callback' WHERE id = ?").run(meta.callId);
    if (meta.patientId) db.prepare("UPDATE patients SET status = 'callback' WHERE id = ?").run(meta.patientId);
    return `Callback noted for ${args.preferredTime || "later"}.`;
  }
  if (name === "send_sms_link") {
    if (meta.callId) db.prepare("UPDATE calls SET outcome = 'sms' WHERE id = ?").run(meta.callId);
    const link = client.booking_link || client.website || "our front desk";
    await sendSms(client, phone, `Hi from ${client.name}! Pick a convenient time here: ${link}`);
    return `SMS booking link sent to ${phone}.`;
  }
  if (name === "opt_out_dnc") {
    if (phone) {
      db.prepare("INSERT OR IGNORE INTO dnc_numbers (id, client_id, phone, reason) VALUES (?, ?, ?, ?)")
        .run(uid("dnc"), client.id, phone, args.reason || "Opted out on call");
    }
    if (meta.callId) db.prepare("UPDATE calls SET outcome = 'declined' WHERE id = ?").run(meta.callId);
    if (meta.patientId) db.prepare("UPDATE patients SET status = 'dnc' WHERE id = ?").run(meta.patientId);
    return `Number added to do-not-call list.`;
  }
  return "OK";
}
