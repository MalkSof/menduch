// Lo que llena la calle: autos estacionados, kioscos, paradas, toldos, carteles, semaforos, murales, sendas y canteros.
// Todo sale de los cordones, frentes y cruces reales del barrio, y se une por tramos: pocas ordenes de dibujo aunque haya miles de cosas.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { lienzo, textura, conNoche } from './mundo.js';

// ---------------------------------------------------------------- moldes: triangulos sueltos con color; '*' toma el color de cada copia
const c3 = new T.Color();
const molde = (partes) => {
  const p = [], n = [], c = [], propio = [];
  for (const [geo, color] of partes) {
    const g = geo.index ? geo.toNonIndexed() : geo, k = color[0] === '*' ? null : new T.Color(color), luz = color[0] === '*' ? +color.slice(1) || 1 : 0;
    p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++) { if (k) c.push(k.r, k.g, k.b); else c.push(luz, luz, luz); propio.push(!k); }
  }
  return { p: new Float32Array(p), n: new Float32Array(n), c: new Float32Array(c), propio, v: p.length / 3 };
};
const caja = (a, h, f, x = 0, y = 0, z = 0) => new T.BoxGeometry(a, h, f).translate(x, y + h / 2, z);
const tubo = (r, h, x = 0, y = 0, z = 0, lados = 6, r2 = r) => new T.CylinderGeometry(r2, r, h, lados).translate(x, y + h / 2, z);
const perfil = (pts, ancho, z = 0) => new T.ExtrudeGeometry(new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y))), { depth: ancho, bevelEnabled: false }).translate(0, 0, z - ancho / 2);
const rueda = (x, z, r = .32) => new T.CircleGeometry(r, 8).rotateY(z < 0 ? Math.PI : 0).translate(x, r, z + (z < 0 ? -.075 : .075)); // de afuera solo se ve la cara

function moldes() {
  const auto = (largo, lomo, techo) => [
    [perfil(lomo, 1.68), '*'], [perfil(techo, 1.42), '#20262e'], [caja(techo[2][0] - techo[3][0] - .06 > 0 ? techo[2][0] - techo[3][0] : 1, .05, 1.4, (techo[2][0] + techo[3][0]) / 2, techo[2][1]), '*'],
    ...[-1, 1].flatMap(l => [[rueda(largo * .31, l * .78), '#17181a'], [rueda(-largo * .31, l * .78), '#17181a']]),
    [caja(.05, .13, 1.5, largo / 2, .56), '#f3efdc'], [caja(.05, .13, 1.5, -largo / 2, .62), '#a3201c'], [caja(.1, .16, 1.62, largo / 2, .3), '#3a3d42'], [caja(.1, .16, 1.62, -largo / 2, .3), '#3a3d42'],
  ];
  const arbusto = (r, x, y, z) => new T.IcosahedronGeometry(r, 0).scale(1, .8, 1).translate(x, y, z);
  const hojas = ['#5f7f45', '#76954f', '#547440'];
  return {
    hatch: molde(auto(3.9, [[-1.95, .28], [1.95, .28], [1.95, .74], [1.0, .9], [-1.9, .95]], [[-1.88, .9], [1.0, .88], [.35, 1.42], [-1.55, 1.42]])),
    sedan: molde(auto(4.4, [[-2.2, .28], [2.2, .28], [2.2, .72], [1.2, .88], [-1.3, .92], [-2.2, .86]], [[-1.65, .88], [1.15, .86], [.45, 1.38], [-1.05, 1.38]])),
    furgon: molde([[perfil([[-2.3, .3], [2.3, .3], [2.3, .95], [1.7, 1.15], [1.15, 1.98], [-2.3, 1.98]], 1.8), '*'], [perfil([[1.0, 1.15], [1.74, 1.13], [1.2, 1.86], [1.0, 1.86]], 1.83), '#20262e'], [caja(.05, .5, 1.5, -2.3, 1.25), '#20262e'], ...[-1, 1].flatMap(l => [[rueda(1.45, l * .84, .34), '#17181a'], [rueda(-1.45, l * .84, .34), '#17181a']]), [caja(.05, .16, 1.6, 2.3, .66), '#f3efdc'], [caja(.05, .22, 1.7, -2.3, .75), '#a3201c']]),
    colectivo: molde([[caja(10.6, 1.15, 2.5, 0, .35), '*'], [caja(10.6, .22, 2.54, 0, 1.28), '#f2efe6'], [caja(10.5, 1.0, 2.42, 0, 1.5), '#1d232b'], [caja(10.6, .5, 2.5, 0, 2.45), '*'], [caja(10.0, .16, 2.2, 0, 2.95), '#e6e3da'],
      ...[-4.2, -2.1, 0, 2.1, 4.2].map(x => [caja(.14, 1.0, 2.5, x, 1.5), '*.8']), [caja(.06, .34, 1.7, 5.32, 2.5), '#f4b52c'], [caja(.08, .18, 2.2, 5.32, .62), '#f3efdc'], [caja(.08, .24, 2.2, -5.32, .8), '#a3201c'],
      ...[-1, 1].flatMap(l => [[rueda(3.3, l * 1.17, .5), '#17181a'], [rueda(-3.1, l * 1.17, .5), '#17181a']])]),
    moto: molde([[caja(.95, .28, .24, 0, .55), '*'], [caja(.6, .1, .26, -.3, .86), '#1c1d20'], [new T.BoxGeometry(.08, .75, .08).rotateZ(.35).translate(.52, .75, 0), '#54585e'], [caja(.06, .06, .62, .42, 1.06), '#1c1d20'], ...[-.62, .68].flatMap(x => [.04, -.04].map(z => [new T.CircleGeometry(.3, 7).rotateY(z < 0 ? Math.PI : 0).translate(x, .3, z), '#17181a'])), [caja(.42, .38, .42, -.62, .92), '#c8352e']]),
    diarios: molde([[caja(3.1, 2.3, 1.5, 0, .1), '#1f5a43'], [caja(3.5, .14, 2.3, 0, 2.42, .3), '#2c7657'], [caja(3.3, .12, 1.7), '#143a2c'], [caja(.9, .75, .45, -1.85, .1, .5), '#2c7657'], [caja(.9, .75, .45, 1.85, .1, .5), '#2c7657']]),
    flores: molde([[caja(2.4, 2.2, 1.3, 0, .1, -.2), '#3f7a4f'], [caja(2.9, .12, 2.2, 0, 2.35, .2), '#4f9560'], ...[['#e5536f', -1], ['#f2b32e', -.5], ['#f5f2ea', 0], ['#b05bb8', .5], ['#e8702f', 1]].flatMap(([k, x]) => [[tubo(.17, .8, x, .1, .8, 5, .22), '#55606a'], [arbusto(.3, x, 1.15, .8), k]]), ...[['#f2b32e', -.75], ['#e5536f', -.25], ['#b05bb8', .25], ['#f5f2ea', .75]].map(([k, x]) => [arbusto(.27, x, 1.6, .5), k])]),
    parada: molde([[caja(4.2, .12, 1.7, 0, 2.55), '#2f3a46'], [caja(4.0, .06, 1.5, 0, 2.49), '#dfe6e8'], [caja(.1, 2.55, .1, -1.95, 0, -.65), '#2f3a46'], [caja(.1, 2.55, .1, 1.95, 0, -.65), '#2f3a46'], [caja(3.9, 1.7, .05, 0, .6, -.68), '#9db7c0'], [caja(2.3, .09, .45, -.5, .5, -.35), '#b98a55'], [caja(.16, 2.2, 1.3, 1.9, .2), '#2f3a46']]),
    poste: molde([[tubo(.045, 2.9, 0, 0, 0, 5), '#39434d']]),
    chapa: molde([[tubo(.05, 3.1, 0, 0, 0, 5), '#39434d'], [caja(1.7, .06, .06, 0, 3.08), '#39434d']]),
    semaforo: molde([[tubo(.13, 6.2, 0, 0, 0, 7, .09), '#e4b429'], [new T.CylinderGeometry(.06, .08, 4.6, 6).rotateX(Math.PI / 2).translate(0, 6.05, 2.2), '#e4b429'], [caja(.34, 1.05, .4, 0, 5.0, 4.3), '#22252a'], [caja(.34, 1.05, .4, 0, 2.5, .28), '#22252a'], [caja(.5, .1, .5), '#8b8d8c'],
      ...[[4.3, 5.0], [.28, 2.5]].flatMap(([z, y]) => [[caja(.03, .22, .22, -.18, y + .72, z), '#5a1a17'], [caja(.03, .22, .22, -.18, y + .41, z), '#5c4a14'], [caja(.04, .24, .24, -.18, y + .1, z), '#4dff86']])]),
    farol: molde([[tubo(.09, 3.6, 0, 0, 0, 6, .05), '#25352f'], [tubo(.2, .35, 0, 0, 0, 6, .12), '#25352f'], [new T.IcosahedronGeometry(.27, 0).translate(0, 3.85, 0), '#fff3cf'], [tubo(.2, .1, 0, 4.08, 0, 6, .05), '#25352f']]),
    tacho: molde([[tubo(.24, .8, 0, .35, 0, 7, .28), '#2f6f53'], [tubo(.05, .4, 0, 0, 0, 5), '#39434d']]),
    contenedor: molde([[caja(1.9, 1.05, 1.1, 0, .2), '#3f6b52'], [perfil([[-.98, 1.25], [.98, 1.25], [.8, 1.55], [-.8, 1.55]], 1.14), '#2b4d3b'], [caja(1.7, .18, 1.0), '#1b1d1f']]),
    buzon: molde([[tubo(.27, 1.25, 0, 0, 0, 9), '#c4312b'], [new T.SphereGeometry(.29, 9, 4, 0, 7, 0, 1.6).translate(0, 1.24, 0), '#a92722'], [caja(.3, .05, .1, 0, 1.0, .25), '#1b1d1f']]),
    banco: molde([[caja(1.7, .08, .5, 0, .42), '#9a6f45'], [new T.BoxGeometry(1.7, .4, .06).rotateX(-.2).translate(0, .78, -.27), '#9a6f45'], [caja(.08, .42, .45, -.7), '#33393d'], [caja(.08, .42, .45, .7), '#33393d']]),
    mesas: molde([[tubo(.03, 2.3, 0, 0, 0, 4), '#d9d5ca'], [new T.ConeGeometry(1.35, .5, 8).translate(0, 2.35, 0), '*'], [tubo(.42, .05, 0, .72, 0, 8), '#f1ede2'], ...[0, 1, 2].map(i => [caja(.38, .85, .38, Math.cos(i * 2.1) * .85, 0, Math.sin(i * 2.1) * .85), '#7a4b2c'])]),
    maceta: molde([[tubo(.36, .6, 0, 0, 0, 7, .48), '#c9bfae'], [arbusto(.52, 0, .98, 0), hojas[0]], [arbusto(.34, .22, 1.3, .1), hojas[1]]]),
    arbustos: molde([[arbusto(.75, 0, .5, 0), hojas[0]], [arbusto(.55, .75, .38, .25), hojas[1]], [arbusto(.5, -.6, .36, -.35), hojas[2]]]),
    cantero: molde([[tubo(1.15, .22, 0, 0, 0, 9, 1.1), '#8c6f50'], ...Array.from({ length: 5 }, (_, i) => [arbusto(.38, Math.cos(i * 1.57) * .62 * (i ? 1 : 0), .36, Math.sin(i * 1.57) * .62 * (i ? 1 : 0)), i ? '*' : hojas[1]])]),
    toldo: molde([[perfil([[0, 0], [1.35, -.62], [1.35, -.86], [0, -.1]], 1).rotateY(-Math.PI / 2), '*'], ...[-.375, -.125, .125, .375].filter((_, i) => i % 2).map(x => [perfil([[0, .02], [1.37, -.6], [1.37, -.87], [0, -.08]], .125).rotateY(-Math.PI / 2).translate(x, 0, 0), '#f4f0e4'])]),
    cornisa: molde([[caja(1, .28, .42, 0, -.28, .2), '*'], [caja(1, .14, .24, 0, -.46, .1), '*.8']]),
    aire: molde([[caja(.86, .58, .34, 0, 0, .2), '#dcd9d0'], [caja(.46, .44, .02, -.12, .07, .38), '#6d7072']]),
    tanque: molde([[caja(2.4, 1.5, 2.4), '#b8ad9b'], [tubo(1.0, 1.7, 0, 1.5, 0, 9), '#d8d4c8'], [new T.ConeGeometry(1.05, .35, 9).translate(0, 3.37, 0), '#a9a598']]),
    antena: molde([[tubo(.04, 4.5, 0, 0, 0, 4), '#6b7076'], [caja(1.5, .04, .04, 0, 4.2), '#6b7076'], [caja(1.1, .04, .04, 0, 3.8), '#6b7076'], [caja(.7, .04, .04, 0, 3.4), '#6b7076']]),
    bandera: molde([[new T.CylinderGeometry(.03, .04, 2.6, 5).rotateX(.95).translate(0, .75, 1.05), '#d9d5ca'], [caja(.03, .36, 1.35, 0, .72, 1.55), '#6fb0e0'], [caja(.03, .36, 1.35, 0, .36, 1.55), '#f7f5ee'], [caja(.03, .36, 1.35, 0, 0, 1.55), '#6fb0e0']]),
    ménsula: molde([[caja(.05, .05, 1.1, 0, 1.2, .55), '#2c3036'], [caja(.05, .05, 1.1, 0, 0, .55), '#2c3036']]),
  };
}

// ---------------------------------------------------------------- lamina unica con carteles, murales y chapas de calles
const RUBROS = [['FARMACIA', '#0f8a4b', '#fff'], ['KIOSCO', '#e23b2e', '#ffe24a'], ['CAFÉ', '#4a2a1a', '#f4d9a6'], ['PIZZERÍA', '#c8261d', '#fff'], ['LIBRERÍA', '#1c4f9c', '#fff'], ['HELADERÍA', '#e9508c', '#fff'], ['PANADERÍA', '#f0a92b', '#5a2208'], ['PARRILLA', '#7c1216', '#ffd98a'], ['EMPANADAS', '#f2c230', '#8a1512'], ['ÓPTICA', '#1577a8', '#fff'], ['FERRETERÍA', '#f06a1f', '#1b1b1b'], ['HOTEL', '#152b63', '#ffd34d'], ['BAR', '#141414', '#ff5a3c'], ['PELUQUERÍA', '#6b2f91', '#fff'], ['TU MARCA ACÁ', '#f2b32e', '#4d0a12'], ['MALKADIGITAL', '#0e2f63', '#4fd4ff']];
const MURALES = [
  (x) => { x.fillStyle = '#74b5e4'; x.fillRect(0, 0, 512, 512); x.fillStyle = '#f7f4ea'; x.fillRect(0, 170, 512, 172); x.translate(256, 256); x.fillStyle = '#f0b429'; for (let i = 0; i < 16; i++) { x.save(); x.rotate(i * Math.PI / 8); x.beginPath(); x.moveTo(-15, 70); x.lineTo(i % 2 ? 0 : 0, i % 2 ? 165 : 200); x.lineTo(15, 70); x.fill(); x.restore(); } x.beginPath(); x.arc(0, 0, 78, 0, 7); x.fill(); x.strokeStyle = '#9c5a12'; x.lineWidth = 6; x.stroke(); x.fillStyle = '#9c5a12'; for (const l of [-26, 26]) { x.beginPath(); x.arc(l, -10, 8, 0, 7); x.fill(); } x.beginPath(); x.arc(0, 14, 28, .3, 2.84); x.stroke(); },
  (x) => { x.fillStyle = '#f3a23c'; x.fillRect(0, 0, 512, 512); for (const [r, k] of [[250, '#f6b654'], [190, '#f9c872'], [130, '#fbdc9a']]) { x.fillStyle = k; x.beginPath(); x.arc(256, 230, r, 0, 7); x.fill(); } x.fillStyle = '#2f7d4f'; x.fillRect(0, 420, 512, 92); x.strokeStyle = '#cfd3d6'; x.lineWidth = 20; x.beginPath(); x.moveTo(268, 230); x.lineTo(372, 62); x.stroke(); x.fillStyle = '#7a3c1c'; x.beginPath(); x.moveTo(140, 210); x.bezierCurveTo(90, 480, 420, 480, 370, 210); x.fill(); x.fillStyle = '#d9d4c6'; x.beginPath(); x.ellipse(255, 210, 118, 32, 0, 0, 7); x.fill(); x.fillStyle = '#5c9a43'; x.beginPath(); x.ellipse(255, 206, 98, 23, 0, 0, 7); x.fill(); x.fillStyle = '#fff1cd'; x.font = '800 54px Archivo, Arial, sans-serif'; x.textAlign = 'center'; x.fillText('UN MATE Y', 256, 352, 200); x.fillText('SALIMOS', 256, 400, 170); },
  (x) => { const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#26356e'); g.addColorStop(.6, '#e5657c'); g.addColorStop(1, '#f8b45f'); x.fillStyle = g; x.fillRect(0, 0, 512, 512); x.fillStyle = '#ffe7a6'; x.beginPath(); x.arc(350, 250, 62, 0, 7); x.fill(); x.fillStyle = '#1d2347'; for (let i = 0; i < 12; i++) x.fillRect(i * 44, 330 + (i * 37 % 90), 42, 200); x.fillStyle = '#f7f3e6'; x.beginPath(); x.moveTo(222, 512); x.lineTo(232, 120); x.lineTo(250, 78); x.lineTo(268, 120); x.lineTo(278, 512); x.fill(); x.fillStyle = '#a889dc'; for (let i = 0; i < 46; i++) { x.beginPath(); x.arc(20 + i * 67 % 180, 40 + i * 41 % 170, 17 + i % 4 * 6, 0, 7); x.fill(); } x.fillStyle = '#4b3340'; x.fillRect(96, 200, 20, 312); },
  (x) => { x.fillStyle = '#8c1523'; x.fillRect(0, 0, 512, 512); x.strokeStyle = '#f0c14b'; x.lineWidth = 9; x.strokeRect(24, 24, 464, 464); x.lineWidth = 7; for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { x.save(); x.translate(256, 256); x.scale(a, b); for (const [r, k] of [[70, '#f0c14b'], [46, '#69b3e7'], [24, '#fff4d6']]) { x.strokeStyle = k; x.beginPath(); x.arc(-142, -142, r, .4, 5.4); x.stroke(); } x.fillStyle = '#3f9b5b'; for (let i = 0; i < 4; i++) { x.beginPath(); x.ellipse(-40 - i * 24, -190 + i * 6, 17, 7, .5, 0, 7); x.fill(); } x.restore(); } x.fillStyle = '#fff4d6'; x.textAlign = 'center'; x.font = '700 104px "Grenze Gotisch", serif'; x.fillText('Buenos', 256, 252, 400); x.fillText('Aires', 256, 346, 400); },
  (x) => { const k = ['#ef476f', '#ffd166', '#06a77d', '#118ab2', '#f7f3e6', '#f78c3b', '#17324d']; for (let i = 0; i < 16; i++) { const a = (i % 4) * 128, b = (i >> 2) * 128; x.fillStyle = k[(i * 3 + 1) % 7]; x.fillRect(a, b, 128, 128); x.fillStyle = k[(i * 5 + 4) % 7]; x.beginPath(); if (i % 3 === 0) x.arc(a + 64, b + 64, 54, 0, 7); else if (i % 3 === 1) { x.moveTo(a, b + 128); x.arc(a, b + 128, 128, -Math.PI / 2, 0); } else { x.moveTo(a, b); x.lineTo(a + 128, b); x.lineTo(a, b + 128); } x.fill(); } },
  (x) => { x.fillStyle = '#0f4a4a'; x.fillRect(0, 0, 512, 512); const k = ['#2f9c6a', '#76c06b', '#1f7a62', '#f2b541', '#ea6a5a']; for (let i = 0; i < 26; i++) { x.save(); x.translate((i * 193) % 512, (i * 131) % 540); x.rotate(i * 1.3); x.fillStyle = k[i % 5]; x.beginPath(); x.moveTo(0, -92); x.quadraticCurveTo(54, 0, 0, 92); x.quadraticCurveTo(-54, 0, 0, -92); x.fill(); x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 4; x.beginPath(); x.moveTo(0, -80); x.lineTo(0, 80); x.stroke(); x.restore(); } },
  (x) => { const g = x.createLinearGradient(0, 0, 512, 512); g.addColorStop(0, '#0b2551'); g.addColorStop(1, '#0f5f8f'); x.fillStyle = g; x.fillRect(0, 0, 512, 512); x.fillStyle = '#4fd4ff'; x.fillRect(48, 300, 120, 10); x.textAlign = 'left'; x.font = '800 66px Archivo, Arial, sans-serif'; x.fillStyle = '#fff'; x.fillText('MalkaDigital', 46, 170, 420); x.fillStyle = '#4fd4ff'; x.font = '800 58px Archivo, Arial, sans-serif'; x.fillText('IA a tu medida', 46, 250, 420); x.fillStyle = '#fff'; x.font = '700 38px Archivo, Arial, sans-serif'; x.fillText('malkadigital.com', 46, 372, 420); },
  (x) => { x.fillStyle = '#f2b32e'; x.fillRect(0, 0, 512, 512); x.strokeStyle = '#4d0a12'; x.lineWidth = 12; x.strokeRect(26, 26, 460, 460); x.fillStyle = '#4d0a12'; x.textAlign = 'center'; x.font = '800 84px Archivo, Arial, sans-serif'; x.fillText('Publicitá', 256, 170, 420); x.fillText('tu negocio', 256, 262, 420); x.fillText('acá', 256, 350, 420); x.font = '700 48px Archivo, Arial, sans-serif'; x.fillText('11 4917-5002', 256, 436, 420); },
];
const L = 2048, uv = (x, y, w, h) => [(x + 1.5) / L, 1 - (y + h - 1.5) / L, (x + w - 1.5) / L, 1 - (y + 1.5) / L];
const UV = { mural: (i) => uv(i % 4 * 512, (i >> 2) * 512, 512, 512), saliente: (i) => uv(i * 128, 1024, 128, 256), chapa: (i) => uv(i % 8 * 256, 1280 + (i >> 3) * 64, 256, 64), revistas: uv(0, 1792, 512, 256), panel: (i) => uv(512 + i * 128, 1792, 128, 256), marquesina: (i) => uv(1024 + i % 4 * 256, 1792 + (i >> 2) * 64, 256, 64) };
function lamina(calles, chica) {
  const e = chica ? .5 : 1, t = textura(lienzo(L * e, L * e, (x) => {
    x.scale(e, e); const en = (a, b, w, h, f) => { x.save(); x.beginPath(); x.rect(a, b, w, h); x.clip(); x.translate(a, b); f(x); x.restore(); };
    MURALES.forEach((f, i) => en(i % 4 * 512, (i >> 2) * 512, 512, 512, () => { f(x); x.setTransform(e, 0, 0, e, i % 4 * 512 * e, (i >> 2) * 512 * e); for (let j = 0; j < 260; j++) { x.fillStyle = `rgba(${j % 2 ? '235,228,214' : '40,34,30'},${Math.random() * .13})`; x.fillRect(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 14, 10 + Math.random() * 70); } }));
    RUBROS.forEach(([n, f, l], i) => {
      en(i * 128, 1024, 128, 256, () => { x.fillStyle = f; x.fillRect(0, 0, 128, 256); x.strokeStyle = l; x.lineWidth = 5; x.strokeRect(8, 8, 112, 240); x.translate(64, 128); x.rotate(-Math.PI / 2); x.fillStyle = l; x.font = '800 50px Archivo, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, 0, 3, 214); });
      en(1024 + i % 4 * 256, 1792 + (i >> 2) * 64, 256, 64, () => { x.fillStyle = f; x.fillRect(0, 0, 256, 64); x.fillStyle = 'rgba(255,255,255,.14)'; x.fillRect(0, 0, 256, 20); x.fillStyle = l; x.font = '800 38px Archivo, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, 128, 35, 232); });
    });
    calles.forEach((n, i) => en(i % 8 * 256, 1280 + (i >> 3) * 64, 256, 64, () => { x.fillStyle = '#12324f'; x.fillRect(0, 0, 256, 64); x.strokeStyle = '#eef3f5'; x.lineWidth = 3; x.strokeRect(5, 5, 246, 54); x.fillStyle = '#fff'; x.font = '700 32px Archivo, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, 128, 34, 228); }));
    en(0, 1792, 512, 256, () => { x.fillStyle = '#143a2c'; x.fillRect(0, 0, 512, 256); const k = ['#e23b2e', '#f2c230', '#2d7fc1', '#f4f0e4', '#e9508c', '#2f9c6a', '#f06a1f']; for (let i = 0; i < 40; i++) { const a = 10 + i % 10 * 50, b = 10 + (i / 10 | 0) * 61; x.fillStyle = k[i * 5 % 7]; x.fillRect(a, b, 42, 52); x.fillStyle = k[(i * 3 + 2) % 7]; x.fillRect(a + 5, b + 18, 32, 26); x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(a + 4, b + 5, 34, 7); } });
    [['#0e2f63', '#4fd4ff', ['IA', 'A TU', 'MEDIDA'], 'MalkaDigital'], ['#f2b32e', '#4d0a12', ['TU', 'MARCA', 'ACÁ'], '11 4917-5002'], ['#7a1420', '#fff3cf', ['JUGÁ', 'AL', 'TRUCO'], 'menduch.com'], ['#1f6f53', '#fff3cf', ['COLEC', 'TIVOS'], 'PARADA']].forEach(([f, l, r, p], i) => en(512 + i * 128, 1792, 128, 256, () => { x.fillStyle = f; x.fillRect(0, 0, 128, 256); x.fillStyle = l; x.textAlign = 'center'; x.font = '800 38px Archivo, Arial, sans-serif'; r.forEach((q, j) => x.fillText(q, 64, 76 + j * 46, 112)); x.font = '700 18px Archivo, Arial, sans-serif'; x.fillText(p, 64, 232, 114); }));
  }));
  t.wrapS = t.wrapT = T.ClampToEdgeWrapping; return t;
}

// ---------------------------------------------------------------- bultos de triangulos por tramo
class Tramos {
  constructor(lado) { this.l = lado; this.m = new Map(); }
  de(x, y) { const k = Math.floor(x / this.l) + ',' + Math.floor(y / this.l); let t = this.m.get(k); if (!t) this.m.set(k, t = { cosas: [], v: 0, p: [], n: [], u: [], c: [] }); return t; }
}
const alfa = (color, a) => { c3.set(color); return [c3.r, c3.g, c3.b, a]; };

// Se arma de a poco con el menu ya abierto: respiro() devuelve true si hay que abandonar; poner(malla) la suma al barrio.
export async function detalles(c, pista, tactil, macizos, inicio, respiro, poner) {
  let sem = 20261226; const az = () => (sem = (sem * 16807) % 2147483647) / 2147483647, de = (l) => l[az() * l.length | 0];
  const M = moldes(), lado = tactil ? 150 : 110, bultos = new Tramos(lado), laminas = new Tramos(lado), suelo = new Tramos(tactil ? 260 : 200), ocupado = [], rara = tactil ? .6 : 1, lejos = tactil ? 48 : 95;
  const pon = (n, x, y, rot, z = 0, color = '#fff', ex = 1, ey = 1, ez = 1) => { const t = bultos.de(x, y), m = M[n]; c3.set(color); t.cosas.push([m, x, y, z, Math.cos(rot), Math.sin(rot), c3.r, c3.g, c3.b, ex, ey, ez]); t.v += m.v; };
  // plano con dibujo, en coordenadas del objeto: del punto A al B (x, z) entre dos alturas
  const lam = (x, y, rot, ax, az2, bx, bz, h0, h1, [u0, v0, u1, v1], doble) => {
    const t = laminas.de(x, y), C = Math.cos(rot), S = Math.sin(rot), w = (lx, lz) => [x + lx * C + lz * S, -y - lx * S + lz * C], a = w(ax, az2), b = w(bx, bz), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
    for (const s of doble ? [1, -1] : [1]) { const [p, q] = s > 0 ? [a, b] : [b, a], e = s * .012; t.p.push(p[0] + nx * e, h0, p[1] + nz * e, q[0] + nx * e, h0, q[1] + nz * e, q[0] + nx * e, h1, q[1] + nz * e, p[0] + nx * e, h1, p[1] + nz * e); t.u.push(u0, v0, u1, v0, u1, v1, u0, v1); for (let i = 0; i < 4; i++) t.n.push(nx * s, 0, nz * s); }
  };
  // mancha o pintura sobre el piso, cuatro puntos [x, y]
  const pinta = (q, col, y = .085) => { const t = suelo.de(q[0][0], q[0][1]); const v = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]); for (const p of v > 0 ? q : [q[0], q[3], q[2], q[1]]) { t.p.push(p[0], y, -p[1]); t.n.push(0, 1, 0); t.c.push(...col); } };
  const sombra = (x, y, rot, a, b, f = .42) => { const C = Math.cos(rot), S = Math.sin(rot); pinta([[-a, -b], [a, -b], [a, b], [-a, b]].map(([p, q]) => [x + p * C - q * S, y + p * S + q * C]), [0, 0, 0, f], .075); };

  // que tan lejos queda la pista (primero a saltos, despues fino)
  const n = pista.n, r = { s: 0, d: 0, w: 0 }, zonas = new Map();
  const pega = (x, y) => { const zx = Math.floor(x / 14), zy = Math.floor(y / 14), zk = zx * 1e4 + zy; let m = 1e12, b = zonas.get(zk); if (b === undefined) { const cx = zx * 14 + 7, cy = zy * 14 + 7; b = 0; for (let i = 0; i < n; i += 2) { const d = (pista.x[i] - cx) ** 2 + (pista.y[i] - cy) ** 2; if (d < m) { m = d; b = i; } } zonas.set(zk, b); m = 1e12; } for (let j = b - 7; j <= b + 7; j++) { const i = (j + n) % n, d = (pista.x[i] - x) ** 2 + (pista.y[i] - y) ** 2; if (d < m) { m = d; b = i; } } r.d = Math.abs((x - pista.x[b]) * pista.ty[b] - (y - pista.y[b]) * pista.tx[b]); if (m > (r.d + 12) ** 2) r.d = Math.sqrt(m); r.w = pista.w[b]; r.s = b * pista.paso; return r.d - r.w; };
  const libre = (x, y, q = 0) => { for (const [a, b, d] of macizos) if ((a - x) ** 2 + (b - y) ** 2 < (d + q) ** 2) return false; return true; };
  const solo = (x, y, q) => { for (const [a, b, d] of ocupado) if ((a - x) ** 2 + (b - y) ** 2 < (d + q) ** 2) return false; return true; };

  // ---- cruces: senda peatonal, semaforos y la chapa con el nombre
  const cruces = [], nombres = [];
  for (const q of c.streets) { if (await respiro()) return; for (let i = 0; i + 3 < q.p.length; i += 2) {
    const [x0, y0, x1, y1] = q.p.slice(i, i + 4), dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy); if (l < 8) continue;
    for (let k = 0; k < n; k++) {
      if (Math.abs(pista.x[k] - x0) > l + 6 || Math.abs(pista.y[k] - y0) > l + 6) continue;
      const j = (k + 1) % n, ex = pista.x[j] - pista.x[k], ey = pista.y[j] - pista.y[k], z = dx * ey - dy * ex; if (Math.abs(z) < .75 * l * Math.hypot(ex, ey)) continue;
      const t = ((pista.x[k] - x0) * ey - (pista.y[k] - y0) * ex) / z, u = ((pista.x[k] - x0) * dy - (pista.y[k] - y0) * dx) / z; if (t < 0 || t > 1 || u < 0 || u > 1) continue;
      cruces.push({ s: (k + u) * pista.paso, n: q.n, k: Math.abs(pista.k[k]) });
    }
  } }
  cruces.sort((a, b) => a.s - b.s); let ult = -99; const o = {};
  for (const q of cruces) {
    if (q.s - ult < 38 || q.k > .012) continue; ult = q.s; if (await respiro()) return;
    const partes = q.n.split(','), nom = (partes[0].length > 18 ? partes[0].slice(0, 17) + '.' : partes[0]).replace(/\s*(AV\.?|AVDA\.?)$/, '').trim(); let id = nombres.indexOf(nom); if (id < 0 && nombres.length < 64) id = nombres.push(nom) - 1;
    for (const l of [-1, 1]) {
      const s0 = q.s + l * 7.2; pista.en(s0, 0, o); const w = o.w - .3, tiras = Math.floor(w * 2 / 1.15), gasto = .5 + az() * .28;
      for (let i = 0; i < tiras; i++) { const d = -w + .3 + i * 1.15, e = [[s0 - 1.6, d], [s0 + 1.6, d], [s0 + 1.6, d + .58], [s0 - 1.6, d + .58]].map(([s, f]) => { const v = pista.en(s, f, {}); return [v.x, v.y]; }); pinta(e, alfa('#efece2', gasto + az() * .12)); }
      pinta([[s0 + l * 3, -w], [s0 + l * 3.45, -w], [s0 + l * 3.45, w], [s0 + l * 3, w]].map(([s, f]) => { const v = pista.en(s, f, {}); return [v.x, v.y]; }), alfa('#efece2', gasto));
    }
    pista.en(q.s + 10.5, 0, o); const a = Math.atan2(o.ty, o.tx), w = o.w;
    for (const l of [-1, 1]) { pista.en(q.s + 10.5, l * (w + 2), o); pon('semaforo', o.x, o.y, l < 0 ? a : a, 0, '#fff', 1, 1, -l); }
    if (id >= 0) for (const [l, s] of [[1, -9.5], [-1, 9]]) { pista.en(q.s + s, l * (w + 1.95), o); pon('chapa', o.x, o.y, a + Math.PI / 2); lam(o.x, o.y, a - Math.PI / 2, -.95, 0, .95, 0, 3.1, 3.58, UV.chapa(id), true); }
  }

  // ---- la calzada vivida: tapas, parches y frenadas
  for (let s = 0; s < pista.L; s += 5) {
    if (await respiro()) return;
    const q = az(); pista.en(s, 0, o); const w = o.w, d = (az() * 2 - 1) * (w - 1.6), rec = (la, an, col, y) => pinta([[s - la, d - an], [s + la, d - an], [s + la, d + an], [s - la, d + an]].map(([p, f]) => { const v = pista.en(p, f, {}); return [v.x, v.y]; }), col, y);
    if (q < .13) rec(.8 + az() * 2.6, .5 + az() * .9, [.01, .01, .012, .09 + az() * .09], .07);
    else if (q < .2) { rec(.42, .42, [.02, .02, .022, .75], .08); rec(.32, .32, [.06, .06, .065, .8], .083); }
    else if (q < .28) for (const e of [-.72, .72]) { const la = 3 + az() * 7, t = [[s - la, d + e - .1], [s + la, d + e - .1], [s + la, d + e + .1], [s - la, d + e + .1]].map(([p, f]) => { const v = pista.en(p, f, {}); return [v.x, v.y]; }); pinta(t, [0, 0, 0, .2], .074); }
    else if (q < .33) rec(.3, .08 + w * .02, [.1, .1, .11, .5], .08);
  }

  // ---- cordones: estacionados del lado de la calle, muebles del lado de la vereda
  const pint = ['#e9e7e1', '#e9e7e1', '#c9ccd0', '#8d9298', '#3b3f45', '#24272b', '#b3261f', '#23508c', '#6e7b52', '#d9c9a4'], lineas = ['#c4281f', '#1c5aa6', '#1d7d4c', '#e0a21b', '#7a2b86'];
  for (const e of c.edges) {
    let p = []; for (let i = 0; i < e.length; i += 2) p.push([e[i] / 20, e[i + 1] / 20]);
    let ar = 0; for (let i = 0; i + 1 < p.length; i++) ar += p[i][0] * p[i + 1][1] - p[i + 1][0] * p[i][1]; if (ar < 0) p.reverse();
    for (let i = 0; i + 1 < p.length; i++) {
      const [x0, y0] = p[i], dx = p[i + 1][0] - x0, dy = p[i + 1][1] - y0, l = Math.hypot(dx, dy); if (l < 9) continue; if (await respiro()) return; const tx = dx / l, ty = dy / l, rot = Math.atan2(ty, tx);
      const en = (a, f) => [x0 + tx * a + ty * f, y0 + ty * a - tx * f]; // f positivo: hacia la calle
      for (let a = 7.5; a < l - 7;) {
        const [x, y] = en(a, 1.12), q = pega(x, y); if (q > lejos || q < 2.75) { a += 5.6; continue; }
        if (q > 4.6 && a + 12 < l - 6 && az() < .05) { const [bx, by] = en(a + 4, 1.5); pon('colectivo', bx, by, rot + (az() < .5 ? Math.PI : 0), .03, de(lineas)); sombra(bx, by, rot, 5.5, 1.5); a += 12.5; continue; }
        if (az() < .7 * rara && libre(x, y, 3)) { const t = az(), taxi = t > .9; if (t < .07) { for (let j = 0; j < 4; j++) { const [mx, my] = en(a - 1.6 + j, .95); pon('moto', mx, my, rot + Math.PI / 2 + .25, .02, de(pint)); } } else { pon(t < .5 ? 'hatch' : t < .84 || taxi ? 'sedan' : 'furgon', x, y, rot + (az() < .5 ? Math.PI : 0) + (az() - .5) * .06, .02, taxi ? '#1b1c1f' : de(pint)); sombra(x, y, rot, 2.25, 1.02); } }
        else if (az() < .12) { pon('contenedor', x, y, rot, .02); sombra(x, y, rot, 1.1, .7); }
        a += 5.5 + az() * .9;
      }
      for (let a = 3.5 + az() * 5; a < l - 3.5; a += (6 + az() * 7) / rara) {
        const [x, y] = en(a, -1), q = pega(x, y); if (q > lejos * .75 || q < 2.2) continue; const lugar = l > 30 && a > 9 && a < l - 9 && q < 32, t = az();
        if (lugar && t < .1) { const [kx, ky] = en(a, -1.35); if (!solo(kx, ky, 4)) continue; pon('diarios', kx, ky, rot, .16); lam(kx, ky, rot, -1.5, .77, 1.5, .77, .55, 2.15, UV.revistas); lam(kx, ky, rot, 1.5, -.77, -1.5, -.77, .55, 2.15, UV.revistas); ocupado.push([kx, ky, 2.3]); }
        else if (lugar && t < .15) { const [kx, ky] = en(a, -1.4); if (!solo(kx, ky, 4)) continue; pon('flores', kx, ky, rot, .16); ocupado.push([kx, ky, 2]); }
        else if (lugar && t < .27) { const [kx, ky] = en(a, -1.2); if (!solo(kx, ky, 6)) continue; pon('parada', kx, ky, rot, .16); const k = az() * 3 | 0; lam(kx, ky, rot, 1.99, .62, 1.99, -.62, .3, 2.3, UV.panel(k)); lam(kx, ky, rot, 1.81, -.62, 1.81, .62, .3, 2.3, UV.panel((k + 1) % 3)); pon('poste', ...en(a - 3, -.5), rot, .16); const [sx, sy] = en(a - 3, -.5); lam(sx, sy, rot + Math.PI / 2, -.28, 0, .28, 0, 2.05, 3.0, UV.panel(3), true); ocupado.push([kx, ky, 2.6]); }
        else if (t < .4) pon('tacho', x, y, rot, .16); else if (t < .47) pon('buzon', x, y, rot, .16); else if (t < .62) pon('maceta', x, y, rot, .16, '#fff', 1.1, 1.1, 1.1);
        else if (t < .7) { const [bx, by] = en(a, -1.1); pon('banco', bx, by, rot, .16); } else if (t < .78) for (let j = 0; j < 3; j++) { const [mx, my] = en(a + j * .8, -.9); pon('moto', mx, my, rot + Math.PI / 2, .16, de(pint)); }
        else if (t < .88 && q < 25) { const [bx, by] = en(a, -1.7); if (!solo(bx, by, 2)) continue; pon('mesas', bx, by, rot, .16, de(['#c8261d', '#1d7d4c', '#f0a92b', '#23508c', '#f4f0e4'])); ocupado.push([bx, by, 1.4]); }
      }
    }
  }

  // ---- frentes: toldos, marquesinas, carteles salientes, banderas, cornisas y tanques
  const casas = new Map();
  for (const f of c.photo) { const k = f[0] + ',' + f[1] + ',' + f[2] + ',' + f[3], v = casas.get(k); if (!v) casas.set(k, [f[0] / 20, f[1] / 20, f[2] / 20, f[3] / 20, f[4] / 20, f[5] / 20, f]); else { v[4] = Math.min(v[4], f[4] / 20); v[5] = Math.max(v[5], f[5] / 20); } }
  const TOL = ['#b3261f', '#1f6b4a', '#22508e', '#d98a1c', '#5b2a6b', '#7a1420', '#2f8f9b'];
  for (const [x0, y0, x1, y1, z0, z1] of casas.values()) {
    if (await respiro()) return;
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy); if (l < 3.2) continue; const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, q = pega(mx, my); if (q > lejos || q < 1) continue;
    const tx = dx / l, ty = dy / l, rot = Math.atan2(ty, tx), en = (a, f) => [x0 + tx * a + ty * f, y0 + ty * a - tx * f]; if (!libre(mx, my)) continue;
    if (z1 > 6) pon('cornisa', ...en(l / 2, 0), rot, z1, de(['#d8cdb8', '#cfc6b6', '#bdb3a4', '#e0d8c8']), l);
    if (z1 > 9 && z1 < 60 && az() < .3 * rara) pon(az() < .55 ? 'tanque' : 'antena', ...en(l * (.3 + az() * .4), -4), rot, z1);
    if (z0 > 1 || q > lejos * .6) continue;
    for (let a = .6; a + 3 < l; a += 0) {
      const w = Math.min(l - a - .4, 3.2 + az() * 2.4), t = az(), m = a + w / 2;
      if (t < .36) { const [x, y] = en(m, .05); pon('toldo', x, y, rot, 3.35, de(TOL), w, 1, 1); if (az() < .7) lam(x, y, rot, -Math.min(w / 2, 1.9), .1, Math.min(w / 2, 1.9), .1, 3.42, 3.42 + Math.min(w, 3.8) / 4, UV.marquesina(az() * 16 | 0)); }
      else if (t < .5) { const [x, y] = en(m, .12), b = Math.min(w / 2, 2.4); pon('cornisa', x, y, rot, 3.36, '#5a5d61', b * 2, .5, .4); lam(x, y, rot, -b, .1, b, .1, 3.4, 3.4 + b / 2, UV.marquesina(az() * 16 | 0)); }
      if (az() < .2) { const [x, y] = en(a, .02), h = 4.3 + az() * 2; pon('ménsula', x, y, rot, h + .35); lam(x, y, rot, 0, 1.2, 0, .25, h, h + 1.9, UV.saliente(az() * 16 | 0), true); }
      else if (az() < .05) pon('bandera', ...en(a, .05), rot, 4.6);
      a += w + .5 + az() * 2;
    }
  }

  // ---- medianeras: murales, publicidad pintada y aires acondicionados
  let van = 0, turno = 0; const puestos = [], grande = (q) => Math.min(Math.hypot(q[2] - q[0], q[3] - q[1]), q[5] - q[4]);
  for (const [a0, b0, a1, b1, h0, h1, , , , tipo] of c.plain.filter(q => q[9] < 2 && grande(q) > 100).sort((a, b) => Math.min(360, grande(b)) - Math.min(360, grande(a)))) { // primero los paños grandes
    if (await respiro()) return;

    const x0 = a0 / 20, y0 = b0 / 20, dx = a1 / 20 - x0, dy = b1 / 20 - y0, l = Math.hypot(dx, dy), z0 = h0 / 20, z1 = h1 / 20; if (l < 5 || z1 < 7 || z1 - z0 < 5) continue;
    const tx = dx / l, ty = dy / l, mx = x0 + dx / 2, my = y0 + dy / 2, q = pega(mx, my); if (q > lejos || q < 1.2) continue; const rot = Math.atan2(ty, tx);
    const lado2 = Math.min(l * .86, (z1 - Math.max(z0, 3.4)) * .86, 17);
    if (lado2 > 6 && q < 42 && van < (tactil ? 110 : 190) && puestos.every(([a, b]) => (a - mx) ** 2 + (b - my) ** 2 > 25 * 25)) { const b = lado2 / 2, z = z1 - lado2 - (z1 - Math.max(z0, 3.4) - lado2) * .35; lam(mx, my, rot, -b, .13, b, .13, z, z + lado2, UV.mural(turno++ % 8)); puestos.push([mx, my]); van++; continue; }
    if (!tactil || q < 25) for (let i = 0; i < Math.min(6, l * (z1 - z0) / 70); i++) if (az() < .6) { const a = 1 + az() * (l - 2); pon('aire', x0 + tx * a, y0 + ty * a, rot, Math.max(z0, 3) + az() * (z1 - Math.max(z0, 3) - 1.5)); }
  }

  // ---- plazas: arbustos, canteros con flores, bancos y faroles
  for (const g of c.green) {
    if (await respiro()) return;
    const v = g.map(q => q / 20), ar = Math.abs((v[2] - v[0]) * (v[5] - v[1]) - (v[3] - v[1]) * (v[4] - v[0])) / 2; let k = ar / (tactil ? 190 : 95); k = Math.floor(k) + (az() < k % 1); k = Math.min(k, 260);
    for (let i = 0; i < k; i++) {
      let a = az(), b = az(); if (a + b > 1) { a = 1 - a; b = 1 - b; } const x = v[0] + a * (v[2] - v[0]) + b * (v[4] - v[0]), y = v[1] + a * (v[3] - v[1]) + b * (v[5] - v[1]), q = pega(x, y); if (q < 4 || q > lejos || !libre(x, y, 2)) continue;
      const t = az(), rot = az() * 6.3, e = .8 + az() * .9; if (t < .5) pon('arbustos', x, y, rot, .15, '#fff', e, e, e); else if (t < .72) pon('cantero', x, y, rot, .18, de(['#e5536f', '#f2b32e', '#f5f2ea', '#b05bb8', '#e8702f']), e, 1, e); else if (t < .86) pon('farol', x, y, rot, .18); else pon('banco', x, y, rot, .18);
    }
  }

  // ---------------------------------------------------------------- a la placa
  const cerca = (tr) => [...tr.m.entries()].map(([k, t]) => { const [a, b] = k.split(',').map(Number); return [Math.hypot((a + .5) * tr.l - inicio.x, (b + .5) * tr.l - inicio.y), t]; }).sort((a, b) => a[0] - b[0]).map(q => q[1]); // primero lo que rodea la largada
  const mat = conNoche(new T.MeshLambertMaterial({ vertexColors: true }), false, .55);
  const armar = (t) => {
    const p = new Float32Array(t.v * 3), nn = new Int8Array(t.v * 4), cc = new Uint8Array(t.v * 4); let i = 0;
    for (const [m, x, y, z, C, S, cr, cg, cb, ex, ey, ez] of t.cosas) {
      const vuelta = ez < 0; // espejado: se invierte el orden para que mire para afuera
      for (let j = 0; j < m.v; j++, i++) {
        const q = vuelta ? j - j % 3 + [0, 2, 1][j % 3] : j, lx = m.p[q * 3] * ex, ly = m.p[q * 3 + 1] * ey, lz = m.p[q * 3 + 2] * ez, a = m.n[q * 3] / ex, b = m.n[q * 3 + 1] / ey, d = m.n[q * 3 + 2] / ez, h = 127 / (Math.hypot(a, b, d) || 1), k = m.propio[q];
        p[i * 3] = x + lx * C + lz * S; p[i * 3 + 1] = z + ly; p[i * 3 + 2] = -y - lx * S + lz * C;
        nn[i * 4] = (a * C + d * S) * h; nn[i * 4 + 1] = b * h; nn[i * 4 + 2] = (-a * S + d * C) * h;
        cc[i * 4] = Math.min(255, m.c[q * 3] * (k ? cr : 1) * 255 + .5); cc[i * 4 + 1] = Math.min(255, m.c[q * 3 + 1] * (k ? cg : 1) * 255 + .5); cc[i * 4 + 2] = Math.min(255, m.c[q * 3 + 2] * (k ? cb : 1) * 255 + .5); cc[i * 4 + 3] = 255;
      }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(nn, 4, true)); g.setAttribute('color', new T.BufferAttribute(cc, 4, true));
    g.computeBoundingSphere(); for (const a of Object.values(g.attributes)) a.onUpload(function () { this.array = null; }); // ya esta en la placa: no se guarda dos veces
    const o3 = new T.Mesh(g, mat); o3.castShadow = !tactil; o3.receiveShadow = true; t.cosas = null; poner(o3);
  };
  const plano = (t, m, orden) => { if (!t.p.length) return; const g = new T.BufferGeometry(), ix = []; for (let i = 0; i < t.p.length / 3; i += 4) ix.push(i, i + 1, i + 2, i, i + 2, i + 3); g.setAttribute('position', new T.Float32BufferAttribute(t.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(t.n, 3)); if (t.u.length) g.setAttribute('uv', new T.Float32BufferAttribute(t.u, 2)); if (t.c.length) g.setAttribute('color', new T.Float32BufferAttribute(t.c, 4)); g.setIndex(ix); const o3 = new T.Mesh(g, m); o3.receiveShadow = true; o3.renderOrder = orden; poner(o3); };
  const mSuelo = new T.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  for (const t of cerca(suelo)) { if (await respiro()) return; plano(t, mSuelo, 1); }
  if (await respiro()) return; const dibujo = lamina(nombres, tactil), mLam = conNoche(new T.MeshLambertMaterial({ map: dibujo }), true, .6);
  for (const t of cerca(laminas)) { if (await respiro()) return; plano(t, mLam, 0); }
  const cuenta = { bultos: 0, vertices: 0, murales: van, cruces: nombres.length };
  for (const t of cerca(bultos)) { if (await respiro()) return; cuenta.bultos += t.cosas.length; cuenta.vertices += t.v; armar(t); }
  return { ocupado, cuenta };
}
