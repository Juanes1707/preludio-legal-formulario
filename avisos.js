'use strict';
// Avisos de Preludio Legal: toasts, confirmaciones y botones en espera. El mismo sistema en el formulario, el acceso y el portal.
(() => {
  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  };

  // La región existe desde el inicio para que los lectores de pantalla anuncien cada aviso.
  const region = el('div', 'toasts');
  region.setAttribute('role', 'status');
  region.setAttribute('aria-live', 'polite');
  document.body.append(region);

  function toast(texto, tono = 'info') {
    const item = el('p', 'toast status' + (tono === 'info' ? '' : ' ' + tono), texto);
    item.title = 'Cerrar aviso';
    item.addEventListener('click', () => item.remove());
    region.append(item);
    setTimeout(() => item.remove(), tono === 'error' ? 10000 : 6000);
  }

  // Confirmación antes de una acción importante. Resuelve true solo si la persona acepta; Esc o Cancelar resuelven false.
  function confirmar({ titulo, texto, aceptar = 'Confirmar', tono = 'aviso' }) {
    const dialog = el('dialog', 'dialog is-' + tono);
    const form = el('form');
    form.method = 'dialog';
    const body = el('div', 'dialog-body');
    const title = el('h2', 'dialog-title', titulo);
    const copy = el('p', '', texto);
    title.id = 'dialog-title';
    copy.id = 'dialog-text';
    dialog.setAttribute('aria-labelledby', title.id);
    dialog.setAttribute('aria-describedby', copy.id);
    body.append(el('span', 'dialog-icon'), title, copy);
    const actions = el('div', 'dialog-actions');
    const no = el('button', 'btn btn-secondary', 'Cancelar');
    const yes = el('button', 'btn ' + (tono === 'peligro' ? 'btn-danger' : 'btn-primary btn-inline'), aceptar);
    no.value = 'no';
    no.autofocus = true;
    yes.value = 'si';
    actions.append(no, yes);
    form.append(body, actions);
    dialog.append(form);
    document.body.append(dialog);
    return new Promise(resolve => {
      dialog.addEventListener('close', () => { resolve(dialog.returnValue === 'si'); dialog.remove(); });
      dialog.showModal();
    });
  }

  // Formularios que navegan (ingreso, cierre de sesión): el botón muestra que se está procesando.
  document.addEventListener('submit', event => {
    const button = event.submitter;
    if (event.defaultPrevented || !button || !event.target.matches('[data-cargando]')) return;
    button.dataset.texto = button.textContent;
    button.textContent = event.target.dataset.cargando;
    button.setAttribute('aria-busy', 'true');
  });
  addEventListener('pageshow', event => {
    if (!event.persisted) return;
    for (const button of document.querySelectorAll('[data-texto][aria-busy="true"]')) {
      button.textContent = button.dataset.texto;
      button.removeAttribute('aria-busy');
    }
  });

  window.avisos = { toast, confirmar };
})();
