export type ProviderId = "mock" | "vapi" | "retell" | "bolna" | "twilio";
export type SegmentId = "overdue" | "cancelled" | "noshow" | "treatment" | "inbound_lead";

export interface ServiceItem {
  name: string;
  price: number;
  duration: number;
}

export interface Client {
  id: string;
  slug: string;
  name: string;
  industry: string;
  city: string;
  address: string;
  website: string;
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  timezone: string;
  currency: "INR" | "USD";
  avg_visit_value: number;
  hours: string;
  calling_window_start: string;
  calling_window_end: string;
  doctors: string[];
  services: ServiceItem[];
  languages: string[];

  status: "active" | "paused" | "onboarding";
  mode: "sandbox" | "live";
  agent_name: string;
  voice_id: string;
  provider_voice_id: string;
  system_prompt: string;
  greeting_inbound: string;
  warmth: number;
  pace: number;
  persistence: number;
  guardrails: {
    voicemail: boolean;
    handoff: boolean;
    summary: boolean;
    multilingual: boolean;
    recording: boolean;
    insurance: boolean;
  };

  voice_provider: ProviderId;
  use_master_key: boolean;
  has_provider_api_key?: boolean;
  provider_api_key_masked?: string;
  has_provider_secret?: boolean;
  has_calendar_api_key?: boolean;
  master_key_available?: boolean;
  phone_number: string;
  phone_number_id: string;
  assistant_id: string;
  transfer_number: string;

  calendar_provider: "internal" | "calcom" | "webhook";
  calendar_event_type_id: string;
  booking_link: string;
  pms_webhook_url: string;
  sms_provider: "none" | "msg91" | "webhook" | "twilio";
  sms_webhook_url: string;

  widget_enabled: boolean;
  widget_color: string;
  widget_position: "bottom-right" | "bottom-left";
  widget_title: string;
  widget_subtitle: string;

  api_key?: string;
  portal_token?: string;
  webhook_secret?: string;

  plan: string;
  monthly_fee: number;
  minute_limit: number;
  created_at: string;

  stats?: {
    patients: number;
    calls: number;
    booked: number;
    activeCalls: number;
    revenue: number;
    readiness: number;
  };
}

export interface Readiness {
  score: number;
  checks: { id: string; label: string; done: boolean; hint: string }[];
}

export interface Patient {
  id: string;
  client_id: string;
  name: string;
  phone: string;
  email: string;
  segment: SegmentId;
  reason: string;
  detail: string;
  last_visit: string;
  preferred_slot: string;
  language: string;
  source: string;
  status: string;
  attempts: number;
  created_at: string;
}

export interface DncEntry {
  id: string;
  phone: string;
  reason: string;
  created_at: string;
}

export interface Campaign {
  id: string;
  client_id: string;
  name: string;
  segment: string;
  status: "draft" | "running" | "paused" | "completed" | "cancelled";
  concurrency: number;
  max_attempts: number;
  sms_fallback: number;
  total_count: number;
  completed_count: number;
  booked_count: number;
  created_at: string;
  started_at?: string;
  completed_at?: string;
}

export interface TranscriptLine {
  from: "agent" | "patient";
  text: string;
}

export interface CallRecord {
  id: string;
  client_id: string;
  campaign_id?: string | null;
  patient_id?: string | null;
  direction: "outbound" | "inbound";
  provider: string;
  provider_call_id: string;
  mode: "sandbox" | "live";
  patient_name: string;
  from_number: string;
  to_number: string;
  status: "queued" | "ringing" | "connected" | "wrapping" | "done" | "failed";
  outcome: string;
  duration_sec: number;
  cost_estimate: number;
  transcript: TranscriptLine[];
  summary: string;
  recording_url: string;
  booked_slot: string;
  error_message: string;
  created_at: string;
}

export interface Appointment {
  id: string;
  client_id: string;
  patient_id?: string | null;
  call_id?: string | null;
  patient_name: string;
  patient_phone: string;
  doctor: string;
  reason: string;
  slot_label: string;
  status: "confirmed" | "completed" | "cancelled" | "rescheduled";
  source: string;
  external_sync_status: string;
  created_at: string;
}

export interface WebhookDelivery {
  id: string;
  event: string;
  target_url: string;
  status_code: number;
  ok: number | boolean;
  response_preview: string;
  created_at: string;
}

export interface Analytics {
  totalPatients: number;
  pendingPatients: number;
  totalCalls: number;
  doneCalls: number;
  inboundCalls: number;
  outboundCalls: number;
  connectedCalls: number;
  contactRate: number;
  bookedCount: number;
  bookRate: number;
  avgDurationSec: number;
  totalMinutes: number;
  totalCost: number;
  revenue: number;
  outcomes: Record<string, number>;
  cumulative: number[];
}

export interface DemoRequest {
  id: string;
  name: string;
  clinic: string;
  phone: string;
  size: string;
  created_at: string;
}

export interface SystemStatus {
  publicBaseUrl: string;
  authEnabled: boolean;
  encryptionEnabled: boolean;
  defaultProvider: string;
  masterKeys: Record<string, boolean>;
  voices: { id: string; name: string; persona: string; tags: string[]; sample: string }[];
  industries: { id: string; label: string; defaultServices: ServiceItem[] }[];
}

export interface AgencyOverviewData {
  totals: {
    clients: number;
    liveClients: number;
    sandboxClients: number;
    patients: number;
    calls: number;
    booked: number;
    revenueInr: number;
    revenueUsd: number;
    mrrInr: number;
    mrrUsd: number;
    demoRequests: number;
  };
  clients: Client[];
  demoRequests: DemoRequest[];
  publicBaseUrl: string;
}

export interface ToastMsg {
  id: number;
  title: string;
  sub?: string;
  tone?: "ok" | "err" | "info";
}
