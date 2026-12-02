const { createHmac, randomBytes, randomUUID } = require('node:crypto');
const path = '/abogado';
const reviewEnabled = () => process.env.PRELUDIO_REVIEW_ENABLED === 'true' && process.env.VERCEL_ENV !== 'production';
const reviewPath = '/abogado/expedientes';
const cookie = '__Host-preludio_auth';
const ttl = 3600;
const css = `
:root{color-scheme:light;font:16px/1.5 "Segoe UI",Arial,sans-serif;--navy:#10253c;--paper:#fffdfa;--gold:#c6a464;--line:#d8cebc;--text:#516277;--soft:#f5efe3}
*{box-sizing:border-box}
body{margin:0;color:var(--navy);background:#f3efe7}
[hidden]{display:none!important}
a{color:inherit}
button,input{font:inherit}
:focus-visible{outline:2px solid #8b5b19;outline-offset:3px}
.wrap{width:min(1140px,calc(100% - 64px));margin:0 auto}
.masthead{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:24px 0 19px}
.wordmark,.back,.secure,.badge{display:inline-flex;gap:9px;align-items:center}
.wordmark{font-weight:750;letter-spacing:.045em}
.wordmark svg{color:#8b632a}
.back{border-radius:7px;text-decoration:none;color:#435870;min-height:44px;padding:7px 10px;font-size:.9rem;font-weight:650}
.back:hover{color:var(--navy);background:#eae1d3}
.layout{display:grid;grid-template-columns:minmax(0,.88fr) minmax(0,1.12fr);min-height:570px;background:var(--paper);border:1px solid var(--line);border-radius:16px;overflow:hidden;box-shadow:0 24px 60px #10253c16}
.brand{position:relative;isolation:isolate;display:flex;flex-direction:column;justify-content:space-between;gap:36px;overflow:hidden;background:linear-gradient(145deg,#1b3852,#0d2137 62%);color:#fffdfa;padding:38px clamp(30px,4.2vw,59px)}
.brand:before,.brand:after{content:"";position:absolute;z-index:-1;pointer-events:none}
.brand:before{width:320px;height:320px;border:1px solid #d8bb803d;border-radius:50%;right:-145px;bottom:-105px;box-shadow:0 0 0 22px #d8bb8014,0 0 0 43px #d8bb8010,0 0 0 67px #d8bb800c}
.brand:after{height:100%;width:2px;right:0;top:0;background:linear-gradient(transparent,#c6a464,transparent)}
.brandtop{display:flex;align-items:center;gap:16px}
.seal{width:70px;height:70px;flex:none;border:1px solid #c6a4649d;border-radius:50%;background:url(/assets/referencia.png) 12.295% 44.8% / 678.832% auto no-repeat;box-shadow:0 0 0 4px #c6a46424}
.brandtop strong{display:block;font:700 24px/1.1 Georgia,serif}
.brandtop small{display:block;color:#e1ca9a;font-size:.66rem;letter-spacing:.08em;text-transform:uppercase;margin-top:5px}
.brandbody .kicker{display:flex;gap:11px;align-items:center;color:#e7ce99;font-size:.74rem;letter-spacing:.12em;text-transform:uppercase;font-weight:700;margin:0 0 14px}
.kicker:before{content:"";width:22px;height:1px;background:var(--gold)}
.brandtitle{margin:0;font:500 clamp(2.5rem,4.4vw,4.4rem)/.99 Georgia,serif;letter-spacing:-.04em}
.brandbody p:last-child{max-width:30ch;color:#d8e1ec;margin:19px 0 0;font-size:.94rem;line-height:1.55}
.brandfoot{margin:0;color:#d8e1ec;border-top:1px solid #d8bb8050;padding-top:17px;font-size:.77rem;letter-spacing:.07em;text-transform:uppercase}
.content{min-width:0;align-self:center;padding:42px clamp(27px,5vw,68px)}
.badge{background:#f4ead5;color:#75531e;border:1px solid #e5d4aa;border-radius:4px;padding:5px 9px;font-weight:750;font-size:.68rem;letter-spacing:.09em;text-transform:uppercase}
h1{font:500 clamp(2.25rem,4.15vw,3.85rem)/1.02 Georgia,serif;letter-spacing:-.045em;margin:13px 0 0}
.intro{color:var(--text);margin:12px 0 23px;max-width:44ch}
form{margin:0}
.field{margin:0 0 15px}
label{display:block;font-weight:700;font-size:.89rem;margin:0 0 6px}
.input-shell{position:relative}
.input-icon{pointer-events:none;position:absolute;left:13px;top:50%;transform:translateY(-50%);color:#64758b}
input{display:block;width:100%;min-height:50px;border:1px solid #c8c2b8;border-radius:7px;padding:10px 14px 10px 42px;background:#fff;color:var(--navy)}
input::placeholder{color:#64758b;opacity:1}
input:focus{border-color:#98713a}
.password input{padding-right:103px}
.reveal{position:absolute;right:4px;top:3px;bottom:3px;display:inline-flex;gap:5px;align-items:center;justify-content:center;min-width:83px;border:0;border-radius:4px;padding:0 7px;background:#f5efe3;color:#6a4a18;font-size:.78rem;font-weight:750;cursor:pointer}
.reveal:hover{background:#eee1c8}
.caps{margin:6px 0 0;color:#795720;font-size:.78rem}
.submit{width:100%;display:flex;align-items:center;justify-content:center;gap:12px;min-height:52px;padding:10px 16px;background:var(--navy);color:white;border:1px solid var(--navy);border-radius:7px;font-weight:700;cursor:pointer}
.submit:not(:disabled):hover{background:#274964;border-color:#274964}
.submit:not(:disabled):active{transform:translateY(1px)}
.submit:disabled{color:#f1f4f6;background:#526579;border-color:#526579;cursor:not-allowed}
.notice,.private{display:flex;gap:10px;align-items:flex-start;padding:11px 13px;margin:0 0 16px;border:1px solid #e7bdb3;border-radius:7px;color:#852f29;background:#fff3ef;font-size:.89rem}
.notice.setup,.private{color:#654a20;background:#faf2df;border-color:#e4d3aa}
.notice svg,.private svg{flex:none;margin-top:2px}
.support{border-top:1px solid #e8dfd0;margin-top:23px;padding-top:12px;color:var(--text);font-size:.88rem}
.support summary{display:flex;align-items:center;justify-content:space-between;gap:9px;min-height:44px;list-style:none;color:#415569;font-weight:700;cursor:pointer;border-radius:4px}
.support summary::-webkit-details-marker{display:none}
.support summary:hover{color:#795720}
.support summary svg{transition:transform .16s ease}
.support[open] summary svg{transform:rotate(180deg)}
.support p{margin:1px 0 0;line-height:1.55}
.foot{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:18px 0 24px;color:#536477;font-size:.8rem}
.secure{gap:6px}
@media(max-width:780px){
.wrap{width:calc(100% - 32px)}
.masthead{padding:10px 0 9px}.back{font-size:.82rem;padding-inline:4px}
.layout{grid-template-columns:1fr;min-height:0}
.brand{padding:19px 22px;min-height:0}
.brand:after{height:1px;width:100%;top:auto;bottom:0;background:linear-gradient(90deg,transparent,#c6a464,transparent)}
.brandbody,.brandfoot{display:none}
.brandtop .seal{width:53px;height:53px}
.brandtop strong{font-size:21px}
.content{padding:25px clamp(20px,6vw,42px) 29px}
.foot{padding-top:13px}
}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{transition:none!important}}
`;

const paths = {
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  back: '<path d="M20 12H5m6-6-6 6 6 6"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  user: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v2"/>',
  eye: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8v.01"/>',
  book: '<path d="M6 20a2 2 0 0 1 0-4h13M6 20h13V4H6a2 2 0 0 0-2 2v12m4-9h7m-7 3h5"/>',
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
<header class="masthead"><span class="wordmark">${icon('book')} Preludio Legal</span><a class="back" href="/">${icon('back',16)} Volver a radicación</a></header>
<main class="layout">
<aside class="brand" aria-label="Identidad del bufete">
  <div class="brandtop"><div class="seal" role="img" aria-label="Logotipo del bufete"></div><div><strong>Soluciones</strong><small>Jurídicas · Contables · Tributarias</small></div></div>
  <div class="brandbody"><p class="kicker">Portal del bufete</p><p class="brandtitle">Revisión<br>jurídica</p><p>El espacio del equipo para revisar las respuestas a derechos de petición.</p></div>
  <p class="brandfoot">Preludio Legal · Área de abogados</p>
</aside>
<section class="content" aria-labelledby="titulo">${view}</section>
</main>
<footer class="foot"><span>Preludio Legal · Entorno de demostración</span><span class="secure">${icon('lock',15)} Solo personal autorizado</span></footer>
</div></body></html>`;

const login = (notice, disabled) => `
<p class="badge">${icon('lock',14)} Acceso restringido</p><h1 id="titulo">Acceso de abogados</h1>
<p class="intro">Ingrese con las credenciales asignadas por el bufete. Por seguridad, tiene hasta 5 intentos cada 15 minutos.</p>
${notice ? '<p id="acceso-aviso" class="notice'+(disabled?' setup':'')+'" role="'+(disabled?'status':'alert')+'">'+icon('info')+'<span>'+notice+'</span></p>' : ''}
<form action="/abogado" method="post"${notice?' aria-describedby="acceso-aviso"':''}>
  <div class="field"><label for="username">Correo del bufete</label><div class="input-shell">
    <span class="input-icon">${icon('user')}</span><input id="username" name="correo" type="email" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="nombre@bufete.com" maxlength="254" required${disabled?' disabled':''}>
  </div></div>
  <div class="field"><label for="password">Contraseña</label><div class="input-shell password">
    <span class="input-icon">${icon('lock')}</span><input id="password" name="contrasena" type="password" autocomplete="current-password" placeholder="Su contraseña" maxlength="256" aria-describedby="caps" required${disabled?' disabled':''}>
    <button type="button" class="reveal" id="reveal" aria-controls="password" aria-pressed="false" hidden${disabled?' disabled':''}>${icon('eye',15)}<span>Mostrar</span></button>
  </div><p id="caps" class="caps" hidden>La tecla de mayúsculas está activada.</p></div>
  <button class="submit" type="submit"${disabled?' disabled':''}><span>Iniciar sesión</span> ${icon('arrow',17)}</button>
</form>
<details class="support"><summary>¿Necesita acceso o ayuda? ${icon('chevron',16)}</summary><p>Contacte al administrador del bufete para solicitar acceso o actualizar su contraseña. No comparta sus credenciales.</p></details>`;

const signedIn = `
<p class="badge">${icon('lock',14)} Sesión iniciada</p><h1 id="titulo">Portal de abogados</h1>
<p class="intro">Ingresó al portal del bufete.</p>
<p class="private">${icon('info')}<span>La revisión de expedientes y borradores se habilitará en la siguiente etapa. Esta pantalla aún no muestra documentos ni modifica su estado.</span></p>
<form action="/abogado" method="post"><button class="submit" name="accion" value="salir">Cerrar sesión ${icon('arrow',17)}</button></form>`;

const unavailable = 'El acceso del equipo aún no está configurado. Solicite ayuda al administrador del bufete.';
const invalid = 'El correo o la contraseña no coinciden. Revise sus datos e inténtelo de nuevo.';
const forbidden = 'Esta cuenta no tiene acceso al portal. Consulte al administrador del bufete.';
const retry = 'No pudimos verificar el acceso en este momento. Vuelva a intentarlo.';
const tokenValid = token => typeof token === 'string' && token.length < 3500 && /^[\w-]+\.[\w-]+\.[\w-]+$/.test(token);
const setCookie = (value, age) => cookie + '=' + value + '; Max-Age=' + age + '; Path=/; Secure; HttpOnly; SameSite=Strict';

const rateMax = 5;
const limitKeyPattern = /^[a-f0-9]{64}$/;
const limitUnavailable = 'No pudimos verificar el límite de intentos. Vuelva a intentarlo en unos minutos.';

async function attemptLimit(c, correo, attempt, action) {
  const subject = createHmac('sha256', c.limitKey).update('preludio-login:' + correo).digest('hex');
  const result = await requestApi(c, '/rest/v1/rpc/preludio_login_attempt', {
    method: 'POST',
    body: { p_key: c.limitKey, p_subject: subject, p_attempt: attempt, p_action: action },
  });
  const data = result.data;
  if (result.status !== 200 || !data || data.error ||
      (action === 'take' ? typeof data.allowed !== 'boolean' ||
        !Number.isInteger(data.remaining) || data.remaining < 0 || data.remaining >= rateMax ||
        !Number.isInteger(data.retry_after) || data.retry_after < 1 || data.retry_after > 900
        : data.ok !== true)) {
    throw new Error('Login limiter unavailable');
  }
  return data;
}

function failedAttempt(remaining) {
  return invalid + (remaining === 1 ? ' Le queda 1 intento.' : ' Le quedan ' + remaining + ' intentos.');
}

function config() {
  const { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: key, PRELUDIO_LOGIN_LIMIT_KEY: limitKey } = process.env;
  // Este portal de prueba se vincula solo al proyecto Preludio Legal.
  if (!/^https:\/\/nojvfpxojqoxdwksdqiq\.supabase\.co\/?$/.test(url || '') || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key || '')) return null;
  return { url: url.replace(/\/$/, ''), key, limitKey };
}

const readToken = headers => String(headers.cookie || '').split(';')
  .map(s => s.trim()).find(s => s.startsWith(cookie + '='))?.slice(cookie.length + 1) || '';

async function requestApi(c, route, { token, body, method = 'GET' } = {}) {
  if (token && !tokenValid(token)) return { status: 401, data: null };
  const headers = { apikey: c.key, Accept: 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch(c.url + route, {
    method, headers, body: body && JSON.stringify(body), cache: 'no-store',
    signal: AbortSignal.timeout(6500), redirect: 'error',
  });
  return { status: response.status, data: await response.json().catch(() => null) };
}

async function staffStatus(c, token) {
  const user = await requestApi(c, '/auth/v1/user', { token });
  if (user.status === 401 || user.status === 403) return 'expired';
  if (user.status !== 200 || !/^[0-9a-f-]{36}$/i.test(user.data?.id || '')) return 'unavailable';
  const rows = await requestApi(c, '/rest/v1/preludio_staff?select=role,active&user_id=eq.' + user.data.id + '&limit=1', { token });
  if (rows.status !== 200 || !Array.isArray(rows.data)) return 'unavailable';
  const row = rows.data[0];
  return row?.active === true && ['abogado', 'administrador'].includes(row.role) ? 'authorized' : 'forbidden';
}

function validOrigin(h) {
  const hosts = ['preludio-legal-formulario.vercel.app', process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL].filter(Boolean);
  return hosts.includes(h.host) && h.origin === 'https://' + h.host &&
    (!h['sec-fetch-site'] || h['sec-fetch-site'] === 'same-origin');
}

module.exports = async function handler(req, res) {
  const h = req.headers;
  const nonce = randomBytes(18).toString('base64');
  res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'nonce-" + nonce + "'; style-src 'nonce-" + nonce + "'; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const view = (status, html) => {
    res.statusCode = status;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(req.method === 'HEAD' ? undefined : shell(nonce, html));
  };
  const redirect = (token, age) => {
    res.statusCode = 303;
    res.setHeader('Location', age && reviewEnabled() ? reviewPath : path);
    res.setHeader('Set-Cookie', setCookie(token, age));
    res.end();
  };
  const c = config();
  const token = readToken(h);
  try {
    if (req.method === 'GET' || req.method === 'HEAD') {
      if (!c) return view(200, login(unavailable, true));
      if (!tokenValid(token)) return view(200, login('', false));
      const status = await staffStatus(c, token);
      if (status === 'authorized') {
        if (!reviewEnabled()) return view(200, signedIn);
        res.statusCode = 303;
        res.setHeader('Location', reviewPath);
        return res.end();
      }
      if (status === 'unavailable') return view(503, login(retry, false));
      res.setHeader('Set-Cookie', setCookie('', 0));
      return view(200, login(status === 'forbidden' ? forbidden : '', false));
    }
    if (req.method !== 'POST') {
      res.statusCode = 405;
      res.setHeader('Allow', 'GET, HEAD, POST');
      return res.end();
    }
    if (!validOrigin(h)) return view(403, login('Abra de nuevo la pantalla de ingreso para continuar.', !c));
    if (!/^application\/x-www-form-urlencoded(?:;|$)/i.test(h['content-type'] || '') ||
        Number(h['content-length']) > 4096) return view(415, login('Vuelva a enviar los datos desde el formulario.', !c));
    const data = typeof req.body === 'string' ? Object.fromEntries(new URLSearchParams(req.body)) : req.body;
    if (data?.accion === 'salir') {
      if (c && tokenValid(token)) {
        await requestApi(c, '/auth/v1/logout?scope=local', { token, method: 'POST' }).catch(() => {});
      }
      return redirect('', 0);
    }
    if (!c) return view(503, login(unavailable, true));
    const { correo, contrasena } = data || {};
    if (typeof correo !== 'string' || typeof contrasena !== 'string' ||
        correo.length > 254 || contrasena.length > 256 || !contrasena || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) {
      return view(401, login(invalid, false));
    }
    if (!limitKeyPattern.test(c.limitKey || '')) return view(503, login(limitUnavailable, false));
    const email = correo.trim().toLowerCase();
    const attempt = randomUUID();
    const count = await attemptLimit(c, email, attempt, 'take').catch(() => null);
    if (!count) return view(503, login(limitUnavailable, false));
    const blocked = () => {
      res.setHeader('Retry-After', String(count.retry_after));
      const minutes = Math.ceil(count.retry_after / 60);
      return view(429, login('No le quedan intentos para este correo. Vuelva a intentarlo en ' +
        (minutes === 1 ? '1 minuto.' : minutes + ' minutos.'), false));
    };
    if (!count.allowed) return blocked();

    const refund = () => attemptLimit(c, email, attempt, 'refund').catch(() => {});
    const session = await requestApi(c, '/auth/v1/token?grant_type=password', {
      method: 'POST',
      body: { email, password: contrasena },
    }).catch(() => null);
    // Los fallos del proveedor no se presentan como errores de contraseña.
    if (session?.status === 429) {
      await refund();
      return view(429, login('El servicio de acceso está recibiendo demasiadas solicitudes. Espere unos minutos antes de intentar de nuevo.', false));
    }
    if ([400, 401, 403].includes(session?.status) &&
        ['invalid_credentials', 'email_not_confirmed', 'user_banned', 'user_not_found'].includes(session?.data?.error_code)) {
      return count.remaining ? view(401, login(failedAttempt(count.remaining), false)) : blocked();
    }
    if (session?.status !== 200 || !tokenValid(session.data?.access_token) ||
        !Number.isInteger(session.data?.expires_in) || session.data.expires_in < 1) {
      await refund();
      return view(503, login(retry, false));
    }
    // La contraseña válida ya se verificó; un perfil deshabilitado sigue sin poder entrar.
    await attemptLimit(c, email, attempt, 'reset').catch(() => {});
    const access = session.data.access_token;
    const status = await staffStatus(c, access);
    if (status !== 'authorized') {
      await requestApi(c, '/auth/v1/logout?scope=local', { token: access, method: 'POST' }).catch(() => {});
      return view(status === 'forbidden' ? 403 : 503, login(status === 'forbidden' ? forbidden : retry, false));
    }
    // No refresh cookie: al vencer esta sesión de demo se pide iniciar de nuevo.
    return redirect(access, Math.min(ttl, session.data.expires_in));
  } catch {
    return view(503, login(retry, false));
  }
};


