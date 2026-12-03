begin;

create schema if not exists preludio_auth_private;
revoke all on schema preludio_auth_private from public, anon, authenticated;

create table if not exists preludio_auth_private.production_login_limit_settings (
  singleton boolean primary key default true check (singleton),
  key_digest bytea not null check (octet_length(key_digest) = 32)
);

create table if not exists preludio_auth_private.production_login_attempts (
  subject text primary key check (subject ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  receipts uuid[] not null check (cardinality(receipts) <= 5)
);

create index if not exists production_login_attempts_expiry
  on preludio_auth_private.production_login_attempts (expires_at);

alter table preludio_auth_private.production_login_limit_settings enable row level security;
alter table preludio_auth_private.production_login_attempts enable row level security;
revoke all on all tables in schema preludio_auth_private from public, anon, authenticated;

create or replace function public.preludio_login_attempt_production(
  p_key text, p_subject text, p_attempt uuid, p_action text
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  t timestamptz := clock_timestamp();
  deadline timestamptz;
  used integer;
  allowed boolean;
begin
  if p_key is null or p_key !~ '^[0-9a-f]{64}$'
     or p_subject is null or p_subject !~ '^[0-9a-f]{64}$'
     or p_attempt is null or p_action is null or p_action not in ('take', 'refund', 'reset')
     or not exists (
       select 1 from preludio_auth_private.production_login_limit_settings
       where singleton and key_digest = sha256(convert_to(p_key, 'UTF8'))
     ) then
    return jsonb_build_object('error', 'unavailable');
  end if;

  if p_action = 'refund' then
    update preludio_auth_private.production_login_attempts as a
    set receipts = array_remove(a.receipts, p_attempt)
    where a.subject = p_subject and a.expires_at > t and p_attempt = any(a.receipts);
    return jsonb_build_object('ok', true);
  elsif p_action = 'reset' then
    delete from preludio_auth_private.production_login_attempts a
    where a.subject = p_subject and a.expires_at > t and p_attempt = any(a.receipts);
    return jsonb_build_object('ok', true);
  end if;

  if random() < 0.01 then
    delete from preludio_auth_private.production_login_attempts a where a.subject in (
      select q.subject from preludio_auth_private.production_login_attempts q
      where q.expires_at < t - interval '1 day'
      order by q.expires_at limit 100 for update skip locked
    );
  end if;

  insert into preludio_auth_private.production_login_attempts as a(subject, expires_at, receipts)
  values (p_subject, t + interval '15 minutes', array[p_attempt])
  on conflict (subject) do update
    set expires_at = case when a.expires_at <= t then excluded.expires_at else a.expires_at end,
        receipts = case when a.expires_at <= t then excluded.receipts
                   when p_attempt = any(a.receipts) then a.receipts
                   else array_append(a.receipts, p_attempt) end
    where a.expires_at <= t or cardinality(a.receipts) < 5 or p_attempt = any(a.receipts)
  returning a.expires_at, cardinality(a.receipts) into deadline, used;

  allowed := found;
  if not allowed then
    select a.expires_at into deadline from preludio_auth_private.production_login_attempts a where a.subject = p_subject;
    used := 5;
  end if;

  return jsonb_build_object(
    'allowed', allowed,
    'remaining', 5 - used,
    'retry_after', greatest(1, least(900, ceil(extract(epoch from deadline - clock_timestamp()))::integer))
  );
end;
$$;

revoke all on function public.preludio_login_attempt_production(text, text, uuid, text)
  from public, anon, authenticated, service_role;
grant execute on function public.preludio_login_attempt_production(text, text, uuid, text) to anon;
notify pgrst, 'reload schema';

commit;


