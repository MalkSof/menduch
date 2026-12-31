#!/usr/bin/env bash
# Put one exact version online, and go back to the one before if it does not start.
#   sudo /opt/menduch/update.sh <full commit of main>
# Without a commit it takes the newest one of main. Data and secrets are kept.
set -euo pipefail
cd /opt/menduch
REPO="${MENDUCH_REPO:-ghcr.io/malksof/menduch}"
API="${MENDUCH_API:-https://api.github.com/repos/MalkSof/menduch}"
HEALTH="${MENDUCH_HEALTH:-http://localhost/api/health}"

commit="${1:-$(curl -fsSL -H 'Accept: application/vnd.github.sha' "$API/commits/main")}"
[[ "$commit" =~ ^[0-9a-f]{40}$ ]] || { echo "Not a full commit: $commit" >&2; exit 1; }
image="$REPO:sha-$commit"

# By its commit and not as `latest`, which the registry can serve stale for a few minutes.
if ! docker pull "$image"; then
  echo "There is no image for $commit yet: CI or the Image workflow is still running, or failed." >&2
  echo "Nothing changed." >&2
  exit 1
fi

running="$(docker compose ps -q menduch || true)"
before=""
if [ -n "$running" ]; then
  # A tag of its own, so that cleaning up does not take it.
  docker tag "$(docker inspect -f '{{.Image}}' "$running")" menduch:previous
  before="menduch:previous"
fi

start() { MENDUCH_IMAGE="$1" docker compose up -d --no-deps --pull never menduch; }
# Waits for the site to answer, and to say that it is the version asked for.
online() {
  for _ in $(seq 1 "${MENDUCH_TRIES:-45}"); do
    if curl -fsS "$HEALTH" 2>/dev/null | grep -q "$1"; then return 0; fi
    sleep 2
  done
  return 1
}

if start "$image" && online "\"version\":\"$commit\""; then
  # Whoever runs `docker compose up` by hand gets this version too.
  touch .env
  sed -i '/^MENDUCH_IMAGE=/d' .env
  echo "MENDUCH_IMAGE=$image" >> .env
  docker image prune -f >/dev/null
  echo "Online: $commit"
  exit 0
fi

echo "$commit did not start." >&2
docker compose logs --tail 40 menduch >&2 || true
if [ -n "$before" ] && start "$before" && online '"ok":true'; then
  echo "The version from before is online again." >&2
else
  echo "THE SITE IS DOWN: the version from before did not start either." >&2
fi
exit 1
