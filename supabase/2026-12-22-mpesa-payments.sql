-- TicketWave KE: M-Pesa payments.
-- One row per M-Pesa prompt sent to a buyer's phone, for ticket orders
-- ("order") and featured listings ("promo"). Only the website's server and
-- admins can read or write it.
-- Supabase -> SQL Editor -> New query -> paste -> Run. Safe to run again.

-- An older, empty "payments" table (from a July test) is kept as
-- payments_old instead of blocking this one. Nothing is deleted.
do $$
begin
  if exists (select 1 from information_schema.tables
             where table_schema = 'public' and table_name = 'payments')
     and not exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'payments' and column_name = 'status') then
    if exists (select 1 from information_schema.tables
               where table_schema = 'public' and table_name = 'payments_old') then
      raise exception 'payments_old already exists';
    end if;
    alter table public.payments rename to payments_old;
  end if;
end $$;

create table if not exists public.payments (
  id                   bigserial primary key,
  kind                 text not null check (kind in ('order', 'promo')),
  ref_id               bigint not null,
  amount               integer not null check (amount > 0),
  phone                text not null,
  status               text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'cancelled')),
  checkout_request_id  text unique,
  merchant_request_id  text,
  result_code          integer,
  result_desc          text,
  mpesa_receipt        text,
  created_at           timestamptz not null default now(),
  paid_at              timestamptz
);

create index if not exists payments_status_idx on public.payments (status, created_at desc);
create index if not exists payments_ref_idx on public.payments (kind, ref_id);

alter table public.payments enable row level security;

drop policy if exists "Admins read payments" on public.payments;
create policy "Admins read payments" on public.payments
  for select using (public.is_admin());

-- Check: should show 0 rows and no error.
select count(*) as payments_so_far from public.payments;
