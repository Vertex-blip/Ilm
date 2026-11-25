#!/usr/bin/env bash
set -Eeuo pipefail
source "$(dirname -- "${BASH_SOURCE[0]}")/common.sh"
load_release "$@"
lock_deployment
preflight staging
# Only this inactive ILM project is created. Local IDs never contact a registry.
prepare_release_images
publish_candidate_assets
compose up --detach --wait --wait-timeout 180 --no-build --pull never
verify_candidate_release
healthcheck_slot
printf 'ILM %s candidate healthy at 127.0.0.1:%s. Public routing is unchanged.\n' "$ILM_SLOT" "$ILM_LOCAL_PORT"
printf 'Verify data, media, login/CSRF and Telegram on this candidate before activation.\n'
