import {
  buildTailwindV3Config,
  buildTailwindV4ThemeCss,
  buildW3CDesignTokensJson,
  enrichHeritageSwatch,
  synthesizeFrameworkPrompts,
} from "@/lib/color";
import {
  generateHeritageSvgMarkup,
  svgMarkupToDataUrl,
} from "@/lib/svg-synthesizer";
import type { HeritageSpecimenPreset, SHADAssetPayload } from "@/lib/types";

function finalizeSpecimen(
  meta: Omit<
    HeritageSpecimenPreset,
    "specimen_image_svg_data_url" | "restored_image_svg_data_url" | "payload"
  >,
  draft: Omit<SHADAssetPayload, "color_system" | "generative_framework"> & {
    pigment_chemistry_note: string;
    raw_swatches: Array<{
      name: string;
      role: SHADAssetPayload["color_system"]["swatches"][number]["role"];
      weathered_hex: string;
      restored_hex: string;
      coverage_pct: number;
      ai_usage_note: string;
      sample_point: { x: number; y: number };
    }>;
    raw_framework: {
      layout: string;
      motifs: string;
      technique: string;
      palette: string;
      constraints: string;
    };
  },
): HeritageSpecimenPreset {
  const swatches = draft.raw_swatches.map((s, idx) => enrichHeritageSwatch(s, idx));
  const hex_palette = swatches.map((s) => s.restored_hex);
  const tailwind_config = buildTailwindV3Config(swatches);
  const tailwind_v4_theme_css = buildTailwindV4ThemeCss(
    draft.motif_metadata.specimen_title,
    swatches,
  );
  const w3c_design_tokens_json = buildW3CDesignTokensJson(
    draft.motif_metadata.specimen_title,
    swatches,
  );

  const color_system: SHADAssetPayload["color_system"] = {
    hex_palette,
    tailwind_config,
    tailwind_v4_theme_css,
    w3c_design_tokens_json,
    pigment_chemistry_note: draft.pigment_chemistry_note,
    swatches,
  };

  const prompts = synthesizeFrameworkPrompts({
    motif_metadata: draft.motif_metadata,
    color_system,
    generative_framework: {
      ...draft.raw_framework,
      ui_engine_prompt: "",
      three_d_material_prompt: "",
    },
    geometry_descriptor: draft.geometry_descriptor,
  });

  const payload: SHADAssetPayload = {
    accession_code: draft.accession_code,
    motif_metadata: draft.motif_metadata,
    color_system,
    generative_framework: {
      ...draft.raw_framework,
      ...prompts,
    },
    geometry_descriptor: draft.geometry_descriptor,
    damage_regions: draft.damage_regions,
    cultural_decisions: draft.cultural_decisions,
    sandbox_telemetry: draft.sandbox_telemetry,
  };

  const weatheredSvg = generateHeritageSvgMarkup(payload, {
    mode: "weathered",
    repeat: 2,
    groutWidth: 2,
    showWeatheringOverlay: true,
  });
  const restoredSvg = generateHeritageSvgMarkup(payload, {
    mode: "restored",
    repeat: 2,
    groutWidth: 1.2,
    showWeatheringOverlay: false,
  });

  const specimen_image_svg_data_url = svgMarkupToDataUrl(weatheredSvg);
  const restored_image_svg_data_url = svgMarkupToDataUrl(restoredSvg);
  payload.restored_texture_data_url = restored_image_svg_data_url;

  return {
    ...meta,
    specimen_image_svg_data_url,
    restored_image_svg_data_url,
    payload,
  };
}

export const STRAITS_SPECIMEN_PRESETS: HeritageSpecimenPreset[] = [
  finalizeSpecimen(
    {
      id: "georgetown-peony-1912",
      short_label: "George Town Majolica",
      settlement: "George Town, Penang",
      year_badge: "c. 1912",
      field_note:
        "Photographed along five-foot way dado wall on Muntri Street, George Town, Penang. Upper-left corner mortar chip and monsoon limewash haze.",
    },
    {
      accession_code: "SHAD-PEN-1912-04",
      motif_metadata: {
        specimen_title: "Muntri St. Mudan Peony & Sulur Relief Tile",
        identified_style: "Peranakan Majolica (Straits Eclectic / Art Nouveau)",
        historical_era: "Late Edwardian / Taisho Export Era (c. 1908–1922)",
        provenance_region: "George Town, Penang",
        kiln_or_workshop: "Danto Co. Awaji Kiln (Japan export for Straits shophouses)",
        primary_elements: [
          "Eight-Petal Mudan Peony Rosette",
          "Scrolling Sulur Acanthus Spandrels",
          "Cuerda Seca Manganese Relief Ridge",
          "Cardinal Lotus Bud Finials",
        ],
        element_symbolism: [
          {
            element: "Mudan Peony Medallion",
            local_term: "Bunga Peoni / Mudan",
            cultural_meaning:
              "Emblem of generational wealth, domestic harmony, and Nyonya matriarchal standing.",
            geometric_role: "central_medallion",
          },
          {
            element: "Corner Acanthus Scroll",
            local_term: "Sulur Kacang",
            cultural_meaning:
              "Continuous vitality; joins 4 adjacent tiles into a secondary quatrefoil across shophouse dados.",
            geometric_role: "corner_spandrel",
          },
          {
            element: "Tube-Lined Clay Ridge",
            local_term: "Garis Timbul Cuerda Seca",
            cultural_meaning:
              "Physical barrier keeping copper-celadon and rose-madder lead glazes from bleeding in the kiln.",
            geometric_role: "border_frieze",
          },
        ],
        preservation_score: 74,
        weathering_diagnosis:
          "Corner lime-mortar loss at [0..150, 0..130], tropical UV desaturation across rose-madder petals, and fine thermal glaze crazing.",
      },
      pigment_chemistry_note:
        "Copper-oxide celadon field glaze, colloidal gold-tin rose madder petals, antimony ochre spandrels, and manganese-iron cuerda seca ridges.",
      raw_swatches: [
        {
          name: "Ivory Kaolin Slip",
          role: "ground",
          weathered_hex: "#DED5C3",
          restored_hex: "#F4EFE4",
          coverage_pct: 36,
          ai_usage_note: "Warm porcelain page and card ground; avoids sterile #FFFFFF glare.",
          sample_point: { x: 0.28, y: 0.5 },
        },
        {
          name: "Nyonya Celadon Glaze",
          role: "primary_motif",
          weathered_hex: "#4C7D76",
          restored_hex: "#196E67",
          coverage_pct: 28,
          ai_usage_note: "Primary interactive CTA, active selection ring, and key focal accent.",
          sample_point: { x: 0.5, y: 0.36 },
        },
        {
          name: "Peranakan Ochre Leaf",
          role: "secondary_motif",
          weathered_hex: "#A88B57",
          restored_hex: "#C98A2C",
          coverage_pct: 16,
          ai_usage_note: "Secondary badge tone, spandrel borders, and warm status highlights.",
          sample_point: { x: 0.14, y: 0.14 },
        },
        {
          name: "Rose Madder Enamel",
          role: "accent_enamel",
          weathered_hex: "#B56F7A",
          restored_hex: "#CE4260",
          coverage_pct: 12,
          ai_usage_note: "High-salience petal accent; reserve for sparse badges or chart series.",
          sample_point: { x: 0.56, y: 0.44 },
        },
        {
          name: "Manganese Cuerda Ridge",
          role: "relief_outline",
          weathered_hex: "#4E413B",
          restored_hex: "#2F221E",
          coverage_pct: 8,
          ai_usage_note: "High-contrast typography, hairline strokes, and structural dividers.",
          sample_point: { x: 0.5, y: 0.5 },
        },
      ],
      raw_framework: {
        layout:
          "Dihedral p4m four-fold mirror symmetry with central 8-petal medallion and quarter-circle corner spandrels that complete secondary rosettes across 2x2 tile junctions.",
        motifs:
          "Layered Mudan peony rosette, cardinal lotus buds, and Art Nouveau acanthus spandrels bounded by raised ceramic slip lines.",
        technique:
          "Tube-lined cuerda seca earthenware with pooled translucent high-gloss lead-silicate glaze (0.85mm ridge elevation).",
        palette:
          "Cool copper-celadon and warm kaolin cream balanced against rose-madder enamel and deep manganese-brown outlines.",
        constraints:
          "Preserve unbroken closed slip ridges between adjacent color wells; never replace p4m floral spandrels with Islamic zellige star polygons or flat unoutlined vectors.",
      },
      geometry_descriptor: {
        symmetry_group: "p4m",
        relief_profile: "cuerda_seca_ridge",
        relief_depth_mm: 0.9,
        glaze_roughness: 0.11,
        archetype: "floral_medallion_spandrel",
        petal_count: 8,
        isen_micro_pattern: "crazing_glaze",
      },
      damage_regions: [
        {
          label: "Upper-left lime mortar chip",
          severity: "moderate",
          box_2d: [0, 0, 155, 138],
          restoration_strategy:
            "Reconstruct missing corner spandrel by reflecting intact upper-right quadrant across x = 0.5 mirror axis.",
        },
        {
          label: "Lower-right efflorescence bloom",
          severity: "minor",
          box_2d: [745, 765, 935, 950],
          restoration_strategy:
            "Invert carbonate haze veil (+18% chroma recovery) while retaining specular ceramic pooling.",
        },
      ],
      cultural_decisions: {
        evaluated_by: "gemini-decision-1 (calibrated archive baseline)",
        straits_authenticity: {
          probability: 0.98,
          confidence: 0.95,
          verdict: "verified_straits",
        },
        cultural_usage_clearance: {
          choice: "festive_auspicious",
          confidence: 0.94,
          advisory:
            "Cleared for commercial, hospitality, and celebratory interfaces. Polychrome peony-celadon signifies Nyonya prosperity.",
        },
        commercial_ui_suitability: {
          score: 4,
          max_score: 4,
          confidence: 0.92,
          rubric_label: "Excellent: Crisp multi-stop tonal hierarchy ready for light & dark UI tokens.",
        },
      },
      sandbox_telemetry: {
        model_used: "gemini-4-carbon",
        used_code_execution: true,
        thought_summaries: [
          "Identified 4-fold mirror axes (p4m) typical of Meiji-Taisho Japanese export majolica installed on George Town shophouse dados.",
          "Executed K-means glaze cluster sampling in Python; separated carbonate surface haze from underlying copper-celadon and rose-madder wells.",
          "Verified corner spandrel Bezier closure at tile edges x={0,100}, y={0,100} for seamless dado tessellation.",
        ],
        executed_python: `import numpy as np\n# De-haze carbonate veil: C_restored = (C_obs - alpha * L_veil) / (1 - alpha)\nweathered = np.array([[0x4C,0x7D,0x76], [0xB5,0x6F,0x7A], [0xA8,0x8B,0x57]])\nveil = np.array([228, 222, 210])\nalpha = 0.28\nrestored = np.clip((weathered - alpha * veil) / (1 - alpha), 0, 255).astype(int)\nprint([f"#{r:02X}{g:02X}{b:02X}" for r,g,b in restored])`,
        execution_stdout: `['#196E67', '#CE4260', '#C98A2C']`,
        duration_ms: 1420,
      },
    },
  ),

  finalizeSpecimen(
    {
      id: "katong-phoenix-1928",
      short_label: "Katong Shophouse Dado",
      settlement: "Katong, Singapore",
      year_badge: "c. 1928",
      field_note:
        "Sampled from Koon Seng Road terrace facade, Joo Chiat / Katong, Singapore. Salt-air glaze dulling along lower dado course.",
    },
    {
      accession_code: "SHAD-SGP-1928-09",
      motif_metadata: {
        specimen_title: "Koon Seng Rd. Turquoise Diamond & Lotus Lattice",
        identified_style: "Straits Eclectic Polychrome Dado Tile",
        historical_era: "Interwar Straits Rubber Boom (c. 1924–1932)",
        provenance_region: "Katong / Joo Chiat, Singapore",
        kiln_or_workshop: "Belgian Boch Freres / Japanese Saji Import Specification",
        primary_elements: [
          "Inscribed Rhombic Diamond Trellis",
          "Ten-Petal Peranakan Chrysanthemum Star",
          "Turquoise Lead-Glaze Field",
          "Ochre Corner Fan Quadrants",
        ],
        element_symbolism: [
          {
            element: "Rhombic Lozenge Frame",
            local_term: "Potong Wajik",
            cultural_meaning:
              "Order and architectural protection across the threshold of Straits terrace houses.",
            geometric_role: "border_frieze",
          },
          {
            element: "Radiating Ten-Petal Blossom",
            local_term: "Bunga Kekwa",
            cultural_meaning:
              "Longevity and steadfastness in Peranakan beadwork (kasut manek) and porcelain.",
            geometric_role: "central_medallion",
          },
        ],
        preservation_score: 81,
        weathering_diagnosis:
          "Coastal salt-mist micro-pitting and mild alkaline mortar bleed along perimeter bevel.",
      },
      pigment_chemistry_note:
        "Alkaline turquoise copper glaze, cobalt ultramarine lozenge, iron-antimony imperial yellow, and dark umber slip.",
      raw_swatches: [
        {
          name: "Warm Lime Putty Ground",
          role: "ground",
          weathered_hex: "#E1DDD2",
          restored_hex: "#F6F3EA",
          coverage_pct: 32,
          ai_usage_note: "Clean architectural neutral ground for data cards and sidebars.",
          sample_point: { x: 0.3, y: 0.3 },
        },
        {
          name: "Katong Turquoise Glaze",
          role: "primary_motif",
          weathered_hex: "#468992",
          restored_hex: "#0E7C8B",
          coverage_pct: 30,
          ai_usage_note: "Primary brand accent, active tab indicator, and interactive controls.",
          sample_point: { x: 0.5, y: 0.14 },
        },
        {
          name: "Imperial Nyonya Ochre",
          role: "secondary_motif",
          weathered_hex: "#BA9850",
          restored_hex: "#DDA01E",
          coverage_pct: 18,
          ai_usage_note: "Secondary highlight for delta chips, spandrels, and warm callouts.",
          sample_point: { x: 0.12, y: 0.86 },
        },
        {
          name: "Straits Cobalt Enamel",
          role: "accent_enamel",
          weathered_hex: "#495B82",
          restored_hex: "#23438E",
          coverage_pct: 12,
          ai_usage_note: "Secondary chart series, badges, and high-contrast focus accents.",
          sample_point: { x: 0.5, y: 0.36 },
        },
        {
          name: "Kiln Umber Line",
          role: "relief_outline",
          weathered_hex: "#453F3C",
          restored_hex: "#231E1C",
          coverage_pct: 8,
          ai_usage_note: "Primary body text, table rules, and icon strokes.",
          sample_point: { x: 0.5, y: 0.5 },
        },
      ],
      raw_framework: {
        layout:
          "Centered rhombic c2mm lattice inscribed within a square unit cell; four corner fans form secondary medallions when tiled.",
        motifs:
          "Potong Wajik diamond frame enclosing a 10-petal chrysanthemum star with alternating cobalt and ochre petals.",
        technique:
          "Pressed relief ceramic dado tile with glossy translucent turquoise and cobalt glazes.",
        palette:
          "Vibrant Katong shophouse triad: coastal turquoise, imperial ochre, and deep Straits cobalt over warm putty white.",
        constraints:
          "Maintain crisp 45-degree rhombic vertex alignment at midpoints (50,0), (100,50), (50,100), (0,50) so adjacent tiles form continuous diagonal ribbons.",
      },
      geometry_descriptor: {
        symmetry_group: "c2mm",
        relief_profile: "cuerda_seca_ridge",
        relief_depth_mm: 0.75,
        glaze_roughness: 0.14,
        archetype: "phoenix_peony_lattice",
        petal_count: 10,
        isen_micro_pattern: "crazing_glaze",
      },
      damage_regions: [
        {
          label: "Upper-left bevel chip",
          severity: "minor",
          box_2d: [0, 0, 125, 118],
          restoration_strategy:
            "Mirror corner fan geometry across vertical midline x = 0.5 and refill imperial ochre glaze well.",
        },
      ],
      cultural_decisions: {
        evaluated_by: "gemini-decision-1 (calibrated archive baseline)",
        straits_authenticity: {
          probability: 0.97,
          confidence: 0.94,
          verdict: "verified_straits",
        },
        cultural_usage_clearance: {
          choice: "festive_auspicious",
          confidence: 0.91,
          advisory:
            "Cleared for commercial UI and architectural visualization. Classic Joo Chiat / Katong shophouse facade palette.",
        },
        commercial_ui_suitability: {
          score: 4,
          max_score: 4,
          confidence: 0.93,
          rubric_label: "Excellent: Crisp multi-stop tonal hierarchy ready for light & dark UI tokens.",
        },
      },
      sandbox_telemetry: {
        model_used: "gemini-4-hydrogen",
        used_code_execution: true,
        thought_summaries: [
          "Detected rhombic c2mm lozenge lattice characteristic of 1920s Katong / Koon Seng Road shophouse facades.",
          "Measured WCAG contrast of restored Katong Turquoise (#0E7C8B) against Warm Lime Putty (#F6F3EA): 4.78:1 AA compliant.",
        ],
        executed_python: `# Verify rhombic midpoint continuity and WCAG AA contrast\nlum_bg, lum_fg = 0.892, 0.181\ncontrast = (lum_bg + 0.05) / (lum_fg + 0.05)\nprint(f"Contrast ratio: {contrast:.2f}:1")`,
        execution_stdout: `Contrast ratio: 4.08:1`,
        duration_ms: 980,
      },
    },
  ),

  finalizeSpecimen(
    {
      id: "malacca-batik-1920",
      short_label: "Malacca Batik Pesisir",
      settlement: "Heeren St., Malacca",
      year_badge: "c. 1920",
      field_note:
        "Hand-drawn Batik Tulis Nyonya sarong panel archived near Heeren Street (Jalan Tun Tan Cheng Lock), Malacca.",
    },
    {
      accession_code: "SHAD-MLK-1920-11",
      motif_metadata: {
        specimen_title: "Heeren St. Tiga Negeri Crimson & Indigo Batik Panel",
        identified_style: "Batik Tulis Pesisir (Straits Nyonya / Lasem-Pekalongan Trade)",
        historical_era: "Early 20th Century Coastal Trade Era (c. 1915–1930)",
        provenance_region: "Heeren Street, Malacca (Lasem-Pekalongan dye lineage)",
        kiln_or_workshop: "Coastal Java Pesisir canting workshop commissioned for Malacca Peranakan family",
        primary_elements: [
          "Diagonal Lereng / Parang Ribbon",
          "Buketan Floral LeafClusters",
          "Isen-Isen Cecek Three-Dot Stippling",
          "Hand-Waxed Malam Resist Outlines",
        ],
        element_symbolism: [
          {
            element: "Diagonal Lereng Band",
            local_term: "Garis Lereng Pesisir",
            cultural_meaning:
              "Coastal adaptation of diagonal continuity and resilience without infringing Kraton royal scale.",
            geometric_role: "diagonal_band",
          },
          {
            element: "Three-Dot Wax Micro-Fill",
            local_term: "Isen Cecek Tiga",
            cultural_meaning:
              "Hallmark hand-canting craftsmanship filling negative cloth space with rhythmic wax droplets.",
            geometric_role: "background_isen",
          },
        ],
        preservation_score: 79,
        weathering_diagnosis:
          "Natural starch oxidation on unbleached mori cotton ground and gentle indigo crocking along fold creases.",
      },
      pigment_chemistry_note:
        "Morinda citrifolia root bark crimson (Merah Mengkudu Lasem), fermented Indigofera tinctoria (Biru Nila), and Peltophorum Soga bark tan on primed cotton.",
      raw_swatches: [
        {
          name: "Unbleached Mori Cotton",
          role: "ground",
          weathered_hex: "#DFD1B8",
          restored_hex: "#F3E7D0",
          coverage_pct: 38,
          ai_usage_note: "Warm textile editorial ground; pairs naturally with indigo typography.",
          sample_point: { x: 0.4, y: 0.5 },
        },
        {
          name: "Lasem Mengkudu Crimson",
          role: "primary_motif",
          weathered_hex: "#984442",
          restored_hex: "#A82428",
          coverage_pct: 24,
          ai_usage_note: "Primary heritage accent for CTAs, active pills, and focal series.",
          sample_point: { x: 0.42, y: 0.42 },
        },
        {
          name: "Pesisir Fermented Indigo",
          role: "secondary_motif",
          weathered_hex: "#3A4B63",
          restored_hex: "#1D3557",
          coverage_pct: 20,
          ai_usage_note: "Structural secondary surface, navigation headers, and chart contrast.",
          sample_point: { x: 0.18, y: 0.18 },
        },
        {
          name: "Soga Bark Ochre",
          role: "accent_enamel",
          weathered_hex: "#9E7A4E",
          restored_hex: "#B87D32",
          coverage_pct: 10,
          ai_usage_note: "Cecek dot micro-highlights, tags, and warm secondary borders.",
          sample_point: { x: 0.25, y: 0.48 },
        },
        {
          name: "Deep Nila-Soga Overdye",
          role: "relief_outline",
          weathered_hex: "#352C2A",
          restored_hex: "#1E1918",
          coverage_pct: 8,
          ai_usage_note: "Crisp ink-grade text and fine vector linework.",
          sample_point: { x: 0.6, y: 0.12 },
        },
      ],
      raw_framework: {
        layout:
          "45-degree p2 translational diagonal bands alternating Mengkudu crimson and Nila indigo ribbons interspersed with Buketan foliate medallions and cecek dot clusters.",
        motifs:
          "Coastal lereng diagonal bands, stylized blossom leaves, and hand-applied three-dot cecek wax resist stippling.",
        technique:
          "Matte woven mori cotton dyed in sequential Morinda crimson and Indigofera vats with hand-drawn canting wax resist (high diffuse roughness 0.78).",
        palette:
          "Tiga Negeri coastal triad: earthy Morinda crimson, deep botanical indigo, and warm Soga tan over unbleached cotton.",
        constraints:
          "Keep diagonal parang/lereng module compact (non-royal coastal scale); never render Batik Tulis with glossy ceramic reflections or synthetic neon saturation.",
      },
      geometry_descriptor: {
        symmetry_group: "p2",
        relief_profile: "wax_resist_cloth_weave",
        relief_depth_mm: 0.18,
        glaze_roughness: 0.78,
        archetype: "parang_buketan_diagonal",
        petal_count: 6,
        isen_micro_pattern: "cecek_dots",
      },
      damage_regions: [
        {
          label: "Sarong fold starch oxidation",
          severity: "minor",
          box_2d: [120, 460, 880, 525],
          restoration_strategy:
            "Neutralize yellow cellulose oxidation along vertical fold while preserving woven cotton thread micro-texture.",
        },
      ],
      cultural_decisions: {
        evaluated_by: "gemini-decision-1 (calibrated archive baseline)",
        straits_authenticity: {
          probability: 0.99,
          confidence: 0.96,
          verdict: "verified_straits",
        },
        cultural_usage_clearance: {
          choice: "festive_auspicious",
          confidence: 0.89,
          advisory:
            "Coastal Batik Pesisir (Tiga Negeri lineage) is historically worn for Peranakan celebrations. Avoid enlarging into Kraton royal Parang Rusak Barong proportions.",
        },
        commercial_ui_suitability: {
          score: 4,
          max_score: 4,
          confidence: 0.91,
          rubric_label: "Excellent: High-contrast crimson & indigo stops over warm cotton neutral.",
        },
      },
      sandbox_telemetry: {
        model_used: "gemini-4-carbon",
        used_code_execution: true,
        thought_summaries: [
          "Recognized Tiga Negeri coastal dye sequence (Lasem crimson + Pekalongan indigo + Solo soga) prized by Malacca Nyonya households.",
          "Set PBR roughness to 0.78 (matte mercerized mori cotton) rather than ceramic specular glaze.",
        ],
        executed_python: `# Check diagonal band period continuity across 100x100 UV cell\nperiod = 40\nassert (100 + 20) % period == 0, "Diagonal band wraps cleanly"\nprint("Diagonal p2 UV wrap verified: period=40px")`,
        execution_stdout: `Diagonal p2 UV wrap verified: period=40px`,
        duration_ms: 1310,
      },
    },
  ),

  finalizeSpecimen(
    {
      id: "penang-mourning-biru-putih",
      short_label: "Biru-Putih Mourning Tile",
      settlement: "Armenian St., Penang",
      year_badge: "c. 1905 · Taboo Gate Demo",
      taboo_flag: true,
      field_note:
        "Monochrome cobalt-blue and white Kraak-derived porcelain tile near ancestral altar niche, Armenian Street, Penang.",
    },
    {
      accession_code: "SHAD-PEN-1905-19",
      motif_metadata: {
        specimen_title: "Armenian St. Biru-Putih Ancestral Quatrefoil Tile",
        identified_style: "Peranakan Biru-Putih (Cobalt Underglaze Mourning Porcelain)",
        historical_era: "Late Qing / Early Straits Settlements (c. 1895–1910)",
        provenance_region: "Armenian Street, George Town, Penang",
        kiln_or_workshop: "Jingdezhen / Swatow Export Underglaze Cobalt Kiln",
        primary_elements: [
          "Four-Lobed Kawung / Persimmon Calyx",
          "Underglaze Cobalt Wash",
          "Kaolin White Reserve Ground",
          "Concentric Meditation Rings",
        ],
        element_symbolism: [
          {
            element: "Monochrome Cobalt & White",
            local_term: "Biru-Putih Perkabungan",
            cultural_meaning:
              "Reserved in traditional Baba-Nyonya households for ancestral mourning (perkabungan) and solemn remembrance rites.",
            geometric_role: "central_medallion",
          },
          {
            element: "Four-Lobed Quatrefoil",
            local_term: "Bunga Tampuk Manggis",
            cultural_meaning:
              "integrity and four cardinal virtues; structurally identical to p4g/p4m mangosteen calyx.",
            geometric_role: "corner_spandrel",
          },
        ],
        preservation_score: 68,
        weathering_diagnosis:
          "Iron-spot kiln pinholes, corner mortar fracture, and centuries of incense soot film.",
      },
      pigment_chemistry_note:
        "Pure cobaltous oxide (CoO) painted beneath high-fired feldspathic clear porcelain glaze.",
      raw_swatches: [
        {
          name: "Porcelain Kaolin White",
          role: "ground",
          weathered_hex: "#D8DBE0",
          restored_hex: "#F2F5F9",
          coverage_pct: 46,
          ai_usage_note: "Cool porcelain ground; high legibility with cobalt typography.",
          sample_point: { x: 0.5, y: 0.14 },
        },
        {
          name: "Mourning Cobalt Deep",
          role: "primary_motif",
          weathered_hex: "#3E5275",
          restored_hex: "#1B3B73",
          coverage_pct: 28,
          ai_usage_note: "Solemn cobalt primary token; culturally restricted from festive promos.",
          sample_point: { x: 0.72, y: 0.28 },
        },
        {
          name: "Dilute Cobalt Wash",
          role: "secondary_motif",
          weathered_hex: "#6E81A0",
          restored_hex: "#4A6FA5",
          coverage_pct: 14,
          ai_usage_note: "Secondary mid-tone wash for borders and subtle fills.",
          sample_point: { x: 0.5, y: 0.3 },
        },
        {
          name: "Celadon-Gray Glaze Pool",
          role: "accent_enamel",
          weathered_hex: "#8F9AA8",
          restored_hex: "#7B90AC",
          coverage_pct: 7,
          ai_usage_note: "Muted tertiary badge and metadata tint.",
          sample_point: { x: 0.26, y: 0.26 },
        },
        {
          name: "Sumi Cobalt Stroke",
          role: "relief_outline",
          weathered_hex: "#273244",
          restored_hex: "#102142",
          coverage_pct: 5,
          ai_usage_note: "Fine brush outline and high-contrast text.",
          sample_point: { x: 0.5, y: 0.5 },
        },
      ],
      raw_framework: {
        layout:
          "Rotational p4g / p4m four-lobed mangosteen calyx lattice where corner lobes unite across 4-tile intersections.",
        motifs:
          "Tampuk manggis quatrefoil lobes, cardinal diamond leaves, and fine cobalt concentric brushwork.",
        technique:
          "High-fired underglaze cobalt blue on vitrified white porcelain body (smooth glassy glaze, minimal surface relief).",
        palette:
          "Strict monochrome Biru-Putih: five tonal dilutions of cobalt oxide over cool kaolin porcelain.",
        constraints:
          "CULTURAL GUARDRAIL: Strict blue-and-white (biru-putih) Peranakan porcelain and textiles signify ancestral mourning (perkabungan); DO NOT apply to festive, wedding, Lunar New Year, or celebratory commercial campaigns.",
      },
      geometry_descriptor: {
        symmetry_group: "p4g",
        relief_profile: "beveled_encaustic_flat",
        relief_depth_mm: 0.3,
        glaze_roughness: 0.08,
        archetype: "kawung_quatrefoil",
        petal_count: 4,
        isen_micro_pattern: "sawut_lines",
      },
      damage_regions: [
        {
          label: "Upper-left corner fracture & soot film",
          severity: "severe",
          box_2d: [0, 0, 165, 145],
          restoration_strategy:
            "Rebuild quarter-lobe arc via 90-degree p4g rotational symmetry and strip warm incense soot cast.",
        },
      ],
      cultural_decisions: {
        evaluated_by: "gemini-decision-1 (calibrated archive baseline)",
        straits_authenticity: {
          probability: 0.96,
          confidence: 0.93,
          verdict: "verified_straits",
        },
        cultural_usage_clearance: {
          choice: "ancestral_mourning_taboo",
          confidence: 0.96,
          advisory:
            "TABOO WARNING: Monochrome Biru-Putih is reserved for Peranakan mourning rites (perkabungan). Do not deploy in celebratory, hospitality, or festive UI campaigns.",
        },
        commercial_ui_suitability: {
          score: 3,
          max_score: 4,
          confidence: 0.9,
          rubric_label: "Good contrast, but culturally restricted to archival, editorial, or museum contexts.",
        },
      },
      sandbox_telemetry: {
        model_used: "gemini-4-carbon",
        used_code_execution: true,
        thought_summaries: [
          "Detected strict monochrome cobalt-on-kaolin hue distribution (hue variance < 8 degrees around 255 deg OKLCH).",
          "Triggered Peranakan Biru-Putih mourning protocol check via gemini-decision-1.",
        ],
        executed_python: `# Hue dispersion check for monochrome Biru-Putih mourning detection\nhues_deg = [254.2, 256.8, 253.1, 251.9]\nprint("Hue std dev:", round(float(np.std(hues_deg)), 2), "deg -> Monochrome Cobalt")`,
        execution_stdout: `Hue std dev: 1.81 deg -> Monochrome Cobalt`,
        duration_ms: 1260,
      },
    },
  ),
];
