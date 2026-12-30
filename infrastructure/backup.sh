#!/usr/bin/env bash
set -euo pipefail

umask 077
backup=$(mktemp)
trap 'rm -f "$backup"' EXIT
runuser -u postgres -- pg_dump --format=custom talentforge > "$backup"
aws s3 cp "$backup" "s3://${ARTIFACT_BUCKET:?}/backups/talentforge-$(date -u +%Y%m%d).dump" --only-show-errors
