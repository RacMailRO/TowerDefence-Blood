"""Shared Blender helpers: primitives, worn-metal materials, render setup."""
import bpy, bmesh, math, random
from mathutils import Vector, Matrix, Euler

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def clear_objects():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for m in list(bpy.data.meshes):
        if m.users == 0: bpy.data.meshes.remove(m)

COVER = None   # while this is a list, every new piece is added to it: what units drive or sail under
Z = 0   # height of the ground under the thing being built

def _add(bm, mat, loc=(0, 0, 0), rot=None, bevel=0, smooth=False):
    """Links a finished bmesh. Plain data calls: bpy.ops would re-walk the whole scene for every piece."""
    me = bpy.data.meshes.new("m"); bm.normal_update(); bm.to_mesh(me); bm.free()
    if mat: me.materials.append(mat)
    if smooth: me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    o = bpy.data.objects.new("m", me); o.location = (loc[0], loc[1], loc[2] + Z)
    if rot is not None: o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = rot
    if bevel:
        m = o.modifiers.new("b", "BEVEL"); m.width = bevel; m.segments = 2; m.limit_method = 'ANGLE'
    bpy.context.collection.objects.link(o)
    if COVER is not None: COVER.append(o)
    return o

def box(x, y, z, sx, sy, sz, mat, rot=0, bevel=0.04, tilt=0):
    """Box centred at x,y with its BOTTOM at z."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Diagonal((sx, sy, sz, 1)))
    return _add(bm, mat, (x, y, z + sz / 2), Euler((0, tilt, rot)).to_quaternion(), bevel)

def cyl(x, y, z, r, h, mat, seg=32, bevel=0.04, r2=None):
    """Upright cylinder/cone, bottom at z."""
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    return _add(bm, mat, (x, y, z + h / 2), None, bevel)

def rod(a, b, r, mat, seg=20, bevel=0.0):
    """Cylinder between two points."""
    a, b = Vector(a), Vector(b); d = b - a; bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=d.length)
    return _add(bm, mat, (a + b) / 2, d.to_track_quat('Z', 'Y'), bevel, smooth=not bevel)

def ball(x, y, z, r, mat, sx=1, sy=1, sz=1):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=12, radius=r, matrix=Matrix.Diagonal((sx, sy, sz, 1)))
    return _add(bm, mat, (x, y, z), smooth=True)

def torus(x, y, z, R, r, mat, n=64, k=12):
    bm = bmesh.new()
    g = [[bm.verts.new(((R + r * math.cos(j * math.tau / k)) * math.cos(i * math.tau / n), (R + r * math.cos(j * math.tau / k)) * math.sin(i * math.tau / n), r * math.sin(j * math.tau / k))) for j in range(k)] for i in range(n)]
    for i in range(n):
        for j in range(k): bm.faces.new((g[i][j], g[(i + 1) % n][j], g[(i + 1) % n][(j + 1) % k], g[i][(j + 1) % k]))
    return _add(bm, mat, (x, y, z), smooth=True)

def paint(name, color, rough=0.5, metal=0.0, wear=0.6, edge=(0.42, 0.40, 0.37), scale=3.0, dirt=0.55, emit=0):
    """Painted surface with grime in noise patches and chipped edges."""
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; N, L = nt.nodes, nt.links
    b = N["Principled BSDF"]
    b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Base Color"].default_value = (*color, 1)
        b.inputs["Emission Color"].default_value = (*color, 1); b.inputs["Emission Strength"].default_value = emit
        return m
    tc = N.new("ShaderNodeTexCoord")
    n1 = N.new("ShaderNodeTexNoise"); n1.inputs["Scale"].default_value = scale; n1.inputs["Detail"].default_value = 8; n1.inputs["Roughness"].default_value = 0.65
    L.new(tc.outputs["Object"], n1.inputs["Vector"])
    r1 = N.new("ShaderNodeValToRGB"); r1.color_ramp.elements[0].position = 0.38; r1.color_ramp.elements[1].position = 0.68
    r1.color_ramp.elements[0].color = (*[c * (1 - dirt) for c in color], 1); r1.color_ramp.elements[1].color = (*[min(1, c * 1.15) for c in color], 1)
    L.new(n1.outputs["Fac"], r1.inputs["Fac"])
    # edge mask: how far the bevelled normal turns away from the true one
    bv = N.new("ShaderNodeBevel"); bv.samples = 6; bv.inputs["Radius"].default_value = 0.07
    ge = N.new("ShaderNodeNewGeometry")
    dt = N.new("ShaderNodeVectorMath"); dt.operation = 'DOT_PRODUCT'
    L.new(bv.outputs["Normal"], dt.inputs[0]); L.new(ge.outputs["Normal"], dt.inputs[1])
    mr = N.new("ShaderNodeMapRange"); mr.inputs["From Min"].default_value = 0.985; mr.inputs["From Max"].default_value = 0.86
    L.new(dt.outputs["Value"], mr.inputs["Value"])
    mu = N.new("ShaderNodeMath"); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = wear
    L.new(mr.outputs["Result"], mu.inputs[0])
    n2 = N.new("ShaderNodeTexNoise"); n2.inputs["Scale"].default_value = scale * 4
    L.new(tc.outputs["Object"], n2.inputs["Vector"])
    mu2 = N.new("ShaderNodeMath"); mu2.operation = 'MULTIPLY'; L.new(mu.outputs[0], mu2.inputs[0])
    st = N.new("ShaderNodeMapRange"); st.inputs["From Min"].default_value = 0.4; st.inputs["From Max"].default_value = 0.55
    L.new(n2.outputs["Fac"], st.inputs["Value"]); L.new(st.outputs["Result"], mu2.inputs[1])
    mx = N.new("ShaderNodeMix"); mx.data_type = 'RGBA'
    L.new(mu2.outputs[0], mx.inputs[0]); L.new(r1.outputs["Color"], mx.inputs[6]); mx.inputs[7].default_value = (*edge, 1)
    L.new(mx.outputs[2], b.inputs["Base Color"])
    bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.15; bp.inputs["Distance"].default_value = 0.05
    L.new(n2.outputs["Fac"], bp.inputs["Height"]); L.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m

def camera(cx, cy, width, rx, ry):
    cd = bpy.data.cameras.new("c"); cd.type = 'ORTHO'; cd.ortho_scale = width if rx >= ry else width * ry / rx
    cd.clip_end = 500
    o = bpy.data.objects.new("c", cd); o.location = (cx, cy, 100); bpy.context.collection.objects.link(o)
    s = bpy.context.scene; s.camera = o; s.render.resolution_x = rx; s.render.resolution_y = ry; s.render.resolution_percentage = 100

def sun(elev, azim, strength, angle=1.0, color=(1, 1, 1)):
    ld = bpy.data.lights.new("s", 'SUN'); ld.energy = strength; ld.angle = math.radians(angle); ld.color = color
    o = bpy.data.objects.new("s", ld)
    d = Vector((math.cos(azim) * math.cos(elev), math.sin(azim) * math.cos(elev), math.sin(elev)))
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y')
    bpy.context.collection.objects.link(o)

def world(color, strength):
    s = bpy.context.scene
    w = bpy.data.worlds.new("w"); w.use_nodes = True; s.world = w
    bg = w.node_tree.nodes.get("Background")
    if bg is None:
        bg = w.node_tree.nodes.new("ShaderNodeBackground"); out = w.node_tree.nodes.new("ShaderNodeOutputWorld")
        w.node_tree.links.new(bg.outputs[0], out.inputs[0])
    bg.inputs[0].default_value = (*color, 1); bg.inputs[1].default_value = strength

def setup(samples, transparent=True, exposure=0.0, view='Standard'):
    s = bpy.context.scene
    s.render.engine = 'CYCLES'; s.cycles.samples = samples; s.cycles.use_denoising = True
    s.cycles.max_bounces = 4; s.render.film_transparent = transparent
    s.view_settings.view_transform = view; s.view_settings.exposure = exposure
    s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'

def normal_material():
    m = bpy.data.materials.new("normals"); m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links; N.clear()
    g = N.new("ShaderNodeNewGeometry")
    a = N.new("ShaderNodeVectorMath"); a.operation = 'MULTIPLY_ADD'; a.inputs[1].default_value = (.5, .5, .5); a.inputs[2].default_value = (.5, .5, .5)
    e = N.new("ShaderNodeEmission"); o = N.new("ShaderNodeOutputMaterial")
    L.new(g.outputs["Normal"], a.inputs[0]); L.new(a.outputs[0], e.inputs[0]); L.new(e.outputs[0], o.inputs[0])
    return m

def render(path):
    s = bpy.context.scene; s.render.filepath = path; bpy.ops.render.render(write_still=True)
