-- Private key/value storage used by the server-side lead generator.
create table if not exists public.app_storage (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.app_storage enable row level security;
revoke all on table public.app_storage from anon, authenticated;
grant all on table public.app_storage to service_role;
