begin;
create type public.studio_role as enum ('super_admin','admin','editor','moderator');
create type public.content_kind as enum ('home','theme','integrations','navigation','weather','announcement','island','cyclone','page','seo','translations','feature_flags','studio_settings');

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  updated_at timestamptz not null default now()
);
create table public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role public.studio_role not null,
  created_at timestamptz not null default now()
);
create table public.content (
  kind public.content_kind not null,
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 90),
  draft jsonb not null check (jsonb_typeof(draft) = 'object' and octet_length(draft::text) <= 200000),
  published jsonb check (jsonb_typeof(published) = 'object'),
  revision bigint not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid() references auth.users(id) on delete set null,
  published_at timestamptz,
  primary key (kind,slug),
  check ((published is null) = (published_at is null)),
  check ((kind in ('page','island','announcement','cyclone')) or slug = 'main')
);
create table public.content_versions (
  id bigint generated always as identity primary key,
  kind public.content_kind not null,
  slug text not null,
  snapshot jsonb not null,
  published_at timestamptz not null default now(),
  actor uuid references auth.users(id) on delete set null,
  foreign key (kind,slug) references public.content(kind,slug)
);
create index content_versions_item_idx on public.content_versions(kind,slug,id desc);
create unique index island_public_id on public.content ((published->>'id')) where kind='island' and published is not null;
create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor uuid references auth.users(id) on delete set null,
  action text not null,
  entity text not null,
  created_at timestamptz not null default now()
);
create index audit_logs_recent_idx on public.audit_logs(created_at desc);

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.content enable row level security;
alter table public.content_versions enable row level security;
alter table public.audit_logs enable row level security;

revoke all on public.profiles, public.user_roles, public.content, public.content_versions, public.audit_logs from anon, authenticated;
grant select on public.profiles, public.user_roles, public.content, public.content_versions, public.audit_logs to authenticated;

create function public.current_studio_role() returns public.studio_role
language sql stable security definer set search_path = '' as $$
  select role from public.user_roles where user_id = auth.uid()
$$;
revoke all on function public.current_studio_role() from public;
grant execute on function public.current_studio_role() to authenticated;

create policy own_profile on public.profiles for select to authenticated using (user_id = auth.uid());
create policy own_role on public.user_roles for select to authenticated using (user_id = auth.uid());
create policy studio_content on public.content for select to authenticated using (
  (select public.current_studio_role()) in ('super_admin','admin')
  or ((select public.current_studio_role()) = 'editor' and kind in ('page','home','announcement','seo','translations'))
);
create policy studio_versions on public.content_versions for select to authenticated using (
  (select public.current_studio_role()) in ('super_admin','admin')
  or ((select public.current_studio_role()) = 'editor' and kind in ('page','home','announcement','seo','translations'))
);
create policy studio_audit on public.audit_logs for select to authenticated using ((select public.current_studio_role()) in ('super_admin','admin'));

-- Anonymous clients use this projection. The entire draft row is never exposed.
create function public.published_content()
returns table (kind public.content_kind, slug text, payload jsonb, published_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select c.kind, c.slug, c.published, c.published_at
  from public.content c
  where c.kind <> 'studio_settings' and c.published is not null
    and case when c.kind = 'announcement' then
      coalesce((c.published->>'startsAt')::timestamptz <= statement_timestamp(),true)
      and coalesce((c.published->>'endsAt')::timestamptz > statement_timestamp(),true)
    else true end
$$;
revoke all on function public.published_content() from public;
grant execute on function public.published_content() to anon, authenticated;

-- The expected revision protects drafts against concurrent edits. Publication and
-- the revision and audit inserts succeed or roll back together.
create function public.write_content(
  p_kind public.content_kind, p_slug text, p_action text, p_revision bigint,
  p_payload jsonb default null, p_version bigint default null
) returns public.content
language plpgsql security definer set search_path = '' as $$
declare
  actor_role public.studio_role := public.current_studio_role();
  result public.content;
  working jsonb;
  start_at timestamptz;
  end_at timestamptz;
begin
  if actor_role is null or not (actor_role in ('super_admin','admin')
    or (actor_role = 'editor' and p_action = 'save' and p_kind in ('home','page','announcement','seo','translations'))) then
    raise exception 'This role cannot perform that action' using errcode = '42501';
  end if;
  if p_action not in ('save','publish','unpublish','restore') or p_action is null then
    raise exception 'Unknown content action' using errcode = '22023';
  end if;
  if p_kind = 'studio_settings' and p_action <> 'save' then
    raise exception 'Studio settings are private' using errcode = '22023';
  end if;
  if p_kind = 'page' and p_slug in ('admin','my-island','island','map','weather','report','cyclone','creator','analytics','explorer','about','sources','contact','privacy','api','assets') then
    raise exception 'This slug is reserved for an application route' using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_kind::text || '/' || p_slug, 0));
  select * into result from public.content where kind = p_kind and slug = p_slug for update;
  if coalesce(result.revision,0) is distinct from p_revision then
    raise exception 'This item changed in another session. Reload before continuing.' using errcode = '40001';
  end if;
  if p_action = 'restore' then
    select snapshot into working from public.content_versions where id = p_version and kind = p_kind and slug = p_slug;
    if not found then raise exception 'Version unavailable' using errcode = '22023'; end if;
  elsif p_action = 'save' then
    working := p_payload;
  else
    working := result.draft;
  end if;
  if working is null or jsonb_typeof(working) <> 'object' then
    raise exception 'Save a draft before publication' using errcode = '22023';
  end if;
  if p_action = 'publish' then
    if p_kind in ('announcement','page','cyclone') and coalesce(length(trim(working->>'title')),0) = 0 then
      raise exception 'A title is required' using errcode = '22023';
    end if;
    if p_kind = 'home' and (coalesce(working->>'headline','') = '' or jsonb_typeof(working->'blocks') is distinct from 'array') then
      raise exception 'A homepage headline and sections are required' using errcode = '22023';
    end if;
    if p_kind = 'navigation' and jsonb_typeof(working->'items') is distinct from 'array' then
      raise exception 'Navigation items must be a list' using errcode = '22023';
    end if;
    if p_kind = 'island' and (
      coalesce(working->>'id','') !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or coalesce(working->>'name','') = ''
      or coalesce(working->>'atoll','') = '' or coalesce(working->>'code','') = '' or coalesce(working->>'category','') = ''
      or jsonb_typeof(working->'lat') is distinct from 'number' or jsonb_typeof(working->'lon') is distinct from 'number'
      or abs((working->>'lat')::numeric) > 90 or abs((working->>'lon')::numeric) > 180
      or coalesce(working->>'source','') !~ '^https://[^[:space:]]+$'
    ) then
      raise exception 'Island IDs, geographic fields, coordinates and source are required' using errcode = '22023';
    end if;
    if p_kind = 'cyclone' and (
      coalesce(working->>'classification','') = '' or coalesce(working->>'source','') !~ '^https://[^[:space:]]+$'
      or (working->>'advisoryAt')::timestamptz is null or jsonb_typeof(working->'points') is distinct from 'array'
    ) then
      raise exception 'Cyclones require an official source, classification, issue time and track point list' using errcode = '22023';
    end if;
    if p_kind = 'announcement' then
      start_at := (working->>'startsAt')::timestamptz;
      end_at := (working->>'endsAt')::timestamptz;
      if start_at is not null and end_at is not null and end_at <= start_at then
        raise exception 'Expiry must follow publication' using errcode = '22023';
      end if;
      if working->>'category' = 'Official warning' and (
        coalesce(length(trim(working->>'authority')),0) = 0
        or coalesce(working->>'source','') !~ '^https://[^[:space:]]+$'
        or coalesce(length(trim(working->>'severity')),0) = 0
        or coalesce(length(trim(working->>'area')),0) = 0
        or start_at is null or end_at is null
      ) then
        raise exception 'Official warnings require an authority, source, severity, issue time and expiry' using errcode = '22023';
      end if;
    end if;
  end if;
  insert into public.content(kind,slug,draft,published,published_at,updated_by)
  values(p_kind,p_slug,working,case when p_action = 'publish' then working end,case when p_action = 'publish' then now() end,auth.uid())
  on conflict(kind,slug) do update set
    draft = excluded.draft,
    published = case p_action when 'publish' then working when 'unpublish' then null else public.content.published end,
    published_at = case p_action when 'publish' then now() when 'unpublish' then null else public.content.published_at end,
    revision = public.content.revision + 1, updated_at = now(), updated_by = auth.uid()
  returning * into result;
  if p_action = 'publish' then
    insert into public.content_versions(kind,slug,snapshot,actor) values(p_kind,p_slug,working,auth.uid());
  end if;
  insert into public.audit_logs(actor,action,entity) values(auth.uid(),p_action,p_kind::text || '/' || p_slug);
  return result;
end;
$$;
revoke all on function public.write_content(public.content_kind,text,text,bigint,jsonb,bigint) from public;
grant execute on function public.write_content(public.content_kind,text,text,bigint,jsonb,bigint) to authenticated;
commit;
