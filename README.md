# Preludio Legal · Formulario de radicación

Proyecto estático sin dependencias en producción: `index.html`, `styles.css` (compartido con `/abogado`), un script pequeño para archivos y validación, la identidad de Soluciones en `assets/brand/` (ver su README) y dos fuentes autoalojadas (Public Sans y Source Serif 4, licencia SIL OFL 1.1) en `assets/`. El diseño de referencia vive en el lienzo de Claude Design del rediseño. No se guarda nada en el navegador. En la vista normal no se transmite información.

## Abrir localmente

Descomprime el ZIP y abre `index.html` para ver el diseño y la validación local. Alternativa: `python -m http.server 8080` en esta carpeta y abre http://localhost:8080/.

## Desplegar como proyecto aparte en Vercel

Sube esta carpeta a un repositorio privado nuevo, importa ese repositorio en Vercel y selecciona **Other** (sin framework, sin comando de compilación; raíz del proyecto). No reemplaces el proyecto de la landing. Mantén el acceso restringido cuando esté disponible en el plan; `noindex` no es un control de acceso. Esta versión es exclusivamente para documentos ficticios. No uses PDF reales en el formulario de prueba.

## Conectar y probar con la copia de n8n

1. Abre [Preludio Legal – Derechos de Petición Demo copy](https://demopreludio.app.n8n.cloud/workflow/0tQUup0blarvePfp), no el flujo original.
2. Haz clic en **Execute workflow**. n8n abre su formulario incorporado por diseño y arma el listener temporal del nodo **Recibir petición**. No lo envíes.
3. Abre la URL del proyecto nuevo con `?modo=n8n-test` (también funciona servido localmente). El formulario está configurado para enviar directamente mediante POST multipart a la **Test URL** observada en el nodo. No cambia la configuración de n8n ni necesita intermediar los PDF en Vercel.
4. Envíale una petición **ficticia con texto seleccionable y nuevo**, abogado de prueba y, si quieres, dos anexos ficticios. Confirma en la ejecución: **Recibir petición** recibió los binarios y el abogado; la validación pasó; **Analizar petición (IA)** se ejecutó; y la fila de prueba corresponde al envío. La respuesta inmediata de n8n solo es acuse de recepción, no aprobación, radicación confirmada ni confirmación de análisis.
5. Vuelve a activar la escucha y reenvía el mismo archivo para verificar que quede como duplicado y no invoque otra vez la IA. No borres ni modifiques el expediente previo para forzar el paso.

Contrato multipart del **Form Trigger**: `field-0` PDF principal, `field-1` anexos repetidos, `field-2` abogado, `field-3` observaciones, `field-4` campo oculto vacío (no se simula fecha desde la interfaz). El nodo sale con sus propios nombres configurados y la hora del envío. El navegador valida los límites y la firma básica; n8n sigue siendo responsable de extracción, contenido, deduplicación y validaciones del servidor.

La opción de redirección de respuesta en n8n se ejecuta **después de enviar**; no sustituye la pestaña que abre **Execute workflow**. Para el uso cotidiano, el formulario externo debe ser el punto de entrada y el workflow debe recibir el envío por una URL de producción debidamente protegida. Antes de activarla, confirmar el método de autenticación y la política de datos; no pongas credenciales o secretos en el HTML/JS. Este proyecto no usa la URL de producción ni publica workflows.

Referencias: [n8n Form Trigger](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.formtrigger/) · [Configuración estática de Vercel](https://vercel.com/docs/project-configuration).

## Pruebas

`node --check formulario.js` verifica la sintaxis y `node tests/logic.mjs` comprueba el contrato HTML y el controlador sin acceso a n8n. `python tests/smoke.py` requiere Python con Playwright y un Chromium disponible (variable `CHROMIUM`). Aplica la CSP de `vercel.json`, simula el host de producción e intercepta el webhook de n8n: comprueba el envío multipart con código de acceso sin crear expedientes ni invocar IA.
