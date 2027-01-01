"""The dance floor: a neighbourhood dance hall on a Saturday night. The floor with the lights is not here,
because the game turns them on with the music; only the frame around it.

    python pista.py out_dir [width samples]
"""
import math
import sys

import bpy
from PIL import Image
from salones import mundo, torno
from taller import B, Mat, TMP, ajustar, brillo, caja, letras, luz, objeto, panorama, tubo, vacio

X, Z, H = 5.5, 5.5, 5.0
OJO = (0, 1.55, 4.0)


def parlante(x, z, giro=0.0):
    """A stack of two loudspeakers."""
    ne, go, ma, pl = Mat("#17171f", .55), Mat("#0c0c12", .35), Mat("#2b2b38", .5), Mat("#c9ced8", .25, 1)
    for y, h, rs in ((.72, 1.44, ((.42, .36), (1.02, .27))), (1.99, 1.06, ((1.76, .25), (2.27, .13)))):
        caja((x, y, z), (1.02, h, .8), ne, .03)
        for yy, r in rs:
            w = z + .405
            for a, b, m, d in ((r, r * .86, pl, .012), (r * .86, r * .34, go, -.05), (r * .34, .001, ma, .01)):
                n = 48; v = [(math.cos(i / n * 2 * math.pi) * q, math.sin(i / n * 2 * math.pi) * q, k) for q, k in ((a, 0), (b, d)) for i in range(n)]
                me = bpy.data.meshes.new("p"); me.from_pydata([B(x + p[0], yy + p[1], w + p[2]) for p in v], [], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]); me.polygons.foreach_set("use_smooth", [True] * n); objeto(me, m)


def pista():
    s = vacio(); mundo(s, "#3a3480", .5)
    noche = Mat("#2c2360", .6).sucio(.18, 1.2); oro = Mat("#e0b14a", .25, 1); bord = Mat("#7a1740", .85).sucio(.3, 2.5)
    caja((0, -.05, 0), (12, .1, 12), Mat("#1a1630", .12)); caja((0, H + .05, 0), (12, .1, 12), Mat("#15122b", .9))
    caja((0, H / 2, -Z - .05), (12, H, .1), noche)
    for l in (-1, 1): caja((l * (X + .05), H / 2, 0), (.1, H, 12), noche)
    # The frame of the floor of lights, which is 6 by 5 and goes from z -3.2 to 1.8.
    for l in (-1, 1): caja((l * 3.06, .02, -.7), (.12, .06, 5.24), oro, .012)
    for z in (-3.26, 1.86): caja((0, .02, z), (6.24, .06, .12), oro, .012)
    # Low stage at the back, and over it a half sun of bulbs.
    caja((0, .17, -4.75), (7.4, .34, 1.5), Mat("#3a2b7a", .4), .03); caja((0, .345, -4.02), (7.4, .03, .06), oro, .01)
    for i in range(37): torno((-3.6 + i * .2, .17, -3.985), [(.001, -.02), (.018, -.01), (.018, .01), (.001, .02)], Mat("#ffd98a", .4, 0, 14), 8)
    foco = [Mat(c, .4, 0, k) for c, k in (("#ffcf70", 9), ("#ff5fa8", 7), ("#5fd0ff", 7))]
    cy, cz = 1.15, -5.42
    for k in range(25):
        a = math.pi * k / 24; c, d = math.cos(a), math.sin(a)
        ray = Mat("#ff8a3c" if k % 2 else "#e23a86", .5); q = math.pi / 48
        pts = [(math.cos(a + w) * r, math.sin(a + w) * r) for r, w in ((1.0, -q), (3.35, -q), (3.35, q), (1.0, q))]
        me = bpy.data.meshes.new("r"); me.from_pydata([B(x, cy + y, cz - .02) for x, y in pts], [], [(0, 1, 2, 3)]); objeto(me, ray)
        for r in [1.12 + .2 * j for j in range(12)]:
            torno((c * r, cy + d * r, cz + .03), [(.001, -.028), (.024, -.014), (.03, 0), (.024, .014), (.001, .028)], foco[k % 3], 10)
    ant = None
    for i in range(65):
        a = math.pi * i / 64; p = (math.cos(a) * 3.42, cy + math.sin(a) * 3.42, cz + .04)
        if ant: tubo(ant, p, .05, oro, 8)
        ant = p
    # The name in neon, over the dancers' heads.
    caja((0, 3.5, -5.3), (4.3, .98, .12), oro, .05); caja((0, 3.5, -5.25), (4.14, .82, .12), Mat("#15103a", .5), .04)
    letras("MENDUCH", (0, 3.5, -5.17), .74, Mat("#fff0c0", .4, 0, 3.2), 0, .012)
    for x in (-4.45, 4.45): parlante(x, -4.6)
    # Curtains at the sides.
    for l in (-1, 1):
        for i in range(34):
            z = -5.3 + i * .3; tubo((l * (X - .16 - .07 * (i % 2)), 0, z), (l * (X - .16 - .07 * (i % 2)), 4.6, z), .17, bord, 14)
        caja((l * (X - .25), 4.62, 0), (.5, .3, 11), oro, .03)
    # Rows of bulbs that cross the room, and the mirror ball.
    hi = Mat("#111111", .8); cols = [Mat(c, .4, 0, 16) for c in ("#ffcf70", "#ff6a5e", "#6fe0a0", "#6fb7ff", "#ff9be0")]
    for z in (-3.9, -2.2, -.5):
        ant = None
        for i in range(29):
            u = i / 28; x = -5.3 + 10.6 * u; y = 4.7 - .5 * (1 - (2 * ((u * 2) % 1) - 1) ** 2); p = (x, y, z)
            if ant: tubo(ant, p, .008, hi, 5)
            ant = p; torno((x, y - .07, z), [(.001, -.05), (.034, -.02), (.034, .015), (.012, .05)], cols[i % 5], 10)
    me = bpy.data.meshes.new("b"); r, n, m = .42, 36, 20; v = [B(math.sin(math.pi * j / m) * math.cos(2 * math.pi * i / n) * r, 4.28 + math.cos(math.pi * j / m) * r, -3.0 + math.sin(math.pi * j / m) * math.sin(2 * math.pi * i / n) * r) for j in range(m + 1) for i in range(n)]
    me.from_pydata(v, [], [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(m) for i in range(n)]); objeto(me, Mat("#dfe6f2", .06, 1)); tubo((0, 4.68, -3.0), (0, 5, -3.0), .012, hi, 6)
    for x, c in ((-3.2, "#ff4fa0"), (-1.1, "#ffb84a"), (1.1, "#5fa8ff"), (3.2, "#8a5cff")): luz("SPOT", (x, 4.8, -1.5), (x * .8, 1.4, -5.4), 420, c, .1, spot_size=1.0, spot_blend=.8)
    for l, c in ((-1, "#6a7cff"), (1, "#ff5f9e")): luz("AREA", (l * 3.4, 4.6, 1.5), (l * 5.3, 1.5, -2), 150, c, 1.5)
    luz("AREA", (0, 4.8, 2.5), (0, 0, -1), 130, "#ffe3c0", 3)
    return s


if __name__ == "__main__":
    dest = sys.argv[1]; ancho = int(sys.argv[2]) if len(sys.argv) > 2 else 2048; m = int(sys.argv[3]) if len(sys.argv) > 3 else 28
    s = pista(); ajustar(s, m, .55); panorama(s, f"{TMP}/baile.png", ancho, (-64, 64), (-56, 52), OJO)
    brillo(Image.open(f"{TMP}/baile.png")).save(f"{dest}/baile-pista-1.webp", quality=82, method=6); print("listo", flush=True)
