"""The public of the club: each neighbour photographed twice, quiet and cheering, in one picture.

    python publico.py out_dir first last    renders some of them to TMP/vecino-*.png
    python publico.py out_dir juntar        puts them all together
"""
import sys
import tempfile

import numpy as np
from PIL import Image

TMP = tempfile.gettempdir()
CELDA = (160, 256)
BAJO, ALTO = 0.66, 2.10  # metres of each one that are seen
VECINOS = [
    dict(peinado="rulos", pelo="#2b1a10", piel="#c48a60", remera="#d23a2c", ancho=0.95, fuerza=0.9),
    dict(peinado="rodete", pelo="#8a4a1e", piel="#e8b593", remera="#f2b92f", mujer=True, ancho=0.9, fuerza=0.85, aros=True, labio="#b23a48"),
    dict(peinado="pelado", pelo="#8f8a84", piel="#d99f78", remera="#2a6fb0", bigote=True, panza=1.2, ancho=1.12, fuerza=1.0),
    dict(peinado="jopo", pelo="#c48a3a", piel="#ecbd9c", remera="#1f7a5c", ancho=0.95, fuerza=0.9),
    dict(peinado="rulos", pelo="#15100e", piel="#7a4a2e", remera="#f3e6c4", ancho=1.0, fuerza=1.0),
    dict(peinado="rodete", pelo="#c9c4bd", piel="#dea883", remera="#8f3a91", mujer=True, panza=1.1, ancho=1.0, fuerza=0.9, aros=True),
    dict(peinado="jopo", pelo="#1d1410", piel="#b97f58", remera="#74acdf", ancho=1.04, fuerza=1.05, vincha="#ffffff"),
    dict(peinado="rulos", pelo="#a3401c", piel="#efc3a4", remera="#3b4252", mujer=True, ancho=0.9, fuerza=0.85),
]


def uno(i, pose, ruta):
    import bpy
    import gente
    import ver
    from sdf import mesh

    p = dict(dict(vivo="#ffffff", short="#2a3348", cinto="#2a3348", bota="#222222", letra="", guantes="#fff", cara=dict(mandibula=0.84 if VECINOS[i].get("mujer") else 1.0, nariz=0.9 + (i % 3) * 0.15)), **VECINOS[i], pose=pose)
    f, _ = gente.persona(p)
    F = lambda P: np.min(np.stack(list(f(P).values())), 0)
    v, t = mesh(F, (-0.6, 0.62, -0.3), (0.6, 2.12, 0.42), 0.005)
    pal = dict(labio=p.get("labio", "#a8584a"), bucal="#f4f4f4", vincha=p.get("vincha", "#fff"), oro="#f2c14b", suela="#fff", cordon="#fff", **{k: p[k] for k in ("piel", "pelo", "remera", "vivo", "short", "cinto", "bota")})
    c = []
    for k in range(0, len(v), 200000):
        r = f(v[k : k + 200000].astype(np.float32)); n = list(r)
        c.append(np.array([gente.color(pal[x] if len(pal[x]) == 7 else "#ffffff") for x in n])[np.argmin(np.stack([r[x] for x in n]), 0)])
    s = ver.escena(CELDA[0] * 2, CELDA[1] * 2, 32)
    s.render.film_transparent = True; s.render.image_settings.color_mode = "RGBA"; s.view_settings.exposure = -0.1
    ver.malla(v, t, np.concatenate(c), 0.7)
    for l in (-1, 1):
        c0 = np.array(gente.OJO) * gente.GRANDE * [l, 1, 1] + gente.CAB
        for r, z, col in ((gente.R_OJO, 0, (.8, .8, .78, 1)), (.0135, .0165, (.03, .015, .01, 1))):
            bpy.ops.mesh.primitive_uv_sphere_add(radius=r * gente.GRANDE, location=(c0[0], -c0[2] - z * gente.GRANDE, c0[1])); bpy.ops.object.shade_smooth()
            m = bpy.data.materials.new("o"); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]; b.inputs[0].default_value = col; b.inputs["Roughness"].default_value = .2; bpy.context.object.data.materials.append(m)
        a, b = mesh(lambda P: gente.sueltas(p, (P * [l, 1, 1]).astype(np.float32))[0], (-.09, .13, .05), (.09, .19, .13), .002)
        ver.malla(a * gente.GRANDE + gente.CAB, b, np.tile(gente.color(p["pelo"]), (len(a), 1)))
    ver.camara((0, 1.75, 5.2), (0, (BAJO + ALTO) / 2, 0))
    k = bpy.context.scene.camera.data; k.type = "ORTHO"; k.ortho_scale = ALTO - BAJO
    s.render.filepath = ruta; bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    dest = sys.argv[1]
    if sys.argv[2] == "juntar":
        w, h = CELDA
        im = Image.new("RGBA", (w * len(VECINOS), h * 2))
        for i in range(len(VECINOS)):
            for j, q in enumerate(("quieto", "festejo")):
                im.paste(Image.open(f"{TMP}/vecino-{i}-{q}.png").resize(CELDA, Image.LANCZOS), (i * w, j * h))
        im.save(f"{dest}/publico-1.webp", quality=84, method=6)
    else:
        for i in range(int(sys.argv[2]), int(sys.argv[3])):
            for q in ("quieto", "festejo"): uno(i, q, f"{TMP}/vecino-{i}-{q}.png")
