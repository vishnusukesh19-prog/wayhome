create table if not exists public.sms_deliveries (
  id uuid primary key default gen_random_uuid(),
  alert_id uuid not null references public.alerts(id) on delete cascade,
  contact_id uuid not null references public.contacts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null check (status in ('sending', 'sent', 'failed')),
  provider_message_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (alert_id, contact_id)
);

alter table public.sms_deliveries enable row level security;
revoke all on public.sms_deliveries from anon, authenticated;
create index if not exists sms_deliveries_user_created_idx
  on public.sms_deliveries(user_id, created_at desc);
