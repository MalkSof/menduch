"""The ground of each place, seen from above, and the balls.

    python pisos.py out_dir name...        (pasto cesped futbol basquet tenis ...)
"""
import math
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

AZAR = np.random.default_rng(5)


def ruido(h, w, *tam, seed=1):
    """Soft stains of several sizes, in dots, that close on themselves. About -1 to 1."""
    r = np.random.default_rng(seed); t = np.zeros((h, w), np.float32)
    for k, s in enumerate(tam):
        a = ndimage.gaussian_filter(r.normal(size=(h, w)).astype(np.float32), s, mode="wrap"); t += a / a.std() * 0.6 ** k
    return t / t.std() / 2


def rgb(h):
    return np.array([int(h[i : i + 2], 16) for i in (1, 3, 5)], np.float32) / 255


def guardar(im, ruta, q=82):
    Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)).save(ruta, quality=q, method=6)


def pasto(dest, lado=1.3, tam=512):
    """Blades of grass from above, on a tile that repeats. Grey in the middle: it multiplies."""
    import bpy
    from taller import Mat, TMP, ajustar, lin, luz, vacio
    s = vacio(); r = np.random.default_rng(2); N = 26000
    p = r.uniform(0, lado, (N, 2)); a = r.uniform(0, 2 * np.pi, N); l = r.uniform(.03, .075, N); g = r.uniform(.0016, .0034, N)
    u = np.stack([np.cos(a), np.sin(a)], 1); w = np.stack([-u[:, 1], u[:, 0]], 1); al = r.uniform(.02, .06, N)
    V, F = [], []
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            q = p + [dx * lado, dy * lado]; m = ((q > -.1) & (q < lado + .1)).all(1); q = q[m]; k = len(V) * 1
            pts = np.stack([np.c_[q - w[m] * g[m, None], np.zeros(m.sum())], np.c_[q + w[m] * g[m, None], np.zeros(m.sum())],
                            np.c_[q + u[m] * l[m, None] * .55 + w[m] * g[m, None] * .8, al[m] * .8], np.c_[q + u[m] * l[m, None], al[m]], np.c_[q + u[m] * l[m, None] * .55 - w[m] * g[m, None] * .8, al[m] * .8]], 1).reshape(-1, 3)
            b = sum(len(x) for x in V); V.append(pts); F.append(np.arange(len(pts)).reshape(-1, 5) + b)
    me = bpy.data.meshes.new("p"); me.from_pydata(np.concatenate(V).tolist(), [], np.concatenate(F).tolist())
    m = Mat("#6f9a45", .6); ge = m.n.new("ShaderNodeNewGeometry"); mr = m.n.new("ShaderNodeMapRange"); mr.inputs[3].default_value = .6; mr.inputs[4].default_value = 1.5; hs = m.n.new("ShaderNodeHueSaturation"); hs.inputs["Color"].default_value = lin("#6f9a45")
    m.l.new(ge.outputs["Random Per Island"], mr.inputs[0]); m.l.new(mr.outputs[0], hs.inputs["Value"]); m.l.new(hs.outputs[0], m.b.inputs["Base Color"])
    me.materials.append(m.m); o = bpy.data.objects.new("p", me); s.collection.objects.link(o)
    me2 = bpy.data.meshes.new("t"); me2.from_pydata([(-1, -1, 0), (3, -1, 0), (3, 3, 0), (-1, 3, 0)], [], [(0, 1, 2, 3)]); me2.materials.append(Mat("#3a4a22", 1).m); s.collection.objects.link(bpy.data.objects.new("t", me2))
    w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.5, .6, .8, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .8
    l = luz("SUN", (-6, 11, -7), (0, 0, 0), 3.5, "#fff0d2"); ajustar(s, 24, 0); s.view_settings.look = "None"
    c = bpy.data.cameras.new("c"); c.type = "ORTHO"; c.ortho_scale = lado; o = bpy.data.objects.new("c", c); o.location = (lado / 2, lado / 2, 3); s.collection.objects.link(o); s.camera = o
    s.render.resolution_x = s.render.resolution_y = tam; s.render.filepath = f"{TMP}/pasto.png"; bpy.ops.render.render(write_still=True)
    x = np.asarray(Image.open(f"{TMP}/pasto.png").convert("RGB"), np.float32) / 255
    b = np.stack([ndimage.gaussian_filter(x[..., i], 40, mode="wrap") for i in range(3)], -1)
    guardar(0.5 * (x / b) ** 1.0, f"{dest}/pasto-1.webp", 78)


def cesped(dest):
    """The football pitch: 22.3 by 21.1 metres, from behind the goal (top) to behind whoever heads."""
    E = 60; W, H = int(22.3 * E), int(21.1 * E)
    z, x = np.mgrid[0:H, 0:W] / E; x = x - 11.15 + .5 / E; z = z - 6.05 + .5 / E
    banda = 1 / (1 + np.exp(-np.sin(z / 2 * np.pi) * 14))
    c = rgb("#5c9a3c") + (rgb("#74b04a") - rgb("#5c9a3c")) * banda[..., None]
    n = ruido(H, W, 40, 14, 4, seed=3)
    c = c * (1 + .10 * n[..., None]); c = c + np.maximum(0, ruido(H, W, 60, 20, seed=9) - .25)[..., None] * (rgb("#a8ad55") - c) * .5
    # Worn to the earth where everybody stands: in the goal mouth, at the spot and behind it.
    t = np.zeros((H, W))
    for cx, cz, rx, rz, k in ((0, .35, 2.1, .75, 1.25), (0, 7.1, .8, .7, 1.0), (0, 0, 2.6, .25, .5), (-4.6, 3.2, .5, .3, .5), (3.9, 5.4, .6, .35, .45)):
        t = np.maximum(t, k * np.exp(-(((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2)))
    t = np.clip((t + .34 * ruido(H, W, 9, 3, 1.2, seed=4) - .48) * 3.2, 0, 1)
    tierra = rgb("#a9805a") * (1 + .12 * ruido(H, W, 12, 3, 1, seed=6))[..., None]
    c = c + (tierra - c) * (t * .9)[..., None]
    raya = np.zeros((H, W))
    def r(x0, z0, x1, z1, g=.055):
        nonlocal raya
        d = np.hypot(x - np.clip(x, x0, x1), z - np.clip(z, z0, z1)); raya = np.maximum(raya, np.clip((g - d) * E * .8 + .5, 0, 1))
    r(-10, 0, 10, 0); r(-3.7, 3, 3.7, 3); r(-3.7, 0, -3.7, 3); r(3.7, 0, 3.7, 3); r(-6.5, 0, -6.5, 9.4); r(6.5, 0, 6.5, 9.4); r(-6.5, 9.4, 6.5, 9.4); r(-10, 0, -10, 16); r(10, 0, 10, 16)
    d = np.abs(np.hypot(x, z - 7.0) - 1.9); raya = np.maximum(raya, np.clip((.045 - d) * E * .8 + .5, 0, 1) * (z < 30))
    raya = raya * np.clip(.86 + .5 * ruido(H, W, 5, 1.2, seed=8) - t * .9, 0, 1)
    c = c + (rgb("#f7f8ee") - c) * raya[..., None]
    guardar(c, f"{dest}/cesped-1.webp", 80)


def grano(dest, n, seed, tam=512, fuerza=.16, puntos=.02, claro=1.5):
    """Grit: the same as `pasto`, for ground without grass."""
    r = np.random.default_rng(seed); x = ruido(tam, tam, .7, 2, 9, seed=seed) * fuerza
    p = ndimage.gaussian_filter((r.random((tam, tam)) < puntos).astype(np.float32), .8, mode="wrap") * 3 * r.choice([-.5, claro], (tam, tam)).astype(np.float32)
    guardar(np.repeat((.5 * (1 + x + ndimage.gaussian_filter(p, .5, mode="wrap") * .5))[..., None], 3, 2), f"{dest}/{n}-1.webp", 76)


def asfalto(dest): grano(dest, "asfalto", 11, fuerza=.20, puntos=.06, claro=.9)
def polvo(dest): grano(dest, "polvo", 12, fuerza=.13, puntos=.02, claro=1.0)


def rayas(x, z, E, lineas, g):
    t = np.zeros(x.shape)
    for x0, z0, x1, z1 in lineas: t = np.maximum(t, np.clip((g - np.hypot(x - np.clip(x, min(x0, x1), max(x0, x1)), z - np.clip(z, min(z0, z1), max(z0, z1)))) * E + .5, 0, 1))
    return t


def canchita(dest):
    """The basketball court: 20.4 metres wide and 20 long, from the wire behind the hoop."""
    E = 64; W, H = int(20.4 * E), int(20 * E)
    z, x = np.mgrid[0:H, 0:W] / E; x = x - 10.2 + .5 / E; z = z - 4.2 + .5 / E  # the hoop is at 0, 0
    g = lambda d: np.clip(-d * E + .5, 0, 1)[..., None]
    c = np.tile(rgb("#2f858c"), (H, W, 1)); fuera = np.maximum(np.abs(x) - 8.0, np.maximum(-1.2 - z, z - 13)); c = c + (rgb("#245f74") - c) * g(-fuera)
    r = np.hypot(x, z); arco = np.where(z > 0, r - 6.6, np.abs(x) - 6.6); arco = np.maximum(arco, -1.2 - z); c = c + (rgb("#d15f3f") - c) * g(arco)
    llave = np.maximum(np.abs(x) - 2.45, np.maximum(-1.2 - z, z - 4.6)); c = c + (rgb("#f0b03f") - c) * g(llave)
    med = np.maximum(np.hypot(x, z - 4.6) - 1.8, 4.6 - z); c = c + (rgb("#e98a3c") - c) * g(med)
    w = .03
    l = rayas(x, z, E, [(-8, -1.2, 8, -1.2), (-8, -1.2, -8, 13), (8, -1.2, 8, 13), (-8, 13, 8, 13), (-2.45, -1.2, -2.45, 4.6), (2.45, -1.2, 2.45, 4.6), (-2.45, 4.6, 2.45, 4.6), (-6.6, -1.2, -6.6, 0), (6.6, -1.2, 6.6, 0)], w)
    for d in (np.where(z > 0, np.abs(r - 6.6), 9), np.abs(np.hypot(x, z - 4.6) - 1.8), np.where(z > 0, np.abs(r - 1.25), 9), np.where(z < 13, np.abs(np.hypot(x, z - 13) - 1.8), 9)): l = np.maximum(l, np.clip((w - d) * E + .5, 0, 1))
    for k in range(4):
        for s in (-1, 1): l = np.maximum(l, rayas(x, z, E, [(s * 2.45, .8 + k * .9, s * 2.62, .8 + k * .9)], w))
    gasto = np.clip(.95 + .35 * ruido(H, W, 6, 1.5, seed=8), 0, 1); c = c + (rgb("#fff8e6") - c) * (l * gasto)[..., None]
    n = ruido(H, W, 60, 16, 4, seed=5); c = c * (1 + .09 * n)[..., None]
    # Worn paint where they jump, hair cracks and the marks of the soles.
    u = np.clip((np.exp(-(r / 3.4) ** 2) * .55 + .30 * ruido(H, W, 5, 1.5, .7, seed=14) - .50) * 3, 0, .55); c = c + (rgb("#8b8782") - c) * u[..., None]
    q = np.abs(ruido(H, W, 30, 9, 3, seed=21)); gr = np.clip(1 - q / .012, 0, 1) * np.clip(ruido(H, W, 80, seed=22) * 2 - .2, 0, 1); c = c * (1 - .45 * gr)[..., None]
    t = Image.new("L", (W, H)); from PIL import ImageDraw; d = ImageDraw.Draw(t); R = np.random.default_rng(6)
    for _ in range(170):
        a = R.uniform(0, 6.28); cx, cz = R.normal(0, 2.6), abs(R.normal(1.5, 2.6)); L = R.uniform(.08, .35); X = lambda v: (v + 10.2) * E; Zz = lambda v: (v + 4.2) * E
        d.line([X(cx), Zz(cz), X(cx + math.cos(a) * L), Zz(cz + math.sin(a) * L)], fill=int(R.uniform(40, 120)), width=int(R.uniform(1, 4)))
    c = c * (1 - np.asarray(t.filter(__import__("PIL.ImageFilter").ImageFilter.GaussianBlur(1)), np.float32)[..., None] / 255 * .7)
    guardar(c, f"{dest}/piso-1.webp", 80)


def ladrillo(dest):
    """The clay court: 21.9 metres wide and 36.5 long."""
    E = 56; W, H = int(21.9 * E), int(36.5 * E)
    z, x = np.mgrid[0:H, 0:W] / E; x = x - 10.95 + .5 / E; z = z - 18.25 + .5 / E
    c = rgb("#b35a36") * (1 + .07 * ruido(H, W, 70, 20, 5, seed=3))[..., None]
    c = c * (1 + .035 * np.sin(x * 2 * np.pi / .9 + .8 * ndimage.gaussian_filter1d(ruido(H, W, 30, seed=5), 20, axis=0)) + .02 * np.sin(x * 2 * np.pi / .11))[..., None]  # the drag net
    R = np.random.default_rng(7); t = Image.new("L", (W, H), 128); from PIL import ImageDraw, ImageFilter; d = ImageDraw.Draw(t)
    for _ in range(900):  # slides and steps, most of them near the baselines
        s = R.choice([-1, 1]); cx, cz = R.normal(0, 2.9), s * (11.9 + R.normal(0, 1.1)) if R.random() < .8 else R.uniform(-14, 14); a = R.normal(0, .5); L = R.uniform(.12, .7)
        d.line([(cx + 10.95) * E, (cz + 18.25) * E, (cx + 10.95 + math.cos(a) * L) * E, (cz + 18.25 + math.sin(a) * L) * E], fill=int(R.choice([88, 104, 158, 170])), width=int(R.uniform(3, 8)))
    c = c * (1 + (np.asarray(t.filter(ImageFilter.GaussianBlur(1.6)), np.float32) / 128 - 1) * .42)[..., None]
    a, l, s = 8.23 / 2, 23.77 / 2, 6.4; L = []
    for k in (-1, 1): L += [(k * a, -l, k * a, l), (k * 5.485, -l, k * 5.485, l), (-5.485, k * l, 5.485, k * l), (-a, k * s, a, k * s), (0, k * l, 0, k * (l - .15))]
    y = rayas(x, z, E, L + [(0, -s, 0, s)], .036); c = c + (rgb("#fbf3e2") - c) * (y * np.clip(.95 + .3 * ruido(H, W, 4, 1, seed=8), .3, 1))[..., None]
    guardar(c, f"{dest}/piso-1.webp", 80)


# ------------------------------------------------------------------ balls: the world map of each one
def esfera(w, h):
    v, u = np.mgrid[0:h, 0:w]; fi = (u + .5) / w * 2 * np.pi; te = (v + .5) / h * np.pi
    return np.stack([-np.cos(fi) * np.sin(te), np.cos(te), np.sin(fi) * np.sin(te)], -1)  # as three.js lays it


def relieve(alto, fuerza):
    h, w = alto.shape; gy, gx = np.gradient(np.pad(alto, ((0, 0), (2, 2)), mode="wrap")); gx, gy = gx[:, 2:-2], gy[:, 2:-2]
    s = np.maximum(.15, np.sin((np.arange(h) + .5) / h * np.pi))[:, None]
    n = np.stack([-gx * fuerza / s, gy * fuerza, np.ones_like(gx)], -1); return n / np.linalg.norm(n, axis=-1, keepdims=True) * .5 + .5


def futbol(dest):
    w, h = 1024, 512; P = esfera(w, h); g = (1 + 5 ** .5) / 2; q = []
    for a in (-1, 1):
        for b in (-g, g): q += [(0, a, b), (a, b, 0), (b, 0, a)]
    q = np.array(q) / np.hypot(1, g)
    # The 32 pieces: twelve of five sides at the corners and twenty of six at the faces.
    import itertools
    caras = np.array([np.sum(t, 0) for t in itertools.combinations(q, 3) if all(np.dot(a, b) > .4 for a, b in itertools.combinations(t, 2))]); caras /= np.linalg.norm(caras, axis=1, keepdims=True)
    C = np.concatenate([q, caras]); off = np.r_[np.full(12, .0), np.full(20, .0)]
    ang = np.arccos(np.clip(P @ C.T, -1, 1)) - np.r_[np.full(12, -.0), np.full(20, .0583)]
    o = np.sort(ang, -1); k = np.argmin(ang, -1); d = o[..., 1] - o[..., 0]
    cos = np.clip(d / .045, 0, 1); cos = cos * cos * (3 - 2 * cos)
    c = np.where((k < 12)[..., None], rgb("#1d2026"), rgb("#f6f5ef")); n = ruido(h, w, 14, 4, seed=3)
    c = c * (.62 + .38 * cos)[..., None] * (1 + .03 * n[..., None]); c = c + (rgb("#b9a27e") - c) * np.clip(n - .55, 0, .35)[..., None]
    guardar(c, f"{dest}/pelota-color-1.webp", 84); guardar(relieve(cos, 5), f"{dest}/pelota-relieve-1.webp", 70)


def basquet(dest):
    w, h = 1024, 512; P = esfera(w, h)
    def surco(d): return np.exp(-(d / .016) ** 2)
    x, y, z = P[..., 0], P[..., 1], P[..., 2]
    s = np.maximum(surco(y), surco(x))
    for l in (-1, 1): s = np.maximum(s, surco(np.arccos(np.clip(P @ np.array([l, 0, 0]), -1, 1)) * 1 - .98 + .0 * z))
    r = ndimage.gaussian_filter(AZAR.normal(size=(h, w)), 1.5, mode="wrap"); r = r / r.std(); granos = np.clip(r, -1, 1.2) * .22
    c = rgb("#d8692a") * (1 + .05 * ruido(h, w, 20, 5, seed=2) + .09 * np.clip(r, -1, 1))[..., None]; c = c + (rgb("#231611") - c) * np.clip(s * 1.3, 0, 1)[..., None]
    guardar(c, f"{dest}/pelota-color-1.webp", 84); guardar(relieve(granos * (1 - s) - s, 1.6), f"{dest}/pelota-relieve-1.webp", 84)


if __name__ == "__main__":
    for n in sys.argv[2:]: globals()[n](sys.argv[1])
