begin;

create schema if not exists preludio_review_private;
revoke all on schema preludio_review_private from public, anon, authenticated;

create table if not exists preludio_review_private.transport_keys (
  purpose text primary key check (purpose in ('n8n_publish','portal_delivery')),
  fingerprint bytea not null check (octet_length(fingerprint)=32)
);
create table if not exists preludio_review_private.cases (
  id uuid primary key default gen_random_uuid(),
  reference text not null check (reference ~ '^[A-Za-z0-9-]{1,80}$'),
  version integer not null check (version between 1 and 10000),
  stage text not null check (stage in ('proyeccion','firma')),
  assigned_to uuid not null references auth.users(id),
  status text not null default 'pendiente' check (status in ('pendiente','registrada')),
  due_at timestamptz,
  details jsonb not null default '{}'::jsonb,
  draft text check (octet_length(draft)<=240000),
  analysis text check (octet_length(analysis)<=240000),
  inherited_pdf bytea check (octet_length(inherited_pdf)<=4000000),
  resume_url text not null check (length(resume_url) between 12 and 1024),
  created_at timestamptz not null default now(),
  unique(reference,version,stage)
);
create index if not exists preludio_review_assignee on preludio_review_private.cases (assigned_to,status);
create table if not exists preludio_review_private.decisions (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null unique references preludio_review_private.cases(id),
  author_id uuid not null references auth.users(id),
  payload jsonb not null,
  pdf bytea check (octet_length(pdf)<=4000000),
  status text not null default 'pendiente' check (status in ('pendiente','en_transito','entregada','verificar')),
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
alter table preludio_review_private.transport_keys enable row level security;
alter table preludio_review_private.cases enable row level security;
alter table preludio_review_private.decisions enable row level security;
revoke all on all tables in schema preludio_review_private from public, anon, authenticated;

create or replace function preludio_review_private.valid_key(purpose_name text, candidate text)
returns boolean language sql stable set search_path=pg_catalog as $f$
  select candidate ~ '^[0-9a-f]{64}$' and exists (
    select 1 from preludio_review_private.transport_keys k
    where k.purpose=purpose_name and k.fingerprint=sha256(convert_to(candidate,'UTF8'))
  );
$f$;
revoke all on function preludio_review_private.valid_key(text,text) from public, anon, authenticated;

create or replace function public.preludio_review_publish(k text, source jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $f$
declare item_id uuid; assigned uuid; target text; carry_pdf bytea;
begin
  if not coalesce(preludio_review_private.valid_key('n8n_publish',k),false) then return jsonb_build_object('error','forbidden'); end if;
  if octet_length(source::text)>515000 or source is null then return jsonb_build_object('error','invalid'); end if;
  if coalesce(source->>'assigned_to','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     or coalesce(source->>'version','') !~ '^[1-9][0-9]{0,4}$'
     or coalesce(source->>'reference','') !~ '^[A-Za-z0-9-]{1,80}$'
     or coalesce(source->>'stage','') not in ('proyeccion','firma')
     or (source->>'version')::int>10000 then
     return jsonb_build_object('error','invalid');
  end if;
  assigned := (source->>'assigned_to')::uuid;
  target := source->>'resume_url';
  if not exists(select 1 from public.preludio_staff s where s.user_id=assigned and s.active and s.role in ('abogado','administrador'))
    or coalesce(target,'') !~ '^https://demopreludio[.]app[.]n8n[.]cloud/webhook-waiting/[0-9]+(/(proyeccion|firma))?([?][A-Za-z0-9_=&%.-]+)?$'
    or split_part(target,'?',1) not like '%/' || (source->>'stage') then
    return jsonb_build_object('error','invalid_assignment_or_target');
  end if;
  if nullif(source->>'inherited_document_id','') is not null then
    if source->>'stage' <> 'firma' or coalesce(source->>'inherited_sha256','') !~ '^[a-f0-9]{64}$' then return jsonb_build_object('error','invalid_document'); end if;
    select d.pdf into carry_pdf from preludio_review_private.decisions d join preludio_review_private.cases a on a.id=d.case_id
    where d.id=(source->>'inherited_document_id')::uuid and a.reference=source->>'reference' and a.version=(source->>'version')::int
      and a.stage='proyeccion' and d.payload->>'decision'='aprobar' and encode(sha256(d.pdf),'hex')=source->>'inherited_sha256';
    if carry_pdf is null then return jsonb_build_object('error','invalid_document'); end if;
  end if;
  insert into preludio_review_private.cases(reference,version,stage,assigned_to,due_at,details,draft,analysis,resume_url,inherited_pdf)
  values(source->>'reference',(source->>'version')::int,source->>'stage',assigned,
    nullif(source->>'due_at','')::timestamptz,
    jsonb_strip_nulls(jsonb_build_object('applicant',left(source->>'applicant',180),'identity',left(source->>'identity',90),
      'email',left(source->>'email',254),'address',left(source->>'address',350),'entity',left(source->>'entity',250),
      'author',left(source->>'author',180),'signer',left(source->>'signer',180))),
    nullif(source->>'draft',''),nullif(source->>'analysis',''),target,carry_pdf)
  on conflict(reference,version,stage) do nothing
  returning id into item_id;
  if item_id is null then
    select c.id into item_id from preludio_review_private.cases c where c.reference=source->>'reference'
      and c.version=(source->>'version')::int and c.stage=source->>'stage'
      and c.assigned_to=assigned and c.resume_url=target;
  end if;
  if item_id is null then return jsonb_build_object('error','conflict'); end if;
  return jsonb_build_object('id',item_id,'registered',true);
exception when data_exception or check_violation then return jsonb_build_object('error','invalid');
end;
$f$;

create or replace function public.preludio_review_read(case_id uuid default null, document_kind text default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $f$
declare actor uuid := auth.uid(); result jsonb;
begin
  if actor is null or not exists(select 1 from public.preludio_staff s where s.user_id=actor and s.active and s.role in ('abogado','administrador')) then
    return jsonb_build_object('error','forbidden');
  end if;
  if case_id is null then
    select coalesce(jsonb_agg(to_jsonb(s) order by s.created_at desc),'[]'::jsonb) into result from (
      select c.id,c.reference,c.version,c.stage,c.status,c.created_at,c.due_at from preludio_review_private.cases c
      where c.assigned_to=actor order by c.created_at desc limit 100
    ) s;
  elsif document_kind is null then
    select jsonb_build_object('id',c.id,'reference',c.reference,'version',c.version,'stage',c.stage,'status',c.status,
      'dueAt',c.due_at,'hasDraft',c.draft is not null,'hasAnalysis',c.analysis is not null,'hasCorrected',c.inherited_pdf is not null) || c.details into result
    from preludio_review_private.cases c where c.id=case_id and c.assigned_to=actor;
  elsif document_kind='corregido' then
    select jsonb_build_object('reference',c.reference,'version',c.version,'pdf_b64',replace(encode(c.inherited_pdf,'base64'),chr(10),''))
      into result from preludio_review_private.cases c where c.id=case_id and c.assigned_to=actor and c.inherited_pdf is not null;
  elsif document_kind in ('borrador','analisis') then
    select jsonb_build_object('reference',c.reference,'version',c.version,'body',
      case when document_kind='borrador' then c.draft else c.analysis end) into result
    from preludio_review_private.cases c where c.id=case_id and c.assigned_to=actor;
  end if;
  return coalesce(result,jsonb_build_object('error','not_found'));
end;
$f$;

create or replace function public.preludio_review_submit(case_id uuid, expected_version integer, form jsonb, pdf_b64 text default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $f$
declare actor uuid := auth.uid(); c preludio_review_private.cases; bytes bytea; job uuid; choice text; ext date;
begin
  if actor is null or not exists(select 1 from public.preludio_staff s where s.user_id=actor and s.active and s.role in ('abogado','administrador')) then
    return jsonb_build_object('error','forbidden');
  end if;
  select a.* into c from preludio_review_private.cases a where a.id=case_id and a.assigned_to=actor for update;
  if not found then return jsonb_build_object('error','not_found'); end if;
  if c.version is distinct from expected_version or c.status <> 'pendiente' then return jsonb_build_object('error','stale'); end if;
  choice:=form->>'decision';
  if form is null or octet_length(form::text)>14000 or coalesce(choice,'') not in ('aprobar','nueva_version','prorroga')
    or (c.stage='firma' and choice='prorroga')
    or coalesce(form->>'confirmacion_revision','') <> 'true'
    or nullif(trim(form->>'abogado_proyecta'),'') is null
    or ((c.stage='firma' or (c.stage='proyeccion' and choice='aprobar')) and nullif(trim(form->>'abogado_revisa_firma'),'') is null)
    or (choice='nueva_version' and nullif(trim(form->>'comentarios_nueva_version'),'') is null) then
    return jsonb_build_object('error','invalid');
  end if;
  if choice='prorroga' then
    if coalesce(form->>'nuevo_vencimiento','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then return jsonb_build_object('error','invalid_date'); end if;
    ext:=(form->>'nuevo_vencimiento')::date;
    if ext <= (clock_timestamp() at time zone 'America/Bogota')::date
       or (c.due_at is not null and ext <= (c.due_at at time zone 'America/Bogota')::date) then
      return jsonb_build_object('error','invalid_date');
    end if;
  end if;
  if pdf_b64 is not null then
    if choice <> 'aprobar' or length(pdf_b64)>5333336 or pdf_b64 !~ '^JVBERi0' then return jsonb_build_object('error','invalid_pdf'); end if;
    bytes:=decode(pdf_b64,'base64');
    if octet_length(bytes)>4000000 or substring(bytes from 1 for 5)<>convert_to('%PDF-','UTF8') or position(convert_to('%%EOF','UTF8') in substring(bytes from greatest(1,octet_length(bytes)-2047)))=0 then return jsonb_build_object('error','invalid_pdf'); end if;
  end if;
  if choice='aprobar' and bytes is null then bytes:=c.inherited_pdf; end if;
  if choice='aprobar' and c.draft is null and bytes is null then return jsonb_build_object('error','missing_document'); end if;
  insert into preludio_review_private.decisions(case_id,author_id,payload,pdf)
  values(c.id,actor,
    jsonb_strip_nulls(jsonb_build_object(
     'reference',c.reference,'version',c.version,'stage',c.stage,'decision',choice,'confirmed',true,
     'new_due_date',ext,'comments',left(form->>'comentarios_nueva_version',4000),
     'author',coalesce(nullif(c.details->>'author',''),left(form->>'abogado_proyecta',180)),
     'signer',coalesce(nullif(c.details->>'signer',''),left(form->>'abogado_revisa_firma',180)),
     'applicant',left(form->>'solicitante',180),'identity',left(form->>'documento_identidad',90),
     'email',left(form->>'correo',254),'address',left(form->>'direccion_notificacion',350),
     'entity',left(form->>'entidad_destinataria',250),
     'output',case when bytes is not null then 'pdf_corregido' when choice='aprobar' then 'borrador' end)),bytes)
  returning id into job;
  update preludio_review_private.cases set status='registrada' where id=c.id;
  return jsonb_build_object('registered',true,'job_id',job);
exception when data_exception or check_violation then return jsonb_build_object('error','invalid');
end;
$f$;

create or replace function public.preludio_review_deliver(k text, job_id uuid, operation text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $f$
declare result jsonb;
begin
  if not coalesce(preludio_review_private.valid_key('portal_delivery',k),false) then return jsonb_build_object('error','forbidden'); end if;
  if operation='claim' then
    update preludio_review_private.decisions as d set status='en_transito'
    from preludio_review_private.cases c where d.id=job_id and d.status='pendiente' and c.id=d.case_id
    returning jsonb_build_object('url',c.resume_url,'payload',d.payload || jsonb_build_object('operation_id',d.id,'reviewer_id',d.author_id,
      'corrected_document_id',case when d.pdf is not null then d.id end,'corrected_sha256',encode(sha256(d.pdf),'hex'))) into result;
  elsif operation in ('delivered','uncertain') then
    update preludio_review_private.decisions as d
    set status=case when operation='delivered' then 'entregada' else 'verificar' end,
        sent_at=case when operation='delivered' then now() end
    where d.id=job_id and d.status='en_transito'
    returning jsonb_build_object('recorded',true) into result;
  end if;
  return coalesce(result,jsonb_build_object('error','not_available'));
end;
$f$;

-- The final n8n worker can fetch only its own approved, exact artifact with a
-- dedicated internal key; client sessions cannot read this RPC.
create or replace function public.preludio_review_final_pdf(k text, operation_id uuid, expected_sha256 text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $f$
declare artifact jsonb;
begin
  if not coalesce(preludio_review_private.valid_key('n8n_publish',k),false) then return jsonb_build_object('error','forbidden'); end if;
  select jsonb_build_object('reference',c.reference,'version',c.version,'sha256',expected_sha256,'pdf_b64',replace(encode(d.pdf,'base64'),chr(10),''))
    into artifact
    from preludio_review_private.decisions d join preludio_review_private.cases c on c.id=d.case_id
    where d.id=operation_id and c.stage='firma' and d.status='entregada'
      and d.payload->>'decision'='aprobar' and encode(sha256(d.pdf),'hex')=expected_sha256;
  return coalesce(artifact,jsonb_build_object('error','not_available'));
end;
$f$;

revoke all on function public.preludio_review_final_pdf(text,uuid,text),
 public.preludio_review_publish(text,jsonb),
 public.preludio_review_read(uuid,text), public.preludio_review_submit(uuid,integer,jsonb,text),
 public.preludio_review_deliver(text,uuid,text) from public, anon, authenticated, service_role;
grant execute on function public.preludio_review_final_pdf(text,uuid,text), public.preludio_review_publish(text,jsonb), public.preludio_review_deliver(text,uuid,text) to anon;
grant execute on function public.preludio_review_read(uuid,text), public.preludio_review_submit(uuid,integer,jsonb,text) to authenticated;
notify pgrst,'reload schema';
commit;
