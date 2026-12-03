begin;

-- No account is enabled by this migration. Provision an explicit named
-- supervisor only through a separate administrator-reviewed operation.
create table if not exists preludio_review_private.supervision_allows (
  user_id uuid primary key references auth.users(id) on delete cascade,
  active boolean not null default false,
  created_at timestamptz not null default clock_timestamp()
);
alter table preludio_review_private.supervision_allows enable row level security;
revoke all on table preludio_review_private.supervision_allows from public, anon, authenticated, service_role;

create index if not exists preludio_expedientes_supervision_idx
 on preludio_review_private.expedientes(proyecta, created_at desc, id)
 where ingest_status='ready';

create or replace function preludio_review_private.supervision_is_allowed(actor uuid)
returns boolean language sql stable security definer set search_path=pg_catalog
as $f$
 select exists (
   select 1 from preludio_review_private.supervision_allows a
   join public.preludio_staff s on s.user_id=a.user_id
   where a.user_id=actor and a.active and s.active and s.role in ('abogado','administrador')
 );
$f$;
revoke all on function preludio_review_private.supervision_is_allowed(uuid) from public, anon, authenticated, service_role;

create or replace function public.preludio_supervision_habilitada()
returns boolean language sql stable security definer set search_path=pg_catalog
as $f$
 select preludio_review_private.supervision_is_allowed(auth.uid());
$f$;
revoke all on function public.preludio_supervision_habilitada() from public, anon, authenticated, service_role;
grant execute on function public.preludio_supervision_habilitada() to authenticated;

-- Only scoped metadata. There is no way to fetch file bytes, filenames' Storage
-- keys, workflow resume URLs, extracted text, or arbitrary dossier attributes.
create or replace function public.preludio_supervision(
 p_radicado text default null,
 p_query text default null,
 p_estado text default null,
 p_limit integer default 25,
 p_offset integer default 0
) returns jsonb
language plpgsql stable security definer
set search_path=pg_catalog
as $f$
declare
 actor uuid := auth.uid();
 ref text := nullif(upper(btrim(coalesce(p_radicado,''))), '');
 q text := nullif(lower(btrim(coalesce(p_query,''))), '');
 state_filter text := nullif(btrim(coalesce(p_estado,'')), '');
 page_size integer := coalesce(p_limit,25);
 page_start integer := coalesce(p_offset,0);
 parent_id uuid;
 info jsonb;
 listing jsonb;
 docs jsonb;
 decisions jsonb;
 events jsonb;
 decisions_more boolean;
 events_more boolean;
 total_found bigint;
begin
 if actor is null or not preludio_review_private.supervision_is_allowed(actor)
 then return jsonb_build_object('error','forbidden'); end if;

 if (ref is not null and (ref !~ '^[A-Z0-9-]{1,80}$' or q is not null or state_filter is not null))
    or (q is not null and char_length(q)>80)
    or (state_filter is not null and state_filter not in (
      'registrado','en_proyeccion','en_firma','decision_en_validacion',
      'version_sustituida','prorroga_registrada','aviso_prorroga_validado','cierre_validado',
      'en_proceso','pendiente_proyeccion','pendiente_firma','cerrado'))
    or page_size not between 1 and 100 or page_start not between 0 and 10000
 then return jsonb_build_object('error','invalid'); end if;

 with scoped as materialized (
   select e.id,e.radicado,e.received_at,e.due_at,e.categoria,e.created_at,e.proyecta,e.firma
   from preludio_review_private.expedientes e
   where e.proyecta=actor and e.ingest_status='ready'
     and not exists(select 1 from preludio_review_private.legacy_rows l where l.radicado=e.radicado)
     and (ref is null or e.radicado=ref)
     and (q is null or strpos(lower(e.radicado),q)>0 or strpos(lower(coalesce(e.categoria,'')),q)>0)
 ),
 latest as (
   select e.*, c.id as current_case, c.stage, c.status, c.version,c.proyecta_label,c.firma_label,
     case
       when t.closed then 'cierre_validado'
       when t.ext_notice then 'aviso_prorroga_validado'
       when t.replaced then 'version_sustituida'
       when t.ext_recorded then 'prorroga_registrada'
       when c.stage='firma' and c.status='registrada' then 'decision_en_validacion'
       when c.stage='firma' or t.sign_requested then 'en_firma'
       when c.stage='proyeccion' and c.status='registrada' then 'decision_en_validacion'
       when c.stage='proyeccion' then 'en_proyeccion'
       else 'registrado'
     end as state
   from scoped e
   left join lateral (
     select c.id,c.stage,c.status,c.version,
       nullif(left(btrim(c.details->>'author'),180),'') as proyecta_label,
       nullif(left(btrim(c.details->>'signer'),180),'') as firma_label
     from preludio_review_private.cases c
     where c.expediente_id=e.id and c.reference=e.radicado
       and c.assigned_to=case when c.stage='proyeccion' then e.proyecta else e.firma end
     order by c.version desc, (c.stage='firma') desc, c.id
     limit 1
   ) c on true
   left join lateral (
     select bool_or(t.tipo='cierre_validado') closed,
       bool_or(t.tipo='aviso_prorroga_validado') ext_notice,
       bool_or(t.tipo='version_sustituida') replaced,
       bool_or(t.tipo='prorroga_registrada') ext_recorded,
       bool_or(t.tipo='firma_solicitada') sign_requested
     from preludio_review_private.expediente_transiciones t
     where t.expediente_id=e.id and t.version=c.version
   ) t on true
 ),
 filtered as (
   select e.* from latest e
   where state_filter is null or e.state=state_filter
     or state_filter='en_proceso' and e.state<>'cierre_validado'
     or state_filter='pendiente_proyeccion' and e.state='en_proyeccion'
     or state_filter='pendiente_firma' and e.state='en_firma'
     or state_filter='cerrado' and e.state='cierre_validado'
 ),
 page as (
   select e.* from filtered e
   order by e.created_at desc,e.id desc
   limit case when ref is null then page_size else 1 end
   offset case when ref is null then page_start else 0 end
 ),
 summaries as (
   select e.id,e.created_at,
     jsonb_build_object(
       'radicado',e.radicado,'category',e.categoria,'receivedAt',e.received_at,'dueAt',e.due_at,
       'latestVersion',e.version,'currentStage',e.stage,'state',e.state,
       'proyecta',coalesce(e.proyecta_label,'Responsable de proyección'),
       'firma',coalesce(e.firma_label,'Responsable de firma'),
       'overdue',e.state<>'cierre_validado' and coalesce(e.due_at<statement_timestamp(),false),
       'documentCount',(select count(*) from preludio_review_private.expediente_documents d where d.expediente_id=e.id),
       -- A working link only for the caller's existing pending projection.
       'reviewCaseId',case when e.stage='proyeccion' and e.status='pendiente'
                         and e.state='en_proyeccion' then e.current_case end
     ) as summary
   from page e
 )
 select
   (select count(*) from filtered),
   (select coalesce(jsonb_agg(s.summary order by s.created_at desc,s.id desc),'[]'::jsonb) from summaries s),
   (select s.id from summaries s limit 1)
 into total_found,listing,parent_id;

 if ref is null then
   return jsonb_build_object('allowed',true,'items',listing,'total',total_found,'limit',page_size,'offset',page_start);
 elsif parent_id is null then
   -- A missing and another supervisor's radicado intentionally look identical.
   return jsonb_build_object('error','not_found');
 end if;
 info := listing->0;

 select coalesce(jsonb_agg(jsonb_build_object('slot',d.slot,'name',d.file_name,'type',d.mime,'size',d.byte_length)
          order by d.slot),'[]'::jsonb) into docs
 from preludio_review_private.expediente_documents d where d.expediente_id=parent_id;

 -- Store no new actor profile. actor is a stored label, never claimed as
 -- verified identity. Only show decisions by the recorded stage assignee.
 with recent as (
   select c.version,c.stage,c.status,c.created_at,d.status as delivery,d.created_at as decision_at,
     d.payload->>'decision' as decision,
     nullif(left(btrim(case when c.stage='proyeccion' then d.payload->>'author'
                           else d.payload->>'signer' end),180),'') as actor_label,
     case when d.payload->>'output' in ('borrador','pdf_corregido') then d.payload->>'output' end as document_choice
   from preludio_review_private.cases c
   join preludio_review_private.expedientes e on e.id=c.expediente_id
   left join preludio_review_private.decisions d on d.case_id=c.id and d.author_id=c.assigned_to
   where c.expediente_id=parent_id and c.reference=ref
     and c.assigned_to=case when c.stage='proyeccion' then e.proyecta else e.firma end
   order by c.version desc,(c.stage='firma') desc,c.created_at desc,c.id
   limit 101
 ), marked as (
   select r.*,row_number() over (order by r.version desc,(r.stage='firma') desc,r.created_at desc) as seq
   from recent r
 )
 select coalesce(jsonb_agg(jsonb_build_object(
   'version',r.version,'stage',r.stage,'status',r.status,'decision',
   case when r.decision in ('aprobar','nueva_version','prorroga') then r.decision end,
   'at',coalesce(r.decision_at,r.created_at),'decisionDelivery',r.delivery,
   'actor',r.actor_label,'documentChoice',r.document_choice)
   order by r.version,(r.stage='firma'),r.created_at) filter (where r.seq<=100),'[]'::jsonb),
   count(*)>100
 into decisions,decisions_more from marked r;

 with recent as (
   select t.id,t.version,t.tipo,t.created_at
   from preludio_review_private.expediente_transiciones t
   where t.expediente_id=parent_id order by t.created_at desc,t.id desc limit 101
 ), marked as (
   select r.*,row_number() over (order by r.created_at desc,r.id desc) as seq from recent r
 )
 select coalesce(jsonb_agg(jsonb_build_object('version',r.version,'tipo',r.tipo,'at',r.created_at)
          order by r.created_at,r.id) filter (where r.seq<=100),'[]'::jsonb),
   count(*)>100
 into events,events_more from marked r;

 return jsonb_build_object('allowed',true,'expediente', info || jsonb_build_object(
   'documents',docs,'history',decisions,'transitions',events,
   'historyTruncated',decisions_more or events_more));
end;
$f$;

revoke all on function public.preludio_supervision(text,text,text,integer,integer) from public, anon, authenticated, service_role;
grant execute on function public.preludio_supervision(text,text,text,integer,integer) to authenticated;

notify pgrst,'reload schema';
commit;
