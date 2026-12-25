// Menos trabajo por cuadro: une piezas fijas que comparten material y esconde lo que esta lejos.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';

const firma = (m) => (Array.isArray(m) || m.onBeforeCompile !== T.Material.prototype.onBeforeCompile || m.transparent ? null : [m.type, m.color?.getHex(), m.emissive?.getHex(), m.userData.f, m.map?.uuid, m.emissiveMap?.uuid, m.side, m.roughness, m.metalness, m.vertexColors, m.flatShading, m.envMapIntensity, m.clearcoat].join());

// Une las mallas sueltas de un grupo. Las que se mueven (userData.movil) quedan como estan.
export function fundir(g) {
  g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), lotes = new Map(), M = new T.Matrix4();
  g.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.userData.movil || !o.visible || o.children.length) return; const f = firma(o.material); if (!f) return;
    const k = [f, o.castShadow, o.receiveShadow, o.renderOrder, Object.keys(o.geometry.attributes).sort()].join('|'); (lotes.get(k) || lotes.set(k, []).get(k)).push(o);
  });
  for (const l of lotes.values()) {
    if (l.length < 2) continue;
    const partes = l.map((o) => { const e = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); e.applyMatrix4(M.multiplyMatrices(inv, o.matrixWorld)); if (M.determinant() < 0) for (const a of Object.values(e.attributes)) for (let i = 0; i < a.count; i += 3) for (let j = 0; j < a.itemSize; j++) { const t = a.getComponent(i + 1, j); a.setComponent(i + 1, j, a.getComponent(i + 2, j)); a.setComponent(i + 2, j, t); } return e; });
    const geo = new T.BufferGeometry();
    for (const n of Object.keys(partes[0].attributes)) { const tam = partes[0].attributes[n].itemSize, v = new Float32Array(partes.reduce((s, p) => s + p.attributes[n].count * tam, 0)); let i = 0; for (const p of partes) { v.set(p.attributes[n].array, i); i += p.attributes[n].count * tam; } geo.setAttribute(n, new T.BufferAttribute(v, tam)); }
    const o = new T.Mesh(geo, l[0].material); o.castShadow = l[0].castShadow; o.receiveShadow = l[0].receiveShadow; o.renderOrder = l[0].renderOrder;
    for (const p of partes) p.dispose(); for (const x of l) { x.removeFromParent(); x.geometry.dispose(); } g.add(o);
  }
}
export const quieto = (g, clavado) => { g.updateMatrixWorld(true); g.traverse((o) => { o.matrixAutoUpdate = false; }); if (clavado) g.updateMatrixWorld = () => {}; }; // clavado: ni se recorre

// Cada pieza se ve hasta cierta distancia; los arboles tienen ademas una version simple para lejos.
export class Recorte {
  constructor() { this.l = []; this.escala = 1; }
  sumar(g, max) { g.traverse((o) => { if (!o.isInstancedMesh && !o.isMesh) return; const s = o.boundingSphere || (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere); if (!s) return; const c = s.center.clone().applyMatrix4(o.matrixWorld); this.l.push({ o, x: c.x, z: c.z, r: s.radius, max: o.userData.max ?? max, min: o.userData.min ?? -Infinity }); }); }
  paso(x, z) { for (const q of this.l) { const d = Math.hypot(q.x - x, q.z - z) - q.r; q.o.visible = d <= q.max * (q.max > 200 ? this.escala : 1) && d > q.min; } }
}
