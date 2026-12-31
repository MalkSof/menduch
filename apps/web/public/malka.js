// MalkaDigital's ads: the texts, the logo and the links, in one place for every game that is a
// static page. hit.js counts the clicks, so a new game only has to
// load this file and leave `<div data-aviso="its-folder"></div>` where the ad goes.

export const AVISOS = [
  { titulo: 'IA a tu medida', bajada: 'Asistentes que trabajan para tu negocio' },
  { titulo: 'Sistemas a medida', bajada: 'Automatizá tu negocio y ganá tiempo' },
  { titulo: 'Tiendas online', bajada: 'A medida y listas para vender' },
  { titulo: 'Sitios web', bajada: 'Que convierten visitas en clientes' },
];

/** `lugar` says in MalkaDigital's own statistics where the visit came from. */
export const enlace = (lugar) =>
  `https://malkadigital.com/?utm_source=menduch&utm_medium=${lugar}&utm_campaign=menduch-launch`;

/** The logo on a canvas: an M with three dots that make a crown. */
export function logo(x, cx, cy, r, disco = '#fff', oscuro = '#0b4a86', claro = '#12d8e8') {
  x.save();
  x.translate(cx, cy);
  x.scale(r / 73, r / 73);
  if (disco) {
    x.fillStyle = disco;
    x.beginPath();
    x.arc(0, 0, 73, 0, 7);
    x.fill();
  }
  x.lineWidth = 6.5;
  x.lineJoin = 'miter';
  x.strokeStyle = claro;
  x.beginPath();
  x.moveTo(-34, 40);
  x.lineTo(0, -28);
  x.lineTo(35, 40);
  x.stroke();
  x.strokeStyle = oscuro;
  x.beginPath();
  x.moveTo(-37, 40);
  x.lineTo(-37, -18);
  x.lineTo(0, 20);
  x.lineTo(39, -18);
  x.lineTo(39, 40);
  x.stroke();
  x.fillStyle = oscuro;
  for (const [a, b] of [
    [-37, -21],
    [0, -33],
    [39, -21],
  ]) {
    x.beginPath();
    x.arc(a, b, 9, 0, 7);
    x.fill();
  }
  x.restore();
}

const ESTILO = `
.malka-aviso{display:flex;align-items:center;gap:12px;padding:10px 14px 10px 10px;border-radius:12px;
text-align:left;text-decoration:none;color:#fff;background:linear-gradient(100deg,#0a1230,#0e2f63 60%,#1763b8)}
.malka-aviso:hover{filter:brightness(1.15)}
.malka-aviso canvas{width:44px;height:44px;flex:none}
.malka-aviso span{display:grid;line-height:1.25}
.malka-aviso b{font-size:18px;font-weight:800}
.malka-aviso small{font-size:14px;color:#a9dcff}
.publicita{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0 12px;min-height:44px;margin-top:8px;padding:6px 14px;
border:1px solid #6b7684;border-radius:12px;text-align:left;text-decoration:none;font-size:15px;color:#e8edf2;background:#1b232d}
.publicita:hover{background:#27323f}
.avisos{margin-top:20px}
.avisos p{margin:0 0 6px;padding:2px 8px;width:fit-content;border-radius:6px;font-size:14px;color:#e8edf2;background:#1b232d}
.publicita b{font-weight:800}
.canal{display:flex;align-items:center;gap:12px;min-height:44px;margin-top:8px;padding:6px 14px;border:1px solid #6b7684;border-radius:12px;
text-align:left;text-decoration:none;font-size:15px;line-height:1.25;color:#e8edf2;background:#1b232d}
.canal:hover{background:#27323f}
.canal svg{width:30px;height:21px;flex:none}
.canal b{display:block;font-weight:800}`;

/** Where other businesses ask to advertise here. */
export const WSP_PUBLICITAR = `https://wa.me/5491169014504?text=${encodeURIComponent('Hola MalkaDigital, vengo de Menduch y quiero publicitar mi negocio.')}`;

/** MalkaDigital's channel: programming, starting a business and personal growth. */
export const CANAL = 'https://www.youtube.com/@Malka_Digital';

function estilo() {
  if (document.getElementById('malka-estilo')) return;
  const e = document.createElement('style');
  e.id = 'malka-estilo';
  e.textContent = ESTILO;
  document.head.append(e);
}

/** An ad to put on a page. `n` picks the text; leave it out for a different one each time. */
export function aviso(lugar, n = Math.floor(Math.random() * AVISOS.length)) {
  estilo();
  const { titulo, bajada } = AVISOS[n % AVISOS.length];
  const a = document.createElement('a');
  a.className = 'malka-aviso';
  a.href = enlace(lugar);
  a.target = '_blank';
  a.rel = 'noopener';
  const c = document.createElement('canvas');
  c.width = c.height = 132;
  c.setAttribute('aria-hidden', 'true');
  logo(c.getContext('2d'), 66, 66, 66);
  const s = document.createElement('span');
  const b = document.createElement('b');
  b.textContent = titulo;
  const p = document.createElement('small');
  p.textContent = `MalkaDigital · ${bajada}`;
  s.append(b, p);
  a.append(c, s);
  return a;
}

/** "Advertise your business here", for everybody else. */
export function publicita() {
  estilo();
  const a = document.createElement('a');
  a.className = 'publicita';
  a.href = WSP_PUBLICITAR;
  a.target = '_blank';
  a.rel = 'noopener';
  const b = document.createElement('b');
  b.textContent = 'Publicitá tu negocio acá';
  const s = document.createElement('span');
  s.textContent = 'Escribinos por WhatsApp';
  a.append(b, s);
  return a;
}

/** The YouTube channel. */
export function canal() {
  estilo();
  const a = document.createElement('a');
  a.className = 'canal';
  a.href = CANAL;
  a.target = '_blank';
  a.rel = 'noopener';
  a.innerHTML = `<svg viewBox="0 0 30 21" aria-hidden="true"><rect width="30" height="21" rx="5" fill="#f03"/><path d="M12 6v9l8-4.5z" fill="#fff"/></svg>
<span><b>Mirá nuestro canal de YouTube</b> Programación, emprender y crecimiento personal</span>`;
  return a;
}

if (typeof document !== 'undefined') {
  for (const sitio of document.querySelectorAll('[data-aviso]')) {
    // Children play here: ads say that they are ads, and do not look like the game's buttons.
    const rotulo = document.createElement('p');
    rotulo.textContent = 'Publicidad';
    sitio.classList.add('avisos');
    sitio.append(rotulo, aviso(sitio.dataset.aviso), publicita());
    // Only once the match is over: the menus are for playing.
    if (sitio.closest('#fin')) sitio.append(canal());
  }
}
