#!/usr/bin/env bash
set -Eeuo pipefail
source "$(dirname -- "${BASH_SOURCE[0]}")/common.sh"
load_release "$@"
lock_deployment
preflight
verify_candidate_release
healthcheck_slot
require_command nginx
require_command systemctl
[[ "${ILM_VERIFIED_FLOWS:-}" == "$ILM_RELEASE_COMMIT" ]] || die "Set ILM_VERIFIED_FLOWS to the full commit only after the documented candidate checks."
[[ -L "$ACTIVE_PROXY" ]] || die "The ILM proxy include must already be a managed symlink."
previous=$(readlink -f -- "$ACTIVE_PROXY")
[[ "$previous" == "$PROXY_DIR/revisions/"* && -f "$previous" ]] || die "Refusing to modify an unmanaged edge proxy include."
[[ -d "$PROXY_DIR/revisions" && ! -L "$PROXY_DIR/revisions" ]] || die "Missing dedicated proxy revisions directory."
nginx -t
candidate="$PROXY_DIR/revisions/$ILM_RELEASE_COMMIT-$ILM_SLOT-$(date -u +%Y%m%dT%H%M%SZ).conf"
[[ ! -e "$candidate" ]] || die "Proxy revision already exists."
printf 'proxy_pass http://127.0.0.1:%s;\n' "$ILM_LOCAL_PORT" > "$candidate"
restore_previous() {
    ln -s -- "$previous" "$ACTIVE_PROXY.restore"
    mv -Tf -- "$ACTIVE_PROXY.restore" "$ACTIVE_PROXY"
    nginx -t && systemctl reload nginx
}
route_pending=0
finish() {
    local status=$?
    trap - EXIT
    if (( route_pending )); then
        restore_previous || printf 'ILM: Automatic route recovery failed; inspect the ILM include and Nginx.\n' >&2
    fi
    exit "$status"
}
trap finish EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
# Atomically swap only the ILM include, while old Nginx workers still serve the old route.
ln -s -- "$candidate" "$ACTIVE_PROXY.next"
route_pending=1
mv -Tf -- "$ACTIVE_PROXY.next" "$ACTIVE_PROXY"
if ! nginx -t || ! systemctl reload nginx; then
    die "Candidate activation failed; recovering the previous route."
fi
# A graceful Nginx reload briefly leaves old workers serving the previous route.
# Retry transient HTTP errors while verifying the real TLS vhost locally.
host=${ILM_PUBLIC_URL#https://}
if ! curl --fail --silent --show-error --max-time 4 --retry 5 --retry-delay 1 --retry-max-time 12 --retry-connrefused --resolve "$host:443:127.0.0.1" "$ILM_PUBLIC_URL/api/health" >/dev/null; then
    die "Candidate TLS health check failed; recovering the previous route."
fi
printf '%s\n' "$previous" > "$STATE_DIR/previous-proxy.next"
mv -Tf -- "$STATE_DIR/previous-proxy.next" "$STATE_DIR/previous-proxy"
old_slot=$(active_slot)
printf '%s\n' "$old_slot" > "$STATE_DIR/previous-slot.next"
mv -Tf -- "$STATE_DIR/previous-slot.next" "$STATE_DIR/previous-slot"
printf '%s\n' "$ILM_SLOT" > "$STATE_DIR/active-slot.next"
mv -Tf -- "$STATE_DIR/active-slot.next" "$STATE_DIR/active-slot"
route_pending=0
printf 'ILM route activated. Previous containers remain available for rollback.\n'
