#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
profile=${AWS_PROFILE:-talentforge}
region=${AWS_REGION:-us-east-2}
stack=${TALENTFORGE_STACK:-TalentForge}
aws_tf() { aws --profile "$profile" --region "$region" --no-cli-pager "$@"; }

outputs=$(aws_tf cloudformation describe-stacks --stack-name "$stack" --query 'Stacks[0].Outputs' --output json)
output() { jq -er --arg key "$1" '.[] | select(.OutputKey == $key) | .OutputValue' <<< "$outputs"; }
instance=$(output InstanceId)
bucket=$(output ArtifactBucket)
pool=$(output UserPoolId)
client=$(output UserPoolClientId)
hostname=$(output Hostname)
auth_domain=$(output AuthDomain)

cognito_api="https://cognito-idp.$region.amazonaws.com"
export VITE_COGNITO_USER_POOL_ID="$pool"
export VITE_COGNITO_ISSUER="$cognito_api/$pool"
export VITE_COGNITO_CLIENT_ID="$client"
export VITE_COGNITO_DOMAIN="$auth_domain"
export VITE_API_URL="https://api.$hostname"
export VITE_WEB_URL="https://app.$hostname"
export VITE_HOME_URL="https://$hostname/"
pnpm build

staging=$(mktemp -d)
trap 'rm -rf "$staging"' EXIT
release="$(date -u +%Y%m%dT%H%M%SZ)-$(openssl rand -hex 3)"
pnpm --filter @talentforge/backend --prod deploy --legacy "$staging/backend"
mkdir -p "$staging/site/landing" "$staging/site/web" "$staging/deployment"
cp -R apps/landing/dist/. "$staging/site/landing/"
cp -R apps/web/dist/. "$staging/site/web/"
cp infrastructure/*.service infrastructure/*.timer infrastructure/install-release.sh infrastructure/backup.sh "$staging/deployment/"
sed -e "s|__HOSTNAME__|$hostname|g" -e "s|__AUTH_DOMAIN__|$auth_domain|g" -e "s|__COGNITO_API__|$cognito_api|g" infrastructure/Caddyfile > "$staging/deployment/Caddyfile"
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

COPYFILE_DISABLE=1 tar --no-xattrs -czf "$staging/release.tgz" -C "$staging" backend site deployment
checksum=$(shasum -a 256 "$staging/release.tgz" | cut -d ' ' -f 1)
aws_tf s3 cp "$staging/release.tgz" "s3://$bucket/releases/$release.tgz" --only-show-errors
file="$staging/ssm.json"
jq -n --arg bucket "$bucket" --arg release "$release" --arg checksum "$checksum" --arg region "$region" '{
  commands: [
    "set -eu",
    "cloud-init status --wait",
    "test -f /opt/talentforge/host-ready",
    ("archive=$(mktemp); trap '\''rm -f \"$archive\"'\'' EXIT; aws s3 cp s3://"+$bucket+"/releases/"+$release+".tgz \"$archive\" --region "+$region+" --only-show-errors"),
    ("echo \""+$checksum+"  $archive\" | sha256sum --check"),
    ("dir=/opt/talentforge/releases/"+$release+"; install -d -m 755 \"$dir\"; tar --warning=no-unknown-keyword -xzf \"$archive\" -C \"$dir\""),
    "bash \"$dir/deployment/install-release.sh\" \"$dir\""
  ]
}' > "$file"
command_id=$(aws_tf ssm send-command --instance-ids "$instance" --document-name AWS-RunShellScript \
  --parameters "file://$file" --comment "Install TalentForge $release" --query 'Command.CommandId' --output text)
echo "Installing $release through Systems Manager ($command_id)."
if ! aws_tf ssm wait command-executed --command-id "$command_id" --instance-id "$instance"; then
  aws_tf ssm get-command-invocation --command-id "$command_id" --instance-id "$instance" --query '{Status:Status,Output:StandardOutputContent,Error:StandardErrorContent}'
  exit 1
fi
aws_tf ssm get-command-invocation --command-id "$command_id" --instance-id "$instance" --query 'StandardOutputContent' --output text
