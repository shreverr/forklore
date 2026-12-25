-- Every row belongs to one learner. The app never uses the service key: row level security decides who sees what.
create table public.uploads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  pages jsonb not null,               -- ["text of page 1", "text of page 2"]
  created_at timestamptz not null default now()
);
create table public.courses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  upload_id uuid references public.uploads on delete cascade,
  title text not null,
  goal jsonb not null,                -- goal card: can, project, included, skipped
  skills jsonb not null default '{}', -- {"idea name": "solid" | "shaky" | "new"}
  syllabus jsonb not null default '[]',
  created_at timestamptz not null default now()
);
create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  course_id uuid not null references public.courses on delete cascade,
  key text not null,                  -- id of the lesson inside courses.syllabus
  data jsonb not null,
  state jsonb not null default '{}',  -- guess, forks, explain-back draft, quiz results
  created_at timestamptz not null default now(),
  unique (course_id, key)
);
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  course_id uuid not null references public.courses on delete cascade,
  idea text not null,
  item jsonb not null,
  gap_days real not null default 1,
  due_at timestamptz not null,
  history jsonb not null default '[]',
  unique (course_id, idea)
);
create index on public.courses (user_id);
create index on public.lessons (user_id);
create index on public.uploads (user_id);
create index on public.reviews (user_id, due_at);

alter table public.uploads enable row level security;
alter table public.courses enable row level security;
alter table public.lessons enable row level security;
alter table public.reviews enable row level security;

-- The inner selects run under the same rules, so a row can only point at a parent its owner can see.
create policy own on public.uploads for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own on public.courses for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (upload_id is null or exists (select 1 from public.uploads u where u.id = upload_id)));
create policy own on public.lessons for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (select 1 from public.courses c where c.id = course_id));
create policy own on public.reviews for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (select 1 from public.courses c where c.id = course_id));

revoke all on public.uploads, public.courses, public.lessons, public.reviews from anon;
grant select, insert, update, delete on public.uploads, public.courses, public.lessons, public.reviews to authenticated;

-- Deleting the account removes everything above through the cascades.
create function public.delete_me() returns void language sql security definer set search_path = '' as
  $$ delete from auth.users where id = auth.uid() $$;
revoke all on function public.delete_me() from public, anon;
grant execute on function public.delete_me() to authenticated;
