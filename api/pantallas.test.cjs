const test = require('node:test'), assert = require('node:assert/strict');
const handler = require('./revision');
const { textPdf, parseAnalysis, defectsOf, planFor, instructionFor } = handler;

Object.assign(process.env, { VERCEL_ENV: 'preview', PRELUDIO_REVIEW_ENABLED: 'true', PRELUDIO_REGISTRY_ENABLED: 'true',
  SUPABASE_URL: 'https://nojvfpxojqoxdwksdqiq.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_simulation' });
const fileId = '44444444-4444-4444-8444-444444444444';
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
    else if (url.endsWith('/preludio_registry_read_review')) out = body.p_review === ids[0] ? { files: [{ id: fileId, slot: 0, name: 'peticion.pdf', size: 120000 }, { id: ids[2], slot: 1, name: 'anexo.pdf', size: 5000 }] } : { error: 'not_found' };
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
async function get(url, method = 'GET') {
  mock();
  const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(body) { this.body = String(body ?? ''); } };
  await handler({ url, method, headers: { host: 'preludio.test', cookie: '__Host-preludio_auth=aaa.bbb.ccc' } }, res);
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
  assert.match(inc.body, /href="\/styles\.css\?v=6"/);
  assert.match(inc.body, /<script nonce="[^"]+" src="\/avisos\.js\?v=1" defer>/);
  assert.match(inc.headers['Content-Security-Policy'], /connect-src 'self' https:\/\/nojvfpxojqoxdwksdqiq\.supabase\.co;/);
  assert.match(inc.body, /aria-current="page">Peticiones incompletas/);
  assert.match(inc.body, /RAD-INC[\s\S]*state-incompleta[\s\S]*Identificación del solicitante[\s\S]*href="\/abogado\/expedientes\/11111111-1111-4111-8111-111111111111\/resultado">Revisar requerimiento/);
  assert.doesNotMatch(inc.body, /RAD-OSC|RAD-OK|referencia\.png/);
  const mal = await get('/api/revision?r=malformuladas');
  assert.match(mal.body, /RAD-OSC[\s\S]*No pide nada concreto[\s\S]*href="\/abogado\/expedientes\/22222222-2222-4222-8222-222222222222\?preparar=aclaracion"/);
  assert.doesNotMatch(mal.body, /RAD-INC/);
  const queue = await get('/api/revision?r=queue');
  assert.match(queue.body, /RAD-INC<\/h2><span class="badge state-incompleta">Incompleta[\s\S]*\/resultado">Ver resultado/);
  assert.match(queue.body, /RAD-OSC<\/h2><span class="badge state-malformulada">Mal formulada/);
  assert.match(queue.body, /RAD-OK<\/h2><span class="badge state-revisada">Revisada[\s\S]*>Ver revisión/);
  for (const [label, n] of [['Todos', 3], ['Incompletas', 1], ['Mal formuladas', 1], ['Listas para revisión', 0], ['Revisadas', 1]])
    assert.match(queue.body, new RegExp('<span>' + label + '</span><strong class="num">' + n + '</strong>'), label);
  const only = await get('/api/revision?r=queue&estado=revisada');
  assert.match(only.body, /aria-current="page"><span>Revisadas/);
  assert.match(only.body, /RAD-OK/);
  assert.doesNotMatch(only.body, /RAD-INC|RAD-OSC/);
  assert.match((await get('/api/revision?r=queue&estado=lista')).body, /No hay expedientes en este estado/);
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

test('Expediente: PDF original en miniatura con ampliar, abrir y descargar; anexos aparte', async () => {
  const r = await get('/api/revision?r=case&id=' + ids[0]);
  const doc = '/abogado/expedientes/' + ids[0] + '/documentos/' + fileId;
  assert.match(r.body, new RegExp('id="pdf-viewer" data-src="' + doc + '[?]vista=1"'));
  assert.match(r.body, new RegExp('href="' + doc + '" download>Descargar PDF original'));
  assert.match(r.body, /<dialog class="dialog dialog-pdf" id="pdf-dialog"/);
  assert.match(r.body, /Anexos<\/h3>[\s\S]*Anexo 1/);
  assert.match(r.body, /Revisión de respuesta<\/h1><span class="badge state-incompleta">/);
  assert.match(r.body, /href="\/abogado\/expedientes\/11111111-1111-4111-8111-111111111111\/resultado">Ver el resultado del análisis/);
  const none = await get('/api/revision?r=case&id=' + ids[1]);
  assert.match(none.body, /El PDF original no está disponible/);
  assert.doesNotMatch(none.body, /id="pdf-viewer"/);
});

test('Resultado: petición incompleta con lo que falta, el requerimiento editable y la aprobación real', async () => {
  const r = await get('/api/revision?r=resultado&id=' + ids[0]);
  assert.equal(r.statusCode, 200);
  assert.match(r.body, /<title>Petición incompleta \| Preludio Legal/);
  assert.match(r.body, /aria-current="page">Peticiones incompletas/);
  assert.match(r.body, /class="result-hero"[\s\S]*Petición incompleta<\/h1>[\s\S]*2 requisitos o documentos faltantes/);
  assert.match(r.body, /Qué falta[\s\S]*Identificación del solicitante[\s\S]*Razones en que se apoya[\s\S]*10 días hábiles/);
  assert.match(r.body, /Requerimiento para completar \(art\. 17\)<\/h2>/);
  assert.match(r.body, /id="editor-copy"[\s\S]*id="editor-download"[\s\S]*id="editor-reset"/);
  assert.match(r.body, /<textarea class="editor" id="draft-editor" lang="es-CO" spellcheck="true">\nSeñora Ana:/);
  assert.match(r.body, /<form class="panel decision" id="approve" action="\/abogado\/expedientes\/11111111-1111-4111-8111-111111111111\/decision"/);
  for (const field of ['name="decision" value="aprobar"', 'name="version" value="1"', 'name="abogado_proyecta" value="Abogado de proyección"', 'name="entidad_destinataria" value="Alcaldía Ficticia"'])
    assert.ok(r.body.includes(field), field);
  assert.match(r.body, /name="abogado_revisa_firma"[^>]*required/);
  assert.match(r.body, /name="confirmacion_revision" value="true" required/);
  assert.match(r.body, />Volver al expediente<\/a><button class="btn btn-primary btn-inline" type="submit">Aprobar y remitir a firma/);

  const mal = await get('/api/revision?r=resultado&id=' + ids[1]);
  assert.match(mal.body, /result-hero is-alert[\s\S]*Petición mal formulada/);
  assert.doesNotMatch(mal.body, /id="approve"/);
  assert.match(mal.body, /readonly/);
  assert.match(mal.body, /href="\/abogado\/expedientes\/22222222-2222-4222-8222-222222222222\?preparar=aclaracion">Generar solicitud de aclaración/);

  const complete = await get('/api/revision?r=resultado&id=' + ids[2]);
  assert.equal(complete.statusCode, 303);
  assert.equal(complete.headers.Location, '/abogado/expedientes/' + ids[2]);
  assert.equal((await get('/api/revision?r=resultado&id=' + ids[0], 'POST')).statusCode, 405);
});
