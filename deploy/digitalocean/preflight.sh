#!/usr/bin/env bash
set -Eeuo pipefail
source "$(dirname -- "${BASH_SOURCE[0]}")/common.sh"
load_release "$@"
preflight staging
printf 'ILM preflight passed. No containers, proxy settings or database schema changed.\n'
