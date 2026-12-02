'use strict';

const fields = document.querySelector('#intake');
const primary = document.querySelector('#petition');
const annexes = document.querySelector('#attachments');
const lawyer = document.querySelector('#lawyer');
const submit = document.querySelector('#submit');
const status = document.querySelector('#status');
const params = new URLSearchParams(location.search);
const productionHost = 'preludio-legal-formulario.vercel.app';
const host = location.hostname;
const preview = host !== productionHost && /^[a-z0-9-]+\.vercel\.app$/i.test(host) && params.get('modo') === 'n8n-test';
const mode = host === productionHost ? (params.get('modo') === 'n8n-test' ? 'test' : 'demo') : preview ? 'test' : 'local';
const intakePath = 'https://demopreludio.app.n8n.cloud/' + (mode === 'test' ? 'webhook-test/' : 'webhook/') + 'preludio-legal-vercel';
const access = document.querySelector('#demo-access');
const accessGroup = document.querySelector('#demo-access-group');
const notes = document.querySelector('#notes');
const MB = 1_000_000;

function show(message, error = false) {
  status.textContent = message;
  status.classList.toggle('error', error);
  status.hidden = false;
}

function describeFiles(input) {
  const files = [...input.files];
  document.querySelector('#' + input.id + '-name').textContent =
    files.length ? files.map(file => file.name).join(', ') : 'Ningún archivo seleccionado';
}

for (const input of [primary, annexes]) {
  input.addEventListener('change', () => describeFiles(input));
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
  }
});
window.addEventListener('pageshow', () => { submit.disabled = false; });
submit.disabled = false;
accessGroup.hidden = mode === 'local';
access.disabled = mode === 'local';
access.required = mode !== 'local';
if (mode === 'test') {
  show('Prueba de integración: use solo documentos ficticios. La escucha de prueba debe estar abierta.');
}
