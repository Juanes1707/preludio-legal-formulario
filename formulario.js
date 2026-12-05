'use strict';

const $ = selector => document.querySelector(selector);
const fields = $('#intake');
const primary = $('#petition');
const annexes = $('#attachments');
const lawyer = $('#lawyer');
const notes = $('#notes');
const submit = $('#submit');
const status = $('#status');
const access = $('#demo-access');
const accessGroup = $('#demo-access-group');
const params = new URLSearchParams(location.search);
const productionHost = 'preludio-legal-formulario.vercel.app';
const host = location.hostname || '';
const preview = host !== productionHost && host.endsWith('.vercel.app') && params.get('modo') === 'n8n-test';
const mode = host === productionHost ? (params.get('modo') === 'n8n-test' ? 'test' : 'demo') : preview ? 'test' : 'local';
const intakePath = 'https://demopreludio.app.n8n.cloud/' + (mode === 'test' ? 'webhook-test/' : 'webhook/') + 'preludio-legal-vercel';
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
  setText('#sum-lawyer', lawyer.value.trim() || 'Sin asignar', !lawyer.value.trim());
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
  for (const input of [primary, annexes, lawyer, access]) markInvalid(input, false);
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

fields.addEventListener('submit', async event => {
  event.preventDefault();
  if (submit.disabled) return;
  busy(true, 'Validando…');
  try {
    if (!primary.files.length) return fail('Seleccione el PDF de la petición.', primary);
    if (!lawyer.value.trim()) return fail('Escriba el nombre de quien proyecta la respuesta.', lawyer);
    for (const input of [primary, annexes]) {
      const err = await validate(input);
      if (err) return fail(err, input);
    }
    if (totalSize() > TOTAL_LIMIT) return fail('La petición y los anexos juntos superan los 15 MB.', annexes.files.length ? annexes : primary);
    if (mode === 'local') {
      show('Validación local correcta. Esta vista previa no envió datos a n8n ni asignó un radicado.');
      return status.focus();
    }
    const token = access.value.trim();
    if (!token) return fail('Ingrese el código privado de acceso a la demo.', access);
    const count = 1 + annexes.files.length;
    busy(false); // el diálogo es modal: mientras está abierto no se puede volver a enviar
    const confirmed = await window.avisos.confirmar({
      titulo: '¿Radicar la petición?',
      texto: 'Se enviará' + (count === 1 ? ' el PDF de la petición' : 'n ' + count + ' archivos') + ' (' + formatSize(totalSize()) + ') para su análisis, asignado a ' + lawyer.value.trim() + '. Una vez enviada no se puede retirar desde aquí.',
      aceptar: 'Radicar petición',
    });
    if (!confirmed) return show('No se envió la petición. Revísela y radíquela cuando esté lista.');
    busy(true);
    const payload = new FormData();
    payload.append('pdf_peticion', primary.files[0]);
    for (const file of annexes.files) payload.append('anexos', file);
    payload.append('abogado', lawyer.value.trim());
    payload.append('observaciones', notes.value.trim());
    show('Enviando los archivos a Preludio Legal…');
    const response = await fetch(intakePath, {
      method: 'POST', headers: { Authorization: 'Bearer ' + token },
      body: payload, credentials: 'omit', cache: 'no-store',
      redirect: 'error', signal: AbortSignal.timeout(25_000),
    });
    if (response.status === 401 || response.status === 403) return fail('El código de acceso no es válido.', access);
    if (!response.ok) return fail('El sistema no confirmó la recepción. Antes de repetir el envío, consulte en el portal de abogados si la petición quedó registrada.');
    const receipt = await response.json();
    if (receipt?.received !== true || receipt?.mode !== 'demo') throw new Error('Acuse inesperado');
    // El comprobante conserva lo enviado hasta el próximo cambio; los campos quedan listos para otra petición.
    fields.reset();
    renderFields();
    renderTabs();
    if (tabs[0]) selectTab(tabs[0]);
    stamp(new Date());
    show('Petición cargada correctamente. Preludio Legal la está analizando; en unos minutos el resultado aparecerá en el portal de abogados. Este acuse no es un radicado.', 'ok');
    window.avisos.toast('Petición cargada correctamente.', 'ok');
    status.focus();
  } catch {
    fail('No se pudo confirmar la recepción por un problema de conexión. Antes de repetir el envío, consulte en el portal de abogados si la petición quedó registrada.');
  } finally {
    busy(false);
  }
});

window.addEventListener('pageshow', () => busy(false));
busy(false);
accessGroup.hidden = mode === 'local';
access.disabled = mode === 'local';
access.required = mode !== 'local';
const modeLabel = { local: 'Vista local', demo: 'Demo', test: 'Prueba de integración' }[mode];
for (const chip of document.querySelectorAll('[data-mode-label]')) chip.textContent = modeLabel;
if (mode === 'test') {
  $('#band').innerHTML = '<strong>Prueba de integración.</strong> Use solo documentos ficticios. La escucha de prueba de n8n debe estar abierta.';
}
renderFields();
renderTabs();
