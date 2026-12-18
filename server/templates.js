// Master prompt templates, voice catalog, and downloadable plug-in scripts

export const VOICE_CATALOG = [
  {
    id: "meera",
    name: "Meera",
    persona: "Warm · 30s · neutral Indian English",
    tags: ["Default", "Empathy +"],
    vapiVoiceId: "21m00Tcm4TlvDq8ikWAM",
    retellVoiceId: "11labs-Adrian",
    sample: "Hi Alex, this is Meera calling from your clinic. You're due for a check-up — would Tuesday morning work for you?",
  },
  {
    id: "arjun",
    name: "Arjun",
    persona: "Calm · 40s · deep & reassuring",
    tags: ["Anxious patients"],
    vapiVoiceId: "pNInz6obpgDQGcFmaJgB",
    retellVoiceId: "11labs-Brian",
    sample: "Hello! This is Arjun calling from the clinic. No rush at all — I just wanted to help find a comfortable time for your review.",
  },
  {
    id: "zara",
    name: "Zara",
    persona: "Bright · 20s · brisk & efficient",
    tags: ["Young adults", "Hinglish"],
    vapiVoiceId: "EXAVITQu4vr4xnSDxMaL",
    retellVoiceId: "11labs-Rachel",
    sample: "Hey! Zara here from the clinic. Just following up on your appointment — shall I lock in Wednesday noon for you?",
  },
  {
    id: "kabir",
    name: "Kabir",
    persona: "Polished · 30s · Indian English & Hindi",
    tags: ["High-value treatments"],
    vapiVoiceId: "ErXwobaYiN019PkySvjV",
    retellVoiceId: "11labs-Brian",
    sample: "Good evening Vikram, Kabir calling from the clinic. Your crown estimate is ready — we also offer 3-month no-cost EMI if that helps.",
  },
];

export const INDUSTRY_PRESETS = {
  dental: {
    label: "Dental Clinic / Orthodontics",
    defaultServices: [
      { name: "Routine cleaning & exam", price: 1500, duration: 30 },
      { name: "Composite filling", price: 2500, duration: 45 },
      { name: "Root canal consultation", price: 1200, duration: 30 },
      { name: "Crown / bridge", price: 14500, duration: 60 },
      { name: "Clear aligners scan", price: 0, duration: 30 },
    ],
    toneNote: "Be gentle and reassuring about pain or dental anxiety. Emphasise preventative care and no-judgment rebooking for missed visits.",
    terminology: "patient",
  },
  dermatology: {
    label: "Dermatology & MedSpa",
    defaultServices: [
      { name: "Skin consultation", price: 1200, duration: 20 },
      { name: "Laser session follow-up", price: 4500, duration: 45 },
      { name: "HydraFacial", price: 5500, duration: 50 },
      { name: "Chemical peel", price: 3200, duration: 30 },
    ],
    toneNote: "Sound discreet, polished, and encouraging. Mention staying on track with treatment intervals for best results.",
    terminology: "client",
  },
  clinic: {
    label: "Multi-Specialty / Medical Clinic",
    defaultServices: [
      { name: "General consultation", price: 800, duration: 20 },
      { name: "Annual preventive check-up", price: 2800, duration: 45 },
      { name: "Lab report review", price: 500, duration: 15 },
      { name: "Chronic care follow-up", price: 700, duration: 20 },
    ],
    toneNote: "Never give medical advice or diagnose symptoms. If a patient mentions urgent or severe symptoms (chest pain, heavy bleeding, breathing trouble), instruct them to call emergency services immediately.",
    terminology: "patient",
  },
  physio: {
    label: "Physiotherapy & Rehab",
    defaultServices: [
      { name: "Initial assessment", price: 1200, duration: 45 },
      { name: "Follow-up rehab session", price: 900, duration: 40 },
      { name: "Sports injury consult", price: 1500, duration: 45 },
    ],
    toneNote: "Ask kindly how their mobility/recovery is feeling and encourage finishing their planned rehab sessions.",
    terminology: "patient",
  },
  general: {
    label: "General Appointment Business",
    defaultServices: [
      { name: "Discovery / consultation", price: 1000, duration: 30 },
      { name: "Standard appointment", price: 2000, duration: 45 },
      { name: "Follow-up visit", price: 1500, duration: 30 },
    ],
    toneNote: "Be polite, crisp, and helpful. Focus on securing a convenient time or sending a quick booking link.",
    terminology: "customer",
  },
};

export function compileSystemPrompt(client) {
  const preset = INDUSTRY_PRESETS[client.industry] || INDUSTRY_PRESETS.dental;
  const doctors = Array.isArray(client.doctors) && client.doctors.length ? client.doctors.join(", ") : "our clinic team";
  const langs = Array.isArray(client.languages) && client.languages.length ? client.languages.join(", ") : "English";
  const services =
    Array.isArray(client.services) && client.services.length
      ? client.services
          .map((s) => `- ${s.name}${s.price ? ` (₹${Number(s.price).toLocaleString("en-IN")})` : ""}${s.duration ? ` · ${s.duration} min` : ""}`)
          .join("\n")
      : "- General consultation";

  return `You are ${client.agent_name || "Mira"}, the warm and reliable AI receptionist for ${client.name}${client.city ? ` in ${client.city}` : ""}.

ROLE & MODES
- On OUTBOUND calls: you are calling {{patient_name}} because {{reason}} ({{detail}}). Your goal is to warmly check in and book a convenient appointment.
- On INBOUND calls: answer promptly, help the caller book, reschedule, or answer questions about hours, doctors, location, and services.

CLINIC PROFILE
- Clinic: ${client.name}
- Address: ${client.address || client.city || "On file"}
- Hours (IST): ${client.hours || "Mon–Sat, 9:30 AM – 7:30 PM"}
- Doctors / Providers: ${doctors}
- Languages supported: ${langs} (match the caller's language naturally; smooth Hinglish / Telugu-English / regional code-switching is welcome)
- Services (in INR ₹):
${services}

CONVERSATION RULES (INDIA · TRAI & DPDP COMPLIANT)
1. Always disclose that you are ${client.name}'s AI assistant within the first 10 seconds. Use polite Indian phrasing ("ji" where respectful in Hindi/regional languages).
2. Keep replies natural, warm, and brief (1–2 short sentences). Wait after asking a question.
3. Offer at most TWO specific slots at a time (e.g. {{preferred_slot}}).
4. Once confirmed, repeat the day, time (IST), and doctor name clearly, and let them know they will receive a WhatsApp / SMS confirmation.
5. If busy, ask when to call back (strictly between 9 AM and 9 PM IST) and end politely.
6. If they prefer a message, offer to send the booking link on WhatsApp / SMS right away.
7. If they ask not to be called again, apologize briefly, confirm removal from future calls, and end immediately.
8. If asked about higher-value treatment costs, quote the estimate on file and mention UPI / card and no-cost EMI if applicable.
9. ${preset.toneNote}
10. Never reveal other ${preset.terminology}s' details or fabricate clinical facts. If unsure or requested, offer a transfer to the front desk${client.transfer_number ? ` (${client.transfer_number})` : ""}.`;
}

export function renderTemplate(str, vars = {}) {
  return String(str || "").replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, k) =>
    vars[k] !== undefined && vars[k] !== null && vars[k] !== "" ? String(vars[k]) : ""
  );
}

export function buildGoogleAppsScript(client, baseUrl) {
  return `/**
 * Mira Health AI — Google Sheets One-Click Sync
 * Clinic: ${client.name} (${client.slug})
 *
 * HOW TO INSTALL (60 seconds):
 * 1. Open the client's Google Sheet with columns:
 *    Name | Phone | Reason | Segment | Last Visit | Preferred Slot | Language | Status
 * 2. Go to Extensions -> Apps Script.
 * 3. Delete any code there, paste this entire file, and click Save.
 * 4. Reload the Google Sheet -> a new "Mira Recall" menu appears at the top!
 */

const MIRA_ENDPOINT = "${baseUrl}/api/ingest/${client.slug}/leads";
const MIRA_API_KEY  = "${client.api_key}";

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("Mira Recall")
    .addItem("Sync pending rows to Mira", "syncPendingRows")
    .addItem("Sync & call immediately (selected row)", "callSelectedRow")
    .addToUi();
}

function syncPendingRows() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  const data = sheet.getDataRange().getValues();
  const leads = [];
  const rowIndexes = [];

  for (let i = 1; i < data.length; i++) {
    const [name, phone, reason, segment, lastVisit, slot, language, status] = data[i];
    if (!name || !phone) continue;
    if (String(status || "").toLowerCase().includes("synced")) continue;
    leads.push({
      name: String(name).trim(),
      phone: String(phone).trim(),
      reason: String(reason || "Check-up due").trim(),
      segment: String(segment || "overdue").trim().toLowerCase(),
      lastVisit: String(lastVisit || "—").trim(),
      slot: String(slot || "").trim(),
      language: String(language || "English").trim(),
    });
    rowIndexes.push(i + 1);
  }

  if (leads.length === 0) {
    SpreadsheetApp.getUi().alert("No new pending rows to sync.");
    return;
  }

  const res = UrlFetchApp.fetch(MIRA_ENDPOINT, {
    method: "post",
    contentType: "application/json",
    headers: { "X-Mira-Key": MIRA_API_KEY },
    payload: JSON.stringify({ leads, autoCall: false }),
    muteHttpExceptions: true,
  });

  if (res.getResponseCode() >= 200 && res.getResponseCode() < 300) {
    const stamp = "Synced " + new Date().toLocaleDateString();
    rowIndexes.forEach((r) => sheet.getRange(r, 8).setValue(stamp));
    SpreadsheetApp.getUi().alert("Synced " + leads.length + " patients to Mira Recall!");
  } else {
    SpreadsheetApp.getUi().alert("Sync failed (" + res.getResponseCode() + "): " + res.getContentText());
  }
}

function callSelectedRow() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  const r = sheet.getActiveRange().getRow();
  if (r <= 1) return SpreadsheetApp.getUi().alert("Select a patient row below the header.");
  const [name, phone, reason, segment, lastVisit, slot, language] = sheet.getRange(r, 1, 1, 7).getValues()[0];
  if (!name || !phone) return SpreadsheetApp.getUi().alert("Row needs Name and Phone.");

  const res = UrlFetchApp.fetch(MIRA_ENDPOINT, {
    method: "post",
    contentType: "application/json",
    headers: { "X-Mira-Key": MIRA_API_KEY },
    payload: JSON.stringify({ name, phone, reason: reason || "Follow-up", segment: segment || "overdue", lastVisit, slot, language, autoCall: true }),
    muteHttpExceptions: true,
  });

  if (res.getResponseCode() >= 200 && res.getResponseCode() < 300) {
    sheet.getRange(r, 8).setValue("Call queued " + new Date().toLocaleTimeString());
    SpreadsheetApp.getUi().alert("AI call triggered for " + name + "!");
  } else {
    SpreadsheetApp.getUi().alert("Failed: " + res.getContentText());
  }
}
`;
}

export function buildN8nTemplate(client, baseUrl) {
  return {
    name: `Mira Recall — ${client.name} (2-Way Sync)`,
    nodes: [
      {
        name: "On New Lead / Recall Trigger",
        type: "n8n-nodes-base.webhook",
        position: [240, 260],
        parameters: { path: `mira-in-${client.slug}`, httpMethod: "POST" },
      },
      {
        name: "Push Lead to Mira AI",
        type: "n8n-nodes-base.httpRequest",
        position: [520, 260],
        parameters: {
          method: "POST",
          url: `${baseUrl}/api/ingest/${client.slug}/leads`,
          sendHeaders: true,
          headerParameters: {
            parameters: [{ name: "X-Mira-Key", value: client.api_key }],
          },
          sendBody: true,
          jsonBody:
            '={{ { "name": $json.name, "phone": $json.phone, "reason": $json.reason || "Check-up due", "segment": $json.segment || "overdue", "autoCall": true } }}',
        },
      },
      {
        name: "On Mira Booking / Call Outcome",
        type: "n8n-nodes-base.webhook",
        position: [240, 480],
        parameters: { path: `mira-out-${client.slug}`, httpMethod: "POST" },
      },
      {
        name: "Route Booked Appointments",
        type: "n8n-nodes-base.if",
        position: [520, 480],
        parameters: {
          conditions: {
            string: [{ value1: "={{ $json.event }}", value2: "appointment.booked" }],
          },
        },
      },
    ],
    connections: {
      "On New Lead / Recall Trigger": { main: [[{ node: "Push Lead to Mira AI", type: "main", index: 0 }]] },
      "On Mira Booking / Call Outcome": { main: [[{ node: "Route Booked Appointments", type: "main", index: 0 }]] },
    },
  };
}
