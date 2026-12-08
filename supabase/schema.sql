-- HealthConnect database schema for Supabase
-- Run this file in Supabase SQL Editor. Then follow SETUP.md to assign the first admin.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  avatar_url text,
  created_at timestamptz not null default now(),
  last_login_at timestamptz,
  is_active boolean not null default true
);

create table if not exists public.celebrations (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  month int not null check (month between 1 and 12),
  date_label text,
  description text,
  overview text,
  importance text,
  image_url text,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.resources (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null check (category in ('Tarpaulin','Tri-Fold Brochure','Flyer')),
  month int not null check (month between 1 and 12),
  celebration_id uuid references public.celebrations(id) on delete set null,
  description text,
  specifications text,
  preview_url text,
  preview_path text,
  image_url text,
  image_path text,
  pdf_url text,
  pdf_path text,
  canva_url text,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.articles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  topic text,
  summary text,
  content text,
  source_url text,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.login_activity (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  method text not null default 'Google',
  status text not null default 'Success',
  created_at timestamptz not null default now()
);

create table if not exists public.admin_activity_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  created_at timestamptz not null default now()
);

-- Admin status is held in Supabase Auth app_metadata, not in a user-editable profile column.
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false); $$;

alter table public.profiles enable row level security;
alter table public.celebrations enable row level security;
alter table public.resources enable row level security;
alter table public.articles enable row level security;
alter table public.login_activity enable row level security;
alter table public.admin_activity_log enable row level security;

drop policy if exists "profiles own read" on public.profiles;
create policy "profiles own read" on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
drop policy if exists "profiles own insert" on public.profiles;
create policy "profiles own insert" on public.profiles for insert to authenticated with check (id = auth.uid());
drop policy if exists "profiles own update" on public.profiles;
create policy "profiles own update" on public.profiles for update to authenticated using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());
drop policy if exists "admin manage profiles" on public.profiles;
create policy "admin manage profiles" on public.profiles for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "public read published celebrations" on public.celebrations;
create policy "public read published celebrations" on public.celebrations for select to anon, authenticated using (is_published = true or public.is_admin());
drop policy if exists "admin manage celebrations" on public.celebrations;
create policy "admin manage celebrations" on public.celebrations for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "public read published resources" on public.resources;
create policy "public read published resources" on public.resources for select to anon, authenticated using (is_published = true or public.is_admin());
drop policy if exists "admin manage resources" on public.resources;
create policy "admin manage resources" on public.resources for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "public read published articles" on public.articles;
create policy "public read published articles" on public.articles for select to anon, authenticated using (is_published = true or public.is_admin());
drop policy if exists "admin manage articles" on public.articles;
create policy "admin manage articles" on public.articles for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "users insert own login activity" on public.login_activity;
create policy "users insert own login activity" on public.login_activity for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "admin read login activity" on public.login_activity;
create policy "admin read login activity" on public.login_activity for select to authenticated using (public.is_admin());

drop policy if exists "admin manage activity log" on public.admin_activity_log;
create policy "admin manage activity log" on public.admin_activity_log for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Create public buckets for public campaign downloads/previews. Writes are admin-only.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values
 ('previews','previews',true,10485760,array['image/png','image/jpeg']),
 ('resource-files','resource-files',true,52428800,array['image/png','image/jpeg','application/pdf'])
on conflict (id) do nothing;

drop policy if exists "public view healthconnect files" on storage.objects;
create policy "public view healthconnect files" on storage.objects for select to anon, authenticated using (bucket_id in ('previews','resource-files'));
drop policy if exists "admin upload healthconnect files" on storage.objects;
create policy "admin upload healthconnect files" on storage.objects for insert to authenticated with check (bucket_id in ('previews','resource-files') and public.is_admin());
drop policy if exists "admin update healthconnect files" on storage.objects;
create policy "admin update healthconnect files" on storage.objects for update to authenticated using (bucket_id in ('previews','resource-files') and public.is_admin()) with check (bucket_id in ('previews','resource-files') and public.is_admin());
drop policy if exists "admin delete healthconnect files" on storage.objects;
create policy "admin delete healthconnect files" on storage.objects for delete to authenticated using (bucket_id in ('previews','resource-files') and public.is_admin());

-- Bootstrap content: sample celebration records, safe to run once.
insert into public.celebrations(title,month,date_label,description)
select v.title,v.month,v.date_label,v.description from (values
 ('Cervical Cancer Awareness Month',1,'January','Learn about cervical cancer prevention, screening, and timely care.'),
 ('Heart Health Month',2,'February','Promote heart-healthy habits and cardiovascular awareness.'),
 ('World Tuberculosis Day',3,'March 24','Raise awareness about TB prevention, testing, and treatment.'),
 ('World Health Day',4,'April 7','Celebrate global health and healthier communities.'),
 ('World No Tobacco Day',5,'May 31','Promote tobacco prevention and protection from tobacco harms.'),
 ('Men''s Health Awareness',6,'June','Encourage preventive care and healthy lifestyle choices.'),
 ('Nutrition Month',7,'July','Promote balanced nutrition and healthy eating.'),
 ('National Immunization Awareness',8,'August','Share trusted information about vaccines and immunization.'),
 ('World Alzheimer''s Month',9,'September','Build understanding and support people affected by dementia.'),
 ('Breast Cancer Awareness Month',10,'October','Encourage breast health awareness and timely consultation.'),
 ('Diabetes Awareness Month',11,'November','Promote diabetes awareness, prevention, and care.'),
 ('World AIDS Day',12,'December 1','Promote HIV awareness, prevention, testing, treatment, and support.')
) as v(title,month,date_label,description)
where not exists (select 1 from public.celebrations c where c.month=v.month and c.title=v.title);
