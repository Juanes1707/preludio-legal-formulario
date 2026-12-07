begin;
-- Separate intake staging; no access for browser roles to these tables or RPCs.
create schema if not exists preludio_intake_private;
revoke all on schema preludio_intake_private from public, anon, authenticated;
create table preludio_intake_private.quota (
 k text not null, window_start timestamptz not null, hits int not null,
 primary key(k,window_start)
);
create table preludio_intake_private.submissions (
 id uuid primary key,
 proof_hash text not null check(proof_hash ~ '^[0-9a-f]{64}$'),
 files jsonb not null,
 notes text not null check(length(notes)<=2000),
 state text not null default 'uploading' check(state in ('uploading','dispatching','processing','uncertain','duplicate')),
 request_id uuid unique,
 created_at timestamptz not null default clock_timestamp(),
 dispatch_at timestamptz
);
alter table preludio_intake_private.quota enable row level security;
alter table preludio_intake_private.submissions enable row level security;
revoke all on all tables in schema preludio_intake_private from public, anon, authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('preludio-public-intake','preludio-public-intake',false,10000000,array['application/pdf'])
 on conflict(id) do nothing;
do $$ begin
 if not exists(select 1 from storage.buckets where id='preludio-public-intake' and not public
   and file_size_limit=10000000 and allowed_mime_types=array['application/pdf']) then
    raise exception 'Unexpected public intake bucket settings';
 end if;
end $$;

-- Explicitly exclude unsigned browser access even if another app has broad policies.
create policy preludio_intake_no_browser_objects on storage.objects as restrictive
 for all to anon,authenticated using(bucket_id<>'preludio-public-intake')
 with check(bucket_id<>'preludio-public-intake');
create view preludio_intake_private.operations as
 select s.id, s.created_at, s.dispatch_at, s.state, s.request_id, e.radicado
 from preludio_intake_private.submissions s
 left join preludio_review_private.expedientes e on e.request_id=s.request_id
   and e.ingest_status='ready' and e.created_at>=s.dispatch_at;
revoke all on preludio_intake_private.operations from public,anon,authenticated;

create function public.preludio_intake_begin(p_id uuid,p_proof text,p_ip text,p_files jsonb,p_notes text)
returns boolean language plpgsql security definer set search_path='' as $$
declare t timestamptz := date_trunc('hour',statement_timestamp()); n integer;
begin
 -- Always lock the global counter before the per-origin counter.
 insert into preludio_intake_private.quota as q values('global',t,1)
 on conflict(k,window_start) do update set hits=q.hits+1 where q.hits<40 returning hits into n;
 if not found then return false; end if;
 insert into preludio_intake_private.quota as q values('ip:'||p_ip,t,1)
 on conflict(k,window_start) do update set hits=q.hits+1 where q.hits<6 returning hits into n;
 if not found then
   update preludio_intake_private.quota set hits=hits-1 where k='global' and window_start=t;
   return false;
 end if;
 insert into preludio_intake_private.submissions(id,proof_hash,files,notes)
 values(p_id,p_proof,p_files,p_notes);
 return true;
end $$;

create function public.preludio_intake_read(p_id uuid,p_proof text,p_manifest boolean default false)
returns jsonb language sql stable security definer set search_path='' as $$
 select case when p_manifest then jsonb_build_object('state',s.state,'files',s.files,'notes',s.notes)
   else jsonb_build_object('state',case
      when e.radicado is not null then 'registered' when i.request_id is not null then 'review_required'
      when s.state='dispatching' then 'uncertain' else s.state end,
      'radicado',e.radicado) end
 from preludio_intake_private.submissions s
 left join preludio_review_private.expedientes e on e.request_id=s.request_id
  and e.ingest_status='ready' and e.created_at>=s.dispatch_at
 left join preludio_review_private.expediente_incidents i on i.request_id=s.request_id
 where s.id=p_id and s.proof_hash=p_proof and s.created_at>statement_timestamp() - interval '7 days'
$$;

create function public.preludio_intake_claim(p_id uuid,p_proof text,p_request uuid)
returns text language plpgsql security definer set search_path='' as $$
declare s preludio_intake_private.submissions%rowtype;
begin
 select * into s from preludio_intake_private.submissions
  where id=p_id and proof_hash=p_proof and created_at>statement_timestamp() - interval '2 hours' for update;
 if not found then return 'expired'; end if;
 if s.state<>'uploading' then return 'already_claimed'; end if;
 if exists(select 1 from preludio_review_private.expedientes where request_id=p_request) or exists(select 1 from preludio_review_private.expediente_incidents where request_id=p_request) then
  update preludio_intake_private.submissions set state='duplicate',notes='' where id=s.id;
  return 'duplicate';
 end if;
 begin
  update preludio_intake_private.submissions set state='dispatching',request_id=p_request,dispatch_at=clock_timestamp()
   where id=s.id;
 exception when unique_violation then
  update preludio_intake_private.submissions set state='duplicate',notes='' where id=s.id;
  return 'duplicate';
 end;
 return 'claimed';
end $$;

create function public.preludio_intake_mark(p_id uuid,p_proof text,p_state text)
returns void language sql security definer set search_path='' as $$
 update preludio_intake_private.submissions set state=p_state,notes=case when p_state='processing' then '' else notes end
 where id=p_id and proof_hash=p_proof and state='dispatching' and p_state in ('processing','uncertain')
$$;

revoke all on function public.preludio_intake_begin(uuid,text,text,jsonb,text),
 public.preludio_intake_read(uuid,text,boolean),public.preludio_intake_claim(uuid,text,uuid),
 public.preludio_intake_mark(uuid,text,text) from public,anon,authenticated;
grant execute on function public.preludio_intake_begin(uuid,text,text,jsonb,text),
 public.preludio_intake_read(uuid,text,boolean),public.preludio_intake_claim(uuid,text,uuid),
 public.preludio_intake_mark(uuid,text,text) to service_role;
commit;
