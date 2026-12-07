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

## Deploy & Migrate Across Google Cloud Run Organizations

Use `scripts/migrate-cloud-run.sh` (`npm run deploy:cloudrun -- ...`) to deploy SHAD to a new project or migrate across Google Cloud Organizations with dedicated least-privilege IAM, Secret Manager sync, and automatic handling for enterprise Organization Policies (such as `iam.allowedPolicyMemberDomains` / Domain Restricted Sharing):

```bash
# Fresh deploy into a target organization's GCP project (auto-detects org policy constraints)
./scripts/migrate-cloud-run.sh --target-project <TARGET_PROJECT_ID> --region asia-southeast1

# Migrate from an existing org's project, mirroring scaling limits + copying GEMINI_API_KEY secret
./scripts/migrate-cloud-run.sh \
  --source-project <OLD_ORG_PROJECT_ID> \
  --target-project <NEW_ORG_PROJECT_ID> \
  --region asia-southeast1 \
  --copy-secret

# Enterprise orgs blocking public allUsers: deploy with Cloud Run Direct IAP
./scripts/migrate-cloud-run.sh \
  --target-project <NEW_ORG_PROJECT_ID> \
  --auth-mode iap \
  --allow-domain <YOUR_ORG_DOMAIN>
```

See [`docs/cloud-run-org-migration.md`](docs/cloud-run-org-migration.md) for IAM prerequisites, container digest promotion (`--mode image`), org-policy options (`iap`, `domain`, `no-invoker-iam-check`), and zero-downtime custom domain cutover.
