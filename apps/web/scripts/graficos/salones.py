"""The rooms: the club with the ping pong table and the hall where they fence. Both are the same seen from
either end, so one photograph is enough.

    python salones.py out_dir lugar [width samples]      (ping-pong esgrima)
"""
import math
import sys

import bpy
import numpy as np
from PIL import Image
from taller import B, Mat, TMP, ajustar, brillo, caja, letras, lin, luz, objeto, panorama, pon, tubo, vacio

AZAR = np.random.default_rng(4)


def mundo(s, color, k):
    w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True; f = w.node_tree.nodes["Background"]; f.inputs[0].default_value = lin(color); f.inputs[1].default_value = k


def torno(c, perfil, mat, n=40):
    """Something round: `perfil` is [radius, height]."""
    a = np.linspace(0, 2 * math.pi, n, endpoint=False); v = [(math.cos(t) * r, math.sin(t) * r, y) for r, y in perfil for t in a]
    f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(perfil) - 1) for i in range(n)]
    me = bpy.data.meshes.new("t"); me.from_pydata(v, [], f); me.polygons.foreach_set("use_smooth", [True] * len(f)); o = objeto(me, mat); o.location = B(*c); return o


def copa(c, e=1.0):
    torno(c, [(0.001, 0), (.07 * e, 0), (.07 * e, .05 * e), (.02 * e, .08 * e), (.018 * e, .15 * e), (.06 * e, .20 * e), (.085 * e, .30 * e), (.09 * e, .36 * e), (.082 * e, .36 * e), (.07 * e, .28 * e)], ORO)
    for l in (-1, 1):
        ant = None
        for k in range(8):
            t = k / 7 * math.pi; p = (c[0] + l * (.085 + math.sin(t) * .045) * e, c[1] + (.33 - .13 * k / 7) * e, c[2])
            if ant: tubo(ant, p, .006 * e, ORO, 6)
            ant = p


def tablas(color1, color2, largo, ancho, rough):
    m = Mat(color1, rough); t = m.nodo("ShaderNodeTexBrick", Color1=lin(color1), Color2=lin(color2), Mortar=lin("#2a170b"), Scale=1.0, **{"Mortar Size": .0025, "Brick Width": largo, "Row Height": ancho})
    m.l.new(m.coord(rot=(0, 0, math.pi / 2)), t.inputs["Vector"]); m.l.new(t.outputs[0], m.b.inputs["Base Color"])
    g = m.nodo("ShaderNodeTexNoise", Scale=1.0, Detail=8.0, Roughness=.65); m.l.new(m.coord((38, 2.2, 1)), g.inputs["Vector"])
    mx = m.n.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.blend_type = "MULTIPLY"; mx.inputs[0].default_value = 1; r = m.n.new("ShaderNodeMapRange"); r.inputs[3].default_value = .72; r.inputs[4].default_value = 1.15
    m.l.new(g.outputs[0], r.inputs[0]); m.l.new(t.outputs[0], mx.inputs[6]); m.l.new(r.outputs[0], mx.inputs[7]); m.l.new(mx.outputs[2], m.b.inputs["Base Color"])
    return m


def cuadro(x, y, z, w, h, giro, pintar):
    c, s = math.cos(giro), math.sin(giro); R = lambda dx, dz: (x + c * dx + s * dz, z - s * dx + c * dz)
    a, e = R(0, 0); caja((a, y, e), (w + .08, h + .08, .035), Mat("#2b1a10", .4), .008, (0, 0, giro)); a, e = R(0, .02); caja((a, y, e), (w, h, .012), Mat(pintar[0], .6), 0, (0, 0, giro))
    for dx, dy, bw, bh, col in pintar[1]: a, e = R(dx * w, .028); caja((a, y + dy * h, e), (bw * w, bh * h, .004), Mat(col, .6), 0, (0, 0, giro))


def pingpong():
    global ORO
    s = vacio(); mundo(s, "#9fb4d8", .12); ORO = Mat("#e0b14a", .22, 1)
    X, Z, H = 5.5, 4.95, 3.9
    piso = tablas("#a87646", "#946338", 1.1, .09, .28); caja((0, -.05, 0), (12, .1, 11), piso)
    cr, ve, ro = Mat("#ecdcb4", .75).sucio(.16, 1.2), Mat("#1f5f4a", .38).sucio(.2, 1.5), Mat("#c8322b", .4)
    bl = Mat("#f3ead0", .5)
    caja((0, H + .05, 0), (12, .1, 11), Mat("#efe8d6", .9))
    luz("AREA", (0, 1.2, 0), (0, 4, 0), 40, "#fff1dc", 5)
    for l in (-1, 1):
        g = 0 if l < 0 else math.pi
        caja((0, H / 2, l * (Z + .05)), (12, H, .1), cr); caja((0, .72, l * (Z - .005)), (11, 1.44, .03), ve); caja((0, 1.46, l * (Z - .012)), (11, .05, .045), ro, .006); caja((0, .07, l * (Z - .02)), (11, .14, .05), Mat("#123a2d", .4), .01)
        caja((l * (X + .05), H / 2, 0), (.1, H, 11), cr); caja((l * (X - .005), .72, 0), (.03, 1.44, 10), ve); caja((l * (X - .012), 1.46, 0), (.045, .05, 10), ro, .006); caja((l * (X - .02), .07, 0), (.05, .14, 10), Mat("#123a2d", .4), .01)
        for x, t in ((-3.1, "CLUB MENDUCH"), (3.1, "TENIS DE MESA")): letras(t, (x * -l, 2.42, l * (Z - .004)), .36, ve, g, .003); caja((x * -l, 2.13, l * (Z - .004)), (2.7, .018, .006), ro)
        # Shelf with the cups, in the middle and high: under it goes the score.
        caja((0, 2.95, l * (Z - .16)), (2.5, .05, .32), Mat("#5b3a20", .4), .008)
        for i, e in enumerate((.9, 1.15, .8, 1.35, .85, 1.1, .9)): copa((-1.02 + i * .34, 2.975, l * (Z - .16)), e)
        for i, x in enumerate((-4.75, -1.55, 1.55, 4.75)):
            col = [("#3a5f8a", [(0, .18, .18, .24, "#e0b08a"), (0, -.2, .5, .5, "#c8322b")]), ("#d9c08a", [(-.2, -.1, .2, .5, "#1f5f4a"), (.2, -.1, .2, .5, "#1f5f4a"), (-.2, .22, .13, .16, "#c98f66"), (.2, .22, .13, .16, "#e2b08e")]), ("#1f5f4a", [(0, 0, .7, .1, "#f2b92f"), (0, .2, .5, .08, "#f3ead0")]), ("#8a3a2c", [(0, -.15, .6, .4, "#f3ead0"), (0, .25, .2, .24, "#d79c78")])][(i + (l > 0)) % 4]
            cuadro(x, 1.95, l * (Z - .02), .46, .6, g, col)
        # Chairs that wait for the dance on Saturday.
        for sx in (-1, 1):
            for st in range(2):
                x0 = sx * (3.55 + st * .62); ca = Mat(["#c8322b", "#1f5f4a"][st], .32); me = Mat("#8b9097", .3, 1)
                n = 6 - st * 2
                for i in range(n):
                    y = .45 + i * .085; z = l * 4.25; caja((x0, y, z), (.42, .03, .42), ca, .012); caja((x0, y + .36, l * 4.47), (.42, .2, .025), ca, .01)
                    for q in (-1, 1): tubo((x0 + q * .19, y + .46, l * 4.48), (x0 + q * .19, y - .02, l * 4.46), .011, me, 8)
                for q in (-1, 1):
                    for w in (-.18, .18): tubo((x0 + q * .19, 0, z + w * 1.15), (x0 + q * .19, .45 + n * .085, z + w), .012, me, 8)
        # Windows high on the sides, and the kitchen hatch.
        for z in (-2.6, 2.6):
            caja((l * (X - .01), 2.75, z), (.05, 1.0, 1.9), Mat("#8fc0e6", .2, 0, 1.6)); mad = Mat("#f3ead0", .45)
            for dz in (-.95, -.32, .32, .95): caja((l * (X - .04), 2.75, z + dz), (.07, 1.06, .05), mad)
            for dy in (-.52, 0, .52): caja((l * (X - .04), 2.75 + dy, z), (.07, .05, 1.95), mad)
            luz("AREA", (l * (X - .12), 2.75, z), (0, .5, z * .6), 22, "#bcdcff", 1.2)
        caja((l * (X - .28), .5, 0), (.5, 1.0, 2.6), Mat("#6b4526", .35).sucio(.2, 4), .02); caja((l * (X - .28), 1.02, 0), (.62, .05, 2.75), Mat("#d8d3c6", .2), .01)
        for i in range(8):
            z = -1.1 + i * .31; co = ["#2f7d5b", "#7a2f1d", "#3b79a8", "#e9e4d8"][i % 4]
            torno((l * (X - .22), 1.045, z), [(.001, 0), (.042, 0), (.042, .17), (.016, .23), (.016, .29), (.001, .29)], Mat(co, .12), 20)
    # Little flags that cross the room.
    cols = [Mat(c, .8, 0) for c in ("#c8322b", "#fff3cf", "#2a6fb0", "#f2c14b", "#1f5a46")]; hi = Mat("#eeeeee", .8)
    for z in (-3.2, 3.2, 0):
        ant = None
        for i in range(41):
            u = i / 40; x = -5.4 + 10.8 * u; y = 3.66 - .30 * (1 - (2 * ((u * 2) % 1) - 1) ** 2)
            if ant: tubo(ant, (x, y, z), .004, hi, 5)
            ant = (x, y, z); q = B(x, y, z); me = bpy.data.meshes.new("f"); me.from_pydata([q + B(-.1, 0, 0), q + B(.1, 0, 0), q + B(0, -.23, .02)], [], [(0, 1, 2)]); objeto(me, cols[i % 5])
    # Two enamel lamps over the table and some more towards the walls.
    es = Mat("#1f5a48", .25); es2 = Mat("#f6efe0", .5); fo = Mat("#fff0cf", .5, 0, 22)
    for x, z in ((0, -1.0), (0, 1.0), (-3.6, -2.7), (3.6, -2.7), (-3.6, 2.7), (3.6, 2.7)):
        y = 3.02; torno((x, y, z), [(.34, 0), (.30, .07), (.16, .15), (.07, .19), (.05, .27)], es); torno((x, y - .004, z), [(.335, 0), (.295, .065), (.155, .145)], es2)
        torno((x, y - .01, z), [(.001, 0), (.05, .02), (.07, .07), (.05, .12), (.001, .14)], fo, 20); tubo((x, y + .26, z), (x, H, z), .008, Mat("#222222", .5), 6)
        luz("SPOT", (x, y - .03, z), (x, 0, z), 150, "#fff0d6", .1, spot_size=2.6, spot_blend=.7)
    for l in (-1, 1): luz("AREA", (0, 3.7, l * 2.4), (0, 1.6, l * 5), 75, "#fff1dc", 3)
    return s, ("club", (0, 1.8, 3.55), (-62, 62), (-52, 46), .75, 1)


def esgrima():
    global ORO
    s = vacio(); mundo(s, "#39407a", .35); ORO = Mat("#d9a63c", .28, 1)
    X, Z, H = 4.6, 5.65, 5.0
    # Herringbone floor, polished.
    to = [Mat(c, .24).sucio(.25, 7) for c in ("#9a6a40", "#a87648", "#8c5e38", "#a06f44")]; n, W = 4, .125
    caja((0, -.06, 0), (10, .1, 12), Mat("#3a2415", .8)); k = math.sqrt(.5)
    for c in range(-80, 81):
        for m in range(-12, 13):
            # In a frame turned 45 degrees: one plank lying on each row and one standing on each column.
            for u, v, g in ((c + 2 * n * m + n / 2, c + .5, 0), (c + .5, c - 2 * n + 1 + 2 * n * m + n / 2, math.pi / 2)):
                x, z = (u - v) * W * k, (u + v) * W * k
                if abs(x) < 5 and abs(z) < 6.1: caja((x, -.012, z), (n * W - .003, .02, W - .003), to[int(AZAR.integers(4))], 0, (0, 0, g - math.pi / 4))
    az = Mat("#2f4787", .55).sucio(.12, 5); cr = Mat("#f4ead0", .6)
    caja((0, .010, 0), (1.72, .016, 10), az, .004)
    for l in (-1, 1): caja((l * .82, .019, 0), (.05, .003, 10), ORO)
    for z in (-1.4, 1.4): caja((0, .0195, z), (1.3, .003, .05), cr)
    caja((0, .0195, 0), (1.62, .003, .07), cr)
    nog = Mat("#6a4128", .3).sucio(.3, 4); nog2 = Mat("#7d5233", .32).sucio(.25, 5); bor = Mat("#9a5560", .75).sucio(.22, 1.3); cal = Mat("#e6d8bd", .7)
    caja((0, H + .05, 0), (10, .1, 12), Mat("#3a2a20", .8))
    for i in range(-5, 6): caja((0, H - .1, i * 1.1), (9.4, .2, .16), nog, .02)
    def muro(largo, R, g):
        def c(u, y, d, t, m, b=0.0, gy=0): x, z = R(u, d); return caja((x, y, z), t, m, b, (0, gy, g))
        c(0, H / 2, -.06, (largo, H, .1), bor); c(0, .8, .0, (largo, 1.6, .05), nog); c(0, 1.62, .03, (largo, .09, .12), nog2, .02); c(0, .1, .03, (largo, .2, .09), nog2, .02); c(0, H - .35, .05, (largo, .16, .18), cal, .03)
        n = int(largo / .78)
        for i in range(n):
            u = (i - (n - 1) / 2) * largo / n
            for dx, dy, w, h in ((0, .62, largo / n - .16, .05), (0, -.62, largo / n - .16, .05), (-(largo / n - .16) / 2, 0, .05, 1.29), ((largo / n - .16) / 2, 0, .05, 1.29)): c(u + dx, .88 + dy, .035, (w, h, .035), nog2, .008)
        return c
    for l in (-1, 1):
        g = 0 if l < 0 else math.pi; R = lambda u, d, l=l: (-l * u, l * (Z - d)); c = muro(9.2, R, g)
        for u in (-1.9, 1.9):  # banners with crossed swords
            tela = Mat("#24386b", .85).sucio(.2, 6); c(u, 2.95, .05, (1.15, 1.9, .03), tela); x, z = R(u, .05)
            me = bpy.data.meshes.new("p"); q = [B(x + k * .575, 2.0, z) for k in (-1, 1)] + [B(x, 1.72, z)]; me.from_pydata(q, [], [(0, 1, 2)]); objeto(me, tela)
            for k in (-1, 1): c(u + k * .5, 2.95, .068, (.03, 1.9, .008), ORO)
            c(u, 3.93, .07, (1.35, .06, .06), ORO, .02)
            for k in (-1, 1):
                ac = Mat("#dfe6ee", .2, 1); co, si = math.cos(.62), math.sin(.62) * k
                P = lambda t, w=0: (R(u + si * t + co * w, .085)[0], 3.1 + co * t - si * w, R(u, .085)[1])
                tubo(P(-.30), P(.58), .012, ac, 8); tubo(P(-.30, -.11), P(-.30, .11), .013, ORO, 8); tubo(P(-.44), P(-.30), .015, Mat("#6d1d2a", .5), 8)
            letras("MENDUCH", (*[R(u, .07)[0]], 2.26, R(u, .07)[1]), .185, cr, g, .003)
        # A suit of armour's shield in the middle, high.
        x, z = R(0, .06); me = bpy.data.meshes.new("e"); pts = [(-.42, .5), (.42, .5), (.42, 0), (.3, -.36), (0, -.6), (-.3, -.36), (-.42, 0)]
        me.from_pydata([B(x + a_, 3.35 + b_, z) for a_, b_ in pts] + [B(x, 3.35, z + (-l) * .12)], [], [(i, (i + 1) % 7, 7) for i in range(7)]); objeto(me, Mat("#b3273a", .35, .3))
        for i in range(7): a_, b_ = pts[i]; c_, d_ = pts[(i + 1) % 7]; tubo((x + a_, 3.35 + b_, z), (x + c_, 3.35 + d_, z), .025, ORO, 10)
        for u in (-3.55, -.95, .95, 3.55):  # sconces
            x, z = R(u, .16); tubo((x, 2.35, z), (x, 2.5, z), .02, ORO, 8); torno((x, 2.5, z), [(.001, 0), (.05, .01), (.06, .03), (.02, .04)], ORO); torno((x, 2.53, z), [(.001, 0), (.05, .04), (.065, .11), (.045, .19), (.001, .22)], Mat("#ffdf9e", .4, 0, 16), 20); luz("POINT", (x, 2.62, z - (-l) * -.14), (0, 0, 0), 26, "#ffbd6e", .08)
        g2 = -l * math.pi / 2; R2 = lambda u, d, l=l: (l * (X - d), l * u); c = muro(11.2, R2, g2)
        for u in (-3.5, 0, 3.5):  # tall windows with the evening behind
            vid = Mat("#ffffff", .2); gr = vid.nodo("ShaderNodeTexGradient"); ra = vid.n.new("ShaderNodeValToRGB"); e = ra.color_ramp.elements; e[0].color = lin("#f2a05c"); e[1].color = lin("#2a3a78"); m_ = ra.color_ramp.elements.new(.42); m_.color = lin("#a8608a")
            mp = vid.coord((.42, 1, 1), (0, 0, 0)); tc = vid.n.new("ShaderNodeTexCoord"); se = vid.n.new("ShaderNodeSeparateXYZ"); ad = vid.n.new("ShaderNodeMapRange"); ad.inputs[1].default_value = -1.1; ad.inputs[2].default_value = 1.1; vid.l.new(tc.outputs["Object"], se.inputs[0]); vid.l.new(se.outputs[2], ad.inputs[0]); vid.l.new(ad.outputs[0], ra.inputs[0]); vid.l.new(ra.outputs[0], vid.b.inputs["Emission Color"]); vid.b.inputs["Emission Strength"].default_value = 1.3
            c(u, 3.0, .0, (1.3, 2.2, .04), vid)
            for k in (-1, 1): c(u + k * .68, 3.0, .05, (.1, 2.3, .14), nog2, .02); c(u + k * .98, 2.95, .1, (.42, 2.5, .12), Mat("#8c1f2f", .9).sucio(.3, 3), .05)
            for y in (1.88, 4.12): c(u, y, .06, (1.55, .12, .18), nog2, .02)
            c(u, 3.0, .05, (.05, 2.2, .06), nog2)
            for y in (2.45, 3.0, 3.55): c(u, y, .05, (1.3, .04, .05), nog2)
            x, z = R2(u, .2); luz("AREA", (x, 3.2, z), (0, .6, z), 16, "#b9a0ff" if u else "#ffb27a", 1.2)
    # Chandeliers over the strip.
    for z in (-2.6, 2.6):
        tubo((0, H, z), (0, 4.0, z), .012, ORO, 8); ant = None
        for i in range(33):
            t = i / 32 * 2 * math.pi; p = (math.cos(t) * .55, 3.95, z + math.sin(t) * .55)
            if ant: tubo(ant, p, .018, ORO, 8)
            ant = p
        for i in range(8):
            t = i / 8 * 2 * math.pi; x, zz = math.cos(t) * .55, z + math.sin(t) * .55; tubo((x, 3.95, zz), (0, 4.25, z), .008, ORO, 6); tubo((x, 3.95, zz), (x, 4.09, zz), .016, cr, 8); torno((x, 4.09, zz), [(.001, 0), (.02, .03), (.016, .06), (.001, .1)], Mat("#ffd78a", .4, 0, 30), 12)
        luz("POINT", (0, 3.7, z), (0, 0, 0), 230, "#ffe6c0", .35)
    luz("SPOT", (0, 4.7, 0), (0, 0, 0), 520, "#fff4e4", .3, spot_size=2.2, spot_blend=.8)
    return s, ("sala", (0, 1.6, 1.34), (-62, 62), (-50, 44), .95, 1)


LUGARES = {"ping-pong": pingpong, "esgrima": esgrima}
if __name__ == "__main__":
    dest, n = sys.argv[1:3]; ancho = int(sys.argv[3]) if len(sys.argv) > 3 else 2048; m = int(sys.argv[4]) if len(sys.argv) > 4 else 48
    s, (nombre, ojo, lon, lat, exp, halo) = LUGARES[n](); ajustar(s, m, exp)
    panorama(s, f"{TMP}/{n}.png", ancho, lon, lat, ojo)
    im = Image.open(f"{TMP}/{n}.png").convert("RGB"); (brillo(im) if halo else im).save(f"{dest}/{n}-{nombre}-1.webp", quality=82, method=6); print("listo", flush=True)
