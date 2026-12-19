#!/usr/bin/env bash
# Manual deploy: pull images and start stack (no GitHub Actions, no blue-green).
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.simple.yml}"
IMAGE_TAG="${IMAGE_TAG:-latest}"

if [ ! -f .env ]; then
  echo "Missing .env in $ROOT_DIR"
  echo "Copy .env.example and set MYSQL_*, JWT_SECRET, CLIENT_URL, etc."
  exit 1
fi

if [ -z "${MYSQL_ROOT_PASSWORD:-}" ] && ! grep -q '^MYSQL_ROOT_PASSWORD=' .env; then
  echo "MYSQL_ROOT_PASSWORD must be set in .env"
  exit 1
fi

export IMAGE_TAG

echo "[simple-deploy] pull images (tag=$IMAGE_TAG)"
docker compose -f "$COMPOSE_FILE" pull

echo "[simple-deploy] start stack"
docker compose -f "$COMPOSE_FILE" up -d --remove-orphans

docker compose -f "$COMPOSE_FILE" ps

echo ""
echo "Health: curl http://localhost/api/health"
echo "Site:   http://YOUR_SERVER_IP"