'use strict';
// Las notas permanecen en el expediente interno, nunca en el texto de salida.
function splitDraft(value) {
  const text = String(value ?? '').replace(/\r\n?/g, '\n');
  const header = /^[ \t\u00a0]*(?:#{1,6}[ \t]+)?(?:\*{1,2}|_{1,2})?NOTAS[ \t\u00a0]+PARA[ \t\u00a0]+EL[ \t\u00a0]+ABOGADO\b[^\n]*/im.exec(text);
  if (!header) return { body: text, notes: '' };
  const body = text.slice(0,header.index);
  return { body: body.replace(/(?:^|\n)[ \t]*[-–—]{3,}[ \t\n]*$/,'').trimEnd(), notes: text.slice(header.index).trim() };
}
const outwardDraft = value => splitDraft(value).body;
// Piezas compartidas del portal: el mismo marco del rediseño (styles.css) para bandejas, revisión y supervisión.
const html = value => String(value ?? '').replace(/[&<>"']/g, char => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]
));
const MENU = [
  ['queue', '/abogado/expedientes', 'Expedientes'],
  ['incompletas', '/abogado/expedientes/incompletas', 'Peticiones incompletas'],
  ['malformuladas', '/abogado/expedientes/mal-formuladas', 'Mal formuladas'],
  ['supervision', '/abogado/expedientes/supervision', 'Supervisión'],
];
function portalShell({ title, nonce, body, active = '', supervision = false, session = true, script = '' }) {
  const menu = MENU.filter(([key]) => key !== 'supervision' || supervision)
    .map(([key, href, label]) => `<a href="${href}"${key === active ? ' aria-current="page"' : ''}>${label}</a>`).join('');
  return `<!doctype html><html lang="es-CO"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#12233a"><meta name="robots" content="noindex,nofollow"><title>${html(title)} | Preludio Legal</title><link rel="icon" href="/assets/brand/favicon.svg" type="image/svg+xml"><link rel="preload" href="/assets/fonts/public-sans.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/styles.css?v=6"><script nonce="${html(nonce)}" src="/avisos.js?v=1" defer></script>${script ? `<script nonce="${html(nonce)}" type="module">${script}</script>` : ''}</head>
<body><header class="topbar"><div class="topbar-inner"><a class="lockup" href="${session ? '/abogado/expedientes' : '/abogado'}" aria-label="Soluciones, Preludio Legal: expedientes"><img class="brand-logo" src="/assets/brand/logo.svg" alt="Soluciones: jurídicas, contables y tributarias" width="175" height="48"><span class="lockup-divider" aria-hidden="true"></span><span class="lockup-product">Preludio Legal</span></a>${session ? '<nav class="topnav" aria-label="Sesión"><span class="topnav-note">Su sesión dura una hora</span><form action="/abogado" method="post" data-cargando="Cerrando sesión…"><button class="btn btn-secondary" name="accion" value="salir">Cerrar sesión</button></form></nav>' : ''}</div></header>
${session ? `<nav class="portal-nav" aria-label="Portal de abogados"><div class="portal-nav-inner">${menu}</div></nav>` : ''}<main class="page portal">${body}</main></body></html>`;
}

// El análisis guardado por n8n es "Alertas: …", "Datos pendientes: …" y al final el JSON de la IA.
function parseAnalysis(body) {
  if (typeof body !== 'string') return null;
  const start = body.search(/^\{/m);
  if (start < 0) return null;
  try {
    const data = JSON.parse(body.slice(start));
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
    const line = /^Alertas: (.*)$/m.exec(body.slice(0, start));
    return { data, alertas: line ? line[1].split(' | ').map(s => s.trim()).filter(Boolean) : [] };
  } catch { return null; }
}

// Requisitos del art. 16 de la Ley 1755 de 2015, con los mismos nombres que usa n8n.
const REQUISITOS = {
  entidad_destinataria: 'Entidad destinataria', nombre_solicitante: 'Nombre del solicitante',
  identificacion_solicitante: 'Identificación del solicitante', direccion_notificacion: 'Dirección de notificación',
  objeto: 'Objeto de la petición', razones: 'Razones en que se apoya', relacion_documentos: 'Relación de documentos que aporta',
};
function defectsOf(a) {
  if (!a || typeof a !== 'object') return null;
  const text = v => typeof v === 'string' ? v.trim() : '';
  const req = a.requisitos_art16 && typeof a.requisitos_art16 === 'object' ? a.requisitos_art16 : {};
  const requisitos = Object.entries(REQUISITOS).map(([key, label]) => ({ label, ok: req[key]?.presente === true, valor: text(req[key]?.valor) }));
  const anexos = (Array.isArray(a.anexos_mencionados) ? a.anexos_mencionados : [])
    .filter(m => m?.encontrado !== true && text(m?.descripcion))
    .map(m => ({ label: 'Documento mencionado y no aportado', detalle: text(m.descripcion) }));
  const faltan = [...requisitos.filter(r => !r.ok).map(r => ({ label: r.label, detalle: '' })), ...anexos];
  const comp = a.competencia && typeof a.competencia === 'object' ? a.competencia : {};
  const sugerida = text(comp.entidad_competente_sugerida);
  const defectos = [];
  if (comp.estado === 'no_competente') defectos.push({ kind: 'competencia', label: 'La entidad destinataria no es competente', detalle: [text(comp.motivo), sugerida && 'Entidad sugerida: ' + sugerida].filter(Boolean).join('. ') });
  else if (comp.estado === 'dudoso') defectos.push({ kind: 'dudosa', label: 'Competencia dudosa', detalle: text(comp.motivo) });
  const asks = (Array.isArray(a.solicitudes) ? a.solicitudes : []).map(s => text(s?.texto)).filter(Boolean);
  if (a.pide_algo_concreto === false || (Array.isArray(a.solicitudes) && !asks.length)) defectos.push({ kind: 'objeto', label: 'No pide nada concreto', detalle: '' });
  if (a.coherencia?.coherente === false) defectos.push({ kind: 'objeto', label: 'Los hechos no coinciden con lo que pide', detalle: text(a.coherencia.observacion) });
  if (a.ambigua === true) defectos.push({ kind: 'objeto', label: 'La petición es ambigua', detalle: '' });
  const datos = a.datos && typeof a.datos === 'object' ? a.datos : {};
  // Mismo orden que n8n al escoger el borrador: primero competencia, luego requisitos del art. 16.
  const draft = comp.estado === 'no_competente' ? 'remision' : requisitos.some(r => !r.ok) ? 'requerimiento' : 'respuesta';
  return { requisitos, faltan, defectos, asks, draft, sugerida, solicitante: text(datos.solicitante), entidad: text(datos.entidad_destinataria) };
}

const DOCS = {
  requerimiento: 'Requerimiento para completar (art. 17)',
  aclaracion: 'Devolución para aclarar (art. 19)',
  remision: 'Remisión por competencia (art. 21)',
};
// Qué documento corresponde en cada bandeja y si el borrador de n8n ya lo es.
function planFor(kind, found) {
  if (found.draft === 'remision') return { doc: DOCS.remision, explain: 'La IA ya redactó la remisión a la entidad competente. Revísela y decida.', cta: 'Revisar remisión', preparar: '' };
  if (kind === 'incompletas') {
    return found.draft === 'requerimiento'
      ? { doc: DOCS.requerimiento, explain: 'La IA ya redactó el requerimiento con lo que falta. Debe enviarse dentro de los 10 días hábiles siguientes a la radicación.', cta: 'Revisar requerimiento', preparar: '' }
      : { doc: DOCS.requerimiento, explain: 'El borrador actual responde de fondo. Al abrirlo, la devolución para nueva versión ya trae la instrucción del requerimiento.', cta: 'Generar requerimiento', preparar: 'requerimiento' };
  }
  if (found.defectos.some(d => d.kind === 'objeto')) return { doc: DOCS.aclaracion, explain: 'Al abrirlo, la devolución para nueva versión ya trae la instrucción para que la IA redacte la solicitud de aclaración.', cta: 'Generar solicitud de aclaración', preparar: 'aclaracion' };
  return { doc: DOCS.remision, explain: 'Confirme la competencia. Si la entidad no es competente, la devolución para nueva versión ya trae la instrucción de la remisión.', cta: 'Generar remisión', preparar: 'remision' };
}
function instructionFor(preparar, found) {
  const list = items => items.map(d => d.label + (d.detalle ? ' (' + d.detalle + ')' : '')).join('; ');
  const text = preparar === 'requerimiento'
    ? 'Redacta un requerimiento al peticionario según el art. 17 de la Ley 1755 de 2015, no una respuesta de fondo. Pide que complete: ' + list(found.faltan) + '. Indica que tiene un mes para completar la solicitud y que, si no lo hace ni pide prórroga, se entenderá que desistió.'
    : preparar === 'aclaracion'
      ? 'Redacta una devolución al peticionario según el art. 19 de la Ley 1755 de 2015, no una respuesta de fondo. Explica que no se comprende la petición por lo siguiente: ' + list(found.defectos.filter(d => d.kind === 'objeto')) + '. Pide que la corrija o aclare dentro de los 10 días siguientes e indica que, si no lo hace, se archivará.'
      : preparar === 'remision'
        ? 'Redacta el aviso de falta de competencia y la remisión según el art. 21 de la Ley 1755 de 2015, no una respuesta de fondo.' + (found.sugerida ? ' Entidad sugerida por el análisis: ' + found.sugerida + '; confírmala.' : '')
        : '';
  return text.slice(0, 4000);
}

// PDF de texto (A4, Helvetica, WinAnsi) con la versión editada del borrador. Se inyecta tal cual en el navegador:
// no usa nada de fuera de la función.
function textPdf(text, footer) {
  const SIZE = 11, LEAD = 15, LEFT = 72, TOP = 770, BOTTOM = 72, WIDTH = 451 * 0.98;
  const ascii = '278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584'.split(' ').map(Number);
  const SPECIAL = { '€': [128, 556], '…': [133, 1000], '‘': [145, 222], '’': [146, 222], '“': [147, 333], '”': [148, 333], '•': [149, 350], '–': [150, 556], '—': [151, 1000] };
  const LATIN = { 160: 278, 161: 333, 167: 556, 169: 737, 170: 370, 171: 556, 174: 737, 176: 400, 183: 278, 186: 365, 187: 556, 191: 611, 215: 584, 223: 611 };
  const glyph = ch => {
    const c = ch.codePointAt(0);
    if (c >= 32 && c <= 126) return [c, ascii[c - 32]];
    if (SPECIAL[ch]) return SPECIAL[ch];
    if (c >= 160 && c <= 255) {
      const base = ch.normalize('NFD').codePointAt(0);
      // Letras acentuadas: ancho de la letra base (mínimo el de la í); lo desconocido cuenta como ancho máximo.
      return [c, LATIN[c] ?? (base !== c && base >= 65 && base <= 122 ? Math.max(ascii[base - 32], 278) : 1000)];
    }
    return [63, 556];
  };
  const measure = s => [...s].reduce((sum, ch) => sum + glyph(ch)[1], 0) * SIZE / 1000;
  const lines = [];
  for (const para of String(text).replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n')) {
    let line = '';
    for (let word of para.split(' ')) {
      while (measure(word) > WIDTH) {
        const chars = [...word];
        let cut = 1;
        while (cut < chars.length && measure(chars.slice(0, cut + 1).join('')) <= WIDTH) cut++;
        if (line) { lines.push(line); line = ''; }
        lines.push(chars.slice(0, cut).join(''));
        word = chars.slice(cut).join('');
      }
      const next = line ? line + ' ' + word : word;
      if (line && measure(next) > WIDTH) { lines.push(line); line = word; } else line = next;
    }
    lines.push(line);
  }
  const perPage = Math.floor((TOP - BOTTOM) / LEAD) + 1;
  const pages = [];
  for (let i = 0; i < lines.length; i += perPage) pages.push(lines.slice(i, i + perPage));
  if (!pages.length) pages.push([]);
  const literal = s => '(' + [...s].map(ch => {
    const c = String.fromCharCode(glyph(ch)[0]);
    return c === '\\' || c === '(' || c === ')' ? '\\' + c : c;
  }).join('') + ')';
  const streams = pages.map((page, i) => 'BT /F1 ' + SIZE + ' Tf ' + LEAD + ' TL ' + LEFT + ' ' + TOP + ' Td\n' +
    page.map((l, j) => literal(l) + (j ? " '" : ' Tj')).join('\n') + '\nET\nBT /F1 8 Tf ' + LEFT + ' 40 Td ' +
    literal(String(footer || '') + ' · Página ' + (i + 1) + ' de ' + pages.length) + ' Tj ET');
  const objects = ['<</Type/Catalog/Pages 2 0 R>>',
    '<</Type/Pages/Kids[' + pages.map((_, i) => (4 + 2 * i) + ' 0 R').join(' ') + ']/Count ' + pages.length + '>>',
    '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>'];
  streams.forEach((s, i) => objects.push(
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</Font<</F1 3 0 R>>>>/Contents ' + (5 + 2 * i) + ' 0 R>>',
    '<</Length ' + s.length + '>>\nstream\n' + s + '\nendstream'));
  let out = '%PDF-1.4\n%âãÏÓ\n';
  const offsets = objects.map((body, i) => { const at = out.length; out += (i + 1) + ' 0 obj\n' + body + '\nendobj\n'; return at; });
  const xref = out.length;
  out += 'xref\n0 ' + (objects.length + 1) + '\n0000000000 65535 f \n' + offsets.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') +
    'trailer\n<</Size ' + (objects.length + 1) + '/Root 1 0 R>>\nstartxref\n' + xref + '\n%%EOF\n';
  return Uint8Array.from(out, ch => ch.charCodeAt(0));
}
const {renderSupervision}=(()=>{ const module={exports:{}};
'use strict';

const base = '/abogado/expedientes/supervision';
const states = Object.freeze({
  pendiente_proyeccion:'Pendiente de proyección', pendiente_firma:'Pendiente de firma',
  pendiente:'Pendiente', registrado:'Registrado', en_proceso:'En proceso', en_proyeccion:'En proyección', en_firma:'En firma',
  decision_en_validacion:'Decisión en validación', version_sustituida:'Versión sustituida',
  aviso_prorroga_validado:'Aviso de prórroga validado', cierre_validado:'Cierre validado',
  pendiente_revision:'Pendiente de revisión', en_revision:'En revisión',
  aprobado:'Aprobado', aprobada:'Aprobada', devuelto:'Devuelto', devuelta:'Devuelta',
  prorroga_registrada:'Prórroga registrada', prorrogado:'Prorrogado',
  enviado:'Enviado', entregado:'Entregado', cerrado:'Cerrado',
  preparando:'En preparación', ready:'Listo', pending:'Pendiente',
  submitted:'Presentado', approved:'Aprobado', returned:'Devuelto', open:'Abierto',
});
const categoryLabels = Object.freeze({ general:'Interés general', particular:'Interés particular',
  documentos:'Documentos', informacion:'Información', consulta:'Consulta', peticion:'Derecho de petición',
  incompleta:'Incompleta', otra:'Otra' });
const stageLabels = Object.freeze({ ingreso:'Ingreso', analisis:'Análisis', proyeccion:'Proyección', firma:'Revisión y firma',
  cierre:'Cierre', notificacion:'Notificación' });
const decisionLabels = Object.freeze({ aprobar:'Aprobación', aprobado:'Aprobación', nueva_version:'Solicitud de nueva versión',
  prorroga:'Registro de prórroga', remitir:'Remisión a firma', devolver:'Devolución', cerrar:'Cierre', ingreso:'Radicación',
  expediente_creado:'Radicación', etapa_creada:'Inicio de etapa', asignar:'Asignación', reasignar:'Reasignación', analizar:'Análisis' });
const defaultFilters = ['registrado','en_proyeccion','en_firma','decision_en_validacion','prorroga_registrada','cierre_validado'];
const missing = 'No registrado';
const str = value => typeof value === 'string' ? value.trim() : '';
const safe = value => String(value ?? '').replace(/[&<>"']/g, char => (
  {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]
));
const norm = value => str(value).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[ -]+/g,'_');
const code = value => /^(?:[A-Za-z0-9_-]{1,80})$/.test(str(value)) ? str(value) : '';
const rad = value => /^(?:[A-Za-z0-9-]{1,80})$/.test(str(value)) ? str(value).toUpperCase() : '';
const label = (catalog,value) => {
  const normalized = norm(value);
  return normalized && Object.hasOwn(catalog,normalized) ? catalog[normalized] : str(value) || missing;
};
const state = value => label(states,value);
const category = value => label(categoryLabels,value);
const stage = value => label(stageLabels,value);
function asPage(value,fallback=1){const n = Number(value);return Number.isSafeInteger(n) && n>0 ? n : fallback;}
function count(value,fallback){const n = Number(value);return value!=null && Number.isSafeInteger(n) && n>=0 ? n : fallback;}
function href(params={}) {
  const out = new URLSearchParams();
  if(rad(params.q))out.set('q',rad(params.q));
  if(code(params.estado))out.set('estado',code(params.estado));
  if(asPage(params.page)>1)out.set('page',String(asPage(params.page)));
  if(rad(params.radicado))out.set('radicado',rad(params.radicado));
  return base + (out.size ? '?' + out : '');
}
const dateFormatter = new Intl.DateTimeFormat('es-CO',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Bogota'});
const dayFormatter = new Intl.DateTimeFormat('es-CO',{dateStyle:'medium',timeZone:'America/Bogota'});
function dateInfo(value) {
  const v = str(value);
  const d = /^\d{4}-\d{2}-\d{2}$/.test(v);
  const timestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(v);
  if(!d && !timestamp)return {text:missing};
  const valueDate = new Date(d?v+'T12:00:00-05:00':v);
  const check = new Date(v.slice(0,10)+'T00:00:00Z');
  if(!Number.isFinite(+valueDate) || !Number.isFinite(+check) || check.toISOString().slice(0,10)!==v.slice(0,10))return {text:missing};
  return {text:(d?dayFormatter:dateFormatter).format(valueDate),v};
}
function time(value){const {text,v}=dateInfo(value);return v ? '<time datetime="'+safe(v)+'">'+safe(text)+'</time>' : missing;}
function person(value) {
  const n = str(value) || str(value?.nombre) || str(value?.name);
  return !n || /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(n) ? '' : n;
}
const subject = row => category(row?.categoria ?? row?.category);
const statusValue = row => row?.estado ?? row?.status;
const assignedProjection = row => person(row?.assigned?.proyecta ?? row?.proyecta);
const assignedSigner = row => person(row?.assigned?.firma ?? row?.firmaAsignada ?? row?.firma);
const recordedProjection = row => person(row?.projectedBy ?? row?.proyectoPor);
const assignedReviewPath = id => /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(str(id)) ? '/abogado/expedientes/' + id : '';
const atValue = row => row?.at ?? row?.createdAt ?? row?.created_at ?? row?.occurredAt ?? row?.fecha;
const stageValue = row => row?.stage ?? row?.etapa;
const received = row => row?.receivedAt ?? row?.received_at ?? row?.fechaRecepcion;
const due = row => row?.dueAt ?? row?.due_at ?? row?.vencimiento;
const recordedSigner = row => row?.hasSigningAction===false || row?.firmaRegistrada===false ? ''
  : person(row?.signedBy ?? row?.firmadoPor);
const output = value => safe(str(value) || missing);
const item = (key, value) => '<div><dt>'+safe(key)+'</dt><dd>'+value+'</dd></div>';
const textItem = (key, value) => item(key,output(value));

const shell = ({title,nonce,body}) => portalShell({title,nonce,body,active:'supervision',supervision:true});

function filters(data, query) {
  const catalog = Array.isArray(data?.filters) ? data.filters : Array.isArray(data?.estados) ? data.estados : defaultFilters;
  const actual = new Map();
  for(const entry of catalog){
    const val = code(typeof entry === 'string' ? entry : entry?.value ?? entry?.estado);
    if(val && !actual.has(val))actual.set(val,str(entry?.label)||state(val));
  }
  if(query.estado && !actual.has(query.estado))actual.set(query.estado,state(query.estado));
  return `<form class="find" method="get" action="${base}" role="search" aria-label="Buscar expedientes"><div><label for="radicado-busqueda">Radicado</label><input id="radicado-busqueda" name="q" type="search" maxlength="80" pattern="[A-Za-z0-9\\-]+" autocomplete="off" spellcheck="false" autocapitalize="characters" value="${safe(query.q)}" aria-describedby="search-help" placeholder="Buscar por radicado"></div>
<div><label for="estado-filtro">Estado</label><select id="estado-filtro" name="estado"><option value="">Todos los estados</option>${Array.from(actual,([key,name])=>`<option value="${safe(key)}"${key===query.estado?' selected':''}>${safe(name)}</option>`).join('')}</select></div><button class="btn btn-primary btn-inline" type="submit">Buscar</button><p class="find-help" id="search-help">Use el radicado completo o una parte. No ingrese nombres ni datos de identificación.</p></form>`;
}

function results(data,query) {
  const rows = (Array.isArray(data?.results) ? data.results : Array.isArray(data?.items) ? data.items : []).filter(item=>rad(item?.radicado ?? item?.reference));
  const size = asPage(data?.pageSize ?? data?.limit ?? data?.pagination?.pageSize,20);
  const offset = count(data?.offset ?? data?.pagination?.offset,null);
  const page = asPage(data?.page ?? data?.pagination?.page,offset==null?query.page:Math.floor(offset/size)+1);
  if(!rows.length)return `<div class="notice"><strong>${page>1?'No hay resultados en esta página.':query.q||query.estado?'No se encontraron coincidencias.':'No hay expedientes para consultar.'}</strong><p>${page>1?'Vuelva a la primera página para actualizar los resultados.':query.q||query.estado?'Revise el radicado o cambie el filtro de estado.':'Aquí aparecerán los expedientes disponibles para supervisión.'}</p>${page>1?`<a class="link" href="${safe(href({...query,page:1}))}">Ir a la primera página</a>`:''}</div>`;
  const total = count(data?.total ?? data?.pagination?.total,null);
  const pages = asPage(data?.totalPages ?? data?.pagination?.totalPages, total==null ? page + (data?.hasNext ? 1 : 0) : Math.max(page,Math.ceil(total/size)));
  const prev = page>1;
  const next = data?.hasNext===true || page<pages;
  const summary = total==null ? rows.length + (rows.length===1?' resultado en esta página':' resultados en esta página')
    : total + (total===1?' expediente':' expedientes');
  const list = rows.map(row => {
    const ref = rad(row.radicado ?? row.reference);
    return `<li><article><div class="action-row"><div><h3>${safe(ref)}</h3><span class="badge">${safe(state(statusValue(row)))}</span></div><a class="btn btn-secondary" href="${safe(href({...query,page,radicado:ref}))}" aria-label="Ver expediente ${safe(ref)}">Ver detalle</a></div>
<dl>${textItem('Categoría',subject(row))}${item('Recepción',time(received(row)))}${item('Vencimiento',time(due(row)))}${textItem('Proyección asignada',assignedProjection(row))}${textItem('Firma registrada por',recordedSigner(row))}</dl></article></li>`;
  }).join('');
  return `<div class="result-heading action-row"><h2>Expedientes</h2><p class="count">${safe(summary)}</p></div><ol class="list">${list}</ol>${prev||next?`<nav class="pages" aria-label="Paginación">${prev?`<a class="btn btn-secondary" rel="prev" href="${safe(href({...query,page:page-1}))}">Anterior</a>`:''}<p class="count">Página ${page}${total!=null?' de '+pages:''}</p>${next?`<a class="btn btn-secondary" rel="next" href="${safe(href({...query,page:page+1}))}">Siguiente</a>`:''}</nav>`:''}`;
}

function eventList(entries,labelText) {
  if(!Array.isArray(entries) || !entries.length)return `<p class="intro">${safe(labelText)}</p>`;
  return '<ol class="timeline">'+entries.filter(entry=>entry && typeof entry === 'object').map(entry=>{
    const decision = str(entry.decision ?? entry.accion ?? entry.action ?? entry.event ?? entry.tipo);
    const ev = str(entry.title ?? entry.label) || (decision ? label(decisionLabels,decision) : stage(stageValue(entry)));
    const stateInfo = str(entry.status ?? entry.estado);
    const name = person(entry.actorName ?? entry.abogado ?? entry.actor ?? entry.responsable);
    const prev = str(entry.from ?? entry.estado_anterior ?? entry.desde);
    const next = str(entry.to ?? entry.estado_nuevo ?? entry.hasta);
    const v = count(entry.version,null);
    const annotation = [stageValue(entry)?stage(stageValue(entry)):null,stateInfo?state(stateInfo):null,name||null,v?'Versión '+v:null].filter(Boolean);
    return `<li><strong>${safe(ev)}</strong><p>${time(atValue(entry))}${annotation.map(part=>' · '+safe(part)).join('')}</p>${prev&&next?`<p>${safe(state(prev))} → ${safe(state(next))}</p>`:''}</li>`;
  }).join('')+'</ol>';
}
function filesMetadata(documents) {
  const files = Array.isArray(documents) ? documents.filter(d=>d && str(d.name)) : [];
  if (!files.length) return '<p class="intro">No hay documentos registrados para mostrar.</p>';
  const displaySize = value => {
    const size = count(value,null);
    if (size==null || size===0) return '';
    const format = new Intl.NumberFormat('es-CO',{maximumFractionDigits:1});
    return size<1000 ? format.format(size)+' B' : size<1000000 ? format.format(size/1000)+' KB' : format.format(size/1000000)+' MB';
  };
  const slots = {peticion:'Petición',anexo:'Anexo',borrador:'Borrador',analisis:'Análisis',corregido:'Corregido'};
  return '<ul class="file-meta">'+files.map(d=>{
    const parts = [str(d.slot) ? label(slots,d.slot) : null,str(d.type),displaySize(d.size)].filter(Boolean);
    return `<li>${safe(d.name)}${parts.length?'<br><small>'+parts.map(part=>safe(part)).join(' · ')+'</small>':''}</li>`;
  }).join('')+'</ul>';
}
function detail(row,query) {
  if(!row || rad(row.radicado ?? row.reference)!==query.radicado)return '<div class="notice"><strong>No se encontró el expediente.</strong><p>Vuelva a la búsqueda y revise el radicado.</p></div>';
  const d = row.details || {};
  const back = href({...query,radicado:''});
  const stageName = str(stageValue(row));
  const reviewPath = assignedReviewPath(row.reviewCaseId);
  return `<div class="details"><div class="action-row"><a class="link" href="${safe(back)}">Volver a resultados</a><span class="mark">Solo consulta</span></div>
<section aria-labelledby="data-title"><h2 id="data-title">Ficha del expediente</h2><dl>
${textItem('Radicado',query.radicado)}${textItem('Categoría',subject(row))}${textItem('Estado',state(statusValue(row)))}
${stageName?textItem('Etapa',stage(stageName)):''}${item('Fecha de recepción',time(received(row)))}${item('Vencimiento registrado',time(due(row)))}
${textItem('Proyección asignada',assignedProjection(row))}${textItem('Firma asignada',assignedSigner(row))}
${textItem('Proyección registrada por',recordedProjection(row))}${textItem('Firma registrada por',recordedSigner(row))}
</dl></section>
<section aria-labelledby="petition-data-title"><h2 id="petition-data-title">Datos registrados</h2><dl>
${textItem('Solicitante',d.solicitante ?? d.applicant ?? row.solicitante)}${textItem('Documento de identidad',d.documento_identidad ?? d.identidad ?? d.identity)}
${textItem('Correo de notificación',d.correo ?? d.email)}${textItem('Dirección de notificación',d.direccion_notificacion ?? d.address)}
${textItem('Entidad destinataria',d.entidad_destinataria ?? d.entidad ?? d.entity)}
${textItem('Clasificación',d.clasificacion ?? d.classification)}${textItem('Competencia',d.competencia ?? d.jurisdiction)}
</dl></section>
<section aria-labelledby="files-title"><h2 id="files-title">Documentos registrados</h2>${filesMetadata(row.documents)}${reviewPath?`<p><a class="btn btn-secondary" href="${safe(reviewPath)}">Abrir mi revisión asignada</a></p>`:''}</section>
<section aria-labelledby="history-title"><h2 id="history-title">Historial de actuaciones</h2><p class="intro">El historial refleja el registro del sistema. No acredita por sí solo una firma electrónica ni el envío de una respuesta.</p>${eventList(row.history ?? row.historial,'No hay actuaciones registradas para mostrar.')}${row.historyTruncated===true?'<p class="notice">Se muestra una parte del historial.</p>':''}</section>
<section aria-labelledby="transitions-title"><h2 id="transitions-title">Cambios de estado</h2>${eventList(row.transitions ?? row.transiciones,'No hay cambios de estado registrados para mostrar.')}</section></div>`;
}

function renderSupervision({ data, query, nonce }={}) {
  const q = {
    q:rad(query?.q),estado:code(query?.estado),
    page:asPage(query?.page),radicado:rad(query?.radicado),
  };
  const heading = q.radicado ? 'Expediente '+q.radicado : 'Supervisión de expedientes';
  const header = `<a class="crumb" href="/abogado/expedientes"><span aria-hidden="true">←</span> Expedientes</a><p class="eyebrow">Solo consulta</p><h1 class="page-title" id="supervision-title">${safe(heading)}</h1><p class="intro">Consulte el radicado, las fechas y las actuaciones. Desde aquí no se editan ni se aprueban expedientes.</p>`;
  if (data?.allowed===false) return shell({title:heading,nonce,body:header+'<div class="notice error" role="alert"><strong>No tiene permiso para consultar esta vista.</strong><p>Si necesita acceso, solicítelo al administrador del bufete.</p></div>'});
  if (data?.error) return shell({title:heading,nonce,body:header+`<div class="notice error" role="alert"><strong>No se pudo cargar la consulta.</strong><p>Intente de nuevo en unos minutos.</p><a class="link" href="${safe(href(q))}">Reintentar</a></div>`});
  if(q.radicado) return shell({title:heading,nonce,body:header+detail(data?.detail ?? data?.case,q)});
  return shell({title:heading,nonce,body:header+filters(data,q)+(q.q||q.estado?`<div class="action-row"><a class="link" href="${base}">Quitar filtros</a></div>`:'')+results(data,q)});
}

module.exports = {renderSupervision};

return module.exports; })();
const { randomBytes } = require('node:crypto');
const { renderReview, renderQueue, renderTray, renderResult } = (()=>{ const module={exports:{}};
'use strict';

const escape = html;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const queuePath = '/abogado/expedientes';
const casePath = id => uuid.test(String(id ?? '')) ? queuePath + '/' + id : '';
const stageName = stage => stage === 'proyeccion' ? 'Proyección' : stage === 'firma' ? 'Revisión y firma' : 'Sin etapa registrada';
const statusLabels = {
  pendiente: 'Pendiente de decisión',
  registrada: 'Decisión registrada',
  PENDIENTE_PROYECCION: 'Pendiente de proyección',
  PENDIENTE_FIRMA: 'Pendiente de firma',
  APROBADO: 'Aprobado',
  APROBADA: 'Aprobada',
  DEVUELTO: 'Devuelto',
  DEVUELTA: 'Devuelta',
  PRORROGA_REGISTRADA: 'Prórroga registrada',
};
const statusName = status => typeof status === 'string' && status ? (Object.hasOwn(statusLabels, status) ? statusLabels[status] : status) : 'No registrado';
// Estado de cada caso para el abogado. Sin análisis legible, un caso pendiente queda "lista para revisión": hay borrador que revisar.
const STATES = {
  incompleta: { label: 'Incompleta', tab: 'Incompletas' },
  malformulada: { label: 'Mal formulada', tab: 'Mal formuladas' },
  lista: { label: 'Lista para revisión', tab: 'Listas para revisión' },
  revisada: { label: 'Revisada', tab: 'Revisadas' },
};
const stateOf = (status, found) => status !== 'pendiente' ? 'revisada' : found?.faltan.length ? 'incompleta' : found?.defectos.length ? 'malformulada' : 'lista';
const stateBadge = key => `<span class="badge state-${key}">${STATES[key].label}</span>`;
const decisionNames = { aprobar: 'Aprobación', nueva_version: 'Nueva versión solicitada', prorroga: 'Prórroga registrada' };
const dateFormatter = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Bogota' });
const dayFormatter = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeZone: 'America/Bogota' });
function draftNotes(value) {
  const { notes } = splitDraft(value);
  return notes ? '<details class="panel"><summary>Notas internas para el abogado · no se exportan</summary><pre class="doc-text">'+escape(notes)+'</pre></details>' : '';
}
function displayDate(value) {
  if (typeof value !== 'string' || !value) return 'No registrado';
  const dayOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = new Date(dayOnly ? value + 'T12:00:00-05:00' : value);
  return Number.isFinite(date.getTime()) ? (dayOnly ? dayFormatter : dateFormatter).format(date) : 'No registrado';
}
const sizeText = bytes => {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return '';
  return n < 1_000_000 ? Math.max(1, Math.round(n / 1000)) + ' KB' : (n / 1_000_000).toLocaleString('es-CO', { maximumFractionDigits: 1 }) + ' MB';
};
const misses = items => '<ul class="misses">' + items.map(d => `<li><span>${escape(d.label)}${d.detalle ? `<small>${escape(d.detalle)}</small>` : ''}</span></li>`).join('') + '</ul>';

const client = String.raw`
(() => {
  ${textPdf}
  ${splitDraft}
  const publicText = value => splitDraft(value).body;
  const $ = id => document.getElementById(id);
  const { toast, confirmar } = window.avisos;
  const form = $('review') || $('approve');
  const editor = $('draft-editor');
  const editorState = $('editor-state');
  const status = $('decision-status');
  let locked = false;
  const edited = () => Boolean(editor) && !editor.readOnly && editor.value !== editor.defaultValue;
  const footer = () => form ? 'Radicado ' + form.dataset.reference + ' · versión ' + form.dataset.version : 'Borrador';
  const editorPdf = () => textPdf(publicText(editor.value), footer());
  const editedName = () => 'Version_editada_' + (form ? form.dataset.reference.replace(/[^A-Za-z0-9-]/g, '') + '_v' + form.dataset.version : 'borrador') + '.pdf';
  const show = (message, tone = '') => {
    status.textContent = message;
    status.hidden = !message;
    status.className = 'status' + (tone ? ' ' + tone : '');
  };
  let update = () => {};

  // PDF original: se descarga una sola vez y el mismo blob alimenta la miniatura y el visor ampliado.
  const viewer = $('pdf-viewer');
  if (viewer) {
    const thumb = viewer.querySelector('iframe'), state = $('pdf-state'), dialog = $('pdf-dialog');
    const openers = document.querySelectorAll('[data-pdf-open]');
    let pdfUrl;
    const fail = message => { viewer.classList.remove('is-loading'); state.classList.add('is-error'); state.textContent = message; };
    if (navigator.pdfViewerEnabled === false) {
      fail('Este navegador no muestra PDF dentro de la página. Use «Abrir en otra pestaña» o «Descargar PDF original».');
    } else {
      fetch(viewer.dataset.src, { credentials: 'same-origin' })
        .then(r => r.ok ? r.blob() : Promise.reject(new Error('http')))
        .then(async blob => {
          if (await blob.slice(0, 5).text() !== '%PDF-') throw new Error('pdf');
          pdfUrl = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
          thumb.src = pdfUrl + '#toolbar=0&navpanes=0&view=FitH';
          thumb.hidden = false;
          state.hidden = true;
          viewer.classList.remove('is-loading');
          for (const button of openers) button.hidden = false;
        })
        .catch(() => fail('No se pudo cargar la vista previa del PDF original. Ábralo en otra pestaña o descárguelo.'));
    }
    for (const button of openers) button.addEventListener('click', () => {
      const frame = dialog.querySelector('iframe');
      if (!frame.src) frame.src = pdfUrl + '#view=FitH';
      dialog.showModal();
    });
  }

  if (editor) {
    $('editor-copy')?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(publicText(editor.value));
        toast('Texto copiado. Ya puede pegarlo donde lo necesite.', 'ok');
      } catch {
        toast('No se pudo copiar automáticamente. Seleccione el texto y cópielo con Ctrl+C.', 'error');
      }
    });
    $('editor-download')?.addEventListener('click', () => {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([editorPdf()], { type: 'application/pdf' }));
      link.download = editedName();
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
      toast('Descarga iniciada: el PDF excluye las notas internas.', 'ok');
    });
  }

  if (editor && !editor.readOnly) {
    const mark = () => {
      const on = edited();
      editorState.textContent = on ? 'Editado: al aprobar se enviará su versión en PDF' : 'Sin cambios';
      editorState.classList.toggle('is-edited', on);
      update();
    };
    editor.addEventListener('input', mark);
    $('editor-reset')?.addEventListener('click', async () => {
      if (!edited()) return;
      if (!await confirmar({ titulo: '¿Descartar sus cambios?', texto: 'El texto volverá al borrador que generó la IA y se perderán las modificaciones que hizo en el editor.', aceptar: 'Descartar cambios', tono: 'peligro' })) return;
      editor.value = editor.defaultValue;
      mark();
      editor.focus();
      toast('Se restableció el borrador original.');
    });
    $('editor-preview')?.addEventListener('click', () => {
      const url = URL.createObjectURL(new Blob([editorPdf()], { type: 'application/pdf' }));
      window.open(url, '_blank', 'noopener');
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    });
    // Salir sin guardar: el navegador pide confirmación si hay cambios sin registrar.
    window.addEventListener('beforeunload', event => { if (edited() && !locked) event.preventDefault(); });
  }

  // Registra la decisión y traduce la respuesta a un mensaje para el abogado. lock: no se debe reintentar sin reabrir el expediente.
  async function sendDecision(data) {
    try {
      const response = await fetch(form.action, {
        method: 'POST', body: data, credentials: 'same-origin',
        headers: { Accept: 'application/json' }, redirect: 'error'
      });
      const result = await response.json().catch(() => null);
      if (response.ok && result?.registered === true) {
        return { done: true, lock: true, tone: 'ok', message: result.delivered === true
          ? 'Decisión registrada. El flujo confirmó la entrega.'
          : 'Decisión registrada. No se confirmó ningún envío externo.' };
      }
      if (response.status === 401 || response.status === 403) return { lock: true, tone: 'error', message: 'Su sesión venció o no tiene permiso sobre este expediente. Vuelva a iniciar sesión.' };
      if (response.status === 409) return { lock: true, tone: 'error', message: 'El expediente cambió o la decisión ya fue procesada. Vuelva a abrirlo antes de continuar.' };
      if (response.status === 413) return { tone: 'error', message: 'El archivo excede el límite de 4 MB.' };
      if (response.status === 400 || response.status === 422) return { tone: 'error', message: 'No se aceptó la decisión. Revise los datos y las condiciones del expediente.' };
      return { lock: true, tone: 'error', message: 'No se pudo confirmar el registro. Consulte el expediente antes de reintentar.' };
    } catch {
      return { lock: true, tone: 'error', message: 'No se pudo confirmar el registro por un problema de conexión. Consulte el expediente antes de reintentar.' };
    }
  }
  const finish = (outcome, submit) => {
    if (outcome.lock) {
      locked = true;
      if (editor) editor.readOnly = true;
    }
    show(outcome.message, outcome.tone);
    toast(outcome.message, outcome.tone);
    submit.disabled = locked;
    status.focus();
  };

  // Pantalla de resultado: aprobar el documento generado tal como está o con la versión editada.
  const approve = $('approve');
  if (approve) {
    const submit = approve.querySelector('[type="submit"]');
    const signature = approve.dataset.stage === 'firma';
    approve.addEventListener('submit', async event => {
      event.preventDefault();
      if (locked || submit.disabled || !approve.reportValidity()) return;
      if (edited() && !publicText(editor.value).trim()) { show('El texto editado está vacío. Restablézcalo antes de aprobar.', 'error'); editor.focus(); return; }
      if (signature && approve.dataset.draftReady !== 'true' && !edited()) { show('No hay borrador para aprobar. Escriba el texto en el editor.', 'error'); editor.focus(); return; }
      submit.disabled = true;
      const ok = await confirmar({
        titulo: signature ? '¿Aprobar el documento?' : '¿Aprobar y remitir a firma?',
        texto: (signature ? 'Quedará listo para notificar con ' : 'El expediente pasará a revisión y firma con ') + (edited() ? 'su versión editada en PDF' : 'el texto que generó la IA') + '. La decisión queda registrada a su nombre y no se puede deshacer desde el portal.',
        aceptar: signature ? 'Aprobar' : 'Aprobar y remitir',
      });
      if (!ok) { submit.disabled = false; return; }
      submit.setAttribute('aria-busy', 'true');
      show('Registrando la decisión. No cierre esta página.');
      const data = new FormData(approve);
      if (edited()) data.set('texto_editado', publicText(editor.value));
      const outcome = await sendDecision(data);
      submit.removeAttribute('aria-busy');
      finish(outcome, submit);
    });
  }

  const review = $('review');
  if (!review) return;

  const date = review.elements.nuevo_vencimiento;
  const comments = review.elements.comentarios_nueva_version;
  const author = review.elements.abogado_proyecta;
  const signer = review.elements.abogado_revisa_firma;
  const upload = review.elements.documento_corregido;
  const drop = $('corrected-drop');
  const choice = $('document-choice');
  const preview = $('corrected-preview');
  const clear = $('corrected-clear');
  const submit = review.querySelector('[type="submit"]');
  const decision = () => review.elements.decision.value;
  const signature = review.dataset.stage === 'firma';
  let href, pending = false, validFile = false, reading = false;

  function revoke() {
    if (href) URL.revokeObjectURL(href);
    href = undefined;
    preview.hidden = true;
    preview.removeAttribute('href');
  }

  update = () => {
    const value = decision();
    const extend = value === 'prorroga';
    const revise = value === 'nueva_version';
    const approve = value === 'aprobar';
    date.disabled = !extend;
    date.required = extend;
    $('deadline-field').hidden = !extend;
    comments.disabled = !revise;
    comments.required = revise;
    $('comments-field').hidden = !revise;
    signer.required = approve || (signature && revise);
    const file = upload.files[0];
    drop.classList.toggle('is-filled', Boolean(file));
    $('corrected-name').textContent = file ? file.name : 'Adjuntar PDF corregido';
    $('corrected-sub').textContent = file ? (reading ? 'Comprobando…' : validFile ? 'PDF listo para enviar' : 'Revise el archivo') : 'Opcional · máx. 4 MB · reemplaza el texto del editor';
    clear.hidden = !file;
    choice.textContent = approve
      ? validFile ? 'Se enviará el PDF adjunto: ' + file.name
        : edited() ? 'Se enviará su versión editada del borrador como PDF.'
          : signature && review.dataset.draftReady !== 'true' ? 'No hay borrador disponible. Edite el texto o adjunte el PDF corregido para aprobar.'
            : signature ? (review.dataset.correctedReady === 'true' ? 'Sin cambios, se conservará el PDF remitido por proyección.' : 'Sin cambios, se aprobará el borrador vigente.')
              : 'El expediente pasará a revisión y firma si el registro se confirma.'
      : revise ? (edited() ? 'Los cambios del editor no se envían al pedir una nueva versión: descríbalos en los comentarios.' : 'La IA redactará otra versión aplicando sus comentarios.')
        : extend ? 'Se preparará el aviso de prórroga con el nuevo vencimiento.' : '';
    choice.hidden = !choice.textContent;
    submit.disabled = pending || reading || locked;
    submit.setAttribute('aria-busy', String(pending));
  };

  async function fileValidity(file) {
    if (!file) return '';
    if (!/\.pdf$/i.test(file.name) || (file.type && file.type !== 'application/pdf') || !file.size)
      return 'Seleccione un archivo PDF válido.';
    if (file.size > 4000000) return 'El PDF excede el límite de 4 MB.';
    const magic = await file.slice(0, 5).text().catch(() => '');
    return magic === '%PDF-' ? '' : 'El archivo no se pudo reconocer como PDF.';
  }

  upload.addEventListener('change', async () => {
    const file = upload.files[0];
    revoke();
    reading = Boolean(file); validFile = false;
    upload.setCustomValidity('');
    drop.classList.remove('is-invalid');
    update();
    const error = await fileValidity(file);
    if (file !== upload.files[0]) return;
    reading = false;
    upload.setCustomValidity(error);
    drop.classList.toggle('is-invalid', Boolean(error));
    if (!error && file) {
      validFile = true;
      href = URL.createObjectURL(new Blob([file], { type: 'application/pdf' }));
      preview.href = href;
      preview.hidden = false;
    }
    show(error, error ? 'error' : '');
    update();
  });
  clear.addEventListener('click', () => { upload.value = ''; upload.dispatchEvent(new Event('change')); upload.focus(); });
  for (const type of ['dragenter', 'dragleave', 'drop']) drop.addEventListener(type, () => drop.classList.toggle('is-dragging', type === 'dragenter'));

  window.addEventListener('pagehide', revoke);
  window.addEventListener('pageshow', () => {
    if (validFile && !href && upload.files[0]) upload.dispatchEvent(new Event('change'));
  });
  review.addEventListener('change', event => { if (event.target.name === 'decision') update(); });
  update();

  const confirmations = {
    aprobar: () => ({
      titulo: signature ? '¿Aprobar la respuesta?' : '¿Aprobar y remitir a firma?',
      texto: (signature ? 'Quedará lista para notificar con ' : 'El expediente pasará a revisión y firma con ')
        + (upload.files[0] ? 'el PDF adjunto' : edited() ? 'su versión editada en PDF' : 'el borrador vigente')
        + '. La decisión queda registrada a su nombre y no se puede deshacer desde el portal.',
      aceptar: signature ? 'Aprobar respuesta' : 'Aprobar y remitir',
    }),
    nueva_version: () => ({
      titulo: '¿Devolver para una nueva versión?',
      texto: 'Este borrador se descarta y la IA redactará otro aplicando sus comentarios. No se puede deshacer desde el portal.',
      aceptar: 'Devolver', tono: 'peligro',
    }),
    prorroga: () => ({
      titulo: '¿Registrar la prórroga?',
      texto: 'Se preparará el aviso de prórroga (art. 14) con el nuevo vencimiento del ' + date.value + '. La decisión queda registrada a su nombre.',
      aceptar: 'Registrar prórroga',
    }),
  };

  review.addEventListener('submit', async event => {
    event.preventDefault();
    if (pending || reading || locked || !review.reportValidity()) return;
    const value = decision();
    if (!author.value.trim()) {
      show('Indique quién proyectó la respuesta.', 'error'); author.focus(); return;
    }
    if (comments.required && !comments.value.trim()) {
      show('Describa los cambios que solicita.', 'error'); comments.focus(); return;
    }
    if (signer.required && !signer.value.trim()) {
      show('Indique quién revisa y firma.', 'error'); signer.focus(); return;
    }
    const fromEditor = value === 'aprobar' && !upload.files[0] && edited();
    if (fromEditor && !publicText(editor.value).trim()) {
      show('El borrador editado está vacío. Restablézcalo o adjunte un PDF.', 'error'); editor.focus(); return;
    }
    if (value === 'aprobar' && signature && review.dataset.draftReady !== 'true' && !upload.files[0] && !fromEditor) {
      show('Edite el borrador o adjunte el PDF corregido para aprobar.', 'error'); return;
    }
    pending = true; update();
    if (!await confirmar(confirmations[value]())) { pending = false; update(); return; }
    show('Registrando decisión. No cierre esta página.');
    const data = new FormData(review);
    data.delete(upload.name);
    const pdf = value !== 'aprobar' ? null : upload.files[0];
    if (pdf) data.set(upload.name, pdf);
    if (fromEditor) data.set('texto_editado', publicText(editor.value));
    if (value === 'aprobar' && signature) {
      data.set('archivo_aprobado', pdf || fromEditor || review.dataset.correctedReady === 'true' ? 'pdf_corregido' : 'borrador_vigente');
    }
    const outcome = await sendDecision(data);
    pending = false;
    finish(outcome, submit);
    update();
  });
})();
`;

function field({ id, label, name, value, type = 'text', required = false, max = 300, wide = false }) {
  return `<div class="field${wide ? ' wide' : ''}"><label class="label" for="${id}">${label}${required ? ' <span class="req" aria-hidden="true">*</span>' : ''}</label><input class="input" id="${id}" name="${name}" type="${type}" value="${escape(value)}" maxlength="${max}" autocomplete="off"${required ? ' required' : ''}></div>`;
}

function fileRow({ label, detail, href }) {
  return `<li><span class="name">${escape(label)}${detail ? `<small>${escape(detail)}</small>` : ''}</span><span class="actions"><a class="btn btn-secondary btn-sm" href="${href}?vista=1" target="_blank" rel="noopener noreferrer" aria-label="Ver: ${escape(label)}">Ver</a><a class="btn btn-secondary btn-sm" href="${href}" download aria-label="Descargar: ${escape(label)}">Descargar</a></span></li>`;
}

// Miniatura del PDF original (la carga el cliente), visor ampliado y descarga. Sin JavaScript queda el aviso y la descarga.
function pdfViewer(href, detail) {
  return `<div class="pdf-viewer is-loading" id="pdf-viewer" data-src="${href}?vista=1"><iframe title="Vista reducida de la petición original" tabindex="-1" hidden></iframe><p class="pdf-state" id="pdf-state">Cargando el PDF original…</p><button type="button" class="pdf-hit" data-pdf-open aria-hidden="true" tabindex="-1" hidden><span>Ampliar</span></button></div>
${detail ? `<p class="pdf-name">${escape(detail)}</p>` : ''}<div class="pdf-actions"><button type="button" class="btn btn-secondary btn-sm" data-pdf-open hidden>Ampliar</button><a class="btn btn-secondary btn-sm" href="${href}?vista=1" target="_blank" rel="noopener noreferrer">Abrir en otra pestaña</a><a class="btn btn-primary btn-sm" href="${href}" download>Descargar PDF original</a></div>
<dialog class="dialog dialog-pdf" id="pdf-dialog" aria-labelledby="pdf-dialog-title"><div class="dialog-head"><h2 class="section-title" id="pdf-dialog-title">Petición original</h2><div class="pdf-actions"><a class="btn btn-secondary btn-sm" href="${href}" download>Descargar</a><form method="dialog"><button class="btn btn-primary btn-sm">Cerrar</button></form></div></div><iframe title="Petición original ampliada"></iframe></dialog>`;
}

function dossier(registry) {
  if (!registry || registry.error === 'not_found') return '';
  if (registry.error) return '<p class="notice">No se pudo consultar el registro del expediente.</p>';
  const names = { documento_identidad: 'Documento de identidad', correo: 'Correo', direccion_notificacion: 'Dirección de notificación', entidad: 'Entidad destinataria', observaciones: 'Observaciones', clasificacion: 'Clasificación', competencia: 'Competencia', fecha_recepcion_legal: 'Recepción registrada', anexos: 'Anexos reportados', estado_analisis: 'Estado del análisis', plazo_dias: 'Plazo estimado (días hábiles)', documento_redactado: 'Documento generado' };
  const details = registry.details && typeof registry.details === 'object' ? registry.details : {};
  const rows = [
    ['Tipo de petición', registry.category || 'Por clasificar'], ['Recepción', displayDate(registry.receivedAt)],
    ['Abogado que proyecta', registry.assigned?.proyecta || 'Sin nombre registrado'], ['Abogado que firma', registry.assigned?.firma || 'Sin nombre registrado'],
    ...Object.entries(names).filter(([key]) => details[key] != null && details[key] !== '')
      .map(([key, label]) => [label, typeof details[key] === 'object' ? JSON.stringify(details[key]) : details[key]]),
  ].map(([key, value]) => `<dt>${escape(key)}</dt><dd>${escape(value)}</dd>`).join('');
  const history = (Array.isArray(registry.history) ? registry.history : []).filter(v => v && typeof v === 'object')
    .map(v => `<li><strong>${escape(stageName(v.stage))} · versión ${escape(v.version)}</strong><p>${escape(decisionNames[v.decision] || statusName(v.status))}${v.at ? ' · ' + escape(displayDate(v.at)) : ''}</p></li>`).join('');
  return `<details class="details-box"><summary>Ficha y actuaciones del expediente</summary><dl class="kv">${rows}</dl>${history ? `<h3 class="sub-title">Actuaciones</h3><ol class="timeline">${history}</ol>` : ''}</details>`;
}

function renderReview({ caseData: c, registry, draft = '', analysis, preparar, nonce, supervision = false }) {
  const path = casePath(c?.id);
  if (!path) throw new TypeError('Expected valid case UUID');
  const signature = c.stage === 'firma';
  const canReview = (signature || c.stage === 'proyeccion') && c.status !== 'registrada';
  const versionReady = Number.isSafeInteger(Number(c.version)) && Number(c.version) > 0;
  const version = versionReady ? String(Number(c.version)) : 'No registrada';
  const reference = c.reference || 'Sin radicado registrado';
  const interactive = canReview && versionReady;
  const found = defectsOf(analysis?.data);
  // Si el expediente no trae estos datos, se usan los que leyó el análisis (igual que en las bandejas).
  const applicantName = c.applicant || found?.solicitante || '', entity = c.entity || found?.entidad || '';
  const prep = interactive && found && ['requerimiento', 'aclaracion', 'remision'].includes(preparar) ? preparar : '';
  const instruction = prep ? instructionFor(prep, found) : '';

  const header = `<a class="crumb" href="${queuePath}"><span aria-hidden="true">←</span> Expedientes</a>
<p class="eyebrow">Derecho de petición · ${escape(reference)}</p><div class="title-row"><h1 class="page-title" id="title">Revisión de respuesta</h1>${stateBadge(stateOf(c.status, found))}</div>
<dl class="meta"><div><dt>Versión</dt><dd>${escape(version)}</dd></div><div><dt>Etapa</dt><dd>${escape(stageName(c.stage))}</dd></div><div><dt>Estado</dt><dd>${escape(statusName(c.status))}</dd></div><div><dt>Vence</dt><dd>${escape(displayDate(c.dueAt))}</dd></div></dl>`;

  const issues = found && (found.faltan.length || found.defectos.length) ? (() => {
    const plan = planFor(found.faltan.length ? 'incompletas' : 'malformuladas', found);
    return `<section class="notice" aria-labelledby="issues-title"><strong id="issues-title">Antes de responder de fondo</strong>${misses([...found.faltan, ...found.defectos])}<p>Documento que corresponde: <strong>${escape(plan.doc)}</strong>. ${prep ? 'La instrucción para la IA ya está en los comentarios de la devolución.' : plan.preparar && interactive ? `<a class="link" href="${path}?preparar=${plan.preparar}">Preparar la instrucción para la IA</a>` : ''}</p><p><a class="link" href="${path}/resultado">Ver el resultado del análisis</a></p></section>`;
  })() : '';

  const docs = (Array.isArray(registry?.files) ? registry.files : []).filter(f => uuid.test(f?.id || ''));
  const main = docs.find(f => Number(f.slot) === 0);
  const detail = f => [f.name, sizeText(f.size)].filter(Boolean).join(' · ');
  const files = docs.filter(f => f !== main).map(f => fileRow({ label: 'Anexo ' + Number(f.slot), detail: detail(f), href: path + '/documentos/' + f.id })).join('');
  const applicant = [['Solicitante', applicantName], ['Documento de identidad', c.identity], ['Correo', c.email], ['Dirección de notificación', c.address], ['Entidad destinataria', entity]]
    .map(([key, value]) => `<dt>${key}</dt><dd${value ? '' : ' class="is-empty"'}>${escape(value || 'No aparece en el documento')}</dd>`).join('');
  const alerts = Array.isArray(analysis?.alertas) && analysis.alertas.length ? `<h3 class="sub-title">Alertas del análisis</h3><ul class="asks">${analysis.alertas.map(a => `<li>${escape(a)}</li>`).join('')}</ul>` : '';
  const original = `<section class="panel" aria-labelledby="original-title"><div class="panel-head"><h2 class="section-title" id="original-title">Petición original</h2></div>
${main ? pdfViewer(path + '/documentos/' + main.id, detail(main)) : '<p class="notice info">El PDF original no está disponible en el registro de este expediente. Si acaba de radicarse, vuelva en unos minutos.</p>'}
${files ? `<h3 class="sub-title">Anexos</h3><ul class="files">${files}</ul>` : ''}
${found?.asks.length ? `<h3 class="sub-title">Lo que pide</h3><ol class="asks">${found.asks.map(a => `<li>${escape(a)}</li>`).join('')}</ol>` : ''}
${found ? `<h3 class="sub-title">Requisitos del art. 16</h3><ul class="checklist">${found.requisitos.map(r => `<li${r.ok ? '' : ' class="is-missing"'}>${escape(r.label)}${r.ok ? '' : ': falta'}</li>`).join('')}</ul>` : ''}
<h3 class="sub-title">Datos del peticionario</h3><dl class="kv">${applicant}</dl>
${alerts}
${c.hasAnalysis === true ? `<h3 class="sub-title">Análisis interno de la IA</h3><ul class="files">${fileRow({ label: 'Análisis y alertas', detail: 'Apoyo para la revisión. No es un documento de salida.', href: path + '/documentos/analisis' })}</ul>` : ''}
${dossier(registry)}</section>`;

  const draftPanel = `<section class="panel" aria-labelledby="draft-title"><div class="panel-head"><h2 class="section-title" id="draft-title">Borrador generado</h2>${c.hasDraft === true ? `<a class="btn btn-secondary btn-sm" href="${path}/documentos/borrador" download>Descargar Word</a>` : ''}</div>
${c.hasCorrected ? `<p class="notice info">Proyección remitió una versión corregida en PDF. <a class="link" href="${path}/documentos/corregido?vista=1" target="_blank" rel="noopener noreferrer">Ver PDF corregido</a>. El editor parte del borrador de la IA, no de ese PDF.</p>` : ''}
${draft ? '' : `<p class="notice">No hay borrador de texto para esta versión.${interactive ? ' Puede escribirlo aquí o adjuntar el PDF corregido.' : ''}</p>`}
${interactive ? '<div class="editor-bar"><span class="editor-state" id="editor-state" aria-live="polite">Sin cambios</span><div class="editor-tools"><button type="button" class="btn btn-secondary btn-sm" id="editor-preview">Vista previa en PDF</button><button type="button" class="btn btn-secondary btn-sm" id="editor-reset">Restablecer</button></div></div>' : '<div class="editor-bar"><span class="editor-state">Solo lectura</span></div>'}
<label class="sr-only" for="draft-editor">Texto del borrador</label><textarea class="editor" id="draft-editor" lang="es-CO" spellcheck="true"${interactive ? '' : ' readonly'}>
${escape(outwardDraft(draft))}</textarea>${draftNotes(draft)}</section>`;

  const option = (value, title, detail, extra = '') => `<label class="choice${value === 'nueva_version' ? ' is-return' : ''}"><input type="radio" name="decision" value="${value}" required${value === 'nueva_version' && prep ? ' checked' : ''}${extra}><span><strong>${title}</strong><small>${detail}</small></span></label>`;
  const form = interactive ? `<form class="panel decision" id="review" action="${path}/decision" method="post" enctype="multipart/form-data" data-stage="${escape(c.stage)}" data-draft-ready="${c.hasDraft === true || c.hasCorrected === true}" data-corrected-ready="${c.hasCorrected === true}" data-reference="${escape(c.reference || '')}" data-version="${version}">
<input type="hidden" name="expediente" value="${escape(c.reference || '')}"><input type="hidden" name="version" value="${version}">
<fieldset class="fieldset"><legend class="section-title">Decisión</legend><p class="section-lead">La decisión queda registrada a su nombre. Registrarla no notifica por sí sola al peticionario.</p>
<div class="choices">${option('aprobar', signature ? 'Aprobar respuesta' : 'Aprobar y remitir a firma', signature ? 'Queda lista para notificar, con su versión editada si la cambió.' : 'Pasa a revisión y firma, con su versión editada si la cambió.')}${option('nueva_version', 'Devolver para nueva versión', 'Rechaza este borrador. La IA redacta otro con sus comentarios.')}${signature ? '' : option('prorroga', 'Registrar prórroga', 'Se prepara el aviso de prórroga (art. 14) con el nuevo vencimiento.')}</div>
<div class="field" id="deadline-field" hidden><label class="label" for="deadline">Nuevo vencimiento <span class="req" aria-hidden="true">*</span></label><input class="input" id="deadline" name="nuevo_vencimiento" type="date" disabled></div>
<div class="field" id="comments-field"${prep ? '' : ' hidden'}><div class="field-head"><label class="label" for="comments">Comentarios para la nueva versión <span class="req" aria-hidden="true">*</span></label><span class="hint">La IA los aplica todos</span></div><textarea class="input" id="comments" name="comentarios_nueva_version" maxlength="4000" placeholder="Indique qué debe ajustarse"${prep ? '' : ' disabled'}>${escape(instruction)}</textarea></div>
<p class="choice-note" id="document-choice" aria-live="polite" hidden></p></fieldset>
<fieldset class="fieldset"><legend class="section-title">Responsables</legend><div class="fields">
${field({ id: 'author', label: 'Abogado que proyecta', name: 'abogado_proyecta', value: c.author, required: true })}
${field({ id: 'signer', label: 'Abogado que revisa y firma', name: 'abogado_revisa_firma', value: c.signer })}</div></fieldset>
<fieldset class="fieldset"><legend class="section-title">Datos de notificación</legend><p class="section-lead">Se leyeron del documento. Corríjalos si no coinciden.</p><div class="fields">
${field({ id: 'applicant', label: 'Solicitante', name: 'solicitante', value: applicantName })}
${field({ id: 'identity', label: 'Documento de identidad', name: 'documento_identidad', value: c.identity })}
${field({ id: 'email', label: 'Correo', name: 'correo', value: c.email, type: 'email', max: 254 })}
${field({ id: 'address', label: 'Dirección de notificación', name: 'direccion_notificacion', value: c.address })}
${field({ id: 'entity', label: 'Entidad destinataria', name: 'entidad_destinataria', value: entity, wide: true })}</div></fieldset>
<fieldset class="fieldset"><legend class="section-title">Versión corregida en PDF</legend><p class="section-lead" id="upload-help">Opcional. Si adjunta un PDF, se envía en lugar del texto del editor al ${signature ? 'aprobar' : 'remitir a firma'}.</p>
<div class="field"><div class="drop" id="corrected-drop"><span class="drop-icon" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4M7 9l5-5 5 5M5 20h14"/></svg></span><span class="file-tag" aria-hidden="true">PDF</span><span class="drop-text" aria-live="polite"><span class="drop-title" id="corrected-name">Adjuntar PDF corregido</span><span class="drop-sub" id="corrected-sub">Opcional · máx. 4 MB · reemplaza el texto del editor</span></span><span class="drop-change" aria-hidden="true">Cambiar</span><input id="corrected" name="documento_corregido" class="file-input" type="file" accept=".pdf,application/pdf" aria-describedby="upload-help"></div></div>
<div class="editor-tools"><a class="btn btn-secondary btn-sm" id="corrected-preview" target="_blank" rel="noopener noreferrer" hidden>Ver PDF adjunto</a><button type="button" class="btn btn-secondary btn-sm" id="corrected-clear" hidden>Quitar PDF</button></div></fieldset>
<label class="confirm"><input type="checkbox" name="pdf_revisado_sin_notas" value="true"><span>Si se usa un PDF adjunto o remitido, revisé que no tenga notas internas.</span></label>
<label class="confirm"><input type="checkbox" name="confirmacion_revision" value="true" required><span>Revisé el documento, confirmé los datos y la decisión es mía.</span></label>
<noscript><p class="notice">Active JavaScript para registrar una decisión.</p></noscript>
<button class="btn btn-primary" type="submit" disabled>Registrar decisión</button><p class="status" id="decision-status" role="status" tabindex="-1" hidden></p></form>`
    : `<p class="notice${c.status === 'registrada' ? ' info' : ''}">${c.status === 'registrada' ? 'La decisión de esta versión ya quedó registrada. Si el flujo genera otra versión, aparecerá en Expedientes.' : 'No se pueden registrar decisiones en esta etapa o versión.'}</p>`;

  return portalShell({ title: 'Revisión de respuesta', nonce, active: 'queue', supervision, script: client,
    body: header + issues + `<div class="review-grid">${original}${draftPanel}</div>` + form });
}

// Expedientes: cada versión asignada con su estado, y pestañas por estado con su contador.
function renderQueue({ cases, estado = '', nonce, supervision = false }) {
  const entries = (Array.isArray(cases) ? cases : []).filter(c => c && casePath(c.id))
    .map(c => { const found = defectsOf(c.analysis?.data); return { c, found, key: stateOf(c.status, found) }; });
  const filter = Object.hasOwn(STATES, estado) ? estado : '';
  const count = key => entries.filter(e => !key || e.key === key).length;
  const tabs = `<nav class="state-tabs" aria-label="Filtrar expedientes por estado">${[['', 'Todos'], ...Object.entries(STATES).map(([key, s]) => [key, s.tab])]
    .map(([key, label]) => `<a class="state-tab${key ? ' state-' + key : ''}" href="${queuePath}${key ? '?estado=' + key : ''}"${key === filter ? ' aria-current="page"' : ''}><span>${label}</span><strong class="num">${count(key)}</strong></a>`).join('')}</nav>`;
  const actions = { incompleta: ['/resultado', 'Ver resultado'], malformulada: ['/resultado', 'Ver resultado'], lista: ['', 'Revisar'], revisada: ['', 'Ver revisión'] };
  const rows = entries.filter(e => !filter || e.key === filter).map(({ c, found, key }) => {
    const [suffix, cta] = actions[key];
    const who = found?.solicitante ? escape(found.solicitante) + ' → ' + escape(found.entidad || 'entidad sin identificar') + ' · ' : '';
    return `<li class="panel case-row"><div><div class="case-title"><h2 class="case-ref">${escape(c.reference || 'Sin radicado registrado')}</h2>${stateBadge(key)}</div><p class="case-meta">${who}${escape(stageName(c.stage))} · Versión ${escape(c.version ?? '—')} · Vence ${escape(displayDate(c.due_at || c.dueAt))}</p></div><a class="btn btn-secondary" href="${casePath(c.id)}${suffix}">${cta}</a></li>`;
  }).join('');
  const unread = entries.filter(e => e.key === 'lista' && !e.c.analysis).length;
  const list = !entries.length
    ? '<section class="panel empty"><h2>No hay expedientes asignados</h2><p>Cuando se radique una petición y termine su análisis, aparecerá aquí para revisarla.</p></section>'
    : rows ? `<ul class="case-list">${rows}</ul>`
      : `<section class="panel empty"><h2>No hay expedientes en este estado</h2><p>Ninguno de sus expedientes está «${STATES[filter].label.toLowerCase()}».</p><a class="btn btn-secondary btn-inline" href="${queuePath}">Ver todos los expedientes</a></section>`;
  return portalShell({ title: 'Expedientes', nonce, active: 'queue', supervision,
    body: `<p class="eyebrow">Portal de abogados</p><h1 class="page-title">Expedientes</h1><p class="lead">Casos asignados a usted. Abra uno para comparar la petición con el borrador, editarlo y registrar su decisión.</p>${entries.length ? tabs : ''}${list}
${unread ? `<p class="notice info">${unread === 1 ? 'Un expediente no tiene' : unread + ' expedientes no tienen'} un análisis legible: ${unread === 1 ? 'aparece' : 'aparecen'} como lista para revisión, sin la verificación de requisitos.</p>` : ''}` });
}

const trays = {
  incompletas: {
    title: 'Peticiones incompletas', label: 'Qué falta',
    lead: 'Peticiones a las que les falta información o documentos que exige el art. 16 de la Ley 1755 de 2015. Según el art. 17, se requiere al peticionario dentro de los 10 días hábiles siguientes a la radicación para que complete la solicitud en un mes; si no la completa ni pide prórroga, se entiende que desistió.',
    empty: 'Ninguno de sus expedientes tiene requisitos o documentos faltantes según el análisis.',
    pick: found => found.faltan,
  },
  malformuladas: {
    title: 'Derechos de petición mal formulados', label: 'Qué falla',
    lead: 'Peticiones que no se pueden responder de fondo tal como llegaron: no se entiende qué piden, los hechos no coinciden con lo pedido o la entidad no es competente. Según el caso, se devuelven para que el peticionario aclare (art. 19) o se remiten a la entidad competente (art. 21).',
    empty: 'Ninguno de sus expedientes tiene defectos de formulación según el análisis.',
    pick: found => found.defectos,
  },
};
function renderTray({ kind, items, nonce, supervision = false }) {
  const tray = trays[kind];
  const rows = (Array.isArray(items) ? items : []).map(item => ({ item, found: defectsOf(item?.analysis?.data) }))
    .filter(({ item, found }) => casePath(item?.id) && found && tray.pick(found).length);
  const unread = (Array.isArray(items) ? items : []).filter(item => !item?.analysis).length;
  const pending = rows.filter(({ item }) => item.status === 'pendiente').length;
  const cards = rows.map(({ item, found }) => {
    const plan = planFor(kind, found);
    const open = item.status === 'pendiente';
    const href = casePath(item.id) + (!open ? '' : plan.preparar ? '?preparar=' + plan.preparar : '/resultado');
    return `<li><article class="panel issue" aria-labelledby="i-${item.id}"><div class="action-row"><div class="case-title"><h2 class="case-ref" id="i-${item.id}">${escape(item.reference || 'Sin radicado registrado')}</h2>${stateBadge(stateOf(item.status, found))}</div><span class="case-meta">Vence ${escape(displayDate(item.due_at || item.dueAt))}</span></div>
<p class="case-meta">${escape(found.solicitante || 'Solicitante sin identificar')} → ${escape(found.entidad || 'entidad sin identificar')} · ${escape(stageName(item.stage))} · versión ${escape(item.version ?? '—')}</p>
<div class="issue-grid"><div><p class="issue-label">${tray.label}</p>${misses(tray.pick(found))}</div>
<div class="issue-action"><p class="issue-label">Documento que corresponde</p><span class="doc-kind">${escape(plan.doc)}</span><p>${open ? escape(plan.explain) : 'La decisión de esta versión ya quedó registrada.'}</p><a class="btn ${open ? 'btn-primary btn-inline' : 'btn-secondary'}" href="${href}">${open ? escape(plan.cta) : 'Ver revisión'}</a></div></div></article></li>`;
  }).join('');
  const body = `<p class="eyebrow">Portal de abogados</p><h1 class="page-title">${tray.title}</h1><p class="lead">${tray.lead}</p>
${rows.length ? `<p class="tally"><span><strong>${rows.length}</strong> ${rows.length === 1 ? 'expediente' : 'expedientes'}</span><span><strong>${pending}</strong> pendientes de decisión</span></p><ul class="case-list">${cards}</ul>` : `<section class="panel empty"><h2>No hay peticiones en esta bandeja</h2><p>${tray.empty}</p><a class="btn btn-secondary btn-inline" href="${queuePath}">Ver todos los expedientes</a></section>`}
${unread ? `<p class="notice info">${unread === 1 ? 'Un expediente no tiene' : unread + ' expedientes no tienen'} un análisis legible y no se ${unread === 1 ? 'pudo clasificar' : 'pudieron clasificar'}. Revíse${unread === 1 ? 'lo' : 'los'} desde Expedientes.</p>` : ''}`;
  return portalShell({ title: tray.title, nonce, active: kind, supervision, body });
}

// Plazos de la Ley 1755 de 2015 para cada documento que corrige la petición.
const TERMS = {
  requerimiento: ['Enviar el requerimiento dentro de los 10 días hábiles siguientes a la radicación (art. 17).', 'El peticionario tiene un mes para completar la solicitud; puede pedir una prórroga hasta por un mes más.', 'Si no la completa ni pide prórroga, se entiende que desistió.'],
  aclaracion: ['La petición se devuelve para que el peticionario la corrija o aclare (art. 19).', 'Tiene 10 días para hacerlo; si no la corrige ni la aclara, se archiva.'],
  remision: ['Informar al peticionario y remitir la petición a la entidad competente dentro de los 5 días siguientes a la recepción (art. 21).', 'Enviar copia del oficio remisorio al peticionario.'],
};

// Resultado del análisis de una petición incompleta o mal formulada: qué falta y el documento que generó el flujo de n8n.
function renderResult({ caseData: c, draft = '', analysis, nonce, supervision = false }) {
  const path = casePath(c?.id);
  const found = defectsOf(analysis?.data);
  if (!path || !found) throw new TypeError('Expected case and analysis');
  const incomplete = found.faltan.length > 0;
  const plan = planFor(incomplete ? 'incompletas' : 'malformuladas', found);
  const docKey = found.draft === 'remision' ? 'remision' : incomplete ? 'requerimiento' : plan.preparar;
  const ready = !plan.preparar; // el borrador de n8n ya es el documento que corresponde
  const signature = c.stage === 'firma';
  const versionReady = Number.isSafeInteger(Number(c.version)) && Number(c.version) > 0;
  const interactive = (signature || c.stage === 'proyeccion') && c.status !== 'registrada' && versionReady;
  const reference = c.reference || 'Sin radicado registrado';
  const applicantName = c.applicant || found.solicitante || '', entity = c.entity || found.entidad || '';
  const issues = incomplete ? found.faltan : found.defectos;
  const n = issues.length;
  const summary = incomplete
    ? `El análisis encontró ${n} ${n === 1 ? 'requisito o documento faltante' : 'requisitos o documentos faltantes'} según el art. 16 de la Ley 1755 de 2015. `
    : 'La petición no se puede responder de fondo tal como llegó. ';
  const generated = ready ? `Preludio Legal generó el documento que corresponde: ${plan.doc.toLowerCase()}.` : `El borrador actual responde de fondo; falta generar el documento que corresponde: ${plan.doc.toLowerCase()}.`;

  const hero = `<a class="crumb" href="${path}"><span aria-hidden="true">←</span> Expediente ${escape(reference)}</a>
<section class="result-hero${incomplete ? '' : ' is-alert'}" aria-labelledby="title"><span class="result-icon" aria-hidden="true"></span><div>
<p class="eyebrow">Resultado del análisis · ${escape(reference)}</p><div class="title-row"><h1 class="page-title" id="title">${incomplete ? 'Petición incompleta' : 'Petición mal formulada'}</h1>${stateBadge(stateOf(c.status, found))}</div>
<p class="lead">${escape(summary + generated)}</p>
<dl class="meta"><div><dt>Solicitante</dt><dd>${escape(applicantName || 'Sin identificar')}</dd></div><div><dt>Entidad</dt><dd>${escape(entity || 'Sin identificar')}</dd></div><div><dt>Versión</dt><dd>${versionReady ? Number(c.version) : 'No registrada'}</dd></div><div><dt>Vence</dt><dd>${escape(displayDate(c.dueAt))}</dd></div></dl></div></section>`;

  const missing = `<section class="panel" aria-labelledby="missing-title"><h2 class="section-title" id="missing-title">${incomplete ? 'Qué falta' : 'Qué falla'}</h2><p class="section-lead">${incomplete ? 'Requisitos del art. 16 y documentos que la petición menciona y no aporta.' : 'Lo que impide responder de fondo.'}</p>
${misses(issues)}
${incomplete && found.defectos.length ? `<h3 class="sub-title">Además</h3>${misses(found.defectos)}` : ''}
${TERMS[docKey] ? `<h3 class="sub-title">Plazos</h3><ul class="terms">${TERMS[docKey].map(t => `<li>${escape(t)}</li>`).join('')}</ul>` : ''}</section>`;

  const docPanel = `<section class="panel" aria-labelledby="draft-title"><div class="panel-head"><h2 class="section-title" id="draft-title">${ready ? escape(plan.doc) : 'Borrador actual'}</h2>${c.hasDraft === true ? `<a class="btn btn-secondary btn-sm" href="${path}/documentos/borrador" download>Descargar Word original</a>` : ''}</div>
${ready ? '' : `<p class="notice">Este borrador no es el documento que corresponde. ${interactive ? 'Al generarlo, la devolución para nueva versión ya trae la instrucción para la IA.' : ''}</p>`}
${draft ? '' : '<p class="notice">No hay texto del borrador para esta versión.</p>'}
<div class="editor-bar"><span class="editor-state" id="editor-state" aria-live="polite">${interactive && ready ? 'Sin cambios' : 'Solo lectura'}</span><div class="editor-tools"><button type="button" class="btn btn-secondary btn-sm" id="editor-copy">Copiar texto</button><button type="button" class="btn btn-secondary btn-sm" id="editor-download">Descargar PDF</button>${interactive && ready ? '<button type="button" class="btn btn-secondary btn-sm" id="editor-reset">Restablecer</button>' : ''}</div></div>
<label class="sr-only" for="draft-editor">Texto del documento generado</label><textarea class="editor" id="draft-editor" lang="es-CO" spellcheck="true"${interactive && ready ? '' : ' readonly'}>
${escape(outwardDraft(draft))}</textarea>${draftNotes(draft)}</section>`;

  const hidden = (name, value) => `<input type="hidden" name="${name}" value="${escape(value)}">`;
  const back = `<a class="btn btn-secondary" href="${path}">Volver al expediente</a>`;
  const next = !interactive
    ? `<section class="panel decision"><h2 class="section-title">Siguientes pasos</h2><p class="notice info">${c.status === 'registrada' ? 'La decisión de esta versión ya quedó registrada. Si el flujo genera otra versión, aparecerá en Expedientes.' : 'No se pueden registrar decisiones en esta etapa o versión.'}</p><div class="result-actions">${back}</div></section>`
    : !ready
      ? `<section class="panel decision"><h2 class="section-title">Siguientes pasos</h2><p class="section-lead">${escape(plan.explain)}</p><div class="result-actions">${back}<a class="btn btn-primary btn-inline" href="${path}?preparar=${plan.preparar}">${escape(plan.cta)}</a></div></section>`
      : `<form class="panel decision" id="approve" action="${path}/decision" method="post" enctype="multipart/form-data" data-stage="${escape(c.stage)}" data-draft-ready="${c.hasDraft === true}" data-reference="${escape(c.reference || '')}" data-version="${Number(c.version)}">
<h2 class="section-title">Siguientes pasos</h2><p class="section-lead">Al aprobar, ${signature ? 'el documento queda listo para notificar' : 'el expediente pasa a revisión y firma'} con su versión editada si la cambió. Registrar la decisión no notifica por sí sola al peticionario; para corregir los datos de notificación, use el expediente.</p>
${hidden('decision', 'aprobar')}${hidden('expediente', c.reference || '')}${hidden('version', Number(c.version))}${hidden('solicitante', applicantName)}${hidden('documento_identidad', c.identity || '')}${hidden('correo', c.email || '')}${hidden('direccion_notificacion', c.address || '')}${hidden('entidad_destinataria', entity)}${c.author ? hidden('abogado_proyecta', c.author) : ''}
<div class="fields">${c.author ? '' : field({ id: 'author', label: 'Abogado que proyecta', name: 'abogado_proyecta', value: '', required: true })}${field({ id: 'signer', label: 'Abogado que revisa y firma', name: 'abogado_revisa_firma', value: c.signer, required: true })}</div>
${c.hasCorrected===true ? `<p><a class="link" href="${path}/documentos/corregido?vista=1" target="_blank" rel="noopener noreferrer">Revisar PDF remitido</a></p><label class="confirm"><input type="checkbox" name="pdf_revisado_sin_notas" value="true"><span>Si se usa un PDF adjunto o remitido, revisé que no tenga notas internas.</span></label>`:''}
<label class="confirm"><input type="checkbox" name="confirmacion_revision" value="true" required><span>Revisé el documento y la decisión es mía.</span></label>
<noscript><p class="notice">Active JavaScript para registrar la decisión.</p></noscript>
<div class="result-actions">${back}<button class="btn btn-primary btn-inline" type="submit">${signature ? 'Aprobar' : 'Aprobar y remitir a firma'}</button></div>
<p class="status" id="decision-status" role="status" tabindex="-1" hidden></p></form>`;

  return portalShell({ title: incomplete ? 'Petición incompleta' : 'Petición mal formulada', nonce, active: incomplete ? 'incompletas' : 'malformuladas', supervision, script: client,
    body: hero + `<div class="result-grid">${missing}${docPanel}</div>` + next });
}

module.exports = { renderReview, renderQueue, renderTray, renderResult };

return module.exports; })();
const { docx, esc } = (()=>{ const module={exports:{}};
'use strict';
const esc = s => String(s ?? '').replace(/[<>&'"]/g, c => ({'<':'&lt;','>':'&gt;','&':'&amp;',"'":'&apos;','"':'&quot;'}[c]));
const clean=s=>String(s??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'');
function crc32(buf) {
 let n=0xffffffff; for(const b of buf){n^=b;for(let k=0;k<8;k++)n=(n>>>1)^((n&1)?0xedb88320:0);}
 return (n^0xffffffff)>>>0;
}
function zip(files) {
 let chunks=[], dir=[], off=0;
 for(const [key,data] of Object.entries(files)){
  let name=Buffer.from(key),body=Buffer.from(data),crc=crc32(body);
  let h=Buffer.alloc(30);h.writeUInt32LE(0x04034b50);h.writeUInt16LE(20,4);h.writeUInt32LE(crc,14);h.writeUInt32LE(body.length,18);h.writeUInt32LE(body.length,22);h.writeUInt16LE(name.length,26);
  let c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt32LE(crc,16);c.writeUInt32LE(body.length,20);c.writeUInt32LE(body.length,24);c.writeUInt16LE(name.length,28);c.writeUInt32LE(off,42);
  chunks.push(h,name,body);dir.push(c,name);off+=h.length+name.length+body.length;
 }
 let end=Buffer.alloc(22),central=Buffer.concat(dir),count=Object.keys(files).length;end.writeUInt32LE(0x06054b50);end.writeUInt16LE(count,8);end.writeUInt16LE(count,10);end.writeUInt32LE(central.length,12);end.writeUInt32LE(off,16);
 return Buffer.concat([...chunks,central,end]);
}
function docx(text, { official = false } = {}) {
 const NS='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
 const header='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 const run=(str,bold=false)=>'<w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Arial" w:cs="Arial"/><w:sz w:val="22"/>'+(bold?'<w:b/>':'')+'</w:rPr><w:t xml:space="preserve">'+esc(str)+'</w:t></w:r>';
 const lists=[];let active=null;
 const body=clean(text).split(/\r?\n/).map(line=>{
   const ordinal=official&&/^\s*([1-9]\d{0,2})[.)][ \t]+(.+)$/.exec(line);
   if(ordinal){
    const n=Number(ordinal[1]);
    if(!active||active.last+1!==n){active={id:lists.length+1,start:n,last:n};lists.push(active);}else active.last=n;
    return '<w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="'+active.id+'"/></w:numPr></w:pPr>'+run(ordinal[2])+'</w:p>';
   }
   if(line.trim())active=null;
   const subject=official&&/^(\s*ASUNTO\s*:)(.*)$/i.exec(line);
   return '<w:p>'+(subject?run(subject[1],true)+run(subject[2]):run(line))+'</w:p>';
 }).join('');
 const xml=header+'<w:document xmlns:w="'+NS+'"><w:body>'+body+'<w:sectPr/></w:body></w:document>';
 const files={
  '[Content_Types].xml':header+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'+(lists.length?'<Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>':'')+'</Types>',
  '_rels/.rels':header+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
  'word/document.xml':xml
 };
 if(lists.length){
  files['word/_rels/document.xml.rels']=header+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdList" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/></Relationships>';
  files['word/numbering.xml']=header+'<w:numbering xmlns:w="'+NS+'"><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="singleLevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/><w:lvlText w:val="%1."/><w:lvlJc w:val="left"/><w:pPr><w:tabs><w:tab w:val="num" w:pos="360"/></w:tabs><w:ind w:left="360" w:hanging="360"/></w:pPr><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/></w:rPr></w:lvl></w:abstractNum>'+lists.map(({id,start})=>'<w:num w:numId="'+id+'"><w:abstractNumId w:val="0"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="'+start+'"/></w:lvlOverride></w:num>').join('')+'</w:numbering>';
 }
 return zip(files);
}
module.exports={docx,esc};

return module.exports; })();

const PORTAL='/abogado/expedientes', COOKIE='__Host-preludio_auth';
const MAX_PDF=4_000_000, MAX_BODY=4_200_000;
const UUID=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i, KEY=/^[a-f0-9]{64}$/;
const SIZE={decision:30,abogado_proyecta:180,abogado_revisa_firma:180,solicitante:180,documento_identidad:90,
 correo:254,direccion_notificacion:350,entidad_destinataria:250,comentarios_nueva_version:4000,confirmacion_revision:10,nuevo_vencimiento:10};
const safeResume=(raw,stage)=>{
 try{
  const u=new URL(raw);
  return u.origin==='https://demopreludio.app.n8n.cloud'&&!u.username&&!u.password&&!u.hash&&
   /^\/webhook-waiting\/[0-9]+\/(proyeccion|firma)$/.test(u.pathname)&&u.pathname.endsWith('/'+stage)&&
   /^[?A-Za-z0-9_=&%.-]*$/.test(u.search)&&
   (process.env.VERCEL_ENV!=='production'||(u.searchParams.getAll('preludio_portal').length===1&&u.searchParams.get('preludio_portal')==='production'))?u.href:null;
 }catch{return null;}
};
function one(form,name){
 const x=form.getAll(name);
 if(x.length>1||typeof (x[0]??'')!=='string')throw Error('invalid');
 return (x[0]??'').trim();
}
async function limitedForm(req) {
 const type=req.headers['content-type']||'';
 if(!/^multipart\/form-data;\s*boundary=/i.test(type))throw Error('invalid');
 if(Number(req.headers['content-length'])>MAX_BODY)throw Error('too_large');
 const chunks=[];let size=0;
 for await(const c of req){const b=Buffer.from(c);size+=b.length;if(size>MAX_BODY)throw Error('too_large');chunks.push(b);}
 if(!size)throw Error('invalid');
 return new Response(Buffer.concat(chunks),{headers:{'content-type':type}}).formData().catch(()=>{throw Error('invalid');});
}
async function parseDecision(req){
 const fd=await limitedForm(req), form={};
 for(const [name,max] of Object.entries(SIZE)){const v=one(fd,name);if(v.length>max)throw Error('invalid');if(v)form[name]=v;}
 const v=one(fd,'version');if(!/^[1-9][0-9]{0,4}$/.test(v)||+v>10_000)throw Error('invalid');
 if(!['aprobar','nueva_version','prorroga'].includes(form.decision)||form.confirmacion_revision!=='true'||!form.abogado_proyecta)throw Error('invalid');
 if(form.correo&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.correo))throw Error('invalid');
 if(form.decision==='prorroga'){
  const date=form.nuevo_vencimiento;let parsed=new Date(date+'T12:00:00Z');
  if(!/^\d{4}-\d\d-\d\d$/.test(date??'')||Number.isNaN(+parsed)||parsed.toISOString().slice(0,10)!==date)throw Error('invalid_date');
 } else delete form.nuevo_vencimiento;
 if(form.decision==='nueva_version'&&!form.comentarios_nueva_version)throw Error('invalid');
 const files=fd.getAll('documento_corregido');if(files.length>1)throw Error('invalid_pdf');
 let file=files[0],pdf_b64=null;
 const editorText=one(fd,'texto_editado'), editedBody=outwardDraft(editorText).trim();
 if(fd.has('texto_editado')&&(form.decision!=='aprobar'||!editedBody||editorText.length>60000||(file&&(typeof file==='string'||file.size))))throw Error('invalid_text');
 if(file&&(typeof file==='string'||file.size)){
  if(form.decision!=='aprobar'||typeof file==='string'||file.size>MAX_PDF||!file.name.toLowerCase().endsWith('.pdf')||
      (file.type&&file.type!=='application/pdf'&&file.type!=='application/octet-stream'))throw Error('invalid_pdf');
  const bytes=Buffer.from(await file.arrayBuffer());
  if(bytes.subarray(0,5).toString()!=='%PDF-'||!bytes.subarray(-2048).includes(Buffer.from('%%EOF')))throw Error('invalid_pdf');
  pdf_b64=bytes.toString('base64');
 }
 return {expected_version:Number(v),form,pdf_b64,editedBody,checkedPdf:one(fd,'pdf_revisado_sin_notas')==='true'};
}
function config(){
 const {SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,PRELUDIO_REVIEW_DELIVERY_KEY,PRELUDIO_N8N_REVIEW_KEY}=process.env;
 if(process.env.PRELUDIO_REVIEW_ENABLED!=='true'||(process.env.VERCEL_ENV==='production'&&process.env.PRELUDIO_PRODUCTION_AUTHORIZED!=='true')||
   !/^https:\/\/nojvfpxojqoxdwksdqiq\.supabase\.co\/?$/.test(SUPABASE_URL||'')||
   !/^sb_publishable_[A-Za-z0-9_-]+$/.test(SUPABASE_PUBLISHABLE_KEY||''))return null;
 return {root:SUPABASE_URL.replace(/\/$/,''),publicKey:SUPABASE_PUBLISHABLE_KEY,deliveryKey:PRELUDIO_REVIEW_DELIVERY_KEY,n8nKey:PRELUDIO_N8N_REVIEW_KEY};
}
async function api(c,path,{token,body}={}){
 const headers={apikey:c.publicKey,Accept:'application/json'};
 if(token)headers.Authorization='Bearer '+token;
 if(body)headers['Content-Type']='application/json';
 const r=await fetch(c.root+path,{headers,method:body?'POST':'GET',body:body&&JSON.stringify(body),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(6500)});
 if(!r.ok)return {error:[401,403].includes(r.status)?'forbidden':'unavailable'};
 return r.json().catch(()=>({error:'unavailable'}));
}
const rpc=(c,name,body,token)=>api(c,'/rest/v1/rpc/'+name,{body,token});
const tokenFrom=h=>String(h.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(COOKIE+'='))?.slice(COOKIE.length+1)||'';
function sameOrigin(req){
 const h=req.headers;const allowed=[process.env.VERCEL_URL,process.env.VERCEL_BRANCH_URL,
  ...(process.env.VERCEL_ENV==='production'?['preludio-legal-formulario.vercel.app']:[])].filter(Boolean);
 return allowed.includes(h.host)&&h.origin==='https://'+h.host&&(!h['sec-fetch-site']||h['sec-fetch-site']==='same-origin');
}
async function deliver(c,id,stage) {
 // If Preview transport is not configured, leave a durable pending job. Never send email here.
 if(!KEY.test(c.deliveryKey||'')||!KEY.test(c.n8nKey||''))return 'pendiente';
 const info=await rpc(c,'preludio_review_deliver',{k:c.deliveryKey,job_id:id,operation:'claim'}).catch(()=>null);
 if(!info||info.error)return 'pendiente';
 const url=safeResume(info.url,stage),payload=info.payload;
 let sent=false;
 if(url&&payload?.operation_id===id&&payload.stage===stage){
  try {
   const response=await fetch(url,{method:'POST',headers:{'content-type':'application/json','x-preludio-review-key':c.n8nKey},
    body:JSON.stringify(payload),redirect:'error',signal:AbortSignal.timeout(7500)});
   // Require transport acknowledgement from the receiving branch. A generic success is not proof.
   if(response.ok){let meter=await response.json().catch(()=>null);sent=meter?.accepted===true && meter.operation_id===id;}
  } catch {}
 }
 const state=await rpc(c,'preludio_review_deliver',{k:c.deliveryKey,job_id:id,operation:sent?'delivered':'uncertain'}).catch(()=>null);
 return sent&&state?.recorded===true?'entregada':'verificar';
}
function supervisionData(x){
 const adapt=(r)=>{
  const history=Array.isArray(r.history)?r.history:[];
  const approved=(stage)=>[...history].reverse().find(h=>h?.stage===stage&&h.decision==='aprobar'&&h.decisionDelivery==='entregada'&&Number(h.version)===Number(r.latestVersion))?.actor||null;
  return {...r,categoria:r.category,estado:r.state,
   assigned:{proyecta:r.proyecta||null,firma:r.firma||null},
   proyecta:approved('proyeccion'),firma:approved('firma'),projectedBy:approved('proyeccion'),signedBy:approved('firma')};
 };
 const detail=x.expediente;
 return {allowed:true,total:Number(x.total)||0,limit:Number(x.limit)||20,offset:Number(x.offset)||0,
  results:(Array.isArray(x.items)?x.items:[]).map(adapt),detail:detail?adapt(detail):null};
}
module.exports=async function handler(req,res){
 const nonce=randomBytes(18).toString('base64');
 res.setHeader('Cache-Control','private, no-store, max-age=0');
 res.setHeader('Referrer-Policy','no-referrer');
 res.setHeader('X-Robots-Tag','noindex, nofollow, noarchive');
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Content-Security-Policy',`default-src 'none'; style-src 'self'; script-src 'nonce-${nonce}'; img-src 'self'; font-src 'self'; connect-src 'self' https://nojvfpxojqoxdwksdqiq.supabase.co; frame-src blob:; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`);
 const send=(status,body,type='text/html; charset=utf-8')=>{res.statusCode=status;res.setHeader('Content-Type',type);res.end(req.method==='HEAD'?undefined:body);};
 const json=(status,body)=>send(status,JSON.stringify(body),'application/json; charset=utf-8');
 const page=(status,title,copy,session=true)=>send(status,portalShell({title,nonce,session,body:`<h1 class="page-title">${esc(title)}</h1><p class="lead">${esc(copy)}</p><p class="page-actions"><a class="btn btn-secondary btn-inline" href="${session?PORTAL:'/abogado'}">${session?'Volver a expedientes':'Ir al acceso de abogados'}</a></p>`}));
 const supervises=(c,token)=>process.env.PRELUDIO_REGISTRY_ENABLED==='true'&&
   rpc(c,'preludio_supervision_habilitada',{},token).then(result=>result===true||result?.allowed===true).catch(()=>false);
 const failAuth=()=>{if(req.method==='POST')return json(401,{error:'Tu sesión venció. Vuelve a iniciar sesión.'});res.statusCode=303;res.setHeader('Location','/abogado');res.end();};
 try {
  const c=config();if(!c)return page(404,'Revisión no disponible','Esta función está habilitada solo en el entorno de prueba autorizado.',false);
  const token=tokenFrom(req.headers);
  if(!token||token.length>3500||!/^[-\w]+\.[-\w]+\.[-\w]+$/.test(token))return failAuth();
  const u=await api(c,'/auth/v1/user',{token});
  if(u?.error==='forbidden')return failAuth();
  if(!UUID.test(u?.id||''))return page(503,'Acceso no disponible','No fue posible verificar la sesión.',false);
  const params=new URL(req.url,'https://portal.invalid').searchParams;
  const route=params.get('r')||'queue',id=params.get('id'),doc=params.get('doc');
  if(route==='supervision'){
   if(!['GET','HEAD'].includes(req.method))return page(405,'Método no permitido','La supervisión es de solo lectura.');
   if(process.env.PRELUDIO_REGISTRY_ENABLED!=='true')return page(404,'Supervisión no disponible','Esta vista no está habilitada aquí.');
   const q=(params.get('q')||'').trim(), estado=(params.get('estado')||'').trim(), radicado=(params.get('radicado')||'').trim();
   const p=params.get('page')||'1', states=new Set(['en_proceso','registrado','en_proyeccion','en_firma','decision_en_validacion','version_sustituida','prorroga_registrada','aviso_prorroga_validado','cierre_validado']);
   if(!/^[A-Za-z0-9-]{0,80}$/.test(q)||(estado&&!states.has(estado))||(radicado&&!/^[A-Z0-9-]{1,80}$/.test(radicado))||!/^[1-9][0-9]{0,3}$/.test(p)||Number(p)>500)
    return page(400,'Búsqueda no válida','Usa un radicado y un estado de la lista.');
   const data=await rpc(c,'preludio_supervision',{p_radicado:radicado||null,p_query:radicado?null:q||null,p_estado:radicado?null:estado||null,p_limit:20,p_offset:radicado?0:(Number(p)-1)*20},token).catch(()=>({error:'unavailable'}));
   if(data?.error==='forbidden')return page(403,'Supervisión no habilitada','Tu cuenta conserva el acceso a sus expedientes de revisión.');
   if(data?.error==='not_found')return page(404,'Expediente no disponible','No existe o tu cuenta no tiene acceso de supervisión a este expediente.');
   if(data?.error==='invalid')return page(400,'Búsqueda no válida','Verifica el radicado y los filtros.');
   if(data?.allowed!==true)return page(503,'Supervisión no disponible','No pudimos consultar Supabase. Intenta de nuevo desde Expedientes.');
   return send(200,renderSupervision({data:supervisionData(data),query:{q,estado,page:Number(p),radicado},nonce}));
  }
  const trays=['incompletas','malformuladas'];
  // shortcut: una lectura del análisis por expediente (máx. 100); pasar la clasificación a un RPC de Supabase si las bandejas crecen.
  const withAnalysis=rows=>Promise.all(rows.map(k=>rpc(c,'preludio_review_read',{case_id:k.id,document_kind:'analisis'},token)
    .then(r=>({...k,analysis:parseAnalysis(r?.body)}),()=>({...k,analysis:null}))));
  if((route!=='queue'&&!trays.includes(route)&&!UUID.test(id||''))||!['queue','case','resultado','doc','decision',...trays].includes(route))
    return page(404,'No disponible','El expediente no está asignado a esta cuenta o no existe.');
  if(route==='decision'){
   if(req.method!=='POST')return json(405,{error:'Método no permitido.'});
   if(process.env.VERCEL_ENV==='production' && (!KEY.test(c.deliveryKey||'')||!KEY.test(c.n8nKey||'')))return json(503,{error:'No se registró la decisión: falta configurar la entrega a n8n.'});
   if(!sameOrigin(req))return json(403,{error:'Vuelve a abrir el formulario de revisión.'});
   if(process.env.VERCEL_ENV==='production'){
    const target=await rpc(c,'preludio_review_target_environment',{p_case:id},token);
    if(target?.environment==='preview')return json(409,{error:'Esta revisión comenzó antes del cambio. Registra la decisión en el portal anterior; aquí no se guardó ningún cambio.'});
    if(target?.environment!=='production')return json(target?.error==='not_found'?404:503,{error:'No se pudo verificar el destino de esta revisión. No se registró ningún cambio.'});
   }
   const parsed=await parseDecision(req).catch(e=>({invalid:e.message}));
   if(parsed.invalid){
    const big=parsed.invalid==='too_large';return json(big?413:422,{error:big?'El archivo supera el límite de 4 MB.':'Verifica la decisión, los campos obligatorios y el PDF (máximo 4 MB).'});
   }
   const info=await rpc(c,'preludio_review_read',{case_id:id},token);
   if(!info||info.error)return json(info?.error==='unavailable'?503:404,{error:'No pudimos verificar este expediente.'});
   const { expected_version, form, editedBody }=parsed;
   if(Number(info.version)!==expected_version)return json(409,{error:'Esta versión cambió. Actualiza la página y revisa el documento vigente.'});
   let pdf_b64=parsed.pdf_b64;
   if(form.decision==='aprobar'&&(pdf_b64||(info.hasCorrected===true&&!editedBody))&&!parsed.checkedPdf)
    return json(422,{error:'Abre el PDF adjunto o remitido y confirma que no contiene notas internas antes de aprobar.'});
   if(form.decision==='aprobar'&&!pdf_b64&&!(info.hasCorrected===true&&!editedBody)){
    let output=editedBody;
    if(!output&&info.hasDraft===true){
     const draft=await rpc(c,'preludio_review_read',{case_id:id,document_kind:'borrador'},token);
     if(typeof draft?.body!=='string'||Number(draft.version)!==expected_version)
      return json(503,{error:'No se pudo verificar el texto de esta versión. La decisión no se guardó.'});
     const { body, notes }=splitDraft(draft.body);
     if(notes){
      output=body.trim();
      if(!output)return json(422,{error:'El documento solo contiene notas internas. Agregue texto para el destinatario antes de aprobar.'});
     }
    }
    if(output){
     const ref=String(info.reference||'').replace(/[^A-Za-z0-9-]/g,'');
     const bytes=Buffer.from(textPdf(output,'Radicado '+ref+' · versión '+expected_version));
     if(bytes.length>MAX_PDF)return json(413,{error:'El documento supera el límite de 4 MB.'});
     pdf_b64=bytes.toString('base64');
    }
   }
   const record=await rpc(c,'preludio_review_submit',{case_id:id,expected_version,form,pdf_b64},token);
   if(!UUID.test(record?.job_id||'')||record.registered!==true){
    const stale=record?.error==='stale';const unavailable=record?.error==='unavailable';return json(stale?409:unavailable?503:422,{error:stale?
     'Esta versión cambió o ya recibió una decisión. Actualiza la página.':unavailable?'No pudimos registrar la decisión. Consulta el expediente antes de reintentar.':
     'Revisa el adjunto, los datos obligatorios y la fecha de prórroga, si aplica.'});
   }
   const status=await deliver(c,record.job_id,info.stage).catch(()=> 'verificar');
   return json(202,{registered:true,delivered:status==='entregada',status,message:status==='entregada'?
     'Decisión recibida por n8n. Esto no confirma un envío al solicitante.':
     status==='verificar'?'Decisión registrada. Falta confirmar la recepción en n8n. No vuelvas a enviarla.':
     'Decisión registrada. El envío a n8n está pendiente; no se notificó al solicitante.'});
  }
  if(!['GET','HEAD'].includes(req.method))return page(405,'Método no permitido','Abre el expediente desde el portal.');
  if(route==='doc'&&UUID.test(doc||'')){
   if(process.env.PRELUDIO_REGISTRY_ENABLED!=='true')return page(404,'Documento no disponible','Este archivo no está disponible.');
   const file=await rpc(c,'preludio_registry_read_review',{p_review:id,p_document:doc},token);
   if(!file||file.error||!/^[-a-f0-9]{36}\/[0-8]-[a-f0-9]{64}\.pdf$/.test(file.key||''))
    return page(404,'Documento no disponible','Este archivo no está asignado a la sesión.');
   // Storage applies the same user's row policy before issuing the link.
   const bucketPath='/object/sign/preludio-expedientes-demo/'+file.key;
   const result=await api(c,'/storage/v1'+bucketPath,{body:{expiresIn:60},token});
   let url;try{const raw=result.signedURL;
    if(typeof raw!=='string'||!raw.startsWith(bucketPath+'?token='))throw Error();
    url=new URL('/storage/v1'+raw,c.root);
    if(url.origin!==c.root||url.pathname!=='/storage/v1'+bucketPath||url.hash||!url.searchParams.get('token'))throw Error();
   }catch{return page(503,'Documento no disponible','No se pudo abrir el PDF. Intenta nuevamente.');}
   if(params.get('vista')!=='1')url.searchParams.set('download',String(file.name||'Documento.pdf').replace(/[^\p{L}\p{N} .,()_-]/gu,'_'));
   res.statusCode=303;res.setHeader('Location',url.href);return res.end();
  }
  if(trays.includes(route)){
   const [list,canSupervise]=await Promise.all([rpc(c,'preludio_review_read',{},token),supervises(c,token)]);
   if(!Array.isArray(list))return page(list?.error==='forbidden'?403:503,'Bandeja no disponible','No pudimos leer sus expedientes. Intente de nuevo en unos minutos.');
   // La lista llega de la más reciente a la más antigua: se clasifica la última versión de cada radicado.
   const latest=[],seen=new Set();
   for(const k of list)if(UUID.test(k?.id||'')&&!seen.has(k.reference)){seen.add(k.reference);latest.push(k);}
   return send(200,renderTray({kind:route,items:await withAnalysis(latest),nonce,supervision:await canSupervise}));
  }
  const data=await rpc(c,'preludio_review_read',route==='queue'?{}:{case_id:id,...(route==='doc'?{document_kind:doc}:{})},token);
  if(data?.error)return page(data.error==='unavailable'?503:404,'Expediente no disponible','No pudimos abrirlo para esta cuenta.');
  if(route==='queue'){
   const [cases,canSupervise]=await Promise.all([withAnalysis(Array.isArray(data)?data.filter(k=>UUID.test(k?.id||'')):[]),supervises(c,token)]);
   return send(200,renderQueue({cases,estado:params.get('estado')||'',nonce,supervision:canSupervise}));
  }
  if(route==='resultado'){
   const read=kind=>rpc(c,'preludio_review_read',{case_id:id,document_kind:kind},token).catch(()=>null);
   const [draft,analysis,canSupervise]=await Promise.all([data.hasDraft===true?read('borrador'):null,read('analisis'),supervises(c,token)]);
   const parsed=parseAnalysis(analysis?.body),found=defectsOf(parsed?.data);
   // Sin requisitos faltantes ni defectos no hay resultado que mostrar: se abre la revisión normal.
   if(!found||!(found.faltan.length||found.defectos.length)){res.statusCode=303;res.setHeader('Location',PORTAL+'/'+id);return res.end();}
   return send(200,renderResult({caseData:data,draft:typeof draft?.body==='string'?draft.body:'',analysis:parsed,nonce,supervision:canSupervise}));
  }
  if(route==='case'){
   const read=kind=>rpc(c,'preludio_review_read',{case_id:id,document_kind:kind},token).catch(()=>null);
   const [registry,draft,analysis,canSupervise]=await Promise.all([
    process.env.PRELUDIO_REGISTRY_ENABLED==='true'?rpc(c,'preludio_registry_read_review',{p_review:id},token).catch(()=>({error:'unavailable'})):null,
    data.hasDraft===true?read('borrador'):null, data.hasAnalysis===true?read('analisis'):null, supervises(c,token)]);
   return send(200,renderReview({caseData:data,registry,draft:typeof draft?.body==='string'?draft.body:'',analysis:parseAnalysis(analysis?.body),
    preparar:params.get('preparar'),nonce,supervision:canSupervise}));
  }
  if(doc==='corregido'&&typeof data.pdf_b64==='string'){
   if(!data.pdf_b64.startsWith('JVBERi0')||data.pdf_b64.length>5_333_336)return page(404,'Documento no disponible','No hay PDF para esta versión.');
   const bytes=Buffer.from(data.pdf_b64,'base64');
   const file='Version_corregida_'+String(data.reference).replace(/[^A-Za-z0-9-]/g,'')+'_v'+Number(data.version)+'.pdf';
   res.setHeader('Content-Disposition',(params.get('vista')==='1'?'inline':'attachment')+'; filename="'+file+'"');
   return send(200,bytes,'application/pdf');
  }
  if(!['borrador','analisis'].includes(doc)||typeof data?.body!=='string'||!data.body.trim())
    return page(404,'Documento no disponible','No hay documento de este tipo para esta versión.');
  const filename=(doc==='borrador'?'Borrador_':'Analisis_interno_')+String(data.reference).replace(/[^A-Za-z0-9-]/g,'')+'_v'+Number(data.version)+'.docx';
  const docTitle=doc==='borrador'?'Borrador preliminar':'Análisis interno de la IA';
  if(params.get('vista')==='1')return send(200,portalShell({title:docTitle,nonce,active:'queue',body:`<a class="crumb" href="${PORTAL}/${id}"><span aria-hidden="true">←</span> Volver a la revisión</a><h1 class="page-title">${docTitle}</h1><p class="lead">Radicado ${esc(data.reference)} · versión ${Number(data.version)}</p><article class="panel doc-view"><pre class="doc-text">${esc(data.body)}</pre></article>`}));
  res.setHeader('Content-Disposition','attachment; filename="'+filename+'"');
  const exported=doc==='borrador'?outwardDraft(data.body):data.body;
  if(!exported.trim())return page(404,'Documento no disponible','Esta versión no contiene texto para descargar.');
  return send(200,docx(exported,{official:doc==='borrador'}),'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
 } catch {
  return req.method==='POST'?json(503,{error:'No pudimos verificar el resultado. Consulta el expediente antes de reintentar.'}):
    page(503,'Revisión temporalmente no disponible','Intenta volver a la bandeja.');
 }
};
Object.assign(module.exports,{splitDraft,textPdf,parseAnalysis,defectsOf,planFor,instructionFor});
