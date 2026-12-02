#!/usr/bin/env bash
# Wrapper kompatibilitas — mendelegasikan ke scripts/setup-vm.sh (Lima / Ubuntu 22.04 LTS VM)
set -euo pipefail
exec bash "$(dirname "$0")/setup-vm.sh" "$@"
