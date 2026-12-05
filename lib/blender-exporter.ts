import { hexToRgb } from "@/lib/color";
import type { SHADAssetPayload } from "@/lib/types";

function srgbChannelToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function hexToBlenderLinearRgba(hex: string): string {
  const { r, g, b } = hexToRgb(hex);
  const lr = srgbChannelToLinear(r).toFixed(4);
  const lg = srgbChannelToLinear(g).toFixed(4);
  const lb = srgbChannelToLinear(b).toFixed(4);
  return `(${lr}, ${lg}, ${lb}, 1.0)`;
}

/**
 * Generates an executable Blender 4.x Python (bpy) script that constructs:
 * 1. A real-world scale 200mm x 200mm beveled shophouse tile (or Batik cloth plane)
 * 2. A Principled BSDF v2 procedural glaze/textile shader node graph seeded with
 *    the specimen's exact restored linear-RGB pigments, coat weight, roughness, and cuerda seca bump.
 * 3. Optional UV albedo/bump map binding when an exported PNG texture sits next to the script.
 */
export function buildBlenderBpyScript(payload: SHADAssetPayload): string {
  const swatches = payload.color_system.swatches;
  const isCloth =
    payload.geometry_descriptor.relief_profile === "wax_resist_cloth_weave";
  const roughness = payload.geometry_descriptor.glaze_roughness.toFixed(3);
  const coatWeight = isCloth ? "0.030" : "0.880";
  const reliefMeters = (
    payload.geometry_descriptor.relief_depth_mm / 1000
  ).toFixed(5);
  const safeName = payload.accession_code.replace(/[^a-zA-Z0-9_-]/g, "_");

  const rampStops = swatches
    .map((sw, idx) => {
      const pos =
        swatches.length > 1 ? (idx / (swatches.length - 1)).toFixed(3) : "0.000";
      return `    # ${sw.name} (${sw.restored_hex} · ${sw.role})\n    (${pos}, ${hexToBlenderLinearRgba(sw.restored_hex)}),`;
    })
    .join("\n");

  return `# SHAD — Straits Heritage Asset Digitizer · Blender 4.x Python Generator
# Specimen : ${payload.motif_metadata.specimen_title} (${payload.accession_code})
# Style    : ${payload.motif_metadata.identified_style}
# Symmetry : ${payload.geometry_descriptor.symmetry_group} | Relief: ${payload.geometry_descriptor.relief_depth_mm}mm | Roughness: ${roughness}
#
# Usage in Blender 4.0+:
#   1. Scripting workspace -> Open / Paste -> Run Script (Alt+P)
#   2. Or headless CLI: blender --python ${safeName.toLowerCase()}_blender.py

import os
import math
import bpy

ASSET_NAME = "${safeName}"
IS_CLOTH = ${isCloth ? "True" : "False"}
ROUGHNESS = ${roughness}
COAT_WEIGHT = ${coatWeight}
RELIEF_STRENGTH_M = ${reliefMeters}

SWATCH_LINEAR_STOPS = [
${rampStops}
]


def build_straits_heritage_material(name: str, texture_path: str | None = None) -> bpy.types.Material:
    mat = bpy.data.materials.new(name=f"MAT_{name}")
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()

    out_node = nodes.new(type="ShaderNodeOutputMaterial")
    out_node.location = (620, 0)

    bsdf = nodes.new(type="ShaderNodeBsdfPrincipled")
    bsdf.location = (280, 0)
    bsdf.inputs["Roughness"].default_value = ROUGHNESS
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = COAT_WEIGHT
        bsdf.inputs["Coat Roughness"].default_value = max(0.03, ROUGHNESS * 0.55)
    elif "Clearcoat" in bsdf.inputs:
        bsdf.inputs["Clearcoat"].default_value = COAT_WEIGHT

    tex_coord = nodes.new(type="ShaderNodeTexCoord")
    tex_coord.location = (-880, 0)

    mapping = nodes.new(type="ShaderNodeMapping")
    mapping.location = (-680, 0)
    mapping.inputs["Scale"].default_value = (3.0, 3.0, 1.0)
    links.new(tex_coord.outputs["UV"], mapping.inputs["Vector"])

    bump = nodes.new(type="ShaderNodeBump")
    bump.location = (40, -220)
    bump.inputs["Strength"].default_value = 0.35 if IS_CLOTH else 0.72
    bump.inputs["Distance"].default_value = max(0.0002, RELIEF_STRENGTH_M)

    if texture_path and os.path.exists(texture_path):
        img_node = nodes.new(type="ShaderNodeTexImage")
        img_node.location = (-360, 120)
        img_node.image = bpy.data.images.load(texture_path)
        links.new(mapping.inputs[0].links[0].from_socket, img_node.inputs["Vector"])
        links.new(img_node.outputs["Color"], bsdf.inputs["Base Color"])
        links.new(img_node.outputs["Color"], bump.inputs["Height"])
    else:
        # Procedural Straits symmetry + cuerda seca / batik dye ramp fallback
        voronoi = nodes.new(type="ShaderNodeTexVoronoi")
        voronoi.location = (-440, 140)
        voronoi.feature = "DISTANCE_TO_EDGE"
        voronoi.inputs["Scale"].default_value = ${payload.geometry_descriptor.petal_count || 8}.0
        voronoi.inputs["Randomness"].default_value = 0.0
        links.new(mapping.outputs["Vector"], voronoi.inputs["Vector"])

        ramp = nodes.new(type="ShaderNodeValToRGB")
        ramp.location = (-180, 140)
        elements = ramp.color_ramp.elements
        while len(elements) > 1:
            elements.remove(elements[-1])
        for idx, (pos, rgba) in enumerate(SWATCH_LINEAR_STOPS):
            el = elements[0] if idx == 0 else elements.new(pos)
            el.position = pos
            el.color = rgba

        links.new(voronoi.outputs["Distance"], ramp.inputs["Fac"])
        links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
        links.new(voronoi.outputs["Distance"], bump.inputs["Height"])

    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    links.new(bsdf.outputs["BSDF"], out_node.inputs["Surface"])
    return mat


def create_heritage_specimen_mesh():
    # Physical 200mm x 200mm shophouse dado tile (or 400mm Batik swatch)
    if IS_CLOTH:
        bpy.ops.mesh.primitive_grid_add(x_subdivisions=64, y_subdivisions=64, size=0.4, location=(0, 0, 0))
    else:
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.007))
        obj_init = bpy.context.active_object
        obj_init.scale = (0.20, 0.20, 0.014)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        bevel = obj_init.modifiers.new(name="CuerdaBevel", type="BEVEL")
        bevel.width = 0.0018
        bevel.segments = 3

    obj = bpy.context.active_object
    obj.name = f"SHAD_{ASSET_NAME}"
    bpy.ops.object.shade_smooth()

    script_dir = os.path.dirname(bpy.data.filepath) if bpy.data.filepath else os.getcwd()
    candidate_tex = os.path.join(script_dir, f"{ASSET_NAME.lower()}_albedo.png")
    mat = build_straits_heritage_material(ASSET_NAME, candidate_tex if os.path.exists(candidate_tex) else None)

    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)

    return obj


if __name__ == "__main__":
    specimen = create_heritage_specimen_mesh()
    print(f"[SHAD] Created Blender heritage asset: {specimen.name}")
`;
}
