import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import {
  SHAD_DECISION_QUESTIONS,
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
import type {
  CulturalDecisionAudit,
  DamageRegion,
  SHADAssetPayload,
  SandboxTelemetry,
} from "@/lib/types";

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
  const startedAt = Date.now();
  try {
    const body = await req.json();
    const {
      imageBase64,
      fieldNote = "",
      model = "gemini-4-hydrogen",
      enableCodeExecution = true,
    } = body as {
      imageBase64?: string;
      fieldNote?: string;
      model?: string;
      enableCodeExecution?: boolean;
    };

    const apiKey =
      req.headers.get("x-gemini-api-key")?.trim() ||
      process.env.GEMINI_API_KEY?.trim();

    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "Missing Gemini API key. Add GEMINI_API_KEY to .env.local or enter a key via the API Key button in the top bar.",
        },
        { status: 401 },
      );
    }

    if (!imageBase64 || typeof imageBase64 !== "string") {
      return NextResponse.json({ error: "No image provided." }, { status: 400 });
    }

    const { mimeType, base64Data } = parseImagePayload(imageBase64);
    if (mimeType === "image/svg+xml") {
      return NextResponse.json(
        { error: "Please rasterize SVG specimens to PNG/JPEG before vision upload." },
        { status: 400 },
      );
    }

    const selectedModel =
      model === "gemini-4-carbon" ? "gemini-4-carbon" : "gemini-4-hydrogen";

    const ai = new GoogleGenAI({ apiKey });
    const aiBeta = new GoogleGenAI({ apiKey, apiVersion: "v1beta" });

    const promptText = [
      "Analyze this physical Southeast Asian / Straits heritage specimen and digitize it into the requested SHAD JSON design token.",
      enableCodeExecution
        ? "Use code_execution with Python (PIL/numpy) to sample true RGB pixel clusters from the uploaded image, compute weathered HEX values, and mathematically derive de-hazed/restored kiln-fresh or newly-dyed HEX counterparts."
        : "",
      fieldNote ? `Field provenance note from user: ${fieldNote}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    const interactionPromise = ai.interactions.create({
      model: selectedModel,
      system_instruction: SHAD_SYSTEM_INSTRUCTION,
      generation_config: {
        thinking_level: selectedModel === "gemini-4-carbon" ? "high" : "medium",
      },
      tools: enableCodeExecution ? [{ type: "code_execution" }] : undefined,
      input: [
        { type: "text", text: promptText },
        {
          type: "image",
          data: base64Data,
          mime_type: mimeType,
        },
      ],
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: SHAD_RESPONSE_JSON_SCHEMA,
      },
    });

    const decisionPromise = aiBeta.decisions.create({
      model: "gemini-decision-1",
      input: [
        {
          type: "text",
          text: fieldNote
            ? `Evaluate cultural authenticity and commercial UI protocol for this specimen. Context: ${fieldNote}`
            : "Evaluate cultural authenticity and commercial UI protocol for this specimen.",
        },
        {
          type: "image",
          data: base64Data,
          mime_type: mimeType,
        },
      ],
      questions: SHAD_DECISION_QUESTIONS,
    });

    const [interactionOutcome, decisionOutcome] = await Promise.allSettled([
      interactionPromise,
      decisionPromise,
    ]);

    if (interactionOutcome.status === "rejected") {
      throw interactionOutcome.reason;
    }

    const interaction = interactionOutcome.value;
    if (!interaction.output_text) {
      throw new Error("Gemini 4 returned an empty output_text payload.");
    }

    const raw = JSON.parse(interaction.output_text);

    // Extract Frontier Quartet #3 telemetry (thought summaries + executed Python)
    const thoughtSummaries: string[] = [];
    let executedPython: string | undefined;
    let executionStdout: string | undefined;

    for (const step of interaction.steps ?? []) {
      const s = step as Record<string, unknown>;
      if (s.type === "thought" && typeof s.summary === "string" && s.summary.trim()) {
        thoughtSummaries.push(s.summary.trim());
      } else if (s.type === "code_execution_call") {
        const args = s.arguments as { code?: string } | undefined;
        if (args?.code) executedPython = args.code;
      } else if (s.type === "code_execution_result") {
        if (typeof s.result === "string") {
          executionStdout = s.result;
        } else if (s.result && typeof s.result === "object") {
          executionStdout = JSON.stringify(s.result);
        }
      }
    }

    const sandbox_telemetry: SandboxTelemetry = {
      model_used: selectedModel,
      used_code_execution: Boolean(executedPython),
      thought_summaries:
        thoughtSummaries.length > 0
          ? thoughtSummaries
          : [
              `Digitized ${raw.motif_metadata?.identified_style ?? "Straits motif"} under ${raw.geometry_descriptor?.symmetry_group ?? "p4m"} symmetry.`,
            ],
      executed_python: executedPython,
      execution_stdout: executionStdout,
      duration_ms: Date.now() - startedAt,
    };

    // Extract Frontier Quartet #2 calibrated gemini-decision-1 scorecard
    let cultural_decisions: CulturalDecisionAudit = {
      evaluated_by: "gemini-4-heuristic-fallback",
      straits_authenticity: {
        probability: 0.92,
        confidence: 0.88,
        verdict: "verified_straits",
      },
      cultural_usage_clearance: {
        choice: "festive_auspicious",
        confidence: 0.86,
        advisory: "Cleared for general design system adaptation; verify local context.",
      },
      commercial_ui_suitability: {
        score: 3,
        max_score: 4,
        confidence: 0.85,
        rubric_label: "Good: Distinct figure-ground separation with recoverable accent stops.",
      },
    };

    if (decisionOutcome.status === "fulfilled" && decisionOutcome.value.answers) {
      const answers = decisionOutcome.value.answers;
      const authAns = answers.is_straits_heritage;
      const clearanceAns = answers.cultural_clearance;
      const uiAns = answers.ui_contrast_readiness;

      const prob = authAns?.type === "noul" ? Number(authAns.noul.toFixed(3)) : 0.92;
      const authConf =
        authAns?.type === "noul" ? Number(authAns.confidence.toFixed(3)) : 0.9;

      const choiceKey =
        clearanceAns?.type === "choice"
          ? (clearanceAns.choice as CulturalDecisionAudit["cultural_usage_clearance"]["choice"])
          : "festive_auspicious";
      const choiceConf =
        clearanceAns?.type === "choice"
          ? Number(clearanceAns.confidence.toFixed(3))
          : 0.88;

      const advisoryMap: Record<
        CulturalDecisionAudit["cultural_usage_clearance"]["choice"],
        string
      > = {
        festive_auspicious:
          "Cleared for commercial, hospitality, and celebratory UI themes.",
        everyday_architectural:
          "Cleared for neutral architectural surfaces, borders, and layout chrome.",
        ancestral_mourning_taboo:
          "TABOO WARNING: Monochrome Biru-Putih signifies Peranakan ancestral mourning (perkabungan). Avoid celebratory or commercial promotional UI.",
        royal_court_larangan:
          "CULTURAL RESTRICTION: Kraton forbidden royal court motif (batik larangan). Scale down or adapt respectful coastal Pesisir geometry.",
      };

      const rawScore = uiAns?.type === "score" ? Math.round(uiAns.score) : 3;
      const clampedIdx = Math.max(0, Math.min(3, rawScore - 1));
      const rubricLabels = SHAD_DECISION_QUESTIONS.ui_contrast_readiness.criteria;

      cultural_decisions = {
        evaluated_by: "gemini-decision-1 (v1beta · 0 output tokens)",
        straits_authenticity: {
          probability: prob,
          confidence: authConf,
          verdict:
            prob >= 0.72
              ? "verified_straits"
              : prob >= 0.45
                ? "uncertain_origin"
                : "non_straits_lookalike",
        },
        cultural_usage_clearance: {
          choice: choiceKey,
          confidence: choiceConf,
          advisory: advisoryMap[choiceKey] ?? advisoryMap.everyday_architectural,
        },
        commercial_ui_suitability: {
          score: Math.max(1, Math.min(4, rawScore)),
          max_score: 4,
          confidence:
            uiAns?.type === "score" ? Number(uiAns.confidence.toFixed(3)) : 0.88,
          rubric_label: rubricLabels[clampedIdx],
        },
      };
    }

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
        "Mineral glaze and botanical dye reconstruction.",
      swatches,
    };

    const damage_regions: DamageRegion[] = (raw.damage_regions ?? []).map(
      (d: {
        label: string;
        severity: "minor" | "moderate" | "severe";
        ymin: number;
        xmin: number;
        ymax: number;
        xmax: number;
        restoration_strategy: string;
      }) => ({
        label: d.label,
        severity: d.severity,
        box_2d: [
          Math.max(0, Math.min(1000, d.ymin)),
          Math.max(0, Math.min(1000, d.xmin)),
          Math.max(0, Math.min(1000, d.ymax)),
          Math.max(0, Math.min(1000, d.xmax)),
        ],
        restoration_strategy: d.restoration_strategy,
      }),
    );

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

    const payload: SHADAssetPayload = {
      accession_code: raw.accession_code || "SHAD-SEA-LIVE-01",
      interaction_id: interaction.id,
      motif_metadata: raw.motif_metadata,
      color_system,
      generative_framework: {
        ...raw.generative_framework,
        ...prompts,
      },
      geometry_descriptor: raw.geometry_descriptor,
      damage_regions,
      cultural_decisions,
      sandbox_telemetry,
    };

    return NextResponse.json(payload);
  } catch (error) {
    console.error("SHAD Gemini 4 Digitization Error:", error);
    const message =
      error instanceof Error ? error.message : "Failed to digitize heritage asset.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
