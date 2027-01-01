"""Quick look at a mesh with painted corners. python ver.py file.npz out.png [x y z  tx ty tz  lens]"""
import sys
import bpy, numpy as np
from mathutils import Vector

def escena(w, h, n=24):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"; s.cycles.samples = n; s.cycles.use_denoising = True
    s.render.resolution_x, s.render.resolution_y = w, h
    s.view_settings.view_transform = "AgX"; s.view_settings.look="AgX - Medium High Contrast"
    wd = bpy.data.worlds.new("w"); s.world = wd; wd.use_nodes = True
    wd.node_tree.nodes["Background"].inputs[0].default_value = (0.35, 0.45, 0.6, 1); wd.node_tree.nodes["Background"].inputs[1].default_value = .5
    for loc, e, sz, c in [((1.5, -3, 4), 190, 1.2, (1, .93, .82)), ((-3, -2, 1.5), 50, 2, (.8, .88, 1)), ((1, 3, 3), 160, 1, (.75, .85, 1))]:
        l = bpy.data.lights.new("l", "AREA"); l.energy = e; l.size = sz; l.color = c
        o = bpy.data.objects.new("l", l); s.collection.objects.link(o); o.location = loc
        o.rotation_euler = (Vector((0, 0, 1.2)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return s
def malla(v, t, c, rough=.55):
    """Game axes (y up, +z to the viewer) to Blender's."""
    m = bpy.data.meshes.new("m"); m.from_pydata(np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1).tolist(), [], t.tolist())
    a = m.color_attributes.new("c", "FLOAT_COLOR", "POINT"); a.data.foreach_set("color", np.c_[c ** 2.2, np.ones(len(c))].astype(np.float32).ravel())
    m.polygons.foreach_set("use_smooth", np.ones(len(t), bool))
    mt = bpy.data.materials.new("m"); mt.use_nodes = True; b = mt.node_tree.nodes["Principled BSDF"]; b.inputs["Roughness"].default_value = rough
    n = mt.node_tree.nodes.new("ShaderNodeVertexColor"); n.layer_name = "c"; mt.node_tree.links.new(n.outputs[0], b.inputs[0])
    m.materials.append(mt); o = bpy.data.objects.new("m", m); bpy.context.scene.collection.objects.link(o); return o
def camara(pos, mira, lens=50):
    f = lambda p: Vector((p[0], -p[2], p[1]))
    c = bpy.data.cameras.new("c"); c.lens = lens; o = bpy.data.objects.new("c", c); bpy.context.scene.collection.objects.link(o)
    o.location = f(pos); o.rotation_euler = (f(mira) - f(pos)).to_track_quat("-Z", "Y").to_euler(); bpy.context.scene.camera = o
