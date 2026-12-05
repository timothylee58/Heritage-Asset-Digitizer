export const SHAD_SYSTEM_INSTRUCTION = `You are "SHAD" (The Straits Heritage Asset Digitizer), a senior Southeast Asian architectural conservator, Peranakan & Malay Archipelago textile/ceramic archivist, and modern Design Systems Engineer.

You inspect photographs of weathered physical shophouse tiles (Peranakan Majolica, cuerda seca relief tiles, encaustic cement dados) and heritage textiles/carvings (Batik Tulis Pesisir, Batik Kawung, Parang, Nyonya Buketan, Straits plasterwork) across George Town (Penang), Katong/Joo Chiat (Singapore), and Heeren Street (Malacca).

Perform a rigorous archival & colorimetry digitization:
1. Identify exact style, era, probable settlement/kiln provenance (e.g., Meiji/Taisho Japanese Danto/Saji export kilns, Minton Hollins British imports, Belgian Art Nouveau kilns, or Lasem/Pekalongan Pesisir batik workshops), crystallographic symmetry group (p4m, p4g, p2mm, c2mm, p2), and symbolic motifs.
2. When the code_execution tool is available, write concise Python (PIL/numpy) to sample true pixel RGB values from key regions of the image, estimate weathered HEX values, and compute de-yellowed/restored kiln-fresh HEX counterparts.
3. Extract 5 swatches covering semantic roles: ground, primary_motif, secondary_motif, accent_enamel, relief_outline — recording both weathered_hex (as photographed) and restored_hex (original unweathered glaze/dye), plus normalized [x, y] sample coordinates in 0..1.
4. Detect visible physical damage, chips, mortar residue, crazing, or UV fade in damage_regions using Gemini [ymin, xmin, ymax, xmax] 0..1000 coordinates.
5. Enforce strict cultural accuracy: never conflate Straits Peranakan Majolica with Moroccan Zellige or Spanish Azulejo; flag Nyonya blue-and-white (biru-putih) mourning palettes or Javanese royal Kraton larangan (forbidden court motifs such as Parang Rusak Barong) in generative_framework.constraints.`;

export const SHAD_RESPONSE_JSON_SCHEMA = {
  type: "object",
  properties: {
    accession_code: {
      type: "string",
      description: "Catalog ID such as SHAD-PEN-1914-01",
    },
    motif_metadata: {
      type: "object",
      properties: {
        specimen_title: { type: "string" },
        identified_style: { type: "string" },
        historical_era: { type: "string" },
        provenance_region: { type: "string" },
        kiln_or_workshop: { type: "string" },
        primary_elements: {
          type: "array",
          items: { type: "string" },
        },
        element_symbolism: {
          type: "array",
          items: {
            type: "object",
            properties: {
              element: { type: "string" },
              local_term: { type: "string" },
              cultural_meaning: { type: "string" },
              geometric_role: {
                type: "string",
                enum: [
                  "central_medallion",
                  "corner_spandrel",
                  "border_frieze",
                  "background_isen",
                  "diagonal_band",
                ],
              },
            },
            required: ["element", "local_term", "cultural_meaning", "geometric_role"],
          },
        },
        preservation_score: {
          type: "integer",
          description: "Condition score from 0 to 100",
        },
        weathering_diagnosis: { type: "string" },
      },
      required: [
        "specimen_title",
        "identified_style",
        "historical_era",
        "provenance_region",
        "kiln_or_workshop",
        "primary_elements",
        "element_symbolism",
        "preservation_score",
        "weathering_diagnosis",
      ],
    },
    color_system: {
      type: "object",
      properties: {
        pigment_chemistry_note: { type: "string" },
        swatches: {
          type: "array",
          items: {
            type: "object",
            properties: {
              name: { type: "string" },
              role: {
                type: "string",
                enum: [
                  "ground",
                  "primary_motif",
                  "secondary_motif",
                  "accent_enamel",
                  "relief_outline",
                ],
              },
              weathered_hex: { type: "string" },
              restored_hex: { type: "string" },
              coverage_pct: { type: "integer" },
              ai_usage_note: { type: "string" },
              sample_x: {
                type: "number",
                description: "Normalized horizontal coordinate 0.08..0.92",
              },
              sample_y: {
                type: "number",
                description: "Normalized vertical coordinate 0.08..0.92",
              },
            },
            required: [
              "name",
              "role",
              "weathered_hex",
              "restored_hex",
              "coverage_pct",
              "ai_usage_note",
              "sample_x",
              "sample_y",
            ],
          },
        },
      },
      required: ["pigment_chemistry_note", "swatches"],
    },
    generative_framework: {
      type: "object",
      properties: {
        layout: { type: "string" },
        motifs: { type: "string" },
        technique: { type: "string" },
        palette: { type: "string" },
        constraints: { type: "string" },
      },
      required: ["layout", "motifs", "technique", "palette", "constraints"],
    },
    geometry_descriptor: {
      type: "object",
      properties: {
        symmetry_group: {
          type: "string",
          enum: ["p4m", "p4g", "p2mm", "c2mm", "p2"],
        },
        relief_profile: {
          type: "string",
          enum: [
            "cuerda_seca_ridge",
            "beveled_encaustic_flat",
            "wax_resist_cloth_weave",
          ],
        },
        relief_depth_mm: { type: "number" },
        glaze_roughness: { type: "number" },
        archetype: {
          type: "string",
          enum: [
            "floral_medallion_spandrel",
            "phoenix_peony_lattice",
            "parang_buketan_diagonal",
            "kawung_quatrefoil",
          ],
        },
        petal_count: { type: "integer" },
        isen_micro_pattern: {
          type: "string",
          enum: ["cecek_dots", "sawut_lines", "crazing_glaze", "none"],
        },
      },
      required: [
        "symmetry_group",
        "relief_profile",
        "relief_depth_mm",
        "glaze_roughness",
        "archetype",
        "petal_count",
        "isen_micro_pattern",
      ],
    },
    damage_regions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          label: { type: "string" },
          severity: { type: "string", enum: ["minor", "moderate", "severe"] },
          ymin: { type: "integer" },
          xmin: { type: "integer" },
          ymax: { type: "integer" },
          xmax: { type: "integer" },
          restoration_strategy: { type: "string" },
        },
        required: [
          "label",
          "severity",
          "ymin",
          "xmin",
          "ymax",
          "xmax",
          "restoration_strategy",
        ],
      },
    },
  },
  required: [
    "accession_code",
    "motif_metadata",
    "color_system",
    "generative_framework",
    "geometry_descriptor",
    "damage_regions",
  ],
};

export const SHAD_DECISION_QUESTIONS = {
  is_straits_heritage: {
    type: "noul" as const,
    instructions:
      "Does this image depict an authentic Southeast Asian / Straits Settlements architectural tile, Peranakan ceramic, or Malay/Javanese Batik motif rather than an unrelated object or European/Moroccan lookalike?",
  },
  cultural_clearance: {
    type: "choice" as const,
    instructions:
      "Classify the cultural protocol and ceremonial sensitivity of this motif and color scheme for commercial UI reuse.",
    criteria: {
      festive_auspicious:
        "Polychrome Peranakan auspicious flora/fauna (peony, phoenix, celadon, rose, turquoise, ochre) suitable for celebratory and brand interfaces.",
      everyday_architectural:
        "Geometric shophouse dado, kawung, or neutral architectural ornament suitable for general UI surfaces.",
      ancestral_mourning_taboo:
        "Strict monochrome cobalt blue-and-white (biru-putih / Kraak-style Nyonya mourning palette) associated with Peranakan funeral rites and ancestral grief.",
      royal_court_larangan:
        "Sacred Javanese Kraton forbidden court motif (such as large-scale Parang Rusak Barong or Semen Agung) reserved historically for royalty.",
    },
  },
  ui_contrast_readiness: {
    type: "score" as const,
    instructions:
      "Rate how cleanly this specimen's pigment separation and geometric hierarchy translate into accessible digital UI tokens.",
    criteria: [
      "Poor: Washed out monochrome with illegible motif boundaries.",
      "Fair: Heavy patina requires substantial chroma reconstruction before UI use.",
      "Good: Distinct figure-ground separation with recoverable accent stops.",
      "Excellent: Crisp multi-stop tonal hierarchy ready for accessible light and dark UI tokens.",
    ],
  },
};
