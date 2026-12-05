import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const js = readFileSync(new URL('../formulario.js', import.meta.url),'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url),'utf8');
assert.match(html, /method="post" enctype="multipart\/form-data"/);
assert.match(html, /name="field-0"[^>]+required/);
assert.match(html, /name="field-1"[^>]+multiple/);
assert.match(html, /name="field-2"[^>]+required/);
assert.match(html, /name="field-3"/);
assert.match(html, /name="field-4" type="hidden" value=""/);
// Cada selector que usa el controlador existe en el HTML.
for (const id of new Set([...js.matchAll(/\$\('#([\w-]+)/g)].map(m => m[1]))) assert.match(html, new RegExp('id="' + id + '"'), '#' + id);

function el(id) {
  return {id, files:[], value:'', textContent:'', hidden:false, disabled:false, style:{}, handlers:{},
    classList:{toggle(){}, add(){}, remove(){}}, setAttribute(){}, removeAttribute(){}, replaceChildren(){}, append(){},
    addEventListener(k,h){this.handlers[k]=h;}, focus(){}, reset(){}};
}
function boot({hostname='localhost', search='', reply={status:200, body:{received:true, mode:'demo'}}, accept=true}={}) {
  const nodes = {};
  const get = k => nodes[k] ??= el(k.replace(/^#/, ''));
  const calls = [], confirms = [], toasts = [];
  const avisos = {confirmar: async o => (confirms.push(o), accept), toast: (text, tone) => toasts.push([text, tone])};
  const fetch = async (url, init) => { calls.push({url, init}); return {status:reply.status, ok:reply.status < 300, json:async () => reply.body}; };
  vm.runInNewContext(js, {document:{querySelector:get, querySelectorAll:() => [], createElement:() => el('row')},
    location:{hostname, search}, URLSearchParams, Intl, FormData, AbortSignal, fetch, window:{addEventListener(){}, avisos}});
  const app = {status:get('#status'), primary:get('#petition'), annexes:get('#attachments'), lawyer:get('#lawyer'), access:get('#demo-access'), submit:get('#submit'), calls, confirms, toasts,
    send: () => get('#intake').handlers.submit({preventDefault(){}})};
  app.lawyer.value = 'Abogada ficticia';
  return app;
}
function file(name='prueba.pdf', text='%PDF-', size=100, type='application/pdf') {
  return {name,type,size,slice(){return {async text(){return text;}};}};
}

let app = boot();
await app.send();
assert.match(app.status.textContent, /Seleccione el PDF/);
app.primary.files = [file()];
await app.send();
assert.match(app.status.textContent, /no envió datos/);
app.lawyer.value = '  ';
await app.send();
assert.match(app.status.textContent, /nombre/);
app.lawyer.value = 'Abogada ficticia';
for (const [files, message] of [
  [[file('prueba.doc')], /Solo se aceptan/],
  [[file('mal.pdf','error')], /firma PDF/],
  [[file('grande.pdf','%PDF-',10_000_001)], /10 MB/],
]) {
  app.primary.files = files;
  await app.send();
  assert.match(app.status.textContent, message);
  assert.equal(app.submit.disabled, false);
}
app.primary.files = [file('prueba.pdf','%PDF-',8_000_000)];
app.annexes.files = [file('anexo.pdf','%PDF-',7_000_001)];
await app.send();
assert.match(app.status.textContent, /15 MB/);
assert.equal(app.calls.length, 0);

const prod = 'preludio-legal-formulario.vercel.app';
app = boot({hostname:prod});
app.primary.files = [file()];
await app.send();
assert.match(app.status.textContent, /código privado/);
app.access.value = 'secreto';
app.annexes.files = [file('anexo1.pdf'), file('anexo2.pdf')];
await app.send();
const [{url, init}] = app.calls;
assert.equal(url, 'https://demopreludio.app.n8n.cloud/webhook/preludio-legal-vercel');
assert.equal(init.headers.Authorization, 'Bearer secreto');
assert.equal(init.body.getAll('anexos').length, 2);
assert.equal(init.body.get('abogado'), 'Abogada ficticia');
assert.match(app.status.textContent, /cargada correctamente/);
assert.match(app.confirms[0].texto, /3 archivos .*Abogada ficticia/);
assert.deepEqual(app.toasts, [['Petición cargada correctamente.', 'ok']]);
// Cancelar la confirmación no envía nada.
app = boot({hostname:prod, accept:false});
app.primary.files = [file()];
app.access.value = 'secreto';
await app.send();
assert.equal(app.calls.length, 0);
assert.match(app.status.textContent, /No se envió/);
assert.equal(app.submit.disabled, false);
app = boot({hostname:prod, search:'?modo=n8n-test', reply:{status:401}});
app.primary.files = [file()];
app.access.value = 'malo';
await app.send();
assert.match(app.calls[0].url, /webhook-test\//);
assert.match(app.status.textContent, /no es válido/);
console.log('OK: contrato HTML, selectores y 11 comprobaciones del controlador; fetch simulado en memoria, sin llamar a n8n.');
