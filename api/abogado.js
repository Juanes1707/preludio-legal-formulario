const { createHash, createHmac, timingSafeEqual, randomBytes } = require('node:crypto');
const path = '/abogado';
const cookie = '__Host-preludio_legal';
const ttl = 3600;
const css = `
:root {
  color-scheme: light;
  font: 16px/1.5 "Segoe UI", Arial, sans-serif;
  --navy: #10253c; --blue-black: #0d2034; --paper: #faf8f2;
  --folio: #f1ece1; --gold: #b4935b; --gold-ink: #755424;
  --line: #dcd2c0; --strong-line: #b5ac9e; --muted: #4d5b68;
}
* { box-sizing: border-box; }
body { margin: 0; background: #eee9df; color: var(--navy); }
[hidden] { display: none !important; }
a { color: inherit; }
button, input { font: inherit; }
:focus-visible { outline: 2px solid var(--gold-ink); outline-offset: 3px; }
.wrap { width: min(1010px, calc(100% - 64px)); margin: 0 auto; }
.masthead { display: flex; justify-content: space-between; align-items: center; gap: 8px 20px; min-height: 76px; }
.wordmark { display: inline-flex; align-items: center; gap: 8px; font: 700 1.23rem/1.1 Georgia, serif; letter-spacing: -.015em; }
.wordmark::before { content: ""; width: 9px; height: 13px; border: 1px solid var(--gold-ink); border-block-width: 2px; }
.back { display: inline-flex; gap: 8px; align-items: center; min-height: 44px; color: var(--muted); font-size: .88rem; text-underline-offset: 4px; text-decoration-color: #a49b8b; }
.back:hover { color: var(--navy); text-decoration-color: var(--navy); }
.layout { display: grid; grid-template-columns: minmax(0, .68fr) minmax(0, 1.32fr); min-height: 554px; background: var(--paper); border: 1px solid var(--line); border-inline-start: 7px solid var(--blue-black); box-shadow: 0 16px 34px -25px #0d20347a; }
.brand { display: grid; align-content: space-between; gap: 25px; min-width: 0; padding: 39px clamp(22px, 4vw, 48px) 34px; border-right: 1px solid var(--line); background: var(--folio); }
.emblem { margin: 0; }
.seal { display: block; width: 80px; height: 80px; border-radius: 50%; background: var(--navy) url(/assets/referencia.png) 12.295% 44.8% / 678.832% auto no-repeat; box-shadow: 0 0 0 3px var(--folio), 0 0 0 4px var(--gold); }
.emblem figcaption { margin-top: 20px; }
.emblem strong { display: block; font: 700 27px/1.08 Georgia, serif; letter-spacing: -.025em; }
.emblem span { display: block; margin-top: 6px; font-size: .76rem; color: var(--muted); }
.folio { display: grid; gap: 8px; margin: 0; padding-top: 14px; border-top: 1px solid var(--gold); }
.folio strong { font: 400 24px/1.2 Georgia, serif; letter-spacing: -.025em; }
.folio span { color: #575d5f; font-size: .83rem; line-height: 1.42; }
.content { width: 100%; min-width: 0; align-self: center; padding: 37px clamp(30px, 6vw, 72px); }
h1 { margin: 0; font: 400 clamp(2.5rem, 5vw, 4rem)/.98 Georgia, serif; letter-spacing: -.062em; text-wrap: balance; }
.intro { color: var(--muted); margin: 13px 0 24px; max-width: 45ch; }
.rule { height: 1px; margin: 0 0 23px; border: 0; background: linear-gradient(to right, var(--gold-ink) 0 38px, var(--line) 38px); }
form { margin: 0; }
.field { margin: 0 0 15px; }
label { display: block; font-weight: 700; font-size: .89rem; margin: 0 0 5px; }
input { display: block; min-height: 50px; width: 100%; border: 1px solid var(--strong-line); border-radius: 4px; padding: 10px 13px; background: #fffdfa; color: var(--navy); }
input::placeholder { color: #616c75; opacity: 1; }
input:not(:disabled):hover { border-color: #8b8174; }
input:focus { border-color: var(--gold-ink); background: white; }
input:disabled { background: #f1eee7; color: var(--muted); cursor: not-allowed; }
.password { position: relative; }
.password input { padding-right: 91px; }
.reveal { position: absolute; right: 3px; top: 3px; bottom: 3px; min-width: 81px; min-height: 44px; border: 0; border-radius: 2px; border-left: 1px solid var(--line); padding: 0 7px; background: #f0ebe1; color: var(--gold-ink); font-size: .79rem; font-weight: 700; cursor: pointer; }
.reveal:hover { background: #eae0cc; }
.reveal[aria-pressed=true] { background: #e6d8b9; }
.caps { margin: 6px 0 0; color: var(--gold-ink); font-size: .78rem; }
.submit { width: 100%; min-height: 51px; margin-top: 3px; padding: 10px 17px; background: var(--blue-black); color: #fffdfa; border: 1px solid var(--blue-black); border-radius: 4px; box-shadow: inset 0 -2px #b4935b78; font-weight: 700; cursor: pointer; }
.submit:not(:disabled):hover { background: #21435e; border-color: #21435e; }
.submit:not(:disabled):active { transform: translateY(1px); }
.submit:disabled { color: #fffdfa; background: #56616a; border-color: #56616a; box-shadow: none; cursor: not-allowed; }
form[aria-busy=true] .submit { cursor: progress; }
.secondary { color: var(--navy); background: transparent; box-shadow: none; }
.secondary:not(:disabled):hover { background: #eae0cc; }
.notice, .private { display: flex; align-items: flex-start; gap: 8px; padding: 9px 11px; margin: 0 0 16px; border-left: 2px solid #a5574b; color: #802e25; background: #faeee8; font-size: .86rem; }
.notice.setup, .private { color: #634616; background: #f3ebda; border-color: var(--gold); }
.notice svg, .private svg { flex: none; margin-top: 2px; }
.support { border-top: 1px solid var(--line); margin-top: 19px; color: var(--muted); font-size: .87rem; }
.support summary { display: flex; align-items: center; justify-content: space-between; gap: 9px; min-height: 44px; list-style: none; color: var(--navy); cursor: pointer; }
.support summary::-webkit-details-marker { display: none; }
.support summary:hover { color: var(--gold-ink); }
.support summary svg { transition: transform .16s ease; }
.support[open] summary svg { transform: rotate(180deg); }
.support p { margin: 0; padding-bottom: 4px; line-height: 1.5; }
.foot { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 4px 14px; padding: 14px 0 21px; color: var(--muted); font-size: .8rem; }
@media(max-width: 740px) {
  .wrap { width: calc(100% - 26px); }
  .masthead { min-height: 57px; }
  .back { font-size: .79rem; gap: 5px; }
  .wordmark { font-size: 1rem; gap: 6px; }
  .layout { grid-template-columns: 1fr; min-height: 0; border-inline-start-width: 4px; }
  .brand { padding: 13px 19px; border-right: 0; border-bottom: 1px solid var(--line); }
  .folio { display: none; }
  .emblem { display: flex; align-items: center; gap: 13px; }
  .emblem figcaption { margin-top: 0; }
  .seal { height: 42px; width: 42px; box-shadow: 0 0 0 2px var(--folio), 0 0 0 3px var(--gold); }
  .emblem strong { font-size: 20px; }
  .emblem span { margin-top: 1px; font-size: .68rem; }
  .content { padding: 25px clamp(19px, 6vw, 46px) 21px; }
  h1 { font-size: clamp(2.18rem, 8.7vw, 3rem); }
  .intro { margin: 9px 0 15px; }
  .rule { margin-bottom: 16px; }
}
@media(prefers-reduced-motion: reduce) {
  *, *::before, *::after { transition: none !important; }
  .submit:not(:disabled):active { transform: none; }
}
`;

const paths = {
  back: '<path d="M20 12H5m6-6-6 6 6 6"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8v.01"/>',
};
const icon = (name, size = 18) => '<svg aria-hidden="true" focusable="false" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+paths[name]+'</svg>';

const script = `
const field=document.getElementById('password'), toggle=document.getElementById('reveal'), caps=document.getElementById('caps');
if(field&&toggle){
  toggle.hidden=field.disabled;
  toggle.addEventListener('click',()=>{
    const show=field.type==='password';
    field.type=show?'text':'password';
    toggle.querySelector('span').textContent=show?'Ocultar':'Mostrar';
    toggle.setAttribute('aria-pressed',String(show));
  });
  const updateCaps=event=>{caps.hidden=!event.getModifierState('CapsLock');};
  field.addEventListener('keydown',updateCaps);
  field.addEventListener('keyup',updateCaps);
  field.addEventListener('blur',()=>{caps.hidden=true;});
  const form=field.form, submit=form.querySelector('.submit:not(:disabled)'), label=submit?.querySelector('span');
  if(submit&&label){
    let pending=false;
    form.addEventListener('submit',event=>{
      if(pending){event.preventDefault();return;}
      pending=true;
      form.setAttribute('aria-busy','true');
      submit.disabled=true;
      label.textContent='Ingresando…';
      field.type='password';
      toggle.querySelector('span').textContent='Mostrar';
      toggle.setAttribute('aria-pressed','false');
    });
    window.addEventListener('pageshow',()=>{
      pending=false;
      form.removeAttribute('aria-busy');
      submit.disabled=false;
      label.textContent='Iniciar sesión';
    });
  }
}
`;

const shell = (nonce, view) => `<!doctype html>
<html lang="es-CO"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#10253c"><title>Acceso de abogados | Preludio Legal</title>
<style nonce="${nonce}">${css}</style><script nonce="${nonce}" type="module">${script}</script></head>
<body><div class="wrap">
<header class="masthead"><span class="wordmark">Preludio Legal</span><a class="back" href="/">${icon('back',15)} Volver a radicación</a></header>
<main class="layout">
  <aside class="brand" aria-label="Identidad del bufete">
    <figure class="emblem"><span class="seal" role="img" aria-label="Logotipo del bufete"></span><figcaption><strong>Soluciones</strong><span>Jurídicas · Contables · Tributarias</span></figcaption></figure>
    <p class="folio"><strong>Equipo jurídico</strong><span>Acceso interno del bufete</span></p>
  </aside>
  <section class="content" aria-labelledby="titulo">${view}</section>
</main>
<footer class="foot"><span>Entorno de demostración</span><span>Solo personal autorizado</span></footer>
</div></body></html>`;

const login = (notice, disabled) => `
<h1 id="titulo">Acceso de abogados</h1>
<p class="intro">Use las credenciales que le asignó el bufete.</p><hr class="rule">
${notice ? '<p id="acceso-aviso" class="notice'+(disabled?' setup':'')+'" role="'+(disabled?'status':'alert')+'">'+icon('info',16)+'<span>'+notice+'</span></p>' : ''}
<form action="/abogado" method="post"${notice?' aria-describedby="acceso-aviso"':''}>
  <div class="field"><label for="username">Usuario</label>
    <input id="username" name="usuario" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="Su usuario del bufete" maxlength="100" required${disabled?' disabled':''}>
  </div>
  <div class="field"><label for="password">Contraseña</label><div class="password">
    <input id="password" name="contrasena" type="password" autocomplete="current-password" placeholder="Su contraseña" maxlength="256" aria-describedby="caps" required${disabled?' disabled':''}>
    <button type="button" class="reveal" id="reveal" aria-controls="password" aria-pressed="false" hidden${disabled?' disabled':''}><span>Mostrar</span></button>
  </div><p id="caps" class="caps" hidden>La tecla de mayúsculas está activada.</p></div>
  <button class="submit" type="submit"${disabled?' disabled':''}><span>Iniciar sesión</span></button>
</form>
<details class="support"><summary>Ayuda con el acceso ${icon('chevron',16)}</summary><p>Si aún no tiene usuario o necesita cambiar su contraseña, contacte al administrador del bufete.</p></details>`;

const signedIn = `
<h1 id="titulo">Portal de abogados</h1>
<p class="intro">La sesión de demostración está activa.</p><hr class="rule">
<p class="private">${icon('info',16)}<span>La revisión de expedientes y borradores se habilitará en una próxima etapa. Este portal aún no muestra documentos ni tramita decisiones.</span></p>
<form action="/abogado" method="post"><button class="submit secondary" name="accion" value="salir">Cerrar sesión</button></form>`;

const unavailable = 'El acceso del equipo todavía no está configurado. El administrador del bufete puede habilitarlo.';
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
