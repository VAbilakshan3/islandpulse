begin;

create policy moderator_private_link on public.content for select to authenticated using (
  (select public.current_studio_role()) = 'moderator' and kind = 'studio_settings'
);

create function public.list_studio_members()
returns table (user_id uuid,email text,role public.studio_role,created_at timestamptz)
language plpgsql stable security definer set search_path='' as $$
begin
  if public.current_studio_role() is distinct from 'super_admin' then
    raise exception 'Super Administrator access is required' using errcode='42501';
  end if;
  return query select r.user_id,u.email::text,r.role,r.created_at
    from public.user_roles r join auth.users u on u.id=r.user_id order by u.email;
end;
$$;
revoke all on function public.list_studio_members() from public;
grant execute on function public.list_studio_members() to authenticated;

create function public.set_studio_role(p_user uuid,p_role public.studio_role)
returns void language plpgsql security definer set search_path='' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(5709408);
  if public.current_studio_role() is distinct from 'super_admin' then
    raise exception 'Super Administrator access is required' using errcode='42501';
  end if;
  if p_user = auth.uid() then
    raise exception 'Ask a separate Super Administrator to change your access' using errcode='22023';
  end if;
  if p_role is null then
    delete from public.user_roles where user_id=p_user;
  else
    insert into public.user_roles(user_id,role) values (p_user,p_role)
    on conflict (user_id) do update set role=excluded.role;
  end if;
  insert into public.audit_logs(actor,action,entity)
  values(auth.uid(),case when p_role is null then 'remove_role' else 'set_role' end,'user/'||p_user::text);
end;
$$;
revoke all on function public.set_studio_role(uuid,public.studio_role) from public;
grant execute on function public.set_studio_role(uuid,public.studio_role) to authenticated;

create function public.restore_drafts(p_items jsonb)
returns setof public.content language plpgsql security definer set search_path='' as $$
declare item record;
begin
  if coalesce(public.current_studio_role() in ('super_admin','admin'),false) is false then
    raise exception 'Administrator access is required' using errcode='42501';
  end if;
  if p_items is null or jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items) not between 1 and 250 then
    raise exception 'Select a backup with 1–250 content records' using errcode='22023';
  end if;
  for item in
    select * from jsonb_to_recordset(p_items) as r(kind public.content_kind,slug text,draft jsonb,revision bigint)
    order by r.kind,r.slug
  loop
    if item.kind='studio_settings' then raise exception 'Private settings cannot be imported' using errcode='22023'; end if;
    return next public.write_content(item.kind,item.slug,'save',item.revision,item.draft,null);
  end loop;
  insert into public.audit_logs(actor,action,entity) values(auth.uid(),'import_backup','content');
end;
$$;
revoke all on function public.restore_drafts(jsonb) from public;
grant execute on function public.restore_drafts(jsonb) to authenticated;

create function public.audit_export()
returns void language plpgsql security definer set search_path='' as $$
begin
  if coalesce(public.current_studio_role() in ('super_admin','admin'),false) is false then
    raise exception 'Administrator access is required' using errcode='42501';
  end if;
  insert into public.audit_logs(actor,action,entity) values(auth.uid(),'export_backup','content');
end;
$$;
revoke all on function public.audit_export() from public;
grant execute on function public.audit_export() to authenticated;
commit;
