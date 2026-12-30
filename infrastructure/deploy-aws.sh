#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
region=${AWS_REGION:-us-east-2}
stack=${TALENTFORGE_STACK:-TalentForge}
mode=${1:---all}
case "$mode" in
  --all|--plan|--changed) ;;
  *) echo "Use --all, --plan, or --changed." >&2; exit 2 ;;
esac

aws_tf() {
  if [ -n "${AWS_PROFILE:-}" ] || [ -z "${AWS_ACCESS_KEY_ID:-}" ]; then
    aws --profile "${AWS_PROFILE:-talentforge}" --region "$region" --no-cli-pager "$@"
  else
    aws --region "$region" --no-cli-pager "$@"
  fi
}

outputs=$(aws_tf cloudformation describe-stacks --stack-name "$stack" --query 'Stacks[0].Outputs' --output json)
output() { jq -er --arg key "$1" '.[] | select(.OutputKey == $key) | .OutputValue' <<< "$outputs"; }
instance=$(output InstanceId)
bucket=$(output ArtifactBucket)
pool=$(output UserPoolId)
client=$(output UserPoolClientId)
hostname=$(output Hostname)
auth_domain=$(output AuthDomain)
document=$(output ReleaseDocument)

cognito_api="https://cognito-idp.$region.amazonaws.com"
export VITE_COGNITO_USER_POOL_ID="$pool"
export VITE_COGNITO_ISSUER="$cognito_api/$pool"
export VITE_COGNITO_CLIENT_ID="$client"
export VITE_COGNITO_DOMAIN="$auth_domain"
export VITE_API_URL="https://api.$hostname"
export VITE_WEB_URL="https://app.$hostname"
export VITE_HOME_URL="https://$hostname/"
export VITE_FIREBASE_PROJECT_ID="" VITE_FIREBASE_API_KEY="" VITE_FIREBASE_AUTH_EMULATOR_URL=""

staging=$(mktemp -d)
trap 'rm -rf "$staging"' EXIT
node infrastructure/release-plan.mjs snapshot > "$staging/snapshot.json"

apps="backend landing web"
if [ "$mode" != "--all" ]; then
  key=deployments/current.json
  if [ "$(aws_tf s3api list-objects-v2 --bucket "$bucket" --prefix "$key" --max-keys 1 --no-paginate --query 'length(Contents || `[]`)' --output text)" -gt 0 ]; then
    aws_tf s3 cp "s3://$bucket/$key" "$staging/previous.json" --only-show-errors
  fi
  apps=$(node infrastructure/release-plan.mjs plan "$staging/snapshot.json" "$staging/previous.json")
fi
if [ "$mode" = "--plan" ]; then
  printf '%s\n' "$apps"
  exit 0
fi
if [ -z "$apps" ]; then
  echo "No app changes. Nothing to deploy."
  exit 0
fi

echo "Building: $apps"
read -r -a selected <<< "$apps"
filters=()
for app in "${selected[@]}"; do
  filters+=(--filter "@talentforge/$app")
done
pnpm build:packages
pnpm -r "${filters[@]}" type-check
pnpm -r "${filters[@]}" build

release="$(date -u +%Y%m%dT%H%M%SZ)-$(openssl rand -hex 3)"
mkdir -p "$staging/site" "$staging/deployment"
for app in "${selected[@]}"; do
  if [ "$app" = backend ]; then
    pnpm --filter @talentforge/backend --prod deploy --legacy "$staging/backend"
  else
    mkdir -p "$staging/site/$app"
    cp -R "apps/$app/dist/." "$staging/site/$app/"
  fi
done

node infrastructure/release-plan.mjs snapshot > "$staging/packaged.json"
if ! cmp -s "$staging/snapshot.json" "$staging/packaged.json"; then
  echo "Source files changed during the build. Run the release again." >&2
  exit 1
fi

jq --arg apps "$apps" 'with_entries(.key as $app | select($apps | split(" ") | index($app)))' \
  "$staging/snapshot.json" > "$staging/deployment/changes.json"
cp infrastructure/*.service infrastructure/*.timer infrastructure/install-release.sh \
  infrastructure/backup.sh infrastructure/release-plan.mjs "$staging/deployment/"
sed -e "s|__HOSTNAME__|$hostname|g" -e "s|__AUTH_DOMAIN__|$auth_domain|g" -e "s|__COGNITO_API__|$cognito_api|g" \
  infrastructure/Caddyfile > "$staging/deployment/Caddyfile"
cat > "$staging/deployment/runtime.env" <<CONFIG
NODE_ENV=production
APP_ORIGIN=https://app.$hostname
PORT=3001
HOST=127.0.0.1
TRUST_PROXY_HOPS=1
DATABASE_URL=postgresql://talentforge@localhost/talentforge?host=%2Fvar%2Frun%2Fpostgresql
COGNITO_USER_POOL_ID=$pool
COGNITO_CLIENT_ID=$client
ANALYSIS_MODE=bedrock
AWS_REGION=$region
BEDROCK_MODEL_ID=us.amazon.nova-micro-v1:0
BILLING_MODE=unavailable
ARTIFACT_BUCKET=$bucket
CONFIG

files=(site deployment)
if [ -d "$staging/backend" ]; then files+=(backend); fi
COPYFILE_DISABLE=1 tar --no-xattrs -czf "$staging/release.tgz" -C "$staging" "${files[@]}"
checksum=$(shasum -a 256 "$staging/release.tgz" | cut -d ' ' -f 1)
aws_tf s3 cp "$staging/release.tgz" "s3://$bucket/releases/$release.tgz" --only-show-errors

command_id=$(aws_tf ssm send-command --instance-ids "$instance" --document-name "$document" \
  --parameters "ReleaseId=$release,Checksum=$checksum" --comment "Install TalentForge $release" \
  --query 'Command.CommandId' --output text)
echo "Installing $release through Systems Manager ($command_id)."
if ! aws_tf ssm wait command-executed --command-id "$command_id" --instance-id "$instance"; then
  aws_tf ssm get-command-invocation --command-id "$command_id" --instance-id "$instance" --query '{Status:Status,Output:StandardOutputContent,Error:StandardErrorContent}'
  exit 1
fi
aws_tf ssm get-command-invocation --command-id "$command_id" --instance-id "$instance" --query 'StandardOutputContent' --output text
