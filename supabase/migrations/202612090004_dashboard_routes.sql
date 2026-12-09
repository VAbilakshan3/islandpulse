alter table public.content
  add constraint content_dashboard_route_names
  check (kind <> 'page' or slug not in ('welcome','storm-centre','emergency','integration-guide')) not valid;
