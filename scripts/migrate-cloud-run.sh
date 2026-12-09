#!/usr/bin/env bash
# ==============================================================================
# SHAD — Cross-Organization Google Cloud Run Migration & Deployment Script
#
# Redeploys SHAD into a GCP project belonging to another Google Cloud
# Organization, handling Secret Manager provisioning, least-privilege runtime
# service accounts, container image promotion, and enterprise Organization
# Policy constraints (such as Domain Restricted Sharing blocking allUsers).
# ==============================================================================

set -euo pipefail

# Defaults tuned for SHAD (Gemini 4 Python Colorimetry + Kiln Restoration)
SERVICE_NAME="shad"
REGION="asia-southeast1"
TARGET_PROJECT=""
SOURCE_PROJECT=""
SOURCE_REGION=""
SOURCE_SERVICE=""
MODE="source"           # source | image
AUTH_MODE="auto"        # auto | public | iap | domain | no-invoker-iam-check | private
ALLOW_DOMAIN=""
INGRESS="all"           # all | internal | internal-and-cloud-load-balancing
SERVICE_ACCOUNT=""
CREATE_SA_NAME="shad-runner"
AR_REPO="shad"
BUILD_SERVICE_ACCOUNT=""

SECRET_NAME="shad-gemini-api-key"
SOURCE_SECRET_NAME=""
COPY_SECRET=false
SYNC_SECRET_FROM_ENV=false
USE_SECRET="auto"       # auto | true | false

MEMORY="1Gi"
CPU="1"
TIMEOUT="300"
CONCURRENCY="80"
MIN_INSTANCES="0"
MAX_INSTANCES="10"

MEMORY_SET=false
CPU_SET=false
TIMEOUT_SET=false
CONCURRENCY_SET=false
MIN_INSTANCES_SET=false
MAX_INSTANCES_SET=false

SKIP_APIS=false
SKIP_SMOKE_TEST=false
DRY_RUN=false

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

usage() {
  cat <<'EOF'
Usage:
  scripts/migrate-cloud-run.sh --target-project <PROJECT_ID> [options]

Required:
  --target-project <ID>          Destination GCP project ID in the target organization

Cross-Org Source Options (optional):
  --source-project <ID>          Source GCP project ID in the previous organization
                                 (mirrors resource limits, copies secret with --copy-secret,
                                 or promotes the deployed image with --mode image)
  --source-region <REGION>       Source Cloud Run region (defaults to --region)
  --source-service <NAME>        Source Cloud Run service name (defaults to --service)

Deployment & Build Options:
  --service <NAME>               Target Cloud Run service name (default: shad)
  --region <REGION>              Target GCP region (default: asia-southeast1)
  --mode <source|image>          'source' builds from local repo in target org (default);
                                 'image' copies existing image digest from --source-project
  --ar-repo <NAME>               Artifact Registry Docker repo in target project (default: shad)
  --service-account <EMAIL>      Use an existing runtime service account in target project
                                 (otherwise creates shad-runner@<TARGET_PROJECT>.iam.gserviceaccount.com)
  --build-service-account <RES>  Optional custom Cloud Build service account resource
                                 (projects/<PROJECT>/serviceAccounts/<EMAIL>)

Organization Policy & Access Options:
  --auth-mode <MODE>             How caller authentication is configured (default: auto):
                                   auto                 Deploy safely, try allUsers, fall back cleanly
                                                        if Domain Restricted Sharing blocks public IAM
                                   public               Require --allow-unauthenticated (allUsers)
                                   iap                  Enable Cloud Run Identity-Aware Proxy (--iap)
                                   domain               Grant roles/run.invoker to --allow-domain
                                   no-invoker-iam-check Disable Cloud Run Invoker IAM check (when org
                                                        blocks allUsers in IAM but allows public URLs)
                                   private              Keep IAM-authenticated access only
  --allow-domain <DOMAIN>        Google Workspace / Cloud Identity domain (e.g. example.org)
                                 for --auth-mode domain or --auth-mode iap
  --ingress <SETTING>            all | internal | internal-and-cloud-load-balancing (default: all)

Secret Manager Options (GEMINI_API_KEY):
  --secret-name <NAME>           Secret name in target project (default: shad-gemini-api-key)
  --source-secret-name <NAME>    Secret name in source project (defaults to --secret-name)
  --copy-secret                  Copy latest secret version from --source-project to --target-project
  --sync-secret-from-env         Write local $GEMINI_API_KEY env var into target Secret Manager
  --no-secret                    Do not mount GEMINI_API_KEY from Secret Manager (in-app BYOK mode)

Scaling & Resource Options:
  --memory <SIZE>                Container memory limit (default: 1Gi)
  --cpu <COUNT>                  Container vCPU allocation (default: 1)
  --timeout <SECONDS>            Request timeout in seconds (default: 300)
  --concurrency <N>              Max concurrent requests per instance (default: 80)
  --min-instances <N>            Minimum warm instances (default: 0)
  --max-instances <N>            Maximum auto-scaled instances (default: 10)

Execution Flags:
  --skip-apis                    Skip enabling GCP APIs in target project
  --skip-smoke-test              Skip post-deploy /api/status verification
  --dry-run                      Print planned gcloud commands without executing changes
  -h, --help                     Show this help message

Examples:
  # 1. Fresh source deploy into a new org project (auto-detects org policy constraints)
  scripts/migrate-cloud-run.sh --target-project shad-prod-neworg

  # 2. Migrate from old org project, mirroring config + copying GEMINI_API_KEY secret
  scripts/migrate-cloud-run.sh \
    --source-project shad-oldorg \
    --target-project shad-neworg \
    --copy-secret

  # 3. Deploy to an enterprise org enforcing Domain Restricted Sharing via Cloud Run IAP
  scripts/migrate-cloud-run.sh \
    --target-project shad-enterprise \
    --auth-mode iap \
    --allow-domain heritage.example.org
EOF
}

log()  { printf '\033[1;34m[shad-migrate]\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33m[shad-migrate WARN]\033[0m %s\n' "$*" >&2; }
err()  { printf '\033[1;31m[shad-migrate ERROR]\033[0m %s\n' "$*" >&2; exit 1; }

run_cmd() {
  if [[ "$DRY_RUN" == "true" ]]; then
    printf '  \033[2m[dry-run]\033[0m '
    printf '%q ' "$@"
    printf '\n'
    return 0
  fi
  "$@"
}

# Parse CLI flags
while [[ $# -gt 0 ]]; do
  case "$1" in
    --target-project)        TARGET_PROJECT="${2:-}"; shift 2 ;;
    --source-project)        SOURCE_PROJECT="${2:-}"; shift 2 ;;
    --source-region)         SOURCE_REGION="${2:-}"; shift 2 ;;
    --source-service)        SOURCE_SERVICE="${2:-}"; shift 2 ;;
    --service)               SERVICE_NAME="${2:-}"; shift 2 ;;
    --region)                REGION="${2:-}"; shift 2 ;;
    --mode)                  MODE="${2:-}"; shift 2 ;;
    --ar-repo)               AR_REPO="${2:-}"; shift 2 ;;
    --service-account)       SERVICE_ACCOUNT="${2:-}"; shift 2 ;;
    --build-service-account) BUILD_SERVICE_ACCOUNT="${2:-}"; shift 2 ;;
    --auth-mode)             AUTH_MODE="${2:-}"; shift 2 ;;
    --allow-domain)          ALLOW_DOMAIN="${2:-}"; shift 2 ;;
    --ingress)               INGRESS="${2:-}"; shift 2 ;;
    --secret-name)           SECRET_NAME="${2:-}"; shift 2 ;;
    --source-secret-name)    SOURCE_SECRET_NAME="${2:-}"; shift 2 ;;
    --copy-secret)           COPY_SECRET=true; USE_SECRET="true"; shift ;;
    --sync-secret-from-env)  SYNC_SECRET_FROM_ENV=true; USE_SECRET="true"; shift ;;
    --no-secret)             USE_SECRET="false"; shift ;;
    --memory)                MEMORY="${2:-}"; MEMORY_SET=true; shift 2 ;;
    --cpu)                   CPU="${2:-}"; CPU_SET=true; shift 2 ;;
    --timeout)               TIMEOUT="${2:-}"; TIMEOUT_SET=true; shift 2 ;;
    --concurrency)           CONCURRENCY="${2:-}"; CONCURRENCY_SET=true; shift 2 ;;
    --min-instances)         MIN_INSTANCES="${2:-}"; MIN_INSTANCES_SET=true; shift 2 ;;
    --max-instances)         MAX_INSTANCES="${2:-}"; MAX_INSTANCES_SET=true; shift 2 ;;
    --skip-apis)             SKIP_APIS=true; shift ;;
    --skip-smoke-test)       SKIP_SMOKE_TEST=true; shift ;;
    --dry-run)               DRY_RUN=true; shift ;;
    -h|--help)               usage; exit 0 ;;
    *)                       err "Unknown argument: $1 (run with --help for usage)" ;;
  esac
done

# Validate arguments
[[ -n "$TARGET_PROJECT" ]] || err "--target-project <PROJECT_ID> is required."
command -v gcloud >/dev/null 2>&1 || err "gcloud CLI is not installed or not on PATH."
command -v jq >/dev/null 2>&1 || err "jq is required to parse Cloud Run service metadata."

# Override any stale [billing] quota_project in ~/.config/gcloud so GCS source
# uploads bill quota against the active target project rather than a retired one.
export CLOUDSDK_BILLING_QUOTA_PROJECT="$TARGET_PROJECT"

case "$MODE" in
  source|image) ;;
  *) err "Invalid --mode '$MODE'. Expected 'source' or 'image'." ;;
esac

case "$AUTH_MODE" in
  auto|public|iap|domain|no-invoker-iam-check|private) ;;
  *) err "Invalid --auth-mode '$AUTH_MODE'. Expected auto, public, iap, domain, no-invoker-iam-check, or private." ;;
esac

case "$INGRESS" in
  all|internal|internal-and-cloud-load-balancing) ;;
  *) err "Invalid --ingress '$INGRESS'. Expected all, internal, or internal-and-cloud-load-balancing." ;;
esac

if [[ "$MODE" == "image" && -z "$SOURCE_PROJECT" ]]; then
  err "--mode image requires --source-project <PROJECT_ID>."
fi

if [[ "$COPY_SECRET" == "true" && -z "$SOURCE_PROJECT" ]]; then
  err "--copy-secret requires --source-project <PROJECT_ID>."
fi

if [[ "$COPY_SECRET" == "true" && "$SYNC_SECRET_FROM_ENV" == "true" ]]; then
  err "Choose either --copy-secret or --sync-secret-from-env, not both."
fi

if [[ "$SYNC_SECRET_FROM_ENV" == "true" && -z "${GEMINI_API_KEY:-}" && "$DRY_RUN" != "true" ]]; then
  err "--sync-secret-from-env was set, but \$GEMINI_API_KEY is empty in the current environment."
fi

if [[ "$AUTH_MODE" == "domain" && -z "$ALLOW_DOMAIN" ]]; then
  err "--auth-mode domain requires --allow-domain <DOMAIN> (e.g. example.org)."
fi

SOURCE_REGION="${SOURCE_REGION:-$REGION}"
SOURCE_SERVICE="${SOURCE_SERVICE:-$SERVICE_NAME}"
SOURCE_SECRET_NAME="${SOURCE_SECRET_NAME:-$SECRET_NAME}"

# Verify active gcloud authentication when not in --dry-run
if [[ "$DRY_RUN" != "true" ]]; then
  ACTIVE_ACCOUNT="$(gcloud auth list --filter=status:ACTIVE --format='value(account)' 2>/dev/null | head -n 1 || true)"
  if [[ -z "$ACTIVE_ACCOUNT" ]]; then
    err "No active gcloud account found. Run 'gcloud auth login' first."
  fi
  log "Authenticated as: ${ACTIVE_ACCOUNT}"
fi

log "Target project: ${TARGET_PROJECT} | Service: ${SERVICE_NAME} | Region: ${REGION} | Mode: ${MODE} | Auth: ${AUTH_MODE}"

# ------------------------------------------------------------------------------
# Step 1: Inspect source Cloud Run service (if --source-project is provided)
# ------------------------------------------------------------------------------
SOURCE_IMAGE=""
if [[ -n "$SOURCE_PROJECT" ]]; then
  log "Inspecting source service '${SOURCE_SERVICE}' in ${SOURCE_PROJECT} (${SOURCE_REGION})..."
  if [[ "$DRY_RUN" == "true" ]]; then
    printf '  \033[2m[dry-run]\033[0m gcloud run services describe %q --project=%q --region=%q --format=json\n' \
      "$SOURCE_SERVICE" "$SOURCE_PROJECT" "$SOURCE_REGION"
    SOURCE_IMAGE="${SOURCE_REGION}-docker.pkg.dev/${SOURCE_PROJECT}/cloud-run-source-deploy/${SOURCE_SERVICE}@sha256:0000000000000000000000000000000000000000000000000000000000000000"
  else
    SOURCE_JSON="$(gcloud run services describe "$SOURCE_SERVICE" \
      --project="$SOURCE_PROJECT" \
      --region="$SOURCE_REGION" \
      --format=json)"
    SOURCE_IMAGE="$(jq -r '.spec.template.spec.containers[0].image // empty' <<<"$SOURCE_JSON")"
    [[ "$MEMORY_SET" == "true" ]]        || MEMORY="$(jq -r --arg d "$MEMORY" '.spec.template.spec.containers[0].resources.limits.memory // $d' <<<"$SOURCE_JSON")"
    [[ "$CPU_SET" == "true" ]]           || CPU="$(jq -r --arg d "$CPU" '.spec.template.spec.containers[0].resources.limits.cpu // $d' <<<"$SOURCE_JSON")"
    [[ "$TIMEOUT_SET" == "true" ]]       || TIMEOUT="$(jq -r --arg d "$TIMEOUT" '.spec.template.spec.timeoutSeconds // $d' <<<"$SOURCE_JSON")"
    [[ "$CONCURRENCY_SET" == "true" ]]   || CONCURRENCY="$(jq -r --arg d "$CONCURRENCY" '.spec.template.spec.containerConcurrency // $d' <<<"$SOURCE_JSON")"
    [[ "$MIN_INSTANCES_SET" == "true" ]] || MIN_INSTANCES="$(jq -r --arg d "$MIN_INSTANCES" '.spec.template.metadata.annotations["autoscaling.knative.dev/minScale"] // $d' <<<"$SOURCE_JSON")"
    [[ "$MAX_INSTANCES_SET" == "true" ]] || MAX_INSTANCES="$(jq -r --arg d "$MAX_INSTANCES" '.spec.template.metadata.annotations["autoscaling.knative.dev/maxScale"] // $d' <<<"$SOURCE_JSON")"
    log "Mirrored config -> cpu=${CPU}, memory=${MEMORY}, timeout=${TIMEOUT}s, concurrency=${CONCURRENCY}, scale=${MIN_INSTANCES}..${MAX_INSTANCES}"
  fi
fi

# ------------------------------------------------------------------------------
# Step 2: Enable required APIs in the target organization's project
# ------------------------------------------------------------------------------
if [[ "$SKIP_APIS" != "true" ]]; then
  APIS=(
    "run.googleapis.com"
    "artifactregistry.googleapis.com"
    "cloudbuild.googleapis.com"
    "secretmanager.googleapis.com"
    "iam.googleapis.com"
  )
  if [[ "$AUTH_MODE" == "iap" ]]; then
    APIS+=("iap.googleapis.com")
  fi
  log "Enabling required APIs in target project '${TARGET_PROJECT}'..."
  run_cmd gcloud services enable "${APIS[@]}" --project="$TARGET_PROJECT"
fi

# ------------------------------------------------------------------------------
# Step 3: Ensure a dedicated least-privilege runtime service account
# (Avoids relying on the Default Compute SA, which many org policies disable)
# ------------------------------------------------------------------------------
if [[ -z "$SERVICE_ACCOUNT" ]]; then
  SERVICE_ACCOUNT="${CREATE_SA_NAME}@${TARGET_PROJECT}.iam.gserviceaccount.com"
  log "Ensuring dedicated runtime service account '${SERVICE_ACCOUNT}'..."
  if [[ "$DRY_RUN" == "true" ]]; then
    run_cmd gcloud iam service-accounts create "$CREATE_SA_NAME" \
      --display-name="SHAD Cloud Run Runtime" \
      --project="$TARGET_PROJECT"
  else
    if ! gcloud iam service-accounts describe "$SERVICE_ACCOUNT" --project="$TARGET_PROJECT" >/dev/null 2>&1; then
      if ! gcloud iam service-accounts create "$CREATE_SA_NAME" \
        --display-name="SHAD Cloud Run Runtime" \
        --project="$TARGET_PROJECT"; then
        err "Failed to create runtime service account (target org may enforce constraints/iam.disableServiceAccountCreation). Re-run with --service-account <EXISTING_SA_EMAIL>."
      fi
    else
      log "Service account '${SERVICE_ACCOUNT}' already exists."
    fi
  fi
else
  log "Using pre-existing runtime service account: ${SERVICE_ACCOUNT}"
fi

# ------------------------------------------------------------------------------
# Step 4: Configure GEMINI_API_KEY in target Secret Manager (if applicable)
# ------------------------------------------------------------------------------
MOUNT_SECRET=false

ensure_target_secret_exists() {
  if [[ "$DRY_RUN" == "true" ]]; then
    run_cmd gcloud secrets create "$SECRET_NAME" \
      --replication-policy="automatic" \
      --project="$TARGET_PROJECT"
    return 0
  fi
  if ! gcloud secrets describe "$SECRET_NAME" --project="$TARGET_PROJECT" >/dev/null 2>&1; then
    gcloud secrets create "$SECRET_NAME" \
      --replication-policy="automatic" \
      --project="$TARGET_PROJECT"
  fi
}

if [[ "$USE_SECRET" != "false" ]]; then
  if [[ "$COPY_SECRET" == "true" ]]; then
    log "Copying latest secret '${SOURCE_SECRET_NAME}' (${SOURCE_PROJECT}) -> '${SECRET_NAME}' (${TARGET_PROJECT})..."
    ensure_target_secret_exists
    if [[ "$DRY_RUN" == "true" ]]; then
      printf '  \033[2m[dry-run]\033[0m gcloud secrets versions access latest --secret=%q --project=%q | gcloud secrets versions add %q --data-file=- --project=%q\n' \
        "$SOURCE_SECRET_NAME" "$SOURCE_PROJECT" "$SECRET_NAME" "$TARGET_PROJECT"
    else
      gcloud secrets versions access latest \
        --secret="$SOURCE_SECRET_NAME" \
        --project="$SOURCE_PROJECT" | \
        gcloud secrets versions add "$SECRET_NAME" \
          --data-file=- \
          --project="$TARGET_PROJECT" >/dev/null
    fi
    MOUNT_SECRET=true
  elif [[ "$SYNC_SECRET_FROM_ENV" == "true" ]]; then
    log "Syncing \$GEMINI_API_KEY into target Secret Manager secret '${SECRET_NAME}'..."
    ensure_target_secret_exists
    if [[ "$DRY_RUN" == "true" ]]; then
      printf '  \033[2m[dry-run]\033[0m printf %%s "$GEMINI_API_KEY" | gcloud secrets versions add %q --data-file=- --project=%q\n' \
        "$SECRET_NAME" "$TARGET_PROJECT"
    else
      printf '%s' "$GEMINI_API_KEY" | gcloud secrets versions add "$SECRET_NAME" \
        --data-file=- \
        --project="$TARGET_PROJECT" >/dev/null
    fi
    MOUNT_SECRET=true
  elif [[ "$USE_SECRET" == "auto" ]]; then
    if [[ "$DRY_RUN" == "true" ]]; then
      log "Secret mode 'auto': if '${SECRET_NAME}' exists in '${TARGET_PROJECT}', it will be mounted; otherwise SHAD deploys in BYOK modal mode."
    elif gcloud secrets describe "$SECRET_NAME" --project="$TARGET_PROJECT" >/dev/null 2>&1; then
      log "Found existing secret '${SECRET_NAME}' in '${TARGET_PROJECT}'; will mount as GEMINI_API_KEY."
      MOUNT_SECRET=true
    else
      log "No '${SECRET_NAME}' secret found in '${TARGET_PROJECT}'; deploying without server-side key (users can supply keys via in-app modal, or re-run with --sync-secret-from-env / --copy-secret)."
    fi
  fi

  if [[ "$MOUNT_SECRET" == "true" ]]; then
    log "Granting Secret Manager accessor role on '${SECRET_NAME}' to '${SERVICE_ACCOUNT}'..."
    run_cmd gcloud secrets add-iam-policy-binding "$SECRET_NAME" \
      --project="$TARGET_PROJECT" \
      --member="serviceAccount:${SERVICE_ACCOUNT}" \
      --role="roles/secretmanager.secretAccessor" \
      --quiet \
      --format=none
  fi
fi

# ------------------------------------------------------------------------------
# Step 5: Promote container image across orgs (only when --mode image)
# ------------------------------------------------------------------------------
TARGET_IMAGE=""
if [[ "$MODE" == "image" ]]; then
  [[ -n "$SOURCE_IMAGE" ]] || err "Could not determine container image from source service '${SOURCE_SERVICE}'."
  log "Ensuring Artifact Registry Docker repository '${AR_REPO}' in '${TARGET_PROJECT}' (${REGION})..."
  if [[ "$DRY_RUN" == "true" ]]; then
    run_cmd gcloud artifacts repositories create "$AR_REPO" \
      --repository-format=docker \
      --location="$REGION" \
      --description="SHAD Cloud Run container images" \
      --project="$TARGET_PROJECT"
  else
    if ! gcloud artifacts repositories describe "$AR_REPO" --location="$REGION" --project="$TARGET_PROJECT" >/dev/null 2>&1; then
      gcloud artifacts repositories create "$AR_REPO" \
        --repository-format=docker \
        --location="$REGION" \
        --description="SHAD Cloud Run container images" \
        --project="$TARGET_PROJECT"
    fi
  fi

  IMAGE_TAG="$(date -u +%Y%m%d-%H%M%S)"
  TARGET_IMAGE="${REGION}-docker.pkg.dev/${TARGET_PROJECT}/${AR_REPO}/${SERVICE_NAME}:${IMAGE_TAG}"
  log "Copying image across organizations: ${SOURCE_IMAGE} -> ${TARGET_IMAGE}..."

  if [[ "$DRY_RUN" == "true" ]]; then
    printf '  \033[2m[dry-run]\033[0m gcloud auth configure-docker %q --quiet\n' "${REGION}-docker.pkg.dev"
    printf '  \033[2m[dry-run]\033[0m docker buildx imagetools create -t %q %q\n' "$TARGET_IMAGE" "$SOURCE_IMAGE"
  else
    SOURCE_REGISTRY="${SOURCE_IMAGE%%/*}"
    gcloud auth configure-docker "${SOURCE_REGISTRY},${REGION}-docker.pkg.dev" --quiet
    if command -v crane >/dev/null 2>&1; then
      crane copy "$SOURCE_IMAGE" "$TARGET_IMAGE"
    elif docker buildx version >/dev/null 2>&1; then
      docker buildx imagetools create -t "$TARGET_IMAGE" "$SOURCE_IMAGE"
    elif command -v docker >/dev/null 2>&1; then
      docker pull "$SOURCE_IMAGE"
      docker tag "$SOURCE_IMAGE" "$TARGET_IMAGE"
      docker push "$TARGET_IMAGE"
    else
      err "Neither 'crane' nor 'docker' is installed to copy container images. Use '--mode source' instead to build via Cloud Build."
    fi
  fi
fi

# ------------------------------------------------------------------------------
# Step 6: Deploy Cloud Run service into the target organization's project
# ------------------------------------------------------------------------------
DEPLOY_ARGS=(
  run deploy "$SERVICE_NAME"
  --project="$TARGET_PROJECT"
  --region="$REGION"
  --service-account="$SERVICE_ACCOUNT"
  --ingress="$INGRESS"
  --memory="$MEMORY"
  --cpu="$CPU"
  --timeout="$TIMEOUT"
  --concurrency="$CONCURRENCY"
  --min-instances="$MIN_INSTANCES"
  --max-instances="$MAX_INSTANCES"
  --port=8080
  --quiet
)

if [[ "$MODE" == "source" ]]; then
  DEPLOY_ARGS+=(--source="$REPO_ROOT")
  if [[ -n "$BUILD_SERVICE_ACCOUNT" ]]; then
    DEPLOY_ARGS+=(--build-service-account="$BUILD_SERVICE_ACCOUNT")
  fi
else
  DEPLOY_ARGS+=(--image="$TARGET_IMAGE")
fi

if [[ "$MOUNT_SECRET" == "true" ]]; then
  DEPLOY_ARGS+=(--set-secrets="GEMINI_API_KEY=${SECRET_NAME}:latest")
fi

# Configure authentication flags according to --auth-mode
case "$AUTH_MODE" in
  public)
    DEPLOY_ARGS+=(--allow-unauthenticated)
    ;;
  iap)
    DEPLOY_ARGS+=(--no-allow-unauthenticated --iap)
    ;;
  no-invoker-iam-check)
    DEPLOY_ARGS+=(--no-invoker-iam-check)
    ;;
  auto|domain|private)
    # Deploy revision cleanly first without allUsers so Domain Restricted Sharing
    # never aborts the deployment command mid-way.
    DEPLOY_ARGS+=(--no-allow-unauthenticated)
    ;;
esac

log "Deploying Cloud Run service '${SERVICE_NAME}' to '${TARGET_PROJECT}' (${REGION})..."
run_cmd gcloud "${DEPLOY_ARGS[@]}"

# ------------------------------------------------------------------------------
# Step 7: Apply post-deploy caller IAM / Organization Policy handling
# ------------------------------------------------------------------------------
PUBLIC_ENABLED=false
case "$AUTH_MODE" in
  public|no-invoker-iam-check)
    PUBLIC_ENABLED=true
    ;;
  auto)
    log "Attempting to enable public unauthenticated access (allUsers -> roles/run.invoker)..."
    if [[ "$DRY_RUN" == "true" ]]; then
      run_cmd gcloud run services add-iam-policy-binding "$SERVICE_NAME" \
        --project="$TARGET_PROJECT" \
        --region="$REGION" \
        --member="allUsers" \
        --role="roles/run.invoker"
      PUBLIC_ENABLED=true
    else
      if POLICY_ERR="$(gcloud run services add-iam-policy-binding "$SERVICE_NAME" \
        --project="$TARGET_PROJECT" \
        --region="$REGION" \
        --member="allUsers" \
        --role="roles/run.invoker" \
        --quiet 2>&1)"; then
        log "Public access enabled (allUsers granted roles/run.invoker)."
        PUBLIC_ENABLED=true
      else
        warn "Target organization policy blocked 'allUsers' on roles/run.invoker (likely constraints/iam.allowedPolicyMemberDomains)."
        warn "gcloud message: ${POLICY_ERR}"
        cat >&2 <<EOF

  The service revision IS live and healthy, with IAM authentication enforced.
  Choose one of these enterprise-compatible options in the target organization:

    Option A (Org-authenticated browser access via Cloud Run IAP):
      scripts/migrate-cloud-run.sh --target-project ${TARGET_PROJECT} --region ${REGION} --auth-mode iap --allow-domain <YOUR_DOMAIN>

    Option B (Grant direct invoker access to your Workspace/Cloud Identity domain):
      scripts/migrate-cloud-run.sh --target-project ${TARGET_PROJECT} --region ${REGION} --auth-mode domain --allow-domain <YOUR_DOMAIN>

    Option C (Public web app without allUsers IAM binding, if constraints/run.managed.requireInvokerIam is not enforced):
      scripts/migrate-cloud-run.sh --target-project ${TARGET_PROJECT} --region ${REGION} --auth-mode no-invoker-iam-check

EOF
      fi
    fi
    ;;
  domain)
    log "Granting roles/run.invoker to domain:${ALLOW_DOMAIN}..."
    run_cmd gcloud run services add-iam-policy-binding "$SERVICE_NAME" \
      --project="$TARGET_PROJECT" \
      --region="$REGION" \
      --member="domain:${ALLOW_DOMAIN}" \
      --role="roles/run.invoker" \
      --quiet
    ;;
  iap)
    if [[ -n "$ALLOW_DOMAIN" ]]; then
      log "Granting Cloud Run IAP access (roles/iap.httpsResourceAccessor) to domain:${ALLOW_DOMAIN}..."
      run_cmd gcloud iap web add-iam-policy-binding \
        --project="$TARGET_PROJECT" \
        --resource-type=cloud-run \
        --region="$REGION" \
        --service="$SERVICE_NAME" \
        --member="domain:${ALLOW_DOMAIN}" \
        --role="roles/iap.httpsResourceAccessor" \
        --quiet
    else
      log "IAP enabled on '${SERVICE_NAME}'. Grant users/groups 'roles/iap.httpsResourceAccessor' (or pass --allow-domain <DOMAIN>)."
    fi
    ;;
  private)
    log "Private IAM mode selected; caller must present a valid IAM identity token with roles/run.invoker."
    ;;
esac

# ------------------------------------------------------------------------------
# Step 8: Retrieve deployed URL and run /api/status smoke verification
# ------------------------------------------------------------------------------
if [[ "$DRY_RUN" == "true" ]]; then
  log "Dry-run complete. No resources were modified."
  exit 0
fi

SERVICE_URL="$(gcloud run services describe "$SERVICE_NAME" \
  --project="$TARGET_PROJECT" \
  --region="$REGION" \
  --format='value(status.url)')"

log "Service URL: ${SERVICE_URL}"

if [[ "$SKIP_SMOKE_TEST" != "true" ]] && command -v curl >/dev/null 2>&1; then
  log "Running smoke check against ${SERVICE_URL}/api/status..."
  CURL_HEADERS=()
  if [[ "$PUBLIC_ENABLED" != "true" ]]; then
    ID_TOKEN="$(gcloud auth print-identity-token 2>/dev/null || true)"
    if [[ -n "$ID_TOKEN" ]]; then
      CURL_HEADERS=(-H "Authorization: Bearer ${ID_TOKEN}")
    fi
  fi

  if STATUS_BODY="$(curl -fsSL --max-time 20 ${CURL_HEADERS[@]+"${CURL_HEADERS[@]}"} "${SERVICE_URL}/api/status" 2>&1)"; then
    log "Smoke check passed: ${STATUS_BODY}"
  else
    warn "Smoke check did not return HTTP 200 (this is expected if --ingress internal or IAP interactive sign-in is active): ${STATUS_BODY}"
  fi
fi

log "Migration/deployment to '${TARGET_PROJECT}' finished."
