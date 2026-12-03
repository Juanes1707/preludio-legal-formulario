const test=require('node:test'),assert=require('node:assert/strict');
const handler=require('./revision');
Object.assign(process.env,{VERCEL_ENV:'production',PRELUDIO_REVIEW_ENABLED:'true',PRELUDIO_PRODUCTION_AUTHORIZED:'true',SUPABASE_URL:'https://nojvfpxojqoxdwksdqiq.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_simulation',PRELUDIO_REVIEW_DELIVERY_KEY:'a'.repeat(64),PRELUDIO_N8N_REVIEW_KEY:'b'.repeat(64)});
const id='12345678-1234-4234-8234-123456789012',host='preludio-legal-formulario.vercel.app';
const mock=(target)=>{let paths=[];global.fetch=async(url)=>{paths.push(url);return {ok:true,json:async()=>url.endsWith('/user')?{id}:target};};return paths;};
async function call(){const req={url:'/api/revision?r=decision&id='+id,method:'POST',headers:{host,origin:'https://'+host,cookie:'__Host-preludio_auth=aaa.bbb.ccc','content-type':'text/plain'},async *[Symbol.asyncIterator](){yield Buffer.from('invalid');}};const res={setHeader(){},end(body){this.body=body}};await handler(req,res);return res;}
test('legacy decision refused before submit',async()=>{const p=mock({environment:'preview'});const r=await call();assert.equal(r.statusCode,409);assert.match(r.body,/portal anterior/);assert.equal(p.length,2);});
test('unauthorized case refused before submit',async()=>{const p=mock({error:'not_found'});assert.equal((await call()).statusCode,404);assert.equal(p.length,2);});
test('unknown target is fail closed before submit',async()=>{const p=mock({error:'unavailable'});assert.equal((await call()).statusCode,503);assert.equal(p.length,2);});
test('production case proceeds to regular validation',async()=>{mock({environment:'production'});assert.equal((await call()).statusCode,422);});
