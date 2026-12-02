"""Browser smoke tests. Uses only a local web server and a mocked n8n response."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
from io import BytesIO
from reportlab.pdfgen.canvas import Canvas
import os

root = Path(__file__).resolve().parents[1]
out = Path(os.environ.get("PREVIEW_DIR", "/tmp/preludio-form-preview"))
out.mkdir(exist_ok=True, parents=True)

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass

server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{server.server_port}/"
fake = BytesIO()
doc = Canvas(fake)
doc.drawString(72, 740, "Documento ficticio para probar el formulario")
doc.save()
pdf = fake.getvalue()

def file(name, body=pdf, mime="application/pdf"):
    return {"name":name, "mimeType":mime, "buffer":body}

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM", "/usr/bin/chromium"), args=["--no-sandbox"])
    page = browser.new_page(viewport={"width":1860,"height":1440})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    hits = []
    def mock(route):
        req = route.request
        hits.append((req.method, req.headers["content-type"], req.post_data_buffer))
        route.fulfill(status=200, content_type="text/html", body="<p>Recepción de prueba simulada</p>")
    page.route("https://demopreludio.app.n8n.cloud/form-test/preludio-legal-radicar", mock)
    page.goto(url, wait_until="networkidle")
    page.screenshot(path=str(out/"escritorio.png"), full_page=True)
    page.locator("#petition").set_input_files(file("prueba.pdf"))
    page.locator("#lawyer").fill("   ")
    page.locator("#submit").click()
    assert "nombre" in page.locator("#status").inner_text()
    page.locator("#lawyer").fill("Abogada ficticia")
    page.locator("#petition").set_input_files(file("prueba.pdf", b"no es un PDF"))
    page.locator("#submit").click()
    assert "firma PDF" in page.locator("#status").inner_text()
    page.locator("#petition").set_input_files(file("excede.pdf", pdf.ljust(10_000_001, b" ")))
    page.locator("#submit").click()
    assert "10 MB" in page.locator("#status").inner_text()
    page.locator("#petition").set_input_files(file("p.pdf", pdf.ljust(8_000_000,b" ")))
    page.locator("#attachments").set_input_files(file("a.pdf", pdf.ljust(8_000_000,b" ")))
    page.locator("#submit").click()
    assert "15 MB" in page.locator("#status").inner_text()
    page.locator("#petition").set_input_files(file("prueba.pdf"))
    page.locator("#attachments").set_input_files([])
    page.locator("#submit").click()
    assert "no envió" in page.locator("#status").inner_text() and not hits
    page.goto(url + "?modo=n8n-test")
    page.locator("#petition").set_input_files(file("peticion.pdf"))
    page.locator("#attachments").set_input_files([file("anexo1.pdf"),file("anexo2.pdf")])
    page.locator("#lawyer").fill("Abogada ficticia")
    page.locator("#notes").fill("Observación ficticia.")
    page.locator("#submit").click()
    page.wait_for_url("https://demopreludio.app.n8n.cloud/form-test/preludio-legal-radicar")
    method, content, body = hits[-1]
    assert method == "POST" and content.startswith("multipart/form-data;")
    assert body.count(b'name="field-0"') == 1 and body.count(b'name="field-1"') == 2
    for name in [b'name="field-2"', b'name="field-3"', b'name="field-4"',b"Abogada ficticia","Observación ficticia.".encode()]:
        assert name in body
    page.goto(url + "?modo=n8n-test")
    page.locator("#petition").set_input_files(file("peticion.pdf"))
    page.locator("#lawyer").fill("Abogada ficticia")
    page.locator("#submit").click()
    page.wait_for_url("https://demopreludio.app.n8n.cloud/form-test/preludio-legal-radicar")
    assert b'name="field-1"' not in hits[-1][2]
    page.set_viewport_size({"width":390,"height":844})
    page.goto(url, wait_until="networkidle")
    assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
    page.screenshot(path=str(out/"movil.png"), full_page=True)
    assert not errors, errors
    browser.close()
    print("OK: desktop y móvil; nombre requerido, firma PDF, límites, simulación sin red, envío multipart simulado con/sin anexos.")
server.shutdown()
