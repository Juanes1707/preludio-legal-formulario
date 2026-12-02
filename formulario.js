'use strict';

const fields = document.querySelector('#intake');
const primary = document.querySelector('#petition');
const annexes = document.querySelector('#attachments');
const lawyer = document.querySelector('#lawyer');
const submit = document.querySelector('#submit');
const status = document.querySelector('#status');
const params = new URLSearchParams(location.search);
const mode = params.get('modo') === 'n8n-test' ? 'n8n-test' : 'local';
const testUrl = 'https://demopreludio.app.n8n.cloud/form-test/preludio-legal-radicar';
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
  let navigating = false;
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
    show('Enviando a la escucha de prueba de n8n. La recepción no confirma la creación de un radicado.');
    fields.action = testUrl;
    // El formulario nativo envía archivos directamente: Vercel no procesa los PDF.
    // Evita enviar una parte binaria vacía cuando el usuario no tiene anexos.
    annexes.disabled = !annexes.files.length;
    try {
      HTMLFormElement.prototype.submit.call(fields);
      navigating = true;
    } finally {
      annexes.disabled = false;
    }
  } catch {
    show('No se pudo preparar el envío. Revise los archivos e intente de nuevo.', true);
    status.focus();
  } finally {
    if (!navigating) submit.disabled = false;
  }
});
window.addEventListener('pageshow', () => { submit.disabled = false; });
submit.disabled = false;
if (mode === 'n8n-test') {
  show('Modo n8n de prueba. Active Execute workflow en la copia antes de enviar. No use documentos reales.');
}
