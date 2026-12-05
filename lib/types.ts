export type SymmetryGroup = "p4m" | "p4g" | "p2mm" | "c2mm" | "p2";

export type ReliefProfile =
  | "cuerda_seca_ridge"
  | "beveled_encaustic_flat"
  | "wax_resist_cloth_weave";

export type MotifArchetype =
  | "floral_medallion_spandrel"
  | "phoenix_peony_lattice"
  | "parang_buketan_diagonal"
  | "kawung_quatrefoil";

export type IsenMicroPattern =
  | "cecek_dots"
  | "sawut_lines"
  | "crazing_glaze"
  | "none";

export type SwatchRole =
  | "ground"
  | "primary_motif"
  | "secondary_motif"
  | "accent_enamel"
  | "relief_outline";

export interface HeritageSwatch {
  name: string;
  role: SwatchRole;
  weathered_hex: string;
  restored_hex: string;
  restored_oklch: string;
  weathered_oklch: string;
  wcag_on_light: number;
  wcag_on_dark: number;
  coverage_pct: number;
  ai_usage_note: string;
  sample_point: {
    x: number;
    y: number;
  };
}

export interface DamageRegion {
  label: string;
  severity: "minor" | "moderate" | "severe";
  /** Normalized [ymin, xmin, ymax, xmax] in 0..1000 Gemini spatial format */
  box_2d: [number, number, number, number];
  restoration_strategy: string;
}

export interface CulturalDecisionAudit {
  evaluated_by: string;
  straits_authenticity: {
    probability: number;
    confidence: number;
    verdict: "verified_straits" | "uncertain_origin" | "non_straits_lookalike";
  };
  cultural_usage_clearance: {
    choice:
      | "festive_auspicious"
      | "everyday_architectural"
      | "ancestral_mourning_taboo"
      | "royal_court_larangan";
    confidence: number;
    advisory: string;
  };
  commercial_ui_suitability: {
    score: number;
    max_score: number;
    confidence: number;
    rubric_label: string;
  };
}

export interface SandboxTelemetry {
  model_used: string;
  used_code_execution: boolean;
  thought_summaries: string[];
  executed_python?: string;
  execution_stdout?: string;
  duration_ms?: number;
}

export interface ElementSymbolism {
  element: string;
  local_term: string;
  cultural_meaning: string;
  geometric_role:
    | "central_medallion"
    | "corner_spandrel"
    | "border_frieze"
    | "background_isen"
    | "diagonal_band";
}

export interface SHADAssetPayload {
  accession_code: string;
  interaction_id?: string;

  /** Core contract preserved & enriched from starter specification */
  motif_metadata: {
    specimen_title: string;
    identified_style: string;
    historical_era: string;
    provenance_region: string;
    kiln_or_workshop: string;
    primary_elements: string[];
    element_symbolism: ElementSymbolism[];
    preservation_score: number;
    weathering_diagnosis: string;
  };

  /** Core hex_palette + tailwind_config contract + dual weathered/restored OKLCH system */
  color_system: {
    hex_palette: string[];
    tailwind_config: string;
    tailwind_v4_theme_css: string;
    w3c_design_tokens_json: string;
    pigment_chemistry_note: string;
    swatches: HeritageSwatch[];
  };

  /** Core generative_framework contract + copy-ready UI & 3D PBR engine prompts */
  generative_framework: {
    layout: string;
    motifs: string;
    technique: string;
    palette: string;
    constraints: string;
    ui_engine_prompt: string;
    three_d_material_prompt: string;
  };

  /** Parametric geometry driver for live SVG repeat & Three.js 3D glaze slab */
  geometry_descriptor: {
    symmetry_group: SymmetryGroup;
    relief_profile: ReliefProfile;
    relief_depth_mm: number;
    glaze_roughness: number;
    archetype: MotifArchetype;
    petal_count: number;
    isen_micro_pattern: IsenMicroPattern;
  };

  /** Frontier Quartet #1: Spatial damage regions + optional restored image data URL */
  damage_regions: DamageRegion[];
  restored_texture_data_url?: string;

  /** Frontier Quartet #2: Calibrated gemini-decision-1 authenticity & taboo scorecard */
  cultural_decisions: CulturalDecisionAudit;

  /** Frontier Quartet #3: Sandbox Python colorimetry & Gemini 4 thought telemetry */
  sandbox_telemetry: SandboxTelemetry;

  /** Optional multi-turn refinement log (#4 previous_interaction_id) */
  refinement_history?: Array<{
    instruction: string;
    summary: string;
    timestamp: string;
  }>;
}

export interface HeritageSpecimenPreset {
  id: string;
  short_label: string;
  settlement: "George Town, Penang" | "Katong, Singapore" | "Heeren St., Malacca" | "Armenian St., Penang";
  year_badge: string;
  taboo_flag?: boolean;
  field_note: string;
  specimen_image_svg_data_url: string;
  restored_image_svg_data_url: string;
  payload: SHADAssetPayload;
}
