#!/usr/bin/env bash
# Menduch on Amazon Lightsail (Ubuntu 24.04). Run once on a fresh instance:
#
#   curl -fsSL https://raw.githubusercontent.com/MalkSof/menduch/main/deploy/aws-lightsail/setup.sh \
#     | sudo PUBLIC_URL=https://menduch.com bash
#
# Prints the ORIGIN_SECRET you must paste into CloudFront as the custom origin header.
set -euo pipefail

PUBLIC_URL="${PUBLIC_URL:?Set PUBLIC_URL, e.g. https://menduch.com}"
DIR=/opt/menduch
RAW=https://raw.githubusercontent.com/MalkSof/menduch/main/deploy/aws-lightsail

echo "==> Swap (keeps a 1-2 GB instance stable)"
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo "==> Docker"
if ! command -v docker >/dev/null; then
  curl -fsSL https://get.docker.com | sh
fi
systemctl enable --now docker

echo "==> Menduch in $DIR"
mkdir -p "$DIR/backups"
cd "$DIR"
curl -fsSL "$RAW/docker-compose.yml" -o docker-compose.yml
curl -fsSL "$RAW/update.sh" -o update.sh
chmod +x update.sh

if [ ! -f .env ]; then
  umask 077
  cat > .env <<EOF
PUBLIC_URL=$PUBLIC_URL
BETTER_AUTH_SECRET=$(openssl rand -base64 32)
POSTGRES_PASSWORD=$(openssl rand -hex 24)
ORIGIN_SECRET=${ORIGIN_SECRET:-$(openssl rand -hex 32)}
EOF
fi

docker compose pull
docker compose up -d

echo
echo "==> Done. Health: curl http://localhost/api/health"
echo "==> CloudFront origin custom header:"
echo "    X-Origin-Secret: $(grep ORIGIN_SECRET .env | cut -d= -f2)"
echo "    (keep it secret; it is also in $DIR/.env)"
