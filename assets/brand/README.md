# Identidad de Soluciones

Evolución del sello anterior (escudo partido azul/dorado con letras en cuadrantes). Se conserva el escudo partido y los dos colores; los cuadrantes se resuelven en una sola **S** tallada por dos contraformas inclinadas, legible hasta 16 px.

## Archivos

| Uso | Fondo claro | Fondo oscuro |
| --- | --- | --- |
| Logotipo horizontal | `logo.svg` | `logo-oscuro.svg` |
| Logotipo a una tinta | `logo-tinta.svg` | `logo-blanco.svg` |
| Isotipo | `isotipo.svg`, `isotipo-tinta.svg` | `isotipo-oscuro.svg`, `isotipo-blanco.svg` |
| Animado (se reproduce una vez al cargar) | `logo-animado.svg` | `logo-animado-oscuro.svg` |
| Mapa de bits transparente | `png/logo.png`, `png/isotipo.png` | `png/logo-oscuro.png`, `png/isotipo-oscuro.png` |
| Favicon (se adapta al tema del navegador) | `favicon.svg` | |

Los textos están convertidos a trazos: no dependen de fuentes instaladas.

## Reglas

- **Color:** azul `#12233A` y dorado `#B4893F`; sobre azul se usan `#F1F2F4` y dorado claro `#D4B072`. El dorado es el único acento: el punto de la i y la mitad derecha del escudo.
- **Espacio libre:** como mínimo el ancho de un conector de la S (1/5 de la altura del isotipo) alrededor de la marca.
- **Tamaño mínimo:** isotipo 16 px; logotipo con descriptor 160 px de ancho; por debajo, use el logotipo sin descriptor (el de la barra superior de la aplicación).
- **No:** girar, sombrear, aplicar degradados, separar las mitades ni cambiar el dorado por otro color.

## Animación

Unos 1,6 s, una sola vez: las mitades se encuentran (0–0,6 s), las contraformas cortan la S desde lados opuestos (0,4–1 s), el nombre se descubre de izquierda a derecha (0,6–1,4 s), el descriptor sube (1–1,6 s) y el punto dorado cierra. Se desactiva con `prefers-reduced-motion`. En la aplicación, las mismas clases `sl-*` viven en `styles.css` y se activan con la clase `sl-anim` del SVG en línea.

Fuentes del logotipo: Source Serif 4 (nombre) y Public Sans (descriptor), ambas SIL OFL 1.1.
