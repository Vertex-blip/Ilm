#!/usr/bin/env bash
# Roll back routing only. Never restores, rewrites or deletes the database.
set -Eeuo pipefail
source "$(dirname -- "${BASH_SOURCE[0]}")/common.sh"
lock_deployment
require_command nginx
require_command systemctl
[[ -f "$STATE_DIR/previous-proxy" && -L "$ACTIVE_PROXY" ]] || die "No managed previous route recorded."
previous=$(cat -- "$STATE_DIR/previous-proxy")
current=$(readlink -f -- "$ACTIVE_PROXY")
[[ "$previous" == "$PROXY_DIR/revisions/"* && -f "$previous" ]] || die "Previous route is not an ILM revision."
[[ "$current" == "$PROXY_DIR/revisions/"* && -f "$current" ]] || die "Current route is not an ILM revision."
target_slot=$(cat -- "$STATE_DIR/previous-slot")
case "$target_slot" in blue) ILM_LOCAL_PORT=18080 ;; green) ILM_LOCAL_PORT=18081 ;; '') die "Previous route is maintenance; restore it manually if intended." ;; *) die "Invalid previous slot." ;; esac
healthcheck_slot
nginx -t
ln -s -- "$previous" "$ACTIVE_PROXY.next"
mv -Tf -- "$ACTIVE_PROXY.next" "$ACTIVE_PROXY"
if ! nginx -t || ! systemctl reload nginx; then
    ln -s -- "$current" "$ACTIVE_PROXY.restore"
    mv -Tf -- "$ACTIVE_PROXY.restore" "$ACTIVE_PROXY"
    nginx -t && systemctl reload nginx
    die "Rollback reload failed; current include restored. Inspect Nginx."
fi
printf '%s\n' "$target_slot" > "$STATE_DIR/active-slot.next"
mv -Tf -- "$STATE_DIR/active-slot.next" "$STATE_DIR/active-slot"
printf 'Previous healthy ILM route restored. Database and containers were not changed.\n'
