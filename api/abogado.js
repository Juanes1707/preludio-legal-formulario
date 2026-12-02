const { createHash, createHmac, timingSafeEqual, randomBytes } = require('node:crypto');
const path = '/abogado';
const cookie = '__Host-preludio_legal';
const ttl = 3600;
const css = ':root{color-scheme:light;font:16px/1.5 "Segoe UI",Arial,sans-serif;background:#f4f0e8;color:#10253c}*{box-sizing:border-box}body{margin:0}.layout{display:grid;grid-template-columns:39% 1fr;max-width:1154px;width:calc(100% - 48px);min-height:620px;margin:40px auto;border:1px solid #ded5c5;border-radius:22px;overflow:hidden;background:#fffdfa;box-shadow:0 18px 60px #18263a14}.brand{display:grid;place-content:center;justify-items:center;gap:25px;padding:36px 20px;text-align:center;color:#fbfaf6;border-right:1px solid #a68751;background:radial-gradient(ellipse at 54% 35%,#1b3550,#0c1c2d 73%)}.seal{width:176px;aspect-ratio:1;border-radius:50%;background:url(/assets/referencia.png) 12.295% 44.80% / 678.832% auto no-repeat;box-shadow:0 0 0 5px #caaa6d27,0 12px 25px #0712208c}.brand strong{display:block;font:700 39px/1.2 Georgia,serif}.brand small{color:#e2c58c;letter-spacing:.07em;text-transform:uppercase}.content{padding:54px 9.5%;min-width:0}.eyebrow{color:#795720;font-weight:700;letter-spacing:.12em;text-transform:uppercase;margin:0 0 8px}h1{font:500 clamp(2rem,4.3vw,3.5rem)/1.08 Georgia,serif;letter-spacing:-.045em;margin:0}.intro{color:#526171;margin:14px 0 28px}.field{margin:0 0 16px}label{display:block;font-weight:650;margin-bottom:6px}input{font:inherit;display:block;width:100%;padding:11px 13px;border:1px solid #d8d4cb;border-radius:8px;background:#fff;color:#10253c;min-height:51px}.pw{position:relative}.pw input{padding-right:90px}button{font:inherit;cursor:pointer}.reveal{position:absolute;right:6px;top:5px;bottom:5px;padding:0 9px;border:0;border-radius:6px;background:#f8f3e8;color:#795720;font-size:.85rem;font-weight:650}.submit{width:100%;min-height:50px;margin-top:3px;padding:10px 16px;border:0;border-radius:8px;background:#10253c;color:white;font-weight:700}.submit:hover{background:#233f5c}.submit:disabled{opacity:.55;cursor:not-allowed}.alternate{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;border-top:1px solid #e5ddcf;padding-top:17px;margin-top:22px;color:#526171}.alternate details[open]{width:100%}.alternate summary{color:#795720;font-weight:650;cursor:pointer;text-decoration:underline;text-underline-offset:3px}.notice{color:#8c2d27}.private{border:1px solid #d8d4cb;padding:15px;border-radius:8px;color:#526171;background:#f8f4ec}:focus-visible{outline:2px solid #795720;outline-offset:3px}@media(max-width:660px){.layout{grid-template-columns:1fr;margin:14px auto;width:calc(100% - 28px);min-height:0}.brand{grid-auto-flow:column;align-items:center;gap:12px;padding:17px;border:0;border-bottom:1px solid #a68751;text-align:left}.seal{width:70px}.brand strong{font-size:25px}.brand small{font-size:10px}.content{padding:28px 22px 34px}}';
const script = "const field=document.getElementById('password'), toggle=document.getElementById('reveal'); if(field&&toggle){toggle.hidden=false;toggle.addEventListener('click',()=>{const show=field.type==='password';field.type=show?'text':'password';toggle.textContent=show?'Ocultar':'Mostrar';toggle.setAttribute('aria-pressed',String(show));});}";
const shell = (nonce, view) => '<!doctype html><html lang="es-CO"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Acceso de abogados | Preludio Legal</title><style nonce="'+nonce+'">'+css+'</style><script nonce="'+nonce+'" type="module">'+script+'</script><main class="layout"><header class="brand"><div class="seal" role="img" aria-label="Logotipo de Soluciones Jurídicas, Contables y Tributarias"></div><div><strong>Soluciones</strong><small>Jurídicas · Contables · Tributarias</small></div></header><section class="content" aria-labelledby="titulo"><p class="eyebrow">Preludio Legal</p>'+view+'</section></main></html>';
const login = (notice, disabled) => '<h1 id="titulo">Acceso de abogados</h1><p class="intro">Inicie sesión para revisar los borradores de respuesta a derechos de petición.</p><form action="/abogado" method="post"><div class="field"><label for="username">Usuario</label><input id="username" name="usuario" autocomplete="username" placeholder="Ingrese su usuario" maxlength="100" required></div><div class="field"><label for="password">Contraseña</label><div class="pw"><input id="password" name="contrasena" type="password" autocomplete="current-password" placeholder="Ingrese su contraseña" maxlength="256" required><button type="button" class="reveal" id="reveal" aria-controls="password" aria-pressed="false" hidden>Mostrar</button></div></div><button class="submit" type="submit"'+(disabled?' disabled':'')+'>Iniciar sesión</button>'+(notice?'<p class="notice" role="alert">'+notice+'</p>':'')+'</form><div class="alternate"><span>¿Es su primer ingreso?</span><details><summary>Solicitar acceso</summary><p>Contacte al administrador del bufete para solicitar acceso.</p></details></div>';
const signedIn = '<h1 id="titulo">Portal de abogados</h1><p class="intro">Sesión iniciada.</p><p class="private">La revisión de expedientes y borradores se habilitará en la siguiente etapa. Aquí aún no se muestran documentos ni se modifica su estado.</p><form action="/abogado" method="post"><button class="submit" name="accion" value="salir">Cerrar sesión</button></form>';
const unavailable = 'El ingreso aún no está habilitado. Solicite al administrador del bufete que configure el acceso.';
const invalid = 'El usuario o la contraseña no coinciden. Revise sus datos e inténtelo de nuevo.';
const now = () => Math.floor(Date.now()/1000);
const compare = (a,b) => timingSafeEqual(createHash('sha256').update(a).digest(),createHash('sha256').update(b).digest());
const sign = (session, user, password, key) => createHmac('sha256',key).update(JSON.stringify([user,password,session])).digest('base64url');
const setCookie = (value,age) => cookie+'='+value+'; Max-Age='+age+'; Path=/; Secure; HttpOnly; SameSite=Strict';

module.exports = function handler(req,res) {
  const h = req.headers;
  const nonce = randomBytes(18).toString('base64');
  res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'nonce-"+nonce+"'; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
  res.setHeader('Cache-Control','private, no-store, max-age=0');
  res.setHeader('Referrer-Policy','same-origin');
  res.setHeader('X-Robots-Tag','noindex, nofollow, noarchive');
  res.setHeader('X-Content-Type-Options','nosniff');
  const view = (status, html) => {res.statusCode=status;res.setHeader('Content-Type','text/html; charset=utf-8');res.end(req.method==='HEAD'?undefined:shell(nonce,html));};
  const redirect = (token,age) => {res.statusCode=303;res.setHeader('Location',path);res.setHeader('Set-Cookie',setCookie(token,age));res.end();};
  const {PRELUDIO_ABOGADO_USUARIO:user, PRELUDIO_ABOGADO_PASSWORD:password, PRELUDIO_ABOGADO_SESSION_KEY:key} = process.env;
  const configured = Boolean(user && password?.length>=24 && password.length<=256 && key?.length>=32);
  if(req.method==='GET'||req.method==='HEAD') {
    const value=(h.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(cookie+'='))?.slice(cookie.length+1)||'';
    const parsed=/^(\d{10})\.([A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]{43})$/.exec(value);
    const valid=configured&&parsed&&+parsed[1]>now()&&+parsed[1]<=now()+ttl&&compare(parsed[3],sign(parsed[1]+'.'+parsed[2],user,password,key));
    return view(200,valid?signedIn:login(configured?'':unavailable,!configured));
  }
  if(req.method!=='POST'){res.statusCode=405;res.setHeader('Allow','GET, HEAD, POST');return res.end();}
  const hosts=['preludio-legal-formulario.vercel.app',process.env.VERCEL_URL,process.env.VERCEL_BRANCH_URL,process.env.VERCEL_PROJECT_PRODUCTION_URL].filter(Boolean);
  if(!hosts.includes(h.host)||h.origin!=='https://'+h.host||(h['sec-fetch-site']&&h['sec-fetch-site']!=='same-origin'))return view(403,login('Abra de nuevo la pantalla de ingreso para continuar.',!configured));
  if(!configured)return view(503,login(unavailable,true));
  if(!/^application\/x-www-form-urlencoded(?:;|$)/i.test(h['content-type']||'')||Number(h['content-length'])>4096)return view(415,login('Vuelva a enviar los datos desde el formulario.',false));
  const data=typeof req.body==='string'?Object.fromEntries(new URLSearchParams(req.body)):req.body;
  if(data?.accion==='salir')return redirect('',0);
  const {usuario,contrasena}=data||{};
  if(typeof usuario!=='string'||typeof contrasena!=='string'||usuario.length>100||contrasena.length>256)return view(401,login(invalid,false));
  const correctUser=compare(usuario.trim(),user), correctPassword=compare(contrasena,password);
  if(!correctUser||!correctPassword)return view(401,login(invalid,false));
  const token=(now()+ttl)+'.'+randomBytes(16).toString('base64url');
  return redirect(token+'.'+sign(token,user,password,key),ttl);
};
