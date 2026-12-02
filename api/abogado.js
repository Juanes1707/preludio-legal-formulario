const styles = '\n\n:root {\n      color-scheme: light;\n      --navy: #10253c;\n      --ink: #12263b;\n      --gold: #caaa6d;\n      --gold-dark: #795720;\n      --paper: #fffdfa;\n      --ivory: #f4f0e8;\n      --muted: #526171;\n      --line: #d8d4cb;\n      font: 16px/1.5 "Segoe UI", Arial, sans-serif;\n      color: var(--ink);\n      background: var(--ivory);\n    }\n    *, *::before, *::after { box-sizing: border-box; }\n    @media print { html { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }\n    body { margin: 0; }\n    .layout {\n      display: grid;\n      grid-template-columns: 300px minmax(0, 1fr);\n      margin: 48px auto;\n      width: min(1100px, calc(100% - 64px));\n      overflow: hidden;\n      border: 1px solid #ded5c5;\n      border-radius: 20px;\n      background: var(--paper);\n      box-shadow: 0 18px 60px #18263a12;\n    }\n    .brand {\n      display: flex;\n      flex-direction: column;\n      align-items: center;\n      justify-content: center;\n      gap: 24px;\n      padding: 36px 24px;\n      border-inline-end: 1px solid #a68751;\n      background: radial-gradient(ellipse at 55% 34%, #1d3856, #0b1b2e 72%);\n      color: #fbfaf6;\n      text-align: center;\n    }\n    .seal {\n      position: relative;\n      width: 172px;\n      height: 172px;\n      overflow: hidden;\n      border-radius: 50%;\n      box-shadow: 0 0 0 5px #caaa6d27, 0 12px 25px #0712208c;\n      background: #11263f;\n      flex: none;\n    }\n    .seal::before, .seal::after {\n      content: "";\n      position: absolute;\n      top: 0;\n      right: 0;\n      bottom: 0;\n      left: 0;\n      background-image: url("/assets/referencia.png");\n      background-size: 678.832% auto;\n      background-position: 12.295% 44.80%;\n    }\n    .seal::after {\n      transform: scaleX(-1);\n      clip-path: polygon(0 74%, 12% 74%, 28% 80%, 29% 95%, 18% 100%, 0 100%);\n    }\n    .brand-name { margin: 0; }\n    .brand-name strong {\n      display: block;\n      font: 600 31px/1.1 Georgia, serif;\n    }\n    .brand-name span {\n      display: block;\n      margin-top: 9px;\n      color: #e2c58c;\n      font-size: 11px;\n      letter-spacing: .075em;\n      text-transform: uppercase;\n    }\n    .content { min-width: 0; padding: 36px 48px 32px; }\n    .context { margin: 0 0 7px; color: var(--gold-dark); font-size: 13px; font-weight: 650; }\n    h1 {\n      margin: 0;\n      font: 500 clamp(2.05rem, 4.2vw, 2.85rem)/1.1 Georgia, serif;\n      letter-spacing: -.035em;\n    }\n    .intro { margin: 9px 0 21px; color: var(--muted); }\n\n    .layout {\n      grid-template-columns: 39% minmax(0, 1fr);\n      width: min(1154px, calc(100% - 48px));\n      margin: 66px auto;\n      min-height: 620px;\n    }\n    .brand {\n      justify-content: center;\n      gap: 20px;\n      padding: 40px 22px;\n    }\n    .brand-name span { margin-top: 7px; }\n    .seal { width: 176px; height: 176px; margin-bottom: 12px; }\n    .content { padding: 48px 56px 38px; }\n    .context { text-transform: uppercase; letter-spacing: .12em; }\n    h1 { font-size: clamp(2rem, 4.5vw, 2.85rem); }\n    .intro { margin: 10px 0 24px; font-size: 15px; }\n    form { margin: 0; }\n    .field { margin-bottom: 14px; }\n    label { display: block; margin-bottom: 5px; font-size: 14px; font-weight: 650; }\n    .input {\n      width: 100%;\n      min-height: 45px;\n      padding: 10px 12px;\n      border: 1px solid var(--line);\n      border-radius: 7px;\n      background: #fff;\n      color: var(--ink);\n      font: inherit;\n      font-size: 14px;\n    }\n    .input::placeholder { color: #657283; opacity: 1; }\n    .password { position: relative; }\n    .password .input { padding-inline-end: 88px; }\n    button { font: inherit; }\n    .reveal {\n      position: absolute;\n      top: 5px;\n      right: 6px;\n      bottom: 5px;\n      padding: 0 9px;\n      border: 0;\n      border-radius: 5px;\n      color: var(--gold-dark);\n      background: #f8f3e8;\n      font-size: 12px;\n      font-weight: 650;\n      cursor: pointer;\n    }\n    .submit {\n      width: 100%;\n      min-height: 45px;\n      margin-top: 4px;\n      padding: 9px 14px;\n      border: 1px solid var(--navy);\n      border-radius: 7px;\n      background: var(--navy);\n      color: #fff;\n      font-weight: 650;\n      cursor: pointer;\n    }\n    .submit:hover { background: #213b55; }\n    .alternate {\n      display: flex;\n      flex-wrap: wrap;\n      align-items: baseline;\n      justify-content: space-between;\n      padding-top: 16px;\n      margin: 20px 0 0;\n      border-top: 1px solid #e7dfd0;\n      color: var(--muted);\n      font-size: 14px;\n    }\n    .text-button {\n      padding: 0;\n      border: 0;\n      background: transparent;\n      color: var(--gold-dark);\n      font-weight: 650;\n      text-decoration: underline;\n      text-underline-offset: 3px;\n      cursor: pointer;\n    }\n    .hint { margin: 6px 0 14px; color: var(--muted); font-size: 13px; }\n    .status { margin: 9px 0 0; color: var(--muted); font-size: 13px; }\n    .status:empty { margin: 0; }\n    :focus-visible { outline: 2px solid var(--gold-dark); outline-offset: 3px; }\n    @media (max-width: 840px) {\n      .content { padding: 38px 34px; }\n    }\n    @media (max-width: 660px) {\n      .layout { width: min(480px, calc(100% - 28px)); margin: 22px auto; grid-template-columns: 1fr; min-height: 0; }\n      .brand { flex-direction: row; padding: 19px 14px; text-align: left; border-inline-end: 0; border-bottom: 1px solid #a68751; }\n      .seal { width: 66px; height: 66px; margin: 0 11px 0 0; }\n      .brand-name strong { font-size: 24px; }\n      .brand-name span { font-size: 9px; margin-top: 4px; }\n      .content { padding: 26px 22px 28px; }\n      .intro { margin-bottom: 18px; }\n    }\n  ';
const { createHash, createHmac, timingSafeEqual, randomBytes } = require('node:crypto');

const cookieName = '__Host-preludio_legal';
const duration = 60 * 60;
const portal = '/abogado';
const messages = {
  invalid: 'El usuario o la contraseña no coinciden. Revise sus datos e inténtelo de nuevo.',
  unavailable: 'El ingreso todavía no está habilitado. Solicite al administrador del bufete que configure el acceso.',
  blocked: 'No se pudo validar el origen del formulario. Abra de nuevo la pantalla de ingreso.',
};

const script = `
const password = document.getElementById('password');
const toggle = document.getElementById('toggle-password');
if (password && toggle) {
  toggle.hidden = false;
  toggle.addEventListener('click', () => {
    const visible = password.type === 'password';
    password.type = visible ? 'text' : 'password';
    toggle.textContent = visible ? 'Ocultar' : 'Mostrar';
    toggle.setAttribute('aria-pressed', String(visible));
  });
}
`;

function rendered({ logged = false, warning = '', disabled = false, nonce }) {
  return `<!doctype html>
<html lang="es-CO"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${logged ? 'Portal de abogados' : 'Acceso de abogados'} | Preludio Legal</title>
<style nonce="${nonce}">${styles}
.reveal[hidden]{display:none}.status:not(:empty){color:#8c2d27;margin:12px 0}.submit:disabled{opacity:.55;cursor:not-allowed}
details[open] p{margin:.65em 0 0} summary{cursor:pointer} .private-note{padding:16px;border:1px solid var(--line);border-radius:7px;background:#f8f4ec}
</style><script nonce="${nonce}" defer type="module">${script}</script></head>
<body><main class="layout">
<header class="brand"><div class="seal" role="img" aria-label="Logotipo de Soluciones Jurídicas, Contables y Tributarias"></div>
<p class="brand-name"><strong>Soluciones</strong><span>Jurídicas · Contables · Tributarias</span></p></header>
<section class="content" aria-labelledby="portal-title"><p class="context">Preludio Legal</p>
${logged ? `
<h1 id="portal-title">Portal de abogados</h1>
<p class="intro">Sesión iniciada.</p>
<p class="private-note">La pantalla de revisión de expedientes y borradores se habilitará en la siguiente etapa. Esta pantalla aún no muestra documentos ni modifica el estado de un expediente.</p>
<form method="post" action="${portal}"><button class="submit" type="submit" name="accion" value="salir">Cerrar sesión</button></form>
` : `
<h1 id="portal-title">Acceso de abogados</h1>
<p class="intro">Inicie sesión para revisar los borradores de respuesta a derechos de petición.</p>
<form method="post" action="${portal}" aria-labelledby="portal-title">
<div class="field"><label for="username">Usuario</label>
<input class="input" id="username" name="usuario" autocomplete="username" placeholder="Ingrese su usuario" maxlength="100" required></div>
<div class="field"><label for="password">Contraseña</label><div class="password">
<input class="input" id="password" name="contrasena" type="password" autocomplete="current-password" placeholder="Ingrese su contraseña" maxlength="256" required>
<button class="reveal" id="toggle-password" type="button" aria-controls="password" aria-pressed="false" hidden>Mostrar</button></div></div>
<button class="submit" type="submit"${disabled ? ' disabled' : ''}>Iniciar sesión</button>
${warning ? '<p class="status" role="alert">'+warning+'</p>' : ''}
</form>
<div class="alternate"><span>¿Es su primer ingreso?</span><details><summary class="text-button">Solicitar acceso</summary><p>Contacte al administrador del bufete para solicitar una cuenta autorizada.</p></details></div>
`}
</section></main></body></html>`;
}

function equal(left, right) {
  const digest = v => createHash('sha256').update(v).digest();
  return timingSafeEqual(digest(left), digest(right));
}
function configuration() {
  const { PRELUDIO_ABOGADO_USUARIO: username, PRELUDIO_ABOGADO_PASSWORD: password, PRELUDIO_ABOGADO_SESSION_KEY: key } = process.env;
  return username && password?.length >= 24 && password.length <= 256 && key?.length >= 32 ? { username, password, key } : null;
}
function signature(value, config) {
  return createHmac('sha256', config.key)
    .update(JSON.stringify([config.username, config.password, value])).digest('base64url');
}
function cookie(value, age) {
  return `${cookieName}=${value}; Max-Age=${age}; Path=/; HttpOnly; Secure; SameSite=Strict`;
}
function validSession(req, config) {
  if (!config) return false;
  const raw = (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith(cookieName + '='));
  const parts = raw?.slice(cookieName.length + 1).split('.') || [];
  if (parts.length !== 3 || !/^\d{10}$/.test(parts[0]) || !/^[A-Za-z0-9_-]{22}$/.test(parts[1]) || !/^[A-Za-z0-9_-]{43}$/.test(parts[2])) return false;
  const now = Math.floor(Date.now()/1000);
  return Number(parts[0]) > now && Number(parts[0]) <= now + duration && equal(parts[2], signature(parts[0]+'.'+parts[1], config));
}
function allowedOrigin(req) {
  const hosts = ['preludio-legal-formulario.vercel.app', process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL].filter(Boolean);
  const site = req.headers['sec-fetch-site'];
  return (!site || site === 'same-origin') && hosts.includes(req.headers.host) && req.headers.origin === 'https://' + req.headers.host;
}
function form(req) {
  if (!/^application\/x-www-form-urlencoded(?:;|$)/i.test(req.headers['content-type'] || '')) return null;
  if (Number(req.headers['content-length']) > 4096) return null;
  if (typeof req.body === 'string') return Object.fromEntries(new URLSearchParams(req.body));
  return req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : null;
}

module.exports = function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  const nonce = randomBytes(18).toString('base64');
  res.setHeader('Content-Security-Policy', `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`);
  const conf = configuration();
  const page = (code, opts = {}) => {
    res.statusCode = code;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(req.method === 'HEAD' ? undefined : rendered({ nonce, ...opts }));
  };
  if (req.method === 'GET' || req.method === 'HEAD') return page(200, { logged: validSession(req, conf), disabled: !conf, warning: conf ? '' : messages.unavailable });
  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.setHeader('Allow', 'GET, HEAD, POST');
    return res.end();
  }
  if (!allowedOrigin(req)) return page(403, { warning: messages.blocked });
  const data = form(req);
  if (!data) return page(415, { warning: messages.blocked });
  const redirect = token => {
    res.statusCode = 303;
    res.setHeader('Set-Cookie', token);
    res.setHeader('Location', portal);
    res.end();
  };
  if (data.accion === 'salir') return redirect(cookie('', 0));
  if (!conf) return page(503, { warning: messages.unavailable, disabled: true });
  const { usuario, contrasena } = data;
  if (typeof usuario !== 'string' || typeof contrasena !== 'string' || usuario.length > 100 || contrasena.length > 256) return page(401, { warning: messages.invalid });
  const userMatches = equal(usuario.trim(), conf.username);
  const passwordMatches = equal(contrasena, conf.password);
  if (!userMatches || !passwordMatches) return page(401, { warning: messages.invalid });
  const payload = (Math.floor(Date.now()/1000) + duration) + '.' + randomBytes(16).toString('base64url');
  return redirect(cookie(payload + '.' + signature(payload, conf), duration));
};
