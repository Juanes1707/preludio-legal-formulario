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

function boot(search='') {
  class HTMLFormElement {
    constructor(){this.handlers={};}
    addEventListener(k,h){this.handlers[k]=h;}
    submit(){this.sent={url:this.action, withAnnexes:!annexes.disabled};}
  }
  const f = new HTMLFormElement();
  function el(id){return {id, files:[], addEventListener(){}, focus(){}, classList:{toggle(){}}};}
  const primary=el('petition'), annexes=el('attachments'), lawyer=el('lawyer'), status=el('status'), submit=el('submit');
  lawyer.value='Abogada ficticia';
  const map={'#intake':f,'#petition':primary,'#attachments':annexes,'#lawyer':lawyer,'#status':status,'#submit':submit};
  vm.runInNewContext(js, {document:{querySelector: k=>map[k]}, location:{search}, URLSearchParams, HTMLFormElement, window:{addEventListener(){}}});
  return {f,primary,annexes,lawyer,status,submit,send:()=>f.handlers.submit({preventDefault(){}})};
}
function file(name='prueba.pdf', text='%PDF-', size=100, type='application/pdf') {
  return {name,type,size,slice(){return {async text(){return text;}};}};
}
let app=boot();
app.primary.files=[file()];
await app.send();
assert.match(app.status.textContent,/no envió datos/);
assert.equal(app.f.sent,undefined);
app.lawyer.value='  ';
await app.send();
assert.match(app.status.textContent,/nombre/);
app.lawyer.value='Abogada ficticia';
for(const [files,message] of [
  [[file('prueba.doc')], /Solo se aceptan/],
  [[file('mal.pdf','error')], /firma PDF/],
  [[file('grande.pdf','%PDF-',10_000_001)], /10 MB/],
]){
  app.primary.files=files;
  await app.send();
  assert.match(app.status.textContent,message);
  assert.equal(app.submit.disabled,false);
}
app.primary.files=[file('prueba.pdf','%PDF-',8_000_000)];
app.annexes.files=[file('anexo.pdf','%PDF-',7_000_001)];
await app.send();
assert.match(app.status.textContent,/15 MB/);
assert.equal(app.f.sent,undefined);
app=boot('?modo=n8n-test');
app.primary.files=[file()];
await app.send();
assert.deepEqual(app.f.sent,{url:'https://demopreludio.app.n8n.cloud/form-test/preludio-legal-radicar',withAnnexes:false});
app=boot('?modo=n8n-test');
app.primary.files=[file()];
app.annexes.files=[file('anexo.pdf'), file('anexo2.pdf')];
await app.send();
assert.equal(app.f.sent.withAnnexes,true);
console.log('OK: contrato HTML y 8 comprobaciones del controlador; el envío se interceptó en memoria, sin llamar a n8n.');
