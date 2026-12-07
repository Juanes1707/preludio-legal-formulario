'use strict';
const { randomBytes, randomUUID, createHash, createHmac } = require('node:crypto');
const { isIP } = require('node:net');

const BUCKET = 'preludio-public-intake';
const LIMIT = 10_000_000, TOTAL = 15_000_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const PROOF = /^[A-Za-z0-9_-]{43}$/;
const NAME = /^[^/\\\x00-\x1f\x7f]{1,180}\.pdf$/iu;
const PROJECT = /^https:\/\/[a-z0-9]{20}\.supabase\.co$/;
const BOT = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const N8N = /^https:\/\/[a-z0-9-]+\.app\.n8n\.cloud\/webhook(?:-test)?\/preludio-legal-vercel(?:-qa)?$/;
const HASH = /^[0-9a-f]{64}$/;
const PROD = 'preludio-legal-formulario.vercel.app';
const PROD_HOOK = 'https://demopreludio.app.n8n.cloud/webhook/preludio-legal-vercel';
const PROD_DB = 'https://nojvfpxojqoxdwksdqiq.supabase.co';

class Problem extends Error {
  constructor(status, code) { super(code); this.status = status; this.code = code; }
}
const fail = (status, code) => { throw new Problem(status, code); };
const sha = value => createHash('sha256').update(value).digest('hex');
function config(env) {
  const host = env.PRELUDIO_PUBLIC_INTAKE_HOST;
  const db = env.PRELUDIO_PUBLIC_INTAKE_SUPABASE_URL;
  const hook = env.PRELUDIO_PUBLIC_INTAKE_N8N_URL;
  if (env.PRELUDIO_PUBLIC_INTAKE_ENABLED !== 'true' ||
      !/^[a-z0-9-]+\.vercel\.app$/.test(host || '') || !PROJECT.test(db || '') || !N8N.test(hook || '') ||
      !env.PRELUDIO_PUBLIC_INTAKE_SUPABASE_SERVER_KEY ||
      !/^[\x21-\x7E]{16,160}$/.test(env.PRELUDIO_PUBLIC_INTAKE_N8N_KEY || '') ||
      !HASH.test(env.PRELUDIO_PUBLIC_INTAKE_IP_KEY || '') ||
      !/^[A-Za-z0-9_-]{10,80}$/.test(env.PRELUDIO_PUBLIC_INTAKE_TURNSTILE_SITE_KEY || '') ||
      !env.PRELUDIO_PUBLIC_INTAKE_TURNSTILE_SECRET) return null;
  // Preview may not talk to the published workflow or production bucket.
  if (env.VERCEL_ENV === 'production') {
    if (env.PRELUDIO_PUBLIC_INTAKE_PRODUCTION_AUTHORIZED !== 'true' || host !== PROD || hook !== PROD_HOOK || db !== PROD_DB) return null;
  } else if (env.VERCEL_ENV !== 'preview' || host === PROD || db === PROD_DB || !hook.endsWith('/preludio-legal-vercel-qa')) return null;
  return { host, db, hook, key: env.PRELUDIO_PUBLIC_INTAKE_N8N_KEY, ipKey: env.PRELUDIO_PUBLIC_INTAKE_IP_KEY,
    service: env.PRELUDIO_PUBLIC_INTAKE_SUPABASE_SERVER_KEY, siteKey: env.PRELUDIO_PUBLIC_INTAKE_TURNSTILE_SITE_KEY,
    botKey: env.PRELUDIO_PUBLIC_INTAKE_TURNSTILE_SECRET };
}
function manifest(raw) {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > 9) fail(400, 'invalid_files');
  let size = 0;
  const files = raw.map(x => {
    if (!x || typeof x.name !== 'string' || x.name.length > 180 || !NAME.test(x.name) ||
      !Number.isSafeInteger(x.size) || x.size < 5 || x.size > LIMIT) fail(400, 'invalid_files');
    size += x.size;
    return { name: x.name, size: x.size };
  });
  if (size > TOTAL) fail(400, 'invalid_files');
  return files;
}
// Must match the currently published intake adapter. Unique explicit multipart
// names prevent version-dependent reconstruction for repeated fields.
function parts(files, buffers) {
  return files.map((file, i) => ({ ...file, bytes: buffers[i], key: !i ? 'pdf_peticion' :
    files.length === 2 ? 'anexos' : 'anexos' + (i - 1) }));
}
function requestId(entries) {
  const hash = createHash('sha256');
  for (const { key, bytes } of [...entries].sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0)) {
    hash.update(key+'\0'+bytes.length+'\0'); hash.update(bytes);
  }
  const h = hash.digest('hex');
  return h.slice(0,8)+'-'+h.slice(8,12)+'-4'+h.slice(13,16)+'-a'+h.slice(17,20)+'-'+h.slice(20,32);
}
async function bounded(stream, size, problem) {
  const chunks = []; let total = 0;
  for await (const input of stream) {
    const b = Buffer.isBuffer(input) ? input : Buffer.from(input);
    total += b.length;
    if (total > size) fail(...problem);
    chunks.push(b);
  }
  return Buffer.concat(chunks, total);
}
async function input(req) {
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) fail(415, 'json_required');
  let raw;
  if (req.body === undefined) raw = await bounded(req, 16_384, [413, 'payload_too_large']);
  else {
    raw = typeof req.body === 'string' || Buffer.isBuffer(req.body) ? req.body : JSON.stringify(req.body);
    if (Buffer.byteLength(raw) > 16_384) fail(413, 'payload_too_large');
  }
  try {
    const p = JSON.parse(String(raw));
    if (p && !Array.isArray(p) && typeof p === 'object') return p;
  } catch {}
  fail(400, 'invalid_request');
}
function provider(c, transport) {
  const remote = (url, init = {}, time = 8_000) => transport(url, { ...init, redirect: 'error', signal: AbortSignal.timeout(time) });
  const bodyJSON = { 'content-type': 'application/json' };
  const priv = { apikey: c.service, ...(c.service.startsWith('sb_secret_') ? {} : { authorization: 'Bearer '+c.service }) };
  const decode = async r => JSON.parse((await bounded(r.body, 32_768, [502,'unavailable'])).toString('utf8'));
  const object = id => c.db+'/storage/v1/object/'+BUCKET+'/'+id;
  return {
    async rpc(fn, body) {
      const r=await remote(c.db+'/rest/v1/rpc/preludio_intake_'+fn,{method:'POST',headers:{...priv,...bodyJSON},body:JSON.stringify(body)});
      if (!r.ok) fail(503,'unavailable');
      return r.status===204 ? null : await decode(r);
    },
    async challenge(token, address) {
      const r = await remote(BOT,{method:'POST',headers:bodyJSON,body:JSON.stringify({secret:c.botKey,response:token,remoteip:address})});
      if (!r.ok) fail(503,'unavailable');
      const out=await decode(r);
      return out.success === true && out.hostname === c.host && out.action === 'radicacion';
    },
    async sign(id) {
      const r = await remote(c.db+'/storage/v1/object/upload/sign/'+BUCKET+'/'+id,{method:'POST',headers:{...priv,...bodyJSON},body:'{}'});
      if (!r.ok) fail(503,'unavailable');
      const data=await decode(r);
      if (typeof data.url !== 'string' || !data.url.startsWith('/object/upload/sign/')) fail(503,'unavailable');
      const u = new URL(c.db+'/storage/v1'+data.url);
      if (u.origin!==c.db || u.pathname!=='/storage/v1/object/upload/sign/'+BUCKET+'/'+id ||
        u.searchParams.getAll('token').length!==1 || !u.searchParams.get('token')) fail(503,'unavailable');
      return u.href;
    },
    async object(id, bytes) {
      const r=await remote(object(id),{headers:priv}, 10_000);
      if (r.status===404 || r.status===400) fail(422,'missing_files');
      if (!r.ok) fail(503,'unavailable');
      const contentLength = r.headers.get('content-length');
      if (contentLength !== null && Number(contentLength) !== bytes) { await r.body?.cancel(); fail(422,'invalid_files'); }
      const b=await bounded(r.body,bytes,[422,'invalid_files']);
      if (b.length!==bytes || !b.subarray(0,5).equals(Buffer.from('%PDF-'))) fail(422,'invalid_files');
      return b;
    },
    async deliver(entries, notes) {
      const f = new FormData();
      for (const p of entries) f.append(p.key,new Blob([p.bytes],{type:'application/pdf'}),p.name);
      f.append('abogado','Asignación interna del despacho');
      f.append('observaciones',notes);
      const r = await remote(c.hook,{method:'POST',headers:{authorization:'Bearer '+c.key},body:f}, 18_000);
      if (r.status !== 202) { await r.body?.cancel(); return false; }
      const out=await decode(r);
      return out.received===true && out.mode==='demo';
    },
  };
}

function createHandler(env = process.env, transport = globalThis.fetch) {
  return async (req,res) => {
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Type','application/json; charset=utf-8');
    const send=(s,out)=>{res.statusCode=s;return res.end(JSON.stringify(out));};
    try {
      if (req.method!=='POST') fail(405,'method');
      const c=config(env); if (!c) fail(503,'disabled');
      if (req.headers.origin!=='https://'+c.host) fail(403,'origin');
      const p=await input(req), api=provider(c,transport);
      if (p.action==='config') return send(200,{siteKey:c.siteKey, storageOrigin:c.db});
      if (p.action==='begin') {
        const files=manifest(p.files);
        if (typeof p.notes!=='string'||p.notes.length>2000||typeof p.challenge!=='string'||
          !p.challenge||p.challenge.length>2048) fail(400,'invalid_request');
        const address = req.headers['x-vercel-forwarded-for'];
        if (typeof address!=='string'||!isIP(address)) fail(503,'unavailable');
        if (!(await api.challenge(p.challenge,address))) fail(403,'challenge');
        const id=randomUUID(), proof=randomBytes(32).toString('base64url');
        const allowed=await api.rpc('begin',{p_id:id,p_proof:sha(proof),p_ip:createHmac('sha256',c.ipKey).update(address).digest('hex'),
          p_files:files,p_notes:p.notes.trim()});
        if (allowed!==true) fail(429,'limit');
        const urls=await Promise.all(files.map((_,i)=>api.sign(id+'/'+i+'.pdf')));
        return send(201,{id,proof,urls});
      }
      if (!['status','finish'].includes(p.action) || typeof p.id!=='string' || !UUID.test(p.id) ||
           typeof p.proof!=='string' || !PROOF.test(p.proof)) fail(400,'invalid_request');
      const auth={p_id:p.id,p_proof:sha(p.proof)};
      const state=await api.rpc('read',{...auth,p_manifest:p.action==='finish'});
      if (!state) fail(404,'not_found');
      function statusPayload(value) {
        const code=/^DP-SB-[0-9-]{1,60}$/.test(value.radicado||'') ? value.radicado : null;
        if (value.state==='registered'&&!code) fail(503,'unavailable');
        return { state:value.state, ...(value.state==='registered'?{radicado:code}:{}) };
      }
      if (p.action==='status') return send(200,statusPayload(state));
      if (state.state!=='uploading') {
        const safe=await api.rpc('read',{...auth,p_manifest:false});
        if (!safe) fail(404,'not_found');
        return send(200,statusPayload(safe));
      }
      const files=manifest(state.files);
      const buffers=await Promise.all(files.map(({size},i)=>api.object(p.id+'/'+i+'.pdf',size)));
      const entries=parts(files,buffers);
      const claim=await api.rpc('claim',{...auth,p_request:requestId(entries)});
      if (claim==='expired') fail(410,'expired');
      if (claim==='duplicate') return send(200,{state:'duplicate'});
      if (claim==='already_claimed') return send(202,{state:'uncertain'});
      if (claim!=='claimed') fail(503,'unavailable');
      let delivered=false;
      try { delivered=await api.deliver(entries,state.notes); } catch { /* cannot know if n8n accepted */ }
      const next=delivered?'processing':'uncertain';
      await api.rpc('mark',{...auth,p_state:next});
      return send(202,{state:next});
    } catch(e) {
      return send(e instanceof Problem ? e.status : 503,{error:e instanceof Problem ? e.code : 'unavailable'});
    }
  };
}
module.exports=createHandler();
module.exports.createHandler=createHandler;
module.exports.requestId=requestId;
module.exports.parts=parts;
