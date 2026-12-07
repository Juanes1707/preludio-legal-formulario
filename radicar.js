'use strict';

const $ = selector => document.querySelector(selector);
const fields = $('#intake');
const primary = $('#petition');
const annexes = $('#attachments');
const notes = $('#notes');
const submit = $('#submit');
const status = $('#status');
const MB = 1_000_000;
const FILE_LIMIT = 10 * MB;
const TOTAL_LIMIT = 15 * MB;
const decimal = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 });
const clock = new Intl.DateTimeFormat('es-CO', { hour: 'numeric', minute: '2-digit' });
const dateTime = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

const tabs = [...document.querySelectorAll('[role="tab"]')];
const panelOf = tab => document.getElementById(tab.getAttribute('aria-controls'));
const tabStates = { complete: 'Completa', incomplete: 'Incompleta', error: 'Con error' };

const formatSize = bytes => bytes < MB ? Math.max(1, Math.round(bytes / 1000)) + ' KB' : decimal.format(bytes / MB) + ' MB';
const totalSize = () => [...primary.files, ...annexes.files].reduce((sum, file) => sum + file.size, 0);

function show(message, tone = '') {
  status.textContent = message;
  status.className = 'status' + (tone ? ' ' + tone : '');
  status.hidden = false;
}

function setText(selector, text, empty = false) {
  const node = $(selector);
  node.textContent = text;
  node.classList.toggle('is-empty', empty);
}

function fileRow(file) {
  const row = document.createElement('li');
  const tag = document.createElement('span');
  const name = document.createElement('span');
  const size = document.createElement('span');
  tag.className = 'file-tag';
  tag.textContent = 'PDF';
  tag.setAttribute('aria-hidden', 'true');
  name.className = 'name';
  name.textContent = file.name;
  size.className = 'size' + (file.size > FILE_LIMIT ? ' is-over' : '');
  size.textContent = formatSize(file.size);
  row.append(tag, name, size);
  return row;
}

// Campos visibles: zonas de archivo, medidor y contador.
function renderFields() {
  const [file] = primary.files;
  const drop = $('#petition-drop');
  drop.classList.toggle('is-filled', Boolean(file));
  $('#petition-name .drop-title').textContent = file ? file.name : 'Seleccione el PDF de la petición';
  const sub = $('#petition-name .drop-sub');
  sub.textContent = file ? formatSize(file.size) : 'o arrástrelo a este recuadro';
  sub.classList.toggle('is-over', Boolean(file && file.size > FILE_LIMIT));
  $('#attachments-list').replaceChildren(...[...annexes.files].map(fileRow));
  $('#attachments-name').textContent = annexes.files.length ? 'Cambiar anexos' : 'Agregar anexos';
  const size = totalSize();
  $('#size-text').textContent = (size ? formatSize(size) : '0 MB') + ' de 15 MB';
  $('#meter-fill').style.width = Math.min(100, size / TOTAL_LIMIT * 100) + '%';
  $('#meter').classList.toggle('is-over', size > TOTAL_LIMIT);
  $('#notes-count').textContent = notes.value.length + ' / 2000';
}

// Comprobante: refleja lo que se va a enviar.
function renderSummary() {
  const [file] = primary.files;
  const count = annexes.files.length;
  setText('#sum-petition', file ? file.name : 'Sin archivo', !file);
  setText('#sum-annexes', count ? count + (count === 1 ? ' archivo' : ' archivos') : 'Ninguno', !count);
  setText('#sum-size', $('#size-text').textContent);
}

function stamp(received) {
  $('#stamp').classList.toggle('is-received', Boolean(received));
  $('#stamp-title').textContent = received ? 'Recibido' : 'Sin enviar';
  $('#stamp-time').textContent = received ? clock.format(received) : '';
  setText('#sum-received', received ? dateTime.format(received) : 'Al enviar');
}

function markInvalid(input, invalid) {
  (input === primary ? $('#petition-drop') : input === annexes ? $('#attachments-box') : input).classList.toggle('is-invalid', invalid);
  if (invalid) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
}

// Pestañas: ocultar un panel no borra sus campos. Cada pestaña muestra si está completa, incompleta o con error.
function renderTabs() {
  for (const tab of tabs) {
    const panel = panelOf(tab);
    const filled = [...panel.querySelectorAll('[required]')].every(input => input.type === 'file' ? input.files.length : input.value.trim());
    const state = panel.querySelector('.is-invalid, .is-over') ? 'error' : filled ? 'complete' : 'incomplete';
    tab.dataset.state = state;
    tab.querySelector('.tab-state').textContent = tabStates[state];
  }
}

function selectTab(target, focus = false) {
  for (const tab of tabs) {
    const on = tab === target;
    tab.setAttribute('aria-selected', String(on));
    tab.tabIndex = on ? 0 : -1;
    panelOf(tab).hidden = !on;
  }
  if (focus) target.focus();
}

for (const tab of tabs) {
  tab.addEventListener('click', () => selectTab(tab));
  tab.addEventListener('keydown', event => {
    const keys = { ArrowLeft: -1, ArrowRight: 1, Home: -Infinity, End: Infinity };
    if (!(event.key in keys)) return;
    event.preventDefault();
    const step = keys[event.key];
    const index = Number.isFinite(step) ? (tabs.indexOf(tab) + step + tabs.length) % tabs.length : step < 0 ? 0 : tabs.length - 1;
    selectTab(tabs[index], true);
  });
}
for (const button of document.querySelectorAll('[data-tab]')) {
  button.addEventListener('click', () => selectTab(document.getElementById(button.dataset.tab), true));
}

function refresh() {
  status.hidden = true;
  for (const input of [primary, annexes]) markInvalid(input, false);
  renderFields();
  renderSummary();
  renderTabs();
  stamp(null);
}

fields.addEventListener('input', refresh);
fields.addEventListener('change', refresh);
for (const zone of ['#petition-drop', '.annex-add']) {
  const node = $(zone);
  if (!node) continue;
  node.addEventListener('dragenter', () => node.classList.add('is-dragging'));
  for (const type of ['dragleave', 'drop']) node.addEventListener(type, () => node.classList.remove('is-dragging'));
}

async function validate(input) {
  const files = [...input.files];
  for (const file of files) {
    if (!/\.pdf$/i.test(file.name) || (file.type && !['application/pdf', 'application/octet-stream'].includes(file.type))) {
      return 'Solo se aceptan archivos PDF: ' + file.name;
    }
    if (file.size > FILE_LIMIT) return 'El archivo supera los 10 MB: ' + file.name;
    if (file.size < 5 || await file.slice(0, 5).text() !== '%PDF-') return 'El archivo no tiene una firma PDF válida: ' + file.name;
  }
  return '';
}

function fail(message, input) {
  show(message, 'error');
  if (input) markInvalid(input, true);
  renderTabs();
  // Lleva a la pestaña del campo con error; el mensaje sigue visible en el comprobante.
  const tab = input && tabs.find(t => panelOf(t).contains(input));
  if (tab) selectTab(tab);
  (input && input !== primary && input !== annexes ? input : status).focus();
}

function busy(on, label = 'Enviando…') {
  submit.disabled = on;
  submit.setAttribute('aria-busy', String(on));
  submit.textContent = on ? label : 'Radicar petición';
}

const buttonStatus = $('#radicacion-consultar');
const ticketKey = 'preludio-intake-receipt-v1';
let proofWidget, challenge='', configuration, ticket, polls;
const messages = {
  unavailable:'No pudimos conectar con la radicación. Intente más tarde.',
  disabled:'La radicación sin código no está activa en este enlace.',
  challenge:'No se pudo completar la verificación. Vuelva a intentarlo.',
  limit:'Se alcanzó el límite de envíos por el momento. Intente más tarde.',
  invalid_files:'Revise los archivos: máximo 8 anexos, 10 MB por PDF y 15 MB en total.',
  missing_files:'No se encontraron todos los archivos de esta carga.',
  expired:'La solicitud de carga expiró.',
  not_found:'El comprobante ya no está disponible en este enlace.',
};
async function rpc(payload,timeout=14_000) {
  const r=await fetch('/api/radicacion',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(payload),credentials:'same-origin',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(timeout)});
  const v=await r.json();
  if (!r.ok) throw new Error(v.error || 'unavailable');
  return v;
}
function saveTicket(t) {
  ticket=t;
  try { if (t) sessionStorage.setItem(ticketKey,JSON.stringify(t)); else sessionStorage.removeItem(ticketKey); } catch {}
  buttonStatus.hidden=!t;
}
function popupError(error) { show(messages[error.message]||messages.unavailable,'error'); }
async function initialize() {
  busy(true,'Cargando…');
  try {
    configuration=await rpc({action:'config'});
    if (!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(configuration.storageOrigin)) throw new Error('unavailable');
    const script=document.createElement('script');
    script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    await new Promise((resolve,reject)=>{script.onload=resolve;script.onerror=reject;document.head.append(script);});
    proofWidget=window.turnstile.render('#radicacion-verificacion',{sitekey:configuration.siteKey,action:'radicacion',
      language:'es',callback:value=>{challenge=value;},'expired-callback':()=>{challenge='';},'error-callback':()=>{challenge='';}});
    try { const t=JSON.parse(sessionStorage.getItem(ticketKey)); if(t?.id&&t?.proof)saveTicket(t); } catch {}
    busy(false);
  } catch(e) { popupError(e); busy(true,'Radicación no disponible'); }
}
function updateReceipt(result) {
  clearTimeout(polls);
  const state=result.state;
  if (state==='registered'&&/^DP-SB-[0-9-]{1,60}$/.test(result.radicado||'')) {
    show('Petición radicada. Número de radicado: '+result.radicado+'. Guárdelo como constancia.','ok');
    stamp(new Date());
    saveTicket(null);
    return false;
  }
  if (state==='duplicate') show('No se creó otro expediente. Si necesita confirmar un envío anterior, consulte al despacho.','error');
  else if (state==='review_required') show('El despacho debe revisar este envío antes de asignarle un radicado. No vuelva a enviarlo mientras se verifica.');
  else if (state==='uploading') show('El envío todavía no empezó. Pulsa «Consultar estado» para completar esta misma carga.');
  else if (state==='processing') show('Archivos recibidos. La petición se está registrando. Puede consultar el estado desde esta pestaña.');
  else show('Los archivos quedaron guardados, pero no se pudo confirmar el procesamiento. Consulte el estado sin repetir la radicación.');
  if(state==='duplicate') saveTicket(null);
  return state==='processing' || state==='uncertain';
}
async function consult(remaining=0, resume=false) {
  if (!ticket) return;
  const t=ticket;
  buttonStatus.disabled=true;
  try {
    let out=await rpc({action:'status',...t});
    if (resume&&out.state==='uploading') out=await rpc({action:'finish',...t},40_000);
    if(ticket===t && updateReceipt(out) && remaining>0) polls=setTimeout(()=>consult(remaining-1), 3500);
  } catch (e) {
    popupError(e);
    if (e.message==='expired'||e.message==='not_found') saveTicket(null);
  } finally { buttonStatus.disabled=false; }
}
buttonStatus.addEventListener('click',()=>{clearTimeout(polls); consult(7,true);});
fields.addEventListener('submit',async event=>{
  event.preventDefault();
  if (submit.disabled||!configuration) return;
  if (ticket) { show('Primero consulte el estado del envío anterior, sin volver a radicar.'); return; }
  busy(true,'Validando…');
  let complete=false;
  try {
    if (!primary.files.length) return fail('Seleccione el PDF de la petición.', primary);
    if (annexes.files.length>8) return fail('Se admiten hasta 8 anexos.',annexes);
    for (const item of [primary,annexes]) {const err=await validate(item);if(err)return fail(err,item);}
    if (totalSize()>TOTAL_LIMIT) return fail(messages.invalid_files,annexes);
    if (!challenge) return show('Complete la verificación de seguridad para continuar.','error');
    const files=[primary.files[0],...annexes.files];
    const confirmed=await window.avisos.confirmar({titulo:'¿Radicar la petición?',
      texto:'Se enviarán '+files.length+' archivo(s) al despacho ('+formatSize(totalSize())+').',aceptar:'Radicar petición'});
    if (!confirmed) return;
    const start=await rpc({action:'begin',files:files.map(({name,size})=>({name,size})),notes:notes.value.trim(),challenge});
    if (!Array.isArray(start.urls)||files.length!==start.urls.length) throw new Error('unavailable');
    busy(true,'Cargando archivos…');
    for (let i=0;i<files.length;i++) {
      const url=new URL(start.urls[i]);
      if (url.origin!==configuration.storageOrigin || url.pathname!=='/storage/v1/object/upload/sign/preludio-public-intake/'+start.id+'/'+i+'.pdf') throw new Error('unavailable');
      const f=new FormData();
      f.append('cacheControl','0');
      f.append('',files[i],files[i].name);
      const r=await fetch(url,{method:'PUT',body:f,headers:{'x-upsert':'false'},
        credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(75_000)});
      if(!r.ok) throw new Error('unavailable');
    }
    saveTicket({id:start.id,proof:start.proof});
    complete=true;
    busy(true,'Registrando…');
    const out=await rpc({action:'finish',...ticket}, 40_000);
    fields.reset(); renderFields(); renderTabs();
    if (updateReceipt(out)) polls=setTimeout(()=>consult(7),3500);
  } catch(e) {
    if(complete) {
      show('Los archivos se cargaron, pero no se confirmó el registro. Consulte el estado antes de volver a enviar.');
    } else popupError(e);
  } finally {
    if(proofWidget!==undefined) window.turnstile.reset(proofWidget);
    challenge=''; busy(false);
  }
});
initialize();
