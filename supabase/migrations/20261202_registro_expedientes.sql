begin;

create table if not exists preludio_review_private.expedientes (
 id uuid primary key default gen_random_uuid(),
 radicado text not null unique check(radicado ~ '^[A-Z0-9-]{1,80}$'),
 request_id uuid not null unique,
 text_sha256 text not null unique check(text_sha256 ~ '^[a-f0-9]{64}$'),
 received_at timestamptz not null,
 due_at timestamptz,
 categoria text check(char_length(categoria)<=120),
 proyecta uuid not null references auth.users(id),
 firma uuid not null references auth.users(id),
 metadata jsonb not null default '{}' check(jsonb_typeof(metadata)='object' and octet_length(metadata::text)<=48000),
 ingest_status text not null default 'pending' check(ingest_status in ('pending','ready','legacy_missing_original')),
 created_at timestamptz not null default clock_timestamp(),
 check(proyecta<>firma)
);
create table if not exists preludio_review_private.expediente_documents (
 id uuid primary key default gen_random_uuid(),
 expediente_id uuid not null references preludio_review_private.expedientes(id),
 slot integer not null check(slot between 0 and 8),
 file_name text not null check(char_length(file_name) between 1 and 180),
 mime text not null default 'application/pdf' check(mime='application/pdf'),
 byte_length integer not null check(byte_length between 1 and 10000000),
 sha256 text not null check(sha256 ~ '^[a-f0-9]{64}$'),
 object_key text generated always as (expediente_id::text || '/' || slot::text || '-' || sha256 || '.pdf') stored,
 unique(expediente_id,slot), unique(object_key)
);
create table if not exists preludio_review_private.expediente_incidents (
 id uuid primary key default gen_random_uuid(),
 request_id uuid not null unique,
 kind text not null check(length(kind) between 1 and 100),
 detail text not null check(length(detail)<=500),
 created_at timestamptz not null default clock_timestamp()
);
create table if not exists preludio_review_private.storage_writers (
 user_id uuid primary key references auth.users(id),
 active boolean not null default true
);
-- Private reconciliation archive, never directly exposed to lawyer accounts.
create table if not exists preludio_review_private.legacy_rows (
 source_row integer primary key check(source_row>=2),
 id_version text,
 radicado text,
 record jsonb not null check(jsonb_typeof(record)='object'),
 original_status text not null default 'unverified' check(original_status in ('unverified','missing','recovered')),
 imported_at timestamptz not null default clock_timestamp()
);
create table if not exists preludio_review_private.legacy_text_hashes (
 text_sha256 text primary key check(text_sha256 ~ '^[a-f0-9]{64}$'),
 radicado text not null check(radicado ~ '^[A-Z0-9-]{1,80}$')
);
revoke all on preludio_review_private.legacy_rows,preludio_review_private.legacy_text_hashes from public,anon,authenticated;
create sequence if not exists preludio_review_private.expedientes_numero;
alter table preludio_review_private.cases add column if not exists expediente_id uuid references preludio_review_private.expedientes(id);
create index if not exists preludio_review_parent_idx on preludio_review_private.cases(expediente_id) where expediente_id is not null;
revoke all on preludio_review_private.expedientes,preludio_review_private.expediente_documents,preludio_review_private.expediente_incidents,preludio_review_private.storage_writers from public, anon, authenticated;

-- Existing executions are not backfilled. A pending upload cannot become reviewable.
create or replace function preludio_review_private.link_expediente() returns trigger
language plpgsql security definer set search_path=pg_catalog as $f$
declare e preludio_review_private.expedientes;
begin
 select * into e from preludio_review_private.expedientes where radicado=new.reference;
 if not found then return new; end if;
 if e.ingest_status='pending' then raise exception 'Original y anexos aún no verificados'; end if;
 if (new.stage='proyeccion' and new.assigned_to<>e.proyecta) or
    (new.stage='firma' and new.assigned_to<>e.firma) then raise exception 'La asignación no corresponde al expediente'; end if;
 new.expediente_id=e.id;
 return new;
end;$f$;
drop trigger if exists preludio_review_link_expediente on preludio_review_private.cases;
create trigger preludio_review_link_expediente before insert on preludio_review_private.cases for each row execute function preludio_review_private.link_expediente();

create or replace function preludio_review_private.is_storage_writer() returns boolean
language sql stable security definer set search_path=pg_catalog as $f$
 select exists(select 1 from preludio_review_private.storage_writers w where w.user_id=auth.uid() and w.active)
 and not exists(select 1 from public.preludio_staff s where s.user_id=auth.uid() and s.active);
$f$;

create or replace function public.preludio_registry_reserve(
 p_request uuid, p_text_hash text, p_received timestamptz, p_proyecta uuid, p_firma uuid, p_files jsonb
) returns jsonb language plpgsql security definer set search_path=pg_catalog as $f$
declare e preludio_review_private.expedientes; item record; total bigint;
begin
 if not preludio_review_private.is_storage_writer() then return jsonb_build_object('error','forbidden'); end if;
 if p_request is null or p_received is null or p_text_hash is null or p_text_hash !~ '^[a-f0-9]{64}$'
    or p_proyecta is null or p_firma is null or p_proyecta=p_firma or coalesce(jsonb_typeof(p_files),'')<>'array'
    or octet_length(p_files::text)>20000 then return jsonb_build_object('error','invalid'); end if;
 if jsonb_array_length(p_files) not between 1 and 9 then return jsonb_build_object('error','invalid'); end if;
 for item in select value as file,ordinality as ord from jsonb_array_elements(p_files) with ordinality loop
   if jsonb_typeof(item.file)<>'object' or coalesce(item.file->>'name','') !~ '[.][pP][dD][fF]$'
      or length(item.file->>'name')>180 or (item.file->>'name') ~ '[[:cntrl:]/]' or strpos(item.file->>'name',chr(92))>0
      or coalesce(item.file->>'size','') !~ '^[1-9][0-9]{0,7}$'
      or (item.file->>'size')::integer>10000000
      or coalesce(item.file->>'sha256','') !~ '^[a-f0-9]{64}$' then return jsonb_build_object('error','invalid_file'); end if;
 end loop;
 select sum((f->>'size')::integer) into total from jsonb_array_elements(p_files) f;
 if total>15000000 then return jsonb_build_object('error','too_large'); end if;
 if (select count(*) from public.preludio_staff s where s.user_id in (p_proyecta,p_firma) and s.active and s.role in ('abogado','administrador'))<>2
  then return jsonb_build_object('error','invalid_assignees'); end if;
 if exists(select 1 from preludio_review_private.legacy_text_hashes where text_sha256=p_text_hash)
 then return jsonb_build_object('error','duplicate_text'); end if;
 insert into preludio_review_private.expedientes(radicado,request_id,text_sha256,received_at,proyecta,firma)
 values('DP-SB-'||extract(year from p_received at time zone 'America/Bogota')::int||'-'||nextval('preludio_review_private.expedientes_numero'),p_request,p_text_hash,p_received,p_proyecta,p_firma)
 on conflict do nothing returning * into e;
 if found then
  insert into preludio_review_private.expediente_documents(expediente_id,slot,file_name,byte_length,sha256)
    select e.id,(ordinality-1)::integer,value->>'name',(value->>'size')::integer,value->>'sha256' from jsonb_array_elements(p_files) with ordinality;
 else
  select * into e from preludio_review_private.expedientes where request_id=p_request;
  if not found then return jsonb_build_object('error','duplicate_text'); end if;
  if e.text_sha256<>p_text_hash or e.proyecta<>p_proyecta or e.firma<>p_firma or
    (select jsonb_agg(jsonb_build_object('name',d.file_name,'size',d.byte_length,'sha256',d.sha256) order by d.slot)
     from preludio_review_private.expediente_documents d where d.expediente_id=e.id) is distinct from p_files
    then return jsonb_build_object('error','request_conflict'); end if;
 end if;
 return jsonb_build_object('id',e.id,'radicado',e.radicado,'status',e.ingest_status,'files',(
  select jsonb_agg(jsonb_build_object('slot',d.slot,'key',d.object_key,'sha256',d.sha256,'size',d.byte_length) order by d.slot)
  from preludio_review_private.expediente_documents d where d.expediente_id=e.id));
end;$f$;

create or replace function public.preludio_registry_finalize(p_id uuid,p_verified jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $f$
declare e preludio_review_private.expedientes; expected jsonb;
begin
 if not preludio_review_private.is_storage_writer() then return jsonb_build_object('error','forbidden'); end if;
 select * into e from preludio_review_private.expedientes where id=p_id for update;
 if not found then return jsonb_build_object('error','not_found'); end if;
 select jsonb_agg(jsonb_build_object('key',d.object_key,'sha256',d.sha256,'size',d.byte_length) order by d.slot)
 into expected from preludio_review_private.expediente_documents d where d.expediente_id=e.id;
 if expected is null or expected is distinct from p_verified then return jsonb_build_object('error','integrity'); end if;
 if exists(select 1 from preludio_review_private.expediente_documents d where d.expediente_id=e.id and not exists(
  select 1 from storage.objects o where o.bucket_id='preludio-expedientes-demo' and o.name=d.object_key
    and o.metadata->>'size'=d.byte_length::text))
 then return jsonb_build_object('error','missing_upload'); end if;
 update preludio_review_private.expedientes set ingest_status='ready' where id=e.id and ingest_status='pending';
 return jsonb_build_object('id',e.id,'radicado',e.radicado,'status','ready');
end;$f$;

create or replace function public.preludio_registry_update(p_id uuid,p_categoria text,p_due timestamptz,p_metadata jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $f$
begin
 if not preludio_review_private.is_storage_writer() then return jsonb_build_object('error','forbidden'); end if;
 if p_metadata is null or jsonb_typeof(p_metadata)<>'object' or octet_length(p_metadata::text)>48000
    or length(p_categoria)>120 or exists(select 1 from jsonb_object_keys(p_metadata) k
         where k not in ('solicitante','documento_identidad','correo','direccion_notificacion','entidad','observaciones','clasificacion','competencia','alertas','fecha_recepcion_legal','anexos','estado_analisis','plazo_dias','documento_redactado')) then
  return jsonb_build_object('error','invalid'); end if;
 update preludio_review_private.expedientes set categoria=p_categoria,due_at=p_due,metadata=p_metadata where id=p_id and ingest_status='ready';
 return case when found then jsonb_build_object('saved',true) else jsonb_build_object('error','not_ready') end;
end;$f$;
create or replace function public.preludio_registry_incident(p_request uuid,p_kind text,p_detail text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $f$
begin
 if not preludio_review_private.is_storage_writer() then return jsonb_build_object('error','forbidden'); end if;
 if p_request is null or length(coalesce(p_kind,'')) not between 1 and 100 or length(coalesce(p_detail,''))>500 then return jsonb_build_object('error','invalid'); end if;
 insert into preludio_review_private.expediente_incidents(request_id,kind,detail) values(p_request,p_kind,coalesce(p_detail,''))
 on conflict(request_id) do nothing;
 return jsonb_build_object('saved',true);
end;$f$;

create or replace function public.preludio_registry_read_review(p_review uuid,p_document uuid default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $f$
declare e preludio_review_private.expedientes; uid uuid:=auth.uid(); result jsonb;
begin
 select p.* into e
 from preludio_review_private.cases a join preludio_review_private.expedientes p on p.id=a.expediente_id
 where a.id=p_review and a.assigned_to=uid and p.ingest_status in ('ready','legacy_missing_original')
 and exists(select 1 from public.preludio_staff s where s.user_id=uid and s.active and s.role in ('abogado','administrador'));
 if not found then return jsonb_build_object('error','not_found'); end if;
 if p_document is not null then
  select jsonb_build_object('key',d.object_key,'name',d.file_name) into result from preludio_review_private.expediente_documents d
    where d.id=p_document and d.expediente_id=e.id and e.ingest_status='ready';
  return coalesce(result,jsonb_build_object('error','not_found'));
 end if;
 return jsonb_build_object('radicado',e.radicado,'receivedAt',e.received_at,'dueAt',e.due_at,'category',e.categoria,'details',e.metadata,
  'originalStatus',e.ingest_status,'files',coalesce((
    select jsonb_agg(jsonb_build_object('id',d.id,'slot',d.slot,'name',d.file_name,'size',d.byte_length) order by d.slot)
    from preludio_review_private.expediente_documents d where d.expediente_id=e.id and e.ingest_status='ready'),'[]'::jsonb),
  'assigned', (select jsonb_strip_nulls(jsonb_build_object('proyecta',a.details->>'author','firma',a.details->>'signer'))
      from preludio_review_private.cases a where a.id=p_review),
  'history',coalesce((
    select jsonb_agg(jsonb_build_object('stage',a.stage,'version',a.version,'status',a.status,'decision',d.payload->>'decision','at',d.created_at)
          order by a.version,case when a.stage='proyeccion' then 1 else 2 end)
    from preludio_review_private.cases a left join preludio_review_private.decisions d on a.id=d.case_id
    where a.expediente_id=e.id),'[]'::jsonb));
end;$f$;

-- Restrict this bucket even if another broad Storage policy is added later.
create or replace function public.preludio_registry_storage_access(p_key text,p_write boolean)
returns boolean language sql stable security definer set search_path=pg_catalog as $f$
 select exists(
  select 1 from preludio_review_private.expediente_documents d join preludio_review_private.expedientes e on e.id=d.expediente_id
   where d.object_key=p_key and (
     (e.ingest_status='pending' and preludio_review_private.is_storage_writer()) or
     (not p_write and e.ingest_status='ready' and exists(
      select 1 from preludio_review_private.cases a join public.preludio_staff s on s.user_id=a.assigned_to
      where a.expediente_id=e.id and a.assigned_to=auth.uid() and s.active and s.role in ('abogado','administrador')
     ))
   )
 );
$f$;
revoke all on function public.preludio_registry_storage_access(text,boolean) from public,anon,authenticated;
grant execute on function public.preludio_registry_storage_access(text,boolean) to authenticated;

-- Use the Storage UI/API to create the bucket: private, only application/pdf, max 10 MB.
-- Until that bucket exists, reserve/finalize fail closed and do not affect old cases.
drop policy if exists preludio_legal_select_guard on storage.objects;
create policy preludio_legal_select_guard on storage.objects as restrictive for select to authenticated
 using (bucket_id <> 'preludio-expedientes-demo' or public.preludio_registry_storage_access(name,false));
drop policy if exists preludio_legal_insert_guard on storage.objects;
create policy preludio_legal_insert_guard on storage.objects as restrictive for insert to authenticated
 with check (bucket_id <> 'preludio-expedientes-demo' or public.preludio_registry_storage_access(name,true));
drop policy if exists preludio_legal_update_guard on storage.objects;
create policy preludio_legal_update_guard on storage.objects as restrictive for update to authenticated
 using (bucket_id <> 'preludio-expedientes-demo') with check (bucket_id <> 'preludio-expedientes-demo');
drop policy if exists preludio_legal_delete_guard on storage.objects;
create policy preludio_legal_delete_guard on storage.objects as restrictive for delete to authenticated
 using (bucket_id <> 'preludio-expedientes-demo');
drop policy if exists preludio_legal_no_anon on storage.objects;
create policy preludio_legal_no_anon on storage.objects as restrictive for all to anon
 using (bucket_id <> 'preludio-expedientes-demo') with check (bucket_id <> 'preludio-expedientes-demo');
drop policy if exists preludio_legal_read on storage.objects;
create policy preludio_legal_read on storage.objects for select to authenticated
 using (bucket_id='preludio-expedientes-demo' and public.preludio_registry_storage_access(name,false));
drop policy if exists preludio_legal_insert on storage.objects;
create policy preludio_legal_insert on storage.objects for insert to authenticated
 with check (bucket_id='preludio-expedientes-demo' and public.preludio_registry_storage_access(name,true));

revoke all on function preludio_review_private.link_expediente(),preludio_review_private.is_storage_writer() from public,anon,authenticated;
revoke all on function public.preludio_registry_reserve(uuid,text,timestamptz,uuid,uuid,jsonb),public.preludio_registry_finalize(uuid,jsonb),
 public.preludio_registry_read_review(uuid,uuid),public.preludio_registry_update(uuid,text,timestamptz,jsonb),
 public.preludio_registry_incident(uuid,text,text) from public,anon,authenticated;
grant execute on function public.preludio_registry_reserve(uuid,text,timestamptz,uuid,uuid,jsonb),public.preludio_registry_finalize(uuid,jsonb),
 public.preludio_registry_read_review(uuid,uuid),public.preludio_registry_update(uuid,text,timestamptz,jsonb),
 public.preludio_registry_incident(uuid,text,text) to authenticated;
notify pgrst,'reload schema';
commit;
