const test = require('node:test'), assert = require('node:assert/strict');
const handler = require('./revision');
const { textPdf, parseAnalysis, defectsOf, planFor, instructionFor } = handler;

Object.assign(process.env, { VERCEL_ENV: 'preview', PRELUDIO_REVIEW_ENABLED: 'true', PRELUDIO_REGISTRY_ENABLED: 'true',
  SUPABASE_URL: 'https://nojvfpxojqoxdwksdqiq.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_simulation' });
const ids = ['11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', '33333333-3333-4333-8333-333333333333'];
const requisitos = (faltan = []) => Object.fromEntries(['entidad_destinataria', 'nombre_solicitante', 'identificacion_solicitante', 'direccion_notificacion', 'objeto', 'razones', 'relacion_documentos']
  .map(k => [k, { presente: !faltan.includes(k), valor: faltan.includes(k) ? '' : 'dato' }]));
const analisis = extra => 'Alertas: Primera alerta | Segunda alerta\n\nDatos pendientes: ninguno\n\n' + JSON.stringify({
  datos: { solicitante: 'Ana Ficticia', entidad_destinataria: 'Alcaldía Ficticia' }, solicitudes: [{ numero: 1, texto: 'Copia del contrato', tipo: 'solicitud_documentos' }],
  pide_algo_concreto: true, coherencia: { coherente: true, observacion: '' }, competencia: { estado: 'competente', motivo: '', entidad_competente_sugerida: '' },
  requisitos_art16: requisitos(), anexos_mencionados: [], ...extra }, null, 2);
const cases = [
  { id: ids[0], reference: 'RAD-INC', version: 1, stage: 'proyeccion', status: 'pendiente', due_at: '2026-12-17T17:00:00-05:00', body: analisis({ requisitos_art16: requisitos(['identificacion_solicitante', 'razones']) }) },
  { id: ids[1], reference: 'RAD-OSC', version: 2, stage: 'proyeccion', status: 'pendiente', due_at: '2026-12-20T17:00:00-05:00', body: analisis({ pide_algo_concreto: false, solicitudes: [], coherencia: { coherente: false, observacion: 'Habla de un predio y pide una pensión' } }) },
  { id: ids[2], reference: 'RAD-OK', version: 1, stage: 'firma', status: 'registrada', due_at: '2026-12-22T17:00:00-05:00', body: analisis({}) },
];
function mock() {
  global.fetch = async (url, init = {}) => {
    const body = init.body ? JSON.parse(init.body) : {};
    let out;
    if (url.endsWith('/auth/v1/user')) out = { id: ids[0] };
    else if (url.endsWith('/preludio_supervision_habilitada')) out = false;
    else if (url.endsWith('/preludio_registry_read_review')) out = { error: 'not_found' };
    else if (url.endsWith('/preludio_review_read')) {
      const k = cases.find(x => x.id === body.case_id);
      out = !body.case_id ? cases.map(({ body: _, ...row }) => row)
        : body.document_kind === 'analisis' ? { reference: k.reference, version: k.version, body: k.body }
          : body.document_kind === 'borrador' ? { reference: k.reference, version: k.version, body: 'Señora Ana:\n\nEn atención a su petición…' }
            : { id: k.id, reference: k.reference, version: k.version, stage: k.stage, status: k.status, dueAt: k.due_at, hasDraft: true, hasAnalysis: true, hasCorrected: false, applicant: 'Ana Ficticia', author: 'Abogado de proyección' };
    }
    return { ok: true, status: 200, json: async () => out };
  };
}
async function get(url) {
  mock();
  const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(body) { this.body = String(body ?? ''); } };
  await handler({ url, method: 'GET', headers: { host: 'preludio.test', cookie: '__Host-preludio_auth=aaa.bbb.ccc' } }, res);
  return res;
}

test('PDF de la versión editada: estructura válida, WinAnsi, ajuste de línea y varias páginas', () => {
  const text = 'Señora Peña (ficticia):\n' + 'Respuesta "de fondo" — cláusula ñandú. '.repeat(120) + '\n' + 'X'.repeat(300);
  const pdf = Buffer.from(textPdf(text, 'Radicado RAD-1 · versión 2'));
  const raw = pdf.toString('latin1');
  assert.ok(raw.startsWith('%PDF-1.4') && raw.trimEnd().endsWith('%%EOF'));
  const xref = Number(/startxref\n(\d+)/.exec(raw)[1]);
  assert.equal(raw.slice(xref, xref + 4), 'xref');
  const offsets = [...raw.slice(xref).matchAll(/^(\d{10}) 00000 n $/gm)].map(m => Number(m[1]));
  offsets.forEach((at, i) => assert.ok(raw.startsWith((i + 1) + ' 0 obj', at), 'objeto ' + (i + 1)));
  for (const m of raw.matchAll(/<<\/Length (\d+)>>\nstream\n/g)) assert.equal(raw.slice(m.index + m[0].length + Number(m[1]), m.index + m[0].length + Number(m[1]) + 10), '\nendstream');
  assert.ok(pdf.includes(Buffer.from([0xf1])), 'ñ en WinAnsi');
  assert.ok(raw.includes('\\(ficticia\\)'), 'paréntesis escapados');
  assert.match(raw, /\/Count [2-9]/);
  assert.match(raw, /Página 1 de \d/);
  const ascii = /const ascii = '([^']+)'/.exec(textPdf.toString())[1].split(' ');
  assert.equal(ascii.length, 95);
});

test('Clasificación por tipo de defecto, igual que n8n al escoger el borrador', () => {
  const inc = defectsOf(parseAnalysis(cases[0].body).data);
  assert.deepEqual(inc.faltan.map(f => f.label), ['Identificación del solicitante', 'Razones en que se apoya']);
  assert.equal(inc.draft, 'requerimiento');
  assert.equal(planFor('incompletas', inc).preparar, '');
  const osc = defectsOf(parseAnalysis(cases[1].body).data);
  assert.equal(osc.faltan.length, 0);
  assert.deepEqual(osc.defectos.map(d => d.label), ['No pide nada concreto', 'Los hechos no coinciden con lo que pide']);
  assert.equal(planFor('malformuladas', osc).preparar, 'aclaracion');
  assert.match(instructionFor('aclaracion', osc), /art\. 19.*predio/);
  const comp = defectsOf({ ...parseAnalysis(cases[2].body).data, competencia: { estado: 'no_competente', motivo: 'Es del Ministerio', entidad_competente_sugerida: 'MinTIC' }, requisitos_art16: requisitos(['razones']) });
  assert.equal(comp.draft, 'remision');
  assert.equal(planFor('incompletas', comp).cta, 'Revisar remisión');
  assert.deepEqual(parseAnalysis(cases[0].body).alertas, ['Primera alerta', 'Segunda alerta']);
  assert.equal(parseAnalysis('Alertas: sin JSON'), null);
  assert.equal(defectsOf(null), null);
});

test('Bandejas: cada una lista lo suyo con su menú, sin el sello antiguo', async () => {
  const inc = await get('/api/revision?r=incompletas');
  assert.equal(inc.statusCode, 200);
  assert.match(inc.headers['Content-Security-Policy'], /style-src 'self'; .*font-src 'self'/);
  assert.match(inc.body, /href="\/styles\.css\?v=5"/);
  assert.match(inc.body, /aria-current="page">Peticiones incompletas/);
  assert.match(inc.body, /RAD-INC[\s\S]*Identificación del solicitante[\s\S]*Revisar requerimiento/);
  assert.doesNotMatch(inc.body, /RAD-OSC|RAD-OK|referencia\.png/);
  const mal = await get('/api/revision?r=malformuladas');
  assert.match(mal.body, /RAD-OSC[\s\S]*No pide nada concreto[\s\S]*href="\/abogado\/expedientes\/22222222-2222-4222-8222-222222222222\?preparar=aclaracion"/);
  assert.doesNotMatch(mal.body, /RAD-INC/);
  const queue = await get('/api/revision?r=queue');
  assert.match(queue.body, /Pendiente de decisión[\s\S]*Decisión registrada/);
});

test('Revisión: original y borrador lado a lado; preparar=aclaracion deja lista la devolución', async () => {
  const r = await get('/api/revision?r=case&id=' + ids[1] + '&preparar=aclaracion');
  assert.equal(r.statusCode, 200);
  assert.match(r.body, /Petición original[\s\S]*Borrador generado/);
  assert.match(r.body, /<textarea class="editor" id="draft-editor"[^>]*>\nSeñora Ana:/);
  assert.match(r.body, /value="nueva_version" required checked/);
  assert.match(r.body, /id="entity" name="entidad_destinataria" type="text" value="Alcaldía Ficticia"/, 'entidad tomada del análisis');
  assert.match(r.body, /name="comentarios_nueva_version"[^>]*>Redacta una devolución al peticionario según el art\. 19/);
  assert.match(r.body, /<script nonce="[^"]+" type="module">[\s\S]*function textPdf/);
  const done = await get('/api/revision?r=case&id=' + ids[2]);
  assert.doesNotMatch(done.body, /id="review"/);
  assert.match(done.body, /readonly/);
  assert.match(done.body, /ya quedó registrada/);
});
