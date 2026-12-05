const { createHmac, randomBytes, randomUUID } = require('node:crypto');
const path = '/abogado';
const reviewEnabled = () => process.env.PRELUDIO_REVIEW_ENABLED === 'true' && (process.env.VERCEL_ENV !== 'production' || process.env.PRELUDIO_PRODUCTION_AUTHORIZED === 'true');
const reviewPath = '/abogado/expedientes';
const cookie = '__Host-preludio_auth';
const ttl = 3600;
const script = "const field=document.getElementById('password'), toggle=document.getElementById('reveal'); if(field&&toggle){toggle.hidden=false;toggle.addEventListener('click',()=>{const show=field.type==='password';field.type=show?'text':'password';toggle.textContent=show?'Ocultar':'Mostrar';toggle.setAttribute('aria-pressed',String(show));});}";
const shell = (nonce, nav, main, view) => '<!doctype html><html lang="es-CO"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#12233a"><title>Acceso de abogados | Preludio Legal</title><link rel="icon" href="/assets/brand/favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="/styles.css?v=6"><script nonce="'+nonce+'" src="/avisos.js?v=1" defer></script><script nonce="'+nonce+'" type="module">'+script+'</script><header class="topbar"><div class="topbar-inner"><a class="lockup" href="/" aria-label="Soluciones, Preludio Legal: radicación"><svg class="brand-logo sl-anim" viewBox="0 0 262.52 72" role="img" aria-label="Soluciones: jurídicas, contables y tributarias"><defs><mask id="ui-cut" maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="72"><rect width="64" height="72" fill="#fff"/><path class="sl-cut sl-cut-1" d="M21.5 15.5L64 19V28L21.5 24.5A4.5 4.5 0 0 1 21.5 15.5Z" fill="#000"/><path class="sl-cut sl-cut-2" d="M0 37L42.5 40.5A4.5 4.5 0 0 1 42.5 49.5L0 46Z" fill="#000"/></mask><clipPath id="ui-l"><rect width="32" height="72"/></clipPath><clipPath id="ui-r"><rect x="31.5" width="32.5" height="72"/></clipPath></defs><g mask="url(#ui-cut)"><g clip-path="url(#ui-r)"><path class="sl-half-r" d="M14 4H50A10 10 0 0 1 60 14V36C60 54 46 64 32 70C18 64 4 54 4 36V14A10 10 0 0 1 14 4Z"/></g><g clip-path="url(#ui-l)"><path class="sl-half-l" d="M14 4H50A10 10 0 0 1 60 14V36C60 54 46 64 32 70C18 64 4 54 4 36V14A10 10 0 0 1 14 4Z"/></g></g><g transform="translate(80 38)"><path class="sl-word" d="M8.72 0.64Q6.65 0.64 4.83 0.06Q3.01 -0.52 1.57 -1.44L1.89 -7.57H2.64L4.64 -0.48L2.82 -1.55L2.77 -2.13Q3.86 -1.45 4.74 -1.04Q5.62 -0.63 6.55 -0.46Q7.48 -0.29 8.61 -0.29Q10.2 -0.29 11.46 -0.89Q12.72 -1.48 13.46 -2.7Q14.19 -3.92 14.19 -5.82Q14.19 -7.3 13.53 -8.31Q12.87 -9.33 11.77 -10.08Q10.67 -10.83 9.39 -11.45L8.07 -12.1Q6.58 -12.87 5.17 -13.84Q3.77 -14.81 2.89 -16.25Q2 -17.7 2 -19.87Q2 -22.13 3.04 -23.76Q4.08 -25.4 5.96 -26.3Q7.84 -27.2 10.29 -27.2Q12.25 -27.2 13.78 -26.68Q15.32 -26.16 16.42 -25.28L16.26 -19.42H15.52L13.41 -26.16L15.39 -25.36L15.49 -24.3Q14.23 -25.51 13.02 -25.89Q11.82 -26.27 10.4 -26.27Q8.97 -26.27 7.79 -25.74Q6.62 -25.2 5.91 -24.07Q5.19 -22.94 5.19 -21.17Q5.19 -19.73 5.86 -18.71Q6.53 -17.69 7.64 -16.94Q8.75 -16.2 10.03 -15.54L11.33 -14.89Q12.9 -14.1 14.33 -13.14Q15.76 -12.18 16.68 -10.75Q17.6 -9.32 17.6 -7.06Q17.6 -4.78 16.62 -3.04Q15.64 -1.29 13.67 -0.33Q11.7 0.64 8.72 0.64ZM30.05 0.53Q27.52 0.53 25.55 -0.6Q23.59 -1.73 22.46 -3.87Q21.34 -6.01 21.34 -9.04Q21.34 -12.07 22.5 -14.23Q23.67 -16.4 25.64 -17.56Q27.61 -18.72 30.05 -18.72Q32.59 -18.72 34.55 -17.59Q36.51 -16.45 37.64 -14.33Q38.77 -12.2 38.77 -9.15Q38.77 -6.16 37.59 -3.97Q36.41 -1.79 34.43 -0.63Q32.46 0.53 30.05 0.53ZM30.05 -0.4Q31.44 -0.4 32.44 -1.32Q33.44 -2.24 33.98 -4.18Q34.51 -6.11 34.51 -9.15Q34.51 -12.2 33.98 -14.09Q33.44 -15.98 32.44 -16.89Q31.44 -17.79 30.05 -17.79Q28.66 -17.79 27.65 -16.87Q26.63 -15.94 26.1 -14.01Q25.56 -12.08 25.56 -9.04Q25.56 -6.03 26.1 -4.11Q26.63 -2.2 27.65 -1.3Q28.66 -0.4 30.05 -0.4ZM41.4 0V-0.75L45.03 -1.28H46.81L50.36 -0.75V0H41.4ZM43.83 0Q43.93 -0.97 43.95 -2.46Q43.98 -3.95 44 -5.53Q44.02 -7.12 44.02 -8.43V-26.55L41.24 -27.22V-27.86L47.66 -29.51L48.09 -29.14L47.93 -21.74V-8.43Q47.93 -7.12 47.95 -5.53Q47.97 -3.95 48.01 -2.46Q48.05 -0.97 48.11 0H43.83ZM59.47 0.53Q57.15 0.53 55.84 -0.88Q54.52 -2.29 54.54 -5.52L54.62 -17.04L55.6 -15.87L52.13 -16.59V-17.28L58.21 -18.72L58.63 -18.37L58.47 -13.2V-5.63Q58.47 -3.43 59.18 -2.66Q59.89 -1.89 61.36 -1.89Q62.17 -1.89 63 -2.2Q63.83 -2.5 64.69 -3.14Q65.55 -3.78 66.4 -4.72L66.62 -3.6H66.3Q65.54 -2.5 64.48 -1.54Q63.43 -0.59 62.18 -0.03Q60.92 0.53 59.47 0.53ZM65.93 0.45V-3.44V-3.55V-16.07L63.34 -16.59V-17.28L69.57 -18.72L69.99 -18.37L69.83 -13.2V-1.11L72.21 -0.75V0L65.93 0.45ZM83.19 0.53Q80.75 0.53 78.84 -0.55Q76.93 -1.64 75.85 -3.74Q74.76 -5.84 74.76 -8.85Q74.76 -12.08 76.01 -14.28Q77.27 -16.48 79.32 -17.6Q81.37 -18.72 83.81 -18.72Q85.57 -18.72 86.86 -18.11Q88.14 -17.49 88.91 -16.43Q89.68 -15.37 89.84 -14.05Q89.7 -13.26 89.24 -12.86Q88.79 -12.46 87.99 -12.46Q87.2 -12.46 86.61 -13.02Q86.02 -13.59 85.86 -14.88L85.32 -17.94L86.9 -16.82Q86.22 -17.43 85.47 -17.59Q84.71 -17.76 84.02 -17.76Q82.49 -17.76 81.32 -16.77Q80.16 -15.78 79.52 -13.97Q78.88 -12.16 78.88 -9.65Q78.88 -7.44 79.53 -5.67Q80.18 -3.9 81.46 -2.9Q82.75 -1.89 84.67 -1.89Q85.71 -1.89 86.57 -2.18Q87.42 -2.48 88.14 -3.02Q88.85 -3.57 89.45 -4.32L90.02 -3.92Q89.32 -2.39 88.3 -1.4Q87.28 -0.41 86 0.06Q84.72 0.53 83.19 0.53ZM92.52 0V-0.75L96.15 -1.28H97.93L101.48 -0.75V0H92.52ZM94.95 0Q95.05 -0.97 95.07 -2.46Q95.1 -3.95 95.12 -5.54Q95.14 -7.12 95.14 -8.43V-9.97Q95.14 -11.75 95.13 -12.97Q95.11 -14.2 95.03 -15.49L92.36 -16.16V-16.8L98.78 -18.72L99.21 -18.35L99.05 -13.2V-8.43Q99.05 -7.13 99.07 -5.54Q99.09 -3.95 99.13 -2.46Q99.17 -0.97 99.23 0H94.95ZM112.77 0.53Q110.24 0.53 108.27 -0.6Q106.31 -1.73 105.18 -3.87Q104.06 -6.01 104.06 -9.04Q104.06 -12.07 105.22 -14.23Q106.39 -16.4 108.36 -17.56Q110.33 -18.72 112.77 -18.72Q115.31 -18.72 117.27 -17.59Q119.23 -16.45 120.36 -14.33Q121.49 -12.2 121.49 -9.15Q121.49 -6.16 120.31 -3.97Q119.13 -1.79 117.15 -0.63Q115.18 0.53 112.77 0.53ZM112.77 -0.4Q114.16 -0.4 115.16 -1.32Q116.16 -2.24 116.7 -4.18Q117.23 -6.11 117.23 -9.15Q117.23 -12.2 116.7 -14.09Q116.16 -15.98 115.16 -16.89Q114.16 -17.79 112.77 -17.79Q111.38 -17.79 110.37 -16.87Q109.35 -15.94 108.82 -14.01Q108.28 -12.08 108.28 -9.04Q108.28 -6.03 108.82 -4.11Q109.35 -2.2 110.37 -1.3Q111.38 -0.4 112.77 -0.4ZM124.44 0V-0.75L128.07 -1.28H129.85L133.4 -0.75V0H124.44ZM126.87 0Q126.97 -0.97 126.99 -2.46Q127.02 -3.95 127.04 -5.53Q127.06 -7.12 127.06 -8.43V-9.98Q127.06 -11.16 127.05 -12.09Q127.03 -13.02 127.01 -13.83Q126.99 -14.65 126.95 -15.49L124.28 -16.16V-16.8L130.54 -18.72L130.97 -18.35V-14.48V-14.4V-8.43Q130.97 -7.12 130.99 -5.53Q131.01 -3.95 131.05 -2.46Q131.09 -0.97 131.15 0H126.87ZM135.86 0V-0.75L139.43 -1.28H141.18L144.76 -0.75V0H135.86ZM138.21 0Q138.3 -0.97 138.33 -2.46Q138.37 -3.95 138.38 -5.53Q138.39 -7.12 138.39 -8.43V-12.4Q138.39 -14.64 137.73 -15.44Q137.06 -16.24 135.56 -16.24Q134.71 -16.24 133.83 -15.92Q132.96 -15.6 132.1 -14.98Q131.24 -14.36 130.36 -13.5L130.14 -14.27H130.41Q131.29 -15.54 132.39 -16.55Q133.49 -17.56 134.79 -18.14Q136.09 -18.72 137.5 -18.72Q139.78 -18.72 141.05 -17.28Q142.33 -15.84 142.33 -12.46V-8.43Q142.33 -7.12 142.35 -5.53Q142.37 -3.95 142.41 -2.46Q142.45 -0.97 142.51 0H138.21ZM155.91 0.53Q153.56 0.53 151.64 -0.57Q149.72 -1.67 148.6 -3.74Q147.48 -5.81 147.48 -8.75Q147.48 -11.89 148.65 -14.11Q149.83 -16.33 151.73 -17.52Q153.63 -18.72 155.83 -18.72Q157.88 -18.72 159.45 -17.85Q161.02 -16.97 161.9 -15.42Q162.78 -13.87 162.78 -11.79Q162.78 -11.16 162.74 -10.73Q162.69 -10.29 162.57 -9.87H149.02V-10.8H156.85Q158.22 -10.8 158.75 -11.33Q159.27 -11.85 159.27 -13.14Q159.27 -14.66 158.86 -15.68Q158.44 -16.7 157.68 -17.23Q156.92 -17.76 155.88 -17.76Q154.78 -17.76 153.79 -16.97Q152.79 -16.17 152.18 -14.38Q151.58 -12.58 151.58 -9.57Q151.58 -7.14 152.34 -5.42Q153.1 -3.7 154.42 -2.8Q155.74 -1.89 157.42 -1.89Q159.02 -1.89 160.22 -2.56Q161.41 -3.22 162.3 -4.32L162.88 -3.92Q162.17 -2.36 161.1 -1.39Q160.02 -0.41 158.72 0.06Q157.41 0.53 155.91 0.53ZM172.13 0.53Q170.43 0.53 169.12 0.15Q167.82 -0.24 166.44 -0.99L166.67 -5.97H167.34L169.2 -0.64H167.84V-1.41Q168.83 -0.88 169.77 -0.6Q170.72 -0.32 172.11 -0.32Q173.35 -0.32 174.19 -0.75Q175.03 -1.19 175.47 -1.94Q175.91 -2.7 175.91 -3.63Q175.91 -5.19 174.81 -5.96Q173.71 -6.74 172.23 -7.36L171.11 -7.84Q169.99 -8.34 168.94 -8.98Q167.9 -9.62 167.23 -10.62Q166.56 -11.63 166.56 -13.2Q166.56 -14.79 167.28 -16.03Q168 -17.27 169.43 -17.99Q170.85 -18.72 172.99 -18.72Q174.5 -18.72 175.7 -18.37Q176.9 -18.01 178.08 -17.33L177.93 -12.69H177.24L175.43 -17.65H176.94V-16.53Q176.05 -17.24 175.13 -17.54Q174.2 -17.84 172.99 -17.84Q171.32 -17.84 170.4 -17.01Q169.49 -16.18 169.49 -14.85Q169.49 -13.33 170.57 -12.54Q171.65 -11.74 173.1 -11.11L174.22 -10.63Q175.41 -10.13 176.5 -9.49Q177.6 -8.86 178.29 -7.84Q178.98 -6.82 178.98 -5.2Q178.98 -3.47 178.2 -2.18Q177.41 -0.89 175.88 -0.18Q174.35 0.53 172.13 0.53Z"/><rect class="sl-tittle" x="76.3" y="-27.16" width="5.23" height="5.23"/><g transform="translate(1 22)"><path class="sl-desc" d="M1.8 0.11Q1.37 0.11 0.98 0.02Q0.58 -0.07 0.43 -0.12L0.5 -1.28Q0.67 -1.23 0.9 -1.14Q1.13 -1.06 1.45 -1.06Q2.02 -1.06 2.23 -1.37Q2.43 -1.68 2.43 -2.4V-8.31H3.67V-2.06Q3.67 -1.36 3.51 -0.87Q3.35 -0.39 2.95 -0.14Q2.55 0.11 1.8 0.11ZM7.64 0.11Q7.19 0.11 6.79 -0.02Q6.38 -0.15 6.06 -0.4Q5.74 -0.65 5.55 -1.02Q5.37 -1.4 5.37 -1.89V-5.95H6.6V-2.02Q6.6 -1.49 6.93 -1.16Q7.27 -0.82 7.94 -0.82Q8.55 -0.82 8.92 -1.14Q9.29 -1.46 9.29 -2.08V-5.95H10.51V0H9.55L9.42 -1.15Q9.31 -0.68 9.05 -0.4Q8.78 -0.13 8.41 -0Q8.05 0.12 7.64 0.11ZM12.36 0V-5.95H13.54V-4.73Q13.68 -5.16 13.95 -5.46Q14.22 -5.76 14.58 -5.91Q14.93 -6.06 15.33 -6.06Q15.45 -6.06 15.56 -6.05Q15.67 -6.03 15.73 -6V-4.81Q15.65 -4.85 15.54 -4.86Q15.42 -4.87 15.34 -4.87Q14.94 -4.9 14.62 -4.84Q14.3 -4.77 14.07 -4.61Q13.84 -4.44 13.71 -4.19Q13.59 -3.93 13.59 -3.58V0H12.36ZM17.03 0V-5.95H18.22V0H17.03ZM18.04 -6.64 17.17 -6.65 17.94 -8.31H19.24L18.04 -6.64ZM22.19 0.11Q21.02 0.11 20.35 -0.69Q19.67 -1.49 19.67 -3Q19.67 -3.93 19.94 -4.62Q20.21 -5.3 20.75 -5.68Q21.29 -6.06 22.08 -6.06Q22.48 -6.06 22.8 -5.96Q23.11 -5.86 23.35 -5.71Q23.59 -5.55 23.75 -5.38Q23.91 -5.2 23.99 -5.04V-8.54H25.23V0H24.3L24.17 -1.22Q24.11 -1.02 23.97 -0.8Q23.84 -0.57 23.62 -0.36Q23.39 -0.15 23.04 -0.02Q22.69 0.11 22.19 0.11ZM22.43 -0.81Q23.25 -0.81 23.62 -1.33Q23.99 -1.85 23.99 -3.04Q23.98 -3.71 23.82 -4.18Q23.66 -4.64 23.33 -4.88Q22.99 -5.13 22.45 -5.13Q21.76 -5.13 21.33 -4.63Q20.9 -4.14 20.9 -3.04Q20.9 -1.96 21.29 -1.39Q21.69 -0.81 22.43 -0.81ZM27.11 0V-5.95H28.29V0H27.11ZM27.08 -7.09V-8.31H28.31V-7.09H27.08ZM32.54 0.11Q31.73 0.11 31.11 -0.24Q30.48 -0.59 30.12 -1.28Q29.77 -1.96 29.77 -2.95Q29.77 -3.88 30.1 -4.58Q30.43 -5.28 31.05 -5.67Q31.67 -6.06 32.54 -6.06Q33.21 -6.06 33.73 -5.8Q34.25 -5.54 34.57 -5.07Q34.89 -4.6 34.96 -3.98H33.9Q33.85 -4.28 33.68 -4.53Q33.51 -4.78 33.22 -4.94Q32.94 -5.09 32.55 -5.09Q31.83 -5.09 31.39 -4.57Q30.94 -4.04 30.94 -2.96Q30.94 -1.97 31.36 -1.39Q31.77 -0.8 32.57 -0.8Q32.96 -0.8 33.24 -0.96Q33.52 -1.12 33.69 -1.37Q33.86 -1.63 33.91 -1.9H34.95Q34.89 -1.3 34.56 -0.84Q34.24 -0.39 33.72 -0.14Q33.2 0.11 32.54 0.11ZM38.1 0.11Q37.53 0.11 37.08 -0.09Q36.64 -0.3 36.39 -0.69Q36.13 -1.08 36.13 -1.63Q36.13 -2.62 36.83 -3.11Q37.53 -3.6 39.07 -3.63L40.05 -3.66V-4.09Q40.05 -4.6 39.74 -4.89Q39.44 -5.19 38.8 -5.18Q38.33 -5.18 37.96 -4.96Q37.58 -4.74 37.47 -4.24H36.4Q36.44 -4.84 36.75 -5.24Q37.05 -5.65 37.59 -5.85Q38.14 -6.06 38.86 -6.06Q39.67 -6.06 40.2 -5.84Q40.72 -5.62 40.98 -5.19Q41.23 -4.77 41.23 -4.16V0H40.19L40.09 -1.09Q39.76 -0.41 39.25 -0.15Q38.74 0.11 38.1 0.11ZM38.49 -0.74Q38.77 -0.74 39.05 -0.84Q39.32 -0.95 39.55 -1.12Q39.77 -1.3 39.91 -1.51Q40.04 -1.73 40.05 -1.96V-2.94L39.24 -2.93Q38.63 -2.92 38.2 -2.8Q37.77 -2.68 37.54 -2.43Q37.32 -2.17 37.32 -1.75Q37.32 -1.28 37.65 -1.01Q37.98 -0.74 38.49 -0.74ZM45.08 0.11Q44.46 0.11 43.91 -0.08Q43.37 -0.28 43.01 -0.7Q42.64 -1.11 42.55 -1.77H43.65Q43.73 -1.43 43.93 -1.21Q44.14 -0.99 44.44 -0.88Q44.74 -0.77 45.07 -0.77Q45.64 -0.77 45.99 -0.98Q46.34 -1.19 46.34 -1.61Q46.34 -1.92 46.15 -2.1Q45.96 -2.28 45.56 -2.37L44.37 -2.65Q43.64 -2.82 43.19 -3.2Q42.75 -3.57 42.75 -4.26Q42.74 -4.78 43.01 -5.19Q43.27 -5.59 43.79 -5.83Q44.31 -6.06 45.07 -6.06Q46.08 -6.06 46.69 -5.61Q47.3 -5.16 47.33 -4.31H46.26Q46.2 -4.72 45.89 -4.95Q45.58 -5.19 45.06 -5.19Q44.53 -5.19 44.19 -4.98Q43.86 -4.77 43.86 -4.34Q43.86 -4.04 44.11 -3.87Q44.35 -3.7 44.84 -3.59L45.97 -3.31Q46.41 -3.2 46.69 -3.01Q46.97 -2.83 47.13 -2.6Q47.29 -2.37 47.36 -2.13Q47.42 -1.89 47.42 -1.68Q47.42 -1.12 47.14 -0.72Q46.86 -0.32 46.33 -0.1Q45.81 0.11 45.08 0.11ZM48.54 1.49 49.19 0.03 48.67 -0.01V-1.37H50.09V-0.18L49.07 1.49H48.54ZM56.97 0.11Q56.16 0.11 55.54 -0.24Q54.91 -0.59 54.56 -1.28Q54.2 -1.96 54.2 -2.95Q54.2 -3.88 54.53 -4.58Q54.86 -5.28 55.48 -5.67Q56.1 -6.06 56.97 -6.06Q57.64 -6.06 58.16 -5.8Q58.68 -5.54 59 -5.07Q59.33 -4.6 59.4 -3.98H58.33Q58.28 -4.28 58.11 -4.53Q57.94 -4.78 57.66 -4.94Q57.37 -5.09 56.98 -5.09Q56.26 -5.09 55.82 -4.57Q55.37 -4.04 55.37 -2.96Q55.37 -1.97 55.79 -1.39Q56.2 -0.8 57 -0.8Q57.39 -0.8 57.67 -0.96Q57.95 -1.12 58.12 -1.37Q58.29 -1.63 58.34 -1.9H59.38Q59.32 -1.3 58.99 -0.84Q58.67 -0.39 58.15 -0.14Q57.63 0.11 56.97 0.11ZM63.31 0.11Q62.47 0.11 61.85 -0.24Q61.23 -0.6 60.89 -1.29Q60.54 -1.97 60.54 -2.95Q60.54 -3.88 60.87 -4.58Q61.2 -5.28 61.82 -5.67Q62.44 -6.06 63.31 -6.06Q64.15 -6.06 64.77 -5.69Q65.38 -5.33 65.72 -4.63Q66.06 -3.94 66.06 -2.95Q66.06 -2.04 65.74 -1.35Q65.43 -0.66 64.82 -0.27Q64.2 0.11 63.31 0.11ZM63.31 -0.83Q63.82 -0.83 64.16 -1.1Q64.51 -1.37 64.68 -1.85Q64.85 -2.34 64.85 -2.98Q64.85 -3.57 64.7 -4.06Q64.54 -4.54 64.21 -4.83Q63.87 -5.12 63.31 -5.12Q62.8 -5.12 62.45 -4.85Q62.11 -4.59 61.93 -4.11Q61.76 -3.63 61.76 -2.98Q61.76 -2.4 61.91 -1.91Q62.07 -1.42 62.41 -1.13Q62.76 -0.83 63.31 -0.83ZM67.52 0V-5.95H68.72V-5.09Q68.86 -5.33 69.11 -5.54Q69.35 -5.76 69.71 -5.89Q70.07 -6.02 70.54 -6.02Q71.1 -6.02 71.58 -5.8Q72.05 -5.58 72.34 -5.11Q72.62 -4.64 72.62 -3.9V0H71.39V-3.76Q71.39 -4.4 71.05 -4.71Q70.7 -5.02 70.17 -5.02Q69.8 -5.02 69.48 -4.9Q69.15 -4.78 68.95 -4.54Q68.75 -4.3 68.75 -3.93V0H67.52ZM76.37 0.04Q75.71 0.04 75.34 -0.14Q74.98 -0.32 74.84 -0.65Q74.7 -0.99 74.7 -1.46V-5.06H73.73V-5.95H74.73L75.03 -7.69H75.93V-5.95H77.26V-5.06H75.93L75.93 -1.51Q75.93 -1.22 75.99 -1.08Q76.06 -0.95 76.2 -0.91Q76.35 -0.87 76.6 -0.87H77.29V-0.07Q77.18 -0.03 76.95 0.01Q76.73 0.04 76.37 0.04ZM80.42 0.11Q79.84 0.11 79.4 -0.09Q78.95 -0.3 78.7 -0.69Q78.45 -1.08 78.45 -1.63Q78.45 -2.62 79.15 -3.11Q79.85 -3.6 81.39 -3.63L82.36 -3.66V-4.09Q82.36 -4.6 82.06 -4.89Q81.75 -5.19 81.12 -5.18Q80.64 -5.18 80.27 -4.96Q79.9 -4.74 79.78 -4.24H78.72Q78.75 -4.84 79.06 -5.24Q79.37 -5.65 79.91 -5.85Q80.45 -6.06 81.18 -6.06Q81.99 -6.06 82.51 -5.84Q83.04 -5.62 83.29 -5.19Q83.55 -4.77 83.55 -4.16V0H82.5L82.41 -1.09Q82.08 -0.41 81.56 -0.15Q81.05 0.11 80.42 0.11ZM80.81 -0.74Q81.09 -0.74 81.36 -0.84Q81.64 -0.95 81.86 -1.12Q82.09 -1.3 82.22 -1.51Q82.36 -1.73 82.36 -1.96V-2.94L81.56 -2.93Q80.94 -2.92 80.51 -2.8Q80.08 -2.68 79.86 -2.43Q79.63 -2.17 79.63 -1.75Q79.63 -1.28 79.96 -1.01Q80.29 -0.74 80.81 -0.74ZM88.28 0.11Q87.78 0.11 87.43 -0.02Q87.08 -0.15 86.85 -0.36Q86.62 -0.57 86.49 -0.8Q86.36 -1.02 86.3 -1.22L86.16 0H85.24V-8.54H86.48V-5.04Q86.56 -5.2 86.72 -5.38Q86.88 -5.55 87.12 -5.71Q87.35 -5.86 87.67 -5.96Q87.99 -6.06 88.38 -6.06Q89.5 -6.06 90.15 -5.28Q90.8 -4.5 90.8 -3Q90.8 -2.06 90.51 -1.36Q90.23 -0.66 89.67 -0.27Q89.11 0.11 88.28 0.11ZM88.04 -0.81Q88.71 -0.81 89.14 -1.34Q89.57 -1.87 89.57 -3.04Q89.57 -4.05 89.17 -4.59Q88.77 -5.13 88.02 -5.13Q87.48 -5.13 87.14 -4.88Q86.8 -4.64 86.64 -4.18Q86.48 -3.71 86.48 -3.04Q86.48 -1.85 86.85 -1.33Q87.21 -0.81 88.04 -0.81ZM93.86 0.08Q93.33 0.08 93.01 -0.06Q92.69 -0.2 92.53 -0.43Q92.36 -0.66 92.31 -0.96Q92.25 -1.25 92.25 -1.57V-8.54H93.46V-1.7Q93.46 -1.28 93.63 -1.06Q93.8 -0.84 94.13 -0.82L94.44 -0.81V-0.03Q94.3 0.02 94.15 0.05Q93.99 0.08 93.86 0.08ZM98.2 0.11Q97.36 0.11 96.72 -0.25Q96.07 -0.61 95.71 -1.29Q95.35 -1.97 95.35 -2.91Q95.35 -3.84 95.68 -4.55Q96.01 -5.26 96.63 -5.66Q97.25 -6.06 98.12 -6.06Q98.98 -6.06 99.57 -5.69Q100.16 -5.33 100.47 -4.66Q100.77 -3.99 100.77 -3.09V-2.69H96.59Q96.59 -2.15 96.76 -1.73Q96.94 -1.31 97.29 -1.06Q97.65 -0.82 98.18 -0.82Q98.71 -0.82 99.1 -1.06Q99.49 -1.3 99.6 -1.78H100.74Q100.64 -1.17 100.26 -0.74Q99.87 -0.32 99.33 -0.1Q98.79 0.11 98.2 0.11ZM96.59 -3.48H99.6Q99.6 -3.95 99.44 -4.33Q99.28 -4.71 98.95 -4.93Q98.62 -5.16 98.12 -5.16Q97.61 -5.16 97.27 -4.91Q96.93 -4.66 96.76 -4.28Q96.59 -3.89 96.59 -3.48ZM104.47 0.11Q103.85 0.11 103.31 -0.08Q102.76 -0.28 102.4 -0.7Q102.03 -1.11 101.94 -1.77H103.04Q103.12 -1.43 103.32 -1.21Q103.53 -0.99 103.83 -0.88Q104.13 -0.77 104.46 -0.77Q105.03 -0.77 105.38 -0.98Q105.73 -1.19 105.73 -1.61Q105.73 -1.92 105.54 -2.1Q105.35 -2.28 104.95 -2.37L103.77 -2.65Q103.03 -2.82 102.59 -3.2Q102.14 -3.57 102.14 -4.26Q102.14 -4.78 102.4 -5.19Q102.66 -5.59 103.18 -5.83Q103.7 -6.06 104.47 -6.06Q105.47 -6.06 106.08 -5.61Q106.69 -5.16 106.72 -4.31H105.65Q105.59 -4.72 105.28 -4.95Q104.97 -5.19 104.45 -5.19Q103.92 -5.19 103.59 -4.98Q103.25 -4.77 103.25 -4.34Q103.25 -4.04 103.5 -3.87Q103.74 -3.7 104.23 -3.59L105.36 -3.31Q105.8 -3.2 106.08 -3.01Q106.36 -2.83 106.52 -2.6Q106.68 -2.37 106.75 -2.13Q106.82 -1.89 106.82 -1.68Q106.82 -1.12 106.53 -0.72Q106.25 -0.32 105.72 -0.1Q105.2 0.11 104.47 0.11ZM111.68 1.9Q111.13 1.9 110.92 1.82Q110.71 1.74 110.71 1.74V0.94L111.31 0.96Q111.66 0.97 111.88 0.91Q112.1 0.85 112.23 0.76Q112.36 0.66 112.43 0.54Q112.5 0.42 112.54 0.33L112.72 -0.17L110.4 -5.95H111.63L113.3 -1.55L114.96 -5.95H116.16L113.68 0.33Q113.43 0.95 113.13 1.29Q112.83 1.63 112.46 1.77Q112.1 1.9 111.68 1.9ZM122.43 0.04Q121.77 0.04 121.41 -0.14Q121.04 -0.32 120.9 -0.65Q120.76 -0.99 120.76 -1.46V-5.06H119.79V-5.95H120.79L121.1 -7.69H121.99V-5.95H123.32V-5.06H121.99L121.99 -1.51Q121.99 -1.22 122.06 -1.08Q122.12 -0.95 122.27 -0.91Q122.41 -0.87 122.67 -0.87H123.36V-0.07Q123.24 -0.03 123.02 0.01Q122.79 0.04 122.43 0.04ZM124.82 0V-5.95H126V-4.73Q126.15 -5.16 126.42 -5.46Q126.69 -5.76 127.04 -5.91Q127.39 -6.06 127.79 -6.06Q127.91 -6.06 128.02 -6.05Q128.13 -6.03 128.19 -6V-4.81Q128.12 -4.85 128 -4.86Q127.88 -4.87 127.8 -4.87Q127.41 -4.9 127.08 -4.84Q126.76 -4.77 126.53 -4.61Q126.3 -4.44 126.18 -4.19Q126.05 -3.93 126.05 -3.58V0H124.82ZM129.52 0V-5.95H130.71V0H129.52ZM129.5 -7.09V-8.31H130.73V-7.09H129.5ZM135.62 0.11Q135.12 0.11 134.77 -0.02Q134.42 -0.15 134.19 -0.36Q133.96 -0.57 133.83 -0.8Q133.7 -1.02 133.64 -1.22L133.5 0H132.58V-8.54H133.82V-5.04Q133.9 -5.2 134.06 -5.38Q134.22 -5.55 134.46 -5.71Q134.69 -5.86 135.01 -5.96Q135.33 -6.06 135.72 -6.06Q136.84 -6.06 137.49 -5.28Q138.14 -4.5 138.14 -3Q138.14 -2.06 137.85 -1.36Q137.57 -0.66 137.01 -0.27Q136.45 0.11 135.62 0.11ZM135.38 -0.81Q136.05 -0.81 136.48 -1.34Q136.91 -1.87 136.91 -3.04Q136.91 -4.05 136.51 -4.59Q136.11 -5.13 135.36 -5.13Q134.82 -5.13 134.48 -4.88Q134.14 -4.64 133.98 -4.18Q133.82 -3.71 133.82 -3.04Q133.82 -1.85 134.19 -1.33Q134.55 -0.81 135.38 -0.81ZM141.76 0.11Q141.31 0.11 140.9 -0.02Q140.49 -0.15 140.17 -0.4Q139.85 -0.65 139.67 -1.02Q139.48 -1.4 139.48 -1.89V-5.95H140.71V-2.02Q140.71 -1.49 141.05 -1.16Q141.38 -0.82 142.05 -0.82Q142.66 -0.82 143.03 -1.14Q143.4 -1.46 143.4 -2.08V-5.95H144.63V0H143.67L143.53 -1.15Q143.43 -0.68 143.16 -0.4Q142.89 -0.13 142.53 -0Q142.16 0.12 141.76 0.11ZM148.69 0.04Q148.03 0.04 147.67 -0.14Q147.3 -0.32 147.16 -0.65Q147.02 -0.99 147.02 -1.46V-5.06H146.05V-5.95H147.05L147.36 -7.69H148.25V-5.95H149.59V-5.06H148.25L148.26 -1.51Q148.26 -1.22 148.32 -1.08Q148.38 -0.95 148.53 -0.91Q148.67 -0.87 148.93 -0.87H149.62V-0.07Q149.5 -0.03 149.28 0.01Q149.05 0.04 148.69 0.04ZM152.74 0.11Q152.17 0.11 151.72 -0.09Q151.28 -0.3 151.02 -0.69Q150.77 -1.08 150.77 -1.63Q150.77 -2.62 151.47 -3.11Q152.17 -3.6 153.71 -3.63L154.68 -3.66V-4.09Q154.68 -4.6 154.38 -4.89Q154.08 -5.19 153.44 -5.18Q152.97 -5.18 152.59 -4.96Q152.22 -4.74 152.11 -4.24H151.04Q151.08 -4.84 151.38 -5.24Q151.69 -5.65 152.23 -5.85Q152.77 -6.06 153.5 -6.06Q154.31 -6.06 154.84 -5.84Q155.36 -5.62 155.62 -5.19Q155.87 -4.77 155.87 -4.16V0H154.83L154.73 -1.09Q154.4 -0.41 153.89 -0.15Q153.38 0.11 152.74 0.11ZM153.13 -0.74Q153.41 -0.74 153.68 -0.84Q153.96 -0.95 154.18 -1.12Q154.41 -1.3 154.55 -1.51Q154.68 -1.73 154.68 -1.96V-2.94L153.88 -2.93Q153.27 -2.92 152.84 -2.8Q152.41 -2.68 152.18 -2.43Q151.95 -2.17 151.95 -1.75Q151.95 -1.28 152.29 -1.01Q152.62 -0.74 153.13 -0.74ZM157.56 0V-5.95H158.74V-4.73Q158.89 -5.16 159.16 -5.46Q159.43 -5.76 159.78 -5.91Q160.13 -6.06 160.53 -6.06Q160.65 -6.06 160.76 -6.05Q160.87 -6.03 160.93 -6V-4.81Q160.86 -4.85 160.74 -4.86Q160.62 -4.87 160.54 -4.87Q160.15 -4.9 159.83 -4.84Q159.5 -4.77 159.27 -4.61Q159.04 -4.44 158.92 -4.19Q158.79 -3.93 158.79 -3.58V0H157.56ZM162.27 0V-5.95H163.45V0H162.27ZM162.24 -7.09V-8.31H163.47V-7.09H162.24ZM166.95 0.11Q166.38 0.11 165.93 -0.09Q165.48 -0.3 165.23 -0.69Q164.98 -1.08 164.98 -1.63Q164.98 -2.62 165.68 -3.11Q166.38 -3.6 167.92 -3.63L168.89 -3.66V-4.09Q168.89 -4.6 168.59 -4.89Q168.29 -5.19 167.65 -5.18Q167.18 -5.18 166.8 -4.96Q166.43 -4.74 166.31 -4.24H165.25Q165.29 -4.84 165.59 -5.24Q165.9 -5.65 166.44 -5.85Q166.98 -6.06 167.71 -6.06Q168.52 -6.06 169.04 -5.84Q169.57 -5.62 169.82 -5.19Q170.08 -4.77 170.08 -4.16V0H169.03L168.94 -1.09Q168.61 -0.41 168.1 -0.15Q167.59 0.11 166.95 0.11ZM167.34 -0.74Q167.62 -0.74 167.89 -0.84Q168.17 -0.95 168.39 -1.12Q168.62 -1.3 168.75 -1.51Q168.89 -1.73 168.89 -1.96V-2.94L168.09 -2.93Q167.48 -2.92 167.05 -2.8Q166.62 -2.68 166.39 -2.43Q166.16 -2.17 166.16 -1.75Q166.16 -1.28 166.49 -1.01Q166.83 -0.74 167.34 -0.74ZM173.92 0.11Q173.3 0.11 172.76 -0.08Q172.22 -0.28 171.85 -0.7Q171.49 -1.11 171.39 -1.77H172.49Q172.57 -1.43 172.78 -1.21Q172.99 -0.99 173.28 -0.88Q173.58 -0.77 173.92 -0.77Q174.49 -0.77 174.83 -0.98Q175.18 -1.19 175.18 -1.61Q175.18 -1.92 174.99 -2.1Q174.81 -2.28 174.4 -2.37L173.22 -2.65Q172.48 -2.82 172.04 -3.2Q171.6 -3.57 171.59 -4.26Q171.59 -4.78 171.85 -5.19Q172.11 -5.59 172.63 -5.83Q173.15 -6.06 173.92 -6.06Q174.93 -6.06 175.54 -5.61Q176.15 -5.16 176.17 -4.31H175.11Q175.05 -4.72 174.73 -4.95Q174.42 -5.19 173.91 -5.19Q173.38 -5.19 173.04 -4.98Q172.7 -4.77 172.7 -4.34Q172.7 -4.04 172.95 -3.87Q173.2 -3.7 173.69 -3.59L174.82 -3.31Q175.25 -3.2 175.54 -3.01Q175.82 -2.83 175.98 -2.6Q176.14 -2.37 176.2 -2.13Q176.27 -1.89 176.27 -1.68Q176.27 -1.12 175.99 -0.72Q175.7 -0.32 175.18 -0.1Q174.65 0.11 173.92 0.11Z"/></g></g></svg><span class="lockup-divider" aria-hidden="true"></span><span class="lockup-product">Preludio Legal</span></a><nav class="topnav" aria-label="Sesión">'+nav+'</nav></div></header><main class="'+main+'">'+view+'</main></html>';
const page = (nonce, view) => view === signedIn ? shell(nonce, signedInNav, 'page', view) : shell(nonce, '<a class="link" href="/">Radicar una petición</a>', 'page auth', view);
const login = (notice, disabled) => {
  const wrong = notice.startsWith(invalid);
  const aria = wrong ? ' aria-invalid="true"' : '';
  return '<div class="auth-column"><h1 class="page-title" id="titulo">Acceso de abogados</h1><p class="lead">Inicie sesión para revisar los borradores de respuesta a derechos de petición.</p><form class="panel auth-form" action="/abogado" method="post" aria-labelledby="titulo" data-cargando="Ingresando…">'+(notice?'<p class="status '+(notice===unavailable?'warn':'error')+'" role="alert">'+notice+'</p>':'')+'<div class="field"><label class="label" for="username">Correo del bufete</label><input class="input" id="username" name="correo" type="email" maxlength="254" autocomplete="username" placeholder="Su usuario del bufete" maxlength="100" required'+aria+'></div><div class="field"><label class="label" for="password">Contraseña</label><div class="pw"><input class="input" id="password" name="contrasena" maxlength="256" type="password" autocomplete="current-password" maxlength="256" required'+aria+'><button type="button" class="reveal" id="reveal" aria-controls="password" aria-pressed="false" hidden>Mostrar</button></div></div><button class="btn btn-primary" type="submit"'+(disabled?' disabled':'')+'>Iniciar sesión</button></form><details class="help"><summary>¿Primer ingreso? Solicitar acceso</summary><p>Pida al administrador del bufete que cree su usuario. La sesión dura una hora.</p></details></div>';
};
const signedInNav = '<span class="topnav-note">Su sesión dura una hora</span><form action="/abogado" method="post" data-cargando="Cerrando sesión…"><button class="btn btn-secondary" name="accion" value="salir">Cerrar sesión</button></form>';
const signedIn = '<h1 class="page-title" id="titulo">Portal de abogados</h1><p class="lead">Borradores de respuesta asignados a usted.</p><section class="panel empty" aria-labelledby="vacio"><svg width="56" height="56" viewBox="0 0 56 56" fill="none" aria-hidden="true"><rect x="12" y="6" width="32" height="42" rx="3" stroke="#b9c1cc" stroke-width="2"/><path d="M19 17h18M19 24h18M19 31h11" stroke="#b9c1cc" stroke-width="2" stroke-linecap="round"/><circle cx="40" cy="42" r="9" fill="#fff" stroke="#b4893f" stroke-width="2"/><path d="M36.5 42l2.5 2.5 4.5-5" stroke="#b4893f" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><h2 id="vacio">Aún no hay borradores para revisar aquí</h2><p>La revisión de expedientes se habilitará en la siguiente etapa. Mientras tanto, los borradores siguen en n8n y esta página no muestra documentos ni cambia su estado.</p><a class="btn btn-primary btn-inline" href="/">Radicar una petición</a></section>';
const unavailable = 'El ingreso aún no está habilitado. Solicite al administrador del bufete que configure el acceso.';
const invalid = 'El usuario o la contraseña no coinciden. Revise sus datos e inténtelo de nuevo.';
const forbidden = 'Esta cuenta no tiene acceso al portal. Consulte al administrador del bufete.';
const retry = 'No pudimos verificar el acceso en este momento. Vuelva a intentarlo.';
const tokenValid = token => typeof token === 'string' && token.length < 3500 && /^[\w-]+\.[\w-]+\.[\w-]+$/.test(token);
const setCookie = (value, age) => cookie + '=' + value + '; Max-Age=' + age + '; Path=/; Secure; HttpOnly; SameSite=Strict';

const rateMax = 5;
const limitKeyPattern = /^[a-f0-9]{64}$/;
const limitUnavailable = 'No pudimos verificar el límite de intentos. Vuelva a intentarlo en unos minutos.';

async function attemptLimit(c, correo, attempt, action) {
  const subject = createHmac('sha256', c.limitKey).update('preludio-login:' + correo).digest('hex');
  const result = await requestApi(c, '/rest/v1/rpc/' + (process.env.VERCEL_ENV === 'production' ? 'preludio_login_attempt_production' : 'preludio_login_attempt'), {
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
  res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'nonce-" + nonce + "'; style-src 'self'; img-src 'self'; font-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const view = (status, html) => {
    res.statusCode = status;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(req.method === 'HEAD' ? undefined : page(nonce, html));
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
      if (!c || !reviewEnabled() || !limitKeyPattern.test(c.limitKey || '')) return view(503, login(unavailable, true));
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
    if (!c || !reviewEnabled()) return view(503, login(unavailable, true));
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



