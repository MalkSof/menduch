"""Makes the light models that the game loads (`comun/modelo.js`) out of the solids in gente.py and guante.py.

Needs Blender as a Python module:  pip install bpy numpy scipy scikit-image numba pillow
    python construir.py out_dir name...        (names: flaco tana toro amigo guante brazo)

For each one: a fine mesh of the solid, reduced by Blender to what a phone can draw and laid flat;
then every dot of the texture asks the solid itself for its colour, its bumps and how much light
reaches it. The detail that the light mesh lost comes back painted.
"""

import gzip
import json
import os
import sys
import time

import bpy
import gente
import guante
import mano
import numba as nb
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage
from scipy.spatial import cKDTree
from sdf import A, cone, ell, many, mesh, normals, step

LETRA = os.environ.get("LETRA", "AlfaSlabOne-Regular.ttf")  # from github.com/google/fonts
ROUGH = dict(piel=0.52, labio=0.36, bucal=0.55, pelo=0.50, vincha=0.85, oro=0.25, remera=0.85, vivo=0.8, short=0.40,
             cinto=0.7, bota=0.38, suela=0.7, cordon=0.9, media=0.9, lentes=0.25, soga=0.8, oro2=0.3, sombrero=0.95, pluma=0.9, gorra=0.8,
             tela=0.6, goma=0.85, madera=0.45, goma1=0.55, goma2=0.55, mango=0.4, canto=0.6, cuero=0.30, cinta=0.55, ribete=0.45, venda=0.9)


def texto(t, tam=300):
    f = ImageFont.truetype(LETRA, tam)
    b = f.getbbox(t)
    im = Image.new("L", (b[2] - b[0] + 20, b[3] - b[1] + 20))
    ImageDraw.Draw(im).text((10 - b[0], 10 - b[1]), t, 255, f)
    return np.asarray(im, np.float32) / 255


def estampa(im, x, y, ancho):
    """The picture read at x, y (metres from its middle)."""
    h, w = im.shape
    u = (x / ancho + 0.5) * w
    v = (0.5 - y / (ancho * h / w)) * h
    return ndimage.map_coordinates(im, [v, u], order=1, mode="constant")


def mezcla(a, b, k):
    return a + (b - a) * np.asarray(k)[:, None]


# ------------------------------------------------------------------ shirts
def remera(p, P, N, H, pal):
    """The colour of each dot of the shirt of `p`: what the drawing says over the plain cloth."""
    x, y = P[:, 0], P[:, 1] - 0.86
    an = p["ancho"]
    c = np.tile(pal["remera"], (len(P), 1))
    otro, vivo = gente.color(p["otro"]), pal["vivo"]
    hombro = H["hombro1"]
    u = (H["codo1"] - hombro) / 0.27
    s = P * 1.0
    s[:, 0] = np.abs(x)
    cerca = np.minimum(cone(s, hombro, H["codo1"], 0, 0), cone(s, H["codo1"], H["mano1"], 0, 0))
    brazo = ((s - hombro) @ u > 0.045) & (s[:, 0] > hombro[0]) & (cerca < 0.088 * max(1, p["fuerza"]))
    lejos = (s - hombro) @ u  # down the sleeve
    frente = N[:, 2] > 0
    a = np.arctan2(x / an, (P[:, 2] + 0.01) * 1.35)  # round the chest, in radians
    d = p["dibujo"]

    def pon(m, color):
        c[m] = color

    if d == "bastones":
        pon(~brazo & (np.sin(x / an * 74 + np.pi / 2) < -0.1), otro)
        pon(~brazo & frente & (np.abs(x) < 0.062) & (np.abs(y - 0.255) < 0.075), pal["remera"])
    elif d == "argentina":
        pon(~brazo & (np.sin(x / an * 62 + np.pi / 2) > 0), otro)
        pon(brazo & (np.sin(lejos * 62) > 0), otro)
    elif d == "franja":
        pon(~brazo & (np.abs(y - 0.245) < 0.058), otro)
        pon(~brazo & (np.abs(np.abs(y - 0.245) - 0.072) < 0.004), otro)
        pon(brazo & (np.abs(lejos - 0.10) < 0.012), otro)
    elif d == "hombros":
        for k in (-1, 0, 1):  # three lines down each sleeve, and the sides
            pon((lejos > -0.10) & (np.abs(P[:, 2] + 0.005 - k * 0.017) < 0.0045) & (N[:, 1] > 0.1) & (s[:, 0] > 0.07), otro)
        pon(~brazo & (np.abs(np.abs(a) - np.pi / 2) < 0.16) & (y < 0.33), otro)
    elif d == "banda":
        pon(~brazo & (np.abs(x * (1 if True else 0) + (y - 0.20) * np.where(frente, 0.72, -0.72)) < 0.038), otro)
    elif d == "cruzada":
        pon(~brazo & (np.abs(x + (y - 0.20) * np.where(frente, 0.72, -0.72)) < 0.034), otro)
        pon(brazo & (np.abs(lejos - 0.115) < 0.010), otro)
    elif d == "lados":
        pon((np.abs(np.abs(a) - np.pi / 2) < 0.30) & (y < 0.30), otro)
        pon((np.abs(np.abs(np.abs(a) - np.pi / 2) - 0.38) < 0.035) & (y < 0.30), vivo)
    elif d == "profe":
        pon(~brazo & (np.abs(y - 0.265) < 0.022), vivo)
        pon(~brazo & (np.abs(y - 0.222) < 0.008), otro)
        pon(frente & (np.abs(x) < 0.004) & (y > 0.33), vivo)
        pon(brazo & (np.abs(lejos - 0.115) < 0.012), vivo)
    elif d == "saco":
        v = frente & (np.abs(x) < (y - 0.22) * 0.34)  # the blouse under the cardigan
        pon(v, otro)
        pon(frente & ~v & (np.abs(x) < np.maximum(0.007, (y - 0.22) * 0.34 + 0.007)), otro * [0.86, 0.66, 0.86])
        for k in range(5):
            pon(frente & ((x - 0.0) ** 2 + (y - 0.19 + k * 0.052) ** 2 < 0.0062**2), gente.color("#ffd98a"))
        pon(frente & (np.abs(np.abs(x) - 0.085 * an) < 0.034) & (np.abs(y - 0.055) < 0.0035), otro * [0.8, 0.6, 0.8])
    elif d == "marinera":
        pon(~brazo & (np.sin(y * 105) > 0), otro)
        pon(brazo & (np.sin(lejos * 105) > 0), otro)
    elif d == "mosquetera":
        pon(~brazo & (np.abs(np.abs(x) - 0.118 * an) < 0.006), vivo)
        pon((np.abs(x) < 0.013) & (np.abs(y - 0.225) < 0.085), otro)
        pon((np.abs(x) < 0.062) & (np.abs(y - 0.250) < 0.013), otro)
        for cx, cy in ((0, 0.318), (0, 0.132), (0.068, 0.25), (-0.068, 0.25)):
            pon(~brazo & ((x - cx) ** 2 + (y - cy) ** 2 < 0.019**2), otro)
        pon(brazo, otro)
        pon(brazo & (np.sin(np.arctan2(P[:, 2], s[:, 1] - hombro[1]) * 6) > 0.72) & (lejos < 0.17) & (P[:, 2] < 0.075), pal["remera"])
    elif d == "maestro":
        pon(frente & (np.abs(x) < 0.003), vivo)
        for k in range(6):
            for l in (-1, 1):
                pon(frente & ((x - l * 0.040) ** 2 + (y - 0.43 + k * 0.066) ** 2 < 0.0078**2), vivo)
                pon(frente & (np.abs(y - 0.43 + k * 0.066) < 0.0022) & (np.abs(x - l * 0.022) < 0.018), vivo)
    elif d == "brillos":  # sequins: specks that catch the light, more of them towards the hem
        rng = np.random.default_rng(11)
        q = P[rng.permutation(len(P))[:2600]]
        q = q[rng.random(len(q)) < 0.25 + 0.75 * step(0.40, 0.05, q[:, 1] - 0.86)]
        lejos_de, cual = cKDTree(q).query(P)
        en = lejos_de < 0.0034 + 0.0016 * ((cual * 7919) % 97) / 97
        pon(en, otro)
        pon(en & (cual % 5 == 0), vivo)
    elif d == "rayo":  # a bolt of lightning on the chest and a ring on each sleeve
        for (x0, y0), (x1, y1), g in (((0.030, 0.37), (-0.032, 0.262), 0.021), ((-0.032, 0.262), (0.034, 0.262), 0.014), ((0.034, 0.262), (-0.026, 0.13), 0.019)):
            t = np.clip(((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2), 0, 1)
            pon(~brazo & (np.hypot(x - x0 - t * (x1 - x0), y - y0 - t * (y1 - y0)) < g * (1 - 0.35 * np.abs(t - 0.5))), otro)
        pon(brazo & (np.abs(lejos - 0.12) < 0.020), otro)
        pon(brazo & (np.abs(lejos - 0.20) < 0.012), otro)
    elif d == "chaqueta":
        pon(~brazo & (np.abs(x + (y - 0.20) * np.where(frente, 0.72, -0.72)) < 0.030), otro)
        pon(frente & (np.abs(x - 0.055) < 0.0022), pal["remera"] * 0.72)
        pon(brazo & (np.abs(lejos - 0.06) < 0.010), otro)
    if p.get("letra"):
        ancho = 0.075 if len(p["letra"]) == 1 else 0.135
        im = texto(p["letra"])
        k = estampa(im, x, y - 0.255, ancho) * (frente & ~brazo) * (d != "banda")
        k = np.maximum(k, estampa(im, -x, y - 0.27, ancho * 1.5) * (~frente & ~brazo))
        sobre = vivo if d not in ("franja",) else pal["short"] if p["short"] != "#f4f1e6" else gente.color("#8c1f18")
        c = mezcla(c, sobre, k)
    return c


# ------------------------------------------------------------------ what each one is made of
def persona(n):
    p = {**gente.BOXEADORES, **gente.VESTIDOS}[n]
    boxeo = n in gente.BOXEADORES
    f, H = gente.persona(p)
    pal = dict(piel=p["piel"], labio=p.get("labio", "#b0604f"), bucal="#f4f6fa", pelo=p["pelo"], vincha=p.get("vincha", "#ffffff"),
               oro="#f2c14b", remera=p["remera"], vivo=p["vivo"], short=p["short"], cinto=p["cinto"], bota=p["bota"],
               suela="#f2efe6", cordon="#ffffff" if p["bota"] != "#f4f1e6" else "#1f7a5c")
    if not boxeo:
        pal.update(media=p.get("mediac", "#ffffff"), lentes=p.get("lentes", "#000000"), soga="#c8322b", oro2="#f2c14b",
                   sombrero=p.get("sombrero", "#000000"), pluma="#f3efe4", cordon=p["cordon"] if p["bota"][1] not in "ef" else "#3b4252")
    pal = {k: gente.color(v) for k, v in pal.items()}
    letra = texto(p["letra"]) if boxeo else None
    lema = texto("MENDUCH")

    def pinta(P, N, m, names):
        c = np.array([pal[k] for k in names])[m]
        es = lambda k: m == names.index(k) if k in names else np.zeros(len(P), bool)
        q = (P - gente.CAB) / gente.GRANDE
        s = q * [1, 1, 1]
        s[:, 0] = np.abs(s[:, 0])
        b = es("piel")
        roja = np.zeros(len(P))
        for o, r, k in (((0.052, 0.088, 0.080), 0.026, 0.42), ((0, 0.094, 0.122), 0.018, 0.38), ((0.106, 0.112, -0.01), 0.026, 0.40), ((0, 0.02, 0.08), 0.018, 0.12)):
            roja = np.maximum(roja, k * np.exp(-((s - o) ** 2).sum(1) / r**2))
        for k in "01":
            for j in ("codo", "rodilla"):
                roja = np.maximum(roja, 0.30 * np.exp(-((P - H[j + k]) ** 2).sum(1) / 0.05**2))
        c[b] = mezcla(c[b], pal["piel"] * [0.98, 0.66, 0.60], roja[b])
        cara = p["cara"]
        if cara.get("barba"):
            k = step(0.088, 0.062, s[:, 1] - 0.25 * np.maximum(0, s[:, 0] - 0.04)) * step(-0.02, 0.02, s[:, 2]) * step(-0.012, 0.004, s[:, 1])
            c[b] = mezcla(c[b], pal["piel"] * [0.62, 0.62, 0.66], 0.62 * k[b])
        if cara.get("pecas"):
            rng = np.random.default_rng(8)
            k = np.zeros(len(P))
            for _ in range(46):
                x, y = rng.normal(0, 0.034), rng.normal(0.096, 0.009)
                k = np.maximum(k, np.exp(-(((q[:, 0] - x) ** 2 + (q[:, 1] - y) ** 2) / (0.0011 + 0.0009 * rng.random()) ** 2) ** 2) * (q[:, 2] > 0.05))
            c[b] = mezcla(c[b], pal["piel"] * [0.74, 0.58, 0.50], 0.6 * k[b])
        an = p["ancho"]
        if not boxeo:
            b = es("remera")
            c[b] = remera(p, P[b], N[b], H, pal)
            b = es("media")
            if p.get("media", 0) > 0.25:  # two rings at the top
                for i in (0, 1):
                    r, t = H[f"rodilla{i}"], H[f"tobillo{i}"]
                    h = (P - t) @ ((r - t) / np.linalg.norm(r - t))
                    k = b & (np.sign(P[:, 0]) == (1 if i else -1)) & (np.abs(np.abs(h - 0.283) - 0.010) < 0.0045)
                    c[k] = pal["vivo"] if p["mediac"] != p["vivo"] else pal["remera"]
            b = es("bota")
            q2 = P[:, 1]
            if not p.get("botas") or p.get("botas") == "zapatillas":  # a stripe on each side of the shoe
                k = b & (np.abs(N[:, 0]) > 0.45) & (np.abs(((P[:, 2] - q2 * 0.7) * 1.0 - 0.008 + 0.012) % 0.026 - 0.013) < 0.0045) & (np.abs(P[:, 2] - 0.045 - q2 * 0.7) < 0.036) & (q2 < 0.085)
                c[k] = gente.color("#ffffff") if p["bota"][1] not in "ef" else pal["remera"]
            b = es("short") & bool(not p.get("largo"))
            fin = p.get("corto", 0.22)
            for i in (0, 1):
                h, r = H[f"cadera{i}"], H[f"rodilla{i}"]
                u = (r - h) / np.linalg.norm(r - h)
                t = (P - h) @ u
                e = h + np.outer(t, u)
                l = -1 if i == 0 else 1
                k = (np.abs(P[:, 2] - e[:, 2]) < 0.014) & ((P[:, 0] - e[:, 0]) * l > 0.05) & (t > -0.05)
                c[b & (k | ((t > fin - 0.016) & (np.sign(P[:, 0]) == l)))] = pal["cinto"]
            b = es("pelo")
            c[b] *= (0.86 + 0.22 * step(0.10, 0.25, q[b, 1]))[:, None]
            return c
        b = es("remera") & (N[:, 2] > 0)
        k = estampa(letra, P[:, 0], P[:, 1] - (0.86 + 0.235), (0.125 if p["letra"] != "10" else 0.17) * (0.5 + an / 2))
        c[b] = mezcla(c[b], pal["vivo"], k[b])
        b = es("cinto") & (N[:, 2] > 0)
        k = estampa(lema, P[:, 0], P[:, 1] - (0.86 + 0.0755), 0.185 * (0.5 + an / 2))
        c[b] = mezcla(c[b], pal["short"], k[b])
        b = es("short")  # a stripe down each side
        a = np.abs(N[:, 0])
        y = P[:, 1]
        for i in (0, 1):
            h, r = H[f"cadera{i}"], H[f"rodilla{i}"]
            u = (r - h) / np.linalg.norm(r - h)
            t = (P - h) @ u
            e = h + np.outer(t, u)
            l = -1 if i == 0 else 1
            k = (np.abs(P[:, 2] - e[:, 2]) < 0.020) & ((P[:, 0] - e[:, 0]) * l > 0.05) & (t > -0.05)
            borde = (t > 0.262) & (np.sign(P[:, 0]) == l)
            c[b & (k | borde)] = pal["cinto"]
        b = es("pelo")
        c[b] *= (0.86 + 0.22 * step(0.10, 0.25, q[b, 1]))[:, None]
        return c

    lo = (-(0.46 if p.get("ropa") else 0.34) - 0.22 * p["ancho"], -0.01, -0.30 if not p.get("sombrero") else -0.38)
    return f, pinta, dict(lo=lo, hi=(-lo[0], 1.90 if not p.get("sombrero") else 2.0, 0.42), h=0.0028, tris=13000, tam=1024, H=H, p=p, pelo=pal["pelo"], piel=pal["piel"])


def elGuante():
    # An M reads the same on the other hand, which is this one in a mirror.
    eme = texto("M")

    def pinta(P, N, m, names):
        c = np.array([gente.color(x) for x in ("#ffffff", "#f6ecd2", "#f6ecd2")])[m]
        a = np.arctan2(P[:, 0], P[:, 1]) * 0.056  # round the wrist, its middle on top
        z = P[:, 2] + 0.093
        k = estampa(eme, a, z, 0.030) * (m == 1)
        for l in (-1, 1):  # and a stripe to each side
            k = np.maximum(k, (np.abs(z) < 0.0035) * (a * l > 0.026) * (m == 1))
        return mezcla(c, gente.color("#23262e"), k)

    return guante.guante, pinta, dict(lo=(-0.12, -0.10, -0.16), hi=(0.13, 0.11, 0.15), h=0.0015, tris=2600, tam=512, tintes=["#d3261f", "#2a6fb0", "#e08a1e", "#2b2e37"])


def laMano(n):
    """Bare hands come white: each person puts their own skin on them."""
    def pinta(P, N, m, names):
        c = np.ones((len(P), 3))
        if n == "antebrazo":
            return c * (1 - 0.06 * step(0.0, 0.9, N[:, 2]))[:, None]
        if n == "paleta":
            c = np.array([gente.color(x) for x in ("#d9b27a", "#d32d22", "#1d1e22", "#b9793f", "#1b1b1e")])[m]
            b = m == 3
            k = (np.abs(np.abs(P[:, 0]) - 0.0085) < 0.0016) & b
            c[k] = gente.color("#5a2f17")
            c[b & (np.abs(P[:, 1] + 0.030) < 0.010) & (np.abs(N[:, 2]) > 0.5)] = gente.color("#f6ecd2")
            k = estampa(texto("M"), P[:, 0] * np.sign(N[:, 2]), P[:, 1] + 0.030, 0.013) * (b & (np.abs(N[:, 2]) > 0.5))
            return mezcla(c, gente.color("#1f5a46"), k)
        if n in ("abierta", "puno"):
            k = mano.rosado(n, P, N)
            return mezcla(c, np.array([1.0, 0.80, 0.76]), k)
        c = np.array([gente.color(x) for x in ("#ffffff", "#f6efe0", "#22262e", "#f6efe0")])[m]
        k = estampa(texto("M"), -P[:, 0] * 1, P[:, 1] - 0.062, 0.040) * ((m == 0) & (N[:, 2] < -0.3))
        return mezcla(c, gente.color("#f6efe1"), k)

    f = dict(abierta=mano.abierta, puno=mano.puno, arquero=mano.arquero, antebrazo=mano.antebrazo, paleta=mano.paleta)[n]
    lo, hi = dict(abierta=((-0.08, -0.06, -0.06), (0.09, 0.19, 0.07)), puno=((-0.07, -0.07, -0.07), (0.07, 0.08, 0.07)), arquero=((-0.13, -0.13, -0.08), (0.15, 0.25, 0.09)),
                  antebrazo=((-0.07, -0.52, -0.07), (0.07, 0.05, 0.07)), paleta=((-0.1, -0.08, -0.03), (0.1, 0.21, 0.03)))[n]
    return f, pinta, dict(lo=lo, hi=hi, h=dict(arquero=0.0017, antebrazo=0.0025, paleta=0.0009).get(n, 0.0013), tris=dict(arquero=2600, antebrazo=700, paleta=1400).get(n, 1500), tam=512 if n in ("arquero", "paleta") else 256,
                          **(dict(tintes=mano.TINTES) if n == "arquero" else {}))


def elBrazo():
    def pinta(P, N, m, names):
        return np.array([gente.color("#d39a74"), gente.color("#f3efe4")])[m]

    return guante.brazo, pinta, dict(lo=(-0.10, -0.10, -1.14), hi=(0.10, 0.10, -0.05), h=0.0025, tris=1100, tam=256)


# ------------------------------------------------------------------ the light mesh, in Blender
def aliviar(v, t, tris, infla=None):
    """`infla`: a deformed copy where what matters is bigger, so that it keeps more triangles."""
    orig = v
    if infla is not None:
        v = infla(v)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    me = bpy.data.meshes.new("m")
    me.vertices.add(len(v)); me.vertices.foreach_set("co", v.astype(np.float32).ravel())
    me.loops.add(t.size); me.loops.foreach_set("vertex_index", t.astype(np.int32).ravel())
    me.polygons.add(len(t)); me.polygons.foreach_set("loop_start", np.arange(0, t.size, 3, dtype=np.int32))
    me.update(); me.validate()
    o = bpy.data.objects.new("m", me)
    bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    d = o.modifiers.new("d", "DECIMATE")
    d.ratio = tris / len(t)
    bpy.ops.object.modifier_apply(modifier="d")
    if infla is not None:
        w, _ = leer(o)
        me.vertices.foreach_set("co", orig[cKDTree(v).query(w)[1]].astype(np.float32).ravel())
    return o


def leer(o):
    me = o.data
    v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", v)
    t = np.empty(len(me.loops), np.int32); me.loops.foreach_get("vertex_index", t)
    return v.reshape(-1, 3), t.reshape(-1, 3)


def desplegar(o, tam, grande):
    """Lays it flat. `grande(centres)`: how much more room each triangle deserves."""
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=1.25, island_margin=0.0, area_weight=0.3)
    bpy.ops.object.mode_set(mode="OBJECT")
    me = o.data
    uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get("uv", uv)
    uv = uv.reshape(-1, 3, 2)
    v, t = leer(o)
    # Islands: triangles that share an edge with the same uv at both ends.
    lab = np.arange(len(t))
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    ed = {}
    a, b = [], []
    for i in range(len(t)):
        for k in range(3):
            x = (t[i, k], *np.round(uv[i, k], 5)); y = (t[i, (k + 1) % 3], *np.round(uv[i, (k + 1) % 3], 5))
            e = (x, y) if x < y else (y, x)
            if e in ed: a.append(i); b.append(ed[e])
            else: ed[e] = i
    _, lab = connected_components(coo_matrix((np.ones(len(a)), (a, b)), (len(t), len(t))))
    cen = v[t].mean(1)
    area3 = np.linalg.norm(np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]), axis=1)
    for i in range(lab.max() + 1):
        m = lab == i
        u = uv[m]
        d1, d2 = u[:, 1] - u[:, 0], u[:, 2] - u[:, 0]
        ar = np.abs(d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]).sum()
        k = np.sqrt(area3[m].sum() / max(ar, 1e-12)) * grande(cen[m].mean(0))
        uv[m] = (u - u.reshape(-1, 2).mean(0)) * k
    me.uv_layers.active.data.foreach_set("uv", uv.ravel())
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.context.scene.tool_settings.use_uv_select_sync = True
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method="ADD", margin=3.0 / tam, shape_method="CONCAVE")
    bpy.ops.object.mode_set(mode="OBJECT")
    uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get("uv", uv)
    print("  islas", lab.max() + 1, flush=True)
    return uv.reshape(-1, 3, 2)


@nb.njit(cache=True)
def rellenar(uv, T, tri, bar):
    for i in range(len(uv)):
        (ax, ay), (bx, by), (cx, cy) = uv[i, 0], uv[i, 1], uv[i, 2]
        D = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(D) < 1e-12: continue
        for y in range(max(0, int(min(ay, by, cy) - 1)), min(T, int(max(ay, by, cy)) + 2)):
            for x in range(max(0, int(min(ax, bx, cx) - 1)), min(T, int(max(ax, bx, cx)) + 2)):
                px, py = x + 0.5, y + 0.5
                u = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / D
                v = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / D
                w = 1 - u - v
                if min(u, v, w) >= -1e-4: tri[y, x] = i; bar[y, x, 0] = u; bar[y, x, 1] = v; bar[y, x, 2] = w


def hornear(f, pinta, v, t, uv, nv, tam, aoK=1.0):
    """Every dot of the texture goes to the solid and brings back what is there. Twice as big first."""
    S = tam * 2
    tri = np.full((S, S), -1, np.int32); bar = np.zeros((S, S, 3), np.float32)
    rellenar((uv * S).astype(np.float64), S, tri, bar)
    ok = tri >= 0
    i, b = tri[ok], bar[ok]
    print("  uso de la textura", round(ok.mean(), 3), flush=True)
    P = (v[t[i]] * b[..., None]).sum(1).astype(np.float32)
    Ns = (nv[t[i]] * b[..., None]).sum(1)
    Ns /= np.linalg.norm(Ns, axis=1, keepdims=True)
    F = lambda p: np.min(np.stack(list(f(p).values())), 0)
    Q = P.copy()
    for _ in range(2):  # to the real surface, along the way it faces
        d = many(F, Q)
        Q = Q - (Ns * np.clip(d, -0.004, 0.004)[:, None]).astype(np.float32)
    lejos = np.linalg.norm(Q - P, axis=1) > 0.006
    Q[lejos] = P[lejos]
    N = normals(F, Q, 0.0008).astype(np.float32)
    names = list(f(Q[:2]))
    m = np.concatenate([np.argmin(np.stack(list(f(Q[k : k + 200000]).values())), 0) for k in range(0, len(Q), 200000)])
    col = pinta(Q, N, m, names)
    ao = np.zeros(len(Q))
    for h, w in ((0.004, 0.5), (0.010, 0.35), (0.022, 0.3), (0.045, 0.25)):
        ao += w * np.clip(1 - many(F, Q + N * h) / h, 0, 1)
    ao = np.clip(1 - ao * 0.85 * aoK, 0.12, 1)
    if "bucal" in names:  # white teeth, however deep they are
        ao = np.where(m == names.index("bucal"), 1.0, ao)
    ro = np.array([ROUGH[k] for k in names])[m]
    # The frame that three.js works out in the shader for a normal map, per triangle.
    p0, p1, p2 = v[t[i, 0]], v[t[i, 1]], v[t[i, 2]]
    q0, q1 = p1 - p0, p2 - p0
    s0, s1 = uv[i, 1] - uv[i, 0], uv[i, 2] - uv[i, 0]
    q1p, q0p = np.cross(q1, Ns), np.cross(Ns, q0)
    g = np.sign((np.cross(q0, q1) * Ns).sum(1))[:, None]
    T = (q1p * s0[:, :1] + q0p * s1[:, :1]) * g
    B = (q1p * s0[:, 1:] + q0p * s1[:, 1:]) * g
    k = 1 / np.sqrt(np.maximum((T * T).sum(1), (B * B).sum(1)) + 1e-30)[:, None]
    M = np.stack([T * k, B * k, Ns], 2)
    bien = np.abs(np.linalg.det(M)) > 0.05
    n = np.tile([0.0, 0, 1], (len(Q), 1))
    n[bien] = np.linalg.solve(M[bien], N[bien][..., None])[..., 0]
    n[n[:, 2] < 0.1] = [0, 0, 1]
    if "bucal" in names: n[m == names.index("bucal")] = [0, 0, 1]
    n /= np.linalg.norm(n, axis=1, keepdims=True)

    def imagen(x, lineal=True):
        im = np.zeros((S, S, x.shape[1]), np.float32); im[ok] = x if lineal else x**2.2
        d, idx = ndimage.distance_transform_edt(~ok, return_indices=True)
        im = im[idx[0], idx[1]]  # the colour goes on past the edges, for the far away sizes
        im = im.reshape(tam, 2, tam, 2, -1).mean((1, 3))
        return im if lineal else im ** (1 / 2.2)

    nm = imagen(n); nm /= np.linalg.norm(nm, axis=2, keepdims=True)
    # Some of the shade goes in the colour itself, warm: direct light does not see the map of shade.
    tono = np.stack([0.55 + 0.45 * ao, 0.45 + 0.55 * ao, 0.42 + 0.58 * ao], 1)
    return imagen(col * tono, False), nm * 0.5 + 0.5, imagen(np.stack([ao, ro, np.zeros(len(ao))], 1)), ok


def guardar(im, ruta, q):
    Image.fromarray((np.clip(im, 0, 1) * 255 + 0.5).astype(np.uint8)).save(ruta, quality=q, method=6)


# ------------------------------------------------------------------ bones
HUESOS = ["cadera", "pecho", "cabeza", "mandibula", "alto0", "alto1", "bajo0", "bajo1", "muslo0", "muslo1", "canilla0", "canilla1", "pie0", "pie1"]


def pesos(v, H, an, tela, mangas=False):
    """Which bones each corner follows, and how much."""
    def seg(a, b):
        a, b = np.asarray(a), np.asarray(b)
        t = np.clip(((v - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
        return np.linalg.norm(v - a - np.outer(t, b - a), axis=1)
    Y = 0.86
    q = (v - gente.CAB) / gente.GRANDE
    W = np.zeros((len(v), len(HUESOS)))
    brazo = np.zeros(len(v))
    for i, l in ((0, -1), (1, 1)):
        h, c, m = H[f"hombro{i}"], H[f"codo{i}"], H[f"mano{i}"]
        u = (c - h) / np.linalg.norm(c - h)
        cerca = np.minimum(seg(h, c), seg(c, m)) < 0.085 * max(1, an)
        # Outside the line of the shoulder joint, and never the ribs.
        fuera = (v[:, 0] * l - h[0] * l) + 0.35 * (h[1] - v[:, 1]) * 0 + 0.012
        w = step(-0.030, 0.034, fuera + 0.55 * np.maximum(0, (v - h) @ u - 0.05)) * cerca
        w = np.maximum(w, step(0.10, 0.16, (v - h) @ u) * cerca * (seg(h, c) < seg((0, Y + .1, 0), (0, Y + .35, 0)) * 0.75))
        w = np.maximum(w, (seg(c, m) < 0.07 * max(1, an)) * 1.0)
        # The shirt stays with the chest: only its edge gives a little.
        # Sleeves go little by little from the chest to the arm.
        w = np.where(tela, w * (0.3 + 0.7 * step(0.0, 0.10, (v - h) @ u) if mangas else 0.3), w)
        # Elbow: half and half on the plane that cuts the angle in two.
        f = (m - c) / np.linalg.norm(m - c)
        n = u + f; n /= np.linalg.norm(n)
        k = step(-0.032, 0.032, (v - c) @ n)
        W[:, 4 + i] = w * (1 - k); W[:, 6 + i] = w * k
        brazo = np.maximum(brazo, w)
    resto = 1 - brazo
    cab = step(-0.055, 0.012, q[:, 1] + 0.15 * np.maximum(0, -q[:, 2])) * (np.abs(v[:, 0]) < np.where(q[:, 1] > 0.12, 0.3, 0.2))
    man = step(0.0615, 0.0525, q[:, 1]) * step(0.030, 0.072, q[:, 2]) * step(-0.03, 0.004, q[:, 1])
    W[:, 3] = resto * cab * man; W[:, 2] = resto * cab * (1 - man)
    resto = resto * (1 - cab)
    pecho = step(Y + 0.06, Y + 0.24, v[:, 1])
    W[:, 1] = resto * pecho
    resto = resto * (1 - pecho)
    pierna = np.zeros(len(v))
    for i, l in ((0, -1), (1, 1)):
        h, r, t = H[f"cadera{i}"], H[f"rodilla{i}"], H[f"tobillo{i}"]
        lado = step(-0.03, 0.03, v[:, 0] * l)
        u = (r - h) / np.linalg.norm(r - h)
        w = lado * step(-0.04, 0.12, (v - h) @ u)
        f = (t - r) / np.linalg.norm(t - r)
        n = u + f; n /= np.linalg.norm(n)
        k = step(-0.04, 0.04, (v - r) @ n)
        p = step(0.115, 0.07, v[:, 1])
        W[:, 8 + i] = resto * w * (1 - k); W[:, 10 + i] = resto * w * k * (1 - p); W[:, 12 + i] = resto * w * k * p
        pierna += w
    W[:, 0] = resto * np.maximum(0, 1 - pierna)
    W /= W.sum(1, keepdims=True)
    return arremangar(W, v, H, an, mangas == "larga") if mangas else W


def arremangar(W, v, H, an, larga):
    """A loose sleeve goes whole with the arm, also the part that hangs far from it: up to half way to the ribs."""
    def seg(a, b): t = np.clip(((v - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1); return np.linalg.norm(v - a - np.outer(t, b - a), axis=1)
    W = W.copy()
    for i, l in ((0, -1), (1, 1)):
        h, c, m = H[f"hombro{i}"], H[f"codo{i}"], H[f"mano{i}"]; u = (c - h) / np.linalg.norm(c - h); f = (m - c) / np.linalg.norm(m - c)
        brazo = np.minimum(seg(h, c), seg(c, m)) - 0.080; cuerpo = seg(np.array([0, 0.86, 0]), np.array([l * 0.075 * an, 1.24, 0])) - 0.125 * an
        w = step(-0.022, 0.022, cuerpo - brazo) * step(0.015, 0.085, (v - h) @ u) * step(0.16, 0.13, brazo + 0.080) * (v[:, 0] * l > 0)
        tiene = W[:, 4 + i] + W[:, 6 + i]; w = np.maximum(w, tiene); n = u + f; n /= np.linalg.norm(n); k = step(-0.032, 0.032, (v - c) @ n)
        if not larga: k = k * (1 - (((v - h) @ u < 0.19) & (seg(c, m) > 0.053 * max(1, an)) & (seg(h, c) < 0.13)))  # a short one never goes with the forearm
        W *= ((1 - w) / np.maximum(1 - tiene, 1e-6))[:, None]; W[:, 4 + i] = w * (1 - k); W[:, 6 + i] = w * k
    return W / W.sum(1, keepdims=True)


# ------------------------------------------------------------------ the file
def escribir(ruta, mallas, extra):
    """A small box: how long the description is, the description, and the numbers, all squeezed."""
    datos, desc = [], dict(extra, mallas={})
    largo = 0
    def poner(a):
        nonlocal largo
        b = a.tobytes(); b += b"\0" * (-len(b) % 4)
        datos.append(b); largo += len(b)
        return largo - len(b)
    for n, m in mallas.items():
        v = m["v"]; lo, hi = v.min(0), v.max(0)
        e = float(max(hi - lo) / 2); c = (lo + hi) / 2
        d = dict(n=len(v), c=c.round(6).tolist(), e=round(e, 6))
        d["pos"] = poner(np.round((v - c) / e * 32767).astype(np.int16))
        d["nor"] = poner(np.round(m["nor"] * 127).astype(np.int8))
        if "uv" in m: d["uv"] = poner(np.round(np.clip(m["uv"], 0, 1) * 65535).astype(np.uint16))
        if "W" in m:
            o = np.argsort(-m["W"], 1)[:, :4]
            w = np.take_along_axis(m["W"], o, 1); w /= w.sum(1, keepdims=True)
            w = np.round(w * 255).astype(int); w[:, 0] += 255 - w.sum(1)
            d["hue"] = poner(o.astype(np.uint8)); d["pes"] = poner(w.astype(np.uint8))
        d["tri"] = poner(m["t"].astype(np.uint16)); d["nt"] = int(m["t"].size)
        desc["mallas"][n] = d
    j = json.dumps(desc, separators=(",", ":")).encode(); j += b" " * (-len(j) % 4)
    with open(ruta, "wb") as f:
        f.write(gzip.compress(np.uint32(len(j)).tobytes() + j + b"".join(datos), 9, mtime=0))


def separar(v, t, nv, uv, W=None):
    """Corners with two places on the texture become two corners."""
    k = np.concatenate([t.reshape(-1, 1), np.round(uv.reshape(-1, 2) * 65535)], 1)
    u, idx, inv = np.unique(k, axis=0, return_index=True, return_inverse=True)
    i = u[:, 0].astype(int)
    d = dict(v=v[i], nor=nv[i], uv=uv.reshape(-1, 2)[idx], t=inv.reshape(-1, 3))
    if W is not None: d["W"] = W[i]
    return d


def simple(f, lo, hi, h, tris):
    """A small piece of one colour."""
    v, t = mesh(f, lo, hi, h)
    v, t = leer(aliviar(v, t, tris))
    return dict(v=v, t=t, nor=normals(f, v))


def hacer(n, dest):
    t0 = time.time()
    f, pinta, o = {"guante": elGuante, "brazo": elBrazo, **{k: lambda k=k: laMano(k) for k in ("abierta", "puno", "arquero", "antebrazo", "paleta")}}.get(n, lambda: persona(n))()
    F = lambda p: np.min(np.stack(list(f(p).values())), 0)
    v, t = mesh(F, o["lo"], o["hi"], o["h"])
    print(n, "fina", len(t), round(time.time() - t0), flush=True)
    gente_ = "H" in o
    yc = gente.CAB[1]
    def infla(v):
        cara = step(yc - 0.06, yc + 0.04, v[:, 1]) * (0.5 + 0.5 * step(-0.02, 0.05, v[:, 2]))
        return gente.CAB + (v - gente.CAB) * (1 + 1.1 * cara[:, None])
    ob = aliviar(v, t, o["tris"], infla if gente_ else None)
    grande = (lambda c: 2.1 if c[1] > yc + 0.01 and c[2] > 0.02 else 1.35 if c[1] > yc else 0.75 if c[1] < 0.35 or c[2] < -0.05 else 1.0) if gente_ else (lambda c: 1.0)
    uv = desplegar(ob, o["tam"], grande)
    v, t = leer(ob)
    for _ in range(3):
        d = many(F, v); v = v - (normals(F, v) * np.clip(d, -0.003, 0.003)[:, None]).astype(np.float32)
    nv = normals(F, v, 0.0015)
    print("  liviana", len(t), round(time.time() - t0), flush=True)
    col, nor, orm, _ = hornear(f, pinta, v, t, uv, nv, o["tam"])
    for k, c in enumerate(o.get("tintes", [None])):
        im = col
        if c:  # the leather is white until somebody wears it
            blanco = (col.max(2) - col.min(2) < 0.055)[..., None]
            im = np.where(blanco, col * gente.color(c), col)
        guardar(im, f"{dest}/{n}{'-' + 'abcdefgh'[k] if c else ''}-color-1.webp", 84)
    guardar(nor, f"{dest}/{n}-relieve-1.webp", 86)
    guardar(orm[::2, ::2] if o["tam"] > 256 else orm, f"{dest}/{n}-luz-1.webp", 80)
    if gente_:
        r = f(v.astype(np.float32)); k = list(r)
        m = np.argmin(np.stack(list(r.values())), 0)
        W = pesos(v, o["H"], o["p"]["ancho"], np.isin(m, [k.index("remera"), k.index("vivo")]), o["p"].get("ropa") and o["p"].get("manga") != "no" and (o["p"].get("manga") or "corta"))
    else:
        W = None
    mallas = {n if not gente_ else "cuerpo": separar(v, t, nv, uv, W)}
    extra = {}
    if gente_:
        p = o["p"]
        ceja = lambda P: gente.sueltas(p, P)[0]
        lid = lambda P: gente.sueltas(p, P)[1]
        mallas["ceja"] = simple(ceja, (0, 0.13, 0.05), (0.09, 0.19, 0.13), 0.0012, 260)
        x, y, z = gente.OJO
        mallas["parpado"] = simple(lid, (x - 0.032, y - 0.006, z - 0.032), (x + 0.032, y + 0.032, z + 0.032), 0.0009, 420)
        extra = dict(huesos=HUESOS, H={k: np.round(a, 5).tolist() for k, a in o["H"].items()}, cab=gente.CAB.tolist(),
                     grande=gente.GRANDE, ojo=[*gente.OJO, gente.R_OJO], pelo=p["pelo"], piel=p["piel"], guantes=p["guantes"])
    escribir(f"{dest}/{n}-1.bin", mallas, extra)
    print(n, "listo", round(time.time() - t0), flush=True)


if __name__ == "__main__":
    for n in sys.argv[2:]:
        hacer(n, sys.argv[1])
