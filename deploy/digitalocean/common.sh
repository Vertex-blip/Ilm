#!/usr/bin/env bash
# Shared, fail-closed deployment helpers. Never source the runtime secrets file.
set -Eeuo pipefail
umask 077
SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
REPO_DIR=$(CDPATH= cd -- "$SCRIPT_DIR/../.." && pwd)
STATE_DIR=/var/lib/ilm-deploy
PROXY_DIR=/etc/nginx/ilm-medrese
ACTIVE_PROXY="$PROXY_DIR/active-proxy.conf"

die() { printf 'ILM: %s\n' "$*" >&2; exit 1; }
require_command() { command -v "$1" >/dev/null || die "Missing required command: $1"; }

private_file() {
    [[ -f "$1" && ! -L "$1" ]] || die "Required private file is missing or a symlink."
    local mode
    mode=$(stat -c '%a' -- "$1")
    (( (8#$mode & 077) == 0 )) || die "Private input files must have mode 0600 or stricter."
}

load_release() {
    [[ $# -eq 1 && -f "$1" ]] || die "Usage: script.sh /absolute/path/release.env"
    [[ "$1" = /* ]] || die "Use an absolute manifest path."
    local line key value
    declare -A seen=()
    while IFS= read -r line || [[ -n "$line" ]]; do
        line=${line%$'\r'}
        [[ -z "$line" || "$line" == \#* ]] && continue
        [[ "$line" == *=* ]] || die "Malformed release manifest."
        key=${line%%=*}; value=${line#*=}
        case "$key" in
            ILM_SLOT|ILM_RELEASE_COMMIT|ILM_BACKEND_IMAGE|ILM_FRONTEND_IMAGE|ILM_RUNTIME_ENV|ILM_BACKUP_ATTESTATION|ILM_EXPECTED_DATABASE_ID|ILM_EXPECTED_DB_HOST|ILM_EXPECTED_DB_USER|ILM_PUBLIC_URL) ;;
            *) die "Unknown release manifest key." ;;
        esac
        [[ ! -v "seen[$key]" ]] || die "Duplicate release manifest key."
        seen[$key]=1
        printf -v "$key" '%s' "$value"
        export "$key"
    done < "$1"
    for key in ILM_SLOT ILM_RELEASE_COMMIT ILM_BACKEND_IMAGE ILM_FRONTEND_IMAGE ILM_RUNTIME_ENV ILM_BACKUP_ATTESTATION ILM_EXPECTED_DATABASE_ID ILM_EXPECTED_DB_HOST ILM_EXPECTED_DB_USER ILM_PUBLIC_URL; do
        [[ -n "${!key:-}" ]] || die "Missing required manifest key: $key"
    done
    case "$ILM_SLOT" in blue) ILM_LOCAL_PORT=18080 ;; green) ILM_LOCAL_PORT=18081 ;; *) die "Slot must be blue or green." ;; esac
    export ILM_LOCAL_PORT
    [[ "$ILM_RELEASE_COMMIT" =~ ^[a-f0-9]{40}$ ]] || die "Use the reviewed full Git commit SHA."
    [[ "$ILM_BACKEND_IMAGE" =~ ^(sha256:[a-f0-9]{64}|[a-zA-Z0-9][a-zA-Z0-9./:_-]*@sha256:[a-f0-9]{64})$ ]] || die "Backend image must use an immutable local image ID or registry digest."
    [[ "$ILM_FRONTEND_IMAGE" =~ ^(sha256:[a-f0-9]{64}|[a-zA-Z0-9][a-zA-Z0-9./:_-]*@sha256:[a-f0-9]{64})$ ]] || die "Frontend image must use an immutable local image ID or registry digest."
    [[ "$ILM_EXPECTED_DATABASE_ID" =~ ^[a-z0-9]{20}$ ]] || die "Expected Supabase reference must be independently verified."
    [[ "$ILM_EXPECTED_DB_HOST" == "db.$ILM_EXPECTED_DATABASE_ID.supabase.co" || "$ILM_EXPECTED_DB_HOST" =~ ^aws-[0-9]+-[a-z0-9-]+\.pooler\.supabase\.com$ ]] || die "Expected database host must be copied from the verified Supabase Connect screen."
    [[ "$ILM_EXPECTED_DB_USER" =~ ^[a-z_][a-z0-9_]*(\.[a-z0-9]{20})?$ ]] || die "Expected database username must be the verified existing/custom runtime role."
    [[ "$ILM_PUBLIC_URL" =~ ^https://[a-zA-Z0-9.-]+$ ]] || die "Public URL must be an HTTPS origin without a path or port."
    [[ "$ILM_PUBLIC_URL" != *example* && "$ILM_PUBLIC_URL" != *.vercel.app ]] || die "Set an independently controlled HTTPS domain."
    [[ "$ILM_RUNTIME_ENV" = /* && "$ILM_BACKUP_ATTESTATION" = /* ]] || die "Private input paths must be absolute."
    [[ "$(realpath -- "$ILM_RUNTIME_ENV")" != "$REPO_DIR/"* ]] || die "Keep runtime secrets outside this checkout."
    private_file "$ILM_RUNTIME_ENV"
    private_file "$ILM_BACKUP_ATTESTATION"
}

compose() {
    docker compose --project-name "ilm-$ILM_SLOT" --env-file /dev/null -f "$SCRIPT_DIR/compose.yml" "$@"
}

check_backup_gate() {
    local line key value source_id='' restore_id='' backup_hash='' backup_path='' restore_at='' migrations='' data=''
    while IFS= read -r line || [[ -n "$line" ]]; do
        line=${line%$'\r'}
        [[ -z "$line" || "$line" == \#* ]] && continue
        [[ "$line" == *=* ]] || die "Malformed backup attestation."
        key=${line%%=*}; value=${line#*=}
        case "$key" in
            SOURCE_DATABASE_ID) source_id=$value ;;
            RESTORE_DATABASE_ID) restore_id=$value ;;
            BACKUP_SHA256) backup_hash=$value ;;
            BACKUP_PATH) backup_path=$value ;;
            RESTORE_VERIFIED_AT) restore_at=$value ;;
            MIGRATION_HISTORY_VERIFIED) migrations=$value ;;
            DATA_AND_MEDIA_VERIFIED) data=$value ;;
            *) die "Unknown backup attestation key." ;;
        esac
    done < "$ILM_BACKUP_ATTESTATION"
    [[ "$source_id" == "$ILM_EXPECTED_DATABASE_ID" ]] || die "Backup belongs to a different/unverified database."
    [[ -n "$restore_id" && "$restore_id" != "$source_id" && "$restore_id" != *REPLACE* ]] || die "A separate restore drill is required."
    [[ "$backup_hash" =~ ^[a-f0-9]{64}$ ]] || die "Record the verified backup SHA256."
    [[ "$backup_path" = /* ]] || die "Record the absolute path to the verified backup archive."
    private_file "$backup_path"
    local actual_hash verified_at now
    actual_hash=$(sha256sum -- "$backup_path")
    [[ "${actual_hash%% *}" == "$backup_hash" ]] || die "Backup archive checksum does not match the restore evidence."
    [[ "$restore_at" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$ ]] || die "Record a UTC restore verification timestamp."
    verified_at=$(date -u -d "$restore_at" +%s) || die "Invalid restore timestamp."
    now=$(date -u +%s)
    (( verified_at <= now + 300 && verified_at >= now - 86400 )) || die "Use a backup and restore drill verified within the last 24 hours."
    (( $(stat -c '%Y' -- "$backup_path") >= now - 86400 )) || die "Backup archive is older than 24 hours."
    [[ "$migrations" == yes && "$data" == yes ]] || die "Migration history, records and media must pass restore verification."
}

validate_database_connection() {
    local db_url=$1 db_user=$2 host port database query pair name value sslmode='' sslrootcert=''
    # No userinfo, extra hosts, fragments, encoded hostnames or implicit ports.
    [[ "$db_url" =~ ^jdbc:postgresql://([a-z0-9.-]+):([0-9]+)/([a-zA-Z0-9_-]+)\?(.+)$ ]] || die "Use an explicit single-host PostgreSQL JDBC URL, port, database and TLS query."
    host=${BASH_REMATCH[1]}; port=${BASH_REMATCH[2]}; database=${BASH_REMATCH[3]}; query=${BASH_REMATCH[4]}
    [[ "$host" == "$ILM_EXPECTED_DB_HOST" && "$port" == 5432 && "$database" == postgres ]] || die "Runtime host/port/database differs from the verified Supabase session/direct connection."
    [[ "$db_user" == "$ILM_EXPECTED_DB_USER" ]] || die "Runtime database username differs from the verified role."
    if [[ "$host" == "db.$ILM_EXPECTED_DATABASE_ID.supabase.co" ]]; then
        [[ "$db_user" =~ ^[a-z_][a-z0-9_]*$ ]] || die "Direct connection must use the verified SQL role without pooler suffix."
    else
        [[ "$host" =~ ^aws-[0-9]+-[a-z0-9-]+\.pooler\.supabase\.com$ && "$db_user" =~ ^[a-z_][a-z0-9_]*\.$ILM_EXPECTED_DATABASE_ID$ ]] || die "Pooler hostname and role/project suffix must both match the verified project."
    fi
    [[ "$query" != \&* && "$query" != *\& && "$query" != *'&&'* ]] || die "Ambiguous JDBC query parameters."
    local -a pairs
    local -A parameters=()
    IFS='&' read -r -a pairs <<< "$query"
    for pair in "${pairs[@]}"; do
        [[ "$pair" == *=* ]] || die "Malformed JDBC query parameter."
        name=${pair%%=*}; value=${pair#*=}
        case "$name" in
            sslmode|sslrootcert|currentSchema|ApplicationName|connectTimeout|socketTimeout|tcpKeepAlive|prepareThreshold) ;;
            *) die "Unreviewed JDBC parameter; credentials and SSL overrides must not be embedded in the URL." ;;
        esac
        [[ ! -v "parameters[$name]" ]] || die "Duplicate JDBC query parameter."
        parameters[$name]=$value
        if [[ "$name" == sslrootcert ]]; then
            [[ "$value" == /app/certs/supabase-prod-ca-2021.crt ]] || die "JDBC may trust only the pinned application-scoped Supabase public CA."
        else
            [[ "$value" =~ ^[A-Za-z0-9._-]+$ ]] || die "Ambiguous or encoded JDBC parameter value."
        fi
        case "$name" in
            sslmode) sslmode=$value ;;
            sslrootcert) sslrootcert=$value ;;
            currentSchema) [[ "$value" == medrese ]] || die "Unexpected application schema." ;;
            connectTimeout|socketTimeout) [[ "$value" =~ ^[0-9]+$ ]] || die "Invalid JDBC timeout." ;;
            prepareThreshold) [[ "$value" =~ ^-?[0-9]+$ ]] || die "Invalid prepared-statement threshold." ;;
            tcpKeepAlive) [[ "$value" == true || "$value" == false ]] || die "Invalid JDBC keepalive setting." ;;
        esac
    done
    [[ "$sslmode" == verify-full && "$sslrootcert" == /app/certs/supabase-prod-ca-2021.crt ]] || die "Exactly one sslmode=verify-full and the pinned sslrootcert are required."
}

check_runtime() {
    local line key value db_url='' db_user='' db_password=''
    declare -A seen=()
    while IFS= read -r line || [[ -n "$line" ]]; do
        line=${line%$'\r'}
        [[ -z "$line" || "$line" == \#* ]] && continue
        [[ "$line" == *=* ]] || die "Malformed private runtime file."
        key=${line%%=*}; value=${line#*=}
        [[ "$key" =~ ^[A-Z_][A-Z0-9_]*$ ]] || die "Malformed runtime key."
        [[ ! -v "seen[$key]" ]] || die "Duplicate runtime key."
        seen[$key]=1
        case "$key" in
            DB_URL) db_url=$value ;;
            DB_USERNAME) db_user=$value ;;
            DB_PASSWORD) db_password=$value ;;
            SESSION_TIMEOUT|GROQ_API_KEY|GROQ_BASE_URL|GROQ_MODEL|GROQ_TIMEOUT_SECONDS|RESEND_API_KEY|RECOVERY_EMAIL_FROM|TWILIO_ACCOUNT_SID|TWILIO_AUTH_TOKEN|TWILIO_VERIFY_SERVICE_SID) ;;
            *) die "Unexpected runtime key; review it before allowing it through."
        esac
    done < "$ILM_RUNTIME_ENV"
    validate_database_connection "$db_url" "$db_user"
    [[ -n "$db_password" && "$db_password" != *REPLACE* ]] || die "Set the existing production database password privately."
    [[ "$db_url" != *REPLACE* && "$db_user" != *REPLACE* ]] || die "Runtime template has not been completed."
}

active_slot() { if [[ -f "$STATE_DIR/active-slot" ]]; then cat -- "$STATE_DIR/active-slot"; fi; }

lock_deployment() {
    [[ -d "$STATE_DIR" && ! -L "$STATE_DIR" ]] || die "Provision the dedicated ILM state directory first."
    exec 9>"$STATE_DIR/deploy.lock"
    flock -n 9 || die "Another ILM deployment is running."
}

healthcheck_slot() {
    local base="http://127.0.0.1:$ILM_LOCAL_PORT" status
    curl --fail --silent --show-error --max-time 8 -H 'X-Forwarded-Proto: https' "$base/api/health" >/dev/null
    curl --fail --silent --show-error --max-time 8 "$base/" >/dev/null
    status=$(curl --silent --show-error --max-time 8 -o /dev/null -w '%{http_code}' "$base/api/auth/me")
    [[ "$status" == 401 ]] || die "Anonymous protected endpoint did not return 401."
}

verified_image_id() {
    local reference=$1 image_id revision
    image_id=$(docker image inspect --format '{{.Id}}' "$reference") || die "Reviewed release image is not available locally."
    [[ "$image_id" =~ ^sha256:[a-f0-9]{64}$ ]] || die "Unexpected Docker image identity."
    if [[ "$reference" == sha256:* ]]; then
        [[ "$image_id" == "$reference" ]] || die "Local release image ID differs from the reviewed manifest."
    fi
    revision=$(docker image inspect --format '{{ index .Config.Labels "org.opencontainers.image.revision" }}' "$reference")
    [[ "$revision" == "$ILM_RELEASE_COMMIT" ]] || die "Image OCI revision label differs from the reviewed release commit."
    printf '%s\n' "$image_id"
}

prepare_release_images() {
    local service reference
    for service in backend frontend; do
        if [[ "$service" == backend ]]; then reference=$ILM_BACKEND_IMAGE; else reference=$ILM_FRONTEND_IMAGE; fi
        # Local content IDs never need a registry; pull only explicit repository digests.
        if [[ "$reference" != sha256:* ]]; then compose pull "$service"; fi
        verified_image_id "$reference" >/dev/null
    done
}

verify_candidate_release() {
    local service expected container actual expected_id actual_id revision
    for service in backend frontend; do
        if [[ "$service" == backend ]]; then expected=$ILM_BACKEND_IMAGE; else expected=$ILM_FRONTEND_IMAGE; fi
        expected_id=$(verified_image_id "$expected")
        container=$(compose ps --quiet "$service")
        [[ -n "$container" ]] || die "Candidate service is missing."
        actual=$(docker inspect --format '{{.Config.Image}}' "$container")
        [[ "$actual" == "$expected" ]] || die "Running candidate image differs from the reviewed release manifest."
        actual_id=$(docker inspect --format '{{.Image}}' "$container")
        [[ "$actual_id" == "$expected_id" ]] || die "Running candidate engine image ID differs from the verified release image."
        revision=$(docker inspect --format '{{ index .Config.Labels "org.opencontainers.image.revision" }}' "$container")
        [[ "$revision" == "$ILM_RELEASE_COMMIT" ]] || die "Running candidate OCI revision differs from the reviewed release commit."
        [[ "$(docker inspect --format '{{.State.Health.Status}}' "$container")" == healthy ]] || die "Candidate container is unhealthy."
    done
}

publish_candidate_assets() (
    # Called under the deployment lock. Never replaces/deletes an existing asset.
    local staging container='' file relative destination temporary
    staging=$(mktemp -d "$STATE_DIR/assets-import.XXXXXXXX")
    cleanup_asset_import() {
        local status=$?
        trap - EXIT
        if [[ "$container" =~ ^[a-f0-9]{64}$ ]]; then docker rm -- "$container" >/dev/null || true; fi
        # Only our newly created import directory is eligible for temporary-file cleanup.
        if [[ "$staging" == "$STATE_DIR/assets-import."* && -d "$staging" && ! -L "$staging" ]]; then
            find "$staging" -type f -delete
            find "$staging" -depth -type d -empty -delete
        fi
        exit "$status"
    }
    trap cleanup_asset_import EXIT
    container=$(docker create --network none --read-only --cap-drop ALL \
        --label org.ilm.asset-import=true "$ILM_FRONTEND_IMAGE")
    [[ "$container" =~ ^[a-f0-9]{64}$ ]] || die "Could not create the isolated asset-export container."
    # docker create/cp never starts the image's entrypoint or exposes a port.
    docker cp "$container:/usr/share/nginx/html/assets/." "$staging/"
    [[ -z "$(find "$staging" -type l -print -quit)" ]] || die "Asset export contains an unexpected symbolic link."
    [[ -n "$(find "$staging" -type f -print -quit)" ]] || die "Frontend image has no hashed assets."
    while IFS= read -r -d '' file; do
        relative=${file#"$staging/"}
        [[ "$relative" =~ ^[A-Za-z0-9_-]+-[A-Za-z0-9_-]{6,}\.[A-Za-z0-9.]+$ ]] || die "Asset is not a recognised immutable Vite filename."
        destination="$STATE_DIR/public/assets/$relative"
        [[ ! -L "$destination" ]] || die "Refusing an asset-store symbolic link."
        if [[ -e "$destination" ]]; then
            cmp --silent -- "$file" "$destination" || die "Hashed asset collision; refusing to overwrite an existing release file."
        else
            temporary="$destination.import.$$"
            [[ ! -e "$temporary" && ! -L "$temporary" ]] || die "Asset import temporary file already exists."
            install -m 0444 -- "$file" "$temporary"
            # Hard-link publication is atomic and refuses to replace an existing filename.
            ln -- "$temporary" "$destination"
            rm -- "$temporary"
        fi
    done < <(find "$staging" -type f -print0)
)

check_disk_capacity() {
    local docker_root target free_kib
    docker_root=$(docker info --format '{{.DockerRootDir}}')
    [[ "$docker_root" = /* && -d "$docker_root" ]] || die "Cannot verify Docker storage capacity."
    for target in "$docker_root" "$STATE_DIR"; do
        free_kib=$(df -Pk -- "$target" | awk 'NR == 2 {print $4}')
        [[ "$free_kib" =~ ^[0-9]+$ ]] && (( free_kib >= 5242880 )) || die "At least 5 GiB free disk is required on Docker and ILM state filesystems before pulling/staging."
    done
}

preflight() {
    local command version available current
    for command in docker curl stat realpath flock ss awk sha256sum date sort head df cmp find install mktemp ln rm; do require_command "$command"; done
    version=$(docker compose version --short)
    [[ "$(printf '%s\n' 2.30.0 "${version#v}" | sort -V | head -n1)" == 2.30.0 ]] || die "Docker Compose 2.30.0+ is required for literal secret env files."
    docker info >/dev/null 2>&1 || die "Docker daemon is unavailable."
    [[ -d "$STATE_DIR" && ! -L "$STATE_DIR" ]] || die "Create only the dedicated ILM state directory as documented."
    [[ -d "$STATE_DIR/public/assets" && ! -L "$STATE_DIR/public" && ! -L "$STATE_DIR/public/assets" ]] || die "Provision the dedicated append-only ILM assets directory first."
    check_backup_gate
    check_runtime
    compose config --quiet
    current=$(active_slot)
    [[ "$current" != "$ILM_SLOT" ]] || die "Refusing to replace the active slot; choose the other slot."
    if [[ "${1:-}" == staging ]]; then
        check_disk_capacity
        [[ -z "$(docker ps -aq --filter "label=com.docker.compose.project=ilm-$ILM_SLOT")" ]] || die "Candidate Compose project already exists; inspect it before reusing the inactive slot."
        [[ -z "$(ss -H -ltn "sport = :$ILM_LOCAL_PORT")" ]] || die "Candidate port is in use; inspect its owner, do not stop another workload."
        available=$(awk '/MemAvailable:/ {print $2}' /proc/meminfo)
        (( available >= 850000 )) || die "Less than 850MB available for staging; review memory before deployment."
    fi
}
