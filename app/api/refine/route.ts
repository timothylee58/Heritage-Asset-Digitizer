import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import {
  SHAD_RESPONSE_JSON_SCHEMA,
  SHAD_SYSTEM_INSTRUCTION,
} from "@/lib/archivist-prompt";
import {
  buildTailwindV3Config,
  buildTailwindV4ThemeCss,
  buildW3CDesignTokensJson,
  enrichHeritageSwatch,
  synthesizeFrameworkPrompts,
} from "@/lib/color";
import type { SHADAssetPayload } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    const {
      instruction,
      previousInteractionId,
      currentPayload,
      model = "gemini-4-hydrogen",
    } = (await req.json()) as {
      instruction?: string;
      previousInteractionId?: string;
      currentPayload?: SHADAssetPayload;
      model?: string;
    };

    const apiKey =
      req.headers.get("x-gemini-api-key")?.trim() ||
      process.env.GEMINI_API_KEY?.trim();

    if (!apiKey) {
      return NextResponse.json(
        { error: "Missing Gemini API key for stateful multi-turn refinement." },
        { status: 401 },
      );
    }

    if (!instruction?.trim() || !currentPayload) {
      return NextResponse.json(
        { error: "Refinement instruction and current payload are required." },
        { status: 400 },
      );
    }

    const selectedModel =
      model === "gemini-4-carbon" ? "gemini-4-carbon" : "gemini-4-hydrogen";
    const ai = new GoogleGenAI({ apiKey });

    const contextualInput = previousInteractionId
      ? `Apply this design-system adaptation while preserving cultural constraints and specimen identity: "${instruction.trim()}". Return the updated SHAD JSON payload.`
      : `Current digitized Straits specimen JSON:\n${JSON.stringify({
          accession_code: currentPayload.accession_code,
          motif_metadata: currentPayload.motif_metadata,
          color_system: {
            pigment_chemistry_note: currentPayload.color_system.pigment_chemistry_note,
            swatches: currentPayload.color_system.swatches.map((s) => ({
              name: s.name,
              role: s.role,
              weathered_hex: s.weathered_hex,
              restored_hex: s.restored_hex,
              coverage_pct: s.coverage_pct,
              ai_usage_note: s.ai_usage_note,
              sample_x: s.sample_point.x,
              sample_y: s.sample_point.y,
            })),
          },
          generative_framework: currentPayload.generative_framework,
          geometry_descriptor: currentPayload.geometry_descriptor,
          damage_regions: currentPayload.damage_regions.map((d) => ({
            label: d.label,
            severity: d.severity,
            ymin: d.box_2d[0],
            xmin: d.box_2d[1],
            ymax: d.box_2d[2],
            xmax: d.box_2d[3],
            restoration_strategy: d.restoration_strategy,
          })),
        })}\n\nApply this design-system adaptation while preserving cultural constraints: "${instruction.trim()}".`;

    const interaction = await ai.interactions.create({
      model: selectedModel,
      previous_interaction_id: previousInteractionId || undefined,
      system_instruction: SHAD_SYSTEM_INSTRUCTION,
      generation_config: {
        thinking_level: "medium",
      },
      input: contextualInput,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: SHAD_RESPONSE_JSON_SCHEMA,
      },
    });

    if (!interaction.output_text) {
      throw new Error("Empty output_text during stateful refinement.");
    }

    const raw = JSON.parse(interaction.output_text);
    const swatches = (raw.color_system?.swatches ?? []).map(
      (
        s: {
          name: string;
          role: SHADAssetPayload["color_system"]["swatches"][number]["role"];
          weathered_hex: string;
          restored_hex: string;
          coverage_pct: number;
          ai_usage_note?: string;
          sample_x?: number;
          sample_y?: number;
        },
        idx: number,
      ) =>
        enrichHeritageSwatch(
          {
            name: s.name,
            role: s.role,
            weathered_hex: s.weathered_hex,
            restored_hex: s.restored_hex,
            coverage_pct: s.coverage_pct,
            ai_usage_note: s.ai_usage_note,
            sample_point:
              typeof s.sample_x === "number" && typeof s.sample_y === "number"
                ? { x: s.sample_x, y: s.sample_y }
                : undefined,
          },
          idx,
        ),
    );

    const color_system: SHADAssetPayload["color_system"] = {
      hex_palette: swatches.map((s: { restored_hex: string }) => s.restored_hex),
      tailwind_config: buildTailwindV3Config(swatches),
      tailwind_v4_theme_css: buildTailwindV4ThemeCss(
        raw.motif_metadata.specimen_title,
        swatches,
      ),
      w3c_design_tokens_json: buildW3CDesignTokensJson(
        raw.motif_metadata.specimen_title,
        swatches,
      ),
      pigment_chemistry_note:
        raw.color_system?.pigment_chemistry_note ??
        currentPayload.color_system.pigment_chemistry_note,
      swatches,
    };

    const prompts = synthesizeFrameworkPrompts({
      motif_metadata: raw.motif_metadata,
      color_system,
      generative_framework: {
        ...raw.generative_framework,
        ui_engine_prompt: "",
        three_d_material_prompt: "",
      },
      geometry_descriptor: raw.geometry_descriptor,
    });

    const updatedPayload: SHADAssetPayload = {
      ...currentPayload,
      interaction_id: interaction.id,
      motif_metadata: raw.motif_metadata,
      color_system,
      generative_framework: {
        ...raw.generative_framework,
        ...prompts,
      },
      geometry_descriptor: raw.geometry_descriptor,
      refinement_history: [
        ...(currentPayload.refinement_history ?? []),
        {
          instruction: instruction.trim(),
          summary: `Adapted palette & constraints via ${selectedModel} (${
            previousInteractionId ? "stateful previous_interaction_id" : "seeded turn 1"
          })`,
          timestamp: new Date().toLocaleTimeString("en-US", {
            hour: "2-digit",
            minute: "2-digit",
          }),
        },
      ],
    };

    return NextResponse.json(updatedPayload);
  } catch (error) {
    console.error("SHAD Stateful Refinement Error:", error);
    const message =
      error instanceof Error ? error.message : "Failed to refine heritage tokens.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
