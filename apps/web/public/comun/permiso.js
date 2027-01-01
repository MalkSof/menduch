// What a child reads before the browser asks for the camera: what is about to happen, what to
// touch, and what to do if it was blocked. Every camera game goes through here (camara.js).

const ESTILO = `
.permiso{width:min(92vw,440px);max-height:92dvh;overflow:auto;padding:24px;border:0;border-radius:20px;background:#fff;color:#16202c;
text-align:center;font:500 19px/1.4 Archivo,system-ui,sans-serif}
.permiso::backdrop{background:#0b1118d9}
.permiso h2{margin:12px 0 6px;font:800 28px/1.15 Archivo,system-ui,sans-serif;color:inherit}
.permiso p{margin:0 0 12px;color:inherit;font-size:19px}
.permiso svg{width:min(100%,280px);height:auto}
.permiso button{display:block;width:100%;min-height:60px;margin-top:10px;border:0;border-radius:14px;cursor:pointer;
background:#f2c14b;color:#16202c;font:800 22px/1 Archivo,system-ui,sans-serif}
.permiso button.otro{min-height:48px;background:none;font-weight:600;font-size:18px;text-decoration:underline}
.permiso button:focus-visible{outline:3px solid #1c6fd1;outline-offset:3px}`;

/** The browser's question, drawn, with the button to touch marked. */
const CARTEL = `<svg viewBox="0 0 280 130" aria-hidden="true"><rect x="4" y="4" width="272" height="122" rx="14" fill="#eef2f6" stroke="#b9c4cf" stroke-width="2"/>
<path d="M30 32h22v18H30zm22 6 11-6v18l-11-6z" fill="#51606e"/><path d="M78 36h150M78 48h96" stroke="#b9c4cf" stroke-width="7" stroke-linecap="round"/>
<rect x="24" y="76" width="104" height="34" rx="17" fill="#dbe2e9"/><path d="M54 93h44" stroke="#a9b5c1" stroke-width="7" stroke-linecap="round"/>
<rect x="144" y="72" width="116" height="42" rx="21" fill="#1c6fd1" stroke="#f2c14b" stroke-width="5"/>
<text x="202" y="99" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="700" font-size="18" fill="#fff">Permitir</text></svg>`;
const CANDADO = `<svg viewBox="0 0 280 90" aria-hidden="true"><rect x="4" y="20" width="272" height="50" rx="25" fill="#eef2f6" stroke="#b9c4cf" stroke-width="2"/>
<circle cx="34" cy="45" r="19" fill="#fff" stroke="#f2c14b" stroke-width="5"/><path d="M26 43h16v12H26zm3 0v-4a5 5 0 0 1 10 0v4" fill="none" stroke="#16202c" stroke-width="3"/>
<text x="66" y="51" font-family="system-ui,sans-serif" font-size="17" fill="#51606e">menduch.com</text></svg>`;

function cartel({ dibujo, titulo, textos, si, no }) {
  if (!document.getElementById('permiso-estilo')) {
    const e = document.createElement('style');
    e.id = 'permiso-estilo';
    e.textContent = ESTILO;
    document.head.append(e);
  }
  document.querySelector('dialog.permiso')?.close('no');
  const d = document.createElement('dialog');
  d.className = 'permiso';
  d.setAttribute('aria-label', titulo);
  d.innerHTML = dibujo;
  const poner = (que, texto, clase = '') => {
    const e = document.createElement(que);
    e.textContent = texto;
    e.className = clase;
    d.append(e);
    return e;
  };
  poner('h2', titulo);
  for (const t of textos) poner('p', t);
  const dale = poner('button', si);
  dale.addEventListener('click', () => d.close('si'));
  if (no) poner('button', no, 'otro').addEventListener('click', () => d.close('no'));
  document.body.append(d);
  d.showModal();
  dale.focus();
  return new Promise((listo) => {
    d.addEventListener('close', () => {
      d.remove();
      listo(d.returnValue === 'si');
    });
  });
}

/** True to go on and ask for the camera. Says nothing if it is allowed already. */
export async function antesDeLaCamara() {
  let estado = 'prompt';
  try {
    estado = (await navigator.permissions.query({ name: 'camera' })).state;
  } catch {
    // This browser does not tell: explain it anyway.
  }
  if (estado === 'granted') return true;
  if (estado === 'denied') return true; // the browser says no by itself, and then camaraBloqueada
  return cartel({
    dibujo: CARTEL,
    titulo: 'Vamos a prender la cámara',
    textos: [
      'Ahora aparece un cartel. Tocá “Permitir”.',
      'La cámara ve cómo te movés. Tu imagen queda en este aparato: no se la mandamos a nadie.',
    ],
    si: 'Dale',
    no: 'Volver',
  });
}

export const camaraBloqueada = () =>
  cartel({
    dibujo: CANDADO,
    titulo: 'La cámara está apagada',
    textos: [
      'Tocá el dibujito que está al lado de “menduch.com”, arriba. Buscá “Cámara” y elegí “Permitir”.',
      'Si no te sale, pedile ayuda a un grande.',
    ],
    si: 'Entendido',
  });
