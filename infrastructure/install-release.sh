#!/usr/bin/env bash
set -euo pipefail

release=${1:?release directory required}
base=/opt/talentforge
exec 9>/run/talentforge-deploy.lock
flock -w 120 9
test -f "$base/host-ready"
test -f "$release/backend/dist/main.js"
test -f "$release/site/landing/index.html"
test -f "$release/site/web/index.html"

set -a
source "$release/deployment/runtime.env"
set +a
runuser -u talentforge --preserve-environment -- /usr/local/bin/node "$release/backend/node_modules/@talentforge/db/dist/migrate.js"
caddy validate --config "$release/deployment/Caddyfile" --adapter caddyfile

previous=$(readlink "$base/current" || true)
link="$base/.current-$(basename "$release")"
ln -sfn "$release" "$link"
mv -Tf "$link" "$base/current"

rollback() {
  if [ -n "$previous" ]; then
    ln -sfn "$previous" "$link"
    mv -Tf "$link" "$base/current"
    install -m 644 "$previous/deployment/Caddyfile" /etc/caddy/Caddyfile
    systemctl restart talentforge-api
    systemctl reload-or-restart caddy
  fi
  exit 1
}

install -m 644 "$release"/deployment/*.service "$release"/deployment/*.timer /etc/systemd/system/
install -d -m 750 /etc/talentforge
install -d -m 755 /etc/caddy
install -m 644 "$release/deployment/Caddyfile" /etc/caddy/Caddyfile
systemctl daemon-reload
systemctl enable talentforge-api caddy >/dev/null
systemctl restart talentforge-api || rollback
systemctl reload-or-restart caddy || rollback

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

curl -fsS http://127.0.0.1:8088/ | grep -q '<title>TalentForge' || rollback
curl -fsS http://127.0.0.1:8089/deals | grep -q '<title>TalentForge Workspace' || rollback
systemctl enable --now talentforge-backup.timer >/dev/null
systemctl start talentforge-backup.service
echo "TalentForge release $(basename "$release") is healthy."
