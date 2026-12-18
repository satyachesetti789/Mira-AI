-- Optional PostgreSQL / Supabase schema for scaling past 200+ concurrent clients
-- (The default server runs on SQLite at data/mira.db with zero config; swap when scaling horizontally.)

create table if not exists clients (
  id text primary key,
  slug text unique not null,
  name text not null,
  industry text not null default 'dental',
  city text not null default '',
  address text not null default '',
  website text not null default '',
  contact_name text not null default '',
  contact_email text not null default '',
  contact_phone text not null default '',
  timezone text not null default 'Asia/Kolkata',
  currency text not null default 'INR',
  avg_visit_value integer not null default 3000,
  hours text not null default 'Mon–Sat, 9:30 AM – 7:00 PM',
  calling_window_start text not null default '09:00',
  calling_window_end text not null default '20:00',
  doctors jsonb not null default '[]'::jsonb,
  services jsonb not null default '[]'::jsonb,
  languages jsonb not null default '["English"]'::jsonb,
  status text not null default 'active',
  mode text not null default 'sandbox',
  agent_name text not null default 'Mira',
  voice_id text not null default 'meera',
  provider_voice_id text not null default '',
  system_prompt text not null default '',
  greeting_inbound text not null default '',
  voice_provider text not null default 'mock',
  use_master_key boolean not null default true,
  provider_api_key_enc text not null default '',
  provider_secret_enc text not null default '',
  phone_number text not null default '',
  phone_number_id text not null default '',
  assistant_id text not null default '',
  transfer_number text not null default '',
  calendar_provider text not null default 'internal',
  calendar_api_key_enc text not null default '',
  calendar_event_type_id text not null default '',
  booking_link text not null default '',
  pms_webhook_url text not null default '',
  widget_enabled boolean not null default true,
  widget_color text not null default '#0f7154',
  api_key text unique not null,
  portal_token text unique not null,
  webhook_secret text not null,
  plan text not null default 'growth',
  monthly_fee integer not null default 12999,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists patients (
  id text primary key,
  client_id text not null references clients(id) on delete cascade,
  name text not null,
  phone text not null,
  email text not null default '',
  segment text not null default 'overdue',
  reason text not null default 'Check-up due',
  detail text not null default '',
  last_visit text not null default '—',
  preferred_slot text not null default '',
  language text not null default 'English',
  source text not null default 'manual',
  status text not null default 'pending',
  attempts integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists idx_pg_patients_client on patients(client_id, phone);

create table if not exists dnc_numbers (
  id text primary key,
  client_id text not null references clients(id) on delete cascade,
  phone text not null,
  reason text not null default 'Opted out',
  created_at timestamptz not null default now(),
  unique(client_id, phone)
);

create table if not exists campaigns (
  id text primary key,
  client_id text not null references clients(id) on delete cascade,
  name text not null,
  segment text not null default 'all',
  status text not null default 'draft',
  concurrency integer not null default 3,
  total_count integer not null default 0,
  completed_count integer not null default 0,
  booked_count integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists calls (
  id text primary key,
  client_id text not null references clients(id) on delete cascade,
  campaign_id text references campaigns(id) on delete set null,
  patient_id text references patients(id) on delete set null,
  direction text not null default 'outbound',
  provider text not null default 'mock',
  provider_call_id text not null default '',
  patient_name text not null default 'Caller',
  from_number text not null default '',
  to_number text not null default '',
  status text not null default 'queued',
  outcome text not null default '',
  duration_sec integer not null default 0,
  cost_estimate numeric(10,2) not null default 0,
  transcript jsonb not null default '[]'::jsonb,
  summary text not null default '',
  recording_url text not null default '',
  booked_slot text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists idx_pg_calls_client on calls(client_id, created_at desc);

create table if not exists appointments (
  id text primary key,
  client_id text not null references clients(id) on delete cascade,
  patient_id text references patients(id) on delete set null,
  call_id text references calls(id) on delete set null,
  patient_name text not null,
  patient_phone text not null,
  doctor text not null default '',
  reason text not null default '',
  slot_label text not null,
  status text not null default 'confirmed',
  source text not null default 'ai_outbound',
  external_sync_status text not null default 'internal',
  external_booking_id text not null default '',
  created_at timestamptz not null default now()
);
