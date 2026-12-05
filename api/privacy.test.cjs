const test=require('node:test');
const assert=require('node:assert/strict');
const {Readable}=require('node:stream');
const handler=require('./revision');
const id='44444444-4444-4444-8444-444444444444', token='aaa.bbb.ccc';
const origin='preludio.test';
const marker='CLAVE-NO-PUBLICAR-TEST';
const official='Respuesta oficial para Ana Ficticia.';
const sample=official+'\r\n\r\n---\r\n**NOTAS PARA EL ABOGADO (no enviar)**\r\n'+marker;
Object.assign(process.env,{VERCEL_ENV:'preview',VERCEL_URL:origin,PRELUDIO_REVIEW_ENABLED:'true',SUPABASE_URL:'https://nojvfpxojqoxdwksdqiq.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_simulation'});
async function run(r,{method='GET',body=sample,form={},corrected=false,readVersion=3,draftVersion=3,requestAuth=true}={}){
 let payload=null;
 global.fetch=async(url,opts)=>{
   const data=opts.body?JSON.parse(opts.body):{};
   if(url.endsWith('/preludio_review_submit')){
     payload=data;return Response.json({job_id:id,registered:true});
   }
   if(url.endsWith('/auth/v1/user'))return Response.json({id});
   if(url.endsWith('/preludio_review_read')){
     if(data.document_kind==='borrador')return Response.json({body,version:draftVersion,reference:'RAD-TEST'});
     if(data.document_kind==='analisis')return Response.json({body:sample,version:3,reference:'RAD-TEST'});
     return Response.json({id,reference:'RAD-TEST',version:readVersion,hasDraft:true,hasCorrected:corrected,stage:'firma',author:'Abogado Ficticio',status:'pendiente'});
   }
   throw Error('Unexpected connector call');
 };
 let req=Readable.from([]);
 req.url='/api/revision?r='+r+'&id='+id;req.method=method;req.headers={host:origin};
 if(requestAuth)req.headers.cookie='__Host-preludio_auth='+token;
 if(method==='POST'){
  const fd=new FormData();for(const [key,value] of Object.entries({decision:'aprobar',version:'3',abogado_proyecta:'Abogado Ficticio',confirmacion_revision:'true',...form}))fd.set(key,value);
  const encoded=new Response(fd);
  req=Readable.from([Buffer.from(await encoded.arrayBuffer())]);req.url='/api/revision?r='+r+'&id='+id;req.method=method;
  req.headers={host:origin,origin:'https://'+origin,'content-type':encoded.headers.get('content-type'),...(requestAuth?{cookie:'__Host-preludio_auth='+token}:{})};
 }
 const res={headers:{},setHeader(k,v){this.headers[k]=v;},end(b){this.body=b;}};
 await handler(req,res);
 return {res,payload};
}
test('Marcador oficial y variantes CRLF/Markdown; texto normal intacto',()=>{
 assert.equal(handler.splitDraft(sample).body,official);
 assert.equal(handler.splitDraft(official+'\n### notas para el abogado: no enviar\n'+marker).body,official);
 assert.equal(handler.splitDraft('Incluyo notas para el abogado como frase normal.').body,'Incluyo notas para el abogado como frase normal.');
});
test('Word de salida conserva el oficio y nunca incluye el marcador privado',async()=>{
 const {res}=await run('doc&doc=borrador');assert.equal(res.statusCode,200);
 const raw=res.body.toString();assert.match(raw,/Respuesta oficial/);assert.doesNotMatch(raw,/CLAVE-NO-PUBLICAR-TEST|NOTAS PARA EL ABOGADO/);
});
test('Análisis y notas siguen visibles solo por sesión; el editor parte del texto de salida',async()=>{
 let {res}=await run('case');assert.equal(res.statusCode,200);assert.match(res.body,/Notas internas para el abogado/);
 assert.doesNotMatch(/id="draft-editor"[^>]*>([\s\S]*?)<\/textarea>/.exec(res.body)[1],/CLAVE-NO-PUBLICAR-TEST/);
 ({res}=await run('doc&doc=analisis'));assert.match(res.body.toString(),/CLAVE-NO-PUBLICAR-TEST/);
 ({res}=await run('doc&doc=borrador',{requestAuth:false}));assert.equal(res.statusCode,303);
});
test('Aprobar sin cambios genera un PDF limpio antes de registrar decisión',async()=>{
 const {res,payload}=await run('decision',{method:'POST'});assert.equal(res.statusCode,202);
 const pdf=Buffer.from(payload.pdf_b64,'base64').toString('latin1');
 assert.match(pdf,/Respuesta oficial/);assert.doesNotMatch(pdf,/CLAVE-NO-PUBLICAR-TEST|NOTAS PARA EL ABOGADO/);
 assert.equal('editedBody' in payload,false);
});
test('Edición se vuelve a limpiar en servidor y prevalece sobre PDF previo',async()=>{
 const {res,payload}=await run('decision',{method:'POST',corrected:true,form:{texto_editado:sample.replace(official,'Versión revisada.')}});
 assert.equal(res.statusCode,202);const pdf=Buffer.from(payload.pdf_b64,'base64').toString('latin1');
 assert.match(pdf,/revisada/);assert.doesNotMatch(pdf,/CLAVE-NO-PUBLICAR-TEST/);
});
test('Solo notas o versión obsoleta no registran ni llaman a n8n',async()=>{
 let a=await run('decision',{method:'POST',form:{texto_editado:'---\nNOTAS PARA EL ABOGADO\n'+marker}});assert.equal(a.res.statusCode,422);assert.equal(a.payload,null);
 a=await run('decision',{method:'POST',readVersion:4});assert.equal(a.res.statusCode,409);assert.equal(a.payload,null);
 a=await run('decision',{method:'POST',draftVersion:4});assert.equal(a.res.statusCode,503);assert.equal(a.payload,null);
});
test('PDF remitido no se pierde ni se asume limpio: revisión explícita',async()=>{
 let a=await run('decision',{method:'POST',corrected:true});assert.equal(a.res.statusCode,422);assert.equal(a.payload,null);
 a=await run('decision',{method:'POST',corrected:true,form:{pdf_revisado_sin_notas:'true'}});assert.equal(a.res.statusCode,202);assert.equal(a.payload.pdf_b64,null);
});
test('Borrador sin notas conserva contrato anterior y no cambia la versión',async()=>{
 const a=await run('decision',{method:'POST',body:official});assert.equal(a.res.statusCode,202);assert.equal(a.payload.pdf_b64,null);
});
