"""
Blender Cycles Python script for Rohith Residences (Hyderabad).
Builds the 30-floor tower, applies PBR concrete/metal/glass + dusk HDRI,
renders the 5-stop continuous camera climb + blueprint stop as WebP sequences
for both desktop (1920x1080) and mobile (720x1280).

Usage:
  blender --background --python blender/render_rohith_residences.py
"""
import math
import os
import bpy

TOTAL_FLOORS = 30
FLOOR_HEIGHT = 3.0
TOWER_W = 18.0
TOWER_D = 14.0
TOTAL_FRAMES = 240  # 240 WebP frames @ ~150-220 KB = ~40 MB desktop, ~15 MB mobile

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DESKTOP = os.path.join(BASE_DIR, "public", "frames", "desktop")
OUT_MOBILE = os.path.join(BASE_DIR, "public", "frames", "mobile")
HDRI_PATH = os.path.join(BASE_DIR, "blender", "assets", "dusk_sky.hdr")


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_pbr_material(name, base_color, roughness=0.5, metallic=0.0, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def setup_world():
    world = bpy.data.worlds.new("DuskWorld")
    bpy.context.scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    bg = nt.nodes.get("Background")
    if os.path.exists(HDRI_PATH):
        env = nt.nodes.new("ShaderNodeTexEnvironment")
        env.image = bpy.data.images.load(HDRI_PATH)
        nt.links.new(env.outputs["Color"], bg.inputs["Color"])
        bg.inputs["Strength"].default_value = 0.85
    else:
        bg.inputs["Color"].default_value = (0.025, 0.028, 0.038, 1.0)
        bg.inputs["Strength"].default_value = 1.0


def build_tower():
    concrete = make_pbr_material("Concrete", (0.24, 0.25, 0.28), roughness=0.82, metallic=0.05)
    metal = make_pbr_material("BrushedMetal", (0.12, 0.13, 0.15), roughness=0.32, metallic=0.88)
    glass = make_pbr_material("ArchGlass", (0.05, 0.07, 0.10), roughness=0.08, metallic=0.15)
    red_lit = make_pbr_material(
        "RedWindow", (0.95, 0.94, 0.92), roughness=0.2,
        emission=(0.843, 0.149, 0.118), emission_strength=4.5
    )

    # Ground plane
    bpy.ops.mesh.primitive_plane_add(size=300, location=(0, 0, 0))
    bpy.context.active_object.data.materials.append(
        make_pbr_material("Ground", (0.03, 0.03, 0.04), roughness=0.9)
    )

    for f in range(TOTAL_FLOORS):
        z = f * FLOOR_HEIGHT
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, z + 0.175))
        slab = bpy.context.active_object
        slab.scale = (TOWER_W, TOWER_D, 0.35)
        slab.data.materials.append(concrete)

        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, z + FLOOR_HEIGHT / 2))
        core = bpy.context.active_object
        core.scale = (TOWER_W - 1.2, TOWER_D - 1.2, FLOOR_HEIGHT - 0.35)
        core.data.materials.append(glass if f == 0 else concrete)

        for w in range(4):
            wx = -TOWER_W / 2 + 2.6 + w * 4.2
            is_lit = (f * 7 + w * 3) % 5 == 0 and f > 2
            bpy.ops.mesh.primitive_cube_add(size=1, location=(wx, TOWER_D / 2 - 0.5, z + 1.55))
            win = bpy.context.active_object
            win.scale = (2.8, 0.2, 1.85)
            win.data.materials.append(red_lit if is_lit else glass)

    # Rooftop parapet
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, TOTAL_FLOORS * FLOOR_HEIGHT + 0.55))
    parapet = bpy.context.active_object
    parapet.scale = (TOWER_W + 0.4, TOWER_D + 0.4, 1.1)
    parapet.data.materials.append(metal)


def setup_lights_and_camera():
    # Key light
    bpy.ops.object.light_add(type="SUN", location=(35, -28, 65))
    key = bpy.context.active_object
    key.data.energy = 2.4
    key.rotation_euler = (math.radians(52), 0, math.radians(38))

    # Red architectural shaft light
    bpy.ops.object.light_add(type="SPOT", location=(-14, -22, 18))
    spot = bpy.context.active_object
    spot.data.energy = 4500
    spot.data.color = (0.843, 0.149, 0.118)
    spot.data.spot_size = math.radians(35)
    spot.rotation_euler = (math.radians(65), 0, math.radians(-30))

    # Camera + target
    bpy.ops.object.empty_add(type="PLAIN_AXES", location=(0, 0, 12))
    target = bpy.context.active_object

    bpy.ops.object.camera_add(location=(20, -34, 3.5))
    cam = bpy.context.active_object
    bpy.context.scene.camera = cam
    c = cam.constraints.new(type="TRACK_TO")
    c.target = target
    c.track_axis = "TRACK_NEGATIVE_Z"
    c.up_axis = "UP_Y"

    stops = [
        (1, (20, -34, 3.5), (0, 0, 12)),
        (60, (4, -15, 5.2), (0, 0, 4.8)),
        (120, (0, -11, 2.2), (0, 0, 2.5)),
        (180, (-18, -28, 52), (0, 0, 48)),
        (240, (14, -22, 93.5), (0, 0, 88)),
    ]
    for frame, cam_loc, tgt_loc in stops:
        cam.location = cam_loc
        cam.keyframe_insert(data_path="location", frame=frame)
        target.location = tgt_loc
        target.keyframe_insert(data_path="location", frame=frame)


def configure_cycles(width, height, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 48
    scene.cycles.use_denoising = True
    scene.frame_start = 1
    scene.frame_end = TOTAL_FRAMES
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.quality = 80
    scene.render.filepath = os.path.join(out_dir, "frame_")


if __name__ == "__main__":
    clear_scene()
    setup_world()
    build_tower()
    setup_lights_and_camera()
    configure_cycles(1920, 1080, OUT_DESKTOP)
    bpy.ops.render.render(animation=True)
    configure_cycles(720, 1280, OUT_MOBILE)
    bpy.ops.render.render(animation=True)
