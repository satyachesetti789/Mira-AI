import { db, hydrateCall, uid } from "../db.js";
import { emitEvent } from "../events.js";
import { bookAppointment, checkCalendarSlots, deliverClientWebhook } from "../integrations.js";

function pickOutcome(segment, smsFallback) {
  const rates = { overdue: 0.54, cancelled: 0.45, noshow: 0.38, treatment: 0.44, inbound_lead: 0.68 };
  const b = rates[segment] || 0.48;
  const r = Math.random();
  if (r < b) return "booked";
  if (r < b + 0.16) return "callback";
  if (r < b + 0.16 + (smsFallback ? 0.14 : 0.04)) return "sms";
  if (r < b + 0.37) return "voicemail";
  if (r < b + 0.43) return "declined";
  return "no-answer";
}

function buildSimulatedLines(client, patient, outcome, slot, direction) {
  const first = (patient?.name || "there").split(" ")[0];
  const agent = client.agent_name || "Mira";
  const clinic = client.name;
  const doctor = (client.doctors && client.doctors[0]) || "the doctor";
  const reason = patient?.reason || "your check-up";

  if (direction === "inbound") {
    return [
      { from: "agent", text: `Thank you for calling ${clinic}. This is ${agent}, our AI receptionist. How can I help you today?` },
      { from: "patient", text: `Hi, this is ${first}. I wanted to book an appointment for ${reason.toLowerCase()}.` },
      { from: "agent", text: `Happy to help, ${first}! I have ${slot} open with ${doctor}. Would that work for you?` },
      { from: "patient", text: "Yes, that's perfect. Please book it." },
      { from: "agent", text: `All set — you're confirmed for ${slot} with ${doctor}. I'll send a confirmation SMS right away.` },
    ];
  }

  const open = {
    from: "agent",
    text: `Hi ${first}, this is ${agent}, the AI assistant calling from ${clinic}. I'm reaching out about ${reason.toLowerCase()}. Do you have a quick minute?`,
  };

  switch (outcome) {
    case "booked":
      return [
        open,
        { from: "patient", text: "Sure, I've actually been meaning to schedule that." },
        { from: "agent", text: `Wonderful! I have ${slot} available with ${doctor}. Shall I hold that slot for you?` },
        { from: "patient", text: "Yes, please lock it in." },
        { from: "agent", text: `Done — booked for ${slot}. You'll get an SMS confirmation shortly. Anything else I can help with?` },
        { from: "patient", text: "Nothing else, thanks for calling!" },
      ];
    case "callback":
      return [
        open,
        { from: "patient", text: "I'm tied up right now — could you call me back tomorrow morning?" },
        { from: "agent", text: "Of course! I've scheduled a callback for tomorrow morning. Have a great day!" },
      ];
    case "sms":
      return [
        open,
        { from: "patient", text: "I can't talk at the moment. Can you text me the booking link?" },
        { from: "agent", text: "Absolutely — I'm texting you two open slots and our one-tap booking link now." },
      ];
    case "voicemail":
      return [
        { from: "agent", text: `Hi ${first}, this is ${agent} from ${clinic} leaving a friendly reminder about ${reason.toLowerCase()}. I'll send a quick text with open times, or feel free to call us back anytime!` },
      ];
    case "declined":
      return [
        open,
        { from: "patient", text: "Thanks, I've already visited another clinic. Please remove me from follow-up calls." },
        { from: "agent", text: "Understood — I've added your number to our do-not-call list right away. Take care!" },
      ];
    default:
      return [];
  }
}

function summarize(patient, outcome, slot) {
  const name = patient?.name || "Caller";
  switch (outcome) {
    case "booked":
      return `${name} confirmed and booked for ${slot}. SMS confirmation & calendar writeback triggered.`;
    case "callback":
      return `${name} was busy and requested a callback tomorrow morning. Marked for retry.`;
    case "sms":
      return `${name} preferred texting. Booking link + two open slots sent via SMS fallback.`;
    case "voicemail":
      return `Reached voicemail for ${name}. Friendly message left + SMS fallback sent.`;
    case "declined":
      return `${name} opted out of calls. Automatically suppressed in client DNC list.`;
    default:
      return `No answer after 30s ring. Logged attempt for next calling window.`;
  }
}

export async function runMockCall({ client, patient, call, smsFallback = true, direction = "outbound", onComplete }) {
  const slots = await checkCalendarSlots(client);
  const chosenSlot = patient?.preferred_slot || slots[0]?.label || "Tue · 10:00 AM";
  const outcome = direction === "inbound" ? "booked" : pickOutcome(patient?.segment || "overdue", smsFallback);
  const lines = buildSimulatedLines(client, patient, outcome, chosenSlot, direction);

  const callExists = () => Boolean(db.prepare("SELECT 1 FROM calls WHERE id = ?").get(call.id));

  const updateCall = (fields) => {
    if (!callExists()) return null;
    const keys = Object.keys(fields);
    const sets = keys.map((k) => `${k} = @${k}`).join(", ");
    db.prepare(`UPDATE calls SET ${sets} WHERE id = @id`).run({ ...fields, id: call.id });
    const fresh = hydrateCall(db.prepare("SELECT * FROM calls WHERE id = ?").get(call.id));
    if (fresh) emitEvent(client.id, "call.updated", { call: fresh });
    return fresh;
  };

  // Ringing
  setTimeout(() => {
    updateCall({ status: "ringing", started_at: new Date().toISOString() });
  }, 450);

  if (outcome === "no-answer") {
    setTimeout(() => {
      const doneCall = updateCall({
        status: "done",
        outcome: "no-answer",
        duration_sec: 0,
        cost_estimate: 0,
        summary: summarize(patient, "no-answer", ""),
        ended_at: new Date().toISOString(),
      });
      if (!doneCall) return;
      if (patient) {
        db.prepare("UPDATE patients SET status = 'called', updated_at = datetime('now') WHERE id = ?").run(patient.id);
      }
      deliverClientWebhook(client, "call.completed", doneCall).catch(() => {});
      onComplete?.(doneCall);
    }, 2600);
    return { providerCallId: `sim_${call.id}` };
  }

  // Connected + progressive transcript streaming
  setTimeout(() => {
    updateCall({ status: "connected", transcript_json: JSON.stringify(lines.slice(0, 1)), duration_sec: 12 });
  }, 1600);

  lines.slice(1).forEach((_, idx) => {
    setTimeout(() => {
      updateCall({
        status: "connected",
        transcript_json: JSON.stringify(lines.slice(0, idx + 2)),
        duration_sec: 12 + (idx + 1) * 14,
      });
    }, 1600 + (idx + 1) * 950);
  });

  const finishAt = 1600 + lines.length * 950 + 600;
  setTimeout(async () => {
    if (!callExists()) return;
    const duration = Math.max(25, lines.length * 14 + Math.floor(Math.random() * 18));
    const cost = client.currency === "USD" ? Number((duration * 0.002).toFixed(2)) : Number((duration * 0.11).toFixed(2));
    const summary = summarize(patient, outcome, chosenSlot);

    if (outcome === "booked") {
      await bookAppointment(client, {
        patientId: patient?.id,
        callId: call.id,
        patientName: patient?.name || call.patient_name,
        patientPhone: patient?.phone || (direction === "inbound" ? call.from_number : call.to_number),
        reason: patient?.reason || "Check-up",
        slotLabel: chosenSlot,
        source: direction === "inbound" ? "ai_inbound" : "ai_outbound",
      });
    } else if (outcome === "declined") {
      const phone = patient?.phone || call.to_number;
      if (phone) {
        db.prepare("INSERT OR IGNORE INTO dnc_numbers (id, client_id, phone, reason) VALUES (?, ?, ?, ?)")
          .run(uid("dnc"), client.id, phone, "Opted out during AI call");
      }
      if (patient) {
        db.prepare("UPDATE patients SET status = 'dnc', updated_at = datetime('now') WHERE id = ?").run(patient.id);
      }
    } else if (outcome === "callback" && patient) {
      db.prepare("UPDATE patients SET status = 'callback', updated_at = datetime('now') WHERE id = ?").run(patient.id);
    } else if (patient) {
      db.prepare("UPDATE patients SET status = 'called', updated_at = datetime('now') WHERE id = ?").run(patient.id);
    }

    const doneCall = updateCall({
      status: "done",
      outcome,
      duration_sec: duration,
      cost_estimate: cost,
      summary,
      booked_slot: outcome === "booked" ? chosenSlot : "",
      ended_at: new Date().toISOString(),
    });

    deliverClientWebhook(client, "call.completed", doneCall).catch(() => {});
    onComplete?.(doneCall);
  }, finishAt);

  return { providerCallId: `sim_${call.id}` };
}
