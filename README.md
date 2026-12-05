# SHAD — The Straits Heritage Asset Digitizer

**SHAD** is a conservation-grade digital pipeline that uses the **Gemini 4 Frontier Quartet** (`@google/genai >= 3.2.0`) to digitize physical Southeast Asian shophouse tiles (Peranakan Majolica, *cuerda seca* relief, encaustic dados) and coastal Batik (*Batik Tulis Pesisir*, *Kawung*, *Parang*) across **George Town**, **Katong**, and **Malacca** into production UI tokens, crystallographic SVG geometry, 3D PBR surfaces, and structured developer prompts.

## Gemini 4 Frontier Quartet Architecture

1. **Digital Kiln & Textile Restoration (`gemini-4-carbon` Spatial Masks + `gemini-nano-banana-2.1`)**
   - Maps normalized `[ymin, xmin, ymax, xmax]` chips, mortar loss, and carbonate haze, then synthesizes an orthographic 1:1 restored ceramic or woven cotton texture mapped onto an interactive Three.js 3D slab.
2. **Zero-Token Cultural Taboo & Authenticity Gate (`gemini-decision-1` Decisions API, `v1beta`)**
   - Evaluates calibrated probabilities (`noul`, `choice`, `score`) in `0` output tokens—flagging **Peranakan *Biru-Putih* ancestral mourning tiles** and **Javanese Kraton *batik larangan*** before inappropriate commercial UI deployment.
3. **Self-Verifying Sandbox Python Colorimetry (`gemini-4-carbon` / `gemini-4-hydrogen` + `code_execution`)**
   - Runs sandboxed Python (`PIL`/`numpy`) on uploaded tile photographs to measure weathered glaze clusters, invert carbonate/UV haze, and return Archivist reasoning traces alongside strict `response_format` JSON Schema output.
4. **Stateful Multi-Turn Token Adaptation (`previous_interaction_id`)**
   - Preserves server-side visual context and thought signatures across follow-up turns (*e.g., "Re-grade stops for WCAG AAA dark mode"*) without re-uploading the specimen image.

## Local Development

```bash
cp .env.example .env.local
# Set GEMINI_API_KEY=... in .env.local (or enter it in-app via the API Key modal)
npm install
npm run dev
```

## Deploy to Google Cloud Run

```bash
gcloud run deploy shad \
  --source . \
  --region=asia-southeast1 \
  --allow-unauthenticated
```
