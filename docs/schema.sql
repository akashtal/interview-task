-- Run once in the Supabase SQL editor.
create table registrations (
  id text primary key, 
  token_hash text not null, 
  submission_key uuid unique not null, 
  created timestamptz not null default now(), 
  name text not null, 
  mobile text not null, 
  whatsapp text not null, 
  email text not null, 
  state text not null, 
  district text not null, 
  address text not null, 
  business text not null, 
  category text not null, 
  description text not null, 
  representatives int not null check (
    representatives between 1 
    and 100
  ), 
  status text not null default 'Awaiting payment', 
  payment_status text not null default 'Unpaid', 
  amount int not null, 
  order_id text unique, 
  payment_id text unique, 
  paid_at timestamptz
);
create table uploads (
  id uuid primary key default gen_random_uuid(), 
  registration_id text not null references registrations on delete cascade, 
  name text not null, 
  kind text not null, 
  public_id text not null, 
  format text not null
);
create table payments (
  id text primary key, registration_id text not null references registrations, 
  order_id text not null, amount int not null, 
  status text not null, updated timestamptz not null default now()
);
create table notifications (
  id bigint generated always as identity primary key, 
  registration_id text not null references registrations, 
  event_key text unique not null, kind text not null, 
  message text not null, status text not null default 'Queued', 
  attempts int not null default 0
);
create table audit (
  id bigint generated always as identity primary key, 
  registration_id text not null references registrations, 
  created timestamptz not null default now(), 
  actor text not null, action text not null, 
  reason text not null
);
-- No policies: only the server (service role key) can read or write.
alter table 
  registrations enable row level security;
alter table 
  uploads enable row level security;
alter table 
  payments enable row level security;
alter table 
  notifications enable row level security;
alter table 
  audit enable row level security;
