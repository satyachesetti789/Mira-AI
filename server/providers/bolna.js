// Bolna AI — Primary India Voice AI Adapter (https://api.bolna.ai)
// Supports Bolna default +91 numbers (instant Day-1 testing) OR dedicated Plivo/Exotel/Twilio +91 DIDs.
// Official Bolna webhook IPs: 13.203.39.153, 13.126.9.249, 13.202.133.53

import { config } from "../config.js";
import { decryptSecret } from "../crypto.js";
import { db, getClientByPhone, hydrateCall, hydrateClient, uid } from "../db.js";
import { emitEvent } from "../events.js";
import { bookAppointment, deliverClientWebhook } from "../integrations.js";

function resolveBolnaKey(client) {
  if (!client.use_master_key && client.provider_api_key_enc) {
    return decryptSecret(client.provider_api_key_enc);
  }
  return config.providers.bolna.apiKey || decryptSecret(client.provider_api_key_enc);
}

// Convert {{var}} mustache tags to Bolna's {var} format
function toBolnaPrompt(prompt) {
  return String(prompt || "").replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, "{$1}");
}

function parseBolnaTranscript(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw
      .map((m) => ({
        from: m.role === "user" || m.from === "patient" ? "patient" : "agent",
        text: String(m.content || m.text || m.message || "").trim(),
      }))
      .filter((m) => m.text);
  }
  if (typeof raw === "string") {
    return raw
      .split(/\r?\n/)
      .map((ln) => ln.trim())
      .filter(Boolean)
      .map((ln) => {
        const lower = ln.toLowerCase();
        if (lower.startsWith("user:") || lower.startsWith("patient:") || lower.startsWith("caller:")) {
          return { from: "patient", text: ln.replace(/^[^:]+:\s*/, "").trim() };
        }
        return { from: "agent", text: ln.replace(/^[^:]+:\s*/, "").trim() };
      })
      .filter((m) => m.text);
  }
  return [];
}

export async function provisionBolnaAgent(client, publicBaseUrl) {
  const apiKey = resolveBolnaKey(client);
  if (!apiKey) {
    throw new Error("Missing BOLNA_API_KEY. Add it to your host environment variables (.env) or switch to client BYO key.");
  }

  const isMulti = Array.isArray(client.languages) && client.languages.length > 1;
  const webhookUrl = `${publicBaseUrl}/api/webhooks/bolna/${client.slug}`;
  const telephony = config.providers.bolna.telephonyProvider || "plivo";

  const payload = {
    agent_config: {
      agent_name: `${client.name} - ${client.agent_name}`.slice(0, 60),
      agent_type: "other",
      agent_welcome_message:
        client.greeting_inbound ||
        `Hello, this is ${client.agent_name}, the AI receptionist from ${client.name}. How can I help you today?`,
      webhook_url: webhookUrl,
      tasks: [
        {
          task_type: "conversation",
          toolchain: {
            execution: "sequential",
            pipelines: [["transcriber", "llm", "synthesizer"]],
          },
          tools_config: {
            llm_agent: {
              agent_type: "simple_llm_agent",
              agent_flow_type: "streaming",
              llm_config: {
                agent_flow_type: "streaming",
                provider: "openai",
                family: "openai",
                model: "gpt-4o-mini",
                temperature: Number((((client.warmth || 75) / 100) * 0.5 + 0.2).toFixed(2)),
                max_tokens: 150,
              },
            },
            transcriber: {
              provider: "deepgram",
              model: "nova-2",
              language: isMulti ? "multi" : "en-IN",
              stream: true,
              sampling_rate: 8000,
              encoding: "linear16",
              endpointing: 250,
            },
            synthesizer: {
              provider: "sarvam",
              provider_config: {
                voice: client.voice_id === "arjun" || client.voice_id === "kabir" ? "arvind" : "meera",
                language: isMulti ? "hi-IN" : "en-IN",
                model: "bulbul:v2",
              },
              stream: true,
              buffer_size: 150,
              audio_format: "wav",
            },
            input: { provider: telephony, format: "wav" },
            output: { provider: telephony, format: "wav" },
          },
          task_config: {
            hangup_after_silence: 10,
            incremental_delay: 400,
            number_of_words_for_interruption: 2,
            call_terminate: 240,
            backchanneling: false,
            voicemail: Boolean(client.guardrails?.voicemail),
          },
        },
        {
          task_type: "summarization",
          tools_config: {
            llm_agent: {
              provider: "openai",
              model: "gpt-4o-mini",
            },
          },
          toolchain: { execution: "sequential", pipelines: [["llm"]] },
        },
        {
          task_type: "extraction",
          tools_config: {
            llm_agent: {
              provider: "openai",
              model: "gpt-4o-mini",
            },
          },
          toolchain: { execution: "sequential", pipelines: [["llm"]] },
          task_config: {
            extraction_details:
              'Return JSON with keys: "booked" (boolean), "slot_label" (string, e.g. "Tue · 10:00 AM"), "doctor" (string), "callback_requested" (boolean), "opt_out" (boolean), "sms_requested" (boolean), "patient_name" (string).',
          },
        },
      ],
    },
    agent_prompts: {
      task_1: {
        system_prompt: toBolnaPrompt(client.system_prompt),
      },
    },
  };

  const isUpdate = Boolean(client.assistant_id);
  const url = isUpdate ? `https://api.bolna.ai/v2/agent/${client.assistant_id}` : "https://api.bolna.ai/v2/agent";
  const res = await fetch(url, {
    method: isUpdate ? "PUT" : "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      json.message ||
        json.detail ||
        `Bolna API error (${res.status}). Tip: you can also create the agent via Bolna Dashboard (Auto Build) and paste its Agent ID here.`
    );
  }

  const agentId = json.agent_id || client.assistant_id;
  db.prepare("UPDATE clients SET assistant_id = ?, updated_at = datetime('now') WHERE id = ?").run(agentId, client.id);
  return { assistantId: agentId, action: isUpdate ? "updated" : "created", webhookUrl };
}

export async function startBolnaOutboundCall({ client, patient, call }) {
  const apiKey = resolveBolnaKey(client);
  if (!apiKey) {
    throw new Error("Missing BOLNA_API_KEY. Set it in your server .env (or enter a client BYO key in Plug-In Hub).");
  }
  const agentId = client.assistant_id || config.providers.bolna.defaultAgentId;
  if (!agentId) {
    throw new Error("Missing Bolna Agent ID. Click '1-Click Sync Agent to Bolna' or paste your Agent ID from platform.bolna.ai.");
  }

  // Note: When from_phone_number is omitted, Bolna uses its built-in +91 pool for instant Day-1 testing!
  const body = {
    agent_id: agentId,
    recipient_phone_number: call.to_number,
    user_data: {
      client_id: client.id,
      client_slug: client.slug,
      call_id: call.id,
      patient_id: patient?.id || "",
      patient_name: patient?.name || call.patient_name || "there",
      clinic_name: client.name,
      doctor: (client.doctors && client.doctors[0]) || "our doctor",
      reason: patient?.reason || "your upcoming check-up",
      detail: patient?.detail || "",
      preferred_slot: patient?.preferred_slot || "tomorrow morning",
    },
  };

  if (client.phone_number && client.phone_number.trim()) {
    body.from_phone_number = client.phone_number.trim();
  }

  const res = await fetch("https://api.bolna.ai/call", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.message || json.detail || `Bolna call failed (${res.status})`);
  }
  return { providerCallId: json.execution_id || json.id || "" };
}

export async function handleBolnaWebhook(req, clientFromSlug) {
  const body = req.body || {};
  const execId = String(body.execution_id || body.id || "");
  const agentId = String(body.agent_id || "");
  const userData = body.user_data || body.context_details?.recipient_data || {};
  const tel = body.telephony_data || {};

  let client = clientFromSlug;
  if (!client && userData.client_id) {
    client = hydrateClient(db.prepare("SELECT * FROM clients WHERE id = ?").get(userData.client_id));
  }
  if (!client && agentId) {
    client = hydrateClient(db.prepare("SELECT * FROM clients WHERE assistant_id = ? LIMIT 1").get(agentId));
  }
  if (!client && tel.to_number) {
    client = getClientByPhone(tel.to_number);
  }
  if (!client) return { status: 404, body: { error: "Unknown clinic for Bolna webhook" } };

  let local = null;
  if (userData.call_id) {
    local = db.prepare("SELECT * FROM calls WHERE id = ? AND client_id = ?").get(userData.call_id, client.id);
  }
  if (!local && execId) {
    local = db.prepare("SELECT * FROM calls WHERE provider_call_id = ? AND client_id = ?").get(execId, client.id);
  }

  // Handle fresh inbound call automatically
  if (!local && execId) {
    const caller = tel.from_number || body.user_number || "";
    const existingPat = caller
      ? db.prepare("SELECT * FROM patients WHERE client_id = ? AND phone = ? LIMIT 1").get(client.id, caller)
      : null;
    const callId = uid("call");
    db.prepare(`
      INSERT INTO calls (id, client_id, patient_id, direction, provider, provider_call_id, mode, patient_name, from_number, to_number, status, started_at)
      VALUES (?, ?, ?, 'inbound', 'bolna', ?, 'live', ?, ?, ?, 'connected', datetime('now'))
    `).run(callId, client.id, existingPat?.id || null, execId, existingPat?.name || "Inbound caller", caller, tel.to_number || client.phone_number || "");
    local = db.prepare("SELECT * FROM calls WHERE id = ?").get(callId);
  }

  if (!local) return { status: 200, body: { ok: true } };

  const st = String(body.status || "").toLowerCase();

  if (st === "initiated" || st === "queued") {
    db.prepare("UPDATE calls SET status = 'queued' WHERE id = ?").run(local.id);
  } else if (st === "ringing") {
    db.prepare("UPDATE calls SET status = 'ringing', started_at = COALESCE(started_at, datetime('now')) WHERE id = ?").run(local.id);
  } else if (st === "in-progress") {
    db.prepare("UPDATE calls SET status = 'connected', started_at = COALESCE(started_at, datetime('now')) WHERE id = ?").run(local.id);
  } else if (st === "call-disconnected") {
    // Per Bolna docs: call-disconnected fires BEFORE finalized duration/recording/summary arrive in `completed`.
    db.prepare("UPDATE calls SET status = 'wrapping' WHERE id = ?").run(local.id);
  } else if (st === "no-answer" || st === "busy" || st === "failed" || st === "stopped" || st === "canceled") {
    const outcome = st === "failed" ? "failed" : "no-answer";
    db.prepare(`
      UPDATE calls SET status = ?, outcome = ?, error_message = ?, ended_at = datetime('now') WHERE id = ?
    `).run(st === "failed" ? "failed" : "done", outcome, body.error_message || "", local.id);
    const fresh = hydrateCall(db.prepare("SELECT * FROM calls WHERE id = ?").get(local.id));
    emitEvent(client.id, "call.updated", { call: fresh });
    deliverClientWebhook(client, "call.completed", fresh).catch(() => {});
    return { status: 200, body: { ok: true } };
  } else if (st === "completed") {
    const duration = Math.round(Number(body.conversation_duration || tel.duration || 0));
    const costUsd = Number(body.total_cost || 0) / (Number(body.total_cost || 0) > 10 ? 100 : 1);
    const costInr = costUsd > 0 ? Number((costUsd * 85).toFixed(2)) : Number((duration * 0.11).toFixed(2));
    const summary = body.summary || local.summary || "Bolna call completed.";
    const recUrl = tel.recording_url || body.recording_url || local.recording_url || "";
    const transcript = parseBolnaTranscript(body.transcript || body.conversation_transcript);
    const transcriptJson = transcript.length ? JSON.stringify(transcript) : local.transcript_json;

    let extracted = body.extracted_data || {};
    if (typeof extracted === "string") {
      try { extracted = JSON.parse(extracted); } catch { extracted = {}; }
    }

    let outcome = local.outcome || "answered";
    let bookedSlot = local.booked_slot || "";

    if (extracted.opt_out) {
      outcome = "declined";
      const phone = local.direction === "inbound" ? local.from_number : local.to_number;
      if (phone) {
        db.prepare("INSERT OR IGNORE INTO dnc_numbers (id, client_id, phone, reason) VALUES (?, ?, ?, ?)")
          .run(uid("dnc"), client.id, phone, "Opted out on Bolna call");
      }
      if (local.patient_id) db.prepare("UPDATE patients SET status = 'dnc' WHERE id = ?").run(local.patient_id);
    } else if (extracted.booked || extracted.appointment_booked) {
      outcome = "booked";
      bookedSlot = extracted.slot_label || extracted.appointment_time || "Confirmed slot";
      const already = db.prepare("SELECT 1 FROM appointments WHERE call_id = ?").get(local.id);
      if (!already) {
        await bookAppointment(client, {
          patientId: local.patient_id,
          callId: local.id,
          patientName: extracted.patient_name || local.patient_name || "Patient",
          patientPhone: local.direction === "inbound" ? local.from_number : local.to_number,
          doctor: extracted.doctor || client.doctors?.[0],
          reason: userData.reason || "Appointment",
          slotLabel: bookedSlot,
          source: local.direction === "inbound" ? "ai_inbound" : "ai_outbound",
        });
      }
    } else if (extracted.callback_requested) {
      outcome = "callback";
      if (local.patient_id) db.prepare("UPDATE patients SET status = 'callback' WHERE id = ?").run(local.patient_id);
    } else if (extracted.sms_requested) {
      outcome = "sms";
    } else if (String(body.answered_by_voice_mail || "").toLowerCase() === "true") {
      outcome = "voicemail";
    }

    db.prepare(`
      UPDATE calls SET status = 'done', outcome = ?, duration_sec = ?, cost_estimate = ?, summary = ?, recording_url = ?, transcript_json = ?, booked_slot = ?, ended_at = datetime('now')
      WHERE id = ?
    `).run(outcome, duration, costInr, summary, recUrl, transcriptJson, bookedSlot, local.id);

    const fresh = hydrateCall(db.prepare("SELECT * FROM calls WHERE id = ?").get(local.id));
    emitEvent(client.id, "call.updated", { call: fresh });
    deliverClientWebhook(client, "call.completed", fresh).catch(() => {});
    return { status: 200, body: { ok: true } };
  }

  emitEvent(client.id, "call.updated", { call: hydrateCall(db.prepare("SELECT * FROM calls WHERE id = ?").get(local.id)) });
  return { status: 200, body: { ok: true } };
}
