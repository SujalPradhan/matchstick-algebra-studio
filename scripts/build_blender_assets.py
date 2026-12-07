"""Generate tactile 3D GLB assets for Matchstick Algebra Studio using Blender 5.x."""

import math
import os
import bpy
import bmesh
from mathutils import Vector

OUT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "public", "models"))
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def set_bsdf(bsdf, **kwargs):
    for key, val in kwargs.items():
        if key in bsdf.inputs:
            bsdf.inputs[key].default_value = val


def make_material(name, base_color, roughness=0.5, metallic=0.0, coat=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    bsdf = next((n for n in nodes if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf:
        set_bsdf(
            bsdf,
            **{
                "Base Color": (*base_color, 1.0),
                "Roughness": roughness,
                "Metallic": metallic,
                "Coat Weight": coat,
            },
        )
    return mat


def make_wood_material(name="BirchWood"):
    """Procedural warm pine/birch wood grain material with packed image texture for glTF."""
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links

    bsdf = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    set_bsdf(bsdf, Roughness=0.58, Metallic=0.0)
    bsdf.inputs["Base Color"].default_value = (0.88, 0.72, 0.49, 1.0)

    # Generate a crisp seamless birch wood grain image packed into the GLB
    img_name = f"{name}_GrainTex"
    w, h = 128, 64
    img = bpy.data.images.new(img_name, width=w, height=h)
    pixels = [0.0] * (w * h * 4)
    for y in range(h):
        for x in range(w):
            # Longitudinal wood streaks along X
            streak = 0.5 + 0.5 * math.sin(y * 0.45 + 1.4 * math.sin(x * 0.12 + y * 0.2))
            fine = 0.5 + 0.5 * math.sin(y * 1.7 + x * 0.08)
            t = 0.65 * streak + 0.35 * fine
            r = 0.79 + 0.15 * t
            g = 0.60 + 0.17 * t
            b = 0.37 + 0.16 * t
            idx = (y * w + x) * 4
            pixels[idx] = r
            pixels[idx + 1] = g
            pixels[idx + 2] = b
            pixels[idx + 3] = 1.0
    img.pixels.foreach_set(pixels)
    img.pack()

    tex_node = nodes.new("ShaderNodeTexImage")
    tex_node.image = img
    links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


def create_beveled_box(name, size_x, size_y, size_z, center=(0, 0, 0), bevel_width=0.008, segments=2):
    mesh = bpy.data.meshes.new(name + "_mesh")
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(size_x, size_y, size_z), verts=bm.verts)
    bmesh.ops.bevel(
        bm,
        geom=bm.edges[:],
        offset=bevel_width,
        segments=segments,
        affect="EDGES",
        clamp_overlap=True,
    )
    bm.to_mesh(mesh)
    bm.free()

    # Fast tri-planar-style UV assignment so packed textures render cleanly
    uv_layer = mesh.uv_layers.new(name="UVMap")
    for poly in mesh.polygons:
        n = poly.normal
        for loop_idx in poly.loop_indices:
            v = mesh.vertices[mesh.loops[loop_idx].vertex_index].co
            if abs(n.x) > 0.7:
                uv_layer.data[loop_idx].uv = (v.y * 2.0 + 0.5, v.z * 2.0 + 0.5)
            elif abs(n.y) > 0.7:
                uv_layer.data[loop_idx].uv = (v.x * 1.2 + 0.5, v.z * 4.0 + 0.5)
            else:
                uv_layer.data[loop_idx].uv = (v.x * 1.2 + 0.5, v.y * 4.0 + 0.5)

    obj.location = Vector(center)
    for poly in mesh.polygons:
        poly.use_smooth = True
    return obj


def export_glb(filepath):
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        use_selection=False,
        export_materials="EXPORT",
        export_apply=True,
    )
    print(f"Exported: {filepath}")


def build_matchstick():
    """Unit-length matchstick oriented along +X from x=-0.46 to x=+0.46."""
    clear_scene()
    wood_mat = make_wood_material("MatchWood")
    char_mat = make_material("CharNeck", (0.28, 0.16, 0.09), roughness=0.78)
    head_mat = make_material("MatchHead", (0.82, 0.14, 0.11), roughness=0.28, coat=0.45)

    # Wooden square shaft with soft bevel
    shaft = create_beveled_box(
        "WoodShaft",
        size_x=0.78,
        size_y=0.056,
        size_z=0.056,
        center=(-0.07, 0.0, 0.028),
        bevel_width=0.008,
        segments=2,
    )
    shaft.data.materials.append(wood_mat)

    # Toasted neck collar just behind match head
    neck = create_beveled_box(
        "CharNeck",
        size_x=0.045,
        size_y=0.058,
        size_z=0.058,
        center=(0.315, 0.0, 0.028),
        bevel_width=0.008,
        segments=2,
    )
    neck.data.materials.append(char_mat)

    # Bulbous crimson sulfur match head
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=1.0, location=(0.395, 0.0, 0.028))
    head = bpy.context.active_object
    head.name = "MatchHead"
    head.scale = (0.085, 0.048, 0.048)
    bpy.ops.object.shade_smooth()
    head.data.materials.append(head_mat)

    export_glb(os.path.join(OUT_DIR, "matchstick.glb"))


def build_matchbox():
    """Interactive sliding matchbox with sleeve + inner tray + mini sticks."""
    clear_scene()
    sleeve_navy = make_material("SleeveNavy", (0.11, 0.21, 0.36), roughness=0.58)
    kraft_mat = make_material("KraftCard", (0.78, 0.62, 0.41), roughness=0.72)
    striker_mat = make_material("StrikerBrown", (0.36, 0.13, 0.10), roughness=0.92)
    gold_trim = make_material("GoldTrim", (0.88, 0.67, 0.24), roughness=0.35, metallic=0.55)
    tray_mat = make_material("TrayCream", (0.93, 0.87, 0.74), roughness=0.68)
    wood_mat = make_wood_material("MiniWood")
    head_mat = make_material("MiniHead", (0.82, 0.14, 0.11), roughness=0.3, coat=0.4)

    # Outer sleeve built as hollow open-ended box (top, bottom, front, back)
    sleeve_parent = bpy.data.objects.new("MatchboxSleeve", None)
    bpy.context.collection.objects.link(sleeve_parent)

    parts = [
        ("SleeveTop", 1.5, 0.95, 0.035, (0, 0, 0.42), sleeve_navy),
        ("SleeveBottom", 1.5, 0.95, 0.035, (0, 0, 0.02), kraft_mat),
        ("SleeveFront", 1.5, 0.035, 0.43, (0, -0.458, 0.22), kraft_mat),
        ("SleeveBack", 1.5, 0.035, 0.43, (0, 0.458, 0.22), kraft_mat),
        ("StrikerStrip", 1.42, 0.015, 0.30, (0, -0.478, 0.22), striker_mat),
        ("LabelBadge", 1.12, 0.66, 0.014, (0, 0, 0.44), gold_trim),
    ]
    for pname, sx, sy, sz, loc, mat in parts:
        p = create_beveled_box(pname, sx, sy, sz, center=loc, bevel_width=0.006, segments=2)
        p.data.materials.append(mat)
        p.parent = sleeve_parent

    # Sliding inner tray
    tray_parent = bpy.data.objects.new("MatchboxTray", None)
    bpy.context.collection.objects.link(tray_parent)

    tray_parts = [
        ("TrayFloor", 1.44, 0.86, 0.03, (0, 0, 0.055), tray_mat),
        ("TrayLeft", 0.035, 0.86, 0.31, (-0.70, 0, 0.195), tray_mat),
        ("TrayRight", 0.035, 0.86, 0.31, (0.70, 0, 0.195), tray_mat),
        ("TrayFront", 1.44, 0.03, 0.31, (0, -0.415, 0.195), tray_mat),
        ("TrayBack", 1.44, 0.03, 0.31, (0, 0.415, 0.195), tray_mat),
    ]
    for pname, sx, sy, sz, loc, mat in tray_parts:
        p = create_beveled_box(pname, sx, sy, sz, center=loc, bevel_width=0.005, segments=2)
        p.data.materials.append(mat)
        p.parent = tray_parent

    # Bundle of 8 neat miniature matchsticks inside the tray
    for i in range(8):
        row = i // 4
        col = i % 4
        y_pos = -0.24 + col * 0.16
        z_pos = 0.11 + row * 0.075
        m_shaft = create_beveled_box(
            f"MiniShaft_{i}",
            size_x=1.08,
            size_y=0.06,
            size_z=0.06,
            center=(-0.08, y_pos, z_pos),
            bevel_width=0.008,
            segments=1,
        )
        m_shaft.data.materials.append(wood_mat)
        m_shaft.parent = tray_parent

        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=1.0, location=(0.50, y_pos, z_pos))
        m_head = bpy.context.active_object
        m_head.name = f"MiniHead_{i}"
        m_head.scale = (0.075, 0.048, 0.048)
        bpy.ops.object.shade_smooth()
        m_head.data.materials.append(head_mat)
        m_head.parent = tray_parent

    export_glb(os.path.join(OUT_DIR, "matchbox.glb"))


def build_peg_node():
    """Tactile wooden + brass magnetic board peg node."""
    clear_scene()
    oak_mat = make_material("OakPegBase", (0.52, 0.36, 0.22), roughness=0.55)
    brass_mat = make_material("BrassCap", (0.86, 0.68, 0.30), roughness=0.26, metallic=0.88)

    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.068, depth=0.025, location=(0, 0, 0.0125))
    base = bpy.context.active_object
    base.name = "PegBase"
    bpy.ops.object.shade_smooth()
    base.data.materials.append(oak_mat)

    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.036, depth=0.042, location=(0, 0, 0.032))
    pin = bpy.context.active_object
    pin.name = "PegPin"
    bpy.ops.object.shade_smooth()
    pin.data.materials.append(brass_mat)

    export_glb(os.path.join(OUT_DIR, "peg_node.glb"))


if __name__ == "__main__":
    build_matchstick()
    build_matchbox()
    build_peg_node()
    print("All Blender GLB assets generated successfully.")
