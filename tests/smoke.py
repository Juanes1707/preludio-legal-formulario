"""Browser smoke tests. Uses only a local web server and a mocked n8n webhook; nothing reaches n8n."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
import json, os, re

root = Path(__file__).resolve().parents[1]
out = Path(os.environ.get("PREVIEW_DIR", "/tmp/preludio-form-preview"))
out.mkdir(exist_ok=True, parents=True)
vercel = json.loads((root / "vercel.json").read_text(encoding="utf-8"))
csp = next(h["value"] for r in vercel["headers"] if r["source"] == "/" for h in r["headers"] if h["key"] == "Content-Security-Policy")
webhook = "https://demopreludio.app.n8n.cloud/webhook/preludio-legal-vercel"
# El controlador elige el modo por hostname: esta copia se comporta como producción.
prod_js = (root / "formulario.js").read_text(encoding="utf-8").replace("location.hostname || ''", "'preludio-legal-formulario.vercel.app'")

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass

server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{server.server_port}/"
pdf = b"%PDF-1.4\n% Documento ficticio para probar el formulario\n"

def file(name, body=pdf):
    return {"name": name, "mimeType": "application/pdf", "buffer": body}

def status_has(page, text):
    page.wait_for_function("t => document.querySelector('#status').innerText.includes(t)", arg=text, timeout=5000)

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM", "/usr/bin/chromium"), args=["--no-sandbox"])
    page = browser.new_page(viewport={"width": 1440, "height": 1000})
    errors, hits = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: m.type == "error" and errors.append(m.text))
    page.route(re.compile(r".*/(\?.*)?$"), lambda r: (lambda res: r.fulfill(response=res, headers={**res.headers, "content-security-policy": csp}))(r.fetch()))
    def mock(route):
        req = route.request
        if req.method == "POST":
            hits.append((req.headers.get("authorization"), req.headers["content-type"], req.post_data_buffer))
        route.fulfill(status=200, content_type="application/json", body='{"received":true,"mode":"demo"}', headers={"access-control-allow-origin": "*"})
    page.route(webhook, mock)

    page.goto(url, wait_until="networkidle")
    assert page.evaluate("document.fonts.check('16px \"Public Sans\"')"), "fuente autoalojada"
    page.screenshot(path=str(out / "escritorio.png"), full_page=True)
    page.locator("#submit").click(); status_has(page, "Seleccione el PDF")
    page.locator("#petition").set_input_files(file("prueba.pdf"))
    page.locator("#tab-assign").click()  # el abogado vive en la segunda pestaña
    page.locator("#lawyer").fill("   ")
    page.locator("#submit").click(); status_has(page, "nombre")
    assert page.locator("#tab-assign").get_attribute("data-state") == "error"
    page.locator("#lawyer").fill("Abogada ficticia")
    assert page.inner_text("#sum-lawyer") == "Abogada ficticia"
    page.locator("#petition").set_input_files(file("prueba.pdf", b"no es un PDF"))
    page.locator("#submit").click(); status_has(page, "firma PDF")
    page.locator("#petition").set_input_files(file("excede.pdf", pdf.ljust(10_000_001, b" ")))
    page.locator("#submit").click(); status_has(page, "10 MB")
    page.locator("#petition").set_input_files(file("p.pdf", pdf.ljust(8_000_000, b" ")))
    page.locator("#attachments").set_input_files(file("a.pdf", pdf.ljust(8_000_000, b" ")))
    page.locator("#submit").click(); status_has(page, "15 MB")
    page.locator("#petition").set_input_files(file("prueba.pdf"))
    page.locator("#attachments").set_input_files([])
    page.locator("#submit").click(); status_has(page, "no envió")
    assert not hits

    page.route("**/formulario.js*", lambda r: r.fulfill(body=prod_js, content_type="text/javascript"))
    page.goto(url, wait_until="networkidle")
    page.locator("#petition").set_input_files(file("peticion.pdf"))
    page.locator("#attachments").set_input_files([file("anexo1.pdf"), file("anexo2.pdf")])
    page.locator("#tab-assign").click()
    page.locator("#lawyer").fill("Abogada ficticia")
    page.locator("#notes").fill("Observación ficticia.")
    page.locator("#submit").click(); status_has(page, "código privado")
    page.locator("#demo-access").fill("codigo-ficticio")
    page.locator("#submit").click()
    page.locator("dialog .btn-primary").click()  # confirmación antes de radicar
    status_has(page, "cargada correctamente")
    assert page.inner_text("#stamp-title") == "Recibido"
    auth, content, body = hits[-1]
    assert auth == "Bearer codigo-ficticio" and content.startswith("multipart/form-data;")
    assert body.count(b'name="pdf_peticion"') == 1 and body.count(b'name="anexos"') == 2
    assert b"Abogada ficticia" in body and "Observación ficticia.".encode() in body

    page.set_viewport_size({"width": 390, "height": 844})
    page.goto(url, wait_until="networkidle")
    assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
    page.screenshot(path=str(out / "movil.png"), full_page=True)
    assert not errors, errors
    browser.close()
    print("OK: escritorio y móvil con CSP de producción; petición requerida, nombre, firma PDF, límites, simulación local sin red, envío multipart simulado con código y acuse.")
server.shutdown()
