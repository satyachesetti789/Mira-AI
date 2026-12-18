import { config } from "./config.js";
import { decryptSecret, signWebhook } from "./crypto.js";
import { db, uid } from "./db.js";
import { emitEvent } from "./events.js";

export async function deliverClientWebhook(client, event, data) {
  const url = (client.pms_webhook_url || "").trim();
  if (!url) return { skipped: true };

  const body = JSON.stringify({
    event,
    client: { id: client.id, slug: client.slug, name: client.name },
    timestamp: new Date().toISOString(),
    data,
  });

  const signature = signWebhook(body, client.webhook_secret);
  let statusCode = 0;
  let ok = false;
  let responsePreview = "";

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "MiraHealthAI-Webhook/1.0",
        "X-Mira-Event": event,
        "X-Mira-Client": client.slug,
        "X-Mira-Signature": signature,
      },
      body,
      signal: controller.signal,
    });
    clearTimeout(timer);
    statusCode = res.status;
    ok = res.ok;
    responsePreview = (await res.text()).slice(0, 400);
  } catch (err) {
    responsePreview = String(err?.message || err).slice(0, 400);
  }

  const delivery = {
    id: uid("whd"),
    client_id: client.id,
    event,
    target_url: url,
    status_code: statusCode,
    ok: ok ? 1 : 0,
    response_preview: responsePreview,
    payload_preview: body.slice(0, 600),
    created_at: new Date().toISOString(),
  };

  db.prepare(`
    INSERT INTO webhook_deliveries (id, client_id, event, target_url, status_code, ok, response_preview, payload_preview)
    VALUES (@id, @client_id, @event, @target_url, @status_code, @ok, @response_preview, @payload_preview)
  `).run(delivery);

  emitEvent(client.id, "webhook.delivered", { delivery: { ...delivery, ok } });
  return { ok, statusCode, responsePreview, delivery };
}

export async function sendSms(client, to, message, vars = {}) {
  if (!to || !message) return { skipped: true };

  // MSG91 (India TRAI-DLT SMS)
  if (client.sms_provider === "msg91" && config.providers.msg91.authKey && config.providers.msg91.templateId && client.mode === "live") {
    try {
      const mobile = String(to).replace(/\D/g, "");
      const res = await fetch("https://control.msg91.com/api/v5/flow/", {
        method: "POST",
        headers: { authkey: config.providers.msg91.authKey, "Content-Type": "application/json" },
        body: JSON.stringify({
          template_id: config.providers.msg91.templateId,
          short_url: "0",
          recipients: [{ mobiles: mobile, ...vars }],
        }),
      });
      const json = await res.json().catch(() => ({}));
      return { ok: res.ok && json.type === "success", provider: "msg91", response: json };
    } catch (err) {
      return { ok: false, provider: "msg91", error: String(err?.message || err) };
    }
  }

  // Twilio SMS if configured
  const sid = config.providers.twilio.accountSid;
  const tok = config.providers.twilio.authToken;
  const from = client.phone_number || config.providers.twilio.fromNumber;

  if (client.sms_provider === "twilio" && sid && tok && from && client.mode === "live") {
    try {
      const form = new URLSearchParams({ To: to, From: from, Body: message });
      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
        method: "POST",
        headers: {
          Authorization: "Basic " + Buffer.from(`${sid}:${tok}`).toString("base64"),
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: form.toString(),
      });
      const json = await res.json().catch(() => ({}));
      return { ok: res.ok, provider: "twilio", sid: json.sid, error: json.message };
    } catch (err) {
      return { ok: false, provider: "twilio", error: String(err?.message || err) };
    }
  }

  if (client.sms_provider === "webhook" && client.sms_webhook_url) {
    try {
      const res = await fetch(client.sms_webhook_url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ client: client.slug, to, message }),
      });
      return { ok: res.ok, provider: "webhook", status: res.status };
    } catch (err) {
      return { ok: false, provider: "webhook", error: String(err?.message || err) };
    }
  }

  return { ok: true, provider: "simulated", note: "SMS simulated in sandbox mode" };
}

export async function checkCalendarSlots(client) {
  const doctors = Array.isArray(client.doctors) && client.doctors.length ? client.doctors : ["Primary Doctor"];
  const calKey = decryptSecret(client.calendar_api_key_enc) || config.providers.calcom.apiKey;

  // Attempt live Cal.com v1 availability if configured
  if (client.calendar_provider === "calcom" && calKey && client.calendar_event_type_id) {
    try {
      const start = new Date();
      const end = new Date(Date.now() + 5 * 86400000);
      const url = `https://api.cal.com/v1/slots?apiKey=${encodeURIComponent(calKey)}&eventTypeId=${encodeURIComponent(
        client.calendar_event_type_id
      )}&startTime=${encodeURIComponent(start.toISOString())}&endTime=${encodeURIComponent(end.toISOString())}&timeZone=${encodeURIComponent(
        client.timezone || "Asia/Kolkata"
      )}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        const flat = [];
        for (const daySlots of Object.values(data.slots || {})) {
          for (const s of daySlots) {
            const dt = new Date(s.time);
            flat.push({
              iso: s.time,
              label: dt.toLocaleString("en-US", {
                weekday: "short",
                hour: "numeric",
                minute: "2-digit",
                timeZone: client.timezone || "Asia/Kolkata",
              }).replace(",", " ·"),
              doctor: doctors[0],
              source: "calcom",
            });
            if (flat.length >= 6) break;
          }
          if (flat.length >= 6) break;
        }
        if (flat.length) return flat;
      }
    } catch {
      // fall through to internal slots
    }
  }

  // Internal slot generator excluding already-booked slots
  const taken = new Set(
    db
      .prepare("SELECT slot_label FROM appointments WHERE client_id = ? AND status = 'confirmed'")
      .all(client.id)
      .map((r) => r.slot_label)
  );
  const candidates = [
    "Mon · 10:00 AM",
    "Mon · 4:00 PM",
    "Tue · 9:30 AM",
    "Tue · 10:00 AM",
    "Tue · 5:30 PM",
    "Wed · 11:00 AM",
    "Wed · 3:30 PM",
    "Thu · 10:30 AM",
    "Thu · 5:00 PM",
    "Fri · 11:15 AM",
    "Fri · 4:30 PM",
    "Sat · 10:00 AM",
  ];
  return candidates
    .filter((s) => !taken.has(s))
    .slice(0, 6)
    .map((label, idx) => ({
      iso: "",
      label,
      doctor: doctors[idx % doctors.length],
      source: "internal",
    }));
}

export async function bookAppointment(client, { patientId, callId, patientName, patientPhone, doctor, reason, slotLabel, slotIso, source = "ai_outbound", notes = "" }) {
  const chosenDoctor = doctor || (Array.isArray(client.doctors) && client.doctors[0]) || "Clinic Doctor";
  const chosenSlot = slotLabel || "Next available slot";
  let externalSyncStatus = "internal";
  let externalBookingId = "";

  // Attempt Cal.com booking if iso timestamp + credentials are available
  const calKey = decryptSecret(client.calendar_api_key_enc) || config.providers.calcom.apiKey;
  if (client.calendar_provider === "calcom" && calKey && client.calendar_event_type_id && slotIso) {
    try {
      const res = await fetch(`https://api.cal.com/v1/bookings?apiKey=${encodeURIComponent(calKey)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventTypeId: Number(client.calendar_event_type_id),
          start: slotIso,
          timeZone: client.timezone || "Asia/Kolkata",
          language: "en",
          responses: {
            name: patientName || "Patient",
            email: "patient@clinic.local",
            smsReminderNumber: patientPhone,
            notes: `${reason || "Appointment"} (Booked by ${client.agent_name} AI)`,
          },
          metadata: { clientId: client.id, callId: callId || "" },
        }),
      });
      if (res.ok) {
        const json = await res.json();
        externalSyncStatus = "synced";
        externalBookingId = String(json.uid || json.id || "");
      } else {
        externalSyncStatus = "failed";
      }
    } catch {
      externalSyncStatus = "failed";
    }
  }

  const appt = {
    id: uid("apt"),
    client_id: client.id,
    patient_id: patientId || null,
    call_id: callId || null,
    patient_name: patientName || "Patient",
    patient_phone: patientPhone || "",
    doctor: chosenDoctor,
    reason: reason || "Check-up",
    slot_label: chosenSlot,
    status: "confirmed",
    source,
    external_sync_status: externalSyncStatus,
    external_booking_id: externalBookingId,
    notes,
  };

  db.prepare(`
    INSERT INTO appointments (id, client_id, patient_id, call_id, patient_name, patient_phone, doctor, reason, slot_label, status, source, external_sync_status, external_booking_id, notes)
    VALUES (@id, @client_id, @patient_id, @call_id, @patient_name, @patient_phone, @doctor, @reason, @slot_label, @status, @source, @external_sync_status, @external_booking_id, @notes)
  `).run(appt);

  if (patientId) {
    db.prepare("UPDATE patients SET status = 'booked', updated_at = datetime('now') WHERE id = ? AND client_id = ?").run(patientId, client.id);
  }
  if (callId) {
    db.prepare("UPDATE calls SET booked_slot = ?, outcome = 'booked' WHERE id = ? AND client_id = ?").run(chosenSlot, callId, client.id);
  }

  emitEvent(client.id, "appointment.booked", { appointment: appt });

  // Confirmation SMS (non-blocking)
  if (patientPhone) {
    sendSms(
      client,
      patientPhone,
      `Confirmed: ${appt.patient_name}, your ${appt.reason} at ${client.name} with ${chosenDoctor} is booked for ${chosenSlot}. Reply to reschedule.`
    ).catch(() => {});
  }

  // 2-way PMS / Zapier / Make webhook (non-blocking)
  deliverClientWebhook(client, "appointment.booked", appt).catch(() => {});

  return appt;
}

export function isWithinCallingWindow(client) {
  try {
    const now = new Date();
    const parts = new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: client.timezone || "Asia/Kolkata",
    }).formatToParts(now);
    const hh = Number(parts.find((p) => p.type === "hour")?.value || 12);
    const mm = Number(parts.find((p) => p.type === "minute")?.value || 0);
    const cur = hh * 60 + mm;
    const [sh, sm] = String(client.calling_window_start || "09:00").split(":").map(Number);
    const [eh, em] = String(client.calling_window_end || "20:00").split(":").map(Number);
    return cur >= sh * 60 + (sm || 0) && cur <= eh * 60 + (em || 0);
  } catch {
    return true;
  }
}
