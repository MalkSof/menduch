"""The boxing club: built and lit in Blender, and kept as one wide photograph taken from where the
boxer stands. The game puts it back over simple walls, so none of this light costs the phone anything.

    python club.py out_dir [width samples]
"""
import math
import sys

import bpy
import numpy as np
from mathutils import Vector
from PIL import Image
from taller import B, Mat, TMP, ajustar, brillo, caja, ladrillo, letras, lin, luz, panorama, pon, tubo, vacio

OJO = (0.0, 1.5, 1.38)  # the camera of boxeo/escena.js
LON, LAT = (-64, 64), (-50, 60)  # degrees that the photograph covers


def bolsa(x, z, color, alto=1.15, y=0.55):
    cu = Mat(color, .38).sucio(.25, 5); ne = Mat("#16181d", .5); me = Mat("#8b9097", .35, 1)
    bpy.ops.mesh.primitive_cylinder_add(radius=.19, depth=alto, vertices=40, location=B(x, y + alto / 2, z)); o = bpy.context.object
    b = o.modifiers.new("b", "BEVEL"); b.width = .05; b.segments = 5; bpy.ops.object.shade_smooth(); pon(o, cu)
    for h in (.14, alto - .16): 
        bpy.ops.mesh.primitive_cylinder_add(radius=.1935, depth=.07, vertices=40, location=B(x, y + h, z)); bpy.ops.object.shade_smooth(); pon(bpy.context.object, ne)
    for i in range(4):
        a = i * math.pi / 2 + .4; tubo((x + math.cos(a) * .15, y + alto, z + math.sin(a) * .15), (x, y + alto + .5, z), .007, me, 8)
    tubo((x, y + alto + .5, z), (x, 5.4, z), .009, me, 8)


def afiche(x, y, z, giro, w, h, fondo, tinta, lineas):
    R = lambda dx, dz: (x + math.cos(giro) * dx + math.sin(giro) * dz, z - math.sin(giro) * dx + math.cos(giro) * dz)
    a, c = R(0, 0); caja((a, y, c), (w + .07, h + .07, .03), Mat("#20160f", .4), .006, (0, 0, giro))
    a, c = R(0, .02); caja((a, y, c), (w, h, .012), Mat(fondo, .6).sucio(.2, 6), 0, (0, 0, giro))
    a, c = R(0, .03)
    for dy, t, s in lineas: letras(t, (a, y + dy * h, c), s, Mat(tinta, .7), giro, .001)


def club():
    s = vacio()
    w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.07, .085, .13, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .55
    Z = -5.45
    la = ladrillo()
    caja((0, 3.0, Z - .1), (16, 7.4, .2), la)
    for l in (-1, 1): 
        o = caja((l * 6.75, 3.0, .5), (.2, 7.4, 13), la); 
    # Painted half way up, with a red line: like every club.
    for c, t in (((0, .55, Z + .012), (16, 2.3, .03)),): caja(c, t, Mat("#1d4f78", .45).sucio(.3, 1.2), .004)
    caja((0, 1.73, Z + .02), (16, .07, .05), Mat("#d23a2c", .45).sucio(.2, 3), .006)
    for l in (-1, 1):
        caja((l * 6.64, .55, .5), (.03, 2.3, 13), Mat("#1d4f78", .45).sucio(.3, 1.2)); caja((l * 6.63, 1.73, .5), (.05, .07, 13), Mat("#d23a2c", .45))
    piso = Mat("#5a3d28", .42)
    t = piso.nodo("ShaderNodeTexBrick", Color1=lin("#6b4a30"), Color2=lin("#553822"), Mortar=lin("#1c130c"), Scale=1.0, **{"Mortar Size": .003, "Brick Width": 1.4, "Row Height": .11}); piso.l.new(piso.coord(), t.inputs["Vector"]); piso.l.new(t.outputs[0], piso.b.inputs["Base Color"]); piso.sucio(.3, 2)
    caja((0, -.65, 0), (16, .1, 14), piso)
    caja((0, 6.5, 0), (16, .1, 14), Mat("#1a1d22", .9))
    # The name, painted on the bricks over the heads.
    crema = Mat("#f3e6c4", .8).sucio(.35, 9); 
    letras("CLUB MENDUCH", (0, 3.55, Z + .006), .62, crema)
    caja((0, 3.08, Z + .006), (4.9, .035, .01), crema); 
    letras("BOXEO  ·  BUENOS AIRES", (0, 2.86, Z + .006), .2, crema)
    # High windows, with the night behind.
    vid = Mat("#5d86b8", .3, 0, .55); ma = Mat("#14171b", .5, .6)
    for x in (-4.9, 4.9):
        caja((x, 4.35, Z + .01), (1.9, 1.15, .03), vid); caja((x, 4.97, Z + .05), (2.06, .08, .12), ma); caja((x, 3.74, Z + .07), (2.1, .09, .2), ma)
        for i in range(5): caja((x - .97 + i * .485, 4.35, Z + .05), (.05, 1.2, .09), ma)
        for i in (-1, 1): caja((x, 4.35 + i * .2, Z + .05), (1.95, .035, .07), ma)
    # Beams and trusses.
    hi = Mat("#2b3038", .45, .7).sucio(.3, 3)
    for z in (-4.2, -1.4, 1.4):
        for y in (5.15, 5.95): caja((0, y, z), (14, .1, .12), hi, .01)
        for i in range(-9, 10):
            tubo((i * .75 - .375, 5.18, z), (i * .75, 5.92, z), .022, hi, 8); tubo((i * .75 + .375, 5.18, z), (i * .75, 5.92, z), .022, hi, 8)
    for x in (-3.4, 0, 3.4): caja((x, 6.05, 0), (.14, .1, 13), hi)
    # Lamps over the ring: enamel shades with a bulb inside.
    verde = Mat("#1f5a48", .25); foco = Mat("#fff0cf", .5, 0, 28)
    for x, z in ((-1.7, -2.2), (1.7, -2.2), (-1.7, .3), (1.7, .3), (0, -3.9), (-4.5, -3.9), (4.5, -3.9)):
        y = 4.15 if z > -3 else 4.55
        bpy.ops.mesh.primitive_cone_add(radius1=.36, radius2=.09, depth=.26, vertices=48, end_fill_type="NOTHING", location=B(x, y, z)); o = bpy.context.object
        m = o.modifiers.new("s", "SOLIDIFY"); m.thickness = .012; bpy.ops.object.shade_smooth(); pon(o, verde)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.085, location=B(x, y - .08, z)); bpy.ops.object.shade_smooth(); pon(bpy.context.object, foco)
        tubo((x, y + .1, z), (x, 5.2, z), .012, ma, 8)
        luz("SPOT", (x, y - .15, z), (x * .75, -1, z * .9 if z > -3 else z - .1), 190 if z > -3 else 105, "#ffdfae", .09, spot_size=2.2, spot_blend=.6)
    # The ring.
    lona = Mat("#cdd6da", .78); 
    n = lona.nodo("ShaderNodeTexNoise", Scale=2.2, Detail=9.0, Roughness=.7); lona.l.new(lona.coord(), n.inputs["Vector"]); bu = lona.nodo("ShaderNodeBump", Strength=.25, Distance=.02); lona.l.new(n.outputs[0], bu.inputs["Height"]); lona.l.new(bu.outputs[0], lona.b.inputs["Normal"]); lona.sucio(.2, 2.3)
    caja((0, -.03, 0), (6.1, .06, 6.1), lona, .03)
    az = Mat("#1d4f78", .6).sucio(.15, 3)
    caja((0, -.33, 0), (6.0, .54, 6.0), az); 
    for l in (1,): letras("MENDUCH", (0, -.3, 3.02), .4, crema)
    # Painted on the canvas: a border and the club in the middle.
    pa = Mat("#1d4f78", .75).sucio(.25, 4)
    for x, z, a, b in ((0, -2.42, 4.95, .11), (0, 2.42, 4.95, .11), (-2.42, 0, .11, 4.95), (2.42, 0, .11, 4.95)): caja((x, .0012, z), (a, .002, b), pa)
    bpy.ops.mesh.primitive_cylinder_add(radius=1.02, depth=.003, vertices=96, location=B(0, .001, -.35)); pon(bpy.context.object, pa)
    bpy.ops.mesh.primitive_torus_add(major_radius=.92, minor_radius=.02, major_segments=96, location=B(0, .0015, -.35)); o = bpy.context.object; o.scale.z = .05; pon(o, crema)
    c = letras("MENDUCH", (0, .004, -.35), .31, crema, 0, .0005); c.rotation_euler = (0, 0, 0)
    # Posts behind the pads, out of the way of the ropes that the game draws.
    # Bags, posters, lockers, cups: what there is at the sides.
    bolsa(-5.3, -1.9, "#b0301f"); bolsa(-5.75, -.5, "#20242b"); bolsa(5.3, -1.9, "#b0301f"); bolsa(5.75, -.5, "#20242b")
    for l in (-1, 1):
        x = l * 6.6
        g = -l * math.pi / 2
        afiche(x, 2.95, -3.4, g, .95, 1.35, "#e8d6a4", "#b3281c", ((.34, "GRAN PELEA", .125), (.12, "EL FLACO", .15), (-.02, "contra", .07), (-.17, "LA TANA", .15), (-.38, "SÁBADO 21 H", .09)))
        afiche(x, 2.95, -2.1, g, .95, 1.35, "#1f2a38", "#f2b92f", ((.30, "EL TORO", .17), (.08, "CAMPEÓN", .14), (-.14, "DEL BARRIO", .11), (-.36, "1987", .17)))
        afiche(x, 2.95, -.8, g, .95, 1.35, "#d9452f", "#fff3cf", ((.28, "VENÍ A", .15), (.08, "BOXEAR", .17), (-.16, "LUNES A", .12), (-.3, "VIERNES", .12)))
    ta = Mat("#3a3f47", .4, .5)
    for l in (-1, 1):
        for i in range(4): caja((l * 6.35, .45, 1.2 + i * .55), (.5, 2.1, .52), Mat("#47606f", .4, .3).sucio(.25, 3), .015)
    # Steps for the public, and those of the last rows, out of focus by themselves in the dark.
    ma2 = Mat("#3a2a1e", .7).sucio(.3, 3)
    for i in range(3): caja((0, -.5 + i * .3, -3.95 - i * .5), (12.6, .1, .5), ma2, .01); caja((0, -.62 + i * .3, -3.72 - i * .5), (12.6, .22, .03), ma2)
    # Little flags from side to side.
    co = ["#d23a2c", "#f2b92f", "#2a6fb0", "#f3e6c4", "#1f7a5c"]
    for k, (z, y0) in enumerate(((-4.6, 4.75), (-3.0, 4.9))):
        ant = None
        for i in range(37):
            u = i / 36; x = -6.4 + 12.8 * u; y = y0 - .55 * (1 - (2 * ((u * 2) % 1) - 1) ** 2)
            if ant: tubo(ant, (x, y, z), .005, ma, 6)
            ant = (x, y, z)
            me = bpy.data.meshes.new("f"); q = B(x, y, z); me.from_pydata([q + Vector((-.1, 0, 0)), q + Vector((.1, 0, 0)), q + Vector((0, .03, -.24))], [], [(0, 1, 2)]); o = bpy.data.objects.new("f", me); s.collection.objects.link(o); me.materials.append(Mat(co[(i + k) % 5], .8).m)
    # Light from behind for the edges of things, and a little of the night through the windows.
    luz("AREA", (0, 4.9, -5.0), (0, 1, -2), 60, "#ffcf96", 3)
    for l in (-1, 1): luz("AREA", (l * 6.0, 4.6, -2.6), (l * 3.5, 0, -3), 45, "#7fb0ff", 1.6); luz("SPOT", (l * 2.5, 3.9, -4.4), (l * 2.5, 2.3, Z), 42, "#ffdcae", .1, spot_size=1.9, spot_blend=.8)
    luz("SPOT", (0, 4.6, -3.9), (0, 3.2, Z), 75, "#ffe2b8", .15, spot_size=2.0, spot_blend=.8)
    luz("AREA", (0, 3.5, 4.5), (0, 1, -3), 55, "#cfe0ff", 3)
    return s


if __name__ == "__main__":
    dest = sys.argv[1]; ancho = int(sys.argv[2]) if len(sys.argv) > 2 else 2048; n = int(sys.argv[3]) if len(sys.argv) > 3 else 140
    s = club(); ajustar(s, n)
    panorama(s, f"{TMP}/club.png", ancho, LON, LAT, OJO)
    brillo(Image.open(f"{TMP}/club.png")).save(f"{dest}/club-1.webp", quality=82, method=6)
    if ancho >= 2048:  # all round, from the middle of the ring: what shines on gloves and skin
        s.cycles.samples = 24
        panorama(s, f"{TMP}/reflejo.png", 512, (-180, 180), (-90, 90), (0, 1.5, 0))
        # three.js looks for what is in front of the camera a quarter of the way in, not in the middle.
        Image.fromarray(np.roll(np.asarray(Image.open(f"{TMP}/reflejo.png").convert("RGB")), -128, 1)).save(f"{dest}/reflejo-1.webp", quality=88, method=6)
