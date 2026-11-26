#!/usr/bin/env bash
# Pull the latest image and restart. Data and secrets are kept.
#   sudo /opt/menduch/update.sh
set -euo pipefail
cd /opt/menduch
docker compose pull menduch
docker compose up -d menduch
docker image prune -f
curl -fsS http://localhost/api/health && echo " ok"
