import { config } from "../config.js";
import { decryptSecret } from "../crypto.js";
import { db, hydrateCall } from "../db.js";
import { emitEvent } from "../events.js";
import { deliverClientWebhook } from "../integrations.js";

function keyFor(client, master) {
  if (!client.use_master_key && client.provider_api_key_enc) {
    return decryptSecret(client.provider_api_key_enc);
  }
  return master || decryptSecret(client.provider_api_key_enc);
}

/* =========================== RETELL AI =========================== */

export async function startRetellOutboundCall({ client, patient, call }) {
  const apiKey = keyFor(client, config.providers.retell.apiKey);
  if (!apiKey) throw new Error("Missing Retell API key.");
  if (!client.phone_number) throw new Error("Missing clinic 'From' phone number.");

  const res = await fetch("https://api.retellai.com/v2/create-phone-call", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from_number: client.phone_number,
      to_number: call.to_number,
      override_agent_id: client.assistant_id || undefined,
      retell_llm_dynamic_variables: {
        patient_name: patient?.name || "there",
        clinic_name: client.name,
        reason: patient?.reason || "your appointment",
        detail: patient?.detail || "",
        preferred_slot: patient?.preferred_slot || "",
      },
      metadata: { clientId: client.id, callId: call.id, patientId: patient?.id || "" },
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.message || `Retell error (${res.status})`);
  return { providerCallId: json.call_id || "" };
}

export async function handleRetellWebhook(req, client) {
  const { event, call: rc } = req.body || {};
  if (!rc) return { status: 200, body: { ok: true } };
  const callId = rc.metadata?.callId;
  const local = callId
    ? db.prepare("SELECT * FROM calls WHERE id = ?").get(callId)
    : db.prepare("SELECT * FROM calls WHERE provider_call_id = ?").get(rc.call_id || "");
  if (!local) return { status: 200, body: { ok: true } };

  if (event === "call_started") {
    db.prepare("UPDATE calls SET status = 'connected', started_at = datetime('now') WHERE id = ?").run(local.id);
  } else if (event === "call_ended" || event === "call_analyzed") {
    const dur = Math.round((rc.duration_ms || 0) / 1000);
    const summary = rc.call_analysis?.call_summary || local.summary || "Retell call completed.";
    const booked = Boolean(rc.call_analysis?.custom_analysis_data?.booked);
    const outcome = local.outcome || (booked ? "booked" : rc.disconnection_reason === "voicemail_reached" ? "voicemail" : "answered");
    db.prepare(`
      UPDATE calls SET status = 'done', outcome = ?, duration_sec = ?, summary = ?, recording_url = ?, ended_at = datetime('now')
      WHERE id = ?
    `).run(outcome, dur, summary, rc.recording_url || local.recording_url, local.id);
    const fresh = hydrateCall(db.prepare("SELECT * FROM calls WHERE id = ?").get(local.id));
    deliverClientWebhook(client, "call.completed", fresh).catch(() => {});
  }
  emitEvent(client.id, "call.updated", { call: hydrateCall(db.prepare("SELECT * FROM calls WHERE id = ?").get(local.id)) });
  return { status: 200, body: { ok: true } };
}

/* ========================= TWILIO DIRECT ========================= */

export async function startTwilioOutboundCall({ client, call, publicBaseUrl }) {
  const sid = keyFor(client, config.providers.twilio.accountSid);
  const tok = decryptSecret(client.provider_secret_enc) || config.providers.twilio.authToken;
  const from = client.phone_number || config.providers.twilio.fromNumber;
  if (!sid || !tok || !from) {
    throw new Error("Missing Twilio Account SID, Auth Token, or From phone number.");
  }

  const form = new URLSearchParams({
    To: call.to_number,
    From: from,
    Url: `${publicBaseUrl}/api/webhooks/twilio/${client.slug}/voice?callId=${encodeURIComponent(call.id)}`,
    StatusCallback: `${publicBaseUrl}/api/webhooks/twilio/${client.slug}/status?callId=${encodeURIComponent(call.id)}`,
    StatusCallbackEvent: "initiated ringing answered completed",
    Record: client.guardrails?.recording ? "true" : "false",
  });

  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Calls.json`, {
    method: "POST",
    headers: {
      Authorization: "Basic " + Buffer.from(`${sid}:${tok}`).toString("base64"),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: form.toString(),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.message || `Twilio error (${res.status})`);
  return { providerCallId: json.sid || "" };
}

function escapeXml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function buildTwilioReply(client, speechText) {
  if (!config.providers.openai.apiKey) {
    return `Thank you! I've noted that for ${client.name}. Our team will send you a confirmation SMS shortly.`;
  }
  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${config.providers.openai.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: config.providers.openai.model || "gpt-4o-mini",
        max_tokens: 110,
        messages: [
          { role: "system", content: client.system_prompt + "\nKeep response under 2 short spoken sentences." },
          { role: "user", content: speechText },
        ],
      }),
    });
    const json = await res.json();
    return json.choices?.[0]?.message?.content?.trim() || "Could you please repeat that?";
  } catch {
    return "Sorry, I had trouble hearing that. Could you repeat?";
  }
}

export function buildTwimlGather({ say, actionUrl }) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Gather input="speech" speechTimeout="auto" action="${escapeXml(actionUrl)}" method="POST">
    <Say voice="Polly.Aditi">${escapeXml(say)}</Say>
  </Gather>
  <Say voice="Polly.Aditi">I didn't catch a response. Goodbye!</Say>
</Response>`;
}
