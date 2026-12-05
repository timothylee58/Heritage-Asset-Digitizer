import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import type { SHADAssetPayload } from "@/lib/types";

function parseImagePayload(imageBase64: string): {
  mimeType: string;
  base64Data: string;
} {
  const match = imageBase64.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/);
  if (match) {
    return { mimeType: match[1], base64Data: match[2].replace(/\s/g, "") };
  }
  return { mimeType: "image/jpeg", base64Data: imageBase64.replace(/\s/g, "") };
}

export async function POST(req: NextRequest) {
  try {
    const { imageBase64, payload } = (await req.json()) as {
      imageBase64?: string;
      payload?: SHADAssetPayload;
    };

    const apiKey =
      req.headers.get("x-gemini-api-key")?.trim() ||
      process.env.GEMINI_API_KEY?.trim();

    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "Missing Gemini API key for gemini-nano-banana-2.1 digital kiln restoration.",
        },
        { status: 401 },
      );
    }

    if (!imageBase64 || !payload) {
      return NextResponse.json(
        { error: "Both specimen image and SHAD payload are required." },
        { status: 400 },
      );
    }

    const { mimeType, base64Data } = parseImagePayload(imageBase64);
    const ai = new GoogleGenAI({ apiKey });

    const damageSummary =
      payload.damage_regions.length > 0
        ? payload.damage_regions
            .map((d) => `${d.label} (${d.restoration_strategy})`)
            .join("; ")
        : "Remove surface weathering, mortar haze, and UV desaturation.";

    const restorationPrompt = [
      `Perform an orthographic 1:1 archival digital kiln/textile restoration of this Straits heritage specimen (${payload.motif_metadata.specimen_title}, ${payload.motif_metadata.identified_style}).`,
      `Symmetry & Geometry: Preserve exact ${payload.geometry_descriptor.symmetry_group} symmetry and ${payload.generative_framework.motifs}`,
      `Damage Repair: ${damageSummary}`,
      `Target Restored Pigments: ${payload.color_system.swatches
        .map((s) => `${s.name} ${s.restored_hex}`)
        .join(", ")}.`,
      `Surface Medium: ${payload.generative_framework.technique} Flat orthographic top-down museum studio lighting, edge-to-edge seamless square tileable composition, no perspective skew, no camera frame.`,
    ].join("\n");

    const interaction = await ai.interactions.create({
      model: "gemini-nano-banana-2.1",
      input: [
        { type: "text", text: restorationPrompt },
        { type: "image", data: base64Data, mime_type: mimeType },
      ],
      response_format: {
        type: "image",
        mime_type: "image/png",
        aspect_ratio: "1:1",
        image_size: "1K",
      },
    });

    const outputImage = interaction.output_image;
    if (!outputImage?.data) {
      throw new Error("gemini-nano-banana-2.1 did not return an output_image.");
    }

    const outMime = outputImage.mime_type || "image/png";
    return NextResponse.json({
      restoredDataUrl: `data:${outMime};base64,${outputImage.data}`,
      interactionId: interaction.id,
      modelUsed: "gemini-nano-banana-2.1",
    });
  } catch (error) {
    console.error("SHAD Kiln Restoration Error:", error);
    const message =
      error instanceof Error ? error.message : "Failed to synthesize restored tile.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
