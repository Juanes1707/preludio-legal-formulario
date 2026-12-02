'use strict';

const fields = document.querySelector('#intake');
const primary = document.querySelector('#petition');
const annexes = document.querySelector('#attachments');
const lawyer = document.querySelector('#lawyer');
const submit = document.querySelector('#submit');
const submitLabel = document.querySelector('#submit-label');
const status = document.querySelector('#status');
const params = new URLSearchParams(location.search);
const productionHost = 'preludio-legal-formulario.vercel.app';
const host = location.hostname;
const preview = host !== productionHost && host.endsWith('.vercel.app') && params.get('modo') === 'n8n-test';
const mode = host === productionHost ? (params.get('modo') === 'n8n-test' ? 'test' : 'demo') : preview ? 'test' : 'local';
const intakePath = 'https://demopreludio.app.n8n.cloud/' + (mode === 'test' ? 'webhook-test/' : 'webhook/') + 'preludio-legal-vercel';
const access = document.querySelector('#demo-access');
const accessGroup = document.querySelector('#demo-access-group');
const notes = document.querySelector('#notes');
const MB = 1_000_000;
const summary = Object.fromEntries(['primary', 'annexes', 'details', 'size', 'meter'].map(key => [
  key, document.querySelector('#summary-' + key),
]));
const fileStates = new WeakMap();
const formatMegabytes = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 });

function setSummary(node, text) {
  if (node && node.textContent !== text) node.textContent = text;
}

function refreshSummary() {
  const main = fileStates.get(primary);
  const extras = fileStates.get(annexes);
  const count = annexes.files.length;
  setSummary(summary.primary, main === 'invalid' ? 'Revise el archivo' : main === 'checking' ? 'Comprobando…' : main === 'ready' ? 'PDF adjunto' : 'Sin adjuntar');
  const countText = count === 1 ? '1 adjunto' : count + ' adjuntos';
  setSummary(summary.annexes, count ? countText + (extras === 'invalid' ? ' · revisar' : extras === 'checking' ? ' · comprobando' : '') : 'Ninguno');
  const detailsReady = lawyer.value.trim() && (mode === 'local' || access.value.trim());
  setSummary(summary.details, detailsReady ? 'Completos' : 'Pendientes');
  const weight = [...primary.files, ...annexes.files].reduce((sum, file) => sum + file.size, 0) / MB;
  const weightText = weight > 0 && weight < 0.01 ? 'Menos de 0,01' : formatMegabytes.format(weight);
  setSummary(summary.size, weight > 15 ? weightText + ' MB · supera 15 MB' : weightText + ' MB de 15 MB');
  if (summary.meter) {
    summary.meter.value = Math.min(weight, 15);
    summary.meter.classList.toggle('is-over-limit', weight > 15);
  }
}


function show(message, error = false) {
  status.textContent = message;
  status.classList.toggle('error', error);
  status.hidden = false;
}

const selections = new WeakMap();
async function describeFiles(input) {
  const files = [...input.files];
  const revision = (selections.get(input) || 0) + 1;
  selections.set(input, revision);
  const text = document.querySelector('#' + input.id + '-name');
  const control = input.closest('.file-control');
  const clear = document.querySelector('[data-clear="' + input.id + '"]');
  control.classList.remove('has-file', 'is-invalid');
  input.removeAttribute('aria-invalid');
  if (clear) clear.hidden = !files.length;
  text.textContent = files.length ? 'Comprobando PDF…' : 'Ningún archivo seleccionado';
  fileStates.set(input, files.length ? 'checking' : 'empty');
  refreshSummary();
  if (!files.length) return;
  let issue;
  try { issue = await validate(input); } catch { issue = 'No se pudo leer el PDF. Vuelva a seleccionarlo.'; }
  if (selections.get(input) !== revision) return;
  text.textContent = issue || files.map(file => file.name).join(', ');
  control.classList.toggle('has-file', !issue);
  control.classList.toggle('is-invalid', !!issue);
  if (issue) input.setAttribute('aria-invalid', 'true');
  fileStates.set(input, issue ? 'invalid' : 'ready');
  refreshSummary();
}

for (const input of [primary, annexes]) {
  const control = input.closest('.file-control');
  input.addEventListener('change', () => describeFiles(input));
  document.querySelector('[data-clear="' + input.id + '"]')?.addEventListener('click', () => {
    input.value = '';
    describeFiles(input);
    input.focus();
  });
  if (typeof DataTransfer !== 'function') continue;
  for (const type of ['dragenter', 'dragover']) {
    control.addEventListener(type, event => {
      if (!event.dataTransfer.types.includes('Files')) return;
      event.preventDefault();
      control.classList.add('is-over');
    });
  }
  control.addEventListener('dragleave', event => {
    if (!control.contains(event.relatedTarget)) control.classList.remove('is-over');
  });
  control.addEventListener('drop', event => {
    control.classList.remove('is-over');
    const files = [...event.dataTransfer.files];
    if (!files.length) return;
    event.preventDefault();
    if (!input.multiple && files.length > 1) {
      show('Seleccione un solo PDF para la petición. Los demás archivos van en anexos.', true);
      status.focus();
      return;
    }
    const selection = new DataTransfer();
    for (const file of files) selection.items.add(file);
    input.files = selection.files;
    describeFiles(input);
  });
}

async function validate(input) {
  const files = [...input.files];
  for (const file of files) {
    if (!/\.pdf$/i.test(file.name) || (file.type && !['application/pdf', 'application/octet-stream'].includes(file.type))) {
      return 'Solo se aceptan archivos PDF: ' + file.name;
    }
    if (file.size > 10 * MB) return 'El archivo supera los 10 MB: ' + file.name;
    if (file.size < 5 || await file.slice(0, 5).text() !== '%PDF-') return 'El archivo no tiene una firma PDF válida: ' + file.name;
  }
  return '';
}

fields.addEventListener('submit', async event => {
  event.preventDefault();
  if (submit.disabled) return;
  submit.disabled = true;
  try {
    if (!lawyer.value.trim()) {
      show('Escriba el nombre de quien proyecta la respuesta.', true);
      lawyer.focus();
      return;
    }
    const err = await validate(primary) || await validate(annexes);
    if (err) { show(err, true); status.focus(); return; }
    const size = [...primary.files, ...annexes.files].reduce((sum, file) => sum + file.size, 0);
    if (size > 15 * MB) {
      show('La petición y los anexos juntos superan los 15 MB.', true);
      status.focus();
      return;
    }
    if (mode === 'local') {
      show('Validación local correcta. Esta vista previa no envió datos a n8n ni asignó un radicado.');
      status.focus();
      return;
    }
    const token = access.value.trim();
    if (!token) {
      show('Ingrese el código privado de acceso a la demo.', true);
      access.focus();
      return;
    }
    const payload = new FormData();
    payload.append('pdf_peticion', primary.files[0]);
    for (const file of annexes.files) payload.append('anexos', file);
    payload.append('abogado', lawyer.value.trim());
    payload.append('observaciones', notes.value.trim());
    show('Enviando los archivos a Preludio Legal…');
    if (submitLabel) submitLabel.textContent = 'Enviando…';
    submit.setAttribute('aria-busy', 'true');
    const response = await fetch(intakePath, {
      method: 'POST', headers: { Authorization: 'Bearer ' + token },
      body: payload, credentials: 'omit', cache: 'no-store',
      redirect: 'error', signal: AbortSignal.timeout(25_000),
    });
    if (response.status === 401 || response.status === 403) {
      show('El código de acceso no es válido.', true);
      access.focus();
      return;
    }
    if (!response.ok) {
      show('No se recibió un acuse. Revise el estado en n8n antes de repetir el envío.', true);
      status.focus();
      return;
    }
    const receipt = await response.json();
    if (receipt?.received !== true || receipt?.mode !== 'demo') throw new Error('Acuse inesperado');
    fields.reset();
    describeFiles(primary);
    describeFiles(annexes);
    show('Recibimos los archivos de prueba. Este acuse no es un radicado ni confirma el análisis.');
    status.focus();
  } catch {
    show('No se pudo comprobar la recepción. Revise el estado en n8n antes de repetir el envío.', true);
    status.focus();
  } finally {
    submit.disabled = false;
    submit.removeAttribute('aria-busy');
    if (submitLabel) submitLabel.textContent = 'Radicar petición';
  }
});
window.addEventListener('pageshow', () => {
  submit.disabled = false;
  submit.removeAttribute('aria-busy');
  if (submitLabel) submitLabel.textContent = 'Radicar petición';
  describeFiles(primary);
  describeFiles(annexes);
});
submit.disabled = false;
accessGroup.hidden = mode === 'local';
access.disabled = mode === 'local';
access.required = mode !== 'local';
lawyer.addEventListener('input', refreshSummary);
access.addEventListener('input', refreshSummary);
refreshSummary();
if (mode === 'test') {
  show('Prueba de integración: use solo documentos ficticios. La escucha de prueba debe estar abierta.');
}
