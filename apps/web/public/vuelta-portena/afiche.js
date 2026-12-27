// La foto para compartir: el auto en la calle, el tiempo y el puesto, en vertical para historias.
import { logo } from './avisos.js';
const W = 1080, H = 1920;
export function sacarFoto({ R, E, C, yo, lienzo, dibujar }) { // el lente se pone adelante del auto, del lado de la calle con mas aire
  const px = R.getPixelRatio(), lado = Math.sign(yo.d || 1) * -1, h = yo.h, q = { x: yo.x + Math.cos(h) * 6.4 - Math.sin(h) * -lado * 3.7, y: yo.y + Math.sin(h) * 6.4 + Math.cos(h) * -lado * 3.7 };
  R.setPixelRatio(1); R.setSize(W * .75, H * .75, false); C.clearViewOffset(); C.aspect = W / H; C.fov = 58; C.position.set(q.x, 1.5, -q.y); C.up.set(0, 1, 0); C.lookAt(yo.x, 1.15 + yo.m.userData.alto * .3, -yo.y); C.updateProjectionMatrix(); C.updateMatrixWorld();
  R.render(E, C); lienzo.width = W; lienzo.height = H; const x = lienzo.getContext('2d'); x.drawImage(R.domElement, 0, 0, W, H); dibujar(x); R.setPixelRatio(px);
}
export function rotular(x, d) { // d: { grande, chico, lugar, nombre }
  let g = x.createLinearGradient(0, 0, 0, 860); g.addColorStop(0, '#4d0a12f2'); g.addColorStop(.6, '#4d0a12a0'); g.addColorStop(1, '#4d0a1200'); x.fillStyle = g; x.fillRect(0, 0, W, 860);
  g = x.createLinearGradient(0, H - 620, 0, H); g.addColorStop(0, '#4d0a1200'); g.addColorStop(.6, '#4d0a12e0'); g.addColorStop(1, '#4d0a12'); x.fillStyle = g; x.fillRect(0, H - 620, W, 620);
  x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = '800 150px "Grenze Gotisch", serif'; for (const [c, y] of [['#4d0a12', 288], ['#b5232f', 282], ['#f2c14b', 276], ['#fff3cf', 270]]) { x.fillStyle = c; x.fillText('Vuelta Porteña', W / 2, y, 940); }
  x.fillStyle = '#fff'; x.font = '800 48px Archivo, sans-serif'; x.fillText(d.lugar, W / 2, 372, 940);
  x.fillStyle = '#ffd257'; x.font = '900 190px Archivo, sans-serif'; x.fillText(d.grande, W / 2, 580, 960); x.fillStyle = '#fff3cf'; x.font = '800 54px Archivo, sans-serif'; if (d.chico) x.fillText(d.chico, W / 2, 664, 940);
  x.fillStyle = '#fff'; x.font = '800 58px Archivo, sans-serif'; x.fillText(d.nombre ? `¿Le ganás a ${d.nombre}?` : '¿Me ganás?', W / 2, H - 392, 940);
  x.font = '900 74px Archivo, sans-serif'; const w = x.measureText('menduch.com').width + 96; x.fillStyle = '#f2c14b'; x.beginPath(); x.roundRect(W / 2 - w / 2, H - 342, w, 124, 30); x.fill(); x.fillStyle = '#1a0d10'; x.fillText('menduch.com', W / 2, H - 254);
  logo(x, W / 2 - 262, H - 142, 31); x.textAlign = 'left'; x.font = '700 38px Archivo, sans-serif'; x.fillStyle = '#fff'; x.fillText('Desarrollado por MalkaDigital', W / 2 - 212, H - 129);
}
