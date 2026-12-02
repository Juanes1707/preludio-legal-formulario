'use strict';
const { randomBytes } = require('node:crypto');
const { renderReview, renderQueue } = (()=>{ const module={exports:{}};
'use strict';

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]
));
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const queuePath = '/abogado/expedientes';
const casePath = id => uuid.test(String(id ?? '')) ? queuePath + '/' + id : '';
const stageName = stage => stage === 'proyeccion' ? 'Proyección' : stage === 'firma' ? 'Revisión y firma' : 'Sin etapa registrada';
const statusLabels = {
  PENDIENTE_PROYECCION: 'Pendiente de proyección',
  PENDIENTE_FIRMA: 'Pendiente de firma',
  APROBADO: 'Aprobado',
  APROBADA: 'Aprobada',
  DEVUELTO: 'Devuelto',
  DEVUELTA: 'Devuelta',
  PRORROGA_REGISTRADA: 'Prórroga registrada',
};
const statusName = status => typeof status === 'string' && status ? (Object.hasOwn(statusLabels, status) ? statusLabels[status] : status) : 'No registrado';
const dateFormatter = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Bogota' });
const dayFormatter = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeZone: 'America/Bogota' });
function displayDate(value) {
  if (typeof value !== 'string' || !value) return 'No registrado';
  const dayOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = new Date(dayOnly ? value + 'T12:00:00-05:00' : value);
  return Number.isFinite(date.getTime()) ? (dayOnly ? dayFormatter : dateFormatter).format(date) : 'No registrado';
}

const css = `
:root{color-scheme:light;font:16px/1.5 "Segoe UI",Arial,sans-serif;--ink:#10253c;--navy:#0d2034;--gold:#b4935b;--gold-ink:#725421;--paper:#fffdfa;--ivory:#f3efe7;--muted:#4e5e6d;--line:#ddd3c2}
*{box-sizing:border-box}body{margin:0;background:var(--ivory);color:var(--ink)}[hidden]{display:none!important}
button,input,select,textarea{font:inherit}
:focus-visible{outline:2px solid #825c24;outline-offset:3px}
.layout{display:grid;grid-template-columns:238px minmax(0,1fr);width:min(1184px,calc(100% - 54px));margin:32px auto;background:var(--paper);border:1px solid var(--line);border-radius:16px;overflow:hidden;box-shadow:0 18px 45px #10253c10}
.brand{display:flex;flex-direction:column;align-items:center;gap:18px;padding:48px 17px;background:radial-gradient(ellipse at 45% 16%,#1d3856,var(--navy) 61%);color:#fbfaf6;border-right:1px solid var(--gold);text-align:center}
.seal{width:116px;aspect-ratio:1;flex:none;border-radius:50%;background:var(--navy) url(/assets/referencia.png) 12.295% 44.8% / 678.832% auto no-repeat;box-shadow:0 0 0 4px #c6a46437,0 12px 30px #0814236b}
.brand p{margin:0}.brand strong{display:block;font:700 27px/1.1 Georgia,serif}.brand span{display:block;margin-top:7px;color:#ebd3a5;font-size:.72rem}
.content{min-width:0;padding:30px 39px 34px}
.header{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px 12px;margin-bottom:6px}
.context{margin:0;color:var(--gold-ink);font-size:.85rem;font-weight:750}
.back{display:inline-flex;align-items:center;min-height:44px;color:#42566d;text-decoration:underline;text-underline-offset:3px;font-size:.88rem}.back:hover{color:var(--navy)}.registry{border:1px solid #ded6c6;border-radius:12px;padding:1rem;margin:1rem 0}.registry dl{display:grid;grid-template-columns:minmax(7rem,1fr) 2fr;gap:.35rem .9rem}.registry dt{font-weight:600}.registry dd{margin:0;overflow-wrap:anywhere}.account-nav{display:flex;align-items:center;gap:14px;flex-wrap:wrap}.logout-form{margin:0}.logout-form button{border:0;background:none;cursor:pointer;padding:0;font:inherit;font-size:.88rem}
h1{font:500 clamp(2.05rem,4.4vw,3.05rem)/1.08 Georgia,serif;letter-spacing:-.035em;margin:0}
.intro{margin:7px 0 15px;color:var(--muted);overflow-wrap:anywhere}
.meta{display:flex;flex-wrap:wrap;gap:8px 21px;margin:0 0 12px;padding:10px 12px;border:1px solid var(--line);border-radius:7px;color:var(--muted);font-size:.83rem}
.meta div{display:flex;gap:5px;flex-wrap:wrap}.meta dt{font-weight:700;color:var(--ink)}.meta dd{margin:0}
.notice{border-inline-start:3px solid var(--gold);padding:9px 12px;margin:0 0 20px;background:#f5ecda;color:#644917;font-size:.84rem;overflow-wrap:anywhere}
.notice.error,.status[data-error=true]{background:#fff0eb;color:#8a3428;border-color:#ac685d}
h2,legend{font:600 1.43rem/1.2 Georgia,serif;margin:0 0 9px;padding:0}h3{font-size:.97rem;margin:0}
.documents{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:11px;margin-bottom:20px}
.document{display:flex;flex-direction:column;min-width:0;padding:13px;border:1px solid var(--line);border-radius:8px;background:white}
.document p,.hint,.subtitle{font-size:.84rem;color:var(--muted);margin:5px 0 9px}
.document p{flex:1}.actions{display:flex;flex-wrap:wrap;gap:6px}
.button,.submit{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:8px 10px;border:1px solid #c4b38d;border-radius:6px;background:var(--paper);color:var(--navy);font-size:.83rem;font-weight:700;text-decoration:none;cursor:pointer}
.button:hover{background:#f3ead6}.button.primary,.submit{color:white;background:var(--navy);border-color:var(--navy)}.button.primary:hover,.submit:not(:disabled):hover{background:#21445e}
.replace{margin-bottom:20px;padding:12px 14px;border:1px dashed #b8a784;border-radius:8px;background:#faf7f0}
.replace label{margin:0;font-size:inherit}
.file-picker{display:grid;gap:5px;overflow-wrap:anywhere}
.file-picker input{max-width:100%;width:100%;min-height:44px;padding:4px 0;color:var(--muted);font-size:.84rem}
.file-picker input::file-selector-button{min-height:36px;border:1px solid #c4b38d;border-radius:5px;padding:5px 8px;background:var(--paper);color:var(--navy);font-weight:700;cursor:pointer}
.file-picker input:hover::file-selector-button{background:#f3ead6}
fieldset{min-width:0;padding:0;border:0;margin:0 0 18px}
.fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:11px 14px}
.wide{grid-column:1/-1}label{display:block;font-size:.85rem;font-weight:700;margin-bottom:4px}
.required{color:var(--gold-ink)}input[type=text],input[type=email],input[type=date],textarea,select{display:block;min-width:0;min-height:44px;width:100%;padding:7px 9px;background:white;border:1px solid #c9c2b6;border-radius:5px;color:var(--ink);font-size:.92rem}
textarea{min-height:68px;resize:vertical}
.confirmation{display:flex;align-items:center;gap:10px;min-height:44px;margin:0 0 8px;cursor:pointer}.confirmation input{width:18px;height:18px;flex:none;accent-color:var(--navy)}
.submit{width:100%;min-height:48px}.submit:disabled{background:#526477;border-color:#526477;cursor:not-allowed}.status{margin:8px 0 0;padding:8px 11px;background:#edf1ed;border-radius:5px;overflow-wrap:anywhere}
.case-list{list-style:none;margin:13px 0 0;padding:0;border-top:1px solid var(--line)}
.case-list li{display:flex;justify-content:space-between;align-items:center;gap:7px 16px;flex-wrap:wrap;border-bottom:1px solid var(--line);padding:10px 0}
.case-list small{display:block;color:var(--muted)}
@media(max-width:850px){.layout{grid-template-columns:1fr;width:min(730px,calc(100% - 30px));margin:18px auto}.brand{padding:14px 18px;flex-direction:row;justify-content:flex-start;gap:15px;border-right:0;border-bottom:1px solid var(--gold);text-align:left}.seal{width:58px}.brand strong{font-size:23px}.brand span{margin-top:3px}.content{padding:21px 24px}}
@media(max-width:560px){.content{padding:17px 16px}.documents,.fields{grid-template-columns:1fr}.case-list li{align-items:flex-start}}
`;

const client = String.raw`
(() => {
  const form = document.getElementById('review');
  if (!form) return;
  const decision = form.elements.decision;
  const date = form.elements.nuevo_vencimiento;
  const comments = form.elements.comentarios_nueva_version;
  const author = form.elements.abogado_proyecta;
  const signer = form.elements.abogado_revisa_firma;
  const upload = form.elements.documento_corregido;
  const choice = document.getElementById('document-choice');
  const preview = document.getElementById('corrected-preview');
  const status = document.getElementById('decision-status');
  const submit = form.querySelector('[type="submit"]');
  let href, pending = false, locked = false, validFile = false, reading = false;
  const show = (message, error = false) => {
    status.textContent = message;
    status.hidden = !message;
    status.dataset.error = String(error);
  };

  function revoke() {
    if (href) URL.revokeObjectURL(href);
    href = undefined;
    preview.hidden = true;
    preview.removeAttribute('href');
  }

  function update() {
    const extend = decision.value === 'prorroga';
    const revise = decision.value === 'nueva_version';
    const approve = decision.value === 'aprobar';
    const signature = form.dataset.stage === 'firma';
    date.disabled = !extend;
    date.required = extend;
    document.getElementById('deadline-field').hidden = !extend;
    comments.disabled = !revise;
    comments.required = revise;
    document.getElementById('comments-field').hidden = !revise;
    signer.required = approve || (signature && revise);
    upload.required = approve && signature && form.dataset.draftReady !== 'true';
    choice.textContent = !approve ? '' : validFile
      ? 'PDF adjunto: ' + upload.files[0].name
      : upload.required
        ? 'No hay borrador disponible. Adjunte el PDF corregido para aprobar.'
        : signature ? (form.dataset.correctedReady === 'true' ? 'Sin un nuevo PDF, se conservará el PDF remitido por proyección.' : 'Sin PDF adjunto, se conservará el borrador vigente.') : 'El expediente pasará a revisión y firma si el registro se confirma.';
    choice.hidden = !choice.textContent;
    submit.disabled = pending || reading || locked;
  }

  async function fileValidity(file) {
    if (!file) return '';
    if (!/\.pdf$/i.test(file.name) || (file.type && file.type !== 'application/pdf') || !file.size)
      return 'Seleccione un archivo PDF válido.';
    if (file.size > 4000000) return 'El PDF excede el límite de 4 MB.';
    const magic = await file.slice(0, 5).text().catch(() => '');
    return magic === '%PDF-' ? '' : 'El archivo no se pudo reconocer como PDF.';
  }

  upload.addEventListener('change', async () => {
    const file = upload.files[0];
    revoke();
    reading = Boolean(file); validFile = false;
    upload.setCustomValidity('');
    update();
    const error = await fileValidity(file);
    if (file !== upload.files[0]) return;
    reading = false;
    upload.setCustomValidity(error);
    if (!error && file) {
      validFile = true;
      href = URL.createObjectURL(new Blob([file], { type: 'application/pdf' }));
      preview.href = href;
      preview.hidden = false;
    }
    show(error, Boolean(error));
    update();
  });

  window.addEventListener('pagehide', revoke);
  window.addEventListener('pageshow', () => {
    if (validFile && !href && upload.files[0]) upload.dispatchEvent(new Event('change'));
  });
  decision.addEventListener('change', update);
  update();

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (pending || reading || locked || !form.reportValidity()) return;
    if (!author.value.trim()) {
      show('Indique quién proyectó la respuesta.', true); author.focus(); return;
    }
    if (comments.required && !comments.value.trim()) {
      show('Describa los cambios que solicita.', true); comments.focus(); return;
    }
    if (signer.required && !signer.value.trim()) {
      show('Indique quién revisa y firma.', true); signer.focus(); return;
    }
    pending = true; update();
    show('Registrando decisión. No cierre esta página.');
    try {
      const data = new FormData(form);
      if (decision.value !== 'aprobar' || !upload.files[0]) data.delete(upload.name);
      if (decision.value === 'aprobar' && form.dataset.stage === 'firma') {
        data.set('archivo_aprobado', upload.files[0] || form.dataset.correctedReady === 'true' ? 'pdf_corregido' : 'borrador_vigente');
      }
      const response = await fetch(form.action, {
        method: 'POST', body: data, credentials: 'same-origin',
        headers: { Accept: 'application/json' }, redirect: 'error'
      });
      const result = await response.json().catch(() => null);
      if (response.ok && result?.registered === true) {
        locked = true;
        show(result.delivered === true
          ? 'Decisión registrada. El flujo confirmó la entrega.'
          : 'Decisión registrada. No se confirmó ningún envío externo.');
      } else if (response.status === 401 || response.status === 403) {
        locked = true;
        show('No fue posible validar su sesión o sus permisos. Vuelva a iniciar sesión.', true);
      } else if (response.status === 409) {
        locked = true;
        show('El expediente cambió o la decisión ya fue procesada. Vuelva a abrirlo antes de continuar.', true);
      } else if (response.status === 413) {
        show('El archivo excede el límite de 4 MB.', true);
      } else if (response.status === 400 || response.status === 422) {
        show('No se aceptó la decisión. Revise los datos y las condiciones del expediente.', true);
      } else {
        locked = true;
        show('No se pudo confirmar el registro. Consulte el expediente antes de reintentar.', true);
      }
    } catch {
      locked = true;
      show('No se pudo confirmar el registro. Consulte el expediente antes de reintentar.', true);
    } finally {
      pending = false; update(); status.focus();
    }
  });
})();
`;

function shell({ title, nonce, body, interactive = false }) {
  return `<!doctype html><html lang="es-CO"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#10253c"><title>${escape(title)} | Preludio Legal</title><style nonce="${escape(nonce)}">${css}</style>${interactive ? `<script nonce="${escape(nonce)}" type="module">${client}</script>` : ''}</head>
<body><main class="layout"><aside class="brand" aria-label="Identidad del bufete"><div class="seal" role="img" aria-label="Logotipo del bufete"></div><p><strong>Soluciones</strong><span>Jurídicas · Contables · Tributarias</span></p></aside><section class="content" aria-labelledby="title">${body}</section></main></body></html>`;
}

function documentPanel({ kind, title, description, path, available }) {
  return `<article class="document"><h3>${title}</h3><p>${description}</p>${available
    ? `<div class="actions"><a class="button primary" href="${path}/documentos/${kind}?vista=1" target="_blank" rel="noopener noreferrer" aria-label="Vista previa: ${title}">Vista previa</a><a class="button" href="${path}/documentos/${kind}" download aria-label="Descargar: ${title}">Descargar</a></div>`
    : '<p>No disponible para esta versión.</p>'}</article>`;
}

function field({ id, label, name, value, type = 'text', required = false, max = 300, wide = false }) {
  return `<div class="field${wide ? ' wide' : ''}"><label for="${id}">${label}${required ? ' <span class="required" aria-hidden="true">*</span>' : ''}</label><input id="${id}" name="${name}" type="${type}" value="${escape(value)}" maxlength="${max}"${required ? ' required' : ''}></div>`;
}

const logout = '<form class="logout-form" method="post" action="/abogado"><button type="submit" class="back" name="accion" value="salir">Cerrar sesión</button></form>';
function dossier(registry,path) {
  if (!registry || registry.error === 'not_found') return '';
  if (registry.error) return '<p class="notice">No se pudo consultar el registro del expediente.</p>';
  const names = {solicitante:'Solicitante',documento_identidad:'Documento de identidad',correo:'Correo',direccion_notificacion:'Dirección de notificación',entidad:'Entidad destinataria',observaciones:'Observaciones',clasificacion:'Clasificación',competencia:'Competencia',alertas:'Alertas',fecha_recepcion_legal:'Recepción registrada',anexos:'Anexos reportados',estado_analisis:'Estado del análisis',plazo_dias:'Plazo estimado',documento_redactado:'Documento generado'};
  const fields=Object.entries(names).filter(([k])=>registry.details?.[k]!=null && registry.details[k]!=='').map(([k,label])=>'<dt>'+label+'</dt><dd>'+escape(typeof registry.details[k]==='object'?JSON.stringify(registry.details[k]):registry.details[k])+'</dd>').join('');
  const docs=(Array.isArray(registry.files)?registry.files:[]).filter(f=>/^[a-f0-9-]{36}$/i.test(f.id||'')).map(f=>{
   const url=path+'/documentos/'+f.id, label=f.slot===0?'Petición original':'Anexo '+Number(f.slot);
   return '<article class="document"><h3>'+label+'</h3><p>'+escape(f.name)+'</p><a class="button" href="'+url+'?vista=1" target="_blank" rel="noopener noreferrer">Ver PDF</a> <a class="button" href="'+url+'">Descargar PDF</a></article>';
  }).join('');
  const history=(Array.isArray(registry.history)?registry.history:[]).map(v=>'<li>'+escape(stageName(v.stage))+' · Versión '+escape(v.version)+' · '+escape(v.decision || v.status)+'</li>').join('');
  return '<section class="registry" aria-label="Ficha del expediente"><h2>Ficha del expediente</h2><dl><dt>Tipo de petición</dt><dd>'+escape(registry.category || 'Por clasificar')+'</dd><dt>Recepción</dt><dd>'+escape(displayDate(registry.receivedAt))+'</dd><dt>Abogado que proyecta</dt><dd>'+escape(registry.assigned?.proyecta || 'Sin nombre registrado')+'</dd><dt>Abogado que firma</dt><dd>'+escape(registry.assigned?.firma || 'Sin nombre registrado')+'</dd>'+fields+'</dl><h3>Petición original y anexos</h3><div class="documents">'+(docs || '<p>Original no disponible para este expediente.</p>')+'</div>'+(history?'<h3>Historial del expediente</h3><ul>'+history+'</ul>':'')+'</section>';
}
function renderReview({ caseData: c, registry, nonce, user, statusMessage }) {
  const path = casePath(c?.id);
  if (!path) throw new TypeError('Expected valid case UUID');
  const signature = c.stage === 'firma';
  const canReview = (signature || c.stage === 'proyeccion') && c.status !== 'registrada';
  const versionReady = Number.isSafeInteger(Number(c.version)) && Number(c.version) > 0;
  const version = versionReady ? String(Number(c.version)) : 'No registrada';
  const message = typeof statusMessage === 'string' ? statusMessage : statusMessage?.message;
  const status = message ? `<p class="notice${statusMessage?.kind === 'error' ? ' error' : ''}" role="status">${escape(message)}</p>` : '';
  const header = `<div class="header"><p class="context">Preludio Legal</p><div class="account-nav"><a class="back" href="${queuePath}">Volver a expedientes</a>${logout}</div></div>
<h1 id="title">Revisión de respuesta</h1><p class="intro">Derecho de petición · ${escape(c.reference || 'Sin radicado registrado')} · Versión ${escape(version)}</p>
<dl class="meta"><div><dt>Etapa</dt><dd>${escape(stageName(c.stage))}</dd></div><div><dt>Estado</dt><dd>${escape(statusName(c.status))}</dd></div><div><dt>Vencimiento registrado</dt><dd>${escape(displayDate(c.dueAt))}</dd></div></dl>
${status}
<p class="notice"><strong>Uso interno.</strong> Verifique los datos, soportes y términos antes de registrar su decisión.</p>`;
  const documents = `<h2>Documentos para revisar</h2><div class="documents">${documentPanel({
    kind: 'borrador', title: 'Borrador preliminar', description: 'Consulte la versión asociada al expediente.', path, available: c.hasDraft === true,
  })}${documentPanel({
    kind: 'analisis', title: 'Análisis interno de la IA', description: 'Consulte las alertas para la revisión. No es un documento de salida.', path, available: c.hasAnalysis === true,
  })}${c.hasCorrected ? `<article class="document"><h3>Versión corregida de proyección</h3><p>PDF recibido de la etapa anterior. Se conserva si no adjunta otro al aprobar.</p><a class="button" href="${path}/documentos/corregido?vista=1" target="_blank" rel="noopener noreferrer">Ver PDF</a> <a class="button" href="${path}/documentos/corregido">Descargar PDF</a></article>` : ''}</div>`;
  const form = canReview && versionReady ? `<form id="review" action="${path}/decision" method="post" enctype="multipart/form-data" data-stage="${c.stage}" data-draft-ready="${c.hasDraft === true || c.hasCorrected === true}" data-corrected-ready="${c.hasCorrected === true}">
<input type="hidden" name="expediente" value="${escape(c.reference || '')}">
<input type="hidden" name="version" value="${version}">
<section class="replace" aria-labelledby="replace-title"><h3 id="replace-title"><label for="corrected">Adjuntar versión corregida</label></h3>
<p class="hint" id="upload-help">PDF de máximo 4 MB. Solo se adjunta al ${signature ? 'aprobar la respuesta' : 'remitir a revisión y firma'}.</p>
<div class="file-picker"><input id="corrected" name="documento_corregido" type="file" accept=".pdf,application/pdf" aria-describedby="upload-help"></div>
<a class="button" id="corrected-preview" target="_blank" rel="noopener noreferrer" hidden>Ver PDF adjunto</a></section>
<fieldset><legend>Decisión del abogado</legend><div class="fields">
<div class="field wide"><label for="decision">Decisión <span class="required" aria-hidden="true">*</span></label>
<select id="decision" name="decision" required><option value="">Seleccione una decisión</option>
<option value="aprobar">${signature ? 'Aprobar respuesta' : 'Remitir a revisión y firma'}</option>
<option value="nueva_version">Solicitar una nueva versión</option>
${signature ? '' : '<option value="prorroga">Registrar prórroga</option>'}</select></div>
<div class="field wide" id="deadline-field" hidden><label for="deadline">Nuevo vencimiento <span class="required" aria-hidden="true">*</span></label><input id="deadline" name="nuevo_vencimiento" type="date" disabled></div>
<div class="field wide" id="comments-field" hidden><label for="comments">Comentarios para la nueva versión <span class="required" aria-hidden="true">*</span></label><textarea id="comments" name="comentarios_nueva_version" maxlength="2000" placeholder="Indique qué debe ajustarse" disabled></textarea></div>
${field({ id:'author', label:'Abogado que proyecta', name:'abogado_proyecta', value:c.author, required:true })}
${field({ id:'signer', label:'Abogado que revisa y firma', name:'abogado_revisa_firma', value:c.signer })}
</div></fieldset>
<fieldset><legend>Datos de notificación</legend><div class="fields">
${field({ id:'applicant', label:'Solicitante', name:'solicitante', value:c.applicant })}
${field({ id:'identity', label:'Documento de identidad', name:'documento_identidad', value:c.identity })}
${field({ id:'email', label:'Correo', name:'correo', value:c.email, type:'email', max:254 })}
${field({ id:'address', label:'Dirección de notificación', name:'direccion_notificacion', value:c.address })}
${field({ id:'entity', label:'Entidad destinataria', name:'entidad_destinataria', value:c.entity, wide:true })}
</div></fieldset>
<label class="confirmation"><input type="checkbox" name="confirmacion_revision" value="true" required> <span>Revisé el documento, confirmé los datos y la decisión es mía.</span></label>
<p class="subtitle" id="document-choice" aria-live="polite" hidden></p>
<noscript><p class="notice">Active JavaScript para registrar una decisión.</p></noscript>
<button class="submit" type="submit" disabled>Registrar decisión</button><p class="status" id="decision-status" role="status" tabindex="-1" hidden></p></form>` : '<p class="notice">No se pueden registrar decisiones en esta etapa o versión.</p>';
  return shell({ title:'Revisión de respuesta', nonce, body:header+dossier(registry,path)+documents+form, interactive:canReview && versionReady });
}

function renderQueue({ cases, nonce, user }) {
  const entries = (Array.isArray(cases) ? cases : []).filter(c => c && casePath(c.id));
  const list = entries.length ? `<ul class="case-list">${entries.map(c => `<li><div><strong>${escape(c.reference || 'Sin radicado registrado')}</strong><small>${escape(stageName(c.stage))} · ${escape(statusName(c.status))}</small><small>Vencimiento: ${escape(displayDate(c.dueAt || c.due_at))}</small></div><a class="button" href="${casePath(c.id)}">Abrir expediente</a></li>`).join('')}</ul>` : '<p class="notice">No hay expedientes disponibles para esta sesión.</p>';
  return shell({ title:'Expedientes', nonce, body:`<div class="header"><p class="context">Preludio Legal</p>${logout}</div><h1 id="title">Expedientes</h1><p class="intro">Casos disponibles para su revisión.</p>${list}` });
}

module.exports = { renderReview, renderQueue };

return module.exports; })();
const { docx, esc } = (()=>{ const module={exports:{}};
'use strict';
const esc = s => String(s ?? '').replace(/[<>&'"]/g, c => ({'<':'&lt;','>':'&gt;','&':'&amp;',"'":'&apos;','"':'&quot;'}[c]));
const clean=s=>String(s??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'');
function crc32(buf) {
 let n=0xffffffff; for(const b of buf){n^=b;for(let k=0;k<8;k++)n=(n>>>1)^((n&1)?0xedb88320:0);}
 return (n^0xffffffff)>>>0;
}
function zip(files) {
 let chunks=[], dir=[], off=0;
 for(const [key,data] of Object.entries(files)){
  let name=Buffer.from(key),body=Buffer.from(data),crc=crc32(body);
  let h=Buffer.alloc(30);h.writeUInt32LE(0x04034b50);h.writeUInt16LE(20,4);h.writeUInt32LE(crc,14);h.writeUInt32LE(body.length,18);h.writeUInt32LE(body.length,22);h.writeUInt16LE(name.length,26);
  let c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt32LE(crc,16);c.writeUInt32LE(body.length,20);c.writeUInt32LE(body.length,24);c.writeUInt16LE(name.length,28);c.writeUInt32LE(off,42);
  chunks.push(h,name,body);dir.push(c,name);off+=h.length+name.length+body.length;
 }
 let end=Buffer.alloc(22),central=Buffer.concat(dir),count=Object.keys(files).length;end.writeUInt32LE(0x06054b50);end.writeUInt16LE(count,8);end.writeUInt16LE(count,10);end.writeUInt32LE(central.length,12);end.writeUInt32LE(off,16);
 return Buffer.concat([...chunks,central,end]);
}
function docx(text) {
 const xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+clean(text).split(/\r?\n/).map(s=>'<w:p><w:r><w:t xml:space="preserve">'+esc(s)+'</w:t></w:r></w:p>').join('')+'<w:sectPr/></w:body></w:document>';
 return zip({
  '[Content_Types].xml':'<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
  '_rels/.rels':'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
  'word/document.xml':xml
 });
}
module.exports={docx,esc};

return module.exports; })();

const PORTAL='/abogado/expedientes', COOKIE='__Host-preludio_auth';
const MAX_PDF=4_000_000, MAX_BODY=4_200_000;
const UUID=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i, KEY=/^[a-f0-9]{64}$/;
const SIZE={decision:30,abogado_proyecta:180,abogado_revisa_firma:180,solicitante:180,documento_identidad:90,
 correo:254,direccion_notificacion:350,entidad_destinataria:250,comentarios_nueva_version:4000,confirmacion_revision:10,nuevo_vencimiento:10};
const safeResume=(raw,stage)=>{
 try{
  const u=new URL(raw);
  return u.origin==='https://demopreludio.app.n8n.cloud'&&!u.username&&!u.password&&!u.hash&&
   /^\/webhook-waiting\/[0-9]+\/(proyeccion|firma)$/.test(u.pathname)&&u.pathname.endsWith('/'+stage)&&
   /^[?A-Za-z0-9_=&%.-]*$/.test(u.search)?u.href:null;
 }catch{return null;}
};
function one(form,name){
 const x=form.getAll(name);
 if(x.length>1||typeof (x[0]??'')!=='string')throw Error('invalid');
 return (x[0]??'').trim();
}
async function limitedForm(req) {
 const type=req.headers['content-type']||'';
 if(!/^multipart\/form-data;\s*boundary=/i.test(type))throw Error('invalid');
 if(Number(req.headers['content-length'])>MAX_BODY)throw Error('too_large');
 const chunks=[];let size=0;
 for await(const c of req){const b=Buffer.from(c);size+=b.length;if(size>MAX_BODY)throw Error('too_large');chunks.push(b);}
 if(!size)throw Error('invalid');
 return new Response(Buffer.concat(chunks),{headers:{'content-type':type}}).formData().catch(()=>{throw Error('invalid');});
}
async function parseDecision(req){
 const fd=await limitedForm(req), form={};
 for(const [name,max] of Object.entries(SIZE)){const v=one(fd,name);if(v.length>max)throw Error('invalid');if(v)form[name]=v;}
 const v=one(fd,'version');if(!/^[1-9][0-9]{0,4}$/.test(v)||+v>10_000)throw Error('invalid');
 if(!['aprobar','nueva_version','prorroga'].includes(form.decision)||form.confirmacion_revision!=='true'||!form.abogado_proyecta)throw Error('invalid');
 if(form.correo&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.correo))throw Error('invalid');
 if(form.decision==='prorroga'){
  const date=form.nuevo_vencimiento;let parsed=new Date(date+'T12:00:00Z');
  if(!/^\d{4}-\d\d-\d\d$/.test(date??'')||Number.isNaN(+parsed)||parsed.toISOString().slice(0,10)!==date)throw Error('invalid_date');
 } else delete form.nuevo_vencimiento;
 if(form.decision==='nueva_version'&&!form.comentarios_nueva_version)throw Error('invalid');
 const files=fd.getAll('documento_corregido');if(files.length>1)throw Error('invalid_pdf');
 let file=files[0],pdf_b64=null;
 if(file&&(typeof file==='string'||file.size)){
  if(form.decision!=='aprobar'||typeof file==='string'||file.size>MAX_PDF||!file.name.toLowerCase().endsWith('.pdf')||
      (file.type&&file.type!=='application/pdf'&&file.type!=='application/octet-stream'))throw Error('invalid_pdf');
  const bytes=Buffer.from(await file.arrayBuffer());
  if(bytes.subarray(0,5).toString()!=='%PDF-'||!bytes.subarray(-2048).includes(Buffer.from('%%EOF')))throw Error('invalid_pdf');
  pdf_b64=bytes.toString('base64');
 }
 return {expected_version:Number(v),form,pdf_b64};
}
function config(){
 const {SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,PRELUDIO_REVIEW_DELIVERY_KEY,PRELUDIO_N8N_REVIEW_KEY}=process.env;
 if(process.env.PRELUDIO_REVIEW_ENABLED!=='true'||process.env.VERCEL_ENV==='production'||
   !/^https:\/\/nojvfpxojqoxdwksdqiq\.supabase\.co\/?$/.test(SUPABASE_URL||'')||
   !/^sb_publishable_[A-Za-z0-9_-]+$/.test(SUPABASE_PUBLISHABLE_KEY||''))return null;
 return {root:SUPABASE_URL.replace(/\/$/,''),publicKey:SUPABASE_PUBLISHABLE_KEY,deliveryKey:PRELUDIO_REVIEW_DELIVERY_KEY,n8nKey:PRELUDIO_N8N_REVIEW_KEY};
}
async function api(c,path,{token,body}={}){
 const headers={apikey:c.publicKey,Accept:'application/json'};
 if(token)headers.Authorization='Bearer '+token;
 if(body)headers['Content-Type']='application/json';
 const r=await fetch(c.root+path,{headers,method:body?'POST':'GET',body:body&&JSON.stringify(body),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(6500)});
 if(!r.ok)return {error:[401,403].includes(r.status)?'forbidden':'unavailable'};
 return r.json().catch(()=>({error:'unavailable'}));
}
const rpc=(c,name,body,token)=>api(c,'/rest/v1/rpc/'+name,{body,token});
const tokenFrom=h=>String(h.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(COOKIE+'='))?.slice(COOKIE.length+1)||'';
function sameOrigin(req){
 const h=req.headers;const allowed=[process.env.VERCEL_URL,process.env.VERCEL_BRANCH_URL].filter(Boolean);
 return allowed.includes(h.host)&&h.origin==='https://'+h.host&&(!h['sec-fetch-site']||h['sec-fetch-site']==='same-origin');
}
async function deliver(c,id,stage) {
 // If Preview transport is not configured, leave a durable pending job. Never send email here.
 if(!KEY.test(c.deliveryKey||'')||!KEY.test(c.n8nKey||''))return 'pendiente';
 const info=await rpc(c,'preludio_review_deliver',{k:c.deliveryKey,job_id:id,operation:'claim'}).catch(()=>null);
 if(!info||info.error)return 'pendiente';
 const url=safeResume(info.url,stage),payload=info.payload;
 let sent=false;
 if(url&&payload?.operation_id===id&&payload.stage===stage){
  try {
   const response=await fetch(url,{method:'POST',headers:{'content-type':'application/json','x-preludio-review-key':c.n8nKey},
    body:JSON.stringify(payload),redirect:'error',signal:AbortSignal.timeout(7500)});
   // Require transport acknowledgement from the receiving branch. A generic success is not proof.
   if(response.ok){let meter=await response.json().catch(()=>null);sent=meter?.accepted===true && meter.operation_id===id;}
  } catch {}
 }
 const state=await rpc(c,'preludio_review_deliver',{k:c.deliveryKey,job_id:id,operation:sent?'delivered':'uncertain'}).catch(()=>null);
 return sent&&state?.recorded===true?'entregada':'verificar';
}
module.exports=async function handler(req,res){
 const nonce=randomBytes(18).toString('base64');
 res.setHeader('Cache-Control','private, no-store, max-age=0');
 res.setHeader('Referrer-Policy','no-referrer');
 res.setHeader('X-Robots-Tag','noindex, nofollow, noarchive');
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Content-Security-Policy',`default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; img-src 'self'; connect-src 'self'; frame-src blob:; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`);
 const send=(status,body,type='text/html; charset=utf-8')=>{res.statusCode=status;res.setHeader('Content-Type',type);res.end(req.method==='HEAD'?undefined:body);};
 const json=(status,body)=>send(status,JSON.stringify(body),'application/json; charset=utf-8');
 const page=(status,title,copy)=>send(status,`<!doctype html><html lang="es-CO"><meta charset="utf-8"><title>${esc(title)}</title><h1>${esc(title)}</h1><p>${esc(copy)}</p><p><a href="${PORTAL}">Volver a expedientes</a></p></html>`);
 const failAuth=()=>{if(req.method==='POST')return json(401,{error:'Tu sesión venció. Vuelve a iniciar sesión.'});res.statusCode=303;res.setHeader('Location','/abogado');res.end();};
 try {
  const c=config();if(!c)return page(404,'Revisión no disponible','Esta función está habilitada solo en el entorno de prueba autorizado.');
  const token=tokenFrom(req.headers);
  if(!token||token.length>3500||!/^[-\w]+\.[-\w]+\.[-\w]+$/.test(token))return failAuth();
  const u=await api(c,'/auth/v1/user',{token});
  if(u?.error==='forbidden')return failAuth();
  if(!UUID.test(u?.id||''))return page(503,'Acceso no disponible','No fue posible verificar la sesión.');
  const params=new URL(req.url,'https://portal.invalid').searchParams;
  const route=params.get('r')||'queue',id=params.get('id'),doc=params.get('doc');
  if((route!=='queue'&&!UUID.test(id||''))||!['queue','case','doc','decision'].includes(route))
    return page(404,'No disponible','El expediente no está asignado a esta cuenta o no existe.');
  if(route==='decision'){
   if(req.method!=='POST')return json(405,{error:'Método no permitido.'});
   if(!sameOrigin(req))return json(403,{error:'Vuelve a abrir el formulario de revisión.'});
   const parsed=await parseDecision(req).catch(e=>({invalid:e.message}));
   if(parsed.invalid){
    const big=parsed.invalid==='too_large';return json(big?413:422,{error:big?'El archivo supera el límite de 4 MB.':'Verifica la decisión, los campos obligatorios y el PDF (máximo 4 MB).'});
   }
   const info=await rpc(c,'preludio_review_read',{case_id:id},token);
   if(!info||info.error)return json(info?.error==='unavailable'?503:404,{error:'No pudimos verificar este expediente.'});
   const record=await rpc(c,'preludio_review_submit',{case_id:id,...parsed},token);
   if(!UUID.test(record?.job_id||'')||record.registered!==true){
    const stale=record?.error==='stale';const unavailable=record?.error==='unavailable';return json(stale?409:unavailable?503:422,{error:stale?
     'Esta versión cambió o ya recibió una decisión. Actualiza la página.':unavailable?'No pudimos registrar la decisión. Consulta el expediente antes de reintentar.':
     'Revisa el adjunto, los datos obligatorios y la fecha de prórroga, si aplica.'});
   }
   const status=await deliver(c,record.job_id,info.stage).catch(()=> 'verificar');
   return json(202,{registered:true,delivered:status==='entregada',status,message:status==='entregada'?
     'Decisión recibida por n8n. Esto no confirma un envío al solicitante.':
     status==='verificar'?'Decisión registrada. Falta confirmar la recepción en n8n. No vuelvas a enviarla.':
     'Decisión registrada. El envío a n8n está pendiente; no se notificó al solicitante.'});
  }
  if(!['GET','HEAD'].includes(req.method))return page(405,'Método no permitido','Abre el expediente desde el portal.');
  if(route==='doc'&&UUID.test(doc||'')){
   if(process.env.PRELUDIO_REGISTRY_ENABLED!=='true')return page(404,'Documento no disponible','Este archivo no está disponible.');
   const file=await rpc(c,'preludio_registry_read_review',{p_review:id,p_document:doc},token);
   if(!file||file.error||!/^[-a-f0-9]{36}\/[0-8]-[a-f0-9]{64}\.pdf$/.test(file.key||''))
    return page(404,'Documento no disponible','Este archivo no está asignado a la sesión.');
   // Storage applies the same user's row policy before issuing the link.
   const bucketPath='/object/sign/preludio-expedientes-demo/'+file.key;
   const result=await api(c,'/storage/v1'+bucketPath,{body:{expiresIn:60},token});
   let url;try{const raw=result.signedURL;
    if(typeof raw!=='string'||!raw.startsWith(bucketPath+'?token='))throw Error();
    url=new URL('/storage/v1'+raw,c.root);
    if(url.origin!==c.root||url.pathname!=='/storage/v1'+bucketPath||url.hash||!url.searchParams.get('token'))throw Error();
   }catch{return page(503,'Documento no disponible','No se pudo abrir el PDF. Intenta nuevamente.');}
   if(params.get('vista')!=='1')url.searchParams.set('download',String(file.name||'Documento.pdf').replace(/[^\p{L}\p{N} .,()_-]/gu,'_'));
   res.statusCode=303;res.setHeader('Location',url.href);return res.end();
  }
  const data=await rpc(c,'preludio_review_read',route==='queue'?{}:{case_id:id,...(route==='doc'?{document_kind:doc}:{})},token);
  if(data?.error)return page(data.error==='unavailable'?503:404,'Expediente no disponible','No pudimos abrirlo para esta cuenta.');
  if(route==='queue')return send(200,renderQueue({cases:Array.isArray(data)?data:[],nonce,user:{id:u.id}}));
  if(route==='case'){
   const registry=process.env.PRELUDIO_REGISTRY_ENABLED==='true'
    ?await rpc(c,'preludio_registry_read_review',{p_review:id},token).catch(()=>({error:'unavailable'})):null;
   return send(200,renderReview({caseData:data,registry,nonce,user:{id:u.id}}));
  }
  if(doc==='corregido'&&typeof data.pdf_b64==='string'){
   if(!data.pdf_b64.startsWith('JVBERi0')||data.pdf_b64.length>5_333_336)return page(404,'Documento no disponible','No hay PDF para esta versión.');
   const bytes=Buffer.from(data.pdf_b64,'base64');
   const file='Version_corregida_'+String(data.reference).replace(/[^A-Za-z0-9-]/g,'')+'_v'+Number(data.version)+'.pdf';
   res.setHeader('Content-Disposition',(params.get('vista')==='1'?'inline':'attachment')+'; filename="'+file+'"');
   return send(200,bytes,'application/pdf');
  }
  if(!['borrador','analisis'].includes(doc)||typeof data?.body!=='string'||!data.body.trim())
    return page(404,'Documento no disponible','No hay documento de este tipo para esta versión.');
  const filename=(doc==='borrador'?'Borrador_':'Analisis_interno_')+String(data.reference).replace(/[^A-Za-z0-9-]/g,'')+'_v'+Number(data.version)+'.docx';
  if(params.get('vista')==='1')return send(200,`<!doctype html><html lang="es-CO"><meta charset="utf-8"><title>${doc==='borrador'?'Borrador preliminar':'Análisis interno de la IA'}</title><main><h1>${doc==='borrador'?'Borrador preliminar':'Análisis interno de la IA'}</h1><pre>${esc(data.body)}</pre></main></html>`);
  res.setHeader('Content-Disposition','attachment; filename="'+filename+'"');
  return send(200,docx(data.body),'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
 } catch {
  return req.method==='POST'?json(503,{error:'No pudimos verificar el resultado. Consulta el expediente antes de reintentar.'}):
    page(503,'Revisión temporalmente no disponible','Intenta volver a la bandeja.');
 }
};
