// La publicidad del juego: porticos sobre la avenida, carteles de vereda y el dirigible.
// Los anunciantes de todos los juegos se cargan en ../comun/anunciantes.js; los de MalkaDigital estan en ../malka.js.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { lienzo, textura } from './mundo.js';
import { ANUNCIANTES, prueba } from '../comun/anunciantes.js';
import { AVISOS, logo } from '../malka.js';
export { logo };

const [ia, ...resto] = AVISOS.map(a => ({ malka: 1, ...a }));

export const ANUNCIOS = [
  ...ANUNCIANTES['vuelta-portena'],
  ia,
  { venta: 1, titulo: 'Publicitá tu negocio acá', bajada: 'Llamanos: 11 4917-5002', pie: '11 4917-5002' },
  ...resto,
  { malka: 1, titulo: 'Mirá nuestro canal', bajada: 'YouTube: @Malka_Digital' },
];
const suya = prueba(), PUESTOS = suya ? [suya] : ANUNCIOS; // suya: el negocio que escribieron en la pagina para anunciantes
const WEB = 'malkadigital.com', LETRA = 'Archivo, Arial, sans-serif';

const entra = (x, t, peso, tam, ancho) => { x.font = `${peso} ${tam}px ${LETRA}`; const w = x.measureText(t).width; if (w > ancho) { tam = Math.max(12, Math.floor(tam * ancho / w)); x.font = `${peso} ${tam}px ${LETRA}`; } return tam; };
const renglones = (x, t, ancho) => { const l = []; let a = ''; for (const p of t.split(/\s+/)) { const b = a ? a + ' ' + p : p; if (a && x.measureText(b).width > ancho) { l.push(a); a = p; } else a = b; } return [...l, a]; };
const fondo = (x, w, h, a) => { if (a.fondo) { x.fillStyle = a.fondo; x.fillRect(0, 0, w, h); return; } const g = x.createLinearGradient(0, 0, w, h); if (a.malka) { g.addColorStop(0, '#0a1230'); g.addColorStop(.6, '#0e2f63'); g.addColorStop(1, '#1763b8'); } else if (a.venta) { g.addColorStop(0, '#ffd75c'); g.addColorStop(1, '#f2ab1f'); } else { g.addColorStop(0, '#fffaf0'); g.addColorStop(1, '#ffe9b8'); } x.fillStyle = g; x.fillRect(0, 0, w, h); };

// Cartel apaisado (portico y dirigible) y vertical (vereda).
const tintas = a => ({ c: a.letra ?? (a.malka ? '#fff' : '#1a0d10'), c2: a.letra ?? (a.malka ? '#4fd4ff' : a.venta ? '#7a1420' : '#a3202c') });
const marca = (x, a, cx, cy, r) => { if (a.malka) return logo(x, cx, cy, r); const d = a.dibujo, k = 2 * r / Math.max(d.width, d.height); x.drawImage(d, cx - d.width * k / 2, cy - d.height * k / 2, d.width * k, d.height * k); };
const rotulo = (x, w, tam) => { x.fillStyle = '#10151c'; x.fillRect(0, 0, w, tam * 1.4); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 ${tam}px ${LETRA}`; x.fillText('Publicidad', w / 2, tam * .75); }; // juegan chicos: cada cartel dice que es
export function apaisado(x, w, h, a) {
  const { c, c2 } = tintas(a); fondo(x, w, h, a); x.textBaseline = 'middle'; let izq = h * .22;
  if (a.malka || a.dibujo) { marca(x, a, h * .52, h * .57, h * .36); izq = h * 1.02; } const an = w - izq - h * .22; x.textAlign = 'left';
  const tam = entra(x, a.titulo, 900, h * .46, an); x.fillStyle = c; x.fillText(a.titulo, izq, a.bajada ? h * .43 : h * .56); const by = h * .43 + tam * .5 + h * .17;
  if (a.bajada) { const t = a.malka ? `MalkaDigital · ${a.bajada}` : a.bajada; entra(x, t, 700, h * .2, an); x.fillStyle = c2; x.fillText(t, izq, Math.min(h * .84, by)); }
  rotulo(x, w, h * .1);
}
export function parado(x, w, h, a) {
  const { c, c2 } = tintas(a); fondo(x, w, h, a); x.textAlign = 'center'; x.textBaseline = 'middle'; let y = h * .16;
  if (a.malka || a.dibujo) { marca(x, a, w / 2, h * (a.malka ? .21 : .18), w * (a.malka ? .19 : .16)); y = h * (a.malka ? .47 : .54); } else y = h * .36; let tam = w * .19, l; do { x.font = `900 ${tam}px ${LETRA}`; l = renglones(x, a.titulo, w * .86); tam *= .92; } while ((l.length > 3 || l.some(q => x.measureText(q).width > w * .88)) && tam > 14);
  x.fillStyle = c; l.forEach((q, i) => x.fillText(q, w / 2, y + (i - (l.length - 1) / 2) * tam * 1.1)); y += l.length * tam * .55 + h * .05; if (a.bajada && !a.pie) { x.font = `600 ${w * .072}px ${LETRA}`; x.fillStyle = c2; renglones(x, a.bajada, w * .82).slice(0, 3).forEach((q, i) => x.fillText(q, w / 2, y + h * .025 + i * w * .09)); }
  x.fillStyle = a.malka ? '#fff' : c; const pie = a.malka ? WEB : a.pie || 'menduch.com'; entra(x, pie, 800, w * (a.pie ? .12 : .083), w * .8); x.fillText(pie, w / 2, h * .92);
  rotulo(x, w, h * .05);
}
function arte(a, tipo) {
  const [an, al, pintar] = tipo === 'alto' ? [384, 560, parado] : [1280, 256, apaisado], t = textura(lienzo(an, al, (x, w, h) => pintar(x, w, h, a)));
  if (a.logo) { const d = new Image(); d.onload = () => { pintar(t.image.getContext('2d'), an, al, { ...a, dibujo: d }); t.needsUpdate = true; }; d.src = a.logo; } // el logo del cliente llega despues
  return t;
}

// la caja es de hierro y cada cara con aviso es un plano: asi se pueden fundir todos los del circuito
const panel = (p, w, h, f, y, hierro, m) => { const c = new T.Mesh(new T.BoxGeometry(w, h, f), hierro); c.position.y = y; c.castShadow = true; p.add(c); for (const l of [0, Math.PI]) { const a = new T.Mesh(new T.PlaneGeometry(w, h).rotateY(l), m); a.position.set(0, y, (l ? -1 : 1) * (f / 2 + .012)); p.add(a); } };
let soportes = []; // materiales con aviso, para poder probar el de un negocio nuevo
export function avisos(pista, circ) {
  const g = new T.Group(), hierro = new T.MeshLambertMaterial({ color: '#2b3540' }), mats = {}, o = {}; soportes = [];
  const mat = (i, tipo) => (mats[tipo + i] ||= (() => { const m = new T.MeshBasicMaterial({ map: arte(PUESTOS[i], tipo), color: '#e9e9e9' }); soportes.push({ m, tipo, suyo: m.map }); return m; })());
  const recta = (s, largo) => { const i = Math.round(s / pista.paso), n = Math.ceil(largo / pista.paso); for (let j = -n; j <= n; j++) if (Math.abs(pista.k[((i + j) % pista.n + pista.n) % pista.n]) > .006) return false; return true; };
  const poste = (x, z, r, alto, p) => { const m = new T.Mesh(new T.CylinderGeometry(r, r, alto, 8), hierro); m.position.set(x, alto / 2, z); m.castShadow = true; p.add(m); };
  const pararse = (s, d) => { pista.en(s, d, o); const p = new T.Group(); p.position.set(o.x, 0, -o.y); p.rotation.y = Math.atan2(o.ty, o.tx) - Math.PI / 2; g.add(p); return p; }; // frente (+z) hacia el que viene
  // porticos: el primero, apenas se larga
  const cada = Math.max(620, pista.L / 7); let ult = -1e4, n = 0;
  for (let q = 190; q < pista.L - 170; q += 20) { const s = (circ.largada + q) % pista.L; if (q - ult < cada || !recta(s, 45)) continue; ult = q; g.userData.primero ??= s; (g.userData.porticos ||= []).push(q);
    const p = pararse(s, 0), w = o.w + 1.9, an = Math.min(w * 2 - 1, 17.5), m = mat(n++ % PUESTOS.length, 'ancho'); for (const l of [-1, 1]) poste(l * w, 0, .2, 9.6, p);
    for (const y of [6.15, 9.55]) { const v = new T.Mesh(new T.BoxGeometry(w * 2, .16, .16), hierro); v.position.y = y; v.castShadow = true; p.add(v); }
    panel(p, an, an / 5.4, .28, 7.85, hierro, m);
  }
  // carteles de vereda, mirando al que viene
  let k = 0; for (let q = 95; q < pista.L - 60; q += 118) { const s = (circ.largada + q) % pista.L; if (!recta(s, 18)) continue; const l = k % 2 ? 1 : -1; pista.en(s, 0, o); const p = pararse(s, l * (o.w + 2.55)); p.rotation.y -= l * .32; const t = k++ % PUESTOS.length, m = mat(PUESTOS.length > 2 ? [0, 2, 1][t] ?? t : t, 'alto');
    poste(0, 0, .09, 1.2, p); panel(p, 1.75, 2.55, .16, 2.35, hierro, m); }
  return g;
}
// Muestra el aviso de un negocio en todos los soportes (null: vuelven los de siempre).
export function probarAviso(a, dir) {
  const t = a && { ancho: arte(a, 'ancho'), alto: arte(a, 'alto') }; for (const s of soportes) { if (s.m.map !== s.suyo) s.m.map.dispose(); s.m.map = t ? t[s.tipo] : s.suyo; } dir?.vestir(a || null);
}

// ---------------------------------------------------------------- el dirigible
export class Dirigible {
  constructor(escena) {
    const g = this.g = new T.Group(), L = 46, R = 6.4, geo = new T.SphereGeometry(1, 40, 24).scale(L / 2, R, R).toNonIndexed(), p = geo.attributes.position, u = geo.attributes.uv; g.visible = false; g.scale.setScalar(1.3); this.t = 0;
    for (let i = 0; i < p.count; i += 3) { const lado = p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2) >= 0 ? 1 : -1; for (let j = i; j < i + 3; j++) u.setXY(j, .5 + lado * p.getX(j) / L, .5 + p.getY(j) / (2 * R)); }
    const s = new T.SphereGeometry(1, 40, 24).scale(L / 2, R, R).toNonIndexed(); geo.setAttribute('normal', s.attributes.normal);
    this.mat = new T.MeshLambertMaterial({ emissive: '#ffffff', emissiveIntensity: .32 }); g.add(new T.Mesh(geo, this.mat));
    const az = new T.MeshLambertMaterial({ color: '#12d8e8' }), ne = new T.MeshLambertMaterial({ color: '#0b1a38' }); for (let i = 0; i < 4; i++) { const f = new T.Mesh(new T.BoxGeometry(6.5, 5, .3).translate(0, 5.2, 0), az); f.position.x = -18.5; f.rotation.x = i * Math.PI / 2 + Math.PI / 4; g.add(f); }
    const b = new T.Mesh(new T.CapsuleGeometry(1.2, 6, 4, 10).rotateZ(Math.PI / 2), ne); b.position.y = -R - .7; g.add(b); this.vestir(null); escena.add(g);
  }
  vestir(a) { a ||= suya; this.mat.map?.dispose(); this.mat.map = this.mat.emissiveMap = textura(lienzo(1024, 288, (x, w, h) => {
    const m = !a; x.fillStyle = m ? '#f4f8ff' : '#fffaf0'; x.fillRect(0, 0, w, h); x.fillStyle = m ? '#0e2f63' : '#7a1420'; x.fillRect(0, h * .27, w, h * .46); x.fillStyle = m ? '#12d8e8' : '#f2c14b'; x.fillRect(0, h * .24, w, 7); x.fillRect(0, h * .73, w, 7); x.textBaseline = 'middle'; x.textAlign = 'left';
    if (m) { logo(x, w * .2, h / 2, h * .185); x.fillStyle = '#fff'; x.font = `900 78px ${LETRA}`; x.fillText('MalkaDigital', w * .275, h * .435); x.fillStyle = '#4fd4ff'; x.font = `800 38px ${LETRA}`; x.fillText('IA a tu medida', w * .278, h * .635); } else { x.textAlign = 'center'; entra(x, a.titulo, 900, 98, w * .66); x.fillStyle = '#fff3cf'; x.fillText(a.titulo, w / 2, h * .51); }
    x.textAlign = 'center'; x.fillStyle = '#10151c'; x.font = `700 30px ${LETRA}`; x.fillText('Publicidad', w / 2, h * .82);
  })); this.mat.needsUpdate = true; }
  paso(dt, x, y, z, cam, saltar) { // va hacia el punto pedido, con el costado a la vista
    this.t += dt; const g = this.g, q = g.position; if (saltar || !g.visible || Math.hypot(q.x - x, q.z - z) > 480) q.set(x, y, z); else { const k = 1 - Math.exp(-dt * .9); q.x += (x - q.x) * k; q.y += (y - q.y) * k; q.z += (z - q.z) * k; }
    g.visible = true; g.rotation.set(Math.sin(this.t * .5) * .03, Math.atan2(cam.x - q.x, cam.z - q.z) + .42, Math.sin(this.t * .37) * .03);
  }
}
