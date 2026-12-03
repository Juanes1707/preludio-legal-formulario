begin;
create or replace function public.preludio_review_target_environment(p_case uuid)
returns jsonb language sql stable security definer set search_path=pg_catalog as $f$
  select coalesce((
    select jsonb_build_object('environment',
      case when split_part(c.resume_url,'?',2) ~ '(^|&)preludio_portal=production(&|$)'
        then 'production' else 'preview' end)
    from preludio_review_private.cases c
    join public.preludio_staff s on s.user_id=auth.uid()
    where c.id=p_case and c.assigned_to=s.user_id and s.active
      and s.role in ('abogado','administrador')
  ),jsonb_build_object('error','not_found'));
$f$;
revoke all on function public.preludio_review_target_environment(uuid) from public, anon, authenticated, service_role;
grant execute on function public.preludio_review_target_environment(uuid) to authenticated;
notify pgrst,'reload schema';
commit;

