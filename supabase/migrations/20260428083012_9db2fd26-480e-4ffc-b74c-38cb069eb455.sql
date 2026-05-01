
-- Customers
create table public.customers (
  id text primary key,
  name text not null,
  address text not null default '',
  contact text not null default '',
  created_at timestamptz not null default now()
);

-- Bills
create table public.bills (
  id text primary key,
  customer_id text not null references public.customers(id) on delete cascade,
  billing_month text not null,
  previous_reading numeric not null default 0,
  current_reading numeric not null default 0,
  consumption numeric not null default 0,
  rate_per_kwh numeric not null default 0,
  fixed_charge numeric not null default 0,
  total numeric not null default 0,
  due_date date not null,
  status text not null default 'unpaid' check (status in ('unpaid','paid')),
  created_at timestamptz not null default now()
);
create index bills_customer_idx on public.bills(customer_id);
create index bills_month_idx on public.bills(billing_month);

-- Payments
create table public.payments (
  id text primary key,
  bill_id text not null references public.bills(id) on delete cascade,
  customer_id text not null references public.customers(id) on delete cascade,
  amount numeric not null,
  paid_at timestamptz not null default now()
);
create index payments_bill_idx on public.payments(bill_id);

-- App settings (single row id='main')
create table public.app_settings (
  id text primary key default 'main',
  rate_per_kwh numeric not null default 12.50,
  fixed_charge numeric not null default 25,
  admin_user text not null default 'admin',
  admin_pass text not null default 'admin123',
  company_name text not null default 'Tongao Electric Billing System',
  updated_at timestamptz not null default now()
);
insert into public.app_settings (id) values ('main') on conflict (id) do nothing;

-- Enable RLS and allow public access (this is a shared barangay admin tool;
-- access is gated by the in-app admin password, not by per-user auth).
alter table public.customers enable row level security;
alter table public.bills enable row level security;
alter table public.payments enable row level security;
alter table public.app_settings enable row level security;

create policy "public read customers" on public.customers for select using (true);
create policy "public write customers" on public.customers for insert with check (true);
create policy "public update customers" on public.customers for update using (true);
create policy "public delete customers" on public.customers for delete using (true);

create policy "public read bills" on public.bills for select using (true);
create policy "public write bills" on public.bills for insert with check (true);
create policy "public update bills" on public.bills for update using (true);
create policy "public delete bills" on public.bills for delete using (true);

create policy "public read payments" on public.payments for select using (true);
create policy "public write payments" on public.payments for insert with check (true);
create policy "public update payments" on public.payments for update using (true);
create policy "public delete payments" on public.payments for delete using (true);

create policy "public read settings" on public.app_settings for select using (true);
create policy "public update settings" on public.app_settings for update using (true);
