"""The neighbourhood outdoors: sky, houses, trees, fences and steps, for the games that are played in the
open. Each `lugar` is lit and photographed from where its players stand.

    python barrio.py out_dir lugar [width samples]      (lugares: futbol ...)
"""
import math
import sys

import bpy
import numpy as np
from mathutils import Vector
from PIL import Image
from taller import B, Mat, TMP, ajustar, caja, letras, lin, luz, panorama, pon, tubo, vacio

AZAR = np.random.default_rng(3)
CASAS = ["#e9c7a0", "#d98f6c", "#f0e2c4", "#a9c2c9", "#e3b04b", "#c9765a", "#dfe3dc", "#b8c9a6"]


def cielo(s, alto, giro, sol=1.0, fuerza=0.35, nubes=0.5, tinte="#ffffff", polvo=1.0):
    """`alto`, `giro`: where the sun is, in degrees; 0 is +x and it turns towards the camera's -z."""
    w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True
    n, l = w.node_tree.nodes, w.node_tree.links
    fondo = n["Background"]; fondo.inputs[1].default_value = 1
    t = n.new("ShaderNodeTexSky"); t.sky_type = "MULTIPLE_SCATTERING"; t.sun_disc = False
    t.sun_elevation = math.radians(alto); t.sun_rotation = math.radians(90 - giro); t.aerosol_density = polvo
    k = n.new("ShaderNodeVectorMath"); k.operation = "SCALE"; k.inputs[3].default_value = fuerza; l.new(t.outputs[0], k.inputs[0])
    # Clouds on a flat ceiling far above: closer together towards the horizon, as they are.
    g = n.new("ShaderNodeNewGeometry"); sep = n.new("ShaderNodeSeparateXYZ"); l.new(g.outputs["Incoming"], sep.inputs[0])
    def mate(op, a, b=None, c=None):
        m = n.new("ShaderNodeMath"); m.operation = op
        for i, v in enumerate((a, b, c)):
            if v is None: continue
            if isinstance(v, (int, float)): m.inputs[i].default_value = v
            else: l.new(v, m.inputs[i])
        return m.outputs[0]
    z = mate("MAXIMUM", mate("MULTIPLY", sep.outputs[2], -1), 0.0)
    zz = mate("ADD", z, 0.10)
    co = n.new("ShaderNodeCombineXYZ"); l.new(mate("DIVIDE", sep.outputs[0], zz), co.inputs[0]); l.new(mate("DIVIDE", sep.outputs[1], zz), co.inputs[1])
    r = n.new("ShaderNodeTexNoise"); r.inputs["Scale"].default_value = 0.55; r.inputs["Detail"].default_value = 9; r.inputs["Roughness"].default_value = 0.55; l.new(co.outputs[0], r.inputs["Vector"])
    m = n.new("ShaderNodeMapRange"); m.interpolation_type = "SMOOTHSTEP"; m.inputs[1].default_value = 0.66 - nubes * 0.24; m.inputs[2].default_value = 0.80 - nubes * 0.16; l.new(r.outputs[0], m.inputs[0])
    mx = n.new("ShaderNodeMix"); mx.data_type = "RGBA"; l.new(mate("MULTIPLY", m.outputs[0], 0.88), mx.inputs[0]); l.new(k.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = [v * 1.25 * sol for v in lin(tinte)[:3]] + [1]
    l.new(mx.outputs[2], fondo.inputs[0])


def sol(alto, giro, fuerza, color, blando=0.6):
    a, g = math.radians(alto), math.radians(giro)
    d = (math.cos(a) * math.cos(g), math.sin(a), -math.cos(a) * math.sin(g))
    o = luz("SUN", tuple(40 * v for v in d), (0, 0, 0), fuerza, color); o.data.angle = math.radians(blando)
    return o


_paredes = {}
def pared(color):
    if color not in _paredes: _paredes[color] = Mat(color, .85).sucio(.22, .8)
    return _paredes[color]


def casa(x, z, w, h, color, giro=0.0, d=7.0, pisos=None, prende=0.0):
    """A house whose front looks at +z before turning `giro`. Windows, ledges and what grows on the roofs."""
    R = lambda dx, dz: (x + math.cos(giro) * dx + math.sin(giro) * dz, z - math.sin(giro) * dx + math.cos(giro) * dz)
    def c(dx, y, dz, t, m, b=0.0):
        a, e = R(dx, dz); return caja((a, y, e), t, m, b, (0, 0, giro))
    mu, bl, vi = pared(color), pared("#efe9dc"), Mat("#22333f", .12)
    luzm = Mat("#ffd98a", .5, 0, 2.2)
    ma = Mat(["#2f4a3c", "#5a2f22", "#2b3b55", "#e8e2d2"][int(AZAR.integers(4))], .5)
    c(0, h / 2, -d / 2, (w, h, d), mu)
    c(0, h - .12, .06, (w + .12, .26, .3), bl, .02)
    n = pisos or max(1, int(h // 3)); col = max(2, int(w // 2.1)); alto = h / n
    c(0, .35, .02, (w, .7, .08), pared("#8f8a80"))
    for j in range(n):
        y = j * alto + alto * .55
        if j: c(0, j * alto, .05, (w, .12, .16), bl)
        for i in range(col):
            dx = (i - (col - 1) / 2) * (w / col)
            puerta = j == 0 and i == int(AZAR.integers(col))
            if puerta:
                c(dx, 1.1, .05, (1.0, 2.2, .1), ma, .01); c(dx, 2.3, .07, (1.25, .16, .2), bl); continue
            c(dx, y, .03, (1.05, 1.45, .1), bl); c(dx, y, .06, (.88, 1.28, .07), luzm if AZAR.random() < prende else vi)
            c(dx, y, .10, (.05, 1.28, .03), ma); c(dx, y - .78, .12, (1.25, .09, .28), bl)
            q = AZAR.random()
            if q < .45:
                for l in (-1, 1): c(dx + l * .74, y, .08, (.42, 1.36, .06), ma, .008)
            elif q < .6: c(dx, y - .35, .28, (.78, .5, .36), Mat("#dfe2e2", .5), .02)
            elif j and q < .85:
                c(dx, y - .82, .45, (1.5, .1, .8), bl)
                for k in range(9): a, e = R(dx - .7 + k * .175, .82); tubo((a, y - .8, e), (a, y - .05, e), .012, Mat("#20262b", .5), 6)
                a, e = R(dx - .72, .82); a2, e2 = R(dx + .72, .82); tubo((a, y - .05, e), (a2, y - .05, e2), .02, Mat("#20262b", .5), 6)
    if AZAR.random() < .75:
        a, e = R(float(AZAR.uniform(-.3, .3)) * w, -2.5)
        for l in (-1, 1):
            for k in (-1, 1): tubo((a + l * .5, h, e + k * .5), (a + l * .5, h + .9, e + k * .5), .05, bl, 6)
        bpy.ops.mesh.primitive_cylinder_add(radius=.8, depth=1.4, vertices=32, location=B(a, h + 1.6, e)); bpy.ops.object.shade_smooth(); pon(bpy.context.object, Mat(["#e9e4d8", "#3f79a8", "#8a8f93"][int(AZAR.integers(3))], .6))
    a, e = R(float(AZAR.uniform(-.4, .4)) * w, -1); tubo((a, h, e), (a, h + 2.4, e), .025, vi, 6)
    for k in range(4): tubo((a - .5 + k * .07, h + 2.3 - k * .25, e), (a + .5 - k * .07, h + 2.3 - k * .25, e), .012, vi, 5)


_hojas = {}
def arbol(x, z, h, color="#4f7f35", ancho=1.0, flor=None, y0=0.0):
    """A trunk that forks and thousands of leaves in clumps; the same few trees, turned and stretched."""
    k = (color, flor, int(AZAR.integers(3)))
    if k not in _hojas:
        r = np.random.default_rng(k[2] + 7)
        gr = [(r.normal(0, .20), .66 + r.uniform(-.20, .26), r.normal(0, .20), r.uniform(.13, .22)) for _ in range(16)]
        P, N = [], 11000
        q = r.normal(size=(N, 3)); q /= np.linalg.norm(q, axis=1, keepdims=True); q *= r.uniform(.55, 1, (N, 1)) ** .5
        g = np.array(gr)[r.integers(0, len(gr), N)]; c = g[:, [0, 2, 1]] + q * g[:, 3:] * [1, 1, .8]
        a = r.normal(size=(N, 3)) + q * 1.0; a /= np.linalg.norm(a, axis=1, keepdims=True)
        u = np.cross(a, r.normal(size=(N, 3))); u /= np.linalg.norm(u, axis=1, keepdims=True); w = np.cross(a, u)
        t = r.uniform(.012, .021, (N, 1))
        v = np.stack([c - u * t, c + w * t * .55, c + u * t, c - w * t * .55], 1).reshape(-1, 3)
        me = bpy.data.meshes.new("h"); me.from_pydata(v.tolist(), [], np.arange(N * 4).reshape(-1, 4).tolist())
        m = Mat(color, .55); ob = m.n.new("ShaderNodeNewGeometry"); hs = m.n.new("ShaderNodeHueSaturation"); hs.inputs["Color"].default_value = lin(color)
        mr = m.n.new("ShaderNodeMapRange"); mr.inputs[3].default_value = .55; mr.inputs[4].default_value = 1.5; m.l.new(ob.outputs["Random Per Island"], mr.inputs[0]); m.l.new(mr.outputs[0], hs.inputs["Value"])
        out = hs.outputs[0]
        if flor:
            mx = m.n.new("ShaderNodeMix"); mx.data_type = "RGBA"; gt = m.n.new("ShaderNodeMath"); gt.operation = "GREATER_THAN"; gt.inputs[1].default_value = .35; wn = m.n.new("ShaderNodeTexWhiteNoise"); wn.noise_dimensions = "1D"; m.l.new(ob.outputs["Random Per Island"], wn.inputs["W"]); m.l.new(wn.outputs[0], gt.inputs[0]); m.l.new(gt.outputs[0], mx.inputs[0]); m.l.new(out, mx.inputs[6]); mx.inputs[7].default_value = lin(flor); out = mx.outputs[2]
        m.l.new(out, m.b.inputs["Base Color"]); m.b.inputs["Transmission Weight"].default_value = 0
        tr = m.n.new("ShaderNodeBsdfTranslucent"); m.l.new(out, tr.inputs[0]); ad = m.n.new("ShaderNodeMixShader"); ad.inputs[0].default_value = .35; m.l.new(m.b.outputs[0], ad.inputs[1]); m.l.new(tr.outputs[0], ad.inputs[2]); m.l.new(ad.outputs[0], m.n["Material Output"].inputs[0])
        me.materials.append(m.m); _hojas[k] = (me, gr)
    me, gr = _hojas[k]
    o = bpy.data.objects.new("h", me); bpy.context.scene.collection.objects.link(o); o.location = B(x, y0, z); g = float(AZAR.uniform(0, 6.28)); o.rotation_euler.z = g; o.scale = (h * ancho, h * ancho, h)
    tr = Mat("#5b4636", .9).sucio(.4, 6)
    tubo((x, y0, z), (x + .03 * h, y0 + h * .42, z), h * .022, tr, 10)
    for a, y, b, _ in gr[:6]:
        X, Z = a * math.cos(g) - b * math.sin(g), a * math.sin(g) + b * math.cos(g)
        tubo((x + .03 * h, y0 + h * .40, z), (x + X * h * ancho, y0 + y * h, z - Z * h * ancho), h * .009, tr, 7)


def alambrado(a, b, alto=3.2, y0=0.0, paso=.14):
    """Chain link between two corners, with its posts."""
    a, b = np.array(a, float), np.array(b, float); L = np.linalg.norm(b - a); u = (b - a) / L
    me = Mat("#9aa5a4", .5, .6); P = []; C = []
    def hilo(s0, h0, s1, h1, r=.0045):
        for dx, dy in ((r, 0), (0, r)):
            k = len(P)
            for s, h in ((s0, h0), (s1, h1)):
                p = a + u * s
                P.append((p[0] - u[0] * dx, -(p[1] - u[1] * dx), y0 + h - dy)); P.append((p[0] + u[0] * dx, -(p[1] + u[1] * dx), y0 + h + dy))
            C.append((k, k + 1, k + 3, k + 2))
    for s in np.arange(-alto, L, paso):
        for m in (1, -1):
            s0, s1 = max(0, s), min(L, s + alto)
            h0, h1 = s0 - s, s1 - s
            if m < 0: h0, h1 = alto - h0, alto - h1
            hilo(s0, h0, s1, h1)
    q = bpy.data.meshes.new("a"); q.from_pydata(P, [], C); o = bpy.data.objects.new("a", q); bpy.context.scene.collection.objects.link(o); q.materials.append(me.m)
    po = Mat("#40605a", .5, .3)
    for s in np.arange(0, L + .1, 2.5): p = a + u * min(s, L); tubo((p[0], y0, p[1]), (p[0], y0 + alto + .08, p[1]), .035, po, 10)
    for h in (0.05, alto): p = a; e = b; tubo((p[0], y0 + h, p[1]), (e[0], y0 + h, e[1]), .022, po, 8)


def banderines(a, b, cae=.6, n=34, colores=("#d5362c", "#f6ecd2", "#2a6fb0", "#f2b92f", "#2f9e55")):
    a, b = np.array(a, float), np.array(b, float); ant = None; hi = Mat("#dddddd", .8); ms = [Mat(c, .8).m for c in colores]
    u = (b - a) / np.linalg.norm(b - a)
    for i in range(n + 1):
        t = i / n; p = a + (b - a) * t; p[1] -= cae * (1 - (2 * t - 1) ** 2)
        if ant is not None: tubo(tuple(ant), tuple(p), .006, hi, 5)
        ant = p; q = B(*p); w = B(*(u * .12))
        me = bpy.data.meshes.new("f"); me.from_pydata([q - w, q + w, q + Vector((.02, .05, -.3))], [], [(0, 1, 2)]); o = bpy.data.objects.new("f", me); bpy.context.scene.collection.objects.link(o); me.materials.append(ms[i % len(ms)])


def foco(x, z, h, hacia):
    """A tall post with four lamps."""
    a = Mat("#8b9496", .4, .7); tubo((x, 0, z), (x, h, z), .09, a, 12)
    caja((x, h, z), (2.0, .1, .1), a)
    for i in range(4):
        o = caja((x - .75 + i * .5, h + .12, z + hacia * .12), (.4, .4, .18), Mat("#2b3236", .5), .02); caja((x - .75 + i * .5, h + .12, z + hacia * .22), (.34, .34, .02), Mat("#e9f1f5", .1))


def torres(z, h, n=9, ancho=100):
    """The tall buildings of the avenue, farther away."""
    for i in range(n):
        H = float(AZAR.uniform(13, 27)); w = float(AZAR.uniform(8, 13))
        casa((i - (n - 1) / 2) * ancho / n + float(AZAR.uniform(-2, 2)), z - h * float(AZAR.uniform(0, 9)), w, H, ["#e6dccb", "#d8cdbd", "#cfd6d8", "#e3cdb4", "#c9bfb4"][int(AZAR.integers(5))], 0 if h > 0 else math.pi, 9)


def suelo(color, y=-.02):
    m = Mat(color, .95)
    m.sucio(.3, .6); caja((0, y - .05, 5), (160, .1, 160), m)


# ------------------------------------------------------------------ the places
def futbol():
    """The pitch of the neighbourhood, a sunny afternoon. The goal is at z = 0 and they play towards it."""
    s = vacio(); cielo(s, 42, 222, .62, .17, .62); sol(42, 222, 4.6, "#fff0d2")
    suelo("#5c8f3e")
    ce = pared("#d9d5c8"); 
    for z, h in ((-6.1, 1), (15.1, -1)):  # a low wall, and the steps behind it
        caja((0, .46, z), (26, .92, .16), pared("#f0ead8"), .02); caja((0, .96, z), (26.1, .1, .24), pared("#d5362c"), .02)
        caja((0, .30, z + h * .085), (26, .12, .012), pared("#2a6fb0"))
        for i, x in enumerate((-9.6, -3.2, 3.2, 9.6)): letras("MENDUCH F.C." if i % 2 else "EL POTRERO", (x, .64, z + h * .085), .50, Mat("#2a6fb0", .8), 0 if h > 0 else math.pi, .002)
        for f in range(4): caja((0, .25 + .225 * f, z - h * (.75 + f * .8)), (24, .5 + .45 * f, .8), ce, .015); caja((0, .5 + .45 * f - .03, z - h * (.37 + f * .8)), (24, .05, .05), pared("#d5362c" if f % 2 else "#2a6fb0"))
        alambrado((-13, z - h * 4.3), (13, z - h * 4.3), 3.0, .9)
        # Houses with their fronts to the pitch.
        x = -34; k = 0
        while x < 34:
            w = float(AZAR.uniform(5.5, 9)); H = [3.6, 6.6, 9.4, 6.4, 12.6, 4.2][int(AZAR.integers(6))]
            casa(x + w / 2, z - h * float(AZAR.uniform(12.5, 14)), w, H, CASAS[(k * 3 + (0 if h > 0 else 4)) % len(CASAS)], 0 if h > 0 else math.pi); x += w + .05; k += 1
        torres(z - h * 34, h)
        for i in range(15): arbol(-27 + i * 3.9 + float(AZAR.uniform(-1, 1)), z - h * float(AZAR.uniform(6.6, 9.5)), float(AZAR.uniform(4.6, 8.0)), ["#4f7f35", "#5f8a33", "#3f7038"][i % 3], 1.0, "#8f6fd0" if i in (3, 10) else None)
        foco(-11.5, z - h * .8, 9.5, h); foco(11.5, z - h * .8, 9.5, h)
        banderines((-11.5, 6.4, z - h * .8), (11.5, 6.4, z - h * .8), 1.3, 60)
    for l in (-1, 1):
        caja((l * 11.2, .46, 4.5), (.16, .92, 21), pared("#f0ead8"), .02); caja((l * 11.2, .96, 4.5), (.24, .1, 21), pared("#d5362c"), .02)
        alambrado((l * 12.2, -8), (l * 12.2, 18), 3.0)
        z = -20
        while z < 30:
            w = float(AZAR.uniform(6, 9)); casa(l * float(AZAR.uniform(22, 24)), z + w / 2, w, [3.6, 6.6, 9.4][int(AZAR.integers(3))], CASAS[int(AZAR.integers(len(CASAS)))], -l * math.pi / 2); z += w
        for i in range(9): arbol(l * float(AZAR.uniform(14.5, 18)), -11 + i * 4 + float(AZAR.uniform(-1, 1)), float(AZAR.uniform(5, 8)), ["#4f7f35", "#5f8a33"][i % 2])
    return s, [("arco", (0, 1.6, 7.6), (-54, 54), (-11, 46), 0), ("medio", (0, 1.5, -3.2), (-54, 54), (-11, 40), math.pi)], -.15


def basquet():
    """The court between the houses when the lights have just been turned on. The hoop is at the origin."""
    s = vacio(); cielo(s, 3, 78, .34, .42, .95, "#ff9f78", 3.0)
    suelo("#77706c")
    ve = pared("#a39c94")
    caja((0, .03, -6.0), (60, .12, 3.6), ve, .01)
    # Two steps to sit and watch, behind the wire.
    for f in range(2): caja((0, .24 + .22 * f, -4.85 - f * .8), (19, .46 + .44 * f, .8), pared("#b9b2a6"), .015); caja((0, .45 + .44 * f, -4.46 - f * .8), (19, .05, .05), pared("#e2664a"))
    fr = [(-25, 7, 9.6), (-17.6, 7.6, 7), (-9.9, 7.4, 9.9), (9.9, 7.4, 6.9), (17.6, 7.6, 12.6), (25, 7, 7)]
    for i, (x, w, h) in enumerate(fr): casa(x, -8.6, w, h, ["#c98b6b", "#d9c39a", "#b9a7b8", "#9fb7ba", "#caa07c", "#e0b06a"][i], prende=.45)
    # The party wall in the middle, with the mural of the neighbourhood.
    m = pared("#f1e2c6"); caja((0, 4.2, -10.6), (12.3, 8.4, 4), m); caja((0, 8.45, -8.62), (12.5, .16, .2), pared("#d8c7a4"))
    Z = -8.58
    def disco(r, c, d):
        n = 72; me = bpy.data.meshes.new("d"); p = [(0, .25)] + [(math.cos(a) * r, max(.25, .25 + math.sin(a) * r)) for a in np.linspace(0, math.pi, n)]
        me.from_pydata([tuple(B(x, y, Z + d)) for x, y in p], [], [(0, k, k + 1) for k in range(1, n)]); o = bpy.data.objects.new("d", me); s.collection.objects.link(o); pon(o, Mat(c, .85).sucio(.18, 1.4))
    for k, (r, c) in enumerate(((6.0, "#e2664a"), (5.1, "#f0a23f"), (4.2, "#f6cf6a"), (3.2, "#e2664a"))): disco(r, c, .006 * (k + 1))
    for l in (-1, 1):
        for k in range(7): a = math.radians(12 + k * 11); caja((l * math.cos(a) * 5.55, .25 + math.sin(a) * 5.55, Z + .034), (.55, .16, .01), Mat("#f6ecd2", .85), 0, (0, l * (math.pi / 2 - a) + math.pi / 2, 0))
    letras("MENDUCH", (-3.7, 7.35, Z + .01), .95, Mat("#27406f", .85), 0, .002); letras("BÁSQUET", (3.7, 7.35, Z + .01), .95, Mat("#27406f", .85), 0, .002)
    torres(-26, 1, 9, 120)
    for l in (-1, 1):
        z = -12
        while z < 34:
            w = float(AZAR.uniform(6, 9)); casa(l * 21, z + w / 2, w, [6.6, 9.4, 6.6, 12.6][int(AZAR.integers(4))], CASAS[int(AZAR.integers(len(CASAS)))], -l * math.pi / 2, prende=.4); z += w
        caja((l * 13.5, .026, 8), (5, .12, 44), ve, .01)
        for z in (-3, 3, 9, 15): arbol(l * 13 + float(AZAR.uniform(-.4, .4)), z, float(AZAR.uniform(5.2, 7)), "#5f7a3c", 1.05, "#9a74dc")
        # The lights of the court, and those of the street.
        foco(l * 10.6, -4.6, 7.2, 1); luz("SPOT", (l * 10.4, 7.0, -4.2), (0, 0, 2), 3000, "#ffe9c4", .3, spot_size=2.2, spot_blend=.6)
        for x in (7.2, 20): tubo((l * x, 0, -7.2), (l * x, 4.2, -7.2), .05, Mat("#22302c", .5), 10); caja((l * x, 4.3, -7.2), (.34, .42, .34), Mat("#ffd08a", .5, 0, 14), .04); luz("POINT", (l * x, 4.3, -6.9), (0, 0, 0), 240, "#ffb765", .2)
    luz("SPOT", (0, 5.5, -4.2), (0, 4, -9), 1100, "#ffe2b8", .4, spot_size=2.3, spot_blend=.9)
    banderines((-10.4, 5.0, -4.3), (0, 5.6, -4.3), .8, 32); banderines((0, 5.6, -4.3), (10.4, 5.0, -4.3), .8, 32)
    return s, [("barrio", (0, 1.66, 4.8), (-95, 95), (-9, 44), 0)], .1


def tenis():
    """The club at the end of the afternoon: clay, tall trees and the towers of the avenue behind."""
    s = vacio(); cielo(s, 13, 220, .55, .26, .8, "#ffcf9e", 2.4); sol(24, 220, 4.2, "#ffd29a")
    suelo("#6b8a3f")
    lo = Mat("#1f5b45", .8).sucio(.25, 1.5); cr = Mat("#f6ecd2", .8); hi = Mat("#2c4a3e", .5)
    caja((0, 1.25, -18.3), (22, 2.5, .08), lo); caja((0, 2.52, -18.3), (22, .06, .1), hi)
    for i in range(12): tubo((-11 + i * 2, 0, -18.36), (-11 + i * 2, 2.6, -18.36), .035, hi, 8)
    for l in (-1, 1):
        caja((l * 11.0, .65, 0), (.08, 1.3, 36.5), lo); caja((l * 11.0, 1.32, 0), (.1, .05, 36.5), hi)
        for z in (-11, -1, 9): letras("MENDUCH", (l * 10.95, .68, z), .72, cr, -l * math.pi / 2, .002)
    # Steps for the public over the canvas, and a roof of tiles at each side.
    for f in range(4): caja((0, 1.15 + .25 * f, -19.3 - f * .85), (15, 2.3 + .5 * f, .85), pared("#e7dfcd"), .015); caja((0, 2.28 + .5 * f, -18.9 - f * .85), (15, .05, .05), pared("#b9572f"))
    teja = Mat("#a8502f", .8).sucio(.35, 3); cal = pared("#f3ead6"); ve = Mat("#1f4a3a", .5); vi = Mat("#ffdf9e", .3, 0, 1.3)
    for l in (-1, 1):
        x = l * 15.6; caja((x, 2.4, -23), (12, 4.8, 7), cal)
        for k in (-1, 1): o = caja((x, 5.7, -23 + k * 2.1), (13, .22, 5.0), teja, .02, (k * .42, 0, 0))
        for i in range(5): caja((x - 4.6 + i * 2.3, 2.5, -19.46), (1.3, 1.9, .06), vi); caja((x - 4.6 + i * 2.3, 2.5, -19.44), (.06, 1.9, .06), ve); caja((x - 4.6 + i * 2.3, 1.5, -19.4), (1.5, .1, .2), cal)
        for i in range(5):
            for q in (-1, 1): caja((x - 4.6 + i * 2.3 + q * .84, 2.5, -19.42), (.36, 1.9, .06), ve)
        foco(l * 12.2, -16, 11, 1); foco(l * 12.6, 2, 11, 1)
        for i in range(12): arbol(l * float(AZAR.uniform(13.6, 19)), -15 + i * 3.1 + float(AZAR.uniform(-.8, .8)), float(AZAR.uniform(6.5, 10.5)), ["#5b8436", "#6e9138", "#4a7537"][i % 3], 1.0, "#e8c33a" if i in (2, 7) else None)
    for i in range(24): arbol(-36 + i * 3.1 + float(AZAR.uniform(-1, 1)), float(AZAR.uniform(-35, -28)), float(AZAR.uniform(7.5, 12.5)), ["#5b8436", "#6e9138", "#4a7537"][i % 3], 1.0, "#8f6fd0" if i in (4, 17) else None)
    for z, n, w in ((-62, 11, 130), (-90, 13, 190)): torres(z, 1, n, w)
    for i in range(7): x = -60 + i * 20 + float(AZAR.uniform(-4, 4)); casa(x, -100, float(AZAR.uniform(11, 15)), float(AZAR.uniform(38, 58)), ["#d9cbb6", "#c9c2b8", "#e3cdb4"][i % 3], 0, 10)
    banderines((-11, 6.6, -18.6), (0, 7.2, -18.6), 1.0, 30); banderines((0, 7.2, -18.6), (11, 6.6, -18.6), 1.0, 30)
    return s, [("club", (0, 4.9, 22.5), (-44, 44), (-15, 24), 0)], 0


LUGARES = dict(futbol=futbol, basquet=basquet, tenis=tenis)
if __name__ == "__main__":
    dest, n = sys.argv[1:3]; ancho = int(sys.argv[3]) if len(sys.argv) > 3 else 2048; m = int(sys.argv[4]) if len(sys.argv) > 4 else 48
    s, fotos, exp = LUGARES[n](); ajustar(s, m, exp)
    for nombre, ojo, lon, lat, giro in fotos:
        if len(sys.argv) > 5 and nombre not in sys.argv[5]: continue
        panorama(s, f"{TMP}/{n}-{nombre}.png", ancho, lon, lat, ojo, giro)
        Image.open(f"{TMP}/{n}-{nombre}.png").convert("RGB").save(f"{dest}/{nombre}-1.webp", quality=82, method=6)
        print(nombre, "listo", flush=True)
