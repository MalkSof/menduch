"""What the places are built with in Blender: materials, boxes, pipes, letters, lights and the wide
photograph that the games put back over plain walls."""
import math
import os
import tempfile

import bpy
import numpy as np
from mathutils import Vector
from PIL import Image
from scipy import ndimage

TTF = os.path.abspath(os.environ.get("LETRA", "AlfaSlabOne-Regular.ttf"))  # from github.com/google/fonts
TMP = tempfile.gettempdir()
INGLES = {"CLUB MENDUCH": "MENDUCH CLUB", "TENIS DE MESA": "TABLE TENNIS", "BÁSQUET": "HOOPS"} if os.environ.get("IDIOMA") == "en" else {}
FUENTE = None


def vacio():
    """Nothing but the font."""
    global FUENTE
    bpy.ops.wm.read_factory_settings(use_empty=True)
    FUENTE = bpy.data.fonts.load(TTF)
    return bpy.context.scene


def B(x, y, z):
    """From the game's axes (y up, the rival at -z from the camera) to Blender's."""
    return Vector((x, -z, y))


def lin(h):
    c = [int(h[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return (*[v / 12.92 if v < 0.04 else ((v + 0.055) / 1.055) ** 2.4 for v in c], 1)


class Mat:
    def __init__(self, color="#ffffff", rough=0.7, metal=0.0, emite=0.0, **k):
        self.m = bpy.data.materials.new("m"); self.m.use_nodes = True
        self.n, self.l = self.m.node_tree.nodes, self.m.node_tree.links
        self.b = self.n["Principled BSDF"]
        self.b.inputs["Base Color"].default_value = lin(color)
        self.b.inputs["Roughness"].default_value = rough
        self.b.inputs["Metallic"].default_value = metal
        if emite:
            self.b.inputs["Emission Color"].default_value = lin(color)
            self.b.inputs["Emission Strength"].default_value = emite

    def nodo(self, t, **k):
        n = self.n.new(t)
        for a, v in k.items():
            n.inputs[a].default_value = v
        return n

    def coord(self, s=(1, 1, 1), rot=(0, 0, 0)):
        c = self.n.new("ShaderNodeTexCoord"); m = self.n.new("ShaderNodeMapping")
        m.inputs["Scale"].default_value = s; m.inputs["Rotation"].default_value = rot
        self.l.new(c.outputs["Object"], m.inputs[0]); return m.outputs[0]

    def sucio(self, k=0.25, esc=1.6):
        """Uneven paint: nothing in an old club is of one colour."""
        n = self.nodo("ShaderNodeTexNoise", Scale=esc, Detail=8.0, Roughness=0.65); self.l.new(self.coord(), n.inputs["Vector"])
        mx = self.n.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.blend_type = "MULTIPLY"; mx.inputs[0].default_value = 1
        r = self.n.new("ShaderNodeMapRange"); r.inputs[1].default_value = .3; r.inputs[2].default_value = .7; r.inputs[3].default_value = 1 - k; r.inputs[4].default_value = 1
        self.l.new(n.outputs[0], r.inputs[0])
        bc = self.b.inputs["Base Color"]
        if bc.is_linked: self.l.new(bc.links[0].from_socket, mx.inputs[6])
        else: mx.inputs[6].default_value = bc.default_value
        self.l.new(r.outputs[0], mx.inputs[7]); self.l.new(mx.outputs[2], bc)
        return self


def pon(o, mat, sombra=True):
    o.data.materials.clear(); o.data.materials.append(mat.m if isinstance(mat, Mat) else mat); return o


def objeto(me, mat):
    """Straight into the scene: Blender's own buttons get slower with each thing there is."""
    o = bpy.data.objects.new("o", me); bpy.context.scene.collection.objects.link(o)
    return pon(o, mat)


_CARAS = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
def caja(c, t, mat, bisel=0.0, giro=(0, 0, 0)):
    me = bpy.data.meshes.new("c")
    me.from_pydata([(x * t[0] / 2, y * t[2] / 2, z * t[1] / 2) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], [], _CARAS)
    o = objeto(me, mat); o.location = B(*c); o.rotation_euler = giro
    if bisel:
        m = o.modifiers.new("b", "BEVEL"); m.width = bisel; m.segments = 3
    return o


def tubo(a, b, r, mat, lados=20):
    a, b = B(*a), B(*b); d = b - a; h = d.length / 2
    me = bpy.data.meshes.new("t"); w = [(math.cos(i / lados * 2 * math.pi) * r, math.sin(i / lados * 2 * math.pi) * r) for i in range(lados)]
    me.from_pydata([(x, y, z) for z in (-h, h) for x, y in w], [], [(i, (i + 1) % lados, lados + (i + 1) % lados, lados + i) for i in range(lados)] + [tuple(range(lados))[::-1], tuple(range(lados, 2 * lados))])
    me.polygons.foreach_set("use_smooth", [True] * lados + [False, False])
    o = objeto(me, mat); o.location = (a + b) / 2; o.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    return o


def letras(t, c, alto, mat, giro=0.0, fondo=0.004):
    cu = bpy.data.curves.new("t", "FONT"); cu.body = INGLES.get(t, t); cu.font = FUENTE; cu.size = alto; cu.align_x, cu.align_y = "CENTER", "CENTER"; cu.extrude = fondo
    o = bpy.data.objects.new("t", cu); bpy.context.scene.collection.objects.link(o)
    o.location = B(*c); o.rotation_euler = (math.pi / 2, 0, giro); cu.materials.append(mat.m); return o


def luz(tipo, c, mira, e, color, tam=0.3, **k):
    l = bpy.data.lights.new("l", tipo); l.energy = e; l.color = lin(color)[:3]
    if tipo == "AREA": l.size = tam
    else: l.shadow_soft_size = tam
    for a, v in k.items(): setattr(l, a, v)
    o = bpy.data.objects.new("l", l); bpy.context.scene.collection.objects.link(o); o.location = B(*c)
    o.rotation_euler = (B(*mira) - B(*c)).to_track_quat("-Z", "Y").to_euler(); return o


def ladrillo():
    m = Mat("#8a4a36", 0.85)
    t = m.nodo("ShaderNodeTexBrick", Color1=lin("#9a5038"), Color2=lin("#74382a"), Mortar=lin("#4d4038"), Scale=1.0, **{"Mortar Size": .012, "Mortar Smooth": .3, "Brick Width": .26, "Row Height": .085})
    t.offset = .5
    m.l.new(m.coord(rot=(math.pi / 2, 0, 0)), t.inputs["Vector"]); m.l.new(t.outputs[0], m.b.inputs["Base Color"])
    bu = m.nodo("ShaderNodeBump", Strength=.7, Distance=.012); bu.invert = True; m.l.new(t.outputs[1], bu.inputs["Height"]); m.l.new(bu.outputs[0], m.b.inputs["Normal"])
    return m.sucio(.45, 1.1)


def ajustar(s, n, exp=1.35):
    s.render.engine = "CYCLES"; s.cycles.samples = n; s.cycles.use_denoising = True; s.cycles.max_bounces = 6; s.cycles.sample_clamp_indirect = 4
    s.view_settings.view_transform = "AgX"; s.view_settings.look = "AgX - Medium High Contrast"; s.view_settings.exposure = exp
    s.render.image_settings.file_format = "PNG"


def panorama(s, ruta, ancho, lon, lat, desde, giro=0.0):
    c = bpy.data.cameras.new("c"); c.type = "PANO"; c.panorama_type = "EQUIRECTANGULAR"; c.clip_end = 1e5
    c.longitude_min, c.longitude_max = [math.radians(v) for v in lon]; c.latitude_min, c.latitude_max = [math.radians(v) for v in lat]
    o = bpy.data.objects.new("c", c); s.collection.objects.link(o); o.location = B(*desde); o.rotation_euler = (math.pi / 2, 0, giro); s.camera = o
    s.render.resolution_x = ancho; s.render.resolution_y = round(ancho * (lat[1] - lat[0]) / (lon[1] - lon[0]))
    s.render.filepath = ruta; bpy.ops.render.render(write_still=True)


def brillo(im):
    """The halo of the lamps in the dusty air."""
    x = np.asarray(im.convert("RGB"), np.float32) / 255
    a = np.maximum(x - 0.80, 0) * 3
    w = im.width / 2048
    h = sum(ndimage.gaussian_filter(a, (r * w, r * w, 0)) * k for r, k in ((6, .5), (24, .6), (80, .9)))
    return Image.fromarray((np.clip(1 - (1 - x) * (1 - np.clip(h * [1, .86, .66], 0, 1)), 0, 1) * 255 + .5).astype(np.uint8))
