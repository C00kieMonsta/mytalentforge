#!/usr/bin/env bash
set -euo pipefail

release=${1:?release directory required}
base=/opt/talentforge
exec 9>/run/talentforge-deploy.lock
flock -w 120 9
test -f "$base/host-ready"
previous=$(readlink "$base/current" || true)

restart_api=false
if [ -d "$release/backend" ]; then
  restart_api=true
fi
if [ -z "$previous" ] || ! cmp -s "$release/deployment/runtime.env" "$previous/deployment/runtime.env"; then
  restart_api=true
fi

reload_caddy=false
if ! cmp -s "$release/deployment/Caddyfile" /etc/caddy/Caddyfile || ! systemctl is-active --quiet caddy; then
  reload_caddy=true
fi

for component in backend site/landing site/web; do
  if [ ! -d "$release/$component" ]; then
    if [ -z "$previous" ] || [ ! -d "$previous/$component" ]; then
      echo "The first release needs $component." >&2
      exit 1
    fi
    cp -al "$previous/$component" "$release/$component"
  fi
done
test -f "$release/backend/dist/main.js"
test -f "$release/site/landing/index.html"
test -f "$release/site/web/index.html"

set -a
source "$release/deployment/runtime.env"
set +a
if [ "$restart_api" = true ]; then
  runuser -u talentforge --preserve-environment -- /usr/local/bin/node "$release/backend/node_modules/@talentforge/db/dist/migrate.js"
fi
if [ "$reload_caddy" = true ]; then
  caddy validate --config "$release/deployment/Caddyfile" --adapter caddyfile
fi
/usr/local/bin/node "$release/deployment/release-plan.mjs" merge "${previous:+$previous/deployment/state.json}" \
  "$release/deployment/changes.json" > "$release/deployment/state.json"

link="$base/.current-$(basename "$release")"
activate() {
  ln -sfn "$1" "$link"
  mv -Tf "$link" "$base/current"
}

rollback() {
  trap - ERR
  if [ -n "$previous" ]; then
    activate "$previous"
    install -m 644 "$previous"/deployment/*.service "$previous"/deployment/*.timer /etc/systemd/system/
    systemctl daemon-reload
    if [ "$restart_api" = true ]; then systemctl restart talentforge-api; fi
    if [ "$reload_caddy" = true ]; then
      install -m 644 "$previous/deployment/Caddyfile" /etc/caddy/Caddyfile
      systemctl reload-or-restart caddy
    fi
  fi
  exit 1
}
trap rollback ERR

activate "$release"
install -m 644 "$release"/deployment/*.service "$release"/deployment/*.timer /etc/systemd/system/
install -d -m 750 /etc/talentforge
install -d -m 755 /etc/caddy
systemctl daemon-reload
systemctl enable talentforge-api caddy >/dev/null
if [ "$restart_api" = true ]; then systemctl restart talentforge-api; fi
if [ "$reload_caddy" = true ]; then
  install -m 644 "$release/deployment/Caddyfile" /etc/caddy/Caddyfile
  systemctl reload-or-restart caddy
fi

healthy=false
for attempt in $(seq 1 15); do
  if curl -fsS http://127.0.0.1:3001/health >/dev/null; then
    healthy=true
    break
  fi
  sleep 2
done
if [ "$healthy" != true ]; then
  journalctl -u talentforge-api -n 25 --no-pager
  rollback
fi

curl -fsS http://127.0.0.1:8088/ | grep -q '<title>TalentForge'
curl -fsS http://127.0.0.1:8089/deals | grep -q '<title>TalentForge Workspace'
systemctl enable --now talentforge-backup.timer >/dev/null
aws s3 cp "$release/deployment/state.json" "s3://$ARTIFACT_BUCKET/deployments/current.json" --only-show-errors
trap - ERR

touch "$release/.healthy"
if [ -n "$previous" ]; then touch "$previous/.healthy"; fi
# A frontend-only release leaves the API process in the directory where it started.
api_pid=$(systemctl show --property MainPID --value talentforge-api)
api_directory=$(readlink -f "/proc/$api_pid/cwd" || true)
if [[ "$api_directory" == "$base"/releases/*/backend ]]; then
  while IFS= read -r name; do
    candidate="$base/releases/$name"
    if [ "$candidate" != "$release" ] && [ "$candidate" != "$previous" ] &&
      [ "$candidate/backend" != "$api_directory" ]; then
      rm -rf -- "$candidate" || echo "Could not remove old release $name." >&2
    fi
  done < <(find "$base/releases" -mindepth 2 -maxdepth 2 -type f -name '.healthy' -printf '%h\n' |
    sed 's|.*/||' | grep -E '^[0-9]{8}T[0-9]{6}Z-[a-f0-9]{6}$' | sort -r | tail -n +4)
fi
echo "TalentForge release $(basename "$release") is healthy (API restart: $restart_api)."
