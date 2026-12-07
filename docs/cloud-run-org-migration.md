# Migrating SHAD on Google Cloud Run Across Organizations

**SHAD** is a stateless Next.js 16 standalone service (`output: "standalone"`, container port `8080`, optional `GEMINI_API_KEY`). Because SHAD stores no local database state, **redeploying into a new GCP project in the target organization** is cleaner, safer, and supports zero-downtime DNS cutover compared to moving a live GCP project across organizations (`gcloud beta projects move`).

---

## 1. What Does Not Transfer Automatically Across Organizations

| Component | Cross-Org Behavior | Handled By `scripts/migrate-cloud-run.sh` |
| :--- | :--- | :--- |
| **GCP APIs** (`run`, `cloudbuild`, `artifactregistry`, `secretmanager`) | Disabled on new projects | Enabled automatically (Step 2) |
| **Runtime Service Account** | Project-bound (`@<project>.iam.gserviceaccount.com`) | Creates least-privilege `shad-runner` SA or accepts `--service-account` (Step 3) |
| **`GEMINI_API_KEY` Secret** | Secret Manager versions are project-scoped | `--copy-secret` copies latest version across orgs in-memory, or `--sync-secret-from-env` uploads `$GEMINI_API_KEY` (Step 4) |
| **Container Image** | Stored in source project's Artifact Registry | `--mode source` rebuilds cleanly in target org; `--mode image` copies immutable image digest across orgs (Step 5) |
| **Public Access (`allUsers`)** | Often blocked by target org `iam.allowedPolicyMemberDomains` | `--auth-mode auto` detects blocks cleanly and supports `iap`, `domain`, or `no-invoker-iam-check` (Step 7) |
| **Custom Domain / TLS** | Bound to source Cloud Run Domain Mapping or Load Balancer | Cut over DNS after verifying target service URL (Section 5) |

---

## 2. Prerequisites & Required IAM Roles

### In the Target Organization Project (`--target-project`)
Your deploying principal needs:
- `roles/serviceusage.serviceUsageAdmin` *(first run only, or pass `--skip-apis` if an admin pre-enabled APIs)*
- `roles/run.admin`
- `roles/iam.serviceAccountAdmin` and `roles/iam.serviceAccountUser` *(to create & attach `shad-runner`, or only `roles/iam.serviceAccountUser` when passing `--service-account`)*
- `roles/secretmanager.admin` *(if storing/mounting `GEMINI_API_KEY` in Secret Manager)*
- `roles/cloudbuild.builds.editor` and `roles/storage.admin` / `roles/artifactregistry.admin` *(for `--mode source` builds or `--mode image` pushes)*

### In the Source Organization Project (`--source-project`, optional)
Only needed if mirroring live config, copying secrets, or promoting an existing image without rebuilding:
- `roles/run.viewer` *(inspect CPU, memory, concurrency, timeout, scaling, and image digest)*
- `roles/secretmanager.secretAccessor` *(only with `--copy-secret`)*
- `roles/artifactregistry.reader` *(only with `--mode image`)*

---

## 3. Common Migration Workflows

### Workflow A — Clean Source Redeploy in Target Org (Zero Cross-Org IAM Needed)
Use this when your account only has access to the **target** organization:

```bash
gcloud auth login

# Preview every command first
./scripts/migrate-cloud-run.sh \
  --target-project shad-target-org-prod \
  --region asia-southeast1 \
  --dry-run

# Execute deploy + store GEMINI_API_KEY in target Secret Manager
GEMINI_API_KEY="your-key" ./scripts/migrate-cloud-run.sh \
  --target-project shad-target-org-prod \
  --region asia-southeast1 \
  --sync-secret-from-env
```

> **In-App BYOK Mode:** Omit `--sync-secret-from-env` (or pass `--no-secret`) if users enter their own Gemini API key via the top-bar **API Key** modal in SHAD.

### Workflow B — Full Cross-Org Migration (Mirror Settings + Secret + Optional Image Promotion)
If your authenticated identity (or impersonated principal) can read from the old org project and write to the new org project:

```bash
# Rebuild from source while mirroring CPU/memory/scaling and copying GEMINI_API_KEY
./scripts/migrate-cloud-run.sh \
  --source-project shad-old-org \
  --target-project shad-new-org \
  --region asia-southeast1 \
  --copy-secret

# Or promote the exact deployed container digest without rebuilding (requires crane or docker)
./scripts/migrate-cloud-run.sh \
  --source-project shad-old-org \
  --target-project shad-new-org \
  --region asia-southeast1 \
  --mode image \
  --copy-secret
```

---

## 4. Handling Target Organization Policies

Enterprise Google Cloud Organizations commonly enforce security guardrails that cause naive `gcloud run deploy --allow-unauthenticated` commands to fail.

### Policy 1: Domain Restricted Sharing (`constraints/iam.allowedPolicyMemberDomains`)
**Symptom:** Adding `allUsers` to `roles/run.invoker` fails with:
`FAILED_PRECONDITION: One or more users named in the policy do not belong to a permitted customer.`

By default (`--auth-mode auto`), `scripts/migrate-cloud-run.sh` deploys the service first (`--no-allow-unauthenticated`) so your build never aborts, then attempts to add `allUsers`. If blocked, pick the mode matching your security posture:

1. **Internal / Organization-only browser access via Cloud Run Direct IAP (`--auth-mode iap`)**
   ```bash
   ./scripts/migrate-cloud-run.sh \
     --target-project shad-new-org \
     --auth-mode iap \
     --allow-domain yourcompany.com
   ```
2. **Programmatic / CLI / IAM-authenticated domain access (`--auth-mode domain`)**
   ```bash
   ./scripts/migrate-cloud-run.sh \
     --target-project shad-new-org \
     --auth-mode domain \
     --allow-domain yourcompany.com
   ```
3. **Public web app without `allUsers` IAM binding (`--auth-mode no-invoker-iam-check`)**
   When the target org blocks `allUsers` in IAM (`iam.allowedPolicyMemberDomains`) *without* enforcing `constraints/run.managed.requireInvokerIam`, Cloud Run can disable its invoker IAM check cleanly:
   ```bash
   ./scripts/migrate-cloud-run.sh \
     --target-project shad-new-org \
     --auth-mode no-invoker-iam-check
   ```
4. **Scoped Organization Policy Exception (if public `allUsers` IAM is required)**
   An Organization Policy Administrator (`roles/orgpolicy.policyAdmin`) in the target org can exempt only this project (or tag-scoped Cloud Run service) from `iam.allowedPolicyMemberDomains` while re-enabling it everywhere else.

### Policy 2: Disabled Default Service Accounts or Restricted SA Creation
- **`constraints/iam.automaticIamGrantsForDefaultServiceAccounts`**: Handled automatically — the script never relies on the Default Compute Service Account for runtime execution, creating a dedicated `shad-runner` service account instead.
- **`constraints/iam.disableServiceAccountCreation`**: Ask a target-org IAM admin to pre-create a service account and pass `--service-account shad-runner@<TARGET_PROJECT>.iam.gserviceaccount.com`.
- **Custom Cloud Build Service Account**: If the target org disables the legacy/default Cloud Build SA, pass `--build-service-account projects/<TARGET_PROJECT>/serviceAccounts/<BUILDER_SA_EMAIL>`.

### Policy 3: Resource Location Restriction (`constraints/gcp.resourceLocations`)
If the target organization restricts compute regions (for example, allowing only `asia-southeast1` or `europe-west1`), pass `--region <ALLOWED_REGION>`. Check effective allowed locations with:
```bash
gcloud org-policies describe gcp.resourceLocations --project=<TARGET_PROJECT> --effective
```

---

## 5. Zero-Downtime Cutover & Decommission Checklist

1. **Verify target revision health**
   - Public service: `curl -sS https://<TARGET_RUN_URL>/api/status`
   - IAM-protected service: `curl -sS -H "Authorization: Bearer $(gcloud auth print-identity-token)" https://<TARGET_RUN_URL>/api/status`
   - Confirm `"serverKeyConfigured": true` (if using Secret Manager) and run one test digitization in the UI.
2. **Cut over Custom Domain (if applicable)**
   - Lower DNS TTL (e.g. `60s`–`300s`) 24 hours ahead of cutover.
   - Prefer an **External Application Load Balancer** with a Serverless NEG in `--target-project` (supports Cloud Armor, managed certs, and IAP across orgs), or create the domain mapping in the target project (`gcloud beta run domain-mappings create --service=shad --domain=<YOUR_DOMAIN> --region=<REGION> --project=<TARGET_PROJECT>`).
   - Update DNS `A`/`AAAA`/`CNAME` records to the target organization's endpoint.
3. **Monitor & Decommission Source Organization Service**
   - Monitor Cloud Run request logs in both projects until DNS caches drain and source traffic drops to `0`:
     ```bash
     gcloud logging read 'resource.type="cloud_run_revision" AND resource.labels.service_name="shad"' \
       --project=<SOURCE_PROJECT> --limit=20 --format="table(timestamp,httpRequest.status)"
     ```
   - Remove old domain mapping and delete the retired service in the source organization:
     ```bash
     gcloud run services delete shad --project=<SOURCE_PROJECT> --region=<SOURCE_REGION>
     ```
