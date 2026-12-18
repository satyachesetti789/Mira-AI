import { db, getClientByIdOrSlug, hydrateCall, normalizePhone, uid } from "./db.js";
import { emitEvent } from "./events.js";
import { isWithinCallingWindow } from "./integrations.js";
import { dispatchOutboundCall, runMockCall } from "./providers/index.js";

const activePublicUrls = new Map(); // campaignId -> publicBaseUrl

function isDnc(clientId, phone) {
  const norm = normalizePhone(phone);
  if (!norm) return false;
  return Boolean(db.prepare("SELECT 1 FROM dnc_numbers WHERE client_id = ? AND phone = ?").get(clientId, norm));
}

export function refreshCampaignCounters(campaignId) {
  if (!campaignId) return;
  const total = db.prepare("SELECT COUNT(*) as c FROM calls WHERE campaign_id = ?").get(campaignId).c;
  const done = db.prepare("SELECT COUNT(*) as c FROM calls WHERE campaign_id = ? AND status IN ('done','failed')").get(campaignId).c;
  const booked = db.prepare("SELECT COUNT(*) as c FROM calls WHERE campaign_id = ? AND outcome = 'booked'").get(campaignId).c;
  const camp = db.prepare("SELECT * FROM campaigns WHERE id = ?").get(campaignId);
  if (!camp) return;

  let status = camp.status;
  let completedAt = camp.completed_at;
  if (status === "running" && total > 0 && done >= total) {
    status = "completed";
    completedAt = new Date().toISOString();
  }
  db.prepare(`
    UPDATE campaigns SET total_count = ?, completed_count = ?, booked_count = ?, status = ?, completed_at = ?
    WHERE id = ?
  `).run(total, done, booked, status, completedAt, campaignId);

  const updated = db.prepare("SELECT * FROM campaigns WHERE id = ?").get(campaignId);
  emitEvent(camp.client_id, "campaign.updated", { campaign: updated });
  return updated;
}

export async function tickCampaignQueue(campaignId) {
  const camp = db.prepare("SELECT * FROM campaigns WHERE id = ?").get(campaignId);
  if (!camp || camp.status !== "running") return;

  const client = getClientByIdOrSlug(camp.client_id);
  if (!client || client.status === "paused") return;

  const inFlight = db
    .prepare("SELECT COUNT(*) as c FROM calls WHERE campaign_id = ? AND status IN ('ringing','connected','wrapping')")
    .get(campaignId).c;

  const slotsAvailable = Math.max(0, (camp.concurrency || 3) - inFlight);
  if (slotsAvailable === 0) {
    refreshCampaignCounters(campaignId);
    return;
  }

  const queued = db
    .prepare("SELECT * FROM calls WHERE campaign_id = ? AND status = 'queued' ORDER BY created_at ASC LIMIT ?")
    .all(campaignId, slotsAvailable);

  if (queued.length === 0) {
    refreshCampaignCounters(campaignId);
    return;
  }

  const baseUrl = activePublicUrls.get(campaignId) || "";

  for (const call of queued) {
    const patient = call.patient_id
      ? db.prepare("SELECT * FROM patients WHERE id = ?").get(call.patient_id)
      : null;

    // Mark ringing immediately to avoid duplicate dispatch
    db.prepare("UPDATE calls SET status = 'ringing', started_at = datetime('now') WHERE id = ?").run(call.id);
    if (patient) {
      db.prepare("UPDATE patients SET attempts = attempts + 1, updated_at = datetime('now') WHERE id = ?").run(patient.id);
    }
    emitEvent(client.id, "call.updated", { call: hydrateCall(db.prepare("SELECT * FROM calls WHERE id = ?").get(call.id)) });

    try {
      const result = await dispatchOutboundCall({
        client,
        patient,
        call,
        smsFallback: Boolean(camp.sms_fallback),
        publicBaseUrl: baseUrl,
        onComplete: () => {
          refreshCampaignCounters(campaignId);
          setTimeout(() => tickCampaignQueue(campaignId), 350);
        },
      });
      db.prepare("UPDATE calls SET provider = ?, provider_call_id = ? WHERE id = ?")
        .run(result.provider, result.providerCallId || "", call.id);
    } catch (err) {
      db.prepare("UPDATE calls SET status = 'failed', outcome = 'failed', error_message = ?, ended_at = datetime('now') WHERE id = ?")
        .run(String(err?.message || err).slice(0, 300), call.id);
      emitEvent(client.id, "call.updated", { call: hydrateCall(db.prepare("SELECT * FROM calls WHERE id = ?").get(call.id)) });
      refreshCampaignCounters(campaignId);
    }
  }
}

export async function launchCampaign(client, opts, publicBaseUrl) {
  const {
    name = `Recall drive · ${new Date().toLocaleDateString()}`,
    segment = "all",
    concurrency = 3,
    maxAttempts = 3,
    smsFallback = true,
    ignoreWindow = false,
    limit = 50,
    includeCalled = false,
  } = opts || {};

  if (client.mode === "live" && !ignoreWindow && !isWithinCallingWindow(client)) {
    throw new Error(
      `Outside clinic calling window (${client.calling_window_start}–${client.calling_window_end} ${client.timezone}). Toggle "Override window" to dial anyway.`
    );
  }

  const statuses = includeCalled ? ["pending", "callback", "called"] : ["pending", "callback"];
  const ph = statuses.map(() => "?").join(",");
  const rows =
    segment === "all"
      ? db.prepare(`SELECT * FROM patients WHERE client_id = ? AND status IN (${ph}) ORDER BY created_at ASC LIMIT ?`).all(client.id, ...statuses, limit)
      : db.prepare(`SELECT * FROM patients WHERE client_id = ? AND segment = ? AND status IN (${ph}) ORDER BY created_at ASC LIMIT ?`).all(client.id, segment, ...statuses, limit);

  const eligible = rows.filter((p) => !isDnc(client.id, p.phone));
  if (eligible.length === 0) {
    throw new Error("No eligible patients found (either none match this segment/status, or all are on the DNC list).");
  }

  const campaignId = uid("cmp");
  db.prepare(`
    INSERT INTO campaigns (id, client_id, name, segment, status, concurrency, max_attempts, sms_fallback, ignore_window, total_count, started_at)
    VALUES (?, ?, ?, ?, 'running', ?, ?, ?, ?, ?, datetime('now'))
  `).run(campaignId, client.id, name, segment, Math.min(10, Math.max(1, Number(concurrency) || 3)), maxAttempts, smsFallback ? 1 : 0, ignoreWindow ? 1 : 0, eligible.length);

  const insertCall = db.prepare(`
    INSERT INTO calls (id, client_id, campaign_id, patient_id, direction, provider, mode, patient_name, from_number, to_number, status)
    VALUES (?, ?, ?, ?, 'outbound', ?, ?, ?, ?, ?, 'queued')
  `);
  const effectiveProvider = client.mode === "sandbox" ? "mock" : client.voice_provider || "mock";

  for (const p of eligible) {
    insertCall.run(uid("call"), client.id, campaignId, p.id, effectiveProvider, client.mode, p.name, client.phone_number || "", normalizePhone(p.phone));
  }

  activePublicUrls.set(campaignId, publicBaseUrl);
  const campaign = db.prepare("SELECT * FROM campaigns WHERE id = ?").get(campaignId);
  emitEvent(client.id, "campaign.updated", { campaign });

  // Kick off async
  setTimeout(() => tickCampaignQueue(campaignId), 100);
  return { campaign, queuedCount: eligible.length, skippedDnc: rows.length - eligible.length };
}

export async function startSingleCall(client, { patientId, name, phone, reason = "Check-up due", detail = "", preferredSlot = "" }, publicBaseUrl) {
  let patient = patientId ? db.prepare("SELECT * FROM patients WHERE id = ? AND client_id = ?").get(patientId, client.id) : null;
  const targetPhone = normalizePhone(patient?.phone || phone, client.currency === "USD" ? "+1" : "+91");
  if (!targetPhone) throw new Error("A valid phone number is required.");
  if (isDnc(client.id, targetPhone)) {
    throw new Error(`${targetPhone} is on this clinic's Do-Not-Call list.`);
  }

  if (!patient) {
    patient = {
      id: null,
      name: name || "Test Patient",
      phone: targetPhone,
      segment: "inbound_lead",
      reason,
      detail,
      preferred_slot: preferredSlot,
    };
  }

  const effectiveProvider = client.mode === "sandbox" ? "mock" : client.voice_provider || "mock";
  const callId = uid("call");
  db.prepare(`
    INSERT INTO calls (id, client_id, patient_id, direction, provider, mode, patient_name, from_number, to_number, status, started_at)
    VALUES (?, ?, ?, 'outbound', ?, ?, ?, ?, ?, 'queued', datetime('now'))
  `).run(callId, client.id, patient.id, effectiveProvider, client.mode, patient.name, client.phone_number || "", targetPhone);

  const call = db.prepare("SELECT * FROM calls WHERE id = ?").get(callId);
  emitEvent(client.id, "call.updated", { call: hydrateCall(call) });

  try {
    const result = await dispatchOutboundCall({
      client,
      patient,
      call,
      smsFallback: true,
      publicBaseUrl,
    });
    db.prepare("UPDATE calls SET provider = ?, provider_call_id = ? WHERE id = ?").run(result.provider, result.providerCallId || "", callId);
    return hydrateCall(db.prepare("SELECT * FROM calls WHERE id = ?").get(callId));
  } catch (err) {
    db.prepare("UPDATE calls SET status = 'failed', outcome = 'failed', error_message = ?, ended_at = datetime('now') WHERE id = ?")
      .run(String(err?.message || err).slice(0, 300), callId);
    emitEvent(client.id, "call.updated", { call: hydrateCall(db.prepare("SELECT * FROM calls WHERE id = ?").get(callId)) });
    throw err;
  }
}

export async function simulateInboundCall(client, { callerName = "Rohan Das", callerPhone = "+919848099112", reason = "New dental consultation" } = {}) {
  const norm = normalizePhone(callerPhone, client.currency === "USD" ? "+1" : "+91");
  const patientId = uid("pat");
  db.prepare(`
    INSERT INTO patients (id, client_id, name, phone, segment, reason, source, status)
    VALUES (?, ?, ?, ?, 'inbound_lead', ?, 'inbound', 'pending')
  `).run(patientId, client.id, callerName, norm, reason);
  const patient = db.prepare("SELECT * FROM patients WHERE id = ?").get(patientId);

  const callId = uid("call");
  db.prepare(`
    INSERT INTO calls (id, client_id, patient_id, direction, provider, mode, patient_name, from_number, to_number, status, started_at)
    VALUES (?, ?, ?, 'inbound', 'mock', 'sandbox', ?, ?, ?, 'ringing', datetime('now'))
  `).run(callId, client.id, patientId, callerName, norm, client.phone_number || "");
  const call = db.prepare("SELECT * FROM calls WHERE id = ?").get(callId);
  emitEvent(client.id, "call.updated", { call: hydrateCall(call) });

  await runMockCall({ client, patient, call, direction: "inbound", smsFallback: true });
  return hydrateCall(db.prepare("SELECT * FROM calls WHERE id = ?").get(callId));
}
