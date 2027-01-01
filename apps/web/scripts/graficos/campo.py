"""The golf course: the sky with the mountains all around, the trees and the club house. What is far is a
photograph and what stands on the grass are flat pictures that turn to whoever looks.

    python campo.py out_dir cielo|arboles|casa [samples]
"""
import math
import sys

import bpy
import numpy as np
from mathutils import Vector
from PIL import Image
from scipy import ndimage
from barrio import cielo, sol
from taller import B, Mat, TMP, ajustar, caja, letras, lin, objeto, panorama, pon, tubo, vacio

ALTO, GIRO = 51, 221.8  # the sun of the game


def perlin(x, z, seed):
    r = np.random.default_rng(seed); g = r.uniform(0, 2 * math.pi, (256, 256)); xi, zi = np.floor(x).astype(int), np.floor(z).astype(int); fx, fz = x - xi, z - zi
    def e(i, j): a = g[(xi + i) % 256, (zi + j) % 256]; return np.cos(a) * (fx - i) + np.sin(a) * (fz - j)
    s = lambda t: t * t * t * (t * (6 * t - 15) + 10); u, v = s(fx), s(fz)
    return ((e(0, 0) * (1 - u) + e(1, 0) * u) * (1 - v) + (e(0, 1) * (1 - u) + e(1, 1) * u) * v) * 1.5


def crestas(x, z, n, seed):
    """Sharp ridges, each finer one only where there is already a mountain."""
    a = np.zeros(x.shape); w = np.ones(x.shape); k = 1.0; f = 1.0
    for i in range(n):
        v = (1 - np.abs(perlin(x * f, z * f, seed + i))) ** 2 * w; a += v * k; w = np.clip(v * 1.6, 0, 1); f *= 2.03; k *= .5
    return a / 2


def anillo(r0, r1, nr, nt, alto, color, niebla):
    """Land all around between two distances. `alto(x, z, u)` and `color(y, slope, x, z)`, both on whole lists."""
    t = np.linspace(0, 2 * math.pi, nt, endpoint=False); u = np.linspace(0, 1, nr); R, A = np.meshgrid(r0 + (r1 - r0) * u, t, indexing="ij"); U = np.repeat(u[:, None], nt, 1)
    X, Z = R * np.cos(A), R * np.sin(A); Y = alto(X, Z, U)
    me = bpy.data.meshes.new("m"); i = np.arange(nr * nt).reshape(nr, nt); q = np.stack([i[:-1], np.roll(i, -1, 1)[:-1], np.roll(i, -1, 1)[1:], i[1:]], -1).reshape(-1, 4)
    me.from_pydata(np.stack([X, -Z, Y], -1).reshape(-1, 3).tolist(), [], q.tolist()); me.polygons.foreach_set("use_smooth", [True] * len(q))
    N = np.zeros(nr * nt * 3, np.float32); me.vertices.foreach_get("normal", N); N = np.abs(N.reshape(nr, nt, 3)[..., 2])
    c = color(Y, N, X, Z); at = me.color_attributes.new("c", "FLOAT_COLOR", "POINT"); at.data.foreach_set("color", np.concatenate([c, np.ones((nr, nt, 1))], -1).astype(np.float32).ravel())
    m = Mat("#ffffff", 1); v = m.n.new("ShaderNodeVertexColor"); v.layer_name = "c"; m.l.new(v.outputs[0], m.b.inputs["Base Color"]); m.b.inputs["Specular IOR Level"].default_value = 0
    em = m.n.new("ShaderNodeEmission"); em.inputs[0].default_value = lin("#a9c6e2"); em.inputs[1].default_value = .5; mx = m.n.new("ShaderNodeMixShader"); mx.inputs[0].default_value = niebla
    m.l.new(m.b.outputs[0], mx.inputs[1]); m.l.new(em.outputs[0], mx.inputs[2]); m.l.new(mx.outputs[0], m.n["Material Output"].inputs[0]); objeto(me, m)


C = lambda h: np.array(lin(h)[:3])
paso = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))
mez = lambda a, b, k: a + (b - a) * k[..., None]


def lejos(dest, n):
    s = vacio(); cielo(s, ALTO, GIRO, .62, .105, .34, "#ffffff", .35); sol(ALTO - 14, GIRO + 22, 3.2, "#fff0d8")
    def andes(x, z, u): a = np.arctan2(z, x); return (.42 + .95 * crestas(x / 2600, z / 2600, 6, 5) * (1 + .22 * np.sin(a * 3 + 1))) ** 1.5 * 1500 * np.sin(np.clip(u * 1.9, 0, 1) * math.pi / 2) - 250
    def roca(y, n, x, z):
        k = perlin(x / 300, z / 300, 9); c = mez(np.broadcast_to(C("#7d6a5c"), (*y.shape, 3)), C("#5b5560"), paso(-.3, .4, k)); c = mez(c, C("#6f7a4c"), paso(520, 180, y + k * 120) * paso(.5, .8, n))
        return mez(c, C("#f7faff"), paso(760, 900, y + k * 130 + perlin(x / 90, z / 90, 3) * 90) * paso(.20, .42, n))
    anillo(6000, 10500, 150, 3000, andes, roca, .38)
    def cerros(x, z, u): return (35 + 260 * crestas(x / 1500, z / 1500, 6, 31)) * np.sin(u * math.pi) ** .8 - 20
    def monte(y, n, x, z): k = perlin(x / 38, z / 38, 2); c = mez(np.broadcast_to(C("#76874a"), (*y.shape, 3)), C("#3c5a2c"), paso(-.15, .25, k + perlin(x / 260, z / 260, 4))); return mez(c, C("#a08f5c"), paso(120, 220, y) * .6)
    anillo(2300, 3900, 90, 3000, cerros, monte, .22)
    def llano(x, z, u): return np.maximum(0, perlin(x / 40, z / 40, 6) + .1) * 22 * paso(.25, .6, u) - 6
    def bosque(y, n, x, z): return mez(np.broadcast_to(C("#7c8442"), (*y.shape, 3)), C("#35522a"), paso(-3, 5, y))
    anillo(60, 1500, 130, 1600, llano, bosque, .09)
    ajustar(s, n, .55); panorama(s, f"{TMP}/c.png", 4096, (-180, 180), (-4, 50), (0, 14, 0))
    Image.open(f"{TMP}/c.png").convert("RGB").save(f"{dest}/cielo-1.webp", quality=84, method=6)


# ------------------------------------------------------------------ flat pictures
def hojas(grupos, n, t, color, seed, largo=.55, cae=0.0, var=(.55, 1.5)):
    """`grupos`: lumps [x, y, z, width, height] in metres, full of leaves as long as `t`."""
    r = np.random.default_rng(seed); g = np.array(grupos, float); vol = g[:, 3] ** 2 * g[:, 4]; g = g[r.choice(len(g), n, p=vol / vol.sum())]
    q = r.normal(size=(n, 3)); q /= np.linalg.norm(q, axis=1, keepdims=True); q *= r.uniform(.45, 1, (n, 1)) ** .5; c = np.stack([g[:, 0], -g[:, 2], g[:, 1]], 1) + q * g[:, [3, 3, 4]]
    a = r.normal(size=(n, 3)) + q; a /= np.linalg.norm(a, axis=1, keepdims=True); u = np.cross(a, r.normal(size=(n, 3)) * [1, 1, 1 - cae]); u /= np.linalg.norm(u, axis=1, keepdims=True); w = np.cross(a, u)
    if cae: w = w * (1 - cae) + np.array([0, 0, -1.0]) * cae
    k = t * r.uniform(.7, 1.3, (n, 1)); v = np.stack([c - w * k, c + u * k * largo, c + w * k, c - u * k * largo], 1).reshape(-1, 3)
    me = bpy.data.meshes.new("h"); me.from_pydata(v.tolist(), [], np.arange(n * 4).reshape(-1, 4).tolist())
    m = Mat(color, .55); ge = m.n.new("ShaderNodeNewGeometry"); hs = m.n.new("ShaderNodeHueSaturation"); hs.inputs["Color"].default_value = lin(color); mr = m.n.new("ShaderNodeMapRange"); mr.inputs[3].default_value, mr.inputs[4].default_value = var
    m.l.new(ge.outputs["Random Per Island"], mr.inputs[0]); m.l.new(mr.outputs[0], hs.inputs["Value"]); m.l.new(hs.outputs[0], m.b.inputs["Base Color"])
    tr = m.n.new("ShaderNodeBsdfTranslucent"); m.l.new(hs.outputs[0], tr.inputs[0]); mx = m.n.new("ShaderNodeMixShader"); mx.inputs[0].default_value = .35; m.l.new(m.b.outputs[0], mx.inputs[1]); m.l.new(tr.outputs[0], mx.inputs[2]); m.l.new(mx.outputs[0], m.n["Material Output"].inputs[0]); objeto(me, m)


def rama(a, b, r0, r1, mat, tuerce, rr, n=6):
    a, b = np.array(a, float), np.array(b, float); ant = a
    for i in range(1, n + 1):
        k = i / n; p = a + (b - a) * k + (rr.normal(0, tuerce, 3) * math.sin(k * math.pi) if i < n else 0); tubo(tuple(ant), tuple(p), r0 + (r1 - r0) * k, mat, 10); ant = p


def eucalipto(seed):
    r = np.random.default_rng(seed); co = Mat("#cfc2ae", .8).sucio(.45, 3); G = []
    top = (r.normal(0, .3), 11.6, 0); rama((0, -.3, 0), top, .24, .07, co, .12, r, 9)
    for i in range(13):
        y = 4.2 + i * .60 + r.uniform(-.2, .2); a = i * 2.4 + r.uniform(-.4, .4); L = (1.05 + 1.25 * math.sin((y - 3.6) / 10 * math.pi)) * r.uniform(.75, 1.1); p = (math.cos(a) * L, y + .9 + L * .25, math.sin(a) * L)
        rama((top[0] * y / 12, y - .4, 0), p, .07, .02, co, .06, r, 4); G += [(p[0], p[1] + .1, p[2], r.uniform(.85, 1.25), r.uniform(.6, .95)), (p[0] * .6, p[1] - .2, p[2] * .6, .85, .8)]
    G += [(top[0], 11.9, 0, 1.1, 1.0), (top[0] + .4, 11.0, .3, 1.1, .9), (0, 9, 0, 1.2, 1.3)]; hojas(G, 42000, .12, "#64863c", seed, .30, .45, (.5, 1.6)); return 6.6, 13.9


def pino(seed):
    r = np.random.default_rng(seed); co = Mat("#5b4030", .9).sucio(.4, 6); tubo((0, -.2, 0), (0, 8.5, 0), .13, co, 10); G = []
    for k in range(26):
        y = .8 + k * .31; R = (1 - (y - .5) / 8.75) ** .9 * 2.25 * (1 + .10 * math.sin(k * 2.3)); n = max(3, int(R * 7))
        for i in range(n):
            a = i / n * 2 * math.pi + k * 1.3; l = R * r.uniform(.78, 1.08)
            for q in (.35, .62, .88): G.append((math.cos(a) * l * q, y - l * q * .42 + .1 + r.uniform(-.12, .12), math.sin(a) * l * q, .22 + .16 * (1 - q) + .05 * R, .17))
    G.append((0, 8.7, 0, .13, .45)); hojas(G, 60000, .11, "#3a6a33", seed, .17, .35, (.45, 1.6)); return 5.4, 9.5


def ombu(seed):
    r = np.random.default_rng(seed); co = Mat("#7a6248", .9).sucio(.45, 2.5); G = []
    for i in range(7): a = i / 7 * 6.28; tubo((math.cos(a) * .75, -.2, math.sin(a) * .75), (math.cos(a) * .18, .75, math.sin(a) * .18), .24, co, 10)
    rama((0, 0, 0), (0, 1.9, 0), .52, .38, co, .04, r, 3)
    for i in range(11):
        a = i * 2.4; L = r.uniform(1.6, 3.3) * (1 if i % 3 else .5); p = (math.cos(a) * L, 4.5 + r.uniform(-.5, 1.1) + (1.3 if i % 3 == 0 else 0), math.sin(a) * L); rama((0, 1.7, 0), p, .22, .06, co, .14, r, 5)
        G += [(p[0], p[1] + .25, p[2], r.uniform(1.15, 1.5), r.uniform(.8, 1.05)), (p[0] * .6, p[1] + .8, p[2] * .6, 1.1, .8)]
    G += [(0, 6.5, 0, 1.6, .95), (1.2, 6.2, .5, 1.3, .8), (-1.3, 6.1, .4, 1.3, .8)]; hojas(G, 30000, .135, "#4f8035", seed, .6, 0, (.55, 1.5)); return 10.2, 8.1


def retrato(s, ruta, w, h, px, n, y0=0.0, exp=.75):
    """Seen straight from the front, with nothing behind."""
    s.render.film_transparent = True; ajustar(s, n, exp); s.render.image_settings.color_mode = "RGBA"
    c = bpy.data.cameras.new("c"); c.type = "ORTHO"; c.ortho_scale = max(w, h); o = bpy.data.objects.new("c", c); s.collection.objects.link(o); o.location = B(0, h / 2 + y0, 60); o.rotation_euler = (math.pi / 2, 0, 0); s.camera = o
    s.render.resolution_x, s.render.resolution_y = px; s.render.filepath = ruta; bpy.ops.render.render(write_still=True); return Image.open(ruta).convert("RGBA")


def sangrar(im):
    """Colour under what cannot be seen, or from far away the edges turn dark."""
    a = np.asarray(im, np.float32).copy(); ve = a[..., 3] > 100; i = ndimage.distance_transform_edt(~ve, return_distances=False, return_indices=True); a[..., :3] = a[i[0], i[1], :3]; return Image.fromarray(a.astype(np.uint8))


def ambiente(s): cielo(s, ALTO, GIRO, 1, .15, .3, "#ffffff", .7); sol(ALTO, GIRO, 4.0, "#fff0d8", 2)


def arboles(dest, n):
    """Three kinds and two of each, in cells of 512 by 640: as wide and as high as the numbers say."""
    hoja = Image.new("RGBA", (1536, 1280))
    for i, f in enumerate((eucalipto, pino, ombu)):
        for j in range(2):
            s = vacio(); ambiente(s); w, h = f(11 + i * 5 + j); k = min(512 / w, 640 / h); print(f.__name__, 512 / k, 640 / k, flush=True)
            hoja.paste(sangrar(retrato(s, f"{TMP}/a{i}{j}.png", 512 / k, 640 / k, (512, 640), n)), (i * 512, j * 640))
    hoja.save(f"{dest}/arboles-1.webp", quality=84, method=6, exact=True, alpha_quality=90)


def casa(dest, n):
    """34 metres wide and 17 high."""
    s = vacio(); ambiente(s); r = np.random.default_rng(5)
    cal = Mat("#f4ead4", .85).sucio(.16, .7); te = Mat("#b4492f", .8).sucio(.35, 1.2); ve = Mat("#1f5a46", .45); ma = Mat("#6b4226", .5).sucio(.3, 3); vi = Mat("#1f3440", .1); pi = Mat("#b9a68a", .9).sucio(.4, 2); bl = Mat("#fbf6ea", .6)
    caja((0, 3.5, -4.5), (24, 7, 9), cal); caja((0, .35, .02), (24, .7, .1), pi)
    def faldon(x0, x1, y0, y1, z0, z1, cu=0.0):  # roof with its rows of tiles
        L = math.hypot(y1 - y0, z1 - z0); f = int(L / .34)
        for k in range(f):
            u = (k + .5) / f; e = cu * u
            for x in np.arange(x0 + e + .11, x1 - e, .22): tubo((x, y0 + (y1 - y0) * (u - .6 / f), z0 + (z1 - z0) * (u - .6 / f)), (x, y0 + (y1 - y0) * (u + .6 / f) - .03, z0 + (z1 - z0) * (u + .6 / f)), .10, te, 8)
    faldon(-13, 13, 6.9, 11, .9, -4.5, 7.5); caja((0, 6.86, .75), (26, .22, .25), ma); faldon(-13.4, 13.4, 3.55, 5.0, 4.3, .1); caja((0, 3.5, 4.2), (26.8, .2, .25), ma); caja((0, .12, 2.1), (27, .24, 4.6), pi)
    for i in range(-3, 4):
        caja((i * 4.3, 1.85, 4.0), (.34, 3.4, .34), cal, .03); caja((i * 4.3, .5, 4.0), (.5, .7, .5), pi, .03); caja((i * 4.3, 3.35, 4.0), (.55, .14, .5), ma, .02)
        if i < 3:
            for k in range(13): x = i * 4.3 + .45 + k * .285; i not in (-1, 0) and tubo((x, .25, 4.0), (x, 1.1, 4.0), .022, bl, 8)
            if i not in (-1, 0): caja((i * 4.3 + 2.15, 1.12, 4.0), (3.9, .08, .1), bl)
    for x in (-10, -7, -4, 4, 7, 10):
        caja((x, 1.95, .05), (1.9, 2.3, .14), bl, .02); caja((x, 1.95, .1), (1.65, 2.05, .1), vi); caja((x, 1.95, .16), (.07, 2.05, .05), bl); caja((x, 2.2, .16), (1.65, .06, .05), bl)
        for l in (-1, 1): caja((x + l * 1.28, 1.95, .12), (.6, 2.25, .09), ve, .01)
    caja((0, 1.6, .08), (2.6, 3.0, .15), ma, .02)
    for l in (-1, 1): caja((l * .62, 1.5, .16), (1.1, 2.7, .08), ve, .02); caja((l * .62, 2.0, .2), (.8, 1.2, .04), vi)
    caja((0, 5.95, .25), (15.4, 1.5, .18), ve, .05); letras("CLUB MENDUCH", (0, 5.95, .36), 1.3, Mat("#fbf1d6", .6), 0, .03)
    for x in (-6.5, 7.5): caja((x, 10.6, -4.5), (1.3, 3.2, 1.1), cal); caja((x, 12.25, -4.5), (1.6, .2, 1.4), te)
    tubo((0, 10.8, -4), (0, 16.4, -4), .06, bl); me = bpy.data.meshes.new("b"); P = [B(.06 + u * .2, y, -4 + .18 * math.sin(u * .9)) for u in range(13) for y in (16.2, 14.8)]; me.from_pydata(P, [], [(k * 2, k * 2 + 2, k * 2 + 3, k * 2 + 1) for k in range(12)]); objeto(me, Mat("#74acdf", .8)); caja((1.25, 15.5, -3.9), (2.4, .47, .4), bl)
    for x, c in ((-9.5, "#c8322b"), (-5.2, "#f2b92f"), (5.2, "#2a6fb0"), (9.5, "#c8322b")):  # parasols and their tables
        z = 7.5; tubo((x, 0, z), (x, 2.7, z), .035, bl, 8); m1, m2 = Mat(c, .8), bl
        for k in range(12): a, b = k / 12 * 6.283, (k + 1) / 12 * 6.283; me = bpy.data.meshes.new("s"); me.from_pydata([B(x, 2.95, z), B(x + math.cos(a) * 1.5, 2.25, z + math.sin(a) * 1.5), B(x + math.cos(b) * 1.5, 2.25, z + math.sin(b) * 1.5)], [], [(0, 1, 2)]); objeto(me, m1 if k % 2 else m2)
        caja((x, .78, z), (1.1, .06, 1.1), bl, .02)
        for l in (-1, 1): caja((x + l * .95, .45, z), (.5, .06, .5), ma, .01); caja((x + l * 1.18, .8, z), (.06, .7, .5), ma, .01)
    G = [(x, .45, 5.4 + .2 * math.sin(x * 3), .55, .5) for x in np.arange(-16, 16.1, .6) if abs(x) > 2]; hojas(G, 26000, .07, "#3f6f2e", 3); hojas([(x, .85, 5.75, .35, .2) for x in np.arange(-13.5, 13.6, .8) if abs(x) > 2.4], 2600, .07, "#d8433c", 4, .8)
    for x in (-15, 15): hojas([(x + r.normal(0, .6), 2.6 + k * .55, r.normal(0, .5), 1.1, .7) for k in range(6)], 14000, .11, "#4b7a33", int(x) + 20); tubo((x, -.2, 0), (x, 3, 0), .16, ma)
    im = sangrar(retrato(s, f"{TMP}/casa.png", 34, 17, (1280, 640), n, -.2, .6)); im.save(f"{dest}/casa-1.webp", quality=84, method=6, exact=True, alpha_quality=90)


if __name__ == "__main__":
    n = int(sys.argv[3]) if len(sys.argv) > 3 else 40
    {"cielo": lejos, "arboles": arboles, "casa": casa}[sys.argv[2]](sys.argv[1], n); print("listo", flush=True)
